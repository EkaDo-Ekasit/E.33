import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001_WEIBO_LATE_SNAPSHOT_2026-12-12]
// MASTER_BOARD=NS-TC-000001 | CELL_ID=NS-TC-000001 | ENGINE=PULSAR
// MODE=APPEND_ONLY | DATE=2026-12-12
// NO_CROSS_PROVIDER_POOLING=TRUE | NO_FABRICATED_DATA=TRUE
// ORIGINAL_PRESERVATION=ENABLED | SHANNON_ENTROPY_UNIT=BIT
// ============================================================================

export const WEIBO_SNAPSHOT_STORAGE_KEY =
  "ekadonis_ns_tc_000001_weibo_late_snapshot_2026_12_12_v1";

export const WEIBO_SNAPSHOT_SPEC = {
  recordId: "NS-TC-000001_WEIBO_LATE_SNAPSHOT_2026-12-12",
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  engine: "PULSAR",
  mode: "APPEND_ONLY",
  date: "2026-12-12",
  noCrossProviderPooling: true,
  noFabricatedData: true,
  originalPreservation: "ENABLED",
  appendOnly: true,
  shannonEntropyUnit: "BIT",
  thermodynamicEntropyUnit: "J_MOL-1_K-1",
} as const;

export const WEIBO_ENTROPY_NOT_LIST = [
  "MOLECULAR_ENTROPY",
  "GIBBS_FREE_ENERGY",
  "TRANSLATION_PROBABILITY",
  "PEPTIDE_GENERATION_PROBABILITY",
] as const;

export type WeiboEntropyDisallowedClaim = (typeof WEIBO_ENTROPY_NOT_LIST)[number];

export type WeiboSourceId =
  | "RANKING_IS"
  | "TUNBANG"
  | "WHATSHOT_TOP"
  | "HOTFLASHNEWS";

export interface ShannonEntropyResult {
  valid: boolean;
  n: number;
  sum: number;
  probabilities: number[];
  shannonHBits: number | "NOT_CALCULATED";
  hMaxBits: number | "NOT_CALCULATED";
  hNormalized: number | "UNDEFINED" | "NOT_CALCULATED";
  unit: "BIT";
  reason?: string;
}

export interface WeiboSourceSnapshot {
  sourceId: WeiboSourceId;
  url: string;
  timestampRaw: string;
  timezone: string;
  dataType: string;
  scopeOrStats: Record<string, string | number | readonly string[]>;
  rawLabels: readonly string[];
  normalizedValues: readonly number[];
  unit: string;
  entropy: ShannonEntropyResult;
  confidence: "MEDIUM";
  limitationOrReason: string;
}

/**
 * Parses Chinese compact heat labels (e.g., "116.3万" -> 1163000, "64万" -> 640000)
 * without altering the stored raw string.
 */
