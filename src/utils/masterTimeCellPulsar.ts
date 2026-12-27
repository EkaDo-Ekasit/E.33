import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { encodeBase24 } from "./khandhaLoop";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// MASTER_BOARD = NS-TC-000001 | CELL_ID = NS-TC-000001
// MODE         = ONE_DIGITAL_TIME_CELL | ENGINE = PULSAR
// STORAGE      = APPEND-ONLY | HISTORY = KEEP-ORIGINAL | UPDATE = ADD-WITHOUT-ERASE
// TZM          = ASIA_BANGKOK_TO_UTC
// NO_DUPLICATE_CELL=TRUE | NO_FAKE_HASH=TRUE | NO_SECRET_DISCLOSURE=TRUE
// SIM=TRUE | PHYS=NOT_CLAIM
// ============================================================================

export const MASTER_TIME_CELL_STORAGE_KEY =
  "ekadonis_master_board_ns_tc_000001_pulsar_v1";

export const MASTER_TIME_CELL_SPEC = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  mode: "ONE_DIGITAL_TIME_CELL",
  engine: "PULSAR",
  storage: "APPEND-ONLY",
  history: "KEEP-ORIGINAL",
  updatePolicy: "ADD-WITHOUT-ERASE",
  tzm: "ASIA_BANGKOK_TO_UTC",
  noDuplicateCell: true,
  noFakeHash: true,
  noSecretDisclosure: true,
  sim: true,
  phys: "NOT_CLAIM",
} as const;

export const DEFAULT_MASTER_TIME_CELL_BLOCK = `MASTER_BOARD=NS-TC-000001
CELL_ID=NS-TC-000001
MODE=ONE_DIGITAL_TIME_CELL
ENGINE=PULSAR
STORAGE=APPEND-ONLY
HISTORY=KEEP-ORIGINAL
UPDATE=ADD-WITHOUT-ERASE
TZM=ASIA_BANGKOK_TO_UTC
NO_DUPLICATE_CELL=TRUE
NO_FAKE_HASH=TRUE
NO_SECRET_DISCLOSURE=TRUE
SIM=TRUE
PHYS=NOT_CLAIM`;

export type MasterTimeCellEventType =
  | "GENESIS_ANCHOR"
  | "PULSAR_PULSE"
  | "ADD_WITHOUT_ERASE_UPDATE"
  | "TZM_CONVERSION_SYNC"
  | "CAPSULE_IMPORT";

export interface TzmDualTimestamp {
  inputRaw: string;
  bangkokIso: string; // YYYY-MM-DDTHH:mm:ss.sss+07:00
  utcIso: string; // YYYY-MM-DDTHH:mm:ss.sssZ
  epochMs: number;
  b24Stamp: string;
  pulsarPhaseDeg: number;
}

export interface MasterTimeCellPayload {
  masterBoard: "NS-TC-000001";
  cellId: "NS-TC-000001";
  eventId: string;
  eventType: MasterTimeCellEventType;
  supersedesEventId: string | null;
  engine: "PULSAR";
  mode: "ONE_DIGITAL_TIME_CELL";
  sourceLabel: string;
  note: string;
  payloadSummary: string;
  tzm: TzmDualTimestamp;
  sim: true;
  phys: "NOT_CLAIM";
}

export interface MasterTimeCellLedgerEntry {
  seq: number;
  payload: MasterTimeCellPayload;
  previousHash: string;
  entryHash: string;
}

export interface MasterTimeCellExportSummary {
  masterBoard: string;
  cellId: string;
  mode: string;
  engine: string;
  storage: string;
  history: string;
  updatePolicy: string;
  tzmMode: string;
  totalEntries: number;
  latestEventId: string;
  latestBangkokIso: string;
  latestUtcIso: string;
  pulsarPhaseDeg: number;
  headHash: string;
  valid: boolean;
  sim: boolean;
  phys: string;
}

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function pad3(n: number): string {
  return String(n).padStart(3, "0");
}

/**
 * Formats an exact epoch (ms) into canonical Asia/Bangkok (+07:00) ISO-8601 string.
 */
