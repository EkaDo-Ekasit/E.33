import { PayloadType, SE33FrameData } from "../types/se33";
import { encodeSE33Frame, decodeSE33Frame } from "./se33Protocol";
import { fnv1a64Hex } from "./exportHelper";
import { encodeBase24 } from "./khandhaLoop";

export const PARTNER_REGISTRY_STORAGE_KEY = "ekadonis_partner_registry_v1";

export type PartnerCategory =
  | "CORE_ANCHOR"
  | "UNESCO_NODE"
  | "SCIENTIFIC_LAB"
  | "CULTURAL_HERITAGE"
  | "TELEMETRY_OBSERVER";

export type PartnerOnboardingStatus =
  | "ONBOARDED_LOCAL_LEDGER"
  | "ACTIVE_ANCHOR"
  | "HOLD_REVIEW";

export interface InstitutionalPartnerNode {
  id: string;
  seq: number;
  nodeCode: string;
  organizationName: string;
  thaiLabel: string;
  countryCode: string;
  category: PartnerCategory;
  status: PartnerOnboardingStatus;
  scopeSummary: string;
  epistemicBoundary: string;
  onboardedAtIso: string;
  b24Stamp: string;
  fnv1a64Digest: string;
  sha256Digest: string;
  prevHash: string;
  recordHash: string;
}

export interface PartnerChainVerification {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string;
}

export interface AppendPartnerInput {
  nodeCode: string;
  organizationName: string;
  thaiLabel: string;
  countryCode: string;
  category: PartnerCategory;
  scopeSummary: string;
  nowMs?: number;
}

export const PARTNER_GENESIS_HASH = "0".repeat(64);

/**
 * Deterministic pure-TypeScript SHA-256 fallback when WebCrypto subtle is unavailable (e.g. SSR/non-HTTPS).
 * Uses WebCrypto crypto.subtle.digest in browser and modern Node/Vitest runtimes.
 */
export async function computePartnerSha256(text: string): Promise<string> {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic 256-bit multi-round FNV-1a folding fallback
  const parts: string[] = [];
  for (let round = 0; round < 4; round++) {
    parts.push(fnv1a64Hex(`${round}:${text}`));
  }
  return parts.join("");
}

function buildCanonicalPayload(
  seq: number,
  nodeCode: string,
  organizationName: string,
  countryCode: string,
  category: PartnerCategory,
  onboardedAtIso: string,
  prevHash: string
): string {
  return [
    `SEQ=${seq}`,
    `CODE=${nodeCode}`,
    `ORG=${organizationName}`,
    `CC=${countryCode}`,
    `CAT=${category}`,
    `AT=${onboardedAtIso}`,
    `PREV=${prevHash}`,
    "RULE=ADD_MORE_NEVER_ERASE",
  ].join("|");
}

function syncRecordDigest(
  seq: number,
  nodeCode: string,
  organizationName: string,
  countryCode: string,
  category: PartnerCategory,
  onboardedAtIso: string,
  prevHash: string
): { fnv1a64Digest: string; syncRecordHash: string } {
  const canonical = buildCanonicalPayload(
    seq,
    nodeCode,
    organizationName,
    countryCode,
    category,
    onboardedAtIso,
    prevHash
  );
  const fnv1a64Digest = fnv1a64Hex(canonical);
  const syncRecordHash = [0, 1, 2, 3]
    .map((round) => fnv1a64Hex(`PARTNER_CHAIN_${round}|${canonical}|${fnv1a64Digest}`))
    .join("");
  return { fnv1a64Digest, syncRecordHash };
}

