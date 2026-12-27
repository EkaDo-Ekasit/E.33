import { getApp, getApps, initializeApp } from "firebase/app";
import {
  Auth,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";
import {
  formatBangkokIsoFromMs,
  scanForSecretDisclosure,
} from "../utils/masterTimeCellPulsar";

export const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
] as const;

export interface ScannedGmailAttachment {
  recordKey: string;
  messageId: string;
  threadId: string;
  attachmentId: string | null;
  subjectSummary: string;
  fromDomain: string;
  sourceTimestampUtc: string;
  sourceTimestampBangkok: string;
  filename: string;
  mimeType: string;
  sizeBytes: number | null;
  payloadStatus: "metadata_only" | "bytes_hashed";
  hashStatus:
    | "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ"
    | "COMPUTED_WEBCRYPTO_SHA256";
  sha256Hex: string | null;
  redactedSecretGuard: boolean;
}

export interface GmailMailboxScanResult {
  profileEmail: string | null;
  messagesTotalEstimate: number | null;
  scannedMessagesCount: number;
  attachments: ScannedGmailAttachment[];
  scannedAtUtc: string;
  scannedAtBangkok: string;
}

// In-memory token cache ONLY (never stored in localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedAuthInstance: Auth | null = null;

function getClientAuth(): Auth | null {
  if (typeof window === "undefined") return null;
  if (cachedAuthInstance) return cachedAuthInstance;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  cachedAuthInstance = getAuth(app);
  return cachedAuthInstance;
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of GMAIL_SCOPES) {
    provider.addScope(scope);
  }
  return provider;
}

export function initGmailAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
): () => void {
  const auth = getClientAuth();
  if (!auth) {
    return () => {};
  }
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
}

