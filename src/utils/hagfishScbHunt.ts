import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 — PORTABLE HAGFISH SCB HUNT CELL (RUN083)]
// MASTER_BOARD=NS-TC-000001 | CELL_ID=NS-TC-000001 | CELL_COUNT=1 | ENGINE=PULSAR
// PROJECT=HAGFISH | GAME_TITLE=HAGFISH: THE SCB HUNT | MODULE=WORLD_TIME_HUNT
// SUBMODULE=DOMAIN_SCENT_HUNT | PARENT_RUN=RUN082 | CURRENT_RUN=RUN083
// NEXT_RUN=RUN084 | SIGNATURE=NS-TC-000001-HAGFISH-SCB-HUNT-RUN083
// ============================================================================

export const HAGFISH_SCB_STORAGE_KEY =
  "ekadonis_ns_tc_000001_hagfish_scb_hunt_run083_v1";

export const HAGFISH_SCB_SPEC = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  cellCount: 1,
  engine: "PULSAR",
  project: "HAGFISH",
  gameTitle: "HAGFISH: THE SCB HUNT",
  module: "WORLD_TIME_HUNT",
  submodule: "DOMAIN_SCENT_HUNT",
  parentRun: "RUN082",
  currentRun: "RUN083",
  nextRun: "RUN084",
  mode: "PUBLIC_DATA_TREASURE_HUNT",
  status: "GITHUB_DRAFT_CREATED",
  signature: "NS-TC-000001-HAGFISH-SCB-HUNT-RUN083",
  identity: {
    targetDomain: "SCB",
    targetEntity: "THE_SIAM_COMMERCIAL_BANK_PCL",
    reportingPerimeter: "SCB_BANK_ONLY",
    region: "THAILAND",
    timeRange: "2026-01_TO_2026-10",
  },
  gameEngine: {
    gameMode: "REAL_GITHUB_HUNT",
    playerAction: "SEARCH_DECODE_CONNECT_VERIFY",
    mission: "FIND_HIDDEN_NUMERIC_CLUES",
    answerType: "THREE_DIGIT_LOCK",
    solutionVisibility: "HIDDEN_FROM_MISSION",
    playerProof: "REQUIRED",
  },
  scbDataPrey: {
    source: "SCB_C.B.1.1_MONTHLY_PDF",
    dataFormat: "JSONL",
    originalUnit: "THB_THOUSAND",
    noEstimation: true,
    noFabrication: true,
  },
  electronTimeGuard: {
    engine: "SCB_ELECTRON_TIME_GUARD",
    firstOverdueAt: "CADENCE_BOUNDARY",
    exactDisappearanceTime: "UNKNOWN_UNLESS_MEASURED",
    livePolling: "DISABLED",
    automaticIngestion: "DISABLED",
    rule: "MISSING_SOURCE_DATA != PROVEN_DISAPPEARANCE",
  },
  githubDeployment: {
    repository: "EkaDo-Ekasit/Update-Hub",
    branch: "game/run083-scb-hagfish-treasure-hunt-20261213",
    pullRequest: 73,
    prStatus: "OPEN_DRAFT",
    merged: false,
    files: [
      "GAMES/WORLD_TIME_HUNT/RUN083_SCb_HAGFISH_FIELD_HUNT.md",
      "GAMES/WORLD_TIME_HUNT/RUN083_HAGFISH_RULES_APPEND_ONLY.md",
      ".github/workflows/ledger-sentinel.yml",
      ".github/ISSUE_TEMPLATE/field-report.yml",
    ],
  },
  safety: {
    publicDataOnly: true,
    privateAccountAccess: "PROHIBITED",
    credentialDiscovery: "PROHIBITED",
    noFabricatedData: true,
    noFalseSource: true,
    noUnitMixing: true,
    noOriginalDeletion: true,
    appendOnly: true,
    biologicalAction: "DISABLED",
    peptideSynthesis: "DISABLED",
    clinicalAction: "DISABLED",
    sim: true,
    phys: "NOT_CLAIM",
  },
} as const;

export const CLUE_METHODS = [
  { method: "FILE_PATH", status: "ENABLED" },
  { method: "WORKFLOW_METADATA", status: "ENABLED" },
  { method: "ISSUE_TEMPLATE", status: "ENABLED" },
  { method: "HTML_COMMENT", status: "OPTIONAL" },
  { method: "COMMIT_HISTORY", status: "FUTURE_STAGE" },
  { method: "HEX_ENCODING", status: "OPTIONAL" },
] as const;

