import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// TGPSC CELL TIME ECHO — CANONICAL PORTABLE CODEC, RECEIVER & ECHO LEDGER
// ============================================================================
// ROOT=1co-TGPSC-Hold | PROJECT=NEBULA N-001 | VERSION=NO_VERSION
// IDENTITY=CANONICAL | MODE=LOSSLESS_UTF8 | RUNTIME=OFFLINE_FIRST
// GOVERNANCE: USER_PROVIDED != VERIFIED | SIMULATION_NOT_REAL_OPERATION=TRUE
//             NO_OVERWRITE | ADD_MORE_NEVER_ERASE=TRUE | LAW=LOVE=ANCHOR
// ============================================================================

export const TGPSC_STORAGE_KEY = "ekadonis_tgpsc_cell_time_echo_v1";
export const TGPSC_PERSISTENCE_PREF_KEY = "ekadonis_tgpsc_persistence_enabled_v1";

export const TGPSC_SPEC = {
  root: "1co-TGPSC-Hold",
  project: "NEBULA N-001",
  version: "NO_VERSION",
  identity: "CANONICAL",
  mode: "LOSSLESS_UTF8",
  platform: "MOBILE_FIRST",
  runtime: "OFFLINE_FIRST",
  timezone: "Asia/Bangkok",
  chunkSize: 1800,
  compress: "GZIP",
  encode: "BASE64URL",
  checksum: "SHA256",
  copyMode: "1_COPY_IF_FITS",
  overflow: "SAFE_CHUNKS",
} as const;

export const TGPSC_IMPLEMENTATION_REF = {
  github: "EkaDo-Ekasit/ekadonis-api",
  branch: "n001-bridge-live",
  commit: "ab5a38da7e346f7ce840e2cf782e3f2894f955ca",
  html: "portable/tgpsc-cell-time-echo.html",
  python: "tools/tgpsc_cell_time_echo.py",
  schema: "schemas/tgpsc-cell-time-echo.schema.json",
  tests: "tests/test_tgpsc_cell_time_echo.py",
  status: {
    filesCommitted: "TRUE (USER_PROVIDED)",
    unitTests: "PASSED (USER_PROVIDED)",
    fullCi: "IN_PROGRESS_AT_LAST_CHECK",
    esp32Build: "NOT_YET_CONFIRMED",
    externalInstallation: "NOT_CONFIRMED",
    externalSync: "NOT_CONFIRMED",
  },
} as const;

export const TGPSC_GOVERNANCE_RULES = [
  "VERIFY_BEFORE_INTEGRATION=TRUE",
  "USER_PROVIDED!=VERIFIED",
  "UNKNOWN_SOURCE=HOLD",
  "AUTO_TRUNCATE=FALSE",
  "AUTO_REWRITE=FALSE",
  "AUTO_APPROVAL=FALSE",
  "EXTERNAL_EXECUTION=FALSE",
  "EXTERNAL_SYNC=FALSE",
  "BACKGROUND_RUNTIME=FALSE",
  "PERMISSION_BEFORE_SIDE_EFFECT=TRUE",
  "SIMULATION_NOT_REAL_OPERATION=TRUE",
  "LAW=LOVE=ANCHOR",
] as const;

export type NeuralPathwayStageId =
  | "DENDRITE"
  | "SYNAPSE"
  | "HIPPOCAMPUS"
  | "KLOTHO"
  | "AXON"
  | "MITO";

export const TGPSC_NEURAL_PATHWAY: ReadonlyArray<{
  id: NeuralPathwayStageId;
  role: string;
  description: string;
}> = [
  { id: "DENDRITE", role: "INPUT", description: "Paste raw UTF-8 text or portable GZIP/Base64URL capsule chunks." },
  { id: "SYNAPSE", role: "VALIDATE_AND_ROUTE", description: "Reorder chunks, verify SHA-256, and fail closed on HOLD/WAIT." },
  { id: "HIPPOCAMPUS", role: "APPEND_ONLY_MEMORY", description: "Append immutable Echo + Ripple event with chain SHA-256." },
  { id: "KLOTHO", role: "GOVERNANCE_AUDIT", description: "Enforce USER_PROVIDED!=VERIFIED, NO_OVERWRITE & source guard." },
  { id: "AXON", role: "AUTHORIZED_OUTPUT", description: "Deliver exact rebuilt UTF-8 text, JSON export, or S.E.33 frame." },
  { id: "MITO", role: "ABSTRACT_RESOURCE_MANAGER", description: "Bounded chunking (1800 chars) and user-controlled local storage." },
];

export const TGPSC_TRANSFER_PROTOCOL: ReadonlyArray<{
  step: number;
  code: string;
  label: string;
}> = [
  { step: 1, code: "OPEN_RECEIVER", label: "Open Receiver" },
  { step: 2, code: "PASTE_SOURCE_OR_CAPSULE", label: "Paste Source or Capsule" },
  { step: 3, code: "VALIDATE_COMPLETE_INPUT", label: "Validate Complete Input" },
  { step: 4, code: "GENERATE_ECHO_EVENT", label: "Generate Echo Event" },
  { step: 5, code: "VERIFY_SHA256", label: "Verify SHA-256" },
  { step: 6, code: "REBUILD_EXACT_UTF8", label: "Rebuild Exact UTF-8" },
  { step: 7, code: "EXPORT_AND_PRESERVE", label: "Export & Preserve" },
];

export type ReceiverVerdict = "ACCEPT" | "HOLD" | "WAIT";

export type ReceiverHoldReason =
  | "NONE"
  | "INCOMPLETE_INPUT"
  | "UNKNOWN_SOURCE"
  | "MISSING_CHUNK"
  | "DUPLICATE_CHUNK"
  | "MIXED_CAPSULE"
  | "CORRUPTED_DATA"
  | "INVALID_CHECKSUM";

