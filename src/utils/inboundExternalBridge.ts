import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import { scanForSecretDisclosure } from "./masterTimeCellPulsar";
import { SIGNAL_TX_BROADCAST_CHANNEL_NAME } from "./signalExportTransmitter";

// ============================================================================
// [NS-TC-000001 / MODULE 50 — LIVE INBOUND EXTERNAL BRIDGE (RX)]
// Connects every REAL inbound data source that can enter a browser today:
//   1. Public CORS-open HTTPS telemetry feeds (NOAA SWPC, Open-Meteo, USGS)
//   2. Gmail Read-Only OAuth metadata scan (reuses gmailOAuthService.ts)
//   3. Local file drop/upload (.json, .jsonl, .csv, .txt)
//   4. User-specified HTTPS URL fetch (strict HTTPS + SSRF/private-host guard)
// All payloads are Secret-Guard scanned, SHA-256 hashed, S.E.33 encoded, and
// broadcast over the local BroadcastChannel into the live circuit.
// NO_FAKE_DATA=TRUE | IN_MEMORY_TOKEN_ONLY=TRUE | AUTO_MERGE=FALSE
// ============================================================================

export const INBOUND_BRIDGE_STORAGE_KEY =
  "ekadonis_ns_tc_000001_inbound_bridge_v1";

export const INBOUND_BRIDGE_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  moduleId: "LIVE_INBOUND_EXTERNAL_BRIDGE",
  noFakeData: true,
  inMemoryOAuthOnly: true,
  secretLeakGuard: "ACTIVE",
  strictHttpsCustomUrl: true,
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export type InboundSourceId =
  | "NOAA_KP"
  | "OPEN_METEO_BKK"
  | "USGS_QUAKES"
  | "GMAIL_OAUTH"
  | "LOCAL_FILE"
  | "CUSTOM_HTTPS";

export type InboundStatus =
  | "IDLE"
  | "FETCHING"
  | "LIVE_OK"
  | "ERROR"
  | "BLOCKED_GUARD";

export interface InboundSourceDescriptor {
  id: InboundSourceId;
  label: string;
  category: "PUBLIC_HTTPS" | "OAUTH_READONLY" | "LOCAL_FILE" | "CUSTOM_URL";
  endpointUrl: string | null;
  requiresAuth: boolean;
  description: string;
}

export const INBOUND_PUBLIC_SOURCES: readonly InboundSourceDescriptor[] = [
  {
    id: "NOAA_KP",
    label: "NOAA SWPC Geomagnetic Kp-Index",
    category: "PUBLIC_HTTPS",
    endpointUrl:
      "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json",
    requiresAuth: false,
    description: "ดัชนีพายุแม่เหล็กโลกจริงแบบเรียลไทม์ (0–9 Kp) จาก NOAA SWPC",
  },
  {
    id: "OPEN_METEO_BKK",
    label: "Open-Meteo Bangkok Atmospheric",
    category: "PUBLIC_HTTPS",
    endpointUrl:
      "https://api.open-meteo.com/v1/forecast?latitude=13.7563&longitude=100.5018&current=temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m",
    requiresAuth: false,
    description: "อุณหภูมิ ความชื้น ความกดอากาศ และลมจริงที่กรุงเทพฯ จาก Open-Meteo",
  },
  {
    id: "USGS_QUAKES",
    label: "USGS Earthquakes (Past Hour)",
    category: "PUBLIC_HTTPS",
    endpointUrl:
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson",
    requiresAuth: false,
    description: "จำนวนเหตุการณ์แผ่นดินไหวและขนาดสูงสุดใน 1 ชม. ล่าสุดจาก USGS",
  },
] as const;