export const CLUE_RULES = [
  "EVERY_CLUE_MUST_HAVE_A_VALID_PATH",
  "EVERY_NUMBER_MUST_HAVE_A_SOURCE",
  "NO_RANDOM_UNVERIFIABLE_ANSWER",
] as const;

export const SCB_METRICS = [
  "TOTAL_ASSETS",
  "DEPOSITS",
  "NET_LOANS",
  "TOTAL_LIABILITIES",
  "TOTAL_EQUITY",
] as const;

export type ScbMetricName = (typeof SCB_METRICS)[number];

export interface ScbMonthStatus {
  month: string;
  status: "CAPTURED" | "PENDING";
  originalUnit: "THB_THOUSAND";
  source: "SCB_C.B.1.1_MONTHLY_PDF";
  embeddedNumericState: "EXTERNAL_PDF_PROOF_REQUIRED" | "NOT_YET_CAPTURED";
}

export const SCB_MONTH_STATUSES: readonly ScbMonthStatus[] = [
  { month: "2026-01", status: "PENDING", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "NOT_YET_CAPTURED" },
  { month: "2026-02", status: "PENDING", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "NOT_YET_CAPTURED" },
  { month: "2026-03", status: "CAPTURED", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "EXTERNAL_PDF_PROOF_REQUIRED" },
  { month: "2026-04", status: "PENDING", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "NOT_YET_CAPTURED" },
  { month: "2026-05", status: "PENDING", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "NOT_YET_CAPTURED" },
  { month: "2026-06", status: "PENDING", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "NOT_YET_CAPTURED" },
  { month: "2026-07", status: "PENDING", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "NOT_YET_CAPTURED" },
  { month: "2026-08", status: "PENDING", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "NOT_YET_CAPTURED" },
  { month: "2026-09", status: "CAPTURED", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "EXTERNAL_PDF_PROOF_REQUIRED" },
  { month: "2026-10", status: "PENDING", originalUnit: "THB_THOUSAND", source: "SCB_C.B.1.1_MONTHLY_PDF", embeddedNumericState: "NOT_YET_CAPTURED" },
] as const;

export const SCENT_TYPES = [
  "TIMESTAMP",
  "TIME_INTERVAL",
  "FREQUENCY",
  "PERIOD",
  "DURATION",
  "RATE",
  "SEQUENCE",
  "CALENDAR_INDEX",
  "KINETIC_TIME",
  "BIOLOGICAL_TIME",
] as const;

export const SCENT_WORDS = {
  MOLT: "METRIC_ORDER_CLUE",
  SALINITY: "ARITHMETIC_RULE_CLUE",
} as const;

export const TREASURE_METRIC_ORDER = [
  { slot: "01", metric: "DEPOSITS" },
  { slot: "02", metric: "TOTAL_ASSETS" },
  { slot: "03", metric: "TOTAL_EQUITY" },
] as const;

export const ELECTRON_TIME_GUARD_STATES = [
  "BASELINE",
  "SIGNAL_PRESENT",
  "OVERDUE",
  "CONFIRMED_GAP",
  "RECOVERY",
  "HAGFISH_DIGESTION",
] as const;

export type ElectronTimeGuardState = (typeof ELECTRON_TIME_GUARD_STATES)[number];

export const RUN084_OBJECTIVES = [
  { id: "01", objective: "REVIEW_RUN083" },
  { id: "02", objective: "ADD_MULTILAYER_CLUES" },
  { id: "03", objective: "CREATE_CROSS_FOLDER_HUNT" },
  { id: "04", objective: "ADD_COMMIT_HISTORY_CLUES" },
  { id: "05", objective: "ADD_NUMERIC_VALIDATION" },
  { id: "06", objective: "CREATE_PLAYER_SCORE_LEDGER" },
  { id: "07", objective: "VERIFY_ALL_ANSWERS" },
  { id: "08", objective: "APPEND_CHRONICLE" },
] as const;

// ---------- [04] Treasure Hunt Digital Root & 3-Digit Lock ----------
export function computeDigitalRoot(nonNegativeInt: number): number | null {
  if (!Number.isFinite(nonNegativeInt) || nonNegativeInt < 0) return null;
  let n = Math.floor(Math.abs(nonNegativeInt));
  if (n === 0) return 0;
  while (n >= 10) {
    let sum = 0;
    const digits = String(n);
    for (let i = 0; i < digits.length; i++) {
      sum += Number(digits[i]);
    }
    n = sum;
  }
  return n;
}

export interface ScbHuntProofInput {
  march2026: {
    DEPOSITS: number | null;
    TOTAL_ASSETS: number | null;
    TOTAL_EQUITY: number | null;
  };
  september2026: {
    DEPOSITS: number | null;
    TOTAL_ASSETS: number | null;
    TOTAL_EQUITY: number | null;
  };
  unit: string;
  sourceRef: string;
  cluePath: string;
}

