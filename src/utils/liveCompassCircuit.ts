import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 56 — LIVE COMPASS CIRCUIT ON APP ENTRY]
// Real browser orientation & heading sensor intake:
//   1. `deviceorientationabsolute` (Android/Chromium true-north heading)
//   2. `deviceorientation` + `webkitCompassHeading` (iOS Safari true north)
//   3. `deviceorientation` relative `alpha` (honestly tagged RELATIVE_ALPHA)
//   4. Module 54 GPS course fallback (`coords.heading` when moving)
// Zero fabricated headings when desktop/headless/denied.
// NO_FABRICATED_HEADING=TRUE | AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE
// ============================================================================

export const LIVE_COMPASS_STORAGE_KEY =
  "ekadonis_ns_tc_000001_live_compass_v1";

export const LIVE_COMPASS_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  moduleId: "LIVE_COMPASS_CIRCUIT",
  noFabricatedHeading: true,
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export type CompassStatus =
  | "IDLE"
  | "LISTENING"
  | "LIVE_TRUE_NORTH"
  | "LIVE_RELATIVE"
  | "LIVE_GPS_COURSE"
  | "PERMISSION_REQUIRED_IOS"
  | "PERMISSION_DENIED"
  | "NO_SENSOR_DATA"
  | "UNSUPPORTED";

export type CompassSource =
  | "WEBKIT_COMPASS"
  | "ABSOLUTE_ORIENTATION"
  | "RELATIVE_ALPHA"
  | "GPS_COURSE"
  | "NONE";

export interface CompassReading {
  readingId: string;
  headingDeg: number; // 0..359.9
  rawHeadingDeg: number;
  cardinalCode: string;
  cardinalTh: string;
  source: CompassSource;
  isTrueNorth: boolean;
  accuracyDeg: number | null;
  pitchBetaDeg: number | null;
  rollGammaDeg: number | null;
  capturedAtIso: string;
  sha256: string;
}

export interface CompassLedgerEntry {
  index: number;
  timestampIso: string;
  category:
    | "CMP_INIT"
    | "CMP_SAMPLE"
    | "CMP_STATUS"
    | "CMP_PERMISSION"
    | "CMP_CLEAR";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  entryHash: string;
}

export interface LiveCompassExportSummary {
  moduleId: string;
  status: CompassStatus;
  source: CompassSource;
  hasRealHeading: boolean;
  headingDeg: number | null;
  cardinalCode: string;
  isTrueNorth: boolean;
  accuracyDeg: number | null;
  totalSamples: number;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

export interface PersistedLiveCompassBundle {
  history: CompassReading[];
  ledger: CompassLedgerEntry[];
  summary: LiveCompassExportSummary;
}

export interface CompassSelfTestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface CompassSelfTestReport {
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  results: CompassSelfTestResult[];
}

export interface OrientationLikeEvent {
  alpha?: number | null;
  beta?: number | null;
  gamma?: number | null;
  absolute?: boolean;
  webkitCompassHeading?: number | null;
  webkitCompassAccuracy?: number | null;
}

const CARDINALS_8: ReadonlyArray<{ code: string; th: string }> = [
  { code: "N", th: "เหนือ" },
  { code: "NE", th: "ตะวันออกเฉียงเหนือ" },
  { code: "E", th: "ตะวันออก" },
  { code: "SE", th: "ตะวันออกเฉียงใต้" },
  { code: "S", th: "ใต้" },
  { code: "SW", th: "ตะวันตกเฉียงใต้" },
  { code: "W", th: "ตะวันตก" },
  { code: "NW", th: "ตะวันตกเฉียงเหนือ" },
];

const CARDINALS_16: ReadonlyArray<{ code: string; th: string }> = [
  { code: "N", th: "เหนือ" },
  { code: "NNE", th: "เหนือค่อนตะวันออกเฉียงเหนือ" },
  { code: "NE", th: "ตะวันออกเฉียงเหนือ" },
  { code: "ENE", th: "ตะวันออกค่อนตะวันออกเฉียงเหนือ" },
  { code: "E", th: "ตะวันออก" },
  { code: "ESE", th: "ตะวันออกค่อนตะวันออกเฉียงใต้" },
  { code: "SE", th: "ตะวันออกเฉียงใต้" },
  { code: "SSE", th: "ใต้ค่อนตะวันออกเฉียงใต้" },
  { code: "S", th: "ใต้" },
  { code: "SSW", th: "ใต้ค่อนตะวันตกเฉียงใต้" },
  { code: "SW", th: "ตะวันตกเฉียงใต้" },
  { code: "WSW", th: "ตะวันตกค่อนตะวันตกเฉียงใต้" },
  { code: "W", th: "ตะวันตก" },
  { code: "WNW", th: "ตะวันตกค่อนตะวันตกเฉียงเหนือ" },
  { code: "NW", th: "ตะวันตกเฉียงเหนือ" },
  { code: "NNW", th: "เหนือค่อนตะวันตกเฉียงเหนือ" },
];

export const LIVE_COMPASS_WAYPOINTS_KEY =
  "ekadonis_ns_tc_000001_live_compass_waypoints_v1";
export const LIVE_COMPASS_BOOKMARKS_KEY =
  "ekadonis_ns_tc_000001_live_compass_bookmarks_v1";

export interface CompassWaypoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  createdAtIso: string;
}