export function formatBangkokIsoFromMs(epochMs: number): string {
  const d = new Date(epochMs + BANGKOK_OFFSET_MS);
  const year = d.getUTCFullYear();
  const month = pad2(d.getUTCMonth() + 1);
  const day = pad2(d.getUTCDate());
  const hour = pad2(d.getUTCHours());
  const min = pad2(d.getUTCMinutes());
  const sec = pad2(d.getUTCSeconds());
  const ms = pad3(d.getUTCMilliseconds());
  return `${year}-${month}-${day}T${hour}:${min}:${sec}.${ms}+07:00`;
}

/**
 * Deterministic simulated PULSAR phase angle (0..360 deg) over an 86400s sidereal-like cycle.
 */
export function computeSimulatedPulsarPhaseDeg(epochMs: number): number {
  const periodMs = 86400_000;
  const mod = ((epochMs % periodMs) + periodMs) % periodMs;
  return Number(((mod / periodMs) * 360).toFixed(3));
}

/**
 * Converts a timestamp string (assumed Asia/Bangkok +07:00 if no offset/Z is given)
 * into dual-locked Asia/Bangkok (+07:00) & UTC (Z) timestamps.
 * Never alters original inputRaw (HISTORY=KEEP-ORIGINAL).
 */
export function convertAsiaBangkokToUtc(input: string): {
  ok: boolean;
  error?: string;
  tzm?: TzmDualTimestamp;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: "TZM: Timestamp input cannot be empty." };
  }

  // Accept "YYYY-MM-DD HH:mm[:ss[.sss]]" or ISO with optional Z or ±HH:MM offset
  const normalizedSpace = trimmed.replace(" ", "T");
  const hasExplicitTz = /(Z|[+-]\d{2}:\d{2})$/i.test(normalizedSpace);
  const hasSeconds = /T\d{2}:\d{2}:\d{2}/.test(normalizedSpace);
  const withSeconds = hasSeconds
    ? normalizedSpace
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(normalizedSpace)
      ? normalizedSpace.replace(/(T\d{2}:\d{2})/, "$1:00")
      : normalizedSpace;

  const isoToParse = hasExplicitTz ? withSeconds : `${withSeconds}+07:00`;
  const epochMs = Date.parse(isoToParse);
  if (!Number.isFinite(epochMs)) {
    return {
      ok: false,
      error: `TZM=ASIA_BANGKOK_TO_UTC: Invalid timestamp format "${trimmed}". Use ISO-8601 (e.g. 2026-12-10T19:30:00+07:00).`,
    };
  }

  const utcIso = new Date(epochMs).toISOString();
  const bangkokIso = formatBangkokIsoFromMs(epochMs);
  const b24Stamp = encodeBase24(Math.floor(epochMs / 1000) % 24 ** 4).padStart(4, "B");
  const pulsarPhaseDeg = computeSimulatedPulsarPhaseDeg(epochMs);

  return {
    ok: true,
    tzm: {
      inputRaw: trimmed,
      bangkokIso,
      utcIso,
      epochMs,
      b24Stamp,
      pulsarPhaseDeg,
    },
  };
}

/**
 * NO_FAKE_HASH=TRUE: Detects placeholder, zeroed, repeated, or malformed hashes.
 */
export function isSuspectedFakeHash(hash: string): boolean {
  const normalized = hash.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalized)) return true;
  if (/^(.)\1{15,}$/.test(normalized)) return true;
  if (/^(01234567|deadbeef|cafebabe|12345678|abcdef01)/.test(normalized)) return true;
  return false;
}

/**
 * NO_SECRET_DISCLOSURE=TRUE: Fail-closed scanner preventing API keys, private keys, or tokens
 * from being written into the append-only ledger.
 */