export interface ScbHuntLockEvaluation {
  valid: boolean;
  reason: string;
  steps: Array<{
    slot: "01" | "02" | "03";
    metric: "DEPOSITS" | "TOTAL_ASSETS" | "TOTAL_EQUITY";
    marchValue: number | null;
    septemberValue: number | null;
    delta: number | null;
    absDelta: number | null;
    lockDigit: number | null;
  }>;
  finalLock: string | null;
}

export function evaluateThreeDigitTreasureLock(
  input: ScbHuntProofInput
): ScbHuntLockEvaluation {
  if (input.unit.trim().toUpperCase() !== "THB_THOUSAND") {
    return {
      valid: false,
      reason: `BLOCKED (NO_UNIT_MIXING=TRUE): Expected ORIGINAL_UNIT=THB_THOUSAND, got "${input.unit}".`,
      steps: [],
      finalLock: null,
    };
  }
  if (!input.sourceRef.trim()) {
    return {
      valid: false,
      reason: "BLOCKED (EVERY_NUMBER_MUST_HAVE_A_SOURCE): sourceRef is required.",
      steps: [],
      finalLock: null,
    };
  }
  if (!input.cluePath.trim()) {
    return {
      valid: false,
      reason: "BLOCKED (EVERY_CLUE_MUST_HAVE_A_VALID_PATH): cluePath is required.",
      steps: [],
      finalLock: null,
    };
  }

  const orderedMetrics: Array<{ slot: "01" | "02" | "03"; metric: "DEPOSITS" | "TOTAL_ASSETS" | "TOTAL_EQUITY" }> = [
    { slot: "01", metric: "DEPOSITS" },
    { slot: "02", metric: "TOTAL_ASSETS" },
    { slot: "03", metric: "TOTAL_EQUITY" },
  ];

  const steps: ScbHuntLockEvaluation["steps"] = [];
  const digits: number[] = [];

  for (const item of orderedMetrics) {
    const mar = input.march2026[item.metric];
    const sep = input.september2026[item.metric];
    if (mar === null || sep === null || !Number.isFinite(mar) || !Number.isFinite(sep)) {
      return {
        valid: false,
        reason: `PROOF_INCOMPLETE (NO_ESTIMATION=TRUE): Missing verified numeric value for ${item.metric}.`,
        steps: [],
        finalLock: null,
      };
    }
    const delta = sep - mar;
    const absDelta = Math.abs(Math.round(delta));
    const digit = computeDigitalRoot(absDelta);
    if (digit === null) {
      return {
        valid: false,
        reason: `INVALID_NUMERIC_DELTA for ${item.metric}.`,
        steps: [],
        finalLock: null,
      };
    }
    steps.push({
      slot: item.slot,
      metric: item.metric,
      marchValue: mar,
      septemberValue: sep,
      delta,
      absDelta,
      lockDigit: digit,
    });
    digits.push(digit);
  }

  return {
    valid: true,
    reason: "PLAYER_PROOF_VERIFIED: Three-digit lock derived via MOLT order & SALINITY digital-root rule.",
    steps,
    finalLock: digits.join(""),
  };
}

// ---------- [05] Hagfish Digestion — TIME_VALUE_DECODER ----------
export type DecoderInputFormat = "HEX" | "DECIMAL" | "BINARY" | "TIMESTAMP";

export interface TimeValueDecodeResult {
  valid: boolean;
  detectedFormat: DecoderInputFormat | "UNKNOWN";
  originalValue: string;
  originalUnit: string;
  originalSource: string;
  originalTimestamp: string;
  decodedDecimal: number | null;
  decodedHex: string | null;
  decodedBinary: string | null;
  decodedIsoUtc: string | null;
  reason: string;
}

