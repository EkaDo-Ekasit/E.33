import { PayloadType, SE33FrameData } from "../types/se33";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

export const ARAYA_STORAGE_KEY = "araya_global_time_cell_ledger";
export const ARAYA_SNAPSHOT_KEY = "araya_global_time_cell_browser_snapshot";
export const ARAYA_OUTBOX_KEY = "araya_global_time_cell_offline_outbox";
export const ARAYA_CHANNEL_NAME = "araya_global_time_cell_mesh";
export const ARAYA_DB_NAME = "araya_global_time_cell_db";
export const ARAYA_DB_STORE = "ledger_store";
export const ARAYA_DB_KEY = "primary_ledger";

export const ARAYA_GRANTED_SIGNALS = [
  "RIPPLE",
  "RESONANCE",
  "ECHO",
  "HANDSHAKE",
  "VERIFY",
] as const;

export type ArayaSignalType = (typeof ARAYA_GRANTED_SIGNALS)[number];

export const ARAYA_PERMISSION_LEVELS = [
  "AUTHORIZED",
  "PENDING",
  "REVOKED",
] as const;

export type ArayaPermissionLevel = (typeof ARAYA_PERMISSION_LEVELS)[number];

export const ARAYA_SPECTRUMS = [
  "RADIO",
  "ELECTRICITY",
  "DATA",
  "IMAGE",
  "LIGHT",
  "COLOR",
  "SOUND",
  "TEMPERATURE",
] as const;

export type ArayaSpectrum = (typeof ARAYA_SPECTRUMS)[number];

export const ARAYA_GLOBAL_RULES = [
  "USER_PROVIDED != VERIFIED",
  "SENT != RECEIVED",
  "RECEIVED != UNDERSTOOD",
  "ECHO != ACK",
  "ACK != APPROVAL",
  "APPROVAL != EXECUTION",
  "SIMULATION != PHYSICAL_OPERATION",
  "ADD_MORE_NEVER_ERASE",
  "NO_VERSION",
  "NO_ID_OVERWRITE",
  "NO_FALSE_EXECUTION",
  "NO_FALSE_VERIFICATION",
] as const;

export const SECP_P =
  0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
export const SECP_SQRT_EXP = (SECP_P + 1n) >> 2n;

export interface ArayaCurvePoint {
  curve: "secp256k1";
  equation: "y^2 = x^3 + 7 (mod p)";
  x?: string;
  y?: string;
  nonce?: number;
  on_curve: boolean;
}

export interface ArayaPolicy {
  MODE: "LOCAL_BROWSER" | "LOCAL_BROWSER + API_ECHO";
  VERSION: "NO_VERSION";
  AUTO_SAVE: true;
  AUTO_APPROVAL: "ON_WITHIN_GRANTED_SCOPE";
  AUTO_ECHO: true;
  AUTO_ECHO_CURVE: "y^2 = x^3 + 7";
  AUTO_VERIFY: true;
  AUTO_BROWSER_SAVE: true;
  AUTO_RECOVERY: true;
  PRE_APPROVED_ECHO: "ANALYSIS_TO_ECHO_RIPPLE";
  UNKNOWN_SOURCE: "HOLD";
  UNAUTHORIZED: "PENDING";
  APPEND_ONLY: true;
  OVERWRITE: false;
  EXTERNAL_WRITE: boolean;
}

export interface ArayaLedgerData {
  note?: string;
  mode?: string;
  version?: string;
  curve_equation?: string;
  policy_hash?: string;
  external_write?: boolean;
  rule?: string;
  source?: string;
  knowledge_preview?: string;
  knowledge_hash?: string;
  signal?: string;
  permission?: string;
  approval?: string;
  storage_mode?: string;
  target_index?: number;
  target_hash?: string;
  curve_point?: ArayaCurvePoint | null;
  label?: string;
  spectrum?: string;
  value?: string;
  origin?: string;
  host_online?: boolean;
  reflection_scope?: string;
  reason?: string;
  runtime?: string;
  origin_hash?: string;
  origin_index?: number;
  origin_timestamp?: number;
  scope?: string;
  recommended_action?: string;
  cells_count?: number;
  target_api?: string;
  packet_hash?: string;
  status_code?: number;
  error?: string;
  response_preview?: string;
  response_hash?: string;
  verified?: boolean;
  [key: string]: unknown;
}

export interface ArayaLedgerEntry {
  index: number;
  event: string;
  data: ArayaLedgerData;
  timestamp: number;
  previous_hash: string;
  hash: string;
}

export interface ArayaVerifyResult {
  valid: boolean;
  entries?: number;
  fail?: number;
  reason?: string;
}

export interface ArayaAnalysisResult {
  valid: boolean;
  total_entries: number;
  knowledge_cells: number;
  imported_cells: number;
  auto_echo_events: number;
  curve_echo_events: number;
  api_dispatches: number;
  reflection_events: number;
  reboot_events: number;
  unique_sources: string[];
  signal_counts: Record<ArayaSignalType, number>;
  dominant_signal: string;
  recommended_action: string;
  head_hash: string;
  curve_point: ArayaCurvePoint;
  external_write: boolean;
  pre_approved_scope: string;
  version: string;
}

export interface ArayaEchoRipplePacket {
  protocol: "ARAYA_ECHO_RIPPLE";
  version: string;
  pre_approved_scope: string;
  generated_at: number;
  curve_projection: ArayaCurvePoint;
  analysis: ArayaAnalysisResult;
  ripple_cells: ArayaLedgerEntry[];
  ledger_export: ArayaLedgerEntry[];
  rules: {
    SENT_NE_RECEIVED: true;
    ECHO_NE_ACK: true;
    APPROVAL_NE_EXECUTION: true;
    USER_PROVIDED_NE_VERIFIED: true;
  };
}

export interface ArayaOutboxItem {
  targetApi: string;
  packet: ArayaEchoRipplePacket;
  queuedAt: number;
}

export interface ArayaFunctionRunResult {
  id: number;
  functionName: string;
  category:
    | "CRYPTO_CURVE"
    | "POLICY"
    | "RECORD"
    | "SIGNAL_REBOOT"
    | "VERIFY_RESTORE"
    | "IMPORT_MERGE"
    | "ECHO_RIPPLE"
    | "SE33_FRAME";
  status: "PASS" | "FAIL";
  summary: string;
  detail: string;
  durationMs: number;
}

export interface ArayaFullRunReport {
  executedAt: string;
  totalFunctions: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  durationMs: number;
  headHash: string;
  totalEntriesInRunner: number;
  headCurvePoint: ArayaCurvePoint;
  results: ArayaFunctionRunResult[];
}

export interface CurvePlotPoint {
  x: number;
  y: number;
  idx: number;
  event: string;
  cp: ArayaCurvePoint;
}

export type ArayaReconnectEventReason =
  | "INITIAL_CONNECT"
  | "HOST_ONLINE_RECOVERED"
  | "MESH_CHANNEL_REBIND"
  | "TAB_VISIBILITY_RESUME"
  | "HEARTBEAT_WATCHDOG"
  | "MANUAL_RECONNECT"
  | "IDLE_STANDBY";

export interface ArayaReconnectTelemetry {
  status: "CONNECTED_REALTIME" | "OFFLINE_LOCAL_ACTIVE" | "RECONNECTING";
  reconnectAttempts: number;
  successfulReconnects: number;
  lastTransition: ArayaReconnectEventReason;
  lastHeartbeatAt: string;
  nextHeartbeatInSec: number;
  meshBound: boolean;
  runnerCycles: number;
}

export interface ArayaReconnectDecision {
  shouldReconnect: boolean;
  reason: ArayaReconnectEventReason;
  shouldFlushOutbox: boolean;
  shouldLogSignal: boolean;
  shouldRebindMesh: boolean;
}