export interface CompassBookmark {
  id: string;
  label: string;
  headingDeg: number;
  cardinalCode: string;
  backAzimuthDeg: number;
  source: CompassSource;
  note: string;
  capturedAtIso: string;
}

export interface TurnGuidance {
  deltaDeg: number; // -180..+180 (positive = turn right/clockwise)
  absDeg: number;
  direction: "LEFT" | "RIGHT" | "ON_TARGET";
  labelTh: string;
}

export interface SolarPositionResult {
  azimuthDeg: number;
  altitudeDeg: number;
  isDaylight: boolean;
  cardinalCode: string;
  computedAtIso: string;
}

export interface HeadingStabilityResult {
  sampleCount: number;
  meanHeadingDeg: number | null;
  resultantR: number; // 0..1 (1 = perfectly steady)
  jitterDeg: number; // circular std dev approximation
  stabilityPct: number; // 0..100
  quality: "STEADY" | "MODERATE" | "UNSTABLE" | "INSUFFICIENT_DATA";
}

export function normalizeHeadingDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const mod = ((deg % 360) + 360) % 360;
  return Math.round(mod * 10) / 10;
}

export function headingToCardinal(deg: number | null): {
  code: string;
  th: string;
} {
  if (deg === null || !Number.isFinite(deg)) {
    return { code: "--", th: "ยังไม่มีสัญญาณ" };
  }
  const normalized = normalizeHeadingDeg(deg);
  const idx = Math.floor((normalized + 22.5) / 45) % 8;
  return CARDINALS_8[idx];
}

export function circularSmoothHeading(
  prevDeg: number | null,
  nextDeg: number,
  alpha = 0.25
): number {
  const target = normalizeHeadingDeg(nextDeg);
  if (prevDeg === null || !Number.isFinite(prevDeg)) return target;
  const clampedAlpha = Math.max(0.05, Math.min(1, alpha));
  let delta = target - prevDeg;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return normalizeHeadingDeg(prevDeg + delta * clampedAlpha);
}

export function classifyCompassAccuracy(accuracyDeg: number | null): {
  label: string;
  tone: "emerald" | "cyan" | "amber" | "slate";
} {
  if (accuracyDeg === null || !Number.isFinite(accuracyDeg) || accuracyDeg < 0) {
    return { label: "UNKNOWN", tone: "slate" };
  }
  if (accuracyDeg <= 15) {
    return { label: `±${Math.round(accuracyDeg)}° (แม่นยำสูง)`, tone: "emerald" };
  }
  if (accuracyDeg <= 35) {
    return { label: `±${Math.round(accuracyDeg)}° (ปานกลาง)`, tone: "cyan" };
  }
  return {
    label: `±${Math.round(accuracyDeg)}° (แนะนำแกว่งเลข 8)`,
    tone: "amber",
  };
}