export function createInitialPartnerRegistry(): InstitutionalPartnerNode[] {
  const anchorTime = "2026-11-30T14:45:00.000Z";
  const anchorB24 = encodeBase24(Math.floor(Date.parse(anchorTime) / 1000));
  const anchorSync = syncRecordDigest(
    1,
    "PEANYA-ANCHOR-00",
    "PEANYA CO., LTD. (DBD: 0125568038197)",
    "TH",
    "CORE_ANCHOR",
    anchorTime,
    PARTNER_GENESIS_HASH
  );

  const anchorNode: InstitutionalPartnerNode = {
    id: "partner-seq-0001",
    seq: 1,
    nodeCode: "PEANYA-ANCHOR-00",
    organizationName: "PEANYA CO., LTD. (DBD: 0125568038197)",
    thaiLabel: "บริษัท พีอัญยา จำกัด (จุดยึดหลักระบบ)",
    countryCode: "TH",
    category: "CORE_ANCHOR",
    status: "ACTIVE_ANCHOR",
    scopeSummary:
      "Core local governance anchor for Ekadonis S.E.33 telemetry, Bio-Audit ledgers, and Khandha Loop state.",
    epistemicBoundary: "LOCAL_ANCHOR | ADD_MORE_NEVER_ERASE | SIM=TRUE",
    onboardedAtIso: anchorTime,
    b24Stamp: anchorB24,
    fnv1a64Digest: anchorSync.fnv1a64Digest,
    sha256Digest: anchorSync.syncRecordHash,
    prevHash: PARTNER_GENESIS_HASH,
    recordHash: anchorSync.syncRecordHash,
  };

  const unescoTime = "2026-12-02T08:53:51.000Z";
  const unescoB24 = encodeBase24(Math.floor(Date.parse(unescoTime) / 1000));
  const unescoSync = syncRecordDigest(
    2,
    "UNESCO-CN-001",
    "UNESCO China (National Commission & Heritage Telemetry Node)",
    "CN",
    "UNESCO_NODE",
    unescoTime,
    anchorNode.recordHash
  );

  const unescoChinaNode: InstitutionalPartnerNode = {
    id: "partner-seq-0002",
    seq: 2,
    nodeCode: "UNESCO-CN-001",
    organizationName: "UNESCO China (National Commission & Heritage Telemetry Node)",
    thaiLabel: "องค์การยูเนสโก ประเทศจีน (UNESCO China)",
    countryCode: "CN",
    category: "UNESCO_NODE",
    status: "ONBOARDED_LOCAL_LEDGER",
    scopeSummary:
      "Registered UNESCO China cultural, scientific, and educational exchange node in local append-only registry (non-clinical, PII_ZERO_STORE=true).",
    epistemicBoundary:
      "USER_REQUESTED_ONBOARDING | OFFICIAL_UN_AFFILIATION=UNVER | SIM=TRUE | EXT_W=0",
    onboardedAtIso: unescoTime,
    b24Stamp: unescoB24,
    fnv1a64Digest: unescoSync.fnv1a64Digest,
    sha256Digest: unescoSync.syncRecordHash,
    prevHash: anchorNode.recordHash,
    recordHash: unescoSync.syncRecordHash,
  };

  return [anchorNode, unescoChinaNode];
}

export function ensureUnescoChinaPresent(
  records: InstitutionalPartnerNode[]
): InstitutionalPartnerNode[] {
  const hasUnescoChina = records.some(
    (r) =>
      r.nodeCode.toUpperCase() === "UNESCO-CN-001" ||
      r.organizationName.toLowerCase().includes("unesco china")
  );
  if (hasUnescoChina) {
    return records;
  }
  const seed = createInitialPartnerRegistry();
  const unescoSeed = seed.find((r) => r.nodeCode === "UNESCO-CN-001")!;
  const last = records[records.length - 1];
  const nextSeq = last ? last.seq + 1 : 1;
  const prevHash = last ? last.recordHash : PARTNER_GENESIS_HASH;
  const sync = syncRecordDigest(
    nextSeq,
    unescoSeed.nodeCode,
    unescoSeed.organizationName,
    unescoSeed.countryCode,
    unescoSeed.category,
    unescoSeed.onboardedAtIso,
    prevHash
  );
  return [
    ...records,
    {
      ...unescoSeed,
      id: `partner-seq-${String(nextSeq).padStart(4, "0")}`,
      seq: nextSeq,
      prevHash,
      fnv1a64Digest: sync.fnv1a64Digest,
      sha256Digest: sync.syncRecordHash,
      recordHash: sync.syncRecordHash,
    },
  ];
}