export function scanForSecretDisclosure(text: string): string[] {
  const findings: string[] = [];
  if (!text) return findings;

  if (/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/i.test(text)) {
    findings.push("NO_SECRET_DISCLOSURE: Private key PEM block detected.");
  }
  if (/\b(AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z_-]{16,}|ghp_[0-9A-Za-z]{20,}|gho_[0-9A-Za-z]{20,}|xoxb-[0-9A-Za-z-]{15,}|AKIA[0-9A-Z]{16})\b/.test(text)) {
    findings.push("NO_SECRET_DISCLOSURE: Credential or API token pattern detected.");
  }
  const secretAssignMatch = text.match(
    /\b(?:API_KEY|SECRET_KEY|ACCESS_TOKEN|PRIVATE_KEY|PASSWORD|BEARER)\s*[:=]\s*([^\s,;]+)/i
  );
  if (secretAssignMatch) {
    const val = secretAssignMatch[1].replace(/^["']|["']$/g, "");
    if (!/^(REDACTED|\[REDACTED\]|NOT_DISCLOSED|HELD|NONE|FALSE)$/i.test(val)) {
      findings.push("NO_SECRET_DISCLOSURE: Raw secret assignment detected.");
    }
  }
  if (/\b(?:fake_hash|dummy_hash|mock_hash|placeholder_hash)\b/i.test(text)) {
    findings.push("NO_FAKE_HASH: Fake or placeholder hash keyword is prohibited.");
  }
  return findings;
}

/**
 * Checks physical/clinical false claims & duplicate-cell attempts in payload text.
 */
export function scanMasterCellPolicyViolations(text: string): string[] {
  const issues: string[] = [...scanForSecretDisclosure(text)];
  if (
    /\b(PHYS\s*=\s*(TRUE|CLAIM|CLAIMED|VERIFIED|ACTIVE)|CLINICAL_VALIDATION\s*=\s*ESTABLISHED|PHYSICAL_OPERATION\s*=\s*TRUE|SIM\s*=\s*FALSE)\b/i.test(
      text
    )
  ) {
    issues.push("SIM=TRUE & PHYS=NOT_CLAIM: Physical or clinical execution claims are blocked.");
  }
  if (/\b(NO_DUPLICATE_CELL\s*=\s*FALSE|NO_FAKE_HASH\s*=\s*FALSE|NO_SECRET_DISCLOSURE\s*=\s*FALSE)\b/i.test(text)) {
    issues.push("INVARIANT_LOCK: Cannot disable NO_DUPLICATE_CELL, NO_FAKE_HASH, or NO_SECRET_DISCLOSURE.");
  }
  return issues;
}

/**
 * Computes real SHA-256 hex digest using pure-JS RFC 6234 SHA-256 (deterministic across Web & Node).
 */
export function computeMasterCellEntryHash(
  seq: number,
  payload: MasterTimeCellPayload,
  previousHash: string
): string {
  const digest = sha256Hex(
    JSON.stringify({
      seq,
      payload,
      previousHash,
    })
  );
  if (isSuspectedFakeHash(digest)) {
    throw new Error("NO_FAKE_HASH invariant check rejected malformed digest.");
  }
  return digest;
}

/**
 * Optional async WebCrypto SHA-256 cross-check to prove 1:1 parity with browser hardware crypto.
 */
export async function verifyRealSha256Parity(
  entry: MasterTimeCellLedgerEntry
): Promise<{ matches: boolean; webCryptoHex: string }> {
  const canonical = JSON.stringify({
    seq: entry.seq,
    payload: entry.payload,
    previousHash: entry.previousHash,
  });
  const pureHex = sha256Hex(canonical);
  if (typeof globalThis !== "undefined" && globalThis.crypto?.subtle) {
    const bytes = new TextEncoder().encode(canonical);
    const buf = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    const webCryptoHex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return {
      matches: pureHex === entry.entryHash && webCryptoHex === entry.entryHash,
      webCryptoHex,
    };
  }
  return {
    matches: pureHex === entry.entryHash,
    webCryptoHex: pureHex,
  };
}

export function createInitialMasterTimeCellLedger(): MasterTimeCellLedgerEntry[] {
  const converted = convertAsiaBangkokToUtc("2026-12-10T19:22:52.000+07:00");
  if (!converted.ok || !converted.tzm) {
    throw new Error("Failed to construct genesis Bangkok->UTC timestamp.");
  }

  const payload: MasterTimeCellPayload = {
    masterBoard: "NS-TC-000001",
    cellId: "NS-TC-000001",
    eventId: "PULSAR-NS-TC-000001-0001",
    eventType: "GENESIS_ANCHOR",
    supersedesEventId: null,
    engine: "PULSAR",
    mode: "ONE_DIGITAL_TIME_CELL",
    sourceLabel: "CANONICAL_MASTER_BOARD",
    note: "Genesis One Digital Time Cell anchor on MASTER_BOARD=NS-TC-000001 with ENGINE=PULSAR, STORAGE=APPEND-ONLY, HISTORY=KEEP-ORIGINAL, and TZM=ASIA_BANGKOK_TO_UTC.",
    payloadSummary:
      "NO_DUPLICATE_CELL=TRUE | NO_FAKE_HASH=TRUE | NO_SECRET_DISCLOSURE=TRUE | SIM=TRUE | PHYS=NOT_CLAIM",
    tzm: converted.tzm,
    sim: true,
    phys: "NOT_CLAIM",
  };

  const entryHash = computeMasterCellEntryHash(1, payload, "GENESIS");
  return [
    {
      seq: 1,
      payload,
      previousHash: "GENESIS",
      entryHash,
    },
  ];
}

export interface AppendMasterTimeCellInput {
  masterBoard?: string;
  cellId?: string;
  eventId: string;
  eventType: MasterTimeCellEventType;
  supersedesEventId?: string | null;
  sourceLabel: string;
  note: string;
  payloadSummary: string;
  bangkokTimestampInput: string;
}

/**
 * Append-only update (ADD-WITHOUT-ERASE, HISTORY=KEEP-ORIGINAL).
 * Fail-closed against duplicate cells, duplicate event IDs, invalid TZM timestamps,
 * secret disclosure, fake hashes, or physical claims.
 */
export function appendMasterTimeCellEntry(
  ledger: MasterTimeCellLedgerEntry[],
  input: AppendMasterTimeCellInput
): {
  ok: boolean;
  holdReasons: string[];
  nextLedger: MasterTimeCellLedgerEntry[];
} {
  const holdReasons: string[] = [];

  if (!Array.isArray(ledger) || ledger.length === 0) {
    holdReasons.push("STORAGE=APPEND-ONLY: Existing genesis ledger is required.");
    return { ok: false, holdReasons, nextLedger: ledger };
  }

  const reqBoard = (input.masterBoard ?? MASTER_TIME_CELL_SPEC.masterBoard).trim();
  const reqCellId = (input.cellId ?? MASTER_TIME_CELL_SPEC.cellId).trim();

  if (reqBoard !== MASTER_TIME_CELL_SPEC.masterBoard) {
    holdReasons.push(
      `NO_DUPLICATE_CELL=TRUE: MASTER_BOARD locked to ${MASTER_TIME_CELL_SPEC.masterBoard} (got ${reqBoard || "EMPTY"}).`
    );
  }
  if (reqCellId !== MASTER_TIME_CELL_SPEC.cellId) {
    holdReasons.push(
      `NO_DUPLICATE_CELL=TRUE: Only ONE_DIGITAL_TIME_CELL (${MASTER_TIME_CELL_SPEC.cellId}) is permitted; duplicate cell ${reqCellId || "EMPTY"} rejected.`
    );
  }

  const eventId = input.eventId.trim();
  if (!eventId) {
    holdReasons.push("Missing eventId.");
  } else if (ledger.some((e) => e.payload.eventId === eventId)) {
    holdReasons.push(
      `HISTORY=KEEP-ORIGINAL & UPDATE=ADD-WITHOUT-ERASE: eventId "${eventId}" already exists; overwrite forbidden.`
    );
  }

  if (input.supersedesEventId && !ledger.some((e) => e.payload.eventId === input.supersedesEventId)) {
    holdReasons.push(
      `ADD-WITHOUT-ERASE: supersedesEventId "${input.supersedesEventId}" not found in original history.`
    );
  }

  const sourceLabel = input.sourceLabel.trim();
  if (!sourceLabel || sourceLabel.toUpperCase() === "UNKNOWN") {
    holdReasons.push("UNKNOWN_SOURCE=HOLD: non-empty explicit sourceLabel required.");
  }

  const combinedText = `${sourceLabel}\n${input.note}\n${input.payloadSummary}`;
  holdReasons.push(...scanMasterCellPolicyViolations(combinedText));

  const tzmResult = convertAsiaBangkokToUtc(input.bangkokTimestampInput);
  if (!tzmResult.ok || !tzmResult.tzm) {
    holdReasons.push(tzmResult.error ?? "TZM=ASIA_BANGKOK_TO_UTC conversion failed.");
  }

  const chainCheck = verifyMasterTimeCellLedger(ledger);
  if (!chainCheck.valid) {
    holdReasons.push(
      `Existing ledger integrity invalid at seq=${chainCheck.failedSeq ?? "?"}.`
    );
  }

  if (holdReasons.length > 0 || !tzmResult.tzm) {
    return { ok: false, holdReasons, nextLedger: ledger };
  }

  const head = ledger[ledger.length - 1];
  const nextSeq = head.seq + 1;
  const payload: MasterTimeCellPayload = {
    masterBoard: "NS-TC-000001",
    cellId: "NS-TC-000001",
    eventId,
    eventType: input.eventType,
    supersedesEventId: input.supersedesEventId?.trim() || null,
    engine: "PULSAR",
    mode: "ONE_DIGITAL_TIME_CELL",
    sourceLabel,
    note: input.note.trim(),
    payloadSummary: input.payloadSummary.trim(),
    tzm: tzmResult.tzm,
    sim: true,
    phys: "NOT_CLAIM",
  };

  const entryHash = computeMasterCellEntryHash(nextSeq, payload, head.entryHash);
  return {
    ok: true,
    holdReasons: [],
    nextLedger: [
      ...ledger,
      {
        seq: nextSeq,
        payload,
        previousHash: head.entryHash,
        entryHash,
      },
    ],
  };
}

export function verifyMasterTimeCellLedger(ledger: MasterTimeCellLedgerEntry[]): {
  valid: boolean;
  failedSeq: number | null;
  reason?: string;
} {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, failedSeq: 0, reason: "Empty ledger." };
  }

  const seenEventIds = new Set<string>();
  let expectedPrev = "GENESIS";

  for (let i = 0; i < ledger.length; i++) {
    const entry = ledger[i];
    if (entry.seq !== i + 1) {
      return { valid: false, failedSeq: entry.seq, reason: "Non-monotonic seq." };
    }
    if (
      entry.payload.masterBoard !== "NS-TC-000001" ||
      entry.payload.cellId !== "NS-TC-000001"
    ) {
      return {
        valid: false,
        failedSeq: entry.seq,
        reason: "NO_DUPLICATE_CELL violation in ledger entry.",
      };
    }
    if (seenEventIds.has(entry.payload.eventId)) {
      return {
        valid: false,
        failedSeq: entry.seq,
        reason: "Duplicate eventId detected.",
      };
    }
    seenEventIds.add(entry.payload.eventId);

    if (entry.previousHash !== expectedPrev) {
      return { valid: false, failedSeq: entry.seq, reason: "previousHash chain mismatch." };
    }
    if (isSuspectedFakeHash(entry.entryHash)) {
      return { valid: false, failedSeq: entry.seq, reason: "NO_FAKE_HASH violation." };
    }
    const recomputed = computeMasterCellEntryHash(
      entry.seq,
      entry.payload,
      entry.previousHash
    );
    if (recomputed !== entry.entryHash) {
      return {
        valid: false,
        failedSeq: entry.seq,
        reason: "SHA-256 entryHash mismatch (tampering detected).",
      };
    }
    expectedPrev = entry.entryHash;
  }

  return { valid: true, failedSeq: null };
}