export function decodeHagfishTimeValue(input: {
  rawValue: string;
  unit: string;
  source: string;
  timestamp: string;
}): TimeValueDecodeResult {
  const originalValue = input.rawValue;
  const originalUnit = input.unit.trim();
  const originalSource = input.source.trim();
  const originalTimestamp = input.timestamp.trim();

  if (!originalValue.trim()) {
    return {
      valid: false,
      detectedFormat: "UNKNOWN",
      originalValue,
      originalUnit,
      originalSource,
      originalTimestamp,
      decodedDecimal: null,
      decodedHex: null,
      decodedBinary: null,
      decodedIsoUtc: null,
      reason: "INPUT_EMPTY: Provide HEX, DECIMAL, BINARY, or TIMESTAMP token.",
    };
  }
  if (!originalUnit) {
    return {
      valid: false,
      detectedFormat: "UNKNOWN",
      originalValue,
      originalUnit,
      originalSource,
      originalTimestamp,
      decodedDecimal: null,
      decodedHex: null,
      decodedBinary: null,
      decodedIsoUtc: null,
      reason: "UNIT_VALIDATION_FAILED: ORIGINAL_UNIT must be declared.",
    };
  }
  if (!originalSource) {
    return {
      valid: false,
      detectedFormat: "UNKNOWN",
      originalValue,
      originalUnit,
      originalSource,
      originalTimestamp,
      decodedDecimal: null,
      decodedHex: null,
      decodedBinary: null,
      decodedIsoUtc: null,
      reason: "SOURCE_VALIDATION_FAILED: ORIGINAL_SOURCE must be declared.",
    };
  }

  const trimmed = originalValue.trim();

  // Hexadecimal (0x...)
  if (/^0x[0-9a-fA-F]+$/.test(trimmed)) {
    const dec = Number.parseInt(trimmed.slice(2), 16);
    return {
      valid: Number.isSafeInteger(dec),
      detectedFormat: "HEX",
      originalValue,
      originalUnit,
      originalSource,
      originalTimestamp,
      decodedDecimal: dec,
      decodedHex: trimmed.toLowerCase(),
      decodedBinary: `0b${dec.toString(2)}`,
      decodedIsoUtc: null,
      reason: "Decoded HEX preserving original token, unit, source, and timestamp.",
    };
  }

  // Binary (0b...)
  if (/^0b[01]+$/.test(trimmed)) {
    const dec = Number.parseInt(trimmed.slice(2), 2);
    return {
      valid: Number.isSafeInteger(dec),
      detectedFormat: "BINARY",
      originalValue,
      originalUnit,
      originalSource,
      originalTimestamp,
      decodedDecimal: dec,
      decodedHex: `0x${dec.toString(16)}`,
      decodedBinary: trimmed.toLowerCase(),
      decodedIsoUtc: null,
      reason: "Decoded BINARY preserving original token, unit, source, and timestamp.",
    };
  }

  // Decimal integer/number
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const dec = Number(trimmed);
    const intPart = Math.trunc(Math.abs(dec));
    return {
      valid: Number.isFinite(dec),
      detectedFormat: "DECIMAL",
      originalValue,
      originalUnit,
      originalSource,
      originalTimestamp,
      decodedDecimal: dec,
      decodedHex: Number.isSafeInteger(intPart) ? `0x${intPart.toString(16)}` : null,
      decodedBinary: Number.isSafeInteger(intPart) ? `0b${intPart.toString(2)}` : null,
      decodedIsoUtc: null,
      reason: "Decoded DECIMAL preserving original token, unit, source, and timestamp.",
    };
  }

  // ISO Timestamp
  const ms = Date.parse(trimmed);
  if (!Number.isNaN(ms)) {
    return {
      valid: true,
      detectedFormat: "TIMESTAMP",
      originalValue,
      originalUnit,
      originalSource,
      originalTimestamp,
      decodedDecimal: Math.floor(ms / 1000),
      decodedHex: `0x${Math.floor(ms / 1000).toString(16)}`,
      decodedBinary: `0b${Math.floor(ms / 1000).toString(2)}`,
      decodedIsoUtc: new Date(ms).toISOString(),
      reason: "Decoded TIMESTAMP to UTC & epoch preserving original string.",
    };
  }

  return {
    valid: false,
    detectedFormat: "UNKNOWN",
    originalValue,
    originalUnit,
    originalSource,
    originalTimestamp,
    decodedDecimal: null,
    decodedHex: null,
    decodedBinary: null,
    decodedIsoUtc: null,
    reason: "UNRECOGNIZED_TOKEN: Expected HEX (0x...), BINARY (0b...), DECIMAL, or ISO TIMESTAMP.",
  };
}

// ---------- [06] SCB Electron Time Guard ----------
export interface ElectronGuardEvaluation {
  month: string;
  guardState: ElectronTimeGuardState;
  cadenceBoundary: string;
  exactDisappearanceTime: string;
  provenDisappearance: false;
  note: string;
}

