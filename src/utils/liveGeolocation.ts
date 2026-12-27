import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 54 — LIVE GEOLOCATION ACCESS ON APP ENTRY]
// Real browser Geolocation API intake (`navigator.geolocation`) with:
//   - Honest status tracking (zero fabricated coordinates)
//   - Explicit, revocable user permission & clear-local-history control
//   - Optional CORS-open Open-Meteo weather pull at actual user coordinates
//   - S.E.33 binary frame encoding (`magic=0x33`, `STATE_SYNC`)
//   - Append-only SHA-256 hash-chained audit ledger
// NO_FABRICATED_COORDS=TRUE | AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE
// ============================================================================

export const LIVE_GEOLOCATION_STORAGE_KEY =
  "ekadonis_ns_tc_000001_live_geolocation_v1";

export const LIVE_GEOLOCATION_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  moduleId: "LIVE_GEOLOCATION_ACCESS",
  noFabricatedCoords: true,
  deviceGeolocationSource: "BROWSER_NAVIGATOR_GEOLOCATION",
  mapSdk: "@vis.gl/react-google-maps",
  internalAttributionId: "gmp_mcp_codeassist_v1_aistudio",
  retentionNoteDays: 30,
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export const DEFAULT_OVERVIEW_CENTER = {
  lat: 13.7563,
  lng: 100.5018,
} as const;

export type GeolocationAccessStatus =
  | "IDLE"
  | "REQUESTING"
  | "GRANTED"
  | "WATCHING"
  | "PERMISSION_DENIED"
  | "POSITION_UNAVAILABLE"
  | "TIMEOUT"
  | "UNSUPPORTED"
  | "ERROR";

export type BrowserPermissionState =
  | "prompt"
  | "granted"
  | "denied"
  | "unknown";

export interface GeoFixRecord {
  fixId: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  altitudeMeters: number | null;
  altitudeAccuracyMeters: number | null;
  headingDeg: number | null;
  speedMps: number | null;
  capturedAtIso: string;
  source: "getCurrentPosition" | "watchPosition";
  distanceFromPrevMeters: number;
  sha256: string;
}

export interface LocalWeatherSnapshot {
  fetchedAtIso: string;
  lat: number;
  lng: number;
  temperatureC: number | null;
  humidityPct: number | null;
  pressureHpa: number | null;
  windSpeedKmh: number | null;
  sourceUrl: string;
}

export interface LiveGeolocationLedgerEntry {
  index: number;
  timestampIso: string;
  category:
    | "GEO_INIT"
    | "GEO_FIX"
    | "GEO_STATUS"
    | "GEO_WEATHER"
    | "GEO_CLEAR"
    | "GEO_NOTE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  entryHash: string;
}