export interface InboundCircuitSample {
  sampleId: string;
  sourceId: InboundSourceId;
  sourceLabel: string;
  receivedAtIso: string;
  status: InboundStatus;
  httpStatus: number | null;
  latencyMs: number | null;
  primaryMetricName: string;
  primaryMetricValue: number | null;
  primaryMetricUnit: string;
  normalizedSignal: number; // -1..1 mapped cleanly for live oscilloscope/circuit
  summary: string;
  secretGuardClean: boolean;
  sha256: string;
  rawPreview: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function makeSampleBase(params: {
  sourceId: InboundSourceId;
  sourceLabel: string;
  receivedAtIso: string;
  status: InboundStatus;
  httpStatus: number | null;
  latencyMs: number | null;
  primaryMetricName: string;
  primaryMetricValue: number | null;
  primaryMetricUnit: string;
  normalizedSignal: number;
  summary: string;
  rawText: string;
}): InboundCircuitSample {
  const safeRaw = params.rawText.slice(0, 600);
  const findings = scanForSecretDisclosure(safeRaw);
  const clean = findings.length === 0;
  const preview = clean
    ? safeRaw.slice(0, 240)
    : "[REDACTED_BY_SECRET_GUARD]";
  const digest = sha256Hex(
    `${params.sourceId}|${params.receivedAtIso}|${params.primaryMetricName}|${params.primaryMetricValue ?? "null"}|${preview}`
  );
  return {
    sampleId: `${params.sourceId}-${digest.slice(0, 8)}`,
    sourceId: params.sourceId,
    sourceLabel: params.sourceLabel,
    receivedAtIso: params.receivedAtIso,
    status: clean ? params.status : "BLOCKED_GUARD",
    httpStatus: params.httpStatus,
    latencyMs: params.latencyMs,
    primaryMetricName: params.primaryMetricName,
    primaryMetricValue: params.primaryMetricValue,
    primaryMetricUnit: params.primaryMetricUnit,
    normalizedSignal: clamp(round3(params.normalizedSignal), -1, 1),
    summary: clean
      ? params.summary
      : "Secret Guard ตรวจพบรูปแบบข้อมูลลับและระงับการนำเข้าเนื้อหา",
    secretGuardClean: clean,
    sha256: digest,
    rawPreview: preview,
  };
}

/**
 * Pure parser for NOAA SWPC Kp-index JSON array response.
 */
export function parseNoaaKpPayload(
  json: unknown,
  receivedAtIso: string,
  httpStatus = 200,
  latencyMs: number | null = null
): InboundCircuitSample {
  if (!Array.isArray(json) || json.length < 2) {
    throw new Error("Unexpected NOAA Kp payload structure");
  }
  const latest = json[json.length - 1];
  const kpVal = Array.isArray(latest) ? Number(latest[1]) : NaN;
  const timeTag = Array.isArray(latest) ? String(latest[0] ?? "") : "";
  if (!Number.isFinite(kpVal)) {
    throw new Error("NOAA Kp numeric value missing");
  }
  const normalized = (kpVal / 9) * 2 - 1;
  return makeSampleBase({
    sourceId: "NOAA_KP",
    sourceLabel: "NOAA SWPC Kp-Index",
    receivedAtIso,
    status: "LIVE_OK",
    httpStatus,
    latencyMs,
    primaryMetricName: "kp_index",
    primaryMetricValue: round3(kpVal),
    primaryMetricUnit: "Kp",
    normalizedSignal: normalized,
    summary: `Kp=${kpVal.toFixed(2)} @ ${timeTag || receivedAtIso}`,
    rawText: JSON.stringify(latest),
  });
}

/**
 * Pure parser for Open-Meteo current weather JSON response.
 */
export function parseOpenMeteoPayload(
  json: unknown,
  receivedAtIso: string,
  httpStatus = 200,
  latencyMs: number | null = null
): InboundCircuitSample {
  const obj = json as {
    current?: {
      time?: string;
      temperature_2m?: number;
      relative_humidity_2m?: number;
      surface_pressure?: number;
      wind_speed_10m?: number;
    };
  };
  const c = obj?.current;
  if (!c || typeof c.surface_pressure !== "number") {
    throw new Error("Unexpected Open-Meteo payload structure");
  }
  const temp = typeof c.temperature_2m === "number" ? c.temperature_2m : NaN;
  const hum =
    typeof c.relative_humidity_2m === "number" ? c.relative_humidity_2m : NaN;
  const wind = typeof c.wind_speed_10m === "number" ? c.wind_speed_10m : NaN;
  const normalized = (c.surface_pressure - 1013.25) / 20;
  return makeSampleBase({
    sourceId: "OPEN_METEO_BKK",
    sourceLabel: "Open-Meteo Bangkok",
    receivedAtIso,
    status: "LIVE_OK",
    httpStatus,
    latencyMs,
    primaryMetricName: "surface_pressure",
    primaryMetricValue: round3(c.surface_pressure),
    primaryMetricUnit: "hPa",
    normalizedSignal: normalized,
    summary: `P=${c.surface_pressure.toFixed(1)} hPa | T=${Number.isFinite(temp) ? temp.toFixed(1) : "N/A"}°C | RH=${Number.isFinite(hum) ? hum.toFixed(0) : "N/A"}% | W=${Number.isFinite(wind) ? wind.toFixed(1) : "N/A"} km/h`,
    rawText: JSON.stringify(c),
  });
}

/**
 * Pure parser for USGS hourly earthquakes GeoJSON response.
 */
export function parseUsgsQuakesPayload(
  json: unknown,
  receivedAtIso: string,
  httpStatus = 200,
  latencyMs: number | null = null
): InboundCircuitSample {
  const obj = json as {
    features?: Array<{ properties?: { mag?: number | null } }>;
    metadata?: { count?: number; generated?: number };
  };
  if (!Array.isArray(obj?.features)) {
    throw new Error("Unexpected USGS GeoJSON payload structure");
  }
  const count = obj.features.length;
  let maxMag = 0;
  for (const f of obj.features) {
    const m = f?.properties?.mag;
    if (typeof m === "number" && Number.isFinite(m) && m > maxMag) {
      maxMag = m;
    }
  }
  const normalized = (maxMag / 6) * 2 - 1;
  return makeSampleBase({
    sourceId: "USGS_QUAKES",
    sourceLabel: "USGS Earthquakes (1h)",
    receivedAtIso,
    status: "LIVE_OK",
    httpStatus,
    latencyMs,
    primaryMetricName: "max_magnitude",
    primaryMetricValue: round3(maxMag),
    primaryMetricUnit: "M",
    normalizedSignal: count === 0 ? -1 : normalized,
    summary: `Events=${count} (last 1h) | MaxMag=M${maxMag.toFixed(2)}`,
    rawText: JSON.stringify({
      count,
      maxMag: round3(maxMag),
      generated: obj.metadata?.generated ?? null,
    }),
  });
}

/**
 * Validates user-supplied custom URLs before fetching from the browser.
 * Enforces HTTPS only and rejects localhost / private IPv4 literals.
 */
export function validateCustomInboundUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  reason?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, normalizedUrl: "", reason: "กรุณาระบุ URL" };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalizedUrl: "", reason: "รูปแบบ URL ไม่ถูกต้อง" };
  }
  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      normalizedUrl: "",
      reason: "อนุญาตเฉพาะโปรโตคอล https:// เท่านั้น",
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host)
  ) {
    return {
      valid: false,
      normalizedUrl: "",
      reason: "ไม่อนุญาตให้เรียก localhost หรือ private IP",
    };
  }
  return { valid: true, normalizedUrl: parsed.toString() };
}