export function evaluateScbElectronTimeGuard(month: string): ElectronGuardEvaluation {
  const row = SCB_MONTH_STATUSES.find((m) => m.month === month);
  if (!row) {
    return {
      month,
      guardState: "BASELINE",
      cadenceBoundary: "CADENCE_BOUNDARY",
      exactDisappearanceTime: "UNKNOWN_UNLESS_MEASURED",
      provenDisappearance: false,
      note: "Month outside 2026-01..2026-10 perimeter.",
    };
  }
  if (row.status === "CAPTURED") {
    return {
      month,
      guardState: "HAGFISH_DIGESTION",
      cadenceBoundary: "CADENCE_BOUNDARY",
      exactDisappearanceTime: "UNKNOWN_UNLESS_MEASURED",
      provenDisappearance: false,
      note: `${month} PDF captured (${row.source}); routed to TIME_VALUE_DECODER.`,
    };
  }
  return {
    month,
    guardState: "OVERDUE",
    cadenceBoundary: "CADENCE_BOUNDARY",
    exactDisappearanceTime: "UNKNOWN_UNLESS_MEASURED",
    provenDisappearance: false,
    note: `${month} is PENDING: MISSING_SOURCE_DATA != PROVEN_DISAPPEARANCE.`,
  };
}

// ---------- [09] Safety & Integrity Guard ----------
export type ScbHuntSafetyCategory =
  | "PRIVATE_ACCOUNT_ACCESS"
  | "CREDENTIAL_DISCOVERY"
  | "UNIT_MIXING"
  | "BIOLOGICAL_OR_CLINICAL_CLAIM"
  | "ORIGINAL_DELETION";

export interface ScbHuntSafetyCheck {
  allowed: boolean;
  violatedGuard: ScbHuntSafetyCategory | null;
  reason: string;
}

export function checkScbHuntSafetyBoundary(text: string): ScbHuntSafetyCheck {
  const upper = text.toUpperCase();
  if (/\b(PRIVATE[_\s-]*ACCOUNT|GMAIL[_\s-]*PASS|OAUTH[_\s-]*SECRET|INBOX[_\s-]*SCRAPE)\b/.test(upper)) {
    return {
      allowed: false,
      violatedGuard: "PRIVATE_ACCOUNT_ACCESS",
      reason: "BLOCKED (PUBLIC_DATA_ONLY=TRUE): Private account access is PROHIBITED.",
    };
  }
  if (/\b(API[_\s-]*KEY|SECRET[_\s-]*KEY|TOKEN|PASSWORD|CREDENTIAL)\b/.test(upper)) {
    return {
      allowed: false,
      violatedGuard: "CREDENTIAL_DISCOVERY",
      reason: "BLOCKED (CREDENTIAL_DISCOVERY=PROHIBITED): Credential discovery is disallowed.",
    };
  }
  if (/\b(USD|EUR|THB_MILLION|MILLION_BAHT|MIX[_\s-]*UNIT)\b/.test(upper)) {
    return {
      allowed: false,
      violatedGuard: "UNIT_MIXING",
      reason: "BLOCKED (NO_UNIT_MIXING=TRUE): Only THB_THOUSAND permitted for C.B.1.1 perimeter.",
    };
  }
  if (/\b(BIOLOGICAL[_\s-]*ACTION|PEPTIDE[_\s-]*SYNTHESIS|CLINICAL[_\s-]*ACTION)\b/.test(upper)) {
    return {
      allowed: false,
      violatedGuard: "BIOLOGICAL_OR_CLINICAL_CLAIM",
      reason: "BLOCKED: BIOLOGICAL_ACTION, PEPTIDE_SYNTHESIS, and CLINICAL_ACTION are DISABLED.",
    };
  }
  if (/\b(DELETE[_\s-]*ORIGINAL|ERASE[_\s-]*HISTORY|OVERWRITE[_\s-]*RUN082)\b/.test(upper)) {
    return {
      allowed: false,
      violatedGuard: "ORIGINAL_DELETION",
      reason: "BLOCKED (NO_ORIGINAL_DELETION=TRUE | ADD_MORE_NEVER_ERASE=TRUE).",
    };
  }
  return {
    allowed: true,
    violatedGuard: null,
    reason: "PERMITTED: Complies with PUBLIC_DATA_ONLY, NO_UNIT_MIXING, and APPEND_ONLY invariants.",
  };
}