export interface PortableCapsuleResult {
  capsuleId: string;
  copyMode: "1_COPY_IF_FITS" | "SAFE_CHUNKS";
  chunkSize: number;
  totalChunks: number;
  sha256: string;
  utf8ByteLength: number;
  gzipByteLength: number;
  base64UrlPayload: string;
  singleCopyString: string;
  chunks: string[];
  combinedOutput: string;
}

export interface ReceiverValidationResult {
  verdict: ReceiverVerdict;
  reason: ReceiverHoldReason;
  inputKind: "EMPTY" | "CAPSULE_SINGLE" | "CAPSULE_CHUNKED" | "PLAIN_UTF8";
  capsuleId: string | null;
  totalChunksExpected: number;
  chunksReceived: number[];
  missingChunks: number[];
  duplicateChunks: number[];
  reorderedFrom: number[];
  expectedSha256: string | null;
  computedSha256: string | null;
  utf8ByteLength: number;
  rebuiltText: string | null;
  message: string;
  pathwayTrace: Record<NeuralPathwayStageId, "PASS" | "HOLD" | "WAIT" | "IDLE">;
}

export interface TgpscEchoLedgerEvent {
  seq: number;
  eventId: string;
  eventType: "GENESIS" | "ECHO_ACCEPTED" | "RIPPLE_EMITTED" | "SELF_TEST_VERIFIED";
  root: string;
  project: string;
  sourceLabel: string;
  inputKind: "GENESIS" | "CAPSULE_SINGLE" | "CAPSULE_CHUNKED" | "PLAIN_UTF8" | "SELF_TEST";
  capsuleId: string | null;
  timestampUtc: string;
  timestampBangkok: string;
  timezone: "Asia/Bangkok";
  payloadSha256: string;
  utf8ByteLength: number;
  textPreview: string;
  prevHash: string;
  eventHash: string;
  governance: {
    userProvidedNotVerified: true;
    simulationNotRealOperation: true;
    appendOnly: true;
  };
}

export interface TgpscLedgerVerifyResult {
  valid: boolean;
  entries: number;
  failedSeq?: number;
  reason?: string;
}

export interface TgpscExportSummary {
  root: string;
  project: string;
  totalEvents: number;
  echoAcceptedCount: number;
  rippleCount: number;
  headHash: string;
  headTimestampBangkok: string;
  valid: boolean;
  persistenceMode: "USER_CONTROLLED_SAVED" | "SESSION_MEMORY_ONLY";
}

export interface TgpscVerificationItem {
  id: number;
  name: string;
  status: "PASS" | "FAIL";
  detail: string;
}

export interface TgpscSelfTestReport {
  executedAt: string;
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: TgpscVerificationItem[];
}

// ---------- Bangkok & UTC Timestamp Formatting ----------
export function formatAsiaBangkokTimestamp(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const map: Record<string, string> = {};
    for (const p of parts) map[p.type] = p.value;
    const hr = map.hour === "24" ? "00" : map.hour;
    return `${map.year}-${map.month}-${map.day}T${hr}:${map.minute}:${map.second}+07:00`;
  } catch {
    const bangkokMs = date.getTime() + 7 * 3600 * 1000;
    return new Date(bangkokMs).toISOString().replace("Z", "+07:00");
  }
}

// ---------- Strict Base64URL & GZIP Helpers ----------
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlToBytes(b64url: string): Uint8Array {
  const clean = b64url.trim();
  if (!clean || !BASE64URL_RE.test(clean)) {
    throw new Error("INVALID_BASE64URL_CHARACTERS");
  }
  const padLen = (4 - (clean.length % 4)) % 4;
  if (padLen === 3) {
    throw new Error("INVALID_BASE64URL_LENGTH");
  }
  const b64 = clean.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
  if (typeof atob === "function") {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

async function readStreamToUint8Array(
  readable: ReadableStream<Uint8Array>
): Promise<Uint8Array> {
  const reader = readable.getReader();
  const chunks: Uint8Array[] = [];
  let totalLen = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      totalLen += value.byteLength;
    }
  }
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return merged;
}

export async function gzipCompressBytes(raw: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === "undefined") {
    throw new Error("GZIP_COMPRESSION_STREAM_UNAVAILABLE");
  }
  const copy = new Uint8Array(raw.byteLength);
  copy.set(raw);
  const stream = new Blob([copy]).stream().pipeThrough(new CompressionStream("gzip"));
  return readStreamToUint8Array(stream);
}

export async function gzipDecompressBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("GZIP_DECOMPRESSION_STREAM_UNAVAILABLE");
  }
  // Verify RFC-1952 GZIP magic bytes 0x1f 0x8b
  if (compressed.length < 10 || compressed[0] !== 0x1f || compressed[1] !== 0x8b) {
    throw new Error("INVALID_GZIP_MAGIC_HEADER");
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream("gzip"));
  return readStreamToUint8Array(stream);
}