export function requiresIosOrientationPermission(): boolean {
  if (typeof window === "undefined") return false;
  const ctor = (
    window as unknown as {
      DeviceOrientationEvent?: { requestPermission?: () => Promise<string> };
    }
  ).DeviceOrientationEvent;
  return typeof ctor?.requestPermission === "function";
}

export function isDeviceOrientationSupported(): boolean {
  return typeof window !== "undefined" && "DeviceOrientationEvent" in window;
}

export async function requestIosOrientationPermission(): Promise<
  "granted" | "denied" | "unsupported" | "error"
> {
  if (!requiresIosOrientationPermission()) return "unsupported";
  try {
    const ctor = (
      window as unknown as {
        DeviceOrientationEvent: { requestPermission: () => Promise<string> };
      }
    ).DeviceOrientationEvent;
    const res = await ctor.requestPermission();
    return res === "granted" ? "granted" : "denied";
  } catch {
    return "error";
  }
}

export function parseOrientationEvent(
  ev: OrientationLikeEvent,
  preferAbsolute = true
): {
  rawHeadingDeg: number;
  source: CompassSource;
  isTrueNorth: boolean;
  accuracyDeg: number | null;
  pitchBetaDeg: number | null;
  rollGammaDeg: number | null;
} | null {
  const beta =
    typeof ev.beta === "number" && Number.isFinite(ev.beta)
      ? Math.round(ev.beta * 10) / 10
      : null;
  const gamma =
    typeof ev.gamma === "number" && Number.isFinite(ev.gamma)
      ? Math.round(ev.gamma * 10) / 10
      : null;

  // 1. iOS Safari true north compass heading
  if (
    typeof ev.webkitCompassHeading === "number" &&
    Number.isFinite(ev.webkitCompassHeading) &&
    ev.webkitCompassHeading >= 0
  ) {
    const acc =
      typeof ev.webkitCompassAccuracy === "number" &&
      Number.isFinite(ev.webkitCompassAccuracy) &&
      ev.webkitCompassAccuracy >= 0
        ? Math.round(ev.webkitCompassAccuracy * 10) / 10
        : null;
    return {
      rawHeadingDeg: normalizeHeadingDeg(ev.webkitCompassHeading),
      source: "WEBKIT_COMPASS",
      isTrueNorth: true,
      accuracyDeg: acc,
      pitchBetaDeg: beta,
      rollGammaDeg: gamma,
    };
  }

  // 2. Standard W3C DeviceOrientationEvent (`alpha` runs counter-clockwise from north)
  if (typeof ev.alpha === "number" && Number.isFinite(ev.alpha)) {
    const cwHeading = normalizeHeadingDeg(360 - ev.alpha);
    const isAbs = Boolean(ev.absolute) && preferAbsolute;
    return {
      rawHeadingDeg: cwHeading,
      source: isAbs ? "ABSOLUTE_ORIENTATION" : "RELATIVE_ALPHA",
      isTrueNorth: isAbs,
      accuracyDeg: null,
      pitchBetaDeg: beta,
      rollGammaDeg: gamma,
    };
  }

  return null;
}

export function createCompassReading(params: {
  rawHeadingDeg: number;
  smoothedHeadingDeg?: number;
  source: CompassSource;
  isTrueNorth: boolean;
  accuracyDeg: number | null;
  pitchBetaDeg: number | null;
  rollGammaDeg: number | null;
  timestampMs?: number;
}): CompassReading {
  const headingDeg = normalizeHeadingDeg(
    params.smoothedHeadingDeg ?? params.rawHeadingDeg
  );
  const rawHeadingDeg = normalizeHeadingDeg(params.rawHeadingDeg);
  const cardinal = headingToCardinal(headingDeg);
  const capturedAtIso = new Date(params.timestampMs ?? Date.now()).toISOString();
  const sha256 = sha256Hex(
    `${capturedAtIso}|${params.source}|${headingDeg}|${rawHeadingDeg}|${params.isTrueNorth}`
  );
  return {
    readingId: `CMP-${sha256.slice(0, 8).toUpperCase()}`,
    headingDeg,
    rawHeadingDeg,
    cardinalCode: cardinal.code,
    cardinalTh: cardinal.th,
    source: params.source,
    isTrueNorth: params.isTrueNorth,
    accuracyDeg: params.accuracyDeg,
    pitchBetaDeg: params.pitchBetaDeg,
    rollGammaDeg: params.rollGammaDeg,
    capturedAtIso,
    sha256,
  };
}