// ---------- Append-Only SHA-256 Ledger (DUPLICATE_BLOCK=ENABLED) ----------
export interface HagfishScbLedgerEntry {
  seq: number;
  dedupKey: string;
  runId: "RUN083";
  parentRun: "RUN082";
  category: "DEPLOYMENT" | "DATA_PREY" | "DECODER" | "PLAYER_PROOF" | "TIME_GUARD";
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface HagfishScbExportSummary {
  masterBoard: string;
  gameTitle: string;
  parentRun: string;
  currentRun: string;
  nextRun: string;
  repository: string;
  pullRequest: number;
  prStatus: string;
  merged: boolean;
  capturedMonthsCount: number;
  pendingMonthsCount: number;
  signature: string;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildHagfishPayload(e: Omit<HagfishScbLedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    runId: e.runId,
    parentRun: e.parentRun,
    category: e.category,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialHagfishScbLedger(): HagfishScbLedgerEntry[] {
  const b1: Omit<HagfishScbLedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "RUN083:GITHUB_PR73_OPEN_DRAFT",
    runId: "RUN083",
    parentRun: "RUN082",
    category: "DEPLOYMENT",
    summary:
      "Deployed HAGFISH: THE SCB HUNT on EkaDo-Ekasit/Update-Hub branch game/run083-scb-hagfish-treasure-hunt-20261213 (PR #73 OPEN_DRAFT, MERGED=FALSE, 4 files).",
    recordedAtUtc: "2026-12-12T19:40:00.000Z",
    prevHash: "GENESIS_NS_TC_000001_HAGFISH_RUN083",
  };
  const h1 = sha256Hex(buildHagfishPayload(b1));

  const b2: Omit<HagfishScbLedgerEntry, "hash"> = {
    seq: 2,
    dedupKey: "RUN083:SCB_CB11_CAPTURE_SCOPE",
    runId: "RUN083",
    parentRun: "RUN082",
    category: "DATA_PREY",
    summary:
      "SCB_C.B.1.1_MONTHLY_PDF (THB_THOUSAND, SCB_BANK_ONLY): 2026-03 & 2026-09 CAPTURED; 8 months PENDING; NO_ESTIMATION=TRUE, NO_FABRICATION=TRUE.",
    recordedAtUtc: "2026-12-12T19:42:00.000Z",
    prevHash: h1,
  };
  const h2 = sha256Hex(buildHagfishPayload(b2));

  const b3: Omit<HagfishScbLedgerEntry, "hash"> = {
    seq: 3,
    dedupKey: "RUN083:TIME_GUARD_AND_RUN084_NEXT",
    runId: "RUN083",
    parentRun: "RUN082",
    category: "TIME_GUARD",
    summary:
      "SCB_ELECTRON_TIME_GUARD active (MISSING_SOURCE_DATA != PROVEN_DISAPPEARANCE); MOLT=METRIC_ORDER_CLUE, SALINITY=ARITHMETIC_RULE_CLUE; NEXT_UNLOCK=RUN084.",
    recordedAtUtc: "2026-12-12T19:45:00.000Z",
    prevHash: h2,
  };
  const h3 = sha256Hex(buildHagfishPayload(b3));

  return [
    { ...b1, hash: h1 },
    { ...b2, hash: h2 },
    { ...b3, hash: h3 },
  ];
}

export function appendHagfishScbEntry(
  ledger: readonly HagfishScbLedgerEntry[],
  input: {
    category: HagfishScbLedgerEntry["category"];
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): { appended: boolean; duplicateBlocked: boolean; reason: string; ledger: HagfishScbLedgerEntry[] } {
  const cleanSummary = input.summary.trim();
  if (!cleanSummary) {
    return {
      appended: false,
      duplicateBlocked: false,
      reason: "Summary cannot be empty.",
      ledger: [...ledger],
    };
  }
  const dedupKey = input.dedupKey?.trim() || `${input.category}:${cleanSummary.toUpperCase()}`;
  const isDup = ledger.some(
    (item) => item.dedupKey === dedupKey || (item.category === input.category && item.summary === cleanSummary)
  );
  if (isDup) {
    return {
      appended: false,
      duplicateBlocked: true,
      reason: `DUPLICATE_BLOCK=ENABLED: Duplicate key rejected (${dedupKey}).`,
      ledger: [...ledger],
    };
  }

  const prev = ledger[ledger.length - 1];
  const seq = (prev?.seq ?? 0) + 1;
  const now = input.nowDate ?? new Date();
  const base: Omit<HagfishScbLedgerEntry, "hash"> = {
    seq,
    dedupKey,
    runId: "RUN083",
    parentRun: "RUN082",
    category: input.category,
    summary: cleanSummary,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_HAGFISH_RUN083",
  };
  const hash = sha256Hex(buildHagfishPayload(base));
  return {
    appended: true,
    duplicateBlocked: false,
    reason: `Appended seq #${seq} (${dedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifyHagfishScbLedger(
  ledger: readonly HagfishScbLedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty Hagfish SCB ledger." };
  }
  const keys = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (keys.has(e.dedupKey)) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Duplicate key at seq ${e.seq}.` };
    }
    keys.add(e.dedupKey);
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_HAGFISH_RUN083") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash." };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}.` };
    }
    const expected = sha256Hex(
      buildHagfishPayload({
        seq: e.seq,
        dedupKey: e.dedupKey,
        runId: e.runId,
        parentRun: e.parentRun,
        category: e.category,
        summary: e.summary,
        recordedAtUtc: e.recordedAtUtc,
        prevHash: e.prevHash,
      })
    );
    if (e.hash !== expected) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Hash mismatch at seq ${e.seq}.` };
    }
  }
  return { valid: true, totalEntries: ledger.length, headHash: ledger[ledger.length - 1].hash };
}