// ---------- Portable Codec: Encode Exact UTF-8 -> GZIP -> Base64URL + SHA-256 ----------
export async function encodePortableCapsule(
  sourceText: string,
  chunkSize: number = TGPSC_SPEC.chunkSize
): Promise<PortableCapsuleResult> {
  if (!sourceText || !sourceText.trim()) {
    throw new Error("INCOMPLETE_INPUT: Source text cannot be empty.");
  }
  const safeChunkSize = Math.max(120, Math.min(4000, Math.floor(chunkSize)));
  const utf8Bytes = new TextEncoder().encode(sourceText);
  const sha256 = sha256Hex(sourceText);
  const gzipBytes = await gzipCompressBytes(utf8Bytes);
  const b64Payload = bytesToBase64Url(gzipBytes);
  const capsuleId = sha256.slice(0, 12).toUpperCase();

  const singleLine = `TGPSC1|S|${capsuleId}|${sha256}|${utf8Bytes.byteLength}|${b64Payload}`;

  if (singleLine.length <= safeChunkSize) {
    return {
      capsuleId,
      copyMode: "1_COPY_IF_FITS",
      chunkSize: safeChunkSize,
      totalChunks: 1,
      sha256,
      utf8ByteLength: utf8Bytes.byteLength,
      gzipByteLength: gzipBytes.byteLength,
      base64UrlPayload: b64Payload,
      singleCopyString: singleLine,
      chunks: [singleLine],
      combinedOutput: singleLine,
    };
  }

  // Reserve space for header: TGPSC1|C|<capsuleId>|<idx>/<total>|<sha256>|
  const sampleHeader = `TGPSC1|C|${capsuleId}|999/999|${sha256}|`;
  const sliceBudget = Math.max(64, safeChunkSize - sampleHeader.length);
  const slices: string[] = [];
  for (let i = 0; i < b64Payload.length; i += sliceBudget) {
    slices.push(b64Payload.slice(i, i + sliceBudget));
  }
  const total = slices.length;
  const chunks = slices.map(
    (slice, idx) => `TGPSC1|C|${capsuleId}|${idx + 1}/${total}|${sha256}|${slice}`
  );

  return {
    capsuleId,
    copyMode: "SAFE_CHUNKS",
    chunkSize: safeChunkSize,
    totalChunks: total,
    sha256,
    utf8ByteLength: utf8Bytes.byteLength,
    gzipByteLength: gzipBytes.byteLength,
    base64UrlPayload: b64Payload,
    singleCopyString: singleLine,
    chunks,
    combinedOutput: chunks.join("\n"),
  };
}

// ---------- Fail-Closed Receiver: Validate, Reorder, Decompress, Verify SHA-256 ----------
interface ParsedChunkLine {
  mode: "S" | "C";
  capsuleId: string;
  index: number;
  total: number;
  sha256: string;
  payload: string;
  declaredBytes?: number;
}

function parseCapsuleLine(line: string): ParsedChunkLine | null {
  const parts = line.trim().split("|");
  if (parts[0] !== "TGPSC1") return null;

  if (parts[1] === "S" && parts.length === 6) {
    const [, , capsuleId, sha256, byteLenStr, payload] = parts;
    const declaredBytes = Number(byteLenStr);
    if (
      !capsuleId ||
      !/^[a-f0-9]{64}$/i.test(sha256) ||
      !Number.isInteger(declaredBytes) ||
      declaredBytes < 0 ||
      !payload
    ) {
      return null;
    }
    return {
      mode: "S",
      capsuleId,
      index: 1,
      total: 1,
      sha256: sha256.toLowerCase(),
      payload,
      declaredBytes,
    };
  }

  if (parts[1] === "C" && parts.length === 6) {
    const [, , capsuleId, frac, sha256, payload] = parts;
    const fracMatch = /^(\d+)\/(\d+)$/.exec(frac);
    if (!fracMatch || !capsuleId || !/^[a-f0-9]{64}$/i.test(sha256) || !payload) {
      return null;
    }
    const index = Number(fracMatch[1]);
    const total = Number(fracMatch[2]);
    if (total < 1 || index < 1 || index > total) {
      return null;
    }
    return {
      mode: "C",
      capsuleId,
      index,
      total,
      sha256: sha256.toLowerCase(),
      payload,
    };
  }

  return null;
}

function buildHoldTrace(failedAt: NeuralPathwayStageId): Record<NeuralPathwayStageId, "PASS" | "HOLD" | "WAIT" | "IDLE"> {
  if (failedAt === "DENDRITE") {
    return {
      DENDRITE: "WAIT",
      SYNAPSE: "IDLE",
      HIPPOCAMPUS: "IDLE",
      KLOTHO: "IDLE",
      AXON: "IDLE",
      MITO: "PASS",
    };
  }
  if (failedAt === "KLOTHO") {
    return {
      DENDRITE: "PASS",
      SYNAPSE: "PASS",
      HIPPOCAMPUS: "HOLD",
      KLOTHO: "HOLD",
      AXON: "HOLD",
      MITO: "PASS",
    };
  }
  return {
    DENDRITE: "PASS",
    SYNAPSE: "HOLD",
    HIPPOCAMPUS: "HOLD",
    KLOTHO: "HOLD",
    AXON: "HOLD",
    MITO: "PASS",
  };
}