export interface LiveGeolocationExportSummary {
  moduleId: string;
  status: GeolocationAccessStatus;
  permissionState: BrowserPermissionState;
  hasRealFix: boolean;
  lat: number | null;
  lng: number | null;
  accuracyMeters: number | null;
  totalFixes: number;
  lastCapturedAtIso: string | null;
  weatherTempC: number | null;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

export interface PersistedLiveGeolocationBundle {
  fixes: GeoFixRecord[];
  weather: LocalWeatherSnapshot | null;
  ledger: LiveGeolocationLedgerEntry[];
  summary: LiveGeolocationExportSummary;
}

export interface GeoSelfTestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface GeoSelfTestReport {
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  results: GeoSelfTestResult[];
}

export function roundCoord(value: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function formatCoordinates(
  lat: number | null,
  lng: number | null,
  digits = 6
): string {
  if (lat === null || lng === null || !isValidLatLng(lat, lng)) {
    return "ยังไม่มีพิกัดจริง";
  }
  const latDir = lat >= 0 ? "N" : "S";
  const lngDir = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(digits)}° ${latDir}, ${Math.abs(lng).toFixed(digits)}° ${lngDir}`;
}

export function formatAccuracyLabel(accuracyMeters: number | null): {
  label: string;
  tone: "emerald" | "cyan" | "amber" | "slate";
} {
  if (accuracyMeters === null || !Number.isFinite(accuracyMeters) || accuracyMeters < 0) {
    return { label: "UNKNOWN", tone: "slate" };
  }
  if (accuracyMeters <= 25) {
    return { label: `±${Math.round(accuracyMeters)} ม. (สูง)`, tone: "emerald" };
  }
  if (accuracyMeters <= 150) {
    return { label: `±${Math.round(accuracyMeters)} ม. (ปานกลาง)`, tone: "cyan" };
  }
  return { label: `±${Math.round(accuracyMeters)} ม. (หยาบ/เครือข่าย)`, tone: "amber" };
}

export function computeHaversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  if (!isValidLatLng(lat1, lng1) || !isValidLatLng(lat2, lng2)) return 0;
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function classifyGeolocationErrorCode(
  code?: number | null,
  rawMessage?: string
): {
  status: GeolocationAccessStatus;
  messageTh: string;
} {
  if (code === 1) {
    return {
      status: "PERMISSION_DENIED",
      messageTh:
        "ผู้ใช้หรือเบราว์เซอร์ปฏิเสธสิทธิ์เข้าถึงตำแหน่ง — กดอนุญาตไอคอนรูปกุญแจ/ตำแหน่งในแถบ URL แล้วกดขอตำแหน่งอีกครั้ง",
    };
  }
  if (code === 2) {
    return {
      status: "POSITION_UNAVAILABLE",
      messageTh:
        "ไม่พบสัญญาณตำแหน่งจากอุปกรณ์หรือเครือข่ายในขณะนี้ — โปรดตรวจสอบ GPS/Wi-Fi แล้วลองใหม่",
    };
  }
  if (code === 3) {
    return {
      status: "TIMEOUT",
      messageTh:
        "หมดเวลารอรับพิกัดจากอุปกรณ์ — ลองกดขอตำแหน่งอีกครั้งหรือสลับเป็นโหมดความแม่นยำปกติ",
    };
  }
  return {
    status: "ERROR",
    messageTh: rawMessage?.trim()
      ? `ไม่สามารถเข้าถึงตำแหน่งได้: ${rawMessage.trim()}`
      : "เกิดข้อผิดพลาดระหว่างอ่านตำแหน่งจากเบราว์เซอร์",
  };
}

export function createGeoFixRecord(
  coords: {
    latitude: number;
    longitude: number;
    accuracy: number;
    altitude?: number | null;
    altitudeAccuracy?: number | null;
    heading?: number | null;
    speed?: number | null;
  },
  source: "getCurrentPosition" | "watchPosition",
  timestampMs: number,
  prevFix: GeoFixRecord | null
): GeoFixRecord {
  const lat = roundCoord(coords.latitude, 6);
  const lng = roundCoord(coords.longitude, 6);
  const capturedAtIso = new Date(
    Number.isFinite(timestampMs) ? timestampMs : Date.now()
  ).toISOString();
  const distanceFromPrevMeters = prevFix
    ? computeHaversineMeters(prevFix.lat, prevFix.lng, lat, lng)
    : 0;
  const accuracyMeters = Number.isFinite(coords.accuracy)
    ? Math.round(coords.accuracy * 100) / 100
    : 0;
  const digestPayload = `${capturedAtIso}|${source}|${lat}|${lng}|${accuracyMeters}`;
  const sha256 = sha256Hex(digestPayload);
  return {
    fixId: `FIX-${sha256.slice(0, 10).toUpperCase()}`,
    lat,
    lng,
    accuracyMeters,
    altitudeMeters:
      typeof coords.altitude === "number" && Number.isFinite(coords.altitude)
        ? Math.round(coords.altitude * 10) / 10
        : null,
    altitudeAccuracyMeters:
      typeof coords.altitudeAccuracy === "number" &&
      Number.isFinite(coords.altitudeAccuracy)
        ? Math.round(coords.altitudeAccuracy * 10) / 10
        : null,
    headingDeg:
      typeof coords.heading === "number" && Number.isFinite(coords.heading)
        ? Math.round(coords.heading * 10) / 10
        : null,
    speedMps:
      typeof coords.speed === "number" && Number.isFinite(coords.speed)
        ? Math.round(coords.speed * 100) / 100
        : null,
    capturedAtIso,
    source,
    distanceFromPrevMeters,
    sha256,
  };
}

export function isGeolocationSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    "geolocation" in navigator &&
    typeof navigator.geolocation?.getCurrentPosition === "function"
  );
}

export async function queryBrowserGeolocationPermission(): Promise<BrowserPermissionState> {
  try {
    if (
      typeof navigator === "undefined" ||
      !("permissions" in navigator) ||
      typeof navigator.permissions?.query !== "function"
    ) {
      return "unknown";
    }
    const status = await navigator.permissions.query({
      name: "geolocation" as PermissionName,
    });
    if (
      status.state === "prompt" ||
      status.state === "granted" ||
      status.state === "denied"
    ) {
      return status.state;
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}

export function requestBrowserPositionOnce(options?: {
  enableHighAccuracy?: boolean;
  timeoutMs?: number;
  maximumAgeMs?: number;
}): Promise<
  | { ok: true; position: GeolocationPosition }
  | { ok: false; status: GeolocationAccessStatus; messageTh: string }
> {
  if (!isGeolocationSupported()) {
    return Promise.resolve({
      ok: false,
      status: "UNSUPPORTED",
      messageTh:
        "เบราว์เซอร์หรือสภาพแวดล้อมนี้ไม่รองรับ Geolocation API (อาจเป็น SSR หรือบริบทที่ไม่ใช่ HTTPS)",
    });
  }
  return new Promise((resolve) => {
    try {
      navigator.geolocation.getCurrentPosition(
        (position) => resolve({ ok: true, position }),
        (error) => {
          const classified = classifyGeolocationErrorCode(
            error?.code,
            error?.message
          );
          resolve({
            ok: false,
            status: classified.status,
            messageTh: classified.messageTh,
          });
        },
        {
          enableHighAccuracy: options?.enableHighAccuracy ?? true,
          timeout: options?.timeoutMs ?? 12000,
          maximumAge: options?.maximumAgeMs ?? 0,
        }
      );
    } catch (error) {
      const classified = classifyGeolocationErrorCode(
        null,
        error instanceof Error ? error.message : String(error)
      );
      resolve({
        ok: false,
        status: classified.status,
        messageTh: classified.messageTh,
      });
    }
  });
}

export async function fetchLocalWeatherAtCoordinates(
  lat: number,
  lng: number
): Promise<
  | { ok: true; weather: LocalWeatherSnapshot }
  | { ok: false; error: string }
> {
  if (!isValidLatLng(lat, lng)) {
    return { ok: false, error: "พิกัดไม่ถูกต้องสำหรับดึงข้อมูลสภาพอากาศ" };
  }
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
    String(roundCoord(lat, 4))
  )}&longitude=${encodeURIComponent(
    String(roundCoord(lng, 4))
  )}&current=temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m`;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return { ok: false, error: `Open-Meteo HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        surface_pressure?: number;
        wind_speed_10m?: number;
      };
    };
    const current = json?.current;
    if (!current) {
      return { ok: false, error: "Open-Meteo response missing current block" };
    }
    return {
      ok: true,
      weather: {
        fetchedAtIso: new Date().toISOString(),
        lat: roundCoord(lat, 4),
        lng: roundCoord(lng, 4),
        temperatureC:
          typeof current.temperature_2m === "number"
            ? current.temperature_2m
            : null,
        humidityPct:
          typeof current.relative_humidity_2m === "number"
            ? current.relative_humidity_2m
            : null,
        pressureHpa:
          typeof current.surface_pressure === "number"
            ? current.surface_pressure
            : null,
        windSpeedKmh:
          typeof current.wind_speed_10m === "number"
            ? current.wind_speed_10m
            : null,
        sourceUrl: url,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export function buildLiveLocationSe33Frame(
  fix: GeoFixRecord | null,
  status: GeolocationAccessStatus,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array; payloadText: string } {
  const payloadObj = {
    module: LIVE_GEOLOCATION_GOVERNANCE.moduleId,
    status,
    hasRealFix: fix !== null,
    lat: fix ? fix.lat : null,
    lng: fix ? fix.lng : null,
    accuracyM: fix ? fix.accuracyMeters : null,
    capturedAt: fix ? fix.capturedAtIso : null,
    noFabricatedCoords: true,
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

function computeLedgerEntryHash(entry: {
  index: number;
  timestampIso: string;
  category: LiveGeolocationLedgerEntry["category"];
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
}): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialLiveGeolocationLedger(): LiveGeolocationLedgerEntry[] {
  const genesis: Omit<LiveGeolocationLedgerEntry, "entryHash"> = {
    index: 0,
    timestampIso: "2026-12-22T00:00:00.000Z",
    category: "GEO_INIT",
    targetRef: "LIVE_GEOLOCATION_ACCESS",
    dedupKey: "LIVE_GEO:GENESIS_V1",
    summary:
      "Module 54 initialized — NO_FABRICATED_COORDS=TRUE, explicit revocable browser permission",
    prevHash: "0".repeat(64),
  };
  return [{ ...genesis, entryHash: computeLedgerEntryHash(genesis) }];
}

export function appendLiveGeolocationEntry(
  ledger: LiveGeolocationLedgerEntry[],
  input: {
    category: LiveGeolocationLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
    timestampIso?: string;
  }
): {
  ledger: LiveGeolocationLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry: LiveGeolocationLedgerEntry | null;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true, entry: null };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<LiveGeolocationLedgerEntry, "entryHash"> = {
    index: ledger.length,
    timestampIso: input.timestampIso ?? new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.entryHash : "0".repeat(64),
  };
  const entry: LiveGeolocationLedgerEntry = {
    ...base,
    entryHash: computeLedgerEntryHash(base),
  };
  return {
    ledger: [...ledger, entry],
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyLiveGeolocationLedger(
  ledger: LiveGeolocationLedgerEntry[]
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
    const recomputed = computeLedgerEntryHash({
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

export function summarizeLiveGeolocationForExport(params: {
  fixes: GeoFixRecord[];
  status: GeolocationAccessStatus;
  permissionState: BrowserPermissionState;
  weather: LocalWeatherSnapshot | null;
  ledger: LiveGeolocationLedgerEntry[];
}): LiveGeolocationExportSummary {
  const latestFix = params.fixes[0] ?? null;
  const verify = verifyLiveGeolocationLedger(params.ledger);
  return {
    moduleId: LIVE_GEOLOCATION_GOVERNANCE.moduleId,
    status: params.status,
    permissionState: params.permissionState,
    hasRealFix: latestFix !== null,
    lat: latestFix ? latestFix.lat : null,
    lng: latestFix ? latestFix.lng : null,
    accuracyMeters: latestFix ? latestFix.accuracyMeters : null,
    totalFixes: params.fixes.length,
    lastCapturedAtIso: latestFix ? latestFix.capturedAtIso : null,
    weatherTempC: params.weather?.temperatureC ?? null,
    totalEntries: params.ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedLiveGeolocationBundle(): PersistedLiveGeolocationBundle {
  const fallbackLedger = createInitialLiveGeolocationLedger();
  const fallbackSummary = summarizeLiveGeolocationForExport({
    fixes: [],
    status: "IDLE",
    permissionState: "unknown",
    weather: null,
    ledger: fallbackLedger,
  });
  try {
    if (typeof localStorage === "undefined") {
      return {
        fixes: [],
        weather: null,
        ledger: fallbackLedger,
        summary: fallbackSummary,
      };
    }
    const raw = localStorage.getItem(LIVE_GEOLOCATION_STORAGE_KEY);
    if (!raw) {
      return {
        fixes: [],
        weather: null,
        ledger: fallbackLedger,
        summary: fallbackSummary,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedLiveGeolocationBundle>;
    const fixes = Array.isArray(parsed.fixes) ? parsed.fixes.slice(0, 60) : [];
    const ledger =
      Array.isArray(parsed.ledger) && parsed.ledger.length > 0
        ? parsed.ledger
        : fallbackLedger;
    const weather = parsed.weather ?? null;
    const summary = parsed.summary ?? fallbackSummary;
    return { fixes, weather, ledger, summary };
  } catch {
    return {
      fixes: [],
      weather: null,
      ledger: fallbackLedger,
      summary: fallbackSummary,
    };
  }
}

export function savePersistedLiveGeolocationBundle(
  bundle: PersistedLiveGeolocationBundle
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(LIVE_GEOLOCATION_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function readPersistedLiveGeolocationExportSummary(): LiveGeolocationExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LIVE_GEOLOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedLiveGeolocationBundle>;
    return parsed.summary ?? null;
  } catch {
    return null;
  }
}

export function runAllLiveGeolocationSelfTests(): GeoSelfTestReport {
  const results: GeoSelfTestResult[] = [];

  // GEO_01: Coordinate validation & formatting
  const validFmt = formatCoordinates(13.7563, 100.5018, 4);
  const nullFmt = formatCoordinates(null, null);
  results.push({
    id: "GEO_01",
    name: "Coordinate formatting & honest empty state",
    passed:
      isValidLatLng(13.7563, 100.5018) &&
      !isValidLatLng(999, 0) &&
      validFmt.includes("13.7563") &&
      nullFmt === "ยังไม่มีพิกัดจริง",
    detail: `valid="${validFmt}" | empty="${nullFmt}"`,
  });

  // GEO_02: Haversine distance computation
  const dZero = computeHaversineMeters(13.7563, 100.5018, 13.7563, 100.5018);
  const dKm = computeHaversineMeters(13.7563, 100.5018, 13.7653, 100.5018);
  results.push({
    id: "GEO_02",
    name: "Haversine distance accuracy (~1 km per 0.009° lat)",
    passed: dZero === 0 && dKm > 980 && dKm < 1020,
    detail: `d0=${dZero}m | d0.009=${dKm}m`,
  });

  // GEO_03: Error code classification
  const e1 = classifyGeolocationErrorCode(1);
  const e2 = classifyGeolocationErrorCode(2);
  const e3 = classifyGeolocationErrorCode(3);
  results.push({
    id: "GEO_03",
    name: "Permission/unavailable/timeout classification",
    passed:
      e1.status === "PERMISSION_DENIED" &&
      e2.status === "POSITION_UNAVAILABLE" &&
      e3.status === "TIMEOUT",
    detail: `${e1.status} / ${e2.status} / ${e3.status}`,
  });

  // GEO_04: Fix record creation & SHA-256 integrity
  const f1 = createGeoFixRecord(
    { latitude: 13.7563, longitude: 100.5018, accuracy: 18.4 },
    "getCurrentPosition",
    1766361600000,
    null
  );
  const f2 = createGeoFixRecord(
    { latitude: 13.7573, longitude: 100.5018, accuracy: 12.1 },
    "watchPosition",
    1766361605000,
    f1
  );
  results.push({
    id: "GEO_04",
    name: "Fix SHA-256 digest & delta distance",
    passed:
      f1.sha256.length === 64 &&
      f1.distanceFromPrevMeters === 0 &&
      f2.distanceFromPrevMeters > 100 &&
      f2.distanceFromPrevMeters < 120,
    detail: `fix=${f1.fixId} | delta=${f2.distanceFromPrevMeters}m`,
  });

  // GEO_05: S.E.33 binary frame encoding/decoding
  const built = buildLiveLocationSe33Frame(f1, "GRANTED", 94001n);
  results.push({
    id: "GEO_05",
    name: "S.E.33 binary frame round-trip (magic=0x33)",
    passed:
      built.frame.isValid &&
      built.frame.header.magic === 0x33 &&
      built.payloadText.includes('"hasRealFix":true'),
    detail: `bytes=${built.rawBytes.length} | valid=${built.frame.isValid}`,
  });

  // GEO_06: Append-only SHA-256 ledger + duplicate block
  const l0 = createInitialLiveGeolocationLedger();
  const v0 = verifyLiveGeolocationLedger(l0);
  const dup = appendLiveGeolocationEntry(l0, {
    category: "GEO_INIT",
    targetRef: "LIVE_GEOLOCATION_ACCESS",
    dedupKey: "LIVE_GEO:GENESIS_V1",
    summary: "duplicate test",
  });
  const l1 = appendLiveGeolocationEntry(l0, {
    category: "GEO_FIX",
    targetRef: f1.fixId,
    dedupKey: `LIVE_GEO:FIX:${f1.sha256}`,
    summary: "unit test fix",
  });
  results.push({
    id: "GEO_06",
    name: "SHA-256 ledger chain verification & dedup block",
    passed:
      v0.valid &&
      dup.duplicateBlocked &&
      !dup.appended &&
      l1.appended &&
      verifyLiveGeolocationLedger(l1.ledger).valid,
    detail: `entries=${l1.ledger.length} | dupBlocked=${dup.duplicateBlocked}`,
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    allPassed: passedCount === results.length,
    passedCount,
    totalCount: results.length,
    results,
  };
}