export function buildLiveCompassSe33Frame(
  reading: CompassReading | null,
  status: CompassStatus,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array; payloadText: string } {
  const payloadObj = {
    module: LIVE_COMPASS_GOVERNANCE.moduleId,
    status,
    hasRealHeading: reading !== null,
    headingDeg: reading ? reading.headingDeg : null,
    cardinal: reading ? reading.cardinalCode : null,
    source: reading ? reading.source : "NONE",
    trueNorth: reading ? reading.isTrueNorth : false,
    noFabricatedHeading: true,
  };
  const payloadText = JSON.stringify(payloadObj);
  const payloadBytes = new TextEncoder().encode(payloadText);
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x01,
    payload: payloadBytes,
  });
  const frame = decodeSE33Frame(rawBytes);
  return { frame, rawBytes, payloadText };
}

function computeEntryHash(entry: {
  index: number;
  timestampIso: string;
  category: CompassLedgerEntry["category"];
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
}): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialCompassLedger(): CompassLedgerEntry[] {
  const genesis: Omit<CompassLedgerEntry, "entryHash"> = {
    index: 0,
    timestampIso: "2026-12-22T00:00:00.000Z",
    category: "CMP_INIT",
    targetRef: "LIVE_COMPASS_CIRCUIT",
    dedupKey: "LIVE_COMPASS:GENESIS_V1",
    summary:
      "Module 56 initialized — NO_FABRICATED_HEADING=TRUE, real orientation + GPS course bridge",
    prevHash: "0".repeat(64),
  };
  return [{ ...genesis, entryHash: computeEntryHash(genesis) }];
}

export function appendCompassLedgerEntry(
  ledger: CompassLedgerEntry[],
  input: {
    category: CompassLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
    timestampIso?: string;
  }
): {
  ledger: CompassLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry: CompassLedgerEntry | null;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true, entry: null };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<CompassLedgerEntry, "entryHash"> = {
    index: ledger.length,
    timestampIso: input.timestampIso ?? new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.entryHash : "0".repeat(64),
  };
  const entry: CompassLedgerEntry = {
    ...base,
    entryHash: computeEntryHash(base),
  };
  return {
    ledger: [...ledger, entry].slice(-120),
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyLiveCompassLedger(
  ledger: CompassLedgerEntry[]
): { valid: boolean; brokenIndex: number | null; headHash: string } {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, brokenIndex: 0, headHash: "0".repeat(64) };
  }
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i];
    const expectedPrev = i === 0 ? "0".repeat(64) : ledger[i - 1].entryHash;
    if (row.prevHash !== expectedPrev) {
      return { valid: false, brokenIndex: i, headHash: row.entryHash };
    }
    const recomputed = computeEntryHash({
      index: row.index,
      timestampIso: row.timestampIso,
      category: row.category,
      targetRef: row.targetRef,
      dedupKey: row.dedupKey,
      summary: row.summary,
      prevHash: row.prevHash,
    });
    if (recomputed !== row.entryHash) {
      return { valid: false, brokenIndex: i, headHash: row.entryHash };
    }
  }
  return {
    valid: true,
    brokenIndex: null,
    headHash: ledger[ledger.length - 1].entryHash,
  };
}