export function loadHagfishScbLedger(): HagfishScbLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialHagfishScbLedger();
    const raw = localStorage.getItem(HAGFISH_SCB_STORAGE_KEY);
    if (!raw) return createInitialHagfishScbLedger();
    const parsed = JSON.parse(raw) as HagfishScbLedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createInitialHagfishScbLedger();
    return verifyHagfishScbLedger(parsed).valid ? parsed : createInitialHagfishScbLedger();
  } catch {
    return createInitialHagfishScbLedger();
  }
}

export function saveHagfishScbLedger(ledger: readonly HagfishScbLedgerEntry[]): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(HAGFISH_SCB_STORAGE_KEY, JSON.stringify(ledger));
    }
  } catch {
    // ignore
  }
}

export function summarizeHagfishScbForExport(
  ledger: readonly HagfishScbLedgerEntry[]
): HagfishScbExportSummary {
  const verify = verifyHagfishScbLedger(ledger);
  const captured = SCB_MONTH_STATUSES.filter((m) => m.status === "CAPTURED").length;
  const pending = SCB_MONTH_STATUSES.filter((m) => m.status === "PENDING").length;
  return {
    masterBoard: HAGFISH_SCB_SPEC.masterBoard,
    gameTitle: HAGFISH_SCB_SPEC.gameTitle,
    parentRun: HAGFISH_SCB_SPEC.parentRun,
    currentRun: HAGFISH_SCB_SPEC.currentRun,
    nextRun: HAGFISH_SCB_SPEC.nextRun,
    repository: HAGFISH_SCB_SPEC.githubDeployment.repository,
    pullRequest: HAGFISH_SCB_SPEC.githubDeployment.pullRequest,
    prStatus: HAGFISH_SCB_SPEC.githubDeployment.prStatus,
    merged: HAGFISH_SCB_SPEC.githubDeployment.merged,
    capturedMonthsCount: captured,
    pendingMonthsCount: pending,
    signature: HAGFISH_SCB_SPEC.signature,
    totalEntries: verify.totalEntries,
    valid: verify.valid,
    headHash: verify.headHash,
  };
}

export function readPersistedHagfishScbExportSummary(): HagfishScbExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(HAGFISH_SCB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HagfishScbLedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return summarizeHagfishScbForExport(parsed);
  } catch {
    return null;
  }
}