/**
 * Extracts a clean summary + normalized signal from user-uploaded text/JSON/JSONL/CSV.
 */
export function parseLocalFileInboundContent(params: {
  filename: string;
  content: string;
  receivedAtIso?: string;
}): InboundCircuitSample {
  const receivedAtIso = params.receivedAtIso ?? new Date().toISOString();
  const findings = scanForSecretDisclosure(params.content);
  if (findings.length > 0) {
    return makeSampleBase({
      sourceId: "LOCAL_FILE",
      sourceLabel: `File: ${params.filename}`,
      receivedAtIso,
      status: "BLOCKED_GUARD",
      httpStatus: null,
      latencyMs: null,
      primaryMetricName: "secret_findings",
      primaryMetricValue: findings.length,
      primaryMetricUnit: "findings",
      normalizedSignal: 0,
      summary: "Blocked by Secret Guard",
      rawText: params.content,
    });
  }

  const lines = params.content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const numbers: number[] = [];
  const matches = params.content.match(/-?\d+(?:\.\d+)?/g) ?? [];
  for (const m of matches.slice(0, 200)) {
    const n = Number(m);
    if (Number.isFinite(n)) numbers.push(n);
  }
  const avg =
    numbers.length > 0
      ? numbers.reduce((acc, v) => acc + v, 0) / numbers.length
      : null;
  const maxAbs =
    numbers.length > 0 ? Math.max(...numbers.map((v) => Math.abs(v)), 1) : 1;
  const normalized = avg !== null ? avg / maxAbs : 0;

  return makeSampleBase({
    sourceId: "LOCAL_FILE",
    sourceLabel: `File: ${params.filename}`,
    receivedAtIso,
    status: "LIVE_OK",
    httpStatus: null,
    latencyMs: null,
    primaryMetricName: avg !== null ? "numeric_mean" : "line_count",
    primaryMetricValue: avg !== null ? round3(avg) : lines.length,
    primaryMetricUnit: avg !== null ? "avg" : "lines",
    normalizedSignal: normalized,
    summary: `${params.filename} | ${lines.length} lines | ${params.content.length} chars | numericMean=${avg !== null ? round3(avg) : "N/A"}`,
    rawText: params.content,
  });
}