export function summarizeLiveCompassForExport(params: {
  reading: CompassReading | null;
  status: CompassStatus;
  totalSamples: number;
  ledger: CompassLedgerEntry[];
}): LiveCompassExportSummary {
  const verify = verifyLiveCompassLedger(params.ledger);
  return {
    moduleId: LIVE_COMPASS_GOVERNANCE.moduleId,
    status: params.status,
    source: params.reading?.source ?? "NONE",
    hasRealHeading: params.reading !== null,
    headingDeg: params.reading ? params.reading.headingDeg : null,
    cardinalCode: params.reading ? params.reading.cardinalCode : "--",
    isTrueNorth: params.reading ? params.reading.isTrueNorth : false,
    accuracyDeg: params.reading ? params.reading.accuracyDeg : null,
    totalSamples: params.totalSamples,
    totalEntries: params.ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedLiveCompassBundle(): PersistedLiveCompassBundle {
  const fallbackLedger = createInitialCompassLedger();
  const fallbackSummary = summarizeLiveCompassForExport({
    reading: null,
    status: "IDLE",
    totalSamples: 0,
    ledger: fallbackLedger,
  });
  try {
    if (typeof localStorage === "undefined") {
      return { history: [], ledger: fallbackLedger, summary: fallbackSummary };
    }
    const raw = localStorage.getItem(LIVE_COMPASS_STORAGE_KEY);
    if (!raw) {
      return { history: [], ledger: fallbackLedger, summary: fallbackSummary };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedLiveCompassBundle>;
    return {
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 60) : [],
      ledger:
        Array.isArray(parsed.ledger) && parsed.ledger.length > 0
          ? parsed.ledger
          : fallbackLedger,
      summary: parsed.summary ?? fallbackSummary,
    };
  } catch {
    return { history: [], ledger: fallbackLedger, summary: fallbackSummary };
  }
}

export function savePersistedLiveCompassBundle(
  bundle: PersistedLiveCompassBundle
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(LIVE_COMPASS_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function readPersistedLiveCompassExportSummary(): LiveCompassExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LIVE_COMPASS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedLiveCompassBundle>;
    return parsed.summary ?? null;
  } catch {
    return null;
  }
}

export function headingToCardinal16(deg: number | null): {
  code: string;
  th: string;
} {
  if (deg === null || !Number.isFinite(deg)) {
    return { code: "--", th: "ยังไม่มีสัญญาณ" };
  }
  const normalized = normalizeHeadingDeg(deg);
  const idx = Math.floor((normalized + 11.25) / 22.5) % 16;
  return CARDINALS_16[idx];
}

export function applyMagneticDeclination(
  headingDeg: number,
  declinationDeg: number
): number {
  const clampedDecl = Math.max(-45, Math.min(45, Number.isFinite(declinationDeg) ? declinationDeg : 0));
  return normalizeHeadingDeg(headingDeg + clampedDecl);
}

export function computeBackAzimuth(headingDeg: number): number {
  return normalizeHeadingDeg(headingDeg + 180);
}

export function computeSignedTurnGuidance(
  currentDeg: number,
  targetDeg: number,
  toleranceDeg = 2
): TurnGuidance {
  const cur = normalizeHeadingDeg(currentDeg);
  const tgt = normalizeHeadingDeg(targetDeg);
  let delta = tgt - cur;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  delta = Math.round(delta * 10) / 10;
  const absDeg = Math.round(Math.abs(delta) * 10) / 10;
  if (absDeg <= toleranceDeg) {
    return {
      deltaDeg: delta,
      absDeg,
      direction: "ON_TARGET",
      labelTh: `ตรงทิศเป้าหมาย (±${toleranceDeg}°)`,
    };
  }
  if (delta > 0) {
    return {
      deltaDeg: delta,
      absDeg,
      direction: "RIGHT",
      labelTh: `เลี้ยวขวา ${absDeg.toFixed(1)}°`,
    };
  }
  return {
    deltaDeg: delta,
    absDeg,
    direction: "LEFT",
    labelTh: `เลี้ยวซ้าย ${absDeg.toFixed(1)}°`,
  };
}

export function computeForwardBearingDeg(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number | null {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return null;
  }
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return normalizeHeadingDeg(toDeg(Math.atan2(y, x)));
}

export function computeCompassDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export function formatDistanceLabel(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "-";
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} กม.`;
  return `${Math.round(meters)} ม.`;
}

/**
 * Computes solar azimuth & altitude (degrees) for real coordinates & timestamp
 * using standard NOAA simplified solar position equations.
 */
export function computeSolarPosition(
  lat: number,
  lng: number,
  date: Date = new Date()
): SolarPositionResult | null {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;

  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;
  const gMean = ((357.529 + 0.98560028 * n) % 360 + 360) % 360;
  const qMean = ((280.459 + 0.98564736 * n) % 360 + 360) % 360;
  const eLon =
    qMean +
    1.915 * Math.sin(toRad(gMean)) +
    0.02 * Math.sin(toRad(2 * gMean));
  const obliq = 23.439 - 0.00000036 * n;

  const raRad = Math.atan2(
    Math.cos(toRad(obliq)) * Math.sin(toRad(eLon)),
    Math.cos(toRad(eLon))
  );
  const declRad = Math.asin(Math.sin(toRad(obliq)) * Math.sin(toRad(eLon)));

  const gmstDeg = ((280.46061837 + 360.98564736629 * n) % 360 + 360) % 360;
  const lstDeg = ((gmstDeg + lng) % 360 + 360) % 360;
  const raDeg = ((toDeg(raRad) % 360) + 360) % 360;
  const haRad = toRad(lstDeg - raDeg);
  const latRad = toRad(lat);

  const sinAlt =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad);
  const altRad = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  const azY = -Math.sin(haRad) * Math.cos(declRad);
  const azX =
    Math.cos(latRad) * Math.sin(declRad) -
    Math.sin(latRad) * Math.cos(declRad) * Math.cos(haRad);
  const azimuthDeg = normalizeHeadingDeg(toDeg(Math.atan2(azY, azX)));
  const altitudeDeg = Math.round(toDeg(altRad) * 10) / 10;

  return {
    azimuthDeg,
    altitudeDeg,
    isDaylight: altitudeDeg > -0.833,
    cardinalCode: headingToCardinal16(azimuthDeg).code,
    computedAtIso: date.toISOString(),
  };
}

export function computeHeadingStability(
  readings: CompassReading[]
): HeadingStabilityResult {
  const sampleCount = readings.length;
  if (sampleCount < 2) {
    return {
      sampleCount,
      meanHeadingDeg: sampleCount === 1 ? readings[0].headingDeg : null,
      resultantR: sampleCount === 1 ? 1 : 0,
      jitterDeg: 0,
      stabilityPct: sampleCount === 1 ? 100 : 0,
      quality: "INSUFFICIENT_DATA",
    };
  }
  let sumSin = 0;
  let sumCos = 0;
  for (const r of readings) {
    const rad = (r.headingDeg * Math.PI) / 180;
    sumSin += Math.sin(rad);
    sumCos += Math.cos(rad);
  }
  const R = Math.min(1, Math.hypot(sumSin, sumCos) / sampleCount);
  const meanHeadingDeg = normalizeHeadingDeg(
    (Math.atan2(sumSin, sumCos) * 180) / Math.PI
  );
  const jitterRad = R > 0.0001 ? Math.sqrt(Math.max(0, -2 * Math.log(R))) : Math.PI;
  const jitterDeg = Math.round(((jitterRad * 180) / Math.PI) * 10) / 10;
  const stabilityPct = Math.round(R * 1000) / 10;
  const quality =
    jitterDeg <= 5
      ? "STEADY"
      : jitterDeg <= 18
        ? "MODERATE"
        : "UNSTABLE";
  return {
    sampleCount,
    meanHeadingDeg,
    resultantR: Math.round(R * 1000) / 1000,
    jitterDeg,
    stabilityPct,
    quality,
  };
}

export function loadPersistedCompassWaypoints(): CompassWaypoint[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(LIVE_COMPASS_WAYPOINTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function savePersistedCompassWaypoints(waypoints: CompassWaypoint[]): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      LIVE_COMPASS_WAYPOINTS_KEY,
      JSON.stringify(waypoints.slice(0, 30))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPersistedCompassBookmarks(): CompassBookmark[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(LIVE_COMPASS_BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 50) : [];
  } catch {
    return [];
  }
}

export function savePersistedCompassBookmarks(bookmarks: CompassBookmark[]): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      LIVE_COMPASS_BOOKMARKS_KEY,
      JSON.stringify(bookmarks.slice(0, 50))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function formatCompassHistoryCsv(history: CompassReading[]): string {
  const header =
    "readingId,capturedAtIso,headingDeg,rawHeadingDeg,cardinal,source,isTrueNorth,accuracyDeg,pitchBetaDeg,rollGammaDeg,sha256";
  const rows = history.map((r) =>
    [
      r.readingId,
      r.capturedAtIso,
      r.headingDeg,
      r.rawHeadingDeg,
      r.cardinalCode,
      r.source,
      r.isTrueNorth,
      r.accuracyDeg ?? "",
      r.pitchBetaDeg ?? "",
      r.rollGammaDeg ?? "",
      r.sha256,
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

export function runAllLiveCompassSelfTests(): CompassSelfTestReport {
  const results: CompassSelfTestResult[] = [];

  // CMP_01: Normalization & cardinal mapping
  const cN = headingToCardinal(359.6);
  const cE = headingToCardinal(90);
  const cNull = headingToCardinal(null);
  results.push({
    id: "CMP_01",
    name: "Heading normalization & cardinal mapping",
    passed:
      normalizeHeadingDeg(-10) === 350 &&
      cN.code === "N" &&
      cE.code === "E" &&
      cNull.code === "--",
    detail: `359.6->${cN.code} | 90->${cE.code} | null->${cNull.code}`,
  });

  // CMP_02: Circular wrap-around smoothing across 359° -> 1°
  const smoothed = circularSmoothHeading(359, 1, 0.5);
  results.push({
    id: "CMP_02",
    name: "Shortest-arc smoothing across 0°/360° boundary",
    passed: smoothed === 0 || Math.abs(smoothed) <= 0.5 || smoothed >= 359.5,
    detail: `smooth(359, 1, 0.5)=${smoothed}°`,
  });

  // CMP_03: iOS webkitCompassHeading parsing
  const iosParsed = parseOrientationEvent({
    webkitCompassHeading: 123.4,
    webkitCompassAccuracy: 12,
    beta: 5,
    gamma: -2,
  });
  results.push({
    id: "CMP_03",
    name: "iOS webkitCompassHeading true-north parsing",
    passed:
      iosParsed !== null &&
      iosParsed.source === "WEBKIT_COMPASS" &&
      iosParsed.isTrueNorth &&
      iosParsed.rawHeadingDeg === 123.4,
    detail: iosParsed ? `${iosParsed.source} ${iosParsed.rawHeadingDeg}°` : "null",
  });

  // CMP_04: W3C alpha absolute vs relative tagging
  const absParsed = parseOrientationEvent({ alpha: 90, absolute: true });
  const relParsed = parseOrientationEvent({ alpha: 90, absolute: false });
  results.push({
    id: "CMP_04",
    name: "Absolute vs relative orientation honesty",
    passed:
      absParsed?.rawHeadingDeg === 270 &&
      absParsed.isTrueNorth &&
      relParsed?.source === "RELATIVE_ALPHA" &&
      !relParsed.isTrueNorth,
    detail: `abs=${absParsed?.source} | rel=${relParsed?.source}`,
  });

  // CMP_05: S.E.33 binary frame round-trip
  const sample = createCompassReading({
    rawHeadingDeg: 45,
    source: "ABSOLUTE_ORIENTATION",
    isTrueNorth: true,
    accuracyDeg: 10,
    pitchBetaDeg: 2,
    rollGammaDeg: -1,
    timestampMs: 1766361600000,
  });
  const built = buildLiveCompassSe33Frame(sample, "LIVE_TRUE_NORTH", 96001n);
  results.push({
    id: "CMP_05",
    name: "S.E.33 binary frame round-trip (magic=0x33)",
    passed:
      built.frame.isValid &&
      built.frame.header.magic === 0x33 &&
      built.payloadText.includes('"headingDeg":45'),
    detail: `bytes=${built.rawBytes.length} | valid=${built.frame.isValid}`,
  });

  // CMP_06: SHA-256 ledger chain & dedup guard
  const l0 = createInitialCompassLedger();
  const dup = appendCompassLedgerEntry(l0, {
    category: "CMP_INIT",
    targetRef: "LIVE_COMPASS_CIRCUIT",
    dedupKey: "LIVE_COMPASS:GENESIS_V1",
    summary: "dup",
  });
  const l1 = appendCompassLedgerEntry(l0, {
    category: "CMP_SAMPLE",
    targetRef: sample.readingId,
    dedupKey: `LIVE_COMPASS:SAMPLE:${sample.sha256}`,
    summary: "unit sample",
  });
  results.push({
    id: "CMP_06",
    name: "SHA-256 ledger integrity & duplicate block",
    passed:
      verifyLiveCompassLedger(l0).valid &&
      dup.duplicateBlocked &&
      !dup.appended &&
      l1.appended &&
      verifyLiveCompassLedger(l1.ledger).valid,
    detail: `entries=${l1.ledger.length} | dupBlocked=${dup.duplicateBlocked}`,
  });

  // CMP_07: 16-point cardinal resolution & declination/back-azimuth math
  const c16 = headingToCardinal16(22.5);
  const decl = applyMagneticDeclination(358, 5);
  const back = computeBackAzimuth(45);
  results.push({
    id: "CMP_07",
    name: "16-point cardinals, declination & back azimuth",
    passed: c16.code === "NNE" && decl === 3 && back === 225,
    detail: `22.5->${c16.code} | decl(358,+5)=${decl}° | back(45)=${back}°`,
  });

  // CMP_08: Signed turn guidance across 0°/360° boundary
  const tLeft = computeSignedTurnGuidance(10, 350);
  const tRight = computeSignedTurnGuidance(350, 10);
  const tOn = computeSignedTurnGuidance(90, 91);
  results.push({
    id: "CMP_08",
    name: "Signed shortest-arc turn guidance",
    passed:
      tLeft.direction === "LEFT" &&
      tLeft.absDeg === 20 &&
      tRight.direction === "RIGHT" &&
      tRight.absDeg === 20 &&
      tOn.direction === "ON_TARGET",
    detail: `L=${tLeft.deltaDeg}° | R=${tRight.deltaDeg}° | ON=${tOn.direction}`,
  });

  // CMP_09: Forward waypoint bearing & distance (northward ~1.11km)
  const brg = computeForwardBearingDeg(13.7563, 100.5018, 13.7663, 100.5018);
  const dist = computeCompassDistanceMeters(13.7563, 100.5018, 13.7663, 100.5018);
  results.push({
    id: "CMP_09",
    name: "Waypoint forward bearing & distance",
    passed: brg !== null && (brg < 1 || brg > 359) && dist > 1090 && dist < 1130,
    detail: `brg=${brg}° | dist=${formatDistanceLabel(dist)}`,
  });

  // CMP_10: Solar azimuth ephemeris & circular stability
  const sun = computeSolarPosition(13.7563, 100.5018, new Date("2026-06-21T05:00:00Z"));
  const stab = computeHeadingStability([
    sample,
    createCompassReading({
      rawHeadingDeg: 46,
      source: "ABSOLUTE_ORIENTATION",
      isTrueNorth: true,
      accuracyDeg: 10,
      pitchBetaDeg: 0,
      rollGammaDeg: 0,
      timestampMs: 1766361602000,
    }),
  ]);
  results.push({
    id: "CMP_10",
    name: "Solar azimuth ephemeris & circular stability",
    passed:
      sun !== null &&
      sun.isDaylight &&
      sun.altitudeDeg > 50 &&
      stab.quality === "STEADY" &&
      stab.stabilityPct > 99,
    detail: `sun=${sun?.azimuthDeg}°/${sun?.altitudeDeg}° | stab=${stab.stabilityPct}% (${stab.quality})`,
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    allPassed: passedCount === results.length,
    passedCount,
    totalCount: results.length,
    results,
  };
}