export async function validateAndDecodeReceiverInput(
  rawInput: string,
  sourceLabel: string
): Promise<ReceiverValidationResult> {
  // 1. INCOMPLETE_INPUT=WAIT
  if (!rawInput || rawInput.trim().length === 0) {
    return {
      verdict: "WAIT",
      reason: "INCOMPLETE_INPUT",
      inputKind: "EMPTY",
      capsuleId: null,
      totalChunksExpected: 0,
      chunksReceived: [],
      missingChunks: [],
      duplicateChunks: [],
      reorderedFrom: [],
      expectedSha256: null,
      computedSha256: null,
      utf8ByteLength: 0,
      rebuiltText: null,
      message: "WAIT — Paste raw UTF-8 source text or a TGPSC1 capsule to begin validation.",
      pathwayTrace: buildHoldTrace("DENDRITE"),
    };
  }

  const trimmed = rawInput.trim();
  const nonEmptyLines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const hasCapsulePrefix = nonEmptyLines.some((l) => l.startsWith("TGPSC1|"));

  // 2. Plain UTF-8 direct source path (strict check: valid sourceLabel required before accept)
  if (!hasCapsulePrefix) {
    if (!sourceLabel.trim()) {
      return {
        verdict: "HOLD",
        reason: "UNKNOWN_SOURCE",
        inputKind: "PLAIN_UTF8",
        capsuleId: null,
        totalChunksExpected: 0,
        chunksReceived: [],
        missingChunks: [],
        duplicateChunks: [],
        reorderedFrom: [],
        expectedSha256: null,
        computedSha256: null,
        utf8ByteLength: new TextEncoder().encode(rawInput).byteLength,
        rebuiltText: null,
        message: "HOLD (UNKNOWN_SOURCE) — Provide an explicit source identifier before acceptance.",
        pathwayTrace: buildHoldTrace("KLOTHO"),
      };
    }

    const bytes = new TextEncoder().encode(rawInput);
    const digest = sha256Hex(rawInput);
    return {
      verdict: "ACCEPT",
      reason: "NONE",
      inputKind: "PLAIN_UTF8",
      capsuleId: digest.slice(0, 12).toUpperCase(),
      totalChunksExpected: 1,
      chunksReceived: [1],
      missingChunks: [],
      duplicateChunks: [],
      reorderedFrom: [1],
      expectedSha256: digest,
      computedSha256: digest,
      utf8ByteLength: bytes.byteLength,
      rebuiltText: rawInput,
      message: `ACCEPT (PLAIN_UTF8) — Lossless UTF-8 verified (${bytes.byteLength} bytes, SHA-256 anchored).`,
      pathwayTrace: {
        DENDRITE: "PASS",
        SYNAPSE: "PASS",
        HIPPOCAMPUS: "PASS",
        KLOTHO: "PASS",
        AXON: "PASS",
        MITO: "PASS",
      },
    };
  }

  // 3. Capsule Mode: parse every line strictly (CORRUPTED_DATA=HOLD on malformed lines)
  const parsedLines: ParsedChunkLine[] = [];
  for (const line of nonEmptyLines) {
    const parsed = parseCapsuleLine(line);
    if (!parsed) {
      return {
        verdict: "HOLD",
        reason: "CORRUPTED_DATA",
        inputKind: nonEmptyLines.length > 1 ? "CAPSULE_CHUNKED" : "CAPSULE_SINGLE",
        capsuleId: null,
        totalChunksExpected: 0,
        chunksReceived: [],
        missingChunks: [],
        duplicateChunks: [],
        reorderedFrom: [],
        expectedSha256: null,
        computedSha256: null,
        utf8ByteLength: 0,
        rebuiltText: null,
        message: "HOLD (CORRUPTED_DATA) — Malformed TGPSC1 capsule header or mixed garbage lines.",
        pathwayTrace: buildHoldTrace("SYNAPSE"),
      };
    }
    parsedLines.push(parsed);
  }

  const inputKind =
    parsedLines.length === 1 && parsedLines[0].mode === "S"
      ? "CAPSULE_SINGLE"
      : "CAPSULE_CHUNKED";

  // 4. MIXED_CAPSULE=HOLD
  const ref = parsedLines[0];
  const hasMixed = parsedLines.some(
    (p) =>
      p.capsuleId !== ref.capsuleId ||
      p.sha256 !== ref.sha256 ||
      p.total !== ref.total ||
      p.mode !== ref.mode
  );
  if (hasMixed) {
    return {
      verdict: "HOLD",
      reason: "MIXED_CAPSULE",
      inputKind,
      capsuleId: ref.capsuleId,
      totalChunksExpected: ref.total,
      chunksReceived: parsedLines.map((p) => p.index),
      missingChunks: [],
      duplicateChunks: [],
      reorderedFrom: parsedLines.map((p) => p.index),
      expectedSha256: ref.sha256,
      computedSha256: null,
      utf8ByteLength: 0,
      rebuiltText: null,
      message: "HOLD (MIXED_CAPSULE) — Chunks from different capsules, hashes, or totals cannot be combined.",
      pathwayTrace: buildHoldTrace("SYNAPSE"),
    };
  }

  // 5. DUPLICATE_CHUNK=HOLD
  const seen = new Set<number>();
  const duplicates: number[] = [];
  const reorderedFrom = parsedLines.map((p) => p.index);
  for (const p of parsedLines) {
    if (seen.has(p.index)) {
      if (!duplicates.includes(p.index)) duplicates.push(p.index);
    } else {
      seen.add(p.index);
    }
  }
  if (duplicates.length > 0) {
    return {
      verdict: "HOLD",
      reason: "DUPLICATE_CHUNK",
      inputKind,
      capsuleId: ref.capsuleId,
      totalChunksExpected: ref.total,
      chunksReceived: Array.from(seen).sort((a, b) => a - b),
      missingChunks: [],
      duplicateChunks: duplicates,
      reorderedFrom,
      expectedSha256: ref.sha256,
      computedSha256: null,
      utf8ByteLength: 0,
      rebuiltText: null,
      message: `HOLD (DUPLICATE_CHUNK) — Duplicate chunk index detected: #${duplicates.join(", #")}.`,
      pathwayTrace: buildHoldTrace("SYNAPSE"),
    };
  }

  // 6. MISSING_CHUNK=HOLD
  const missing: number[] = [];
  for (let i = 1; i <= ref.total; i++) {
    if (!seen.has(i)) missing.push(i);
  }
  if (missing.length > 0) {
    return {
      verdict: "HOLD",
      reason: "MISSING_CHUNK",
      inputKind,
      capsuleId: ref.capsuleId,
      totalChunksExpected: ref.total,
      chunksReceived: Array.from(seen).sort((a, b) => a - b),
      missingChunks: missing,
      duplicateChunks: [],
      reorderedFrom,
      expectedSha256: ref.sha256,
      computedSha256: null,
      utf8ByteLength: 0,
      rebuiltText: null,
      message: `HOLD (MISSING_CHUNK) — Missing chunk(s): #${missing.join(", #")} of ${ref.total}.`,
      pathwayTrace: buildHoldTrace("SYNAPSE"),
    };
  }

  // 7. Reorder chunks (REORDER_CHUNKS=TRUE), decode Base64URL, GZIP decompress, strict UTF-8
  const ordered = [...parsedLines].sort((a, b) => a.index - b.index);
  const fullB64 = ordered.map((c) => c.payload).join("");
  let rebuiltBytes: Uint8Array;
  let rebuiltText: string;

  try {
    const gzipBytes = base64UrlToBytes(fullB64);
    rebuiltBytes = await gzipDecompressBytes(gzipBytes);
    const strictDecoder = new TextDecoder("utf-8", { fatal: true });
    rebuiltText = strictDecoder.decode(rebuiltBytes);
  } catch (err) {
    return {
      verdict: "HOLD",
      reason: "CORRUPTED_DATA",
      inputKind,
      capsuleId: ref.capsuleId,
      totalChunksExpected: ref.total,
      chunksReceived: ordered.map((c) => c.index),
      missingChunks: [],
      duplicateChunks: [],
      reorderedFrom,
      expectedSha256: ref.sha256,
      computedSha256: null,
      utf8ByteLength: 0,
      rebuiltText: null,
      message: `HOLD (CORRUPTED_DATA) — ${err instanceof Error ? err.message : "GZIP / Base64URL / UTF-8 decode failed."}`,
      pathwayTrace: buildHoldTrace("SYNAPSE"),
    };
  }

  // 8. Verify SHA-256 (INVALID_CHECKSUM=HOLD)
  const computedSha256 = sha256Hex(rebuiltText);
  if (
    computedSha256 !== ref.sha256 ||
    (ref.declaredBytes !== undefined && ref.declaredBytes !== rebuiltBytes.byteLength)
  ) {
    return {
      verdict: "HOLD",
      reason: "INVALID_CHECKSUM",
      inputKind,
      capsuleId: ref.capsuleId,
      totalChunksExpected: ref.total,
      chunksReceived: ordered.map((c) => c.index),
      missingChunks: [],
      duplicateChunks: [],
      reorderedFrom,
      expectedSha256: ref.sha256,
      computedSha256,
      utf8ByteLength: rebuiltBytes.byteLength,
      rebuiltText: null,
      message: `HOLD (INVALID_CHECKSUM) — Computed SHA-256 ${computedSha256.slice(0, 16)}... does not match expected ${ref.sha256.slice(0, 16)}...`,
      pathwayTrace: buildHoldTrace("SYNAPSE"),
    };
  }

  // 9. UNKNOWN_SOURCE=HOLD before ledger integration
  if (!sourceLabel.trim()) {
    return {
      verdict: "HOLD",
      reason: "UNKNOWN_SOURCE",
      inputKind,
      capsuleId: ref.capsuleId,
      totalChunksExpected: ref.total,
      chunksReceived: ordered.map((c) => c.index),
      missingChunks: [],
      duplicateChunks: [],
      reorderedFrom,
      expectedSha256: ref.sha256,
      computedSha256,
      utf8ByteLength: rebuiltBytes.byteLength,
      rebuiltText,
      message: "HOLD (UNKNOWN_SOURCE) — Capsule decoded & SHA-256 verified, but integration requires a source identifier.",
      pathwayTrace: buildHoldTrace("KLOTHO"),
    };
  }

  return {
    verdict: "ACCEPT",
    reason: "NONE",
    inputKind,
    capsuleId: ref.capsuleId,
    totalChunksExpected: ref.total,
    chunksReceived: ordered.map((c) => c.index),
    missingChunks: [],
    duplicateChunks: [],
    reorderedFrom,
    expectedSha256: ref.sha256,
    computedSha256,
    utf8ByteLength: rebuiltBytes.byteLength,
    rebuiltText,
    message: `ACCEPT — Verified ${ref.total} chunk(s), exact UTF-8 rebuilt (${rebuiltBytes.byteLength}B), SHA-256 matched.`,
    pathwayTrace: {
      DENDRITE: "PASS",
      SYNAPSE: "PASS",
      HIPPOCAMPUS: "PASS",
      KLOTHO: "PASS",
      AXON: "PASS",
      MITO: "PASS",
    },
  };
}