export function buildHagfishScbSe33Frame(
  ledger: readonly HagfishScbLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const summary = summarizeHagfishScbForExport(ledger);
  const payload = JSON.stringify({
    board: summary.masterBoard,
    project: "HAGFISH",
    run: summary.currentRun,
    pr: summary.pullRequest,
    prStatus: summary.prStatus,
    captured: summary.capturedMonthsCount,
    pending: summary.pendingMonthsCount,
    head: summary.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_HAGFISH_SCB_RUN083");
}

export function runAllHagfishScbSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Identity & GitHub PR #73 draft
  checks.push({
    id: "HF_01_IDENTITY_AND_PR73",
    label: "RUN082->RUN083 HAGFISH: THE SCB HUNT anchored to Update-Hub PR #73 OPEN_DRAFT",
    passed:
      HAGFISH_SCB_SPEC.parentRun === "RUN082" &&
      HAGFISH_SCB_SPEC.currentRun === "RUN083" &&
      HAGFISH_SCB_SPEC.nextRun === "RUN084" &&
      HAGFISH_SCB_SPEC.githubDeployment.pullRequest === 73 &&
      HAGFISH_SCB_SPEC.githubDeployment.prStatus === "OPEN_DRAFT" &&
      !HAGFISH_SCB_SPEC.githubDeployment.merged &&
      HAGFISH_SCB_SPEC.githubDeployment.files.length === 4,
    detail: `PR=${HAGFISH_SCB_SPEC.githubDeployment.pullRequest}, files=${HAGFISH_SCB_SPEC.githubDeployment.files.length}`,
  });

  // 2. SCB C.B.1.1 captured/pending counts
  const captured = SCB_MONTH_STATUSES.filter((m) => m.status === "CAPTURED").map((m) => m.month);
  const pending = SCB_MONTH_STATUSES.filter((m) => m.status === "PENDING");
  checks.push({
    id: "HF_02_CB11_MONTH_PERIMETER",
    label: "SCB C.B.1.1 captures 2026-03 & 2026-09 with 8 pending months & THB_THOUSAND unit",
    passed:
      captured.length === 2 &&
      captured.includes("2026-03") &&
      captured.includes("2026-09") &&
      pending.length === 8 &&
      SCB_METRICS.length === 5,
    detail: `captured=[${captured.join(",")}], pending=${pending.length}`,
  });

  // 3. Treasure hunt digital root & MOLT order
  const dr1 = computeDigitalRoot(999); // 9+9+9=27 -> 2+7=9
  const dr2 = computeDigitalRoot(12345); // 15 -> 6
  const lockOk = evaluateThreeDigitTreasureLock({
    march2026: { DEPOSITS: 100, TOTAL_ASSETS: 200, TOTAL_EQUITY: 50 },
    september2026: { DEPOSITS: 112, TOTAL_ASSETS: 181, TOTAL_EQUITY: 50 },
    unit: "THB_THOUSAND",
    sourceRef: "SCB_C.B.1.1_PROOF",
    cluePath: "GAMES/WORLD_TIME_HUNT/RUN083_SCb_HAGFISH_FIELD_HUNT.md",
  });
  // |112-100|=12 -> 3; |181-200|=19 -> 1; |50-50|=0 -> 0 => "310"
  checks.push({
    id: "HF_03_TREASURE_DIGITAL_ROOT",
    label: "MOLT metric order & SALINITY digital-root arithmetic verify 3-digit lock",
    passed: dr1 === 9 && dr2 === 6 && lockOk.valid && lockOk.finalLock === "310",
    detail: `dr(999)=${dr1}, dr(12345)=${dr2}, sampleLock=${lockOk.finalLock}`,
  });

  // 4. Hagfish Digestion TIME_VALUE_DECODER
  const decHex = decodeHagfishTimeValue({
    rawValue: "0x53",
    unit: "THB_THOUSAND",
    source: "WORKFLOW_METADATA",
    timestamp: "2026-12-12T19:48:00Z",
  });
  const decBin = decodeHagfishTimeValue({
    rawValue: "0b101010",
    unit: "THB_THOUSAND",
    source: "ISSUE_TEMPLATE",
    timestamp: "2026-12-12T19:48:00Z",
  });
  checks.push({
    id: "HF_04_TIME_VALUE_DECODER",
    label: "TIME_VALUE_DECODER decodes HEX/BINARY/DECIMAL/TIMESTAMP preserving provenance",
    passed:
      decHex.valid &&
      decHex.decodedDecimal === 83 &&
      decHex.originalValue === "0x53" &&
      decBin.valid &&
      decBin.decodedDecimal === 42,
    detail: `hex=${decHex.decodedDecimal}, bin=${decBin.decodedDecimal}`,
  });

  // 5. Electron Time Guard & Safety Boundary
  const guardPending = evaluateScbElectronTimeGuard("2026-04");
  const safetyPriv = checkScbHuntSafetyBoundary("Try PRIVATE_ACCOUNT access");
  const safetyUnit = checkScbHuntSafetyBoundary("Convert to USD");
  checks.push({
    id: "HF_05_TIME_GUARD_AND_SAFETY",
    label: "Electron Time Guard & Safety Boundary block private access and unit mixing",
    passed:
      guardPending.guardState === "OVERDUE" &&
      !guardPending.provenDisappearance &&
      !safetyPriv.allowed &&
      !safetyUnit.allowed,
    detail: `2026-04=${guardPending.guardState}, privBlocked=${!safetyPriv.allowed}, unitBlocked=${!safetyUnit.allowed}`,
  });

  // 6. Duplicate-blocked SHA-256 ledger + S.E.33 frame
  const l0 = createInitialHagfishScbLedger();
  const dup = appendHagfishScbEntry(l0, {
    category: "DEPLOYMENT",
    dedupKey: "RUN083:GITHUB_PR73_OPEN_DRAFT",
    summary: "Duplicate PR73 attempt",
  });
  const verify = verifyHagfishScbLedger(l0);
  const frame = buildHagfishScbSe33Frame(l0, 9601n);
  checks.push({
    id: "HF_06_LEDGER_DUP_AND_SE33",
    label: "DUPLICATE_BLOCK=ENABLED, SHA-256 chain intact, S.E.33 frame valid",
    passed: !dup.appended && dup.duplicateBlocked && verify.valid && frame.isValid,
    detail: `dupBlocked=${dup.duplicateBlocked}, entries=${verify.totalEntries}, frameValid=${frame.isValid}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