// ---------- Pure-JS SHA-256 & Canonical JSON ----------
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Hex(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(padLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 =
        rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 =
        rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let a = H[0],
      b = H[1],
      c = H[2],
      d = H[3],
      e = H[4],
      f = H[5],
      g = H[6],
      h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((x) => x.toString(16).padStart(8, "0"))
    .join("");
}

export function canonicalJson(val: unknown): string {
  if (Array.isArray(val)) {
    return "[" + val.map(canonicalJson).join(",") + "]";
  }
  if (val !== null && typeof val === "object") {
    const obj = val as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort();
    return (
      "{" +
      keys.map((k) => JSON.stringify(k) + ":" + canonicalJson(obj[k])).join(",") +
      "}"
    );
  }
  return JSON.stringify(val);
}

// ---------- secp256k1 Elliptic Curve: y^2 = x^3 + 7 (mod p) ----------
export function modPowBig(base: bigint, exp: bigint, mod: bigint): bigint {
  let res = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return res;
}

export function hashToCurveY2X3_7(hexHash: string): ArayaCurvePoint {
  const cleanHex = /^[0-9a-fA-F]+$/.test(hexHash)
    ? hexHash
    : sha256Hex(String(hexHash));
  const x0 = BigInt("0x" + cleanHex) % SECP_P;
  for (let nonce = 0n; nonce < 512n; nonce++) {
    const x = (x0 + nonce) % SECP_P;
    const rhs = ((((x * x) % SECP_P) * x) % SECP_P + 7n) % SECP_P;
    let y = modPowBig(rhs, SECP_SQRT_EXP, SECP_P);
    if ((y * y) % SECP_P === rhs) {
      if (y & 1n) y = SECP_P - y;
      return {
        curve: "secp256k1",
        equation: "y^2 = x^3 + 7 (mod p)",
        x: "0x" + x.toString(16).padStart(64, "0"),
        y: "0x" + y.toString(16).padStart(64, "0"),
        nonce: Number(nonce),
        on_curve: true,
      };
    }
  }
  return {
    curve: "secp256k1",
    equation: "y^2 = x^3 + 7 (mod p)",
    on_curve: false,
  };
}

export function verifyCurvePoint(
  cp: Partial<ArayaCurvePoint> | null | undefined
): boolean {
  try {
    if (!cp || !cp.x || !cp.y) return false;
    const x = BigInt(cp.x) % SECP_P;
    const y = BigInt(cp.y) % SECP_P;
    const lhs = (y * y) % SECP_P;
    const rhs = ((((x * x) % SECP_P) * x) % SECP_P + 7n) % SECP_P;
    return lhs === rhs;
  } catch {
    return false;
  }
}

// ---------- Core Engine: ARAYA Global Account Time Cell ----------
export class ArayaTimeCellEngine {
  ledger: ArayaLedgerEntry[] = [];
  sources: string[] = [];
  policy: ArayaPolicy;

  constructor() {
    this.policy = {
      MODE: "LOCAL_BROWSER",
      VERSION: "NO_VERSION",
      AUTO_SAVE: true,
      AUTO_APPROVAL: "ON_WITHIN_GRANTED_SCOPE",
      AUTO_ECHO: true,
      AUTO_ECHO_CURVE: "y^2 = x^3 + 7",
      AUTO_VERIFY: true,
      AUTO_BROWSER_SAVE: true,
      AUTO_RECOVERY: true,
      PRE_APPROVED_ECHO: "ANALYSIS_TO_ECHO_RIPPLE",
      UNKNOWN_SOURCE: "HOLD",
      UNAUTHORIZED: "PENDING",
      APPEND_ONLY: true,
      OVERWRITE: false,
      EXTERNAL_WRITE: false,
    };

    this._log("GENESIS", {
      note: "ONE_ACCOUNT_ONE_TEMPORAL_NETWORK",
      mode: this.policy.MODE,
      version: this.policy.VERSION,
      curve_equation: "y^2 = x^3 + 7",
      policy_hash: this._hash(this.policy),
    });
  }

  _hash(d: unknown): string {
    return sha256Hex(canonicalJson(d));
  }

  _log(event: string, data: ArayaLedgerData): ArayaLedgerEntry {
    const prev = this.ledger.length
      ? this.ledger[this.ledger.length - 1].hash
      : "GENESIS";
    const unsigned = {
      index: this.ledger.length,
      event,
      data,
      timestamp: Date.now() / 1000,
      previous_hash: prev,
    };
    const entry: ArayaLedgerEntry = {
      ...unsigned,
      hash: this._hash(unsigned),
    };
    this.ledger.push(entry);
    return entry;
  }

  setExternalWrite(enabled: boolean): {
    changed: boolean;
    external_write: boolean;
    entry?: ArayaLedgerEntry;
  } {
    const flag = !!enabled;
    if (this.policy.EXTERNAL_WRITE === flag) {
      return { changed: false, external_write: flag };
    }
    this.policy.EXTERNAL_WRITE = flag;
    this.policy.MODE = flag ? "LOCAL_BROWSER + API_ECHO" : "LOCAL_BROWSER";
    const entry = this._log("POLICY_UPDATED", {
      external_write: flag,
      mode: this.policy.MODE,
      rule: "APPROVAL != EXECUTION",
      version: this.policy.VERSION,
    });
    return { changed: true, external_write: flag, entry };
  }

  record(
    source: string,
    text: string,
    signal: string,
    permission: string,
    auto: boolean = false,
    echoCurve: boolean = true
  ): {
    status: "OK" | "HOLD" | "PENDING";
    reason?: string;
    permission?: string;
    entry?: ArayaLedgerEntry;
    echo?: ArayaLedgerEntry | null;
    hash?: string;
  } {
    if (!source || !source.trim()) {
      return { status: this.policy.UNKNOWN_SOURCE, reason: "UNKNOWN_SOURCE" };
    }
    if (permission !== "AUTHORIZED") {
      return {
        status: this.policy.UNAUTHORIZED,
        reason: "UNAUTHORIZED",
        permission,
      };
    }
    if (!(ARAYA_GRANTED_SIGNALS as readonly string[]).includes(signal)) {
      return {
        status: this.policy.UNKNOWN_SOURCE,
        reason: "OUTSIDE_GRANTED_SCOPE",
      };
    }
    if (!text || !text.trim()) {
      return {
        status: this.policy.UNKNOWN_SOURCE,
        reason: "EMPTY_KNOWLEDGE",
      };
    }

    const cleanSource = source.trim();
    if (!this.sources.includes(cleanSource)) this.sources.push(cleanSource);

    const data: ArayaLedgerData = {
      source: cleanSource,
      knowledge_preview: text.trim().slice(0, 60),
      knowledge_hash: this._hash({ text }),
      signal,
      permission,
      approval: "AUTO_APPROVED_WITHIN_SCOPE",
      mode: auto ? "AUTO" : "MANUAL",
      storage_mode: this.policy.MODE,
      version: this.policy.VERSION,
    };

    const entry = this._log("KNOWLEDGE_RECORDED", data);
    let echoEntry: ArayaLedgerEntry | null = null;
    if (this.policy.AUTO_ECHO) {
      const cp = echoCurve ? hashToCurveY2X3_7(entry.hash) : null;
      echoEntry = this._log("AUTO_ECHO", {
        source: cleanSource,
        target_index: entry.index,
        target_hash: entry.hash,
        signal: "ECHO",
        curve_point: cp,
        rule: "ECHO != ACK",
        mode: "AUTO",
      });
    }

    return {
      status: "OK",
      entry,
      echo: echoEntry,
      hash: entry.hash.slice(0, 16),
    };
  }

  echoToCurve(label: string = "MANUAL_CURVE_ECHO"): {
    status: "OK";
    entry: ArayaLedgerEntry;
    curve_point: ArayaCurvePoint;
  } {
    const head = this.ledger[this.ledger.length - 1];
    const cp = hashToCurveY2X3_7(head.hash);
    const entry = this._log("CURVE_ECHO", {
      label,
      target_index: head.index,
      target_hash: head.hash,
      curve_point: cp,
      rule: "ECHO != ACK; SIMULATION != PHYSICAL_OPERATION",
      mode: "AUTO",
    });
    return { status: "OK", entry, curve_point: cp };
  }

  logSignalReflection(
    spectrum: ArayaSpectrum | string,
    value: string,
    origin: string,
    hostOnline: boolean
  ): { status: "OK"; entry: ArayaLedgerEntry } {
    const tmpHash = this._hash({ spectrum, value, t: Date.now() });
    const cp = hashToCurveY2X3_7(tmpHash);
    const entry = this._log("SIGNAL_REFLECTION_DETECTED", {
      spectrum,
      value: String(value).slice(0, 80),
      origin,
      host_online: !!hostOnline,
      curve_point: cp,
      reflection_scope:
        "DATA|ELECTRICITY|RADIO|IMAGE|LIGHT|COLOR|SOUND|TEMPERATURE",
      rule:
        origin === "SIMULATION"
          ? "SIMULATION != PHYSICAL_OPERATION"
          : "USER_PROVIDED != VERIFIED",
      mode: "AUTO",
    });
    return { status: "OK", entry };
  }

  logAutoReboot(
    reason: string,
    hostOnline: boolean,
    runtimeName: string
  ): { status: "OK"; entry: ArayaLedgerEntry } {
    const entry = this._log("AUTO_REBOOT_COMPLETED", {
      reason,
      host_online: !!hostOnline,
      runtime: runtimeName,
      rule: "ADD_MORE_NEVER_ERASE",
      mode: "AUTO",
    });
    return { status: "OK", entry };
  }

  verifyList(list: unknown): ArayaVerifyResult {
    if (!Array.isArray(list) || !list.length) {
      return { valid: false, fail: 0, reason: "EMPTY" };
    }
    let prev = "GENESIS";
    for (let i = 0; i < list.length; i++) {
      const rawEntry = list[i];
      if (!rawEntry || typeof rawEntry !== "object") {
        return { valid: false, fail: i, reason: "INVALID_ENTRY" };
      }
      const e = rawEntry as Record<string, unknown>;
      if (e.index !== i || e.previous_hash !== prev) {
        return { valid: false, fail: i, reason: "CHAIN_MISMATCH" };
      }
      const unsigned: Record<string, unknown> = {};
      for (const k of Object.keys(e)) {
        if (k !== "hash") unsigned[k] = e[k];
      }
      if (e.hash !== this._hash(unsigned)) {
        return { valid: false, fail: i, reason: "HASH_MISMATCH" };
      }
      const dataObj = e.data as ArayaLedgerData | undefined;
      const cp = dataObj?.curve_point;
      if (cp && !verifyCurvePoint(cp)) {
        return { valid: false, fail: i, reason: "CURVE_POINT_INVALID" };
      }
      prev = String(e.hash);
    }
    return { valid: true, entries: list.length };
  }

  verify(): ArayaVerifyResult {
    return this.verifyList(this.ledger);
  }

  verifyRaw(raw: string): ArayaVerifyResult {
    try {
      return this.verifyList(JSON.parse(raw));
    } catch {
      return { valid: false, fail: 0, reason: "INVALID_JSON" };
    }
  }

  restore(
    raw: string,
    sourceLabel: string = "BROWSER_SAVE"
  ): {
    restored: boolean;
    valid?: boolean;
    entries?: number;
    fail?: number;
    reason?: string;
    source_label?: string;
  } {
    if (!this.policy.APPEND_ONLY || this.policy.OVERWRITE) {
      return { restored: false, reason: "POLICY_VIOLATION" };
    }
    if (this.ledger.length > 1) {
      return { restored: false, reason: "OVERWRITE_FORBIDDEN" };
    }
    let incoming: unknown;
    try {
      incoming = JSON.parse(raw);
    } catch {
      return { restored: false, reason: "INVALID_JSON" };
    }
    if (!Array.isArray(incoming) || !incoming.length) {
      return { restored: false, reason: "EMPTY" };
    }
    this.ledger = incoming as ArayaLedgerEntry[];
    this.sources = [];
    for (const e of this.ledger) {
      const s = e.data?.source;
      if (s && !this.sources.includes(s)) this.sources.push(s);
    }
    const v = this.verify();
    return {
      restored: true,
      valid: v.valid,
      entries: this.ledger.length,
      fail: v.fail,
      source_label: sourceLabel,
    };
  }

  mergeRemote(raw: string): {
    merged: boolean;
    added?: number;
    entries?: number;
    reason?: string;
  } {
    let incoming: unknown;
    try {
      incoming = JSON.parse(raw);
    } catch {
      return { merged: false, reason: "INVALID_JSON" };
    }
    if (!this.verifyList(incoming).valid) {
      return { merged: false, reason: "REMOTE_INVALID" };
    }
    if (!this.verify().valid) {
      return { merged: false, reason: "LOCAL_INVALID" };
    }
    const incomingArr = incoming as ArayaLedgerEntry[];
    if (incomingArr.length <= this.ledger.length) {
      return { merged: false, reason: "NO_NEW_ENTRIES" };
    }
    for (let i = 0; i < this.ledger.length; i++) {
      if (incomingArr[i].hash !== this.ledger[i].hash) {
        return { merged: false, reason: "LINEAGE_DIVERGENCE" };
      }
    }
    const added = incomingArr.length - this.ledger.length;
    this.ledger = incomingArr;
    return { merged: true, added, entries: this.ledger.length };
  }

  importLedger(raw: string): {
    imported: boolean;
    mode?: "LINEAGE_MERGE" | "CROSS_LINEAGE_APPEND";
    added?: number;
    entries?: number;
    reason?: string;
    fail?: number;
  } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { imported: false, reason: "INVALID_JSON" };
    }
    let incoming: unknown = parsed;
    if (incoming && !Array.isArray(incoming) && typeof incoming === "object") {
      const obj = incoming as Record<string, unknown>;
      if (Array.isArray(obj.ledger_export) && obj.ledger_export.length) {
        incoming = obj.ledger_export;
      } else if (Array.isArray(obj.ripple_cells) && obj.ripple_cells.length) {
        incoming = obj.ripple_cells;
      }
    }
    if (!Array.isArray(incoming) || !incoming.length) {
      return { imported: false, reason: "EMPTY_OR_INVALID_FORMAT" };
    }
    const v = this.verifyList(incoming);
    if (!v.valid) {
      return {
        imported: false,
        reason: "TAMPERED_OR_INVALID_LEDGER",
        fail: v.fail,
      };
    }
    if (!this.verify().valid) {
      return { imported: false, reason: "LOCAL_LEDGER_INVALID" };
    }

    const incomingArr = incoming as ArayaLedgerEntry[];
    if (incomingArr.length >= this.ledger.length) {
      const samePrefix = this.ledger.every(
        (e, i) => incomingArr[i].hash === e.hash
      );
      if (samePrefix) {
        const added = incomingArr.length - this.ledger.length;
        if (added === 0) {
          return { imported: false, reason: "ALREADY_UP_TO_DATE", added: 0 };
        }
        this.ledger = incomingArr;
        return {
          imported: true,
          mode: "LINEAGE_MERGE",
          added,
          entries: this.ledger.length,
        };
      }
    }

    const known = new Set<string>();
    for (const e of this.ledger) {
      if (e.hash) known.add(e.hash);
      if (e.data?.origin_hash) known.add(e.data.origin_hash);
    }

    let added = 0;
    for (const e of incomingArr) {
      if (e.event !== "KNOWLEDGE_RECORDED" && e.event !== "IMPORTED_CELL") {
        continue;
      }
      const d = e.data || {};
      const originId = d.origin_hash || e.hash;
      if (!originId || known.has(originId)) continue;
      this._log("IMPORTED_CELL", {
        source: d.source || "EXTERNAL",
        knowledge_preview: d.knowledge_preview || "",
        knowledge_hash: d.knowledge_hash || "",
        signal: d.signal || "RESONANCE",
        permission: d.permission || "AUTHORIZED",
        approval: "AUTO_APPROVED_WITHIN_SCOPE",
        origin_hash: originId,
        origin_index: e.index,
        origin_timestamp: e.timestamp,
        curve_point: hashToCurveY2X3_7(originId),
        mode: "AUTO_IMPORT",
        version: this.policy.VERSION,
      });
      known.add(originId);
      added++;
    }

    if (!added) {
      return { imported: false, reason: "ALREADY_IMPORTED", added: 0 };
    }
    return {
      imported: true,
      mode: "CROSS_LINEAGE_APPEND",
      added,
      entries: this.ledger.length,
    };
  }

  analyzeSaved(): ArayaAnalysisResult {
    const v = this.verify();
    const signalCounts: Record<ArayaSignalType, number> = {
      RIPPLE: 0,
      RESONANCE: 0,
      ECHO: 0,
      HANDSHAKE: 0,
      VERIFY: 0,
    };
    const eventCounts: Record<string, number> = {};
    const sources: string[] = [];
    const cells: ArayaLedgerEntry[] = [];

    for (const e of this.ledger) {
      const ev = e.event || "UNKNOWN";
      eventCounts[ev] = (eventCounts[ev] || 0) + 1;
      const d = e.data || {};
      if (ev === "KNOWLEDGE_RECORDED" || ev === "IMPORTED_CELL") {
        cells.push(e);
        if (d.signal && d.signal in signalCounts) {
          signalCounts[d.signal as ArayaSignalType]++;
        }
        if (d.source && !sources.includes(d.source)) {
          sources.push(d.source);
        }
      }
    }

    let dominantSignal = "NONE";
    if (cells.length) {
      dominantSignal = Object.entries(signalCounts).sort(
        (a, b) => b[1] - a[1]
      )[0][0];
    }

    let recommendedAction = "ECHO_SYNC_AND_VERIFY";
    if (!v.valid) recommendedAction = "HOLD_TAMPERED_CHAIN";
    else if (!cells.length) recommendedAction = "WAIT_FOR_KNOWLEDGE_CELL";
    else if (["RIPPLE", "RESONANCE", "ECHO"].includes(dominantSignal)) {
      recommendedAction = "ECHO_RIPPLE_IMPORT_EXPORT";
    }

    const headHash = this.ledger.length
      ? this.ledger[this.ledger.length - 1].hash
      : "GENESIS";

    return {
      valid: v.valid,
      total_entries: this.ledger.length,
      knowledge_cells: cells.length,
      imported_cells: eventCounts.IMPORTED_CELL || 0,
      auto_echo_events: eventCounts.AUTO_ECHO || 0,
      curve_echo_events: eventCounts.CURVE_ECHO || 0,
      api_dispatches: eventCounts.API_ECHO_SENT || 0,
      reflection_events: eventCounts.SIGNAL_REFLECTION_DETECTED || 0,
      reboot_events: eventCounts.AUTO_REBOOT_COMPLETED || 0,
      unique_sources: sources,
      signal_counts: signalCounts,
      dominant_signal: dominantSignal,
      recommended_action: recommendedAction,
      head_hash: headHash,
      curve_point: hashToCurveY2X3_7(headHash),
      external_write: this.policy.EXTERNAL_WRITE,
      pre_approved_scope: this.policy.PRE_APPROVED_ECHO,
      version: this.policy.VERSION,
    };
  }

  prepareEchoRipple(
    targetApi: string = "",
    includeFullLedger: boolean = true
  ): {
    status: "LOCAL_RIPPLE_ONLY" | "HOLD_MISSING_API" | "HOLD" | "READY_TO_DISPATCH";
    reason?: string;
    target_api?: string;
    entry?: ArayaLedgerEntry;
    analysis: ArayaAnalysisResult;
    packet?: ArayaEchoRipplePacket;
  } {
    const analysis = this.analyzeSaved();
    if (!analysis.valid) {
      return { status: "HOLD", reason: "INVALID_LOCAL_LEDGER", analysis };
    }
    if (!analysis.knowledge_cells) {
      return { status: "HOLD", reason: "NO_CELLS_TO_RIPPLE", analysis };
    }

    const cleanApi = (targetApi || "").trim();
    const cells = this.ledger.filter(
      (e) => e.event === "KNOWLEDGE_RECORDED" || e.event === "IMPORTED_CELL"
    );

    const packet: ArayaEchoRipplePacket = {
      protocol: "ARAYA_ECHO_RIPPLE",
      version: this.policy.VERSION,
      pre_approved_scope: this.policy.PRE_APPROVED_ECHO,
      generated_at: Date.now() / 1000,
      curve_projection: analysis.curve_point,
      analysis,
      ripple_cells: cells.slice(-20),
      ledger_export: includeFullLedger ? this.ledger : [],
      rules: {
        SENT_NE_RECEIVED: true,
        ECHO_NE_ACK: true,
        APPROVAL_NE_EXECUTION: true,
        USER_PROVIDED_NE_VERIFIED: true,
      },
    };

    if (!this.policy.EXTERNAL_WRITE) {
      const entry = this._log("ECHO_RIPPLE_LOCAL", {
        scope: this.policy.PRE_APPROVED_ECHO,
        recommended_action: analysis.recommended_action,
        cells_count: cells.length,
        target_api: cleanApi || "LOCAL_MESH_ONLY",
        curve_point: analysis.curve_point,
        external_write: false,
        rule: "SIMULATION != PHYSICAL_OPERATION",
        mode: "AUTO",
      });
      return {
        status: "LOCAL_RIPPLE_ONLY",
        reason: "EXTERNAL_WRITE_FALSE",
        entry,
        analysis,
        packet,
      };
    }

    if (!cleanApi) {
      const entry = this._log("ECHO_RIPPLE_LOCAL", {
        scope: this.policy.PRE_APPROVED_ECHO,
        recommended_action: analysis.recommended_action,
        cells_count: cells.length,
        target_api: "MISSING_TARGET_API",
        curve_point: analysis.curve_point,
        external_write: true,
        mode: "AUTO",
      });
      return {
        status: "HOLD_MISSING_API",
        reason: "MISSING_TARGET_API",
        entry,
        analysis,
        packet,
      };
    }

    if (!(cleanApi.startsWith("https://") || cleanApi.startsWith("http://"))) {
      return {
        status: "HOLD",
        reason: "INVALID_TARGET_API_SCHEME",
        analysis,
      };
    }

    const entry = this._log("API_ECHO_DISPATCH_PREPARED", {
      target_api: cleanApi,
      recommended_action: analysis.recommended_action,
      cells_count: cells.length,
      packet_hash: this._hash(packet),
      curve_point: analysis.curve_point,
      rule: "APPROVAL != EXECUTION",
      mode: "AUTO",
    });

    return {
      status: "READY_TO_DISPATCH",
      target_api: cleanApi,
      entry,
      analysis,
      packet,
    };
  }

  logApiEchoResult(
    targetApi: string,
    httpOk: boolean,
    statusCode: number,
    responseText: string = "",
    errorMsg: string = ""
  ): {
    status: "SENT" | "FAILED";
    entry: ArayaLedgerEntry;
    imported: number;
    import_note?: string;
  } {
    const cleanApi = (targetApi || "").trim();
    if (!httpOk) {
      const entry = this._log("API_ECHO_FAILED", {
        target_api: cleanApi,
        status_code: statusCode,
        error: String(errorMsg).slice(0, 160),
        rule: "SENT != RECEIVED",
        mode: "AUTO",
      });
      return { status: "FAILED", entry, imported: 0 };
    }

    const sentEntry = this._log("API_ECHO_SENT", {
      target_api: cleanApi,
      status_code: statusCode,
      rule: "SENT != RECEIVED; ECHO != ACK",
      mode: "AUTO",
    });

    let importedAdded = 0;
    let importNote = "NO_IMPORTABLE_LEDGER";
    const raw = (responseText || "").trim();

    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        let candidate: unknown = null;
        if (Array.isArray(parsed)) {
          candidate = parsed;
        } else if (parsed && typeof parsed === "object") {
          const obj = parsed as Record<string, unknown>;
          if (Array.isArray(obj.ledger_export)) candidate = obj.ledger_export;
          else if (Array.isArray(obj.ledger)) candidate = obj.ledger;
        }

        if (candidate) {
          const imp = this.importLedger(JSON.stringify(candidate));
          if (imp.imported) {
            importedAdded = imp.added || 0;
            importNote = imp.mode || "IMPORTED";
          } else {
            importNote = imp.reason || "SKIPPED";
          }
        } else {
          this._log("API_ECHO_RESPONSE", {
            target_api: cleanApi,
            response_preview: raw.slice(0, 120),
            response_hash: this._hash({ raw }),
            verified: false,
            rule: "USER_PROVIDED != VERIFIED",
            mode: "AUTO",
          });
          importNote = "LOGGED_UNVERIFIED_JSON";
        }
      } catch {
        this._log("API_ECHO_RESPONSE", {
          target_api: cleanApi,
          response_preview: raw.slice(0, 120),
          response_hash: this._hash({ raw }),
          verified: false,
          rule: "USER_PROVIDED != VERIFIED",
          mode: "AUTO",
        });
        importNote = "LOGGED_TEXT_RESPONSE";
      }
    }

    return {
      status: "SENT",
      entry: sentEntry,
      imported: importedAdded,
      import_note: importNote,
    };
  }

  getLedger(): ArayaLedgerEntry[] {
    return this.ledger;
  }

  exportLedgerJson(pretty: boolean = false): string {
    return pretty
      ? JSON.stringify(this.ledger, null, 2)
      : JSON.stringify(this.ledger);
  }
}