// ---------- Append-Only Echo Ledger (HIPPOCAMPUS) ----------
function computeTgpscEventHash(entryWithoutHash: Omit<TgpscEchoLedgerEvent, "eventHash">): string {
  return sha256Hex(JSON.stringify(entryWithoutHash));
}

export function createInitialTgpscLedger(): TgpscEchoLedgerEvent[] {
  const now = new Date("2026-12-06T00:50:15.000Z");
  const base: Omit<TgpscEchoLedgerEvent, "eventHash"> = {
    seq: 1,
    eventId: "TGPSC-EVT-0001-GENESIS",
    eventType: "GENESIS",
    root: TGPSC_SPEC.root,
    project: TGPSC_SPEC.project,
    sourceLabel: "CANONICAL_ANCHOR",
    inputKind: "GENESIS",
    capsuleId: null,
    timestampUtc: now.toISOString(),
    timestampBangkok: formatAsiaBangkokTimestamp(now),
    timezone: "Asia/Bangkok",
    payloadSha256: sha256Hex(`${TGPSC_SPEC.root}|${TGPSC_SPEC.project}|GENESIS`),
    utf8ByteLength: 0,
    textPreview: "TGPSC CELL TIME ECHO GENESIS ANCHOR (ADD_MORE_NEVER_ERASE | LAW=LOVE=ANCHOR)",
    prevHash: "GENESIS",
    governance: {
      userProvidedNotVerified: true,
      simulationNotRealOperation: true,
      appendOnly: true,
    },
  };
  return [{ ...base, eventHash: computeTgpscEventHash(base) }];
}

