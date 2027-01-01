import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 61 — FAIL-CLOSED HAZARD SENTINEL (SIM_ONLY)]
// Conservative single-hazard sensor stream assessment engine.
// - Never triggers external action (mode = "SIM_ONLY")
// - Always requires human review (requires_human_review = true)
// - Fails closed to UNKNOWN on missing, mixed, malformed, non-finite,
//   stale, future-dated, timezone-less, or disagreeing observations.
// ============================================================================

export const HAZARD_SENTINEL_STORAGE_KEY =
  "ekadonis_ns_tc_000001_hazard_sentinel_v1";

export const HAZARD_SENTINEL_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  moduleId: "HAZARD_SENTINEL_FAIL_CLOSED",
  mode: "SIM_ONLY",
  requiresHumanReview: true,
  maxFutureSkewSeconds: 30,
  defaultMaxAgeSeconds: 300,
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export enum HazardState {
  UNKNOWN = "UNKNOWN",
  NORMAL = "NORMAL",
  WATCH = "WATCH",
  ALERT_REVIEW = "ALERT_REVIEW",
}

export interface HazardObservation {
  sensor_id: string;
  hazard: string;
  value: number;
  unit: string;
  observed_at: string;
  threshold_watch: number;
  threshold_alert: number;
}

export interface HazardAssessment {
  state: HazardState;
  hazard: string;
  reason: string;
  evidence: string[];
  mode: "SIM_ONLY";
  requires_human_review: true;
}

export interface HazardAssessmentRun {
  id: string;
  timestampIso: string;
  label: string;
  maxAgeSeconds: number;
  observationsCount: number;
  assessment: HazardAssessment;
}

export interface HazardLedgerEntry {
  index: number;
  timestampIso: string;
  category: "HS_INIT" | "HS_ASSESS" | "HS_PAYLOAD" | "HS_PRESET";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  entryHash: string;
}

export interface HazardExportSummary {
  moduleId: string;
  mode: "SIM_ONLY";
  requiresHumanReview: boolean;
  lastState: HazardState;
  lastHazard: string;
  lastReason: string;
  evidenceCount: number;
  totalAssessments: number;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

export interface HazardSelfTestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface HazardSelfTestReport {
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  results: HazardSelfTestResult[];
}

export interface PersistedHazardBundle {
  lastAssessment: HazardAssessment | null;
  history: HazardAssessmentRun[];
  ledger: HazardLedgerEntry[];
  totalAssessments: number;
  summary: HazardExportSummary;
}

const OBSERVATION_KEYS = [
  "sensor_id",
  "hazard",
  "value",
  "unit",
  "observed_at",
  "threshold_watch",
  "threshold_alert",
] as const;

const ISO_WITH_TZ_RE =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})$/i;

function makeAssessment(
  state: HazardState,
  hazard: string,
  reason: string,
  evidence: string[] = []
): HazardAssessment {
  return {
    state,
    hazard,
    reason,
    evidence: [...evidence],
    mode: "SIM_ONLY",
    requires_human_review: true,
  };
}

function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  // Mimic Python's :g formatting cleanly for common sensor values
  const s = Number(value.toPrecision(6)).toString();
  return s;
}

function toStrictFiniteFloat(raw: unknown): number {
  if (typeof raw === "boolean" || raw === null || raw === undefined) {
    throw new Error("non-finite numeric value");
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) throw new Error("non-finite numeric value");
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) throw new Error("non-finite numeric value");
    return parsed;
  }
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) throw new Error("non-finite numeric value");
    return raw;
  }
  throw new Error("non-finite numeric value");
}

/**
 * Parse ISO-8601 timestamp requiring explicit timezone info (`Z` or `±HH:MM`).
 * Validates real calendar date components and returns UTC epoch milliseconds.
 */