export function parseMasterTimeCellBlock(text: string): {
  valid: boolean;
  missingKeys: string[];
  violations: string[];
  reason?: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      valid: false,
      missingKeys: ["EMPTY_BLOCK"],
      violations: [],
      reason: "HOLD: Empty NS-TC-000001 PULSAR master block.",
    };
  }

  const requiredPairs = [
    "MASTER_BOARD=NS-TC-000001",
    "CELL_ID=NS-TC-000001",
    "MODE=ONE_DIGITAL_TIME_CELL",
    "ENGINE=PULSAR",
    "STORAGE=APPEND-ONLY",
    "HISTORY=KEEP-ORIGINAL",
    "UPDATE=ADD-WITHOUT-ERASE",
    "TZM=ASIA_BANGKOK_TO_UTC",
    "NO_DUPLICATE_CELL=TRUE",
    "NO_FAKE_HASH=TRUE",
    "NO_SECRET_DISCLOSURE=TRUE",
    "SIM=TRUE",
    "PHYS=NOT_CLAIM",
  ];

  const missingKeys = requiredPairs.filter((kv) => !trimmed.includes(kv));
  const violations = scanMasterCellPolicyViolations(trimmed);

  if (missingKeys.length > 0 || violations.length > 0) {
    return {
      valid: false,
      missingKeys,
      violations,
      reason:
        violations[0] ??
        `HOLD: Missing or mismatched invariants (${missingKeys.join(", ")})`,
    };
  }

  return { valid: true, missingKeys: [], violations: [] };
}