export function appendAcceptedEchoWithRipple(
  ledger: TgpscEchoLedgerEvent[],
  validation: ReceiverValidationResult,
  sourceLabel: string
): TgpscEchoLedgerEvent[] {
  if (validation.verdict !== "ACCEPT" || validation.rebuiltText === null || !validation.computedSha256) {
    throw new Error("KLOTHO_GUARD: Only ACCEPT validated inputs may append Echo events.");
  }
  const cleanSource = sourceLabel.trim();
  if (!cleanSource) {
    throw new Error("UNKNOWN_SOURCE: Source identifier required.");
  }

  const now = new Date();
  const prev = ledger[ledger.length - 1];
  const nextSeq = (prev?.seq ?? 0) + 1;
  const preview = validation.rebuiltText.replace(/\s+/g, " ").trim().slice(0, 96);

  const echoBase: Omit<TgpscEchoLedgerEvent, "eventHash"> = {
    seq: nextSeq,
    eventId: `TGPSC-EVT-${String(nextSeq).padStart(4, "0")}-${validation.computedSha256.slice(0, 8).toUpperCase()}`,
    eventType: "ECHO_ACCEPTED",
    root: TGPSC_SPEC.root,
    project: TGPSC_SPEC.project,
    sourceLabel: cleanSource,
    inputKind:
      validation.inputKind === "EMPTY" ? "PLAIN_UTF8" : validation.inputKind,
    capsuleId: validation.capsuleId,
    timestampUtc: now.toISOString(),
    timestampBangkok: formatAsiaBangkokTimestamp(now),
    timezone: "Asia/Bangkok",
    payloadSha256: validation.computedSha256,
    utf8ByteLength: validation.utf8ByteLength,
    textPreview: preview || "(whitespace-only UTF-8)",
    prevHash: prev?.eventHash ?? "GENESIS",
    governance: {
      userProvidedNotVerified: true,
      simulationNotRealOperation: true,
      appendOnly: true,
    },
  };
  const echoEvent: TgpscEchoLedgerEvent = {
    ...echoBase,
    eventHash: computeTgpscEventHash(echoBase),
  };

  // RIPPLE=IMMEDIATE_ON_ACCEPT (internal immutable echo-ripple event)
  const rippleBase: Omit<TgpscEchoLedgerEvent, "eventHash"> = {
    seq: nextSeq + 1,
    eventId: `TGPSC-RPL-${String(nextSeq + 1).padStart(4, "0")}-${echoEvent.eventHash.slice(0, 8).toUpperCase()}`,
    eventType: "RIPPLE_EMITTED",
    root: TGPSC_SPEC.root,
    project: TGPSC_SPEC.project,
    sourceLabel: "INTERNAL_RIPPLE_ROUTER",
    inputKind: echoBase.inputKind,
    capsuleId: validation.capsuleId,
    timestampUtc: now.toISOString(),
    timestampBangkok: formatAsiaBangkokTimestamp(now),
    timezone: "Asia/Bangkok",
    payloadSha256: echoEvent.payloadSha256,
    utf8ByteLength: validation.utf8ByteLength,
    textPreview: `IMMEDIATE_ON_ACCEPT -> Echo #${nextSeq} (${echoEvent.eventId})`,
    prevHash: echoEvent.eventHash,
    governance: {
      userProvidedNotVerified: true,
      simulationNotRealOperation: true,
      appendOnly: true,
    },
  };
  const rippleEvent: TgpscEchoLedgerEvent = {
    ...rippleBase,
    eventHash: computeTgpscEventHash(rippleBase),
  };

  return [...ledger, echoEvent, rippleEvent];
}

export function verifyTgpscLedgerChain(
  ledger: TgpscEchoLedgerEvent[]
): TgpscLedgerVerifyResult {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, entries: 0, reason: "EMPTY_LEDGER" };
  }
  for (let i = 0; i < ledger.length; i++) {
    const entry = ledger[i];
    const expectedPrev = i === 0 ? "GENESIS" : ledger[i - 1].eventHash;
    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        entries: ledger.length,
        failedSeq: entry.seq,
        reason: "PREV_HASH_BROKEN",
      };
    }
    const { eventHash, ...rest } = entry;
    const recomputed = computeTgpscEventHash(rest);
    if (eventHash !== recomputed) {
      return {
        valid: false,
        entries: ledger.length,
        failedSeq: entry.seq,
        reason: "EVENT_HASH_MISMATCH",
      };
    }
  }
  return { valid: true, entries: ledger.length };
}

// ---------- User-Controlled Persistence Helpers ----------
export function loadTgpscPersistenceEnabled(): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    return localStorage.getItem(TGPSC_PERSISTENCE_PREF_KEY) === "true";
  } catch {
    return false;
  }
}

export function setTgpscPersistenceEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(TGPSC_PERSISTENCE_PREF_KEY, enabled ? "true" : "false");
  } catch {
    // ignore storage limits
  }
}

export function loadTgpscLedger(): TgpscEchoLedgerEvent[] {
  try {
    if (typeof localStorage === "undefined") return createInitialTgpscLedger();
    if (!loadTgpscPersistenceEnabled()) return createInitialTgpscLedger();
    const raw = localStorage.getItem(TGPSC_STORAGE_KEY);
    if (!raw) return createInitialTgpscLedger();
    const parsed = JSON.parse(raw) as TgpscEchoLedgerEvent[];
    const check = verifyTgpscLedgerChain(parsed);
    return check.valid ? parsed : createInitialTgpscLedger();
  } catch {
    return createInitialTgpscLedger();
  }
}