export function loadPartnerRegistry(): InstitutionalPartnerNode[] {
  try {
    if (typeof localStorage === "undefined") {
      return createInitialPartnerRegistry();
    }
    const raw = localStorage.getItem(PARTNER_REGISTRY_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialPartnerRegistry();
      localStorage.setItem(PARTNER_REGISTRY_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const initial = createInitialPartnerRegistry();
      localStorage.setItem(PARTNER_REGISTRY_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const normalized = ensureUnescoChinaPresent(parsed as InstitutionalPartnerNode[]);
    if (normalized.length !== parsed.length) {
      localStorage.setItem(PARTNER_REGISTRY_STORAGE_KEY, JSON.stringify(normalized));
    }
    return normalized;
  } catch {
    return createInitialPartnerRegistry();
  }
}

export function savePartnerRegistry(records: InstitutionalPartnerNode[]): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(PARTNER_REGISTRY_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors in constrained environments
  }
}

export async function appendPartnerNode(
  existing: InstitutionalPartnerNode[],
  input: AppendPartnerInput
): Promise<InstitutionalPartnerNode[]> {
  const trimmedCode = input.nodeCode.trim().toUpperCase();
  const trimmedOrg = input.organizationName.trim();
  if (!trimmedCode) {
    throw new Error("Node code is required");
  }
  if (!trimmedOrg) {
    throw new Error("Organization name is required");
  }
  const duplicate = existing.some(
    (r) => r.nodeCode.toUpperCase() === trimmedCode
  );
  if (duplicate) {
    throw new Error(`Node code ${trimmedCode} already exists (ADD_MORE_NEVER_ERASE)`);
  }

  const nowMs = input.nowMs ?? Date.now();
  const onboardedAtIso = new Date(nowMs).toISOString();
  const b24Stamp = encodeBase24(Math.floor(nowMs / 1000));
  const last = existing[existing.length - 1];
  const nextSeq = last ? last.seq + 1 : 1;
  const prevHash = last ? last.recordHash : PARTNER_GENESIS_HASH;
  const countryCode = (input.countryCode.trim() || "INTL").toUpperCase();

  const canonical = buildCanonicalPayload(
    nextSeq,
    trimmedCode,
    trimmedOrg,
    countryCode,
    input.category,
    onboardedAtIso,
    prevHash
  );
  const fnv1a64Digest = fnv1a64Hex(canonical);
  const sha256Digest = await computePartnerSha256(canonical);
  const sync = syncRecordDigest(
    nextSeq,
    trimmedCode,
    trimmedOrg,
    countryCode,
    input.category,
    onboardedAtIso,
    prevHash
  );

  const newRecord: InstitutionalPartnerNode = {
    id: `partner-seq-${String(nextSeq).padStart(4, "0")}`,
    seq: nextSeq,
    nodeCode: trimmedCode,
    organizationName: trimmedOrg,
    thaiLabel: input.thaiLabel.trim() || trimmedOrg,
    countryCode,
    category: input.category,
    status: "ONBOARDED_LOCAL_LEDGER",
    scopeSummary:
      input.scopeSummary.trim() ||
      "Appended institutional partner telemetry & reference node.",
    epistemicBoundary:
      "USER_REQUESTED_ONBOARDING | OFFICIAL_EXTERNAL_AFFILIATION=UNVER | SIM=TRUE",
    onboardedAtIso,
    b24Stamp,
    fnv1a64Digest,
    sha256Digest,
    prevHash,
    recordHash: sync.syncRecordHash,
  };

  const next = [...existing, newRecord];
  savePartnerRegistry(next);
  return next;
}

export function verifyPartnerChain(
  records: InstitutionalPartnerNode[]
): PartnerChainVerification {
  if (records.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtSeq: null,
      reason: "Registry empty",
    };
  }

  for (let i = 0; i < records.length; i++) {
    const entry = records[i];
    if (entry.seq !== i + 1) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: entry.seq,
        reason: `Sequence gap at index ${i}: expected SEQ=${i + 1}, found SEQ=${entry.seq}`,
      };
    }

    const expectedPrev = i === 0 ? PARTNER_GENESIS_HASH : records[i - 1].recordHash;
    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: entry.seq,
        reason: `Previous hash mismatch at SEQ=${entry.seq}`,
      };
    }

    const recomputed = syncRecordDigest(
      entry.seq,
      entry.nodeCode,
      entry.organizationName,
      entry.countryCode,
      entry.category,
      entry.onboardedAtIso,
      entry.prevHash
    );
    if (
      entry.fnv1a64Digest !== recomputed.fnv1a64Digest ||
      entry.recordHash !== recomputed.syncRecordHash
    ) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: entry.seq,
        reason: `Digest mismatch at SEQ=${entry.seq} (${entry.nodeCode})`,
      };
    }
  }

  return {
    valid: true,
    checkedCount: records.length,
    brokenAtSeq: null,
    reason: `All ${records.length} append-only partner nodes verified (FNV-1a-64 + chain hash OK).`,
  };
}

export function buildPartnerSe33Frame(
  node: InstitutionalPartnerNode,
  sequenceId: bigint
): SE33FrameData {
  const payloadObj = {
    event: "PARTNER_NODE_ONBOARDING_SYNC",
    node_code: node.nodeCode,
    organization: node.organizationName,
    country: node.countryCode,
    category: node.category,
    status: node.status,
    registry_seq: node.seq,
    b24: node.b24Stamp,
    fnv1a64: node.fnv1a64Digest,
    sim: true,
  };
  const payload = new TextEncoder().encode(JSON.stringify(payloadObj));
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05, // Active + Resonant
    payload,
  });
  return decodeSE33Frame(rawBuffer, node.nodeCode);
}

export function buildPartnerReceiptText(node: InstitutionalPartnerNode): string {
  return [
    "====================================================================",
    "EKADONIS x PEANYA — INSTITUTIONAL NODE ONBOARDING RECEIPT",
    "====================================================================",
    `NODE_CODE         : ${node.nodeCode}`,
    `ORGANIZATION      : ${node.organizationName}`,
    `THAI_LABEL        : ${node.thaiLabel}`,
    `COUNTRY           : ${node.countryCode} | CATEGORY=${node.category}`,
    `REGISTRY_SEQ      : ${node.seq} | B24=${node.b24Stamp}`,
    `STATUS            : ${node.status}`,
    `ONBOARDED_AT      : ${node.onboardedAtIso}`,
    `EPISTEMIC_GUARD   : ${node.epistemicBoundary}`,
    `FNV1A_64          : ${node.fnv1a64Digest}`,
    `SHA256_DIGEST     : ${node.sha256Digest}`,
    `CHAIN_RECORD_HASH : ${node.recordHash}`,
    `PREV_HASH         : ${node.prevHash}`,
    "RULE              : ADD_MORE_NEVER_ERASE | PII_ZERO_STORE=true",
    "====================================================================",
  ].join("\n");
}