export function loadMasterTimeCellLedger(): MasterTimeCellLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") {
      return createInitialMasterTimeCellLedger();
    }
    const raw = localStorage.getItem(MASTER_TIME_CELL_STORAGE_KEY);
    if (!raw) return createInitialMasterTimeCellLedger();
    const parsed = JSON.parse(raw) as MasterTimeCellLedgerEntry[];
    return verifyMasterTimeCellLedger(parsed).valid
      ? parsed
      : createInitialMasterTimeCellLedger();
  } catch {
    return createInitialMasterTimeCellLedger();
  }
}

export function saveMasterTimeCellLedger(
  ledger: MasterTimeCellLedgerEntry[]
): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyMasterTimeCellLedger(ledger).valid) return false;
    localStorage.setItem(MASTER_TIME_CELL_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildMasterTimeCellSe33Frame(
  ledger: MasterTimeCellLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const payloadObj = {
    masterBoard: MASTER_TIME_CELL_SPEC.masterBoard,
    cellId: MASTER_TIME_CELL_SPEC.cellId,
    mode: MASTER_TIME_CELL_SPEC.mode,
    engine: MASTER_TIME_CELL_SPEC.engine,
    tzm: MASTER_TIME_CELL_SPEC.tzm,
    seq: head?.seq ?? 0,
    eventId: head?.payload.eventId ?? "GENESIS",
    bangkokIso: head?.payload.tzm.bangkokIso ?? "",
    utcIso: head?.payload.tzm.utcIso ?? "",
    pulsarPhaseDeg: head?.payload.tzm.pulsarPhaseDeg ?? 0,
    sim: true,
    phys: "NOT_CLAIM",
    headHash: head?.entryHash ?? "GENESIS",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "NS_TC_000001_PULSAR");
}

export function readPersistedMasterTimeCellExportSummary(): MasterTimeCellExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(MASTER_TIME_CELL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MasterTimeCellLedgerEntry[];
    if (!verifyMasterTimeCellLedger(parsed).valid) return null;
    const head = parsed[parsed.length - 1];
    return {
      masterBoard: MASTER_TIME_CELL_SPEC.masterBoard,
      cellId: MASTER_TIME_CELL_SPEC.cellId,
      mode: MASTER_TIME_CELL_SPEC.mode,
      engine: MASTER_TIME_CELL_SPEC.engine,
      storage: MASTER_TIME_CELL_SPEC.storage,
      history: MASTER_TIME_CELL_SPEC.history,
      updatePolicy: MASTER_TIME_CELL_SPEC.updatePolicy,
      tzmMode: MASTER_TIME_CELL_SPEC.tzm,
      totalEntries: parsed.length,
      latestEventId: head.payload.eventId,
      latestBangkokIso: head.payload.tzm.bangkokIso,
      latestUtcIso: head.payload.tzm.utcIso,
      pulsarPhaseDeg: head.payload.tzm.pulsarPhaseDeg,
      headHash: head.entryHash,
      valid: true,
      sim: true,
      phys: "NOT_CLAIM",
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (8 Checks) ----------
export function runAllMasterTimeCellSelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  // 1. Canonical spec & genesis
  const l0 = createInitialMasterTimeCellLedger();
  const v0 = verifyMasterTimeCellLedger(l0);
  checks.push({
    id: 1,
    name: "Genesis NS-TC-000001 (PULSAR) & Real SHA-256 Chain",
    status:
      v0.valid &&
      l0[0].payload.masterBoard === "NS-TC-000001" &&
      l0[0].payload.cellId === "NS-TC-000001" &&
      l0[0].payload.engine === "PULSAR" &&
      /^[0-9a-f]{64}$/.test(l0[0].entryHash)
        ? "PASS"
        : "FAIL",
    detail: `hash=${l0[0].entryHash.slice(0, 16)}...`,
  });

  // 2. TZM=ASIA_BANGKOK_TO_UTC accuracy
  const tzm = convertAsiaBangkokToUtc("2026-12-10T19:30:00");
  checks.push({
    id: 2,
    name: "TZM=ASIA_BANGKOK_TO_UTC Dual-Clock Conversion",
    status:
      tzm.ok &&
      tzm.tzm?.bangkokIso === "2026-12-10T19:30:00.000+07:00" &&
      tzm.tzm?.utcIso === "2026-12-10T12:30:00.000Z"
        ? "PASS"
        : "FAIL",
    detail: `${tzm.tzm?.bangkokIso ?? "ERR"} -> ${tzm.tzm?.utcIso ?? "ERR"}`,
  });

  // 3. NO_DUPLICATE_CELL=TRUE enforcement
  const dupCell = appendMasterTimeCellEntry(l0, {
    masterBoard: "NS-TC-000001",
    cellId: "NS-TC-000002",
    eventId: "PULSAR-DUP-TEST",
    eventType: "PULSAR_PULSE",
    sourceLabel: "TEST_RUNNER",
    note: "Attempted duplicate cell",
    payloadSummary: "Should fail closed",
    bangkokTimestampInput: "2026-12-10T20:00:00+07:00",
  });
  checks.push({
    id: 3,
    name: "NO_DUPLICATE_CELL=TRUE Fail-Closed Guard",
    status: !dupCell.ok ? "PASS" : "FAIL",
    detail: dupCell.holdReasons[0] ?? "blocked",
  });

  // 4. HISTORY=KEEP-ORIGINAL & UPDATE=ADD-WITHOUT-ERASE duplicate eventId guard
  const dupEvent = appendMasterTimeCellEntry(l0, {
    eventId: l0[0].payload.eventId,
    eventType: "ADD_WITHOUT_ERASE_UPDATE",
    sourceLabel: "TEST_RUNNER",
    note: "Attempted overwrite",
    payloadSummary: "Should fail closed",
    bangkokTimestampInput: "2026-12-10T20:05:00+07:00",
  });
  checks.push({
    id: 4,
    name: "HISTORY=KEEP-ORIGINAL / ADD-WITHOUT-ERASE Guard",
    status: !dupEvent.ok ? "PASS" : "FAIL",
    detail: dupEvent.holdReasons[0] ?? "blocked",
  });

  // 5. NO_FAKE_HASH=TRUE detector
  checks.push({
    id: 5,
    name: "NO_FAKE_HASH=TRUE Rejection of Placeholder Digests",
    status:
      isSuspectedFakeHash("0".repeat(64)) &&
      isSuspectedFakeHash("deadbeef" + "0".repeat(56)) &&
      !isSuspectedFakeHash(l0[0].entryHash)
        ? "PASS"
        : "FAIL",
    detail: "Rejected zeroed/deadbeef placeholders; real SHA-256 accepted",
  });

  // 6. NO_SECRET_DISCLOSURE=TRUE scanner
  const secretBlock = appendMasterTimeCellEntry(l0, {
    eventId: "PULSAR-SEC-TEST",
    eventType: "PULSAR_PULSE",
    sourceLabel: "TEST_RUNNER",
    note: "API_KEY=AIzaSyDummyLeakedSecretValue1234567890",
    payloadSummary: "Secret leak test",
    bangkokTimestampInput: "2026-12-10T20:10:00+07:00",
  });
  checks.push({
    id: 6,
    name: "NO_SECRET_DISCLOSURE=TRUE Fail-Closed Scanner",
    status: !secretBlock.ok ? "PASS" : "FAIL",
    detail: secretBlock.holdReasons[0] ?? "blocked",
  });

  // 7. SIM=TRUE & PHYS=NOT_CLAIM guard + valid ADD-WITHOUT-ERASE append + tamper detection
  const physClaim = appendMasterTimeCellEntry(l0, {
    eventId: "PULSAR-PHYS-TEST",
    eventType: "PULSAR_PULSE",
    sourceLabel: "TEST_RUNNER",
    note: "PHYS=CLAIMED clinical execution verified",
    payloadSummary: "Should block physical claim",
    bangkokTimestampInput: "2026-12-10T20:12:00+07:00",
  });
  const validAppend = appendMasterTimeCellEntry(l0, {
    eventId: "PULSAR-NS-TC-000001-0002",
    eventType: "ADD_WITHOUT_ERASE_UPDATE",
    supersedesEventId: l0[0].payload.eventId,
    sourceLabel: "PULSAR_LOCAL_CLOCK",
    note: "Appended pulse update without erasing original genesis entry.",
    payloadSummary: "ADD-WITHOUT-ERASE | SIM=TRUE | PHYS=NOT_CLAIM",
    bangkokTimestampInput: "2026-12-10T20:15:00+07:00",
  });
  const tampered = validAppend.nextLedger.map((entry, idx) =>
    idx === 0
      ? { ...entry, payload: { ...entry.payload, note: "ERASED_ORIGINAL" } }
      : entry
  );
  checks.push({
    id: 7,
    name: "SIM=TRUE / PHYS=NOT_CLAIM & ADD-WITHOUT-ERASE Tamper Check",
    status:
      !physClaim.ok &&
      validAppend.ok &&
      verifyMasterTimeCellLedger(validAppend.nextLedger).valid &&
      !verifyMasterTimeCellLedger(tampered).valid
        ? "PASS"
        : "FAIL",
    detail: `entries=${validAppend.nextLedger.length}, tamper_caught=${!verifyMasterTimeCellLedger(tampered).valid}`,
  });

  // 8. S.E.33 frame + canonical rule block parser
  const frame = buildMasterTimeCellSe33Frame(validAppend.nextLedger, 99601n);
  const blockOk = parseMasterTimeCellBlock(DEFAULT_MASTER_TIME_CELL_BLOCK);
  const blockBad = parseMasterTimeCellBlock(
    DEFAULT_MASTER_TIME_CELL_BLOCK.replace("PHYS=NOT_CLAIM", "PHYS=CLAIMED")
  );
  checks.push({
    id: 8,
    name: "S.E.33 Frame & Canonical Master Block Parser",
    status:
      frame.isValid &&
      frame.header.magic === 0x33 &&
      blockOk.valid &&
      !blockBad.valid
        ? "PASS"
        : "FAIL",
    detail: `checksum=0x${frame.checksum.toString(16).padStart(16, "0")}`,
  });

  const passedCount = checks.filter((c) => c.status === "PASS").length;
  return {
    totalChecks: checks.length,
    passedCount,
    allPassed: passedCount === checks.length,
    checks,
  };
}