export function parseIsoTimestampUtc(value: string): number {
  if (typeof value !== "string") {
    throw new Error("timestamp must be a string");
  }
  const trimmed = value.trim();
  const match = ISO_WITH_TZ_RE.exec(trimmed);
  if (!match) {
    throw new Error("timestamp must include timezone");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const tzPart = match[8];

  // Basic calendar bounds check
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    throw new Error("invalid timestamp date/time");
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > daysInMonth) {
    throw new Error("invalid timestamp calendar day");
  }
  if (tzPart.toUpperCase() !== "Z") {
    const cleanTz = tzPart.replace(":", "");
    const tzH = Number(cleanTz.slice(1, 3));
    const tzM = Number(cleanTz.slice(3, 5));
    if (tzH > 23 || tzM > 59) {
      throw new Error("invalid timezone offset");
    }
  }

  const normalized = trimmed.replace(" ", "T").replace(/Z$/i, "+00:00");
  const normalizedWithColon = normalized.replace(
    /([+-]\d{2})(\d{2})$/,
    "$1:$2"
  );
  const ms = Date.parse(normalizedWithColon);
  if (!Number.isFinite(ms)) {
    throw new Error("invalid ISO timestamp");
  }
  return ms;
}

/**
 * Assess one hazard stream conservatively; never triggers external action.
 */