export function parseChineseHeatLabel(rawLabel: string): number | null {
  const cleaned = rawLabel.trim().replace(/,/g, "");
  if (!cleaned) return null;
  if (cleaned.endsWith("万")) {
    const numPart = Number(cleaned.slice(0, -1));
    return Number.isFinite(numPart) && numPart >= 0
      ? Math.round(numPart * 10_000)
      : null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

/**
 * Computes Shannon entropy H (in bits) strictly for a single provider's positive heat vector.
 */
export function computeShannonEntropyBits(
  values: readonly number[]
): ShannonEntropyResult {
  if (!Array.isArray(values) || values.length === 0) {
    return {
      valid: false,
      n: 0,
      sum: 0,
      probabilities: [],
      shannonHBits: "NOT_CALCULATED",
      hMaxBits: "NOT_CALCULATED",
      hNormalized: "NOT_CALCULATED",
      unit: "BIT",
      reason: "NO_COMPATIBLE_HEAT_VECTOR",
    };
  }

  for (const v of values) {
    if (!Number.isFinite(v) || v <= 0) {
      return {
        valid: false,
        n: values.length,
        sum: 0,
        probabilities: [],
        shannonHBits: "NOT_CALCULATED",
        hMaxBits: "NOT_CALCULATED",
        hNormalized: "NOT_CALCULATED",
        unit: "BIT",
        reason: "INVALID_NON_POSITIVE_HEAT_VALUE",
      };
    }
  }

  const n = values.length;
  const sum = values.reduce((acc, x) => acc + x, 0);
  const probabilities = values.map((v) => Number((v / sum).toFixed(9)));

  if (n === 1) {
    return {
      valid: true,
      n: 1,
      sum,
      probabilities: [1],
      shannonHBits: 0,
      hMaxBits: 0,
      hNormalized: "UNDEFINED",
      unit: "BIT",
    };
  }

  // Compute exact H using full floating-point p_i = v / sum
  let h = 0;
  for (const v of values) {
    const p = v / sum;
    if (p > 0) h -= p * Math.log2(p);
  }
  const hMax = Math.log2(n);
  const hNorm = hMax > 0 ? h / hMax : 0;

  return {
    valid: true,
    n,
    sum,
    probabilities,
    shannonHBits: Number(h.toFixed(6)),
    hMaxBits: Number(hMax.toFixed(6)),
    hNormalized: Number(hNorm.toFixed(6)),
    unit: "BIT",
  };
}

export const WEIBO_OBSERVED_SOURCES: readonly WeiboSourceSnapshot[] = [
  {
    sourceId: "RANKING_IS",
    url: "https://ranking.is/",
    timestampRaw: "2026-12-12 16:46",
    timezone: "BEIJING_UTC+08",
    dataType: "WEIBO_HEAT_CHANGE_DISPLAY",
    scopeOrStats: {
      SCOPE: "VISIBLE_TOP_3_ONLY",
      UTC_EQUIVALENT: "2026-12-12T08:46:00Z",
      BKK_EQUIVALENT: "2026-12-12T15:46:00+07:00",
    },
    rawLabels: ["116.3万", "83.9万", "64万"],
    normalizedValues: [1_163_000, 839_000, 640_000],
    unit: "PROVIDER_DISPLAYED_HEAT_VALUE",
    entropy: computeShannonEntropyBits([1_163_000, 839_000, 640_000]),
    confidence: "MEDIUM",
    limitationOrReason: "NOT_FULL_WEIBO_BOARD",
  },
  {
    sourceId: "TUNBANG",
    url: "https://tunbang.com/",
    timestampRaw: "2026-12-12 17:03",
    timezone: "NOT_STATED",
    dataType: "AGGREGATOR_UNIFIED_INDEX",
    scopeOrStats: {
      CONNECTED_BOARDS: 40,
      AGGREGATE_TOPICS: 1277,
      SUCCESSFUL_BOARDS: 14,
      REFRESH_INTERVAL: "30_MINUTES",
    },
    rawLabels: ["108万"],
    normalizedValues: [1_080_000],
    unit: "AGGREGATOR_UNIFIED_INDEX",
    entropy: computeShannonEntropyBits([1_080_000]),
    confidence: "MEDIUM",
    limitationOrReason: "ONE_VISIBLE_ITEM_ONLY",
  },
  {
    sourceId: "WHATSHOT_TOP",
    url: "https://whatshot.top/news/weibo/today",
    timestampRaw: "UPDATED_5_MINUTES_AGO (EXACT_CAPTURE_TIME=UNKNOWN)",
    timezone: "UNKNOWN",
    dataType: "WEIBO_DAILY_AND_REALTIME_BOARD_METADATA",
    scopeOrStats: {
      DATE: "2026-12-12",
      FRESHNESS_LABEL: "UPDATED_5_MINUTES_AGO",
      DAILY_UNIQUE_TOPICS: 69,
      REALTIME_BOARD_ROWS: 50,
      DAILY_START: "00:00",
      AVAILABLE_FIELDS: [
        "MAX_RANK",
        "FIRST_OBSERVATION",
        "LAST_OBSERVATION",
        "DWELL_TIME",
        "REENTRY_COUNT",
      ],
    },
    rawLabels: [],
    normalizedValues: [],
    unit: "RANK_AND_DWELL_METRICS",
    entropy: {
      valid: false,
      n: 0,
      sum: 0,
      probabilities: [],
      shannonHBits: "NOT_CALCULATED",
      hMaxBits: "NOT_CALCULATED",
      hNormalized: "NOT_CALCULATED",
      unit: "BIT",
      reason: "NO_COMPATIBLE_HEAT_VECTOR",
    },
    confidence: "MEDIUM",
    limitationOrReason: "NO_COMPATIBLE_HEAT_VECTOR",
  },
  {
    sourceId: "HOTFLASHNEWS",
    url: "https://hotflashnews.com/trends/day/2026-12-12",
    timestampRaw: "DATA_CUTOFF=2026-12-12 17:20",
    timezone: "NOT_EXPLICITLY_STATED",
    dataType: "CROSS_PLATFORM_AGGREGATOR_SUMMARY",
    scopeOrStats: {
      PLATFORMS: 13,
      TOTAL_BOARD_ENTRIES: 1224,
      FINANCIAL_NEWS_FLASH_ITEMS: 1053,
      DEDUPLICATED_TOPICS: "APPROX_1102",
      CROSS_PLATFORM_TOPICS: 87,
      MEDIAN_OBSERVATION_SPAN: "181.5_MINUTES",
      WEIBO_ENTRIES: 217,
      WEIBO_AVERAGE_OBSERVATION_SPAN: "2_HOURS_31_MINUTES",
      CROSS_PLATFORM_HEAT_INDEX: 3215,
      METHOD: "SUM(RANK_WEIGHT * SAMPLING_INTERVAL_HOURS)",
      RANK_1_WEIGHT: 1.0,
      RANK_30_WEIGHT: "APPROX_0.03",
    },
    rawLabels: [],
    normalizedValues: [],
    unit: "AGGREGATOR_METRIC_NOT_NATIVE_WEIBO_HEAT",
    entropy: {
      valid: false,
      n: 0,
      sum: 0,
      probabilities: [],
      shannonHBits: "NOT_CALCULATED",
      hMaxBits: "NOT_CALCULATED",
      hNormalized: "NOT_CALCULATED",
      unit: "BIT",
      reason: "NO_COMPLETE_WEIBO_ONLY_HEAT_VECTOR",
    },
    confidence: "MEDIUM",
    limitationOrReason: "AGGREGATOR_METRIC_NOT_NATIVE_WEIBO_HEAT",
  },
] as const;

export interface CrossProviderPoolCheck {
  allowed: boolean;
  reason: string;
  sourceIds: WeiboSourceId[];
}

/**
 * Enforces NO_CROSS_PROVIDER_POOLING=TRUE: refuses to pool heat values across
 * heterogeneous providers (e.g. RANKING_IS + TUNBANG or HOTFLASHNEWS).
 */
export function evaluateCrossProviderPooling(
  sourceIds: readonly WeiboSourceId[]
): CrossProviderPoolCheck {
  const unique = Array.from(new Set(sourceIds));
  if (unique.length === 0) {
    return {
      allowed: false,
      reason: "Select one single provider to inspect.",
      sourceIds: [],
    };
  }
  if (unique.length > 1) {
    return {
      allowed: false,
      reason: `BLOCKED (NO_CROSS_PROVIDER_POOLING=TRUE): Cannot pool incompatible heat scales across ${unique.join(" + ")}.`,
      sourceIds: unique,
    };
  }
  const src = WEIBO_OBSERVED_SOURCES.find((s) => s.sourceId === unique[0]);
  if (!src || src.entropy.shannonHBits === "NOT_CALCULATED") {
    return {
      allowed: false,
      reason: `Single provider ${unique[0]} has SHANNON_ENTROPY=NOT_CALCULATED (${src?.limitationOrReason ?? "UNKNOWN"}).`,
      sourceIds: unique,
    };
  }
  return {
    allowed: true,
    reason: `Single-provider scope ${unique[0]} allowed (H=${src.entropy.shannonHBits} BITS, unit=${src.unit}).`,
    sourceIds: unique,
  };
}

export interface EntropyBoundaryCheckResult {
  allowed: boolean;
  shannonUnit: "BIT";
  thermodynamicUnit: "J_MOL-1_K-1";
  blockedCategory: string | null;
  reason: string;
}

/**
 * Enforces ENTROPY_BOUNDARY: Weibo Shannon entropy (bits) MUST NOT be conflated with
 * molecular entropy, Gibbs free energy, translation probability, or peptide generation probability.
 */
export function checkThermodynamicEntropyBoundary(
  claimText: string
): EntropyBoundaryCheckResult {
  const upper = claimText.toUpperCase();
  const disallowedMap: Array<{ pattern: RegExp; key: WeiboEntropyDisallowedClaim }> = [
    { pattern: /\b(MOLECULAR[_\s-]*ENTROPY|J_MOL|J\/MOL)/, key: "MOLECULAR_ENTROPY" },
    { pattern: /\b(GIBBS([_\s-]*FREE[_\s-]*ENERGY)?|FREE[_\s-]*ENERGY|DELTA[_\s-]*G)\b/, key: "GIBBS_FREE_ENERGY" },
    { pattern: /\b(TRANSLATION[_\s-]*PROBABILITY|RIBOSOM)/, key: "TRANSLATION_PROBABILITY" },
    { pattern: /\b(PEPTIDE[_\s-]*GENERATION([_\s-]*PROBABILITY)?|PEPTIDE[_\s-]*PROBABILITY)/, key: "PEPTIDE_GENERATION_PROBABILITY" },
  ];

  for (const item of disallowedMap) {
    if (item.pattern.test(upper)) {
      return {
        allowed: false,
        shannonUnit: "BIT",
        thermodynamicUnit: "J_MOL-1_K-1",
        blockedCategory: item.key,
        reason: `BLOCKED (ENTROPY_BOUNDARY): WEIBO_ENTROPY_IS_NOT ${item.key}. Shannon entropy is in BIT; thermodynamic entropy is in J_MOL-1_K-1.`,
      };
    }
  }

  return {
    allowed: true,
    shannonUnit: "BIT",
    thermodynamicUnit: "J_MOL-1_K-1",
    blockedCategory: null,
    reason: "PERMITTED: Claim preserves strict BIT vs J_MOL-1_K-1 Shannon/thermodynamic boundary.",
  };
}

// ---------- Append-Only Snapshot Audit Ledger ----------
export interface WeiboSnapshotLedgerEntry {
  seq: number;
  recordId: string;
  sourceId: WeiboSourceId | "BOUNDARY_AUDIT";
  summary: string;
  observedDate: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface WeiboSnapshotExportSummary {
  recordId: string;
  masterBoard: string;
  date: string;
  sourcesCount: number;
  rankingIsHBits: number;
  rankingIsHNorm: number;
  tunbangN: number;
  noCrossProviderPooling: boolean;
  shannonUnit: string;
  thermodynamicUnit: string;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildWeiboLedgerPayload(e: Omit<WeiboSnapshotLedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    recordId: e.recordId,
    sourceId: e.sourceId,
    summary: e.summary,
    observedDate: e.observedDate,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialWeiboSnapshotLedger(): WeiboSnapshotLedgerEntry[] {
  const base1: Omit<WeiboSnapshotLedgerEntry, "hash"> = {
    seq: 1,
    recordId: "NS-TC-000001_WEIBO_LATE_SNAPSHOT_2026-12-12",
    sourceId: "RANKING_IS",
    summary:
      "RANKING_IS 2026-12-12 16:46 UTC+08: RAW=[116.3万,83.9万,64万], SUM=2642000, H=1.542126 bits, H_MAX=1.584963 bits, H_NORM=0.972973 (VISIBLE_TOP_3_ONLY).",
    observedDate: "2026-12-12",
    recordedAtUtc: "2026-12-12T08:46:00.000Z",
    prevHash: "GENESIS_NS_TC_000001_WEIBO_2026_12_12",
  };
  const h1 = sha256Hex(buildWeiboLedgerPayload(base1));

  const base2: Omit<WeiboSnapshotLedgerEntry, "hash"> = {
    seq: 2,
    recordId: "NS-TC-000001_WEIBO_LATE_SNAPSHOT_2026-12-12",
    sourceId: "TUNBANG",
    summary:
      "TUNBANG 2026-12-12 17:03 (TZ=NOT_STATED): VISIBLE_WEIBO_ITEM=108万 (1080000), N=1, SHANNON_H=0 bits, H_MAX=0, H_NORM=UNDEFINED; WHATSHOT_TOP & HOTFLASHNEWS=NOT_CALCULATED.",
    observedDate: "2026-12-12",
    recordedAtUtc: "2026-12-12T11:04:31.000Z",
    prevHash: h1,
  };
  const h2 = sha256Hex(buildWeiboLedgerPayload(base2));
  return [{ ...base1, hash: h1 }, { ...base2, hash: h2 }];
}

export function appendWeiboSnapshotEntry(
  ledger: readonly WeiboSnapshotLedgerEntry[],
  input: {
    sourceId: WeiboSourceId | "BOUNDARY_AUDIT";
    summary: string;
    nowDate?: Date;
  }
): WeiboSnapshotLedgerEntry[] {
  const prev = ledger[ledger.length - 1];
  const now = input.nowDate ?? new Date();
  const seq = (prev?.seq ?? 0) + 1;
  const base: Omit<WeiboSnapshotLedgerEntry, "hash"> = {
    seq,
    recordId: WEIBO_SNAPSHOT_SPEC.recordId,
    sourceId: input.sourceId,
    summary: input.summary.trim() || "APPEND_ONLY_OBSERVATION",
    observedDate: WEIBO_SNAPSHOT_SPEC.date,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_WEIBO_2026_12_12",
  };
  const hash = sha256Hex(buildWeiboLedgerPayload(base));
  return [...ledger, { ...base, hash }];
}

export function verifyWeiboSnapshotLedger(
  ledger: readonly WeiboSnapshotLedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty Weibo ledger." };
  }
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_WEIBO_2026_12_12") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash." };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}.` };
    }
    const expected = sha256Hex(
      buildWeiboLedgerPayload({
        seq: e.seq,
        recordId: e.recordId,
        sourceId: e.sourceId,
        summary: e.summary,
        observedDate: e.observedDate,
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

export function loadWeiboSnapshotLedger(): WeiboSnapshotLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialWeiboSnapshotLedger();
    const raw = localStorage.getItem(WEIBO_SNAPSHOT_STORAGE_KEY);
    if (!raw) return createInitialWeiboSnapshotLedger();
    const parsed = JSON.parse(raw) as WeiboSnapshotLedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createInitialWeiboSnapshotLedger();
    return verifyWeiboSnapshotLedger(parsed).valid ? parsed : createInitialWeiboSnapshotLedger();
  } catch {
    return createInitialWeiboSnapshotLedger();
  }
}

export function saveWeiboSnapshotLedger(
  ledger: readonly WeiboSnapshotLedgerEntry[]
): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(WEIBO_SNAPSHOT_STORAGE_KEY, JSON.stringify(ledger));
    }
  } catch {
    // ignore
  }
}

export function summarizeWeiboForExport(
  ledger: readonly WeiboSnapshotLedgerEntry[]
): WeiboSnapshotExportSummary {
  const verify = verifyWeiboSnapshotLedger(ledger);
  const r1 = WEIBO_OBSERVED_SOURCES[0].entropy;
  return {
    recordId: WEIBO_SNAPSHOT_SPEC.recordId,
    masterBoard: WEIBO_SNAPSHOT_SPEC.masterBoard,
    date: WEIBO_SNAPSHOT_SPEC.date,
    sourcesCount: WEIBO_OBSERVED_SOURCES.length,
    rankingIsHBits: typeof r1.shannonHBits === "number" ? r1.shannonHBits : 0,
    rankingIsHNorm: typeof r1.hNormalized === "number" ? r1.hNormalized : 0,
    tunbangN: 1,
    noCrossProviderPooling: true,
    shannonUnit: WEIBO_SNAPSHOT_SPEC.shannonEntropyUnit,
    thermodynamicUnit: WEIBO_SNAPSHOT_SPEC.thermodynamicEntropyUnit,
    totalEntries: verify.totalEntries,
    valid: verify.valid,
    headHash: verify.headHash,
  };
}

export function readPersistedWeiboExportSummary(): WeiboSnapshotExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(WEIBO_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeiboSnapshotLedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return summarizeWeiboForExport(parsed);
  } catch {
    return null;
  }
}

export function buildWeiboSnapshotSe33Frame(
  ledger: readonly WeiboSnapshotLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const summary = summarizeWeiboForExport(ledger);
  const payload = JSON.stringify({
    board: summary.masterBoard,
    record: summary.recordId,
    rankingH: summary.rankingIsHBits,
    hNorm: summary.rankingIsHNorm,
    noPool: summary.noCrossProviderPooling,
    entries: summary.totalEntries,
    head: summary.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_WEIBO_SNAPSHOT_2026_12_12");
}

export function runAllWeiboSnapshotSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Raw labels parsing
  const p1 = parseChineseHeatLabel("116.3万");
  const p2 = parseChineseHeatLabel("83.9万");
  const p3 = parseChineseHeatLabel("64万");
  const p4 = parseChineseHeatLabel("108万");
  checks.push({
    id: "WBO_01_RAW_PARSING",
    label: "Raw Chinese heat labels (万) parse identically to normalized integers",
    passed: p1 === 1_163_000 && p2 === 839_000 && p3 === 640_000 && p4 === 1_080_000,
    detail: `parsed=[${p1}, ${p2}, ${p3}, ${p4}]`,
  });

  // 2. RANKING_IS Shannon entropy math parity
  const r = WEIBO_OBSERVED_SOURCES[0].entropy;
  const hMatch = typeof r.shannonHBits === "number" && Math.abs(r.shannonHBits - 1.542126) < 1e-5;
  const hMaxMatch = typeof r.hMaxBits === "number" && Math.abs(r.hMaxBits - 1.584963) < 1e-5;
  const hNormMatch = typeof r.hNormalized === "number" && Math.abs(r.hNormalized - 0.972973) < 1e-5;
  checks.push({
    id: "WBO_02_RANKING_IS_ENTROPY",
    label: "RANKING_IS (N=3, SUM=2642000) matches H=1.542126 bits & H_NORM=0.972973",
    passed: r.n === 3 && r.sum === 2_642_000 && hMatch && hMaxMatch && hNormMatch,
    detail: `H=${r.shannonHBits}, H_MAX=${r.hMaxBits}, H_NORM=${r.hNormalized}`,
  });

  // 3. TUNBANG N=1 & WHATSHOT/HOTFLASH NOT_CALCULATED
  const t = WEIBO_OBSERVED_SOURCES[1].entropy;
  const w = WEIBO_OBSERVED_SOURCES[2].entropy;
  const hf = WEIBO_OBSERVED_SOURCES[3].entropy;
  checks.push({
    id: "WBO_03_EDGE_AND_NOT_CALC",
    label: "TUNBANG (N=1 -> UNDEFINED) & WHATSHOT/HOTFLASH (NOT_CALCULATED) preserved",
    passed:
      t.shannonHBits === 0 &&
      t.hMaxBits === 0 &&
      t.hNormalized === "UNDEFINED" &&
      w.shannonHBits === "NOT_CALCULATED" &&
      hf.shannonHBits === "NOT_CALCULATED",
    detail: `tunbangNorm=${t.hNormalized}, whatshot=${w.reason}, hotflash=${hf.reason}`,
  });

  // 4. NO_CROSS_PROVIDER_POOLING=TRUE
  const poolBlocked = evaluateCrossProviderPooling(["RANKING_IS", "TUNBANG"]);
  const singleAllowed = evaluateCrossProviderPooling(["RANKING_IS"]);
  checks.push({
    id: "WBO_04_NO_POOLING",
    label: "NO_CROSS_PROVIDER_POOLING=TRUE blocks mixing RANKING_IS + TUNBANG",
    passed: !poolBlocked.allowed && singleAllowed.allowed,
    detail: `pooledAllowed=${poolBlocked.allowed}, singleAllowed=${singleAllowed.allowed}`,
  });

  // 5. ENTROPY_BOUNDARY guard
  const badMolecular = checkThermodynamicEntropyBoundary("Convert Weibo Shannon H to MOLECULAR_ENTROPY and GIBBS_FREE_ENERGY");
  const badPeptide = checkThermodynamicEntropyBoundary("Estimate PEPTIDE_GENERATION probability from RANKING_IS");
  const goodBit = checkThermodynamicEntropyBoundary("Weibo board diversity measured strictly in Shannon BIT.");
  checks.push({
    id: "WBO_05_ENTROPY_BOUNDARY",
    label: "ENTROPY_BOUNDARY blocks molecular/Gibbs/translation/peptide conflation",
    passed: !badMolecular.allowed && !badPeptide.allowed && goodBit.allowed,
    detail: `molBlocked=${badMolecular.blockedCategory}, pepBlocked=${badPeptide.blockedCategory}`,
  });

  // 6. Append-only SHA-256 ledger + S.E.33 frame
  const ledger = createInitialWeiboSnapshotLedger();
  const verify = verifyWeiboSnapshotLedger(ledger);
  const frame = buildWeiboSnapshotSe33Frame(ledger, 9201n);
  checks.push({
    id: "WBO_06_LEDGER_AND_SE33",
    label: "Append-only SHA-256 chain & S.E.33 telemetry frame valid",
    passed: verify.valid && frame.isValid && frame.header.magic === 0x33,
    detail: `entries=${verify.totalEntries}, frameValid=${frame.isValid}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