export async function googleSignInForGmail(): Promise<{
  user: User;
  accessToken: string;
} | null> {
  const auth = getClientAuth();
  if (!auth) {
    throw new Error("Browser environment is required to sign in with Google.");
  }
  try {
    isSigningIn = true;
    const provider = buildGoogleProvider();
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Google sign-in completed, but no access token was returned.");
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function getCachedGmailAccessToken(): Promise<string | null> {
  return cachedAccessToken;
}

export async function logoutGmail(): Promise<void> {
  const auth = getClientAuth();
  cachedAccessToken = null;
  if (auth) {
    await auth.signOut();
  }
}

interface GmailMessagePart {
  filename?: string;
  mimeType?: string;
  body?: {
    size?: number;
    attachmentId?: string;
  };
  parts?: GmailMessagePart[];
}

interface GmailMessageResponse {
  id: string;
  threadId?: string;
  internalDate?: string;
  payload?: GmailMessagePart & {
    headers?: Array<{ name?: string; value?: string }>;
  };
}

function collectAttachmentsFromPart(
  part: GmailMessagePart | undefined,
  acc: Array<{
    filename: string;
    mimeType: string;
    sizeBytes: number | null;
    attachmentId: string | null;
  }>
): void {
  if (!part) return;
  if (part.filename && part.filename.trim().length > 0) {
    acc.push({
      filename: part.filename.trim(),
      mimeType: part.mimeType || "application/octet-stream",
      sizeBytes: typeof part.body?.size === "number" ? part.body.size : null,
      attachmentId: part.body?.attachmentId ?? null,
    });
  }
  if (Array.isArray(part.parts)) {
    for (const child of part.parts) {
      collectAttachmentsFromPart(child, acc);
    }
  }
}

function redactIfSecret(raw: string): { safe: string; redacted: boolean } {
  const hits = scanForSecretDisclosure(raw);
  if (hits.length > 0) {
    return { safe: "[REDACTED_SECRET_PATTERN]", redacted: true };
  }
  return { safe: raw, redacted: false };
}

function base64UrlToUint8Array(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (base64.length % 4)) % 4;
  const padded = base64 + "=".repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function computeWebCryptoSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digestBuffer = await globalThis.crypto.subtle.digest("SHA-256", copy);
  return Array.from(new Uint8Array(digestBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Performs a real, read-only Gmail REST scan for attachment metadata and dual timestamps.
 * Never alters mailbox state or stores OAuth tokens in localStorage/sessionStorage.
 */
export async function scanGmailMailboxAttachments(
  accessToken: string,
  options?: {
    maxMessages?: number;
    query?: string;
    computeRealAttachmentSha256?: boolean;
  }
): Promise<GmailMailboxScanResult> {
  if (!accessToken) {
    throw new Error("Missing Gmail access token. Please sign in with Google first.");
  }

  const maxMessages = Math.min(Math.max(options?.maxMessages ?? 20, 1), 50);
  const query = options?.query?.trim() || "has:attachment";
  const computeHashes = Boolean(options?.computeRealAttachmentSha256);

  const profileRes = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/profile",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!profileRes.ok) {
    const errText = await profileRes.text();
    throw new Error(`Gmail profile fetch failed (${profileRes.status}): ${errText.slice(0, 160)}`);
  }
  const profileJson = (await profileRes.json()) as {
    emailAddress?: string;
    messagesTotal?: number;
  };

  const listUrl = new URL(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages"
  );
  listUrl.searchParams.set("maxResults", String(maxMessages));
  listUrl.searchParams.set("q", query);

  const listRes = await fetch(listUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!listRes.ok) {
    const errText = await listRes.text();
    throw new Error(`Gmail message list failed (${listRes.status}): ${errText.slice(0, 160)}`);
  }
  const listJson = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId?: string }>;
  };
  const messageRefs = Array.isArray(listJson.messages) ? listJson.messages : [];

  const attachments: ScannedGmailAttachment[] = [];

  for (const ref of messageRefs) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!msgRes.ok) continue;

    const msgJson = (await msgRes.json()) as GmailMessageResponse;
    const epochMs = Number(msgJson.internalDate);
    const validMs = Number.isFinite(epochMs) ? epochMs : Date.now();
    const utcIso = new Date(validMs).toISOString();
    const bkkIso = formatBangkokIsoFromMs(validMs);

    const headers = msgJson.payload?.headers ?? [];
    const rawSubject =
      headers.find((h) => h.name?.toLowerCase() === "subject")?.value ??
      "(No Subject)";
    const rawFrom =
      headers.find((h) => h.name?.toLowerCase() === "from")?.value ?? "";
    const domainMatch = rawFrom.match(/@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/);
    const fromDomain = domainMatch ? domainMatch[1].toLowerCase() : "unknown-domain";

    const safeSubject = redactIfSecret(rawSubject);
    const parts: Array<{
      filename: string;
      mimeType: string;
      sizeBytes: number | null;
      attachmentId: string | null;
    }> = [];
    collectAttachmentsFromPart(msgJson.payload, parts);

    for (let idx = 0; idx < parts.length; idx++) {
      const part = parts[idx];
      const safeFile = redactIfSecret(part.filename);
      let sha256Hex: string | null = null;
      let payloadStatus: "metadata_only" | "bytes_hashed" = "metadata_only";
      let hashStatus:
        | "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ"
        | "COMPUTED_WEBCRYPTO_SHA256" = "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ";

      if (computeHashes && part.attachmentId && typeof globalThis.crypto?.subtle !== "undefined") {
        const attRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
            msgJson.id
          )}/attachments/${encodeURIComponent(part.attachmentId)}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (attRes.ok) {
          const attJson = (await attRes.json()) as { data?: string };
          if (attJson.data) {
            const bytes = base64UrlToUint8Array(attJson.data);
            sha256Hex = await computeWebCryptoSha256Hex(bytes);
            payloadStatus = "bytes_hashed";
            hashStatus = "COMPUTED_WEBCRYPTO_SHA256";
          }
        }
      }

      attachments.push({
        recordKey: `GMAIL-LIVE-${msgJson.id.slice(0, 10)}-${idx + 1}`,
        messageId: msgJson.id,
        threadId: msgJson.threadId ?? ref.threadId ?? "",
        attachmentId: part.attachmentId,
        subjectSummary: safeSubject.safe.slice(0, 80),
        fromDomain,
        sourceTimestampUtc: utcIso,
        sourceTimestampBangkok: bkkIso,
        filename: safeFile.safe,
        mimeType: part.mimeType,
        sizeBytes: part.sizeBytes,
        payloadStatus,
        hashStatus,
        sha256Hex,
        redactedSecretGuard: safeSubject.redacted || safeFile.redacted,
      });
    }
  }

  const nowMs = Date.now();
  return {
    profileEmail: profileJson.emailAddress ?? null,
    messagesTotalEstimate:
      typeof profileJson.messagesTotal === "number"
        ? profileJson.messagesTotal
        : null,
    scannedMessagesCount: messageRefs.length,
    attachments,
    scannedAtUtc: new Date(nowMs).toISOString(),
    scannedAtBangkok: formatBangkokIsoFromMs(nowMs),
  };
}