export function saveTgpscLedger(ledger: TgpscEchoLedgerEvent[]): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    const check = verifyTgpscLedgerChain(ledger);
    if (!check.valid) return false;
    localStorage.setItem(TGPSC_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

// ---------- S.E.33 Frame Bridge ----------
export function buildTgpscSe33Frame(
  ledger: TgpscEchoLedgerEvent[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const verify = verifyTgpscLedgerChain(ledger);
  const payloadObj = {
    protocol: "TGPSC_CELL_TIME_ECHO",
    root: TGPSC_SPEC.root,
    project: TGPSC_SPEC.project,
    timezone: TGPSC_SPEC.timezone,
    entries: ledger.length,
    valid: verify.valid,
    headSeq: head?.seq ?? 1,
    headEventId: head?.eventId ?? "GENESIS",
    headHashPrefix: head?.eventHash?.slice(0, 16) ?? "0000000000000000",
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: payloadBytes,
  });
  return decodeSE33Frame(rawBuffer, "TGPSC_CELL_ECHO");
}

// ---------- Export Helper Summary ----------
export function readPersistedTgpscExportSummary(): TgpscExportSummary | null {
  try {
    const enabled = loadTgpscPersistenceEnabled();
    if (typeof localStorage === "undefined" || !enabled) return null;
    const raw = localStorage.getItem(TGPSC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TgpscEchoLedgerEvent[];
    const v = verifyTgpscLedgerChain(parsed);
    if (!v.valid || parsed.length === 0) return null;
    const head = parsed[parsed.length - 1];
    return {
      root: TGPSC_SPEC.root,
      project: TGPSC_SPEC.project,
      totalEvents: parsed.length,
      echoAcceptedCount: parsed.filter((e) => e.eventType === "ECHO_ACCEPTED").length,
      rippleCount: parsed.filter((e) => e.eventType === "RIPPLE_EMITTED").length,
      headHash: head.eventHash,
      headTimestampBangkok: head.timestampBangkok,
      valid: true,
      persistenceMode: "USER_CONTROLLED_SAVED",
    };
  } catch {
    return null;
  }
}

// ---------- Portable Offline Receiver HTML Generator ----------
export function buildPortableTgpscHtml(ledger: TgpscEchoLedgerEvent[]): string {
  const snapshotJson = JSON.stringify(ledger, null, 2);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TGPSC CELL TIME ECHO — Portable Offline Snapshot</title>
  <style>
    body { margin:0; font-family: ui-monospace, monospace; background:#020617; color:#e2e8f0; padding:16px; }
    .card { max-width:900px; margin:0 auto; background:#0f172a; border:1px solid #1e293b; border-radius:12px; padding:16px; }
    h1 { font-size:16px; color:#38bdf8; margin:0 0 8px; }
    .meta { font-size:12px; color:#94a3b8; margin-bottom:12px; }
    pre { background:#020617; border:1px solid #1e293b; padding:12px; border-radius:8px; overflow:auto; font-size:11px; color:#a7f3d0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>TGPSC CELL TIME ECHO :: ${TGPSC_SPEC.root} (${TGPSC_SPEC.project})</h1>
    <div class="meta">MODE=${TGPSC_SPEC.mode} · RUNTIME=${TGPSC_SPEC.runtime} · TIMEZONE=${TGPSC_SPEC.timezone} · USER_PROVIDED != VERIFIED · SIMULATION_NOT_REAL_OPERATION=TRUE</div>
    <pre>${snapshotJson.replace(/</g, "&lt;")}</pre>
  </div>
</body>
</html>`;
}

// ---------- Comprehensive Self-Test Verification Suite ----------
export async function runAllTgpscVerificationChecks(): Promise<TgpscSelfTestReport> {
  const checks: TgpscVerificationItem[] = [];
  let seq = 1;

  const sampleUtf8 =
    "TGPSC ไทย-จีน NEBULA N-001 :: สัญญาณเวลา Asia/Bangkok 🔐\n" +
    "LINE-2: Exact UTF-8 lossless round-trip check · Law = Love = Anchor.";

  // 1. Single-copy GZIP + Base64URL + SHA-256 roundtrip
  try {
    const cap = await encodePortableCapsule(sampleUtf8, 1800);
    const decoded = await validateAndDecodeReceiverInput(cap.combinedOutput, "SELF_TEST_SRC");
    const ok =
      cap.copyMode === "1_COPY_IF_FITS" &&
      decoded.verdict === "ACCEPT" &&
      decoded.rebuiltText === sampleUtf8 &&
      decoded.computedSha256 === cap.sha256;
    checks.push({
      id: seq++,
      name: "GZIP + Base64URL Single-Copy Lossless UTF-8 Round-Trip",
      status: ok ? "PASS" : "FAIL",
      detail: `${cap.utf8ByteLength}B UTF-8 -> ${cap.gzipByteLength}B GZIP -> ${cap.combinedOutput.length} chars`,
    });
  } catch (e) {
    checks.push({ id: seq++, name: "GZIP + Base64URL Single-Copy", status: "FAIL", detail: String(e) });
  }

  // 2. Overflow Safe Chunks + Out-of-Order Reassembly
  try {
    const longText = Array.from({ length: 48 }, (_, i) =>
      `[${i + 1}] NEBULA N-001 ไทย-中文 segment ${Math.sin(i + 1).toFixed(8)} :: SHA256_ANCHOR_${i * 17}`
    ).join("\n");
    const chunked = await encodePortableCapsule(longText, 320);
    const reversedPaste = [...chunked.chunks].reverse().join("\n");
    const decoded = await validateAndDecodeReceiverInput(reversedPaste, "SELF_TEST_CHUNK");
    const ok =
      chunked.copyMode === "SAFE_CHUNKS" &&
      chunked.totalChunks >= 2 &&
      decoded.verdict === "ACCEPT" &&
      decoded.rebuiltText === longText;
    checks.push({
      id: seq++,
      name: "SAFE_CHUNKS Overflow + Out-of-Order Chunk Reordering",
      status: ok ? "PASS" : "FAIL",
      detail: `${chunked.totalChunks} chunks reordered [${decoded.reorderedFrom.join(",")}]`,
    });

    // 3. MISSING_CHUNK=HOLD
    const missingPaste = chunked.chunks.slice(0, chunked.chunks.length - 1).join("\n");
    const missRes = await validateAndDecodeReceiverInput(missingPaste, "SELF_TEST_MISS");
    checks.push({
      id: seq++,
      name: "Fail-Closed Guard: MISSING_CHUNK -> HOLD",
      status: missRes.verdict === "HOLD" && missRes.reason === "MISSING_CHUNK" ? "PASS" : "FAIL",
      detail: missRes.message,
    });

    // 4. DUPLICATE_CHUNK=HOLD
    const dupPaste = [...chunked.chunks, chunked.chunks[0]].join("\n");
    const dupRes = await validateAndDecodeReceiverInput(dupPaste, "SELF_TEST_DUP");
    checks.push({
      id: seq++,
      name: "Fail-Closed Guard: DUPLICATE_CHUNK -> HOLD",
      status: dupRes.verdict === "HOLD" && dupRes.reason === "DUPLICATE_CHUNK" ? "PASS" : "FAIL",
      detail: dupRes.message,
    });

    // 5. MIXED_CAPSULE=HOLD
    const otherCap = await encodePortableCapsule("Other capsule content", 1800);
    const mixedPaste = `${chunked.chunks[0]}\n${otherCap.chunks[0]}`;
    const mixRes = await validateAndDecodeReceiverInput(mixedPaste, "SELF_TEST_MIX");
    checks.push({
      id: seq++,
      name: "Fail-Closed Guard: MIXED_CAPSULE -> HOLD",
      status: mixRes.verdict === "HOLD" && mixRes.reason === "MIXED_CAPSULE" ? "PASS" : "FAIL",
      detail: mixRes.message,
    });
  } catch (e) {
    checks.push({ id: seq++, name: "Chunk Guard Tests", status: "FAIL", detail: String(e) });
  }

  // 6. CORRUPTED_DATA & INVALID_CHECKSUM -> HOLD
  try {
    const cap = await encodePortableCapsule("Integrity check payload", 1800);
    const parts = cap.singleCopyString.split("|");
    parts[3] = "f".repeat(64); // tamper SHA-256 while keeping valid GZIP
    const tamperedHashRes = await validateAndDecodeReceiverInput(parts.join("|"), "SELF_TEST_HASH");
    const corruptDataRes = await validateAndDecodeReceiverInput("TGPSC1|S|BAD|!!!notb64!!!", "SELF_TEST_CORRUPT");
    const ok =
      tamperedHashRes.verdict === "HOLD" &&
      tamperedHashRes.reason === "INVALID_CHECKSUM" &&
      corruptDataRes.verdict === "HOLD" &&
      corruptDataRes.reason === "CORRUPTED_DATA";
    checks.push({
      id: seq++,
      name: "Fail-Closed Guard: CORRUPTED_DATA & INVALID_CHECKSUM -> HOLD",
      status: ok ? "PASS" : "FAIL",
      detail: `${tamperedHashRes.reason} & ${corruptDataRes.reason}`,
    });
  } catch (e) {
    checks.push({ id: seq++, name: "Tamper & Corruption Guards", status: "FAIL", detail: String(e) });
  }

  // 7. INCOMPLETE_INPUT=WAIT & UNKNOWN_SOURCE=HOLD
  try {
    const waitRes = await validateAndDecodeReceiverInput("   ", "SRC");
    const unkRes = await validateAndDecodeReceiverInput("Valid UTF-8 source without label", "  ");
    const ok =
      waitRes.verdict === "WAIT" &&
      waitRes.reason === "INCOMPLETE_INPUT" &&
      unkRes.verdict === "HOLD" &&
      unkRes.reason === "UNKNOWN_SOURCE";
    checks.push({
      id: seq++,
      name: "Fail-Closed Guard: INCOMPLETE_INPUT -> WAIT & UNKNOWN_SOURCE -> HOLD",
      status: ok ? "PASS" : "FAIL",
      detail: `${waitRes.verdict}/${waitRes.reason} & ${unkRes.verdict}/${unkRes.reason}`,
    });
  } catch (e) {
    checks.push({ id: seq++, name: "Wait & Unknown Source Guards", status: "FAIL", detail: String(e) });
  }

  // 8. Append-Only Ledger Echo + Immediate Ripple + Chain Verification
  try {
    const baseLedger = createInitialTgpscLedger();
    const cap = await encodePortableCapsule(sampleUtf8, 1800);
    const dec = await validateAndDecodeReceiverInput(cap.singleCopyString, "SELF_TEST_LEDGER");
    const nextLedger = appendAcceptedEchoWithRipple(baseLedger, dec, "SELF_TEST_LEDGER");
    const verify = verifyTgpscLedgerChain(nextLedger);
    const frame = buildTgpscSe33Frame(nextLedger, 77001n);
    const ok =
      nextLedger.length === 3 &&
      nextLedger[1].eventType === "ECHO_ACCEPTED" &&
      nextLedger[2].eventType === "RIPPLE_EMITTED" &&
      verify.valid &&
      frame.isValid &&
      frame.header.magic === 0x33;
    checks.push({
      id: seq++,
      name: "Append-Only Echo + Immediate Ripple + S.E.33 Wire Bridge",
      status: ok ? "PASS" : "FAIL",
      detail: `entries=${nextLedger.length}, chainValid=${verify.valid}, se33Valid=${frame.isValid}`,
    });
  } catch (e) {
    checks.push({ id: seq++, name: "Ledger & S.E.33 Frame Bridge", status: "FAIL", detail: String(e) });
  }

  const passedCount = checks.filter((c) => c.status === "PASS").length;
  return {
    executedAt: new Date().toISOString(),
    totalChecks: checks.length,
    passedCount,
    allPassed: passedCount === checks.length,
    checks,
  };
}