export function assessHazardObservations(
  observations: Iterable<HazardObservation>,
  options?: { now?: string | Date; max_age_seconds?: number }
): HazardAssessment {
  const rows = Array.from(observations);
  if (rows.length === 0) {
    return makeAssessment(HazardState.UNKNOWN, "unspecified", "no observations");
  }

  const names = new Set<string>();
  for (const r of rows) {
    if (!r || typeof r.hazard !== "string") {
      return makeAssessment(
        HazardState.UNKNOWN,
        "unspecified",
        "mixed or missing hazard labels"
      );
    }
    names.add(r.hazard.trim());
  }

  const hazardValues = Array.from(names);
  if (hazardValues.length !== 1 || !hazardValues[0]) {
    return makeAssessment(
      HazardState.UNKNOWN,
      "unspecified",
      "mixed or missing hazard labels"
    );
  }
  const hazard = hazardValues[0];

  const maxAgeSeconds =
    options?.max_age_seconds ?? HAZARD_SENTINEL_GOVERNANCE.defaultMaxAgeSeconds;
  if (
    typeof maxAgeSeconds !== "number" ||
    !Number.isFinite(maxAgeSeconds) ||
    maxAgeSeconds <= 0
  ) {
    return makeAssessment(
      HazardState.UNKNOWN,
      hazard,
      "invalid freshness policy"
    );
  }

  let clockMs: number;
  try {
    if (options?.now === undefined) {
      clockMs = Date.now();
    } else if (options.now instanceof Date) {
      clockMs = options.now.getTime();
      if (!Number.isFinite(clockMs)) {
        throw new Error("invalid clock");
      }
    } else {
      clockMs = parseIsoTimestampUtc(options.now);
    }
  } catch {
    return makeAssessment(
      HazardState.UNKNOWN,
      hazard,
      "clock must be timezone-aware"
    );
  }

  const evidence: string[] = [];
  const levels: number[] = [];

  for (const row of rows) {
    try {
      if (
        !row ||
        typeof row.sensor_id !== "string" ||
        !row.sensor_id.trim() ||
        typeof row.unit !== "string" ||
        !row.unit.trim()
      ) {
        throw new Error("missing sensor id or unit");
      }
      const value = toStrictFiniteFloat(row.value);
      const watch = toStrictFiniteFloat(row.threshold_watch);
      const alert = toStrictFiniteFloat(row.threshold_alert);

      if (watch >= alert) {
        throw new Error("watch threshold must be below alert threshold");
      }

      const obsMs = parseIsoTimestampUtc(row.observed_at);
      const age = (clockMs - obsMs) / 1000;

      if (age < -HAZARD_SENTINEL_GOVERNANCE.maxFutureSkewSeconds) {
        throw new Error("observation timestamp is in the future");
      }
      if (age > maxAgeSeconds) {
        throw new Error("stale observation");
      }

      const level = value >= alert ? 2 : value >= watch ? 1 : 0;
      levels.push(level);
      evidence.push(
        `${row.sensor_id}: ${formatCompactNumber(value)} ${row.unit}; age=${Math.max(0, Math.floor(age))}s; band=${level}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return makeAssessment(
        HazardState.UNKNOWN,
        hazard,
        `invalid evidence (${msg}); fail-closed`,
        evidence
      );
    }
  }

  if (new Set(levels).size > 1) {
    return makeAssessment(
      HazardState.UNKNOWN,
      hazard,
      "sensor bands disagree; human verification required",
      evidence
    );
  }

  const level = levels[0];
  const state =
    level === 0
      ? HazardState.NORMAL
      : level === 1
      ? HazardState.WATCH
      : HazardState.ALERT_REVIEW;

  const reasonMap: Record<Exclude<HazardState, HazardState.UNKNOWN>, string> = {
    [HazardState.NORMAL]: "all valid observations below watch thresholds",
    [HazardState.WATCH]: "watch threshold reached; verify conditions",
    [HazardState.ALERT_REVIEW]: "alert threshold reached; urgent human review",
  };

  return makeAssessment(state, hazard, reasonMap[state], evidence);
}

/**
 * Validate a JSON-like payload strictly (mirroring Python `Observation(**item)`)
 * and return a serializable fail-closed assessment.
 */
export function assessHazardPayload(
  payload: unknown,
  options?: { now?: string | Date }
): HazardAssessment {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return makeAssessment(
      HazardState.UNKNOWN,
      "unspecified",
      "payload must be an object"
    );
  }

  const obj = payload as Record<string, unknown>;
  try {
    const items = obj.observations;
    if (!Array.isArray(items)) {
      throw new Error("observations must be a list");
    }

    const observations: HazardObservation[] = items.map((item, idx) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(`observation[${idx}] must be an object`);
      }
      const rec = item as Record<string, unknown>;
      const keys = Object.keys(rec);
      for (const reqKey of OBSERVATION_KEYS) {
        if (!(reqKey in rec)) {
          throw new Error(`missing required field '${reqKey}'`);
        }
      }
      for (const k of keys) {
        if (!(OBSERVATION_KEYS as readonly string[]).includes(k)) {
          throw new Error(`unexpected field '${k}'`);
        }
      }
      return {
        sensor_id: rec.sensor_id as string,
        hazard: rec.hazard as string,
        value: rec.value as number,
        unit: rec.unit as string,
        observed_at: rec.observed_at as string,
        threshold_watch: rec.threshold_watch as number,
        threshold_alert: rec.threshold_alert as number,
      };
    });

    const rawMaxAge = obj.max_age_seconds;
    let maxAgeSeconds: number = HAZARD_SENTINEL_GOVERNANCE.defaultMaxAgeSeconds;
    if (rawMaxAge !== undefined) {
      if (typeof rawMaxAge !== "number" || !Number.isInteger(rawMaxAge)) {
        throw new Error("max_age_seconds must be an integer");
      }
      maxAgeSeconds = rawMaxAge;
    }

    return assessHazardObservations(observations, {
      now: options?.now,
      max_age_seconds: maxAgeSeconds,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return makeAssessment(
      HazardState.UNKNOWN,
      "unspecified",
      `invalid payload: ${msg}`
    );
  }
}

export interface HazardPresetScenario {
  id: string;
  label: string;
  description: string;
  buildPayload: (nowIso: string) => {
    observations: HazardObservation[];
    max_age_seconds: number;
  };
}

function isoOffsetSeconds(baseIso: string, deltaSeconds: number): string {
  return new Date(Date.parse(baseIso) + deltaSeconds * 1000).toISOString();
}

export const HAZARD_PRESET_SCENARIOS: HazardPresetScenario[] = [
  {
    id: "normal",
    label: "NORMAL (ปกติ)",
    description: "เซนเซอร์น้ำท่วมทั้ง 2 ตัวต่ำกว่าเกณฑ์เฝ้าระวังและเวลาสดใหม่",
    buildPayload: (nowIso) => ({
      max_age_seconds: 300,
      observations: [
        {
          sensor_id: "WL-01",
          hazard: "flood_water_level",
          value: 1.4,
          unit: "m",
          observed_at: isoOffsetSeconds(nowIso, -45),
          threshold_watch: 2.0,
          threshold_alert: 3.0,
        },
        {
          sensor_id: "WL-02",
          hazard: "flood_water_level",
          value: 1.65,
          unit: "m",
          observed_at: isoOffsetSeconds(nowIso, -30),
          threshold_watch: 2.0,
          threshold_alert: 3.0,
        },
      ],
    }),
  },
  {
    id: "watch",
    label: "WATCH (เฝ้าระวัง)",
    description: "เซนเซอร์ทั้งคู่ถึงเกณฑ์เฝ้าระวัง แต่ยังไม่ถึงเกณฑ์แจ้งเตือน",
    buildPayload: (nowIso) => ({
      max_age_seconds: 300,
      observations: [
        {
          sensor_id: "PM-01",
          hazard: "air_quality_pm25",
          value: 42.5,
          unit: "ug/m3",
          observed_at: isoOffsetSeconds(nowIso, -60),
          threshold_watch: 37.5,
          threshold_alert: 75.0,
        },
        {
          sensor_id: "PM-02",
          hazard: "air_quality_pm25",
          value: 51.2,
          unit: "ug/m3",
          observed_at: isoOffsetSeconds(nowIso, -20),
          threshold_watch: 37.5,
          threshold_alert: 75.0,
        },
      ],
    }),
  },
  {
    id: "alert_review",
    label: "ALERT_REVIEW (ตรวจด่วน)",
    description: "เซนเซอร์ทั้งหมดยืนยันเกินเกณฑ์วิกฤต ต้องให้มนุษย์ตรวจสอบเร่งด่วน",
    buildPayload: (nowIso) => ({
      max_age_seconds: 300,
      observations: [
        {
          sensor_id: "TMP-A",
          hazard: "thermal_overheat",
          value: 88.4,
          unit: "C",
          observed_at: isoOffsetSeconds(nowIso, -15),
          threshold_watch: 65.0,
          threshold_alert: 80.0,
        },
        {
          sensor_id: "TMP-B",
          hazard: "thermal_overheat",
          value: 82.1,
          unit: "C",
          observed_at: isoOffsetSeconds(nowIso, -10),
          threshold_watch: 65.0,
          threshold_alert: 80.0,
        },
      ],
    }),
  },
  {
    id: "disagree",
    label: "DISAGREE (ขัดแย้ง → UNKNOWN)",
    description: "เซนเซอร์หนึ่งตัวปกติ แต่อีกตัวเกินเกณฑ์ → Fail-Closed",
    buildPayload: (nowIso) => ({
      max_age_seconds: 300,
      observations: [
        {
          sensor_id: "WL-01",
          hazard: "flood_water_level",
          value: 1.5,
          unit: "m",
          observed_at: isoOffsetSeconds(nowIso, -25),
          threshold_watch: 2.0,
          threshold_alert: 3.0,
        },
        {
          sensor_id: "WL-02",
          hazard: "flood_water_level",
          value: 3.2,
          unit: "m",
          observed_at: isoOffsetSeconds(nowIso, -20),
          threshold_watch: 2.0,
          threshold_alert: 3.0,
        },
      ],
    }),
  },
  {
    id: "stale",
    label: "STALE (ข้อมูลเก่า → UNKNOWN)",
    description: "อายุข้อมูลเกิน max_age_seconds (300s) → Fail-Closed",
    buildPayload: (nowIso) => ({
      max_age_seconds: 300,
      observations: [
        {
          sensor_id: "GAS-01",
          hazard: "co_level",
          value: 12,
          unit: "ppm",
          observed_at: isoOffsetSeconds(nowIso, -650),
          threshold_watch: 35,
          threshold_alert: 100,
        },
      ],
    }),
  },
  {
    id: "future_ts",
    label: "FUTURE TS (เวลาอนาคต → UNKNOWN)",
    description: "Timestamp ล้ำอนาคตเกิน 30 วินาที → Fail-Closed",
    buildPayload: (nowIso) => ({
      max_age_seconds: 300,
      observations: [
        {
          sensor_id: "GAS-02",
          hazard: "co_level",
          value: 5,
          unit: "ppm",
          observed_at: isoOffsetSeconds(nowIso, 120),
          threshold_watch: 35,
          threshold_alert: 100,
        },
      ],
    }),
  },
  {
    id: "mixed_hazard",
    label: "MIXED HAZARD (ปะปน → UNKNOWN)",
    description: "มีชื่อ hazard มากกว่า 1 ประเภทในสตรีมเดียว → Fail-Closed",
    buildPayload: (nowIso) => ({
      max_age_seconds: 300,
      observations: [
        {
          sensor_id: "S-01",
          hazard: "flood_water_level",
          value: 1.2,
          unit: "m",
          observed_at: isoOffsetSeconds(nowIso, -20),
          threshold_watch: 2.0,
          threshold_alert: 3.0,
        },
        {
          sensor_id: "S-02",
          hazard: "air_quality_pm25",
          value: 20,
          unit: "ug/m3",
          observed_at: isoOffsetSeconds(nowIso, -20),
          threshold_watch: 37.5,
          threshold_alert: 75.0,
        },
      ],
    }),
  },
];

export function buildHazardSentinelSe33Frame(
  assessment: HazardAssessment,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array; payloadText: string } {
  const payloadObj = {
    module: HAZARD_SENTINEL_GOVERNANCE.moduleId,
    state: assessment.state,
    hazard: assessment.hazard,
    reason: assessment.reason,
    evidenceCount: assessment.evidence.length,
    mode: assessment.mode,
    requiresHumanReview: assessment.requires_human_review,
  };
  const payloadText = JSON.stringify(payloadObj);
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x01,
    payload: new TextEncoder().encode(payloadText),
  });
  const frame = decodeSE33Frame(rawBytes);
  return { frame, rawBytes, payloadText };
}

function computeHazardEntryHash(entry: {
  index: number;
  timestampIso: string;
  category: HazardLedgerEntry["category"];
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
}): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialHazardLedger(): HazardLedgerEntry[] {
  const genesis: Omit<HazardLedgerEntry, "entryHash"> = {
    index: 0,
    timestampIso: "2026-12-31T00:00:00.000Z",
    category: "HS_INIT",
    targetRef: HAZARD_SENTINEL_GOVERNANCE.moduleId,
    dedupKey: "HS:GENESIS_V1",
    summary:
      "Module 61 initialized — fail-closed single-hazard assessment (SIM_ONLY, human review required)",
    prevHash: "0".repeat(64),
  };
  return [{ ...genesis, entryHash: computeHazardEntryHash(genesis) }];
}

export function appendHazardLedgerEntry(
  ledger: HazardLedgerEntry[],
  input: {
    category: HazardLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
    timestampIso?: string;
  }
): {
  ledger: HazardLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry: HazardLedgerEntry | null;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true, entry: null };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<HazardLedgerEntry, "entryHash"> = {
    index: ledger.length,
    timestampIso: input.timestampIso ?? new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.entryHash : "0".repeat(64),
  };
  const entry: HazardLedgerEntry = {
    ...base,
    entryHash: computeHazardEntryHash(base),
  };
  return {
    ledger: [...ledger, entry].slice(-120),
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyHazardLedger(
  ledger: HazardLedgerEntry[]
): { valid: boolean; brokenIndex: number | null; headHash: string } {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, brokenIndex: 0, headHash: "0".repeat(64) };
  }
  let expectedPrev = "0".repeat(64);
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (e.prevHash !== expectedPrev) {
      return { valid: false, brokenIndex: i, headHash: e.entryHash };
    }
    const recomputed = computeHazardEntryHash(e);
    if (e.entryHash !== recomputed) {
      return { valid: false, brokenIndex: i, headHash: e.entryHash };
    }
    expectedPrev = e.entryHash;
  }
  return {
    valid: true,
    brokenIndex: null,
    headHash: ledger[ledger.length - 1].entryHash,
  };
}

export function summarizeHazardForExport(
  lastAssessment: HazardAssessment | null,
  ledger: HazardLedgerEntry[],
  totalAssessments: number
): HazardExportSummary {
  const verify = verifyHazardLedger(ledger);
  return {
    moduleId: HAZARD_SENTINEL_GOVERNANCE.moduleId,
    mode: "SIM_ONLY",
    requiresHumanReview: true,
    lastState: lastAssessment?.state ?? HazardState.UNKNOWN,
    lastHazard: lastAssessment?.hazard ?? "unspecified",
    lastReason: lastAssessment?.reason ?? "no assessment run yet",
    evidenceCount: lastAssessment?.evidence.length ?? 0,
    totalAssessments,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedHazardBundle(): PersistedHazardBundle {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(HAZARD_SENTINEL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedHazardBundle>;
        const ledger =
          Array.isArray(parsed.ledger) && parsed.ledger.length > 0
            ? parsed.ledger
            : createInitialHazardLedger();
        const totalAssessments =
          typeof parsed.totalAssessments === "number"
            ? parsed.totalAssessments
            : 0;
        const lastAssessment = parsed.lastAssessment ?? null;
        return {
          lastAssessment,
          history: Array.isArray(parsed.history) ? parsed.history.slice(0, 40) : [],
          ledger,
          totalAssessments,
          summary: summarizeHazardForExport(
            lastAssessment,
            ledger,
            totalAssessments
          ),
        };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to fresh genesis bundle.
  }
  const ledger = createInitialHazardLedger();
  return {
    lastAssessment: null,
    history: [],
    ledger,
    totalAssessments: 0,
    summary: summarizeHazardForExport(null, ledger, 0),
  };
}

export function savePersistedHazardBundle(bundle: PersistedHazardBundle): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(
        HAZARD_SENTINEL_STORAGE_KEY,
        JSON.stringify(bundle)
      );
    }
  } catch {
    // Ignore storage quota errors in sandboxed preview environments.
  }
}

export function readPersistedHazardExportSummary(): HazardExportSummary | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(HAZARD_SENTINEL_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PersistedHazardBundle>;
      if (parsed.summary) return parsed.summary;
    }
  } catch {
    // Ignore malformed persisted data.
  }
  return null;
}

export function runAllHazardSelfTests(): HazardSelfTestReport {
  const fixedNow = "2026-12-31T12:00:00Z";
  const makeObs = (overrides: Partial<HazardObservation> = {}): HazardObservation => ({
    sensor_id: "S-1",
    hazard: "flood",
    value: 1.5,
    unit: "m",
    observed_at: "2026-12-31T11:59:30Z",
    threshold_watch: 2.0,
    threshold_alert: 3.0,
    ...overrides,
  });

  const results: HazardSelfTestResult[] = [];

  // HS_01: Empty & mixed hazards fail closed
  const rEmpty = assessHazardObservations([], { now: fixedNow });
  const rMixed = assessHazardObservations(
    [makeObs({ hazard: "flood" }), makeObs({ hazard: "smoke" })],
    { now: fixedNow }
  );
  results.push({
    id: "HS_01",
    name: "Empty & Mixed Hazard Fail-Closed",
    passed:
      rEmpty.state === HazardState.UNKNOWN &&
      rMixed.state === HazardState.UNKNOWN &&
      rMixed.reason === "mixed or missing hazard labels",
    detail: `empty=${rEmpty.state}, mixed=${rMixed.state}`,
  });

  // HS_02: Consensus NORMAL / WATCH / ALERT_REVIEW
  const rNorm = assessHazardObservations([makeObs({ value: 1.2 })], { now: fixedNow });
  const rWatch = assessHazardObservations([makeObs({ value: 2.0 })], { now: fixedNow });
  const rAlert = assessHazardObservations([makeObs({ value: 3.5 })], { now: fixedNow });
  results.push({
    id: "HS_02",
    name: "Consensus Threshold Classification",
    passed:
      rNorm.state === HazardState.NORMAL &&
      rWatch.state === HazardState.WATCH &&
      rAlert.state === HazardState.ALERT_REVIEW,
    detail: `${rNorm.state} / ${rWatch.state} / ${rAlert.state}`,
  });

  // HS_03: Freshness & future skew guards
  const rStale = assessHazardObservations(
    [makeObs({ observed_at: "2026-12-31T11:50:00Z" })],
    { now: fixedNow, max_age_seconds: 300 }
  );
  const rFuture = assessHazardObservations(
    [makeObs({ observed_at: "2026-12-31T12:01:00Z" })],
    { now: fixedNow, max_age_seconds: 300 }
  );
  const rNoTz = assessHazardObservations(
    [makeObs({ observed_at: "2026-12-31T11:59:30" })],
    { now: fixedNow }
  );
  results.push({
    id: "HS_03",
    name: "Freshness, Future & Timezone Guards",
    passed:
      rStale.state === HazardState.UNKNOWN &&
      rFuture.state === HazardState.UNKNOWN &&
      rNoTz.state === HazardState.UNKNOWN,
    detail: `stale=${rStale.state}, future=${rFuture.state}, noTz=${rNoTz.state}`,
  });

  // HS_04: Sensor band disagreement fails closed
  const rDisagree = assessHazardObservations(
    [makeObs({ sensor_id: "S-1", value: 1.0 }), makeObs({ sensor_id: "S-2", value: 3.2 })],
    { now: fixedNow }
  );
  results.push({
    id: "HS_04",
    name: "Sensor Band Disagreement Guard",
    passed:
      rDisagree.state === HazardState.UNKNOWN &&
      rDisagree.reason.includes("disagree"),
    detail: `${rDisagree.state} (${rDisagree.evidence.length} evidence rows)`,
  });

  // HS_05: Non-finite values & watch >= alert
  const rNan = assessHazardObservations([makeObs({ value: Number.NaN })], { now: fixedNow });
  const rBadThresh = assessHazardObservations(
    [makeObs({ threshold_watch: 3.0, threshold_alert: 3.0 })],
    { now: fixedNow }
  );
  results.push({
    id: "HS_05",
    name: "Non-Finite & Threshold Order Guard",
    passed:
      rNan.state === HazardState.UNKNOWN &&
      rBadThresh.state === HazardState.UNKNOWN,
    detail: `nan=${rNan.state}, badThresh=${rBadThresh.state}`,
  });

  // HS_06: Strict JSON payload validation (reject bool max_age & extra keys)
  const rBoolMaxAge = assessHazardPayload(
    { observations: [makeObs()], max_age_seconds: true },
    { now: fixedNow }
  );
  const rExtraKey = assessHazardPayload(
    { observations: [{ ...makeObs(), extra: 123 }] },
    { now: fixedNow }
  );
  const rValidPayload = assessHazardPayload(
    { observations: [makeObs()], max_age_seconds: 300 },
    { now: fixedNow }
  );
  results.push({
    id: "HS_06",
    name: "Strict JSON Payload Validation",
    passed:
      rBoolMaxAge.state === HazardState.UNKNOWN &&
      rExtraKey.state === HazardState.UNKNOWN &&
      rValidPayload.state === HazardState.NORMAL &&
      rValidPayload.mode === "SIM_ONLY" &&
      rValidPayload.requires_human_review === true,
    detail: `bool=${rBoolMaxAge.state}, extra=${rExtraKey.state}, valid=${rValidPayload.state}`,
  });

  // HS_07: S.E.33 Frame validity
  const { frame } = buildHazardSentinelSe33Frame(rAlert, 99200n);
  results.push({
    id: "HS_07",
    name: "S.E.33 Frame Encoding",
    passed: frame.isValid && frame.header.magic === 0x33,
    detail: `valid=${frame.isValid}, magic=0x${frame.header.magic.toString(16)}`,
  });

  // HS_08: Append-only SHA-256 ledger dedup & chain integrity
  const l0 = createInitialHazardLedger();
  const dup = appendHazardLedgerEntry(l0, {
    category: "HS_INIT",
    targetRef: HAZARD_SENTINEL_GOVERNANCE.moduleId,
    dedupKey: "HS:GENESIS_V1",
    summary: "duplicate genesis blocked",
  });
  const ok = appendHazardLedgerEntry(l0, {
    category: "HS_ASSESS",
    targetRef: "flood",
    dedupKey: "HS:TEST_1",
    summary: "test assessment",
  });
  results.push({
    id: "HS_08",
    name: "SHA-256 Ledger Integrity & Dedup",
    passed:
      dup.duplicateBlocked &&
      ok.appended &&
      verifyHazardLedger(ok.ledger).valid,
    detail: `dupBlocked=${dup.duplicateBlocked}, chainValid=${verifyHazardLedger(ok.ledger).valid}`,
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    allPassed: passedCount === results.length,
    passedCount,
    totalCount: results.length,
    results,
  };
}