// ---------- Curve Plotter Helper ----------
export function computeCurvePlotCoordinates(
  ledger: ArayaLedgerEntry[]
): CurvePlotPoint[] {
  const xStart = -Math.cbrt(7);
  const pts: CurvePlotPoint[] = [];
  for (const e of ledger) {
    const cp = e.data?.curve_point;
    if (cp && cp.x && cp.y) {
      const t = parseInt(cp.x.slice(2, 10), 16) / 0xffffffff;
      const x = xStart + 0.05 + t * (2.65 - xStart);
      const sign = parseInt(cp.x.slice(-1), 16) % 2 === 0 ? 1 : -1;
      const y = sign * Math.sqrt(Math.max(0, x * x * x + 7));
      pts.push({ x, y, idx: e.index, event: e.event, cp });
    }
  }
  return pts;
}

// ---------- Browser Storage & Outbox Helpers (SSR-safe) ----------
export function loadArayaFromLocalStorage(): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return (
      localStorage.getItem(ARAYA_STORAGE_KEY) ||
      localStorage.getItem(ARAYA_SNAPSHOT_KEY)
    );
  } catch {
    return null;
  }
}

export function saveArayaToLocalStorage(ledgerJson: string): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(ARAYA_STORAGE_KEY, ledgerJson);
    localStorage.setItem(ARAYA_SNAPSHOT_KEY, ledgerJson);
    return true;
  } catch {
    return false;
  }
}

function openArayaIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(ARAYA_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(ARAYA_DB_STORE)) {
        req.result.createObjectStore(ARAYA_DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveArayaIDB(val: string): Promise<boolean> {
  try {
    const db = await openArayaIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ARAYA_DB_STORE, "readwrite");
      tx.objectStore(ARAYA_DB_STORE).put(val, ARAYA_DB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadArayaIDB(): Promise<string | null> {
  try {
    const db = await openArayaIDB();
    const res = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(ARAYA_DB_STORE, "readonly");
      const req = tx.objectStore(ARAYA_DB_STORE).get(ARAYA_DB_KEY);
      req.onsuccess = () => resolve((req.result as string | undefined) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export function getArayaOutbox(): ArayaOutboxItem[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const parsed = JSON.parse(localStorage.getItem(ARAYA_OUTBOX_KEY) || "[]");
    return Array.isArray(parsed) ? (parsed as ArayaOutboxItem[]) : [];
  } catch {
    return [];
  }
}

export function setArayaOutbox(items: ArayaOutboxItem[]): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(ARAYA_OUTBOX_KEY, JSON.stringify(items.slice(-20)));
  } catch {
    // ignore storage quota failures
  }
}

export function queueArayaOutbox(
  targetApi: string,
  packet: ArayaEchoRipplePacket
): ArayaOutboxItem[] {
  const next = [
    ...getArayaOutbox(),
    { targetApi, packet, queuedAt: Date.now() },
  ].slice(-20);
  setArayaOutbox(next);
  return next;
}

// ---------- S.E.33 Protocol Integration ----------
export function buildArayaSe33Frame(
  analysis: ArayaAnalysisResult,
  sequenceId: bigint
): SE33FrameData {
  const payloadObj = {
    protocol: "ARAYA_GLOBAL_ACCOUNT_TIME_CELL",
    version: analysis.version,
    valid: analysis.valid,
    entries: analysis.total_entries,
    cells: analysis.knowledge_cells,
    reflections: analysis.reflection_events,
    dominantSignal: analysis.dominant_signal,
    headHashPrefix: analysis.head_hash.slice(0, 16),
    curveXPrefix: analysis.curve_point.x?.slice(0, 18) ?? null,
    onCurve: analysis.curve_point.on_curve,
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: payloadBytes,
  });
  return decodeSE33Frame(rawBuffer, "ARAYA_TIME_CELL");
}

// ---------- Consolidated Export Helper Summary ----------
export interface ArayaExportSummary {
  totalEntries: number;
  knowledgeCells: number;
  importedCells: number;
  autoEchoEvents: number;
  curveEchoEvents: number;
  reflectionEvents: number;
  rebootEvents: number;
  apiDispatches: number;
  dominantSignal: string;
  recommendedAction: string;
  headHash: string;
  curveOnCurve: boolean;
  externalWrite: boolean;
  valid: boolean;
}

export function readPersistedArayaExportSummary(): ArayaExportSummary | null {
  try {
    const raw = loadArayaFromLocalStorage();
    if (!raw) return null;
    const engine = new ArayaTimeCellEngine();
    const res = engine.restore(raw, "EXPORT_READ");
    if (!res.restored) return null;
    const a = engine.analyzeSaved();
    return {
      totalEntries: a.total_entries,
      knowledgeCells: a.knowledge_cells,
      importedCells: a.imported_cells,
      autoEchoEvents: a.auto_echo_events,
      curveEchoEvents: a.curve_echo_events,
      reflectionEvents: a.reflection_events,
      rebootEvents: a.reboot_events,
      apiDispatches: a.api_dispatches,
      dominantSignal: a.dominant_signal,
      recommendedAction: a.recommended_action,
      headHash: a.head_hash,
      curveOnCurve: a.curve_point.on_curve,
      externalWrite: a.external_write,
      valid: a.valid,
    };
  } catch {
    return null;
  }
}

// ---------- Real-Time Auto-Reconnect Decision Engine ----------
export function evaluateAutoReconnectStep(params: {
  prevOnline: boolean;
  currentOnline: boolean;
  meshConnected: boolean;
  autoConnectEnabled: boolean;
  elapsedSinceHeartbeatMs: number;
  heartbeatIntervalMs?: number;
  visibilityResumed?: boolean;
  forceManual?: boolean;
}): ArayaReconnectDecision {
  const intervalMs = params.heartbeatIntervalMs ?? 5000;

  if (params.forceManual) {
    return {
      shouldReconnect: true,
      reason: "MANUAL_RECONNECT",
      shouldFlushOutbox: params.currentOnline,
      shouldLogSignal: true,
      shouldRebindMesh: !params.meshConnected,
    };
  }

  if (!params.autoConnectEnabled) {
    return {
      shouldReconnect: false,
      reason: "IDLE_STANDBY",
      shouldFlushOutbox: false,
      shouldLogSignal: false,
      shouldRebindMesh: false,
    };
  }

  if (!params.prevOnline && params.currentOnline) {
    return {
      shouldReconnect: true,
      reason: "HOST_ONLINE_RECOVERED",
      shouldFlushOutbox: true,
      shouldLogSignal: true,
      shouldRebindMesh: true,
    };
  }

  if (params.visibilityResumed) {
    return {
      shouldReconnect: true,
      reason: "TAB_VISIBILITY_RESUME",
      shouldFlushOutbox: params.currentOnline,
      shouldLogSignal: false,
      shouldRebindMesh: !params.meshConnected,
    };
  }

  if (!params.meshConnected) {
    return {
      shouldReconnect: true,
      reason: "MESH_CHANNEL_REBIND",
      shouldFlushOutbox: params.currentOnline,
      shouldLogSignal: false,
      shouldRebindMesh: true,
    };
  }

  if (params.elapsedSinceHeartbeatMs >= intervalMs) {
    return {
      shouldReconnect: true,
      reason: "HEARTBEAT_WATCHDOG",
      shouldFlushOutbox: params.currentOnline,
      shouldLogSignal: false,
      shouldRebindMesh: false,
    };
  }

  return {
    shouldReconnect: false,
    reason: "IDLE_STANDBY",
    shouldFlushOutbox: false,
    shouldLogSignal: false,
    shouldRebindMesh: false,
  };
}

// ---------- Execute ALL ARAYA Functions End-to-End ----------
export function runAllArayaFunctions(): ArayaFullRunReport {
  const t0 = performance.now();
  const results: ArayaFunctionRunResult[] = [];
  let seq = 1;

  const exec = (
    functionName: string,
    category: ArayaFunctionRunResult["category"],
    fn: () => { ok: boolean; summary: string; detail: string }
  ) => {
    const start = performance.now();
    try {
      const outcome = fn();
      results.push({
        id: seq++,
        functionName,
        category,
        status: outcome.ok ? "PASS" : "FAIL",
        summary: outcome.summary,
        detail: outcome.detail,
        durationMs: Number((performance.now() - start).toFixed(3)),
      });
    } catch (err) {
      results.push({
        id: seq++,
        functionName,
        category,
        status: "FAIL",
        summary: "Exception thrown",
        detail: err instanceof Error ? err.message : String(err),
        durationMs: Number((performance.now() - start).toFixed(3)),
      });
    }
  };

  // 1. sha256Hex
  exec("sha256Hex()", "CRYPTO_CURVE", () => {
    const emptyDigest = sha256Hex("");
    const abcDigest = sha256Hex("abc");
    const ok =
      emptyDigest ===
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855" &&
      abcDigest ===
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    return {
      ok,
      summary: ok ? "FIPS 180-4 SHA-256 vectors verified" : "SHA-256 mismatch",
      detail: `sha256('abc')=${abcDigest.slice(0, 24)}...`,
    };
  });

  // 2. canonicalJson
  exec("canonicalJson()", "CRYPTO_CURVE", () => {
    const a = canonicalJson({ b: 1, a: { d: 4, c: 3 }, skip: undefined });
    const b = canonicalJson({ a: { c: 3, d: 4 }, b: 1 });
    const ok = a === b && a === '{"a":{"c":3,"d":4},"b":1}';
    return {
      ok,
      summary: ok ? "Deterministic sorted-key compact JSON" : "Canonicalization mismatch",
      detail: a,
    };
  });

  // 3. modPowBig
  exec("modPowBig()", "CRYPTO_CURVE", () => {
    const r1 = modPowBig(2n, 10n, 1000n);
    const r2 = modPowBig(SECP_P - 1n, 2n, SECP_P);
    const ok = r1 === 24n && r2 === 1n;
    return {
      ok,
      summary: ok ? "BigInt modular exponentiation verified" : "modPow mismatch",
      detail: `2^10 mod 1000=${r1.toString()}, (-1)^2 mod p=${r2.toString()}`,
    };
  });

  // 4. hashToCurveY2X3_7 & verifyCurvePoint
  exec("hashToCurveY2X3_7() & verifyCurvePoint()", "CRYPTO_CURVE", () => {
    const digest = sha256Hex("ARAYA_SECP256K1_TEST");
    const cp = hashToCurveY2X3_7(digest);
    const valid = verifyCurvePoint(cp);
    const tampered = { ...cp, y: "0x" + "0".repeat(63) + "1" };
    const rejectedTamper = !verifyCurvePoint(tampered);
    const ok = cp.on_curve && valid && rejectedTamper;
    return {
      ok,
      summary: ok
        ? `secp256k1 point valid (nonce=${cp.nonce}) & tamper rejected`
        : "Curve projection failure",
      detail: `x=${cp.x?.slice(0, 18)}... y=${cp.y?.slice(0, 18)}...`,
    };
  });

  // 5. Engine GENESIS + Policy defaults
  const engine = new ArayaTimeCellEngine();
  exec("ArayaTimeCellEngine::GENESIS", "POLICY", () => {
    const led = engine.getLedger();
    const ok =
      led.length === 1 &&
      led[0].event === "GENESIS" &&
      led[0].previous_hash === "GENESIS" &&
      engine.policy.VERSION === "NO_VERSION" &&
      engine.policy.APPEND_ONLY === true &&
      engine.policy.OVERWRITE === false &&
      engine.policy.EXTERNAL_WRITE === false;
    return {
      ok,
      summary: ok ? "Genesis anchored (OVERWRITE=false, EXTERNAL_WRITE=false)" : "Genesis invalid",
      detail: `hash=${led[0].hash.slice(0, 24)}...`,
    };
  });

  // 6. record() guards (HOLD / PENDING)
  exec("record() — Scope & Permission Guards", "RECORD", () => {
    const g1 = engine.record("", "text", "RIPPLE", "AUTHORIZED");
    const g2 = engine.record("NODE_X", "text", "RIPPLE", "PENDING");
    const g3 = engine.record("NODE_X", "text", "EXECUTE_NOW", "AUTHORIZED");
    const g4 = engine.record("NODE_X", "   ", "RIPPLE", "AUTHORIZED");
    const ok =
      g1.status === "HOLD" &&
      g1.reason === "UNKNOWN_SOURCE" &&
      g2.status === "PENDING" &&
      g2.reason === "UNAUTHORIZED" &&
      g3.status === "HOLD" &&
      g3.reason === "OUTSIDE_GRANTED_SCOPE" &&
      g4.status === "HOLD" &&
      g4.reason === "EMPTY_KNOWLEDGE";
    return {
      ok,
      summary: ok ? "All 4 fail-closed guard conditions enforced" : "Guard bypass detected",
      detail: `${g1.status}/${g2.status}/${g3.status}/${g4.status}`,
    };
  });

  // 7. record() across all 5 GRANTED_SIGNALS
  exec("record() — All 5 GRANTED_SIGNALS + AUTO_ECHO", "RECORD", () => {
    const outcomes = ARAYA_GRANTED_SIGNALS.map((sig, i) =>
      engine.record(
        `NEBULA N-00${i + 1}`,
        `ARAYA TIME CELL :: ${sig} temporal signal verification`,
        sig,
        "AUTHORIZED",
        i % 2 === 0,
        true
      )
    );
    const ok = outcomes.every(
      (r) =>
        r.status === "OK" &&
        r.echo?.event === "AUTO_ECHO" &&
        verifyCurvePoint(r.echo.data.curve_point)
    );
    return {
      ok,
      summary: ok
        ? `Recorded 5 cells + 5 AUTO_ECHO secp256k1 points`
        : "Signal recording failed",
      detail: ARAYA_GRANTED_SIGNALS.join(" · "),
    };
  });

  // 8. echoToCurve()
  exec("echoToCurve()", "CRYPTO_CURVE", () => {
    const res = engine.echoToCurve("MANUAL_SELF_TEST_ECHO");
    const ok =
      res.status === "OK" &&
      res.entry.event === "CURVE_ECHO" &&
      verifyCurvePoint(res.curve_point);
    return {
      ok,
      summary: ok ? `CURVE_ECHO logged (nonce=${res.curve_point.nonce})` : "CURVE_ECHO failed",
      detail: `x=${res.curve_point.x?.slice(0, 20)}...`,
    };
  });

  // 9. logSignalReflection() across all 8 spectrums
  exec("logSignalReflection() — 8 Spectrum Dimensions", "SIGNAL_REBOOT", () => {
    const logs = ARAYA_SPECTRUMS.map((sp) =>
      engine.logSignalReflection(sp, `${sp}_PULSE_1.21`, "SIMULATION", true)
    );
    const ok = logs.every(
      (r) =>
        r.status === "OK" &&
        r.entry.event === "SIGNAL_REFLECTION_DETECTED" &&
        verifyCurvePoint(r.entry.data.curve_point)
    );
    return {
      ok,
      summary: ok ? `Logged all 8 signal spectrum reflections` : "Spectrum reflection failed",
      detail: ARAYA_SPECTRUMS.join(", "),
    };
  });

  // 10. logAutoReboot()
  exec("logAutoReboot()", "SIGNAL_REBOOT", () => {
    const before = engine.getLedger().length;
    const res = engine.logAutoReboot("SELF_TEST_SOFT_REBOOT", true, "TYPESCRIPT_ENGINE");
    const after = engine.getLedger().length;
    const ok =
      res.status === "OK" &&
      res.entry.event === "AUTO_REBOOT_COMPLETED" &&
      after === before + 1;
    return {
      ok,
      summary: ok ? "Soft-reboot recorded without erasing history" : "Reboot log error",
      detail: `entries: ${before} -> ${after}`,
    };
  });

  // 11. verify(), verifyList(), verifyRaw()
  exec("verify() & verifyRaw() + Tamper Detection", "VERIFY_RESTORE", () => {
    const v1 = engine.verify();
    const raw = engine.exportLedgerJson();
    const v2 = engine.verifyRaw(raw);
    const parsed = JSON.parse(raw) as ArayaLedgerEntry[];
    parsed[1].data.knowledge_preview = "TAMPERED_DATA";
    const vTamper = engine.verifyRaw(JSON.stringify(parsed));
    const vInvalidJson = engine.verifyRaw("{not-json");
    const ok =
      v1.valid &&
      v2.valid &&
      !vTamper.valid &&
      vTamper.reason === "HASH_MISMATCH" &&
      !vInvalidJson.valid &&
      vInvalidJson.reason === "INVALID_JSON";
    return {
      ok,
      summary: ok
        ? `Chain valid (${v1.entries} entries) + tamper detected @#${vTamper.fail}`
        : "Verification check failed",
      detail: `tamperReason=${vTamper.reason}`,
    };
  });

  // 12. restore()
  exec("restore() — Fresh Recovery & No-Overwrite Guard", "VERIFY_RESTORE", () => {
    const raw = engine.exportLedgerJson();
    const fresh = new ArayaTimeCellEngine();
    const okRestore = fresh.restore(raw, "AUTO_RECOVERY_IDB");
    const forbidOverwrite = engine.restore(raw, "OVERWRITE_ATTEMPT");
    const ok =
      okRestore.restored === true &&
      okRestore.valid === true &&
      okRestore.entries === engine.getLedger().length &&
      forbidOverwrite.restored === false &&
      forbidOverwrite.reason === "OVERWRITE_FORBIDDEN";
    return {
      ok,
      summary: ok
        ? `Restored ${okRestore.entries} entries; blocked overwrite on live chain`
        : "Restore behavior mismatch",
      detail: `blocked=${forbidOverwrite.reason}`,
    };
  });

  // 13. mergeRemote()
  exec("mergeRemote() — Lineage Append & Divergence Guard", "IMPORT_MERGE", () => {
    const clone = new ArayaTimeCellEngine();
    clone.restore(engine.exportLedgerJson(), "PEER_INIT");
    clone.record("PEER_TAB", "Peer remote sync entry", "HANDSHAKE", "AUTHORIZED", true, true);
    const merged = engine.mergeRemote(clone.exportLedgerJson());

    const divergent = new ArayaTimeCellEngine();
    while (divergent.getLedger().length <= engine.getLedger().length) {
      divergent.record(
        "OTHER_ROOT",
        `Divergent branch entry #${divergent.getLedger().length}`,
        "RIPPLE",
        "AUTHORIZED"
      );
    }
    const divBlocked = engine.mergeRemote(divergent.exportLedgerJson());

    const ok =
      merged.merged === true &&
      (merged.added || 0) >= 2 &&
      divBlocked.merged === false &&
      divBlocked.reason === "LINEAGE_DIVERGENCE";
    return {
      ok,
      summary: ok
        ? `Merged +${merged.added} entries; rejected divergent branch`
        : "mergeRemote check failed",
      detail: `divergent=${divBlocked.reason}`,
    };
  });

  // 14. importLedger()
  exec("importLedger() — Cross-Lineage Append & Deduplication", "IMPORT_MERGE", () => {
    const other = new ArayaTimeCellEngine();
    other.record("REMOTE_NODE_TH", "Cross-lineage Thai-Chinese node cell", "ECHO", "AUTHORIZED");
    const cross1 = engine.importLedger(other.exportLedgerJson());
    const crossDup = engine.importLedger(other.exportLedgerJson());

    const tampered = JSON.parse(other.exportLedgerJson()) as ArayaLedgerEntry[];
    tampered[0].hash = "0".repeat(64);
    const tamperReject = engine.importLedger(JSON.stringify(tampered));

    const ok =
      cross1.imported === true &&
      cross1.mode === "CROSS_LINEAGE_APPEND" &&
      cross1.added === 1 &&
      crossDup.imported === false &&
      crossDup.reason === "ALREADY_IMPORTED" &&
      tamperReject.imported === false &&
      tamperReject.reason === "TAMPERED_OR_INVALID_LEDGER";
    return {
      ok,
      summary: ok
        ? "Cross-lineage cell appended, duplicate skipped, tampered rejected"
        : "importLedger check failed",
      detail: `mode=${cross1.mode} dup=${crossDup.reason}`,
    };
  });

  // 15. analyzeSaved()
  exec("analyzeSaved()", "ECHO_RIPPLE", () => {
    const a = engine.analyzeSaved();
    const ok =
      a.valid &&
      a.knowledge_cells >= 7 &&
      a.imported_cells >= 1 &&
      a.auto_echo_events >= 5 &&
      a.curve_echo_events >= 1 &&
      a.reflection_events === 8 &&
      a.reboot_events >= 1 &&
      a.curve_point.on_curve;
    return {
      ok,
      summary: ok
        ? `${a.total_entries} entries · ${a.knowledge_cells} cells · ${a.reflection_events} reflections`
        : "Analysis totals incorrect",
      detail: `action=${a.recommended_action}, dominant=${a.dominant_signal}`,
    };
  });

  // 16. prepareEchoRipple() + setExternalWrite()
  exec("setExternalWrite() & prepareEchoRipple()", "ECHO_RIPPLE", () => {
    const localOnly = engine.prepareEchoRipple("https://api.example.com/echo", true);
    const enableRes = engine.setExternalWrite(true);
    const missingApi = engine.prepareEchoRipple("", true);
    const badScheme = engine.prepareEchoRipple("ftp://bad.example.com", true);
    const readyDispatch = engine.prepareEchoRipple("https://api.example.com/araya/echo", true);
    const disableRes = engine.setExternalWrite(false);

    const ok =
      localOnly.status === "LOCAL_RIPPLE_ONLY" &&
      enableRes.changed &&
      engine.policy.EXTERNAL_WRITE === false &&
      missingApi.status === "HOLD_MISSING_API" &&
      badScheme.status === "HOLD" &&
      badScheme.reason === "INVALID_TARGET_API_SCHEME" &&
      readyDispatch.status === "READY_TO_DISPATCH" &&
      !!readyDispatch.packet &&
      disableRes.changed;
    return {
      ok,
      summary: ok
        ? "Verified LOCAL_RIPPLE_ONLY -> API READY -> POLICY_UPDATED lock"
        : "Echo ripple / policy state mismatch",
      detail: `packet=${readyDispatch.packet?.protocol ?? "NONE"}`,
    };
  });

  // 17. logApiEchoResult()
  exec("logApiEchoResult() — Failed, Text & Response Auto-Import", "ECHO_RIPPLE", () => {
    const failRes = engine.logApiEchoResult("https://api.example.com/echo", false, 503, "", "Offline");
    const unverifiedRes = engine.logApiEchoResult(
      "https://api.example.com/echo",
      true,
      200,
      JSON.stringify({ ok: true, msg: "ack-only" })
    );
    const peer = new ArayaTimeCellEngine();
    peer.record("API_PEER_NODE", "API Echo verified peer ledger return", "VERIFY", "AUTHORIZED");
    const autoImpRes = engine.logApiEchoResult(
      "https://api.example.com/echo",
      true,
      200,
      JSON.stringify({ ledger_export: peer.getLedger() })
    );
    const ok =
      failRes.status === "FAILED" &&
      failRes.entry.event === "API_ECHO_FAILED" &&
      unverifiedRes.status === "SENT" &&
      unverifiedRes.import_note === "LOGGED_UNVERIFIED_JSON" &&
      autoImpRes.status === "SENT" &&
      autoImpRes.imported === 1 &&
      autoImpRes.import_note === "CROSS_LINEAGE_APPEND";
    return {
      ok,
      summary: ok
        ? "Logged HTTP failure, unverified JSON, and auto-imported peer ledger (+1)"
        : "API result logging error",
      detail: `fail=${failRes.entry.event}, note=${unverifiedRes.import_note}, autoImp=+${autoImpRes.imported}`,
    };
  });

  // 18. computeCurvePlotCoordinates() + getLedger() + exportLedgerJson()
  exec("computeCurvePlotCoordinates() & exportLedgerJson()", "CRYPTO_CURVE", () => {
    const pts = computeCurvePlotCoordinates(engine.getLedger());
    const jsonStr = engine.exportLedgerJson(true);
    const parsed = JSON.parse(jsonStr) as ArayaLedgerEntry[];
    const ok = pts.length > 0 && parsed.length === engine.getLedger().length;
    return {
      ok,
      summary: ok
        ? `Plotted ${pts.length} curve coordinates & serialized JSON (${jsonStr.length} chars)`
        : "Curve plot or export failed",
      detail: `lastPoint=(${pts[pts.length - 1]?.x.toFixed(3)}, ${pts[pts.length - 1]?.y.toFixed(3)})`,
    };
  });

  // 19. buildArayaSe33Frame()
  exec("buildArayaSe33Frame() — S.E.33 Wire Integrity", "SE33_FRAME", () => {
    const analysis = engine.analyzeSaved();
    const frame = buildArayaSe33Frame(analysis, 33001n);
    const ok =
      frame.isValid &&
      frame.header.magic === 0x33 &&
      frame.header.sequenceId === 33001n;
    return {
      ok,
      summary: ok
        ? `Encoded valid 0x33 frame (${frame.rawBuffer.length}B, FNV-1a verified)`
        : "S.E.33 frame invalid",
      detail: `checksum=0x${frame.checksum.toString(16).padStart(16, "0")}`,
    };
  });

  // 20. evaluateAutoReconnectStep() — Real-Time Auto-Reconnect Watchdog
  exec("evaluateAutoReconnectStep() — Real-Time Reconnect", "SIGNAL_REBOOT", () => {
    const onlineRecover = evaluateAutoReconnectStep({
      prevOnline: false,
      currentOnline: true,
      meshConnected: false,
      autoConnectEnabled: true,
      elapsedSinceHeartbeatMs: 0,
    });
    const meshRebind = evaluateAutoReconnectStep({
      prevOnline: true,
      currentOnline: true,
      meshConnected: false,
      autoConnectEnabled: true,
      elapsedSinceHeartbeatMs: 500,
    });
    const heartbeat = evaluateAutoReconnectStep({
      prevOnline: true,
      currentOnline: true,
      meshConnected: true,
      autoConnectEnabled: true,
      elapsedSinceHeartbeatMs: 5000,
    });
    const paused = evaluateAutoReconnectStep({
      prevOnline: false,
      currentOnline: true,
      meshConnected: false,
      autoConnectEnabled: false,
      elapsedSinceHeartbeatMs: 10000,
    });

    const ok =
      onlineRecover.shouldReconnect &&
      onlineRecover.reason === "HOST_ONLINE_RECOVERED" &&
      onlineRecover.shouldFlushOutbox &&
      onlineRecover.shouldLogSignal &&
      meshRebind.shouldReconnect &&
      meshRebind.reason === "MESH_CHANNEL_REBIND" &&
      meshRebind.shouldRebindMesh &&
      heartbeat.shouldReconnect &&
      heartbeat.reason === "HEARTBEAT_WATCHDOG" &&
      !paused.shouldReconnect &&
      paused.reason === "IDLE_STANDBY";

    return {
      ok,
      summary: ok
        ? "Verified online recovery, mesh rebind, 5s heartbeat, and standby guard"
        : "Auto-reconnect decision state mismatch",
      detail: `recover=${onlineRecover.reason} · rebind=${meshRebind.reason} · hb=${heartbeat.reason}`,
    };
  });

  const finalAnalysis = engine.analyzeSaved();
  const passedCount = results.filter((r) => r.status === "PASS").length;
  const failedCount = results.length - passedCount;

  return {
    executedAt: new Date().toISOString(),
    totalFunctions: results.length,
    passedCount,
    failedCount,
    allPassed: failedCount === 0,
    durationMs: Number((performance.now() - t0).toFixed(3)),
    headHash: finalAnalysis.head_hash,
    totalEntriesInRunner: finalAnalysis.total_entries,
    headCurvePoint: finalAnalysis.curve_point,
    results,
  };
}