/**
 * Fetches one of the 3 real public CORS-open HTTPS feeds directly from the browser.
 * Returns an honest ERROR sample if the network/CORS/HTTP request fails.
 */
export async function fetchPublicInboundFeed(
  sourceId: "NOAA_KP" | "OPEN_METEO_BKK" | "USGS_QUAKES",
  timeoutMs = 9000
): Promise<InboundCircuitSample> {
  const desc = INBOUND_PUBLIC_SOURCES.find((s) => s.id === sourceId)!;
  const started = Date.now();
  const receivedAtIso = new Date(started).toISOString();
  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const res = await fetch(desc.endpointUrl!, {
      method: "GET",
      mode: "cors",
      cache: "no-store",
      signal: controller?.signal,
    });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      return makeSampleBase({
        sourceId,
        sourceLabel: desc.label,
        receivedAtIso,
        status: "ERROR",
        httpStatus: res.status,
        latencyMs,
        primaryMetricName: "http_status",
        primaryMetricValue: res.status,
        primaryMetricUnit: "code",
        normalizedSignal: 0,
        summary: `HTTP ${res.status} จาก ${desc.label}`,
        rawText: `HTTP ${res.status} ${res.statusText}`,
      });
    }
    const json = (await res.json()) as unknown;
    if (sourceId === "NOAA_KP") {
      return parseNoaaKpPayload(json, receivedAtIso, res.status, latencyMs);
    }
    if (sourceId === "OPEN_METEO_BKK") {
      return parseOpenMeteoPayload(json, receivedAtIso, res.status, latencyMs);
    }
    return parseUsgsQuakesPayload(json, receivedAtIso, res.status, latencyMs);
  } catch (err) {
    const latencyMs = Date.now() - started;
    const msg =
      err instanceof Error ? err.message : "Network or CORS fetch error";
    return makeSampleBase({
      sourceId,
      sourceLabel: desc.label,
      receivedAtIso,
      status: "ERROR",
      httpStatus: null,
      latencyMs,
      primaryMetricName: "error",
      primaryMetricValue: null,
      primaryMetricUnit: "",
      normalizedSignal: 0,
      summary: `ไม่สามารถดึงข้อมูลจริงได้: ${msg.slice(0, 120)}`,
      rawText: msg,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Fetches a user-entered HTTPS URL with strict validation and Secret Guard check.
 */
export async function fetchCustomHttpsInbound(
  rawUrl: string,
  timeoutMs = 9000
): Promise<InboundCircuitSample> {
  const receivedAtIso = new Date().toISOString();
  const check = validateCustomInboundUrl(rawUrl);
  if (!check.valid) {
    return makeSampleBase({
      sourceId: "CUSTOM_HTTPS",
      sourceLabel: "Custom HTTPS URL",
      receivedAtIso,
      status: "BLOCKED_GUARD",
      httpStatus: null,
      latencyMs: null,
      primaryMetricName: "validation",
      primaryMetricValue: 0,
      primaryMetricUnit: "",
      normalizedSignal: 0,
      summary: check.reason ?? "URL ไม่ผ่านการตรวจสอบความปลอดภัย",
      rawText: check.reason ?? "invalid_url",
    });
  }

  const started = Date.now();
  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const res = await fetch(check.normalizedUrl, {
      method: "GET",
      mode: "cors",
      cache: "no-store",
      signal: controller?.signal,
    });
    const latencyMs = Date.now() - started;
    const bodyText = (await res.text()).slice(0, 4000);
    if (!res.ok) {
      return makeSampleBase({
        sourceId: "CUSTOM_HTTPS",
        sourceLabel: new URL(check.normalizedUrl).hostname,
        receivedAtIso,
        status: "ERROR",
        httpStatus: res.status,
        latencyMs,
        primaryMetricName: "http_status",
        primaryMetricValue: res.status,
        primaryMetricUnit: "code",
        normalizedSignal: 0,
        summary: `HTTP ${res.status} จาก ${new URL(check.normalizedUrl).hostname}`,
        rawText: bodyText.slice(0, 200),
      });
    }
    const nums = (bodyText.match(/-?\d+(?:\.\d+)?/g) ?? [])
      .slice(0, 50)
      .map(Number)
      .filter(Number.isFinite);
    const mean =
      nums.length > 0
        ? nums.reduce((a, b) => a + b, 0) / nums.length
        : null;
    const maxAbs =
      nums.length > 0 ? Math.max(...nums.map((v) => Math.abs(v)), 1) : 1;

    return makeSampleBase({
      sourceId: "CUSTOM_HTTPS",
      sourceLabel: new URL(check.normalizedUrl).hostname,
      receivedAtIso,
      status: "LIVE_OK",
      httpStatus: res.status,
      latencyMs,
      primaryMetricName: mean !== null ? "numeric_mean" : "byte_length",
      primaryMetricValue: mean !== null ? round3(mean) : bodyText.length,
      primaryMetricUnit: mean !== null ? "avg" : "B",
      normalizedSignal: mean !== null ? mean / maxAbs : 0,
      summary: `${new URL(check.normalizedUrl).hostname} | HTTP ${res.status} | ${bodyText.length} B | ${latencyMs} ms`,
      rawText: bodyText,
    });
  } catch (err) {
    const latencyMs = Date.now() - started;
    const msg =
      err instanceof Error ? err.message : "CORS หรือเครือข่ายไม่อนุญาต";
    return makeSampleBase({
      sourceId: "CUSTOM_HTTPS",
      sourceLabel: new URL(check.normalizedUrl).hostname,
      receivedAtIso,
      status: "ERROR",
      httpStatus: null,
      latencyMs,
      primaryMetricName: "error",
      primaryMetricValue: null,
      primaryMetricUnit: "",
      normalizedSignal: 0,
      summary: `Fetch ล้มเหลว/ติด CORS: ${msg.slice(0, 120)}`,
      rawText: msg,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Builds a real S.E.33 binary frame wrapping any inbound sample.
 */
export function buildInboundSe33Frame(
  sample: InboundCircuitSample,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array } {
  const payloadObj = {
    rx: sample.sourceId,
    st: sample.status,
    m: sample.primaryMetricName,
    v: sample.primaryMetricValue,
    u: sample.primaryMetricUnit,
    sig: sample.normalizedSignal,
    h: sample.sha256.slice(0, 16),
    ts: sample.receivedAtIso,
  };
  const payload = new TextEncoder().encode(JSON.stringify(payloadObj));
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x09,
    payload,
  });
  const frame = decodeSE33Frame(rawBytes, `INBOUND_${sample.sourceId}`);
  return { frame, rawBytes };
}

/**
 * Broadcasts an inbound sample across browser tabs on the existing live signal bus.
 */
export function broadcastInboundSampleToCircuit(
  sample: InboundCircuitSample
): boolean {
  if (typeof BroadcastChannel === "undefined") return false;
  try {
    const ch = new BroadcastChannel(SIGNAL_TX_BROADCAST_CHANNEL_NAME);
    ch.postMessage({
      type: "NS_TC_INBOUND_RX",
      channel: SIGNAL_TX_BROADCAST_CHANNEL_NAME,
      sample,
    });
    ch.close();
    return true;
  } catch {
    return false;
  }
}

// ---------- Append-Only SHA-256 Inbound Audit Ledger ----------
export interface InboundBridgeLedgerEntry {
  index: number;
  timestampIso: string;
  category: "RX_INIT" | "RX_PUBLIC" | "RX_GMAIL" | "RX_FILE" | "RX_CUSTOM" | "NOTE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface InboundBridgeExportSummary {
  moduleId: string;
  masterBoard: string;
  liveSourcesOk: number;
  totalSamples: number;
  lastSourceId: string;
  lastSampleHash: string;
  gmailConnected: boolean;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

function computeEntryHash(entry: Omit<InboundBridgeLedgerEntry, "hash">): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialInboundBridgeLedger(): InboundBridgeLedgerEntry[] {
  const base: Omit<InboundBridgeLedgerEntry, "hash"> = {
    index: 0,
    timestampIso: "2026-12-20T08:36:00.000Z",
    category: "RX_INIT",
    targetRef: "INBOUND_BRIDGE_RX",
    dedupKey: "INBOUND_BRIDGE:INIT_REAL_RX_V1",
    summary:
      "Initialized Live Inbound External Bridge (NOAA SWPC + Open-Meteo + USGS + Gmail OAuth + Local File + Custom HTTPS) | NO_FAKE_DATA=TRUE",
    prevHash: "0".repeat(64),
  };
  return [{ ...base, hash: computeEntryHash(base) }];
}

export function appendInboundBridgeEntry(
  ledger: InboundBridgeLedgerEntry[],
  input: {
    category: InboundBridgeLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
  }
): {
  ledger: InboundBridgeLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry?: InboundBridgeLedgerEntry;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<InboundBridgeLedgerEntry, "hash"> = {
    index: ledger.length,
    timestampIso: new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.hash : "0".repeat(64),
  };
  const entry: InboundBridgeLedgerEntry = {
    ...base,
    hash: computeEntryHash(base),
  };
  return {
    ledger: [...ledger, entry],
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyInboundBridgeLedger(
  ledger: readonly InboundBridgeLedgerEntry[]
): { valid: boolean; headHash: string; totalEntries: number; brokenAt: number | null } {
  let prevHash = "0".repeat(64);
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (e.index !== i || e.prevHash !== prevHash) {
      return { valid: false, headHash: prevHash, totalEntries: ledger.length, brokenAt: i };
    }
    const { hash, ...rest } = e;
    if (computeEntryHash(rest) !== hash) {
      return { valid: false, headHash: prevHash, totalEntries: ledger.length, brokenAt: i };
    }
    prevHash = hash;
  }
  return { valid: true, headHash: prevHash, totalEntries: ledger.length, brokenAt: null };
}

export function summarizeInboundBridgeForExport(params: {
  ledger: readonly InboundBridgeLedgerEntry[];
  samples: readonly InboundCircuitSample[];
  gmailConnected: boolean;
}): InboundBridgeExportSummary {
  const v = verifyInboundBridgeLedger(params.ledger);
  const okSources = new Set(
    params.samples.filter((s) => s.status === "LIVE_OK").map((s) => s.sourceId)
  );
  const last = params.samples[0];
  return {
    moduleId: INBOUND_BRIDGE_GOVERNANCE.moduleId,
    masterBoard: INBOUND_BRIDGE_GOVERNANCE.masterBoard,
    liveSourcesOk: okSources.size,
    totalSamples: params.samples.length,
    lastSourceId: last?.sourceId ?? "NONE",
    lastSampleHash: last?.sha256 ?? "",
    gmailConnected: params.gmailConnected,
    totalEntries: v.totalEntries,
    valid: v.valid,
    headHash: v.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedInboundBridgeBundle(): {
  ledger: InboundBridgeLedgerEntry[];
  samples: InboundCircuitSample[];
} {
  if (typeof window === "undefined" || !window.localStorage) {
    return { ledger: createInitialInboundBridgeLedger(), samples: [] };
  }
  try {
    const raw = window.localStorage.getItem(INBOUND_BRIDGE_STORAGE_KEY);
    if (!raw) {
      return { ledger: createInitialInboundBridgeLedger(), samples: [] };
    }
    const parsed = JSON.parse(raw) as {
      ledger?: InboundBridgeLedgerEntry[];
      samples?: InboundCircuitSample[];
    };
    if (
      Array.isArray(parsed?.ledger) &&
      parsed.ledger.length > 0 &&
      verifyInboundBridgeLedger(parsed.ledger).valid
    ) {
      return {
        ledger: parsed.ledger,
        samples: Array.isArray(parsed.samples) ? parsed.samples.slice(0, 40) : [],
      };
    }
  } catch {
    // Fallback cleanly
  }
  return { ledger: createInitialInboundBridgeLedger(), samples: [] };
}

export function savePersistedInboundBridgeBundle(
  ledger: InboundBridgeLedgerEntry[],
  samples: InboundCircuitSample[],
  summary: InboundBridgeExportSummary
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      INBOUND_BRIDGE_STORAGE_KEY,
      JSON.stringify({ ledger, samples: samples.slice(0, 40), summary })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function readPersistedInboundBridgeExportSummary(): InboundBridgeExportSummary | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(INBOUND_BRIDGE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { summary?: InboundBridgeExportSummary };
    return parsed?.summary ?? null;
  } catch {
    return null;
  }
}

export interface InboundSelfTestCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export function runAllInboundBridgeSelfTests(): {
  allPassed: boolean;
  passedCount: number;
  totalChecks: number;
  checks: InboundSelfTestCheck[];
} {
  const noaa = parseNoaaKpPayload(
    [
      ["time_tag", "Kp", "a_running", "station_count"],
      ["2026-12-20 08:00:00.000", "3.67", "22", "8"],
    ],
    "2026-12-20T08:36:00.000Z"
  );
  const meteo = parseOpenMeteoPayload(
    {
      current: {
        time: "2026-12-20T08:30",
        temperature_2m: 31.4,
        relative_humidity_2m: 62,
        surface_pressure: 1011.2,
        wind_speed_10m: 9.5,
      },
    },
    "2026-12-20T08:36:00.000Z"
  );
  const usgs = parseUsgsQuakesPayload(
    {
      metadata: { count: 2, generated: 1766248560000 },
      features: [
        { properties: { mag: 1.4 } },
        { properties: { mag: 4.2 } },
      ],
    },
    "2026-12-20T08:36:00.000Z"
  );
  const blockedUrl = validateCustomInboundUrl("http://127.0.0.1:8080/secret");
  const validUrl = validateCustomInboundUrl(
    "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json"
  );
  const fileBlocked = parseLocalFileInboundContent({
    filename: "leak.txt",
    content: "API_KEY=demo_secret_token_value_12345",
  });
  const frameRes = buildInboundSe33Frame(noaa, 60001n);
  const l0 = createInitialInboundBridgeLedger();
  const dup = appendInboundBridgeEntry(l0, {
    category: "RX_INIT",
    targetRef: "INBOUND_BRIDGE_RX",
    dedupKey: "INBOUND_BRIDGE:INIT_REAL_RX_V1",
    summary: "Duplicate test",
  });

  const checks: InboundSelfTestCheck[] = [
    {
      id: "RX_01",
      label: "NOAA Kp parser produces normalized signal",
      passed:
        noaa.status === "LIVE_OK" &&
        noaa.primaryMetricValue === 3.67 &&
        Math.abs(noaa.normalizedSignal) <= 1,
      detail: `kp=${noaa.primaryMetricValue}, sig=${noaa.normalizedSignal}`,
    },
    {
      id: "RX_02",
      label: "Open-Meteo parser extracts surface pressure",
      passed:
        meteo.status === "LIVE_OK" && meteo.primaryMetricValue === 1011.2,
      detail: meteo.summary,
    },
    {
      id: "RX_03",
      label: "USGS GeoJSON parser finds max magnitude",
      passed: usgs.status === "LIVE_OK" && usgs.primaryMetricValue === 4.2,
      detail: usgs.summary,
    },
    {
      id: "RX_04",
      label: "Custom URL guard enforces HTTPS & blocks localhost",
      passed: !blockedUrl.valid && validUrl.valid,
      detail: `blocked=${!blockedUrl.valid}, allowedHttps=${validUrl.valid}`,
    },
    {
      id: "RX_05",
      label: "File Secret Guard blocks secret tokens",
      passed:
        fileBlocked.status === "BLOCKED_GUARD" && !fileBlocked.secretGuardClean,
      detail: fileBlocked.status,
    },
    {
      id: "RX_06",
      label: "S.E.33 frame valid (0x33) & SHA-256 ledger dup guard works",
      passed:
        frameRes.frame.isValid &&
        frameRes.frame.header.magic === 0x33 &&
        !dup.appended &&
        dup.duplicateBlocked,
      detail: `magic=0x${frameRes.frame.header.magic.toString(16)}, dupBlocked=${dup.duplicateBlocked}`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    allPassed: passedCount === checks.length,
    passedCount,
    totalChecks: checks.length,
    checks,
  };
}
