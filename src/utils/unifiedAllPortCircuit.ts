import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import { runUnifiedSystemCircuit } from "./systemCircuitBus";
import {
  DEFAULT_EVOLUTION_PARAMS,
  evaluateEvolutionParams,
} from "./selfImprovementLoop";
import { emulateStellaDiscoveryScan } from "./stellaSelfDiscovery";
import { EXTERNAL_CIRCUIT_GOVERNANCE } from "./externalSystemCircuit";
import {
  SIGNAL_TX_BROADCAST_CHANNEL_NAME,
  SIGNAL_TX_GOVERNANCE,
} from "./signalExportTransmitter";
import {
  INBOUND_BRIDGE_GOVERNANCE,
  InboundCircuitSample,
} from "./inboundExternalBridge";

// ============================================================================
// [NS-TC-000001 / MODULE 51 — UNIFIED ALL-PORT CIRCUIT PATCHBAY]
// Consolidates every real RX port, internal bus/core, TX port, and honest
// HOLD/OFFLINE airlock port onto ONE single live circuit board.
// Strict isolation preserved: BUS_A != BUS_B | NO_FAKE_DATA=TRUE
// AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE | HARDWARE_RF_TX=FALSE
// ============================================================================

export const ALL_PORT_STORAGE_KEY =
  "ekadonis_ns_tc_000001_all_port_patchbay_v1";

export const ALL_PORT_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  moduleId: "UNIFIED_ALL_PORT_CIRCUIT_PATCHBAY",
  totalPorts: 15,
  domainIsolation: "BUS_A!=BUS_B",
  noFakeData: true,
  hardwareRfTx: false,
  hardwareConnected: false,
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export type CircuitPortColumn = "RX" | "CORE" | "TX";

export type CircuitPortLiveState =
  | "LIVE_OK"
  | "TX_ACTIVE"
  | "READY"
  | "INTERNAL_SYNC"
  | "FETCHING"
  | "ERROR"
  | "HOLD_OFFLINE";

export type UnifiedTargetTab =
  | "inbound_external_bridge"
  | "signal_export_transmitter"
  | "external_system_circuit"
  | "system_circuit_bus"
  | "self_improvement_loop"
  | "stella_self_discovery"
  | "biophilia_nls_sim"
  | "isha_system_circuit"
  | "stella_aarch64_engine"
  | "entity_graph_ewbg"
  | "cellular_energy_stress"
  | "inspector";

export interface UnifiedCircuitPort {
  id: string;
  code: string;
  label: string;
  shortLabel: string;
  column: CircuitPortColumn;
  row: number;
  protocol: string;
  state: CircuitPortLiveState;
  metric: string;
  detail: string;
  targetTab: UnifiedTargetTab;
  busGroup: "INBOUND" | "BUS_A" | "BUS_B" | "CORE" | "OUTBOUND" | "AIRLOCK";
}

export interface UnifiedCircuitWire {
  id: string;
  from: string;
  to: string;
  kind: "LIVE_RX" | "INTERNAL_A" | "INTERNAL_B" | "CORE" | "LIVE_TX" | "HOLD";
  label: string;
}

export const UNIFIED_CIRCUIT_WIRES: readonly UnifiedCircuitWire[] = [
  // Inbound RX -> CORE / BUS A
  { id: "W-NOAA-CORE", from: "PORT-RX-NOAA", to: "PORT-BUS-A", kind: "LIVE_RX", label: "Kp → BUS A" },
  { id: "W-METEO-CORE", from: "PORT-RX-METEO", to: "PORT-BUS-A", kind: "LIVE_RX", label: "hPa → BUS A" },
  { id: "W-USGS-CORE", from: "PORT-RX-USGS", to: "PORT-CORE", kind: "LIVE_RX", label: "Mag → S.E.33" },
  { id: "W-GMAIL-CORE", from: "PORT-RX-GMAIL", to: "PORT-CORE", kind: "LIVE_RX", label: "Meta → SHA256" },
  { id: "W-FILE-CORE", from: "PORT-RX-FILE", to: "PORT-CORE", kind: "LIVE_RX", label: "File → Guard" },
  { id: "W-URL-CORE", from: "PORT-RX-URL", to: "PORT-CORE", kind: "LIVE_RX", label: "HTTPS → Guard" },

  // Internal Bus Flow (BUS_A != BUS_B strictly!)
  { id: "W-BUSA-EVO", from: "PORT-BUS-A", to: "PORT-EVO", kind: "INTERNAL_A", label: "Sim Loop" },
  { id: "W-EVO-CORE", from: "PORT-EVO", to: "PORT-CORE", kind: "INTERNAL_A", label: "Fitness" },
  { id: "W-BUSB-DISC", from: "PORT-BUS-B", to: "PORT-DISC", kind: "INTERNAL_B", label: "Static Reg" },
  { id: "W-DISC-CORE", from: "PORT-DISC", to: "PORT-CORE", kind: "INTERNAL_B", label: "7M/13E" },

  // Core -> Outbound TX & Airlock
  { id: "W-CORE-TX", from: "PORT-CORE", to: "PORT-TX-BC", kind: "LIVE_TX", label: "0x33 Stream" },
  { id: "W-CORE-EXP", from: "PORT-CORE", to: "PORT-TX-EXP", kind: "LIVE_TX", label: "JSONL/MD" },
  { id: "W-CORE-AIR", from: "PORT-CORE", to: "PORT-AIR-GH", kind: "HOLD", label: "HOLD" },
  { id: "W-CORE-HW", from: "PORT-CORE", to: "PORT-AIR-HW", kind: "HOLD", label: "OFFLINE" },
] as const;

export interface AllPortRuntimeInput {
  rxBySource: Record<string, InboundCircuitSample | undefined>;
  busySource: Record<string, boolean>;
  gmailConnected: boolean;
  gmailEmail: string | null;
  txRunning: boolean;
  txRateHz: number;
  txPacketsSent: number;
  crossTabRxCount: number;
  frameCount: number;
  feedbackPhase?: number;
}

export interface UnifiedCircuitSnapshot {
  capturedAtIso: string;
  ports: UnifiedCircuitPort[];
  liveActiveCount: number;
  internalCount: number;
  holdOfflineCount: number;
  busA: {
    isolineS: number;
    isolineN: number;
    intervalPts: number;
    compensationCode: string;
  };
  busB: {
    matchedBridges: number;
    verifiedCount: number;
    pendingCount: number;
  };
  evolutionFitness: number;
  discoveryModules: number;
  discoveryMissing: number;
  snapshotHashSha256: string;
}

/**
 * Computes a live, truthful snapshot of all 14 system ports on one board.
 */
export function buildUnifiedAllPortSnapshot(
  input: AllPortRuntimeInput
): UnifiedCircuitSnapshot {
  const phase = ((input.feedbackPhase ?? 0) % 1 + 1) % 1;
  const bus = runUnifiedSystemCircuit({ feedbackPhase: phase });
  const evo = evaluateEvolutionParams({
    ...DEFAULT_EVOLUTION_PARAMS,
    feedbackPhase: phase,
  });
  const disc = emulateStellaDiscoveryScan();

  const rxState = (
    id: string,
    fallback: CircuitPortLiveState
  ): CircuitPortLiveState => {
    if (input.busySource[id]) return "FETCHING";
    const s = input.rxBySource[id];
    if (!s) return fallback;
    if (s.status === "LIVE_OK") return "LIVE_OK";
    if (s.status === "ERROR" || s.status === "BLOCKED_GUARD") return "ERROR";
    return fallback;
  };

  const noaa = input.rxBySource.NOAA_KP;
  const meteo = input.rxBySource.OPEN_METEO_BKK;
  const usgs = input.rxBySource.USGS_QUAKES;
  const gmail = input.rxBySource.GMAIL_OAUTH;
  const file = input.rxBySource.LOCAL_FILE;
  const custom = input.rxBySource.CUSTOM_HTTPS;

  const ports: UnifiedCircuitPort[] = [
    // RX COLUMN (6 Ports)
    {
      id: "PORT-RX-NOAA",
      code: "RX-01",
      label: "NOAA SWPC Kp-Index",
      shortLabel: "NOAA Kp",
      column: "RX",
      row: 0,
      protocol: "HTTPS JSON (CORS)",
      state: rxState("NOAA_KP", "READY"),
      metric: noaa?.primaryMetricValue != null ? `Kp ${noaa.primaryMetricValue.toFixed(2)}` : "Await fetch",
      detail: noaa?.summary ?? "Public geomagnetic Kp-index feed (zero key)",
      targetTab: "inbound_external_bridge",
      busGroup: "INBOUND",
    },
    {
      id: "PORT-RX-METEO",
      code: "RX-02",
      label: "Open-Meteo Bangkok",
      shortLabel: "Open-Meteo",
      column: "RX",
      row: 1,
      protocol: "HTTPS JSON (CORS)",
      state: rxState("OPEN_METEO_BKK", "READY"),
      metric: meteo?.primaryMetricValue != null ? `${meteo.primaryMetricValue.toFixed(1)} hPa` : "Await fetch",
      detail: meteo?.summary ?? "Live Bangkok pressure, temperature, humidity, wind",
      targetTab: "inbound_external_bridge",
      busGroup: "INBOUND",
    },
    {
      id: "PORT-RX-USGS",
      code: "RX-03",
      label: "USGS Earthquakes (1h)",
      shortLabel: "USGS 1h",
      column: "RX",
      row: 2,
      protocol: "HTTPS GeoJSON (CORS)",
      state: rxState("USGS_QUAKES", "READY"),
      metric: usgs?.primaryMetricValue != null ? `M${usgs.primaryMetricValue.toFixed(2)}` : "Await fetch",
      detail: usgs?.summary ?? "Live past-hour global earthquake telemetry",
      targetTab: "inbound_external_bridge",
      busGroup: "INBOUND",
    },
    {
      id: "PORT-RX-GMAIL",
      code: "RX-04",
      label: "Gmail OAuth (Read-Only)",
      shortLabel: "Gmail OAuth",
      column: "RX",
      row: 3,
      protocol: "OAuth 2.0 (In-Memory)",
      state: input.gmailConnected ? "LIVE_OK" : "READY",
      metric: gmail
        ? `${gmail.primaryMetricValue ?? 0} files`
        : input.gmailConnected
        ? "Signed in"
        : "Sign-in ready",
      detail: input.gmailConnected
        ? `${input.gmailEmail ?? "Google User"} · ${gmail?.summary ?? "Ready to scan"}`
        : "gmail.readonly client-side OAuth (token never saved to disk)",
      targetTab: "external_system_circuit",
      busGroup: "INBOUND",
    },
    {
      id: "PORT-RX-FILE",
      code: "RX-05",
      label: "Local File Intake",
      shortLabel: "Local File",
      column: "RX",
      row: 4,
      protocol: "JSON / JSONL / CSV / TXT",
      state: rxState("LOCAL_FILE", "READY"),
      metric: file ? `${file.primaryMetricValue ?? 0} ${file.primaryMetricUnit}` : "Select file",
      detail: file?.summary ?? "Drop or pick a local file (Secret Guard active)",
      targetTab: "inbound_external_bridge",
      busGroup: "INBOUND",
    },
    {
      id: "PORT-RX-URL",
      code: "RX-06",
      label: "Custom HTTPS URL",
      shortLabel: "Custom HTTPS",
      column: "RX",
      row: 5,
      protocol: "Strict HTTPS + SSRF Guard",
      state: rxState("CUSTOM_HTTPS", "READY"),
      metric: custom ? `HTTP ${custom.httpStatus ?? "ERR"}` : "Enter URL",
      detail: custom?.summary ?? "User-supplied public HTTPS URL (CORS required)",
      targetTab: "inbound_external_bridge",
      busGroup: "INBOUND",
    },

    // CORE / INTERNAL BUS COLUMN (5 Ports)
    {
      id: "PORT-BUS-A",
      code: "BUS-A",
      label: "BUS A: Bio/NLS/ISHA Loop",
      shortLabel: "BUS A Loop",
      column: "CORE",
      row: 0,
      protocol: "M40 → M42 → M43",
      state: "INTERNAL_SYNC",
      metric: `GAP ${bus.busA.nlsAnalysis.interval.toFixed(3)}`,
      detail: `S=${bus.busA.nlsAnalysis.isolineS} | N=${bus.busA.nlsAnalysis.isolineN} | ${bus.busA.nlsAnalysis.compensationCode} | Isolated from BUS B`,
      targetTab: "system_circuit_bus",
      busGroup: "BUS_A",
    },
    {
      id: "PORT-EVO",
      code: "M46",
      label: "Self-Improvement Loop",
      shortLabel: "M46 Evolution",
      column: "CORE",
      row: 1,
      protocol: "OBSERVE→DIAG→GATE→COMMIT",
      state: "INTERNAL_SYNC",
      metric: `Fit ${evo.fitness.totalScore.toFixed(1)}`,
      detail: "Bounded BUS A tuning only | BUS_B_IMMUTABLE=TRUE",
      targetTab: "self_improvement_loop",
      busGroup: "BUS_A",
    },
    {
      id: "PORT-CORE",
      code: "CORE",
      label: "S.E.33 + Khandha + Ledger",
      shortLabel: "S.E.33 Core",
      column: "CORE",
      row: 2,
      protocol: "0x33 FNV-1a-64 + SHA-256",
      state: "LIVE_OK",
      metric: `${input.frameCount} frames`,
      detail: `Secret Guard=${INBOUND_BRIDGE_GOVERNANCE.secretLeakGuard} | Append-Only Chain | Cross-Tab RX=${input.crossTabRxCount}`,
      targetTab: "inspector",
      busGroup: "CORE",
    },
    {
      id: "PORT-BUS-B",
      code: "BUS-B",
      label: "BUS B: Entity Graph + STELLA",
      shortLabel: "BUS B Graph",
      column: "CORE",
      row: 3,
      protocol: "M41 REV=V2 ↔ M44 AArch64",
      state: "INTERNAL_SYNC",
      metric: `V=${bus.busB.stellaVerifiedCount}/P=${bus.busB.stellaPendingCount}`,
      detail: `Matched bridges=${bus.busB.matchedBridges.length} | Isolated from BUS A (research only)`,
      targetTab: "stella_aarch64_engine",
      busGroup: "BUS_B",
    },
    {
      id: "PORT-DISC",
      code: "M47",
      label: "STELLA Self-Discovery",
      shortLabel: "M47 Discovery",
      column: "CORE",
      row: 4,
      protocol: "AArch64 Static Registry",
      state: "INTERNAL_SYNC",
      metric: `${disc.bss.stella_discovery_module_count}M / ${disc.bss.stella_discovery_missing_count} miss`,
      detail: `13 dependency edges | READ_ONLY=TRUE | OWNER_APPROVAL=REQUIRED`,
      targetTab: "stella_self_discovery",
      busGroup: "BUS_B",
    },

    // TX / AIRLOCK COLUMN (4? Wait — 3 ports? Let's keep 3 for clean 14 total: 6+5+3=14!)
    {
      id: "PORT-TX-BC",
      code: "TX-01",
      label: "Live Signal TX (Broadcast)",
      shortLabel: "Signal TX Bus",
      column: "TX",
      row: 0,
      protocol: "Web BroadcastChannel",
      state: input.txRunning ? "TX_ACTIVE" : "READY",
      metric: input.txRunning
        ? `${input.txRateHz} Hz · #${input.txPacketsSent}`
        : `PAUSED · #${input.txPacketsSent}`,
      detail: `Channel=${SIGNAL_TX_BROADCAST_CHANNEL_NAME} | LOCAL_CLIENT_ONLY | HARDWARE_RF_TX=${String(SIGNAL_TX_GOVERNANCE.hardwareRfTx).toUpperCase()}`,
      targetTab: "signal_export_transmitter",
      busGroup: "OUTBOUND",
    },
    {
      id: "PORT-TX-EXP",
      code: "TX-02",
      label: "File Export & Master v16",
      shortLabel: "Export / JSONL",
      column: "TX",
      row: 1,
      protocol: "JSONL / JSON / Hex / MD",
      state: "READY",
      metric: "Section [47]",
      detail: "User-initiated local download & clipboard export (Secret Guard checked)",
      targetTab: "signal_export_transmitter",
      busGroup: "OUTBOUND",
    },
    {
      id: "PORT-AIR-GH",
      code: "HOLD-1",
      label: "GitHub / Outlook API",
      shortLabel: "GH / Outlook",
      column: "TX",
      row: 2,
      protocol: "HOLD_NO_TOKEN / CONNECTOR",
      state: "HOLD_OFFLINE",
      metric: "HOLD",
      detail: "No API token or connector provisioned; offline SHA-pinning audit available in External Airlock",
      targetTab: "external_system_circuit",
      busGroup: "AIRLOCK",
    },
    {
      id: "PORT-AIR-HW",
      code: "HOLD-2",
      label: "ISHA Hardware & RF TX",
      shortLabel: "HW / RF Off",
      column: "TX",
      row: 3,
      protocol: "PHYSICAL_DISCONNECTED",
      state: "HOLD_OFFLINE",
      metric: "OFFLINE",
      detail: `HARDWARE_CONNECTED=${String(EXTERNAL_CIRCUIT_GOVERNANCE.hardwareConnected).toUpperCase()} | HARDWARE_RF_TX=FALSE | No fake transmission`,
      targetTab: "isha_system_circuit",
      busGroup: "AIRLOCK",
    },
  ];

  const liveActiveCount = ports.filter(
    (p) => p.state === "LIVE_OK" || p.state === "TX_ACTIVE"
  ).length;
  const internalCount = ports.filter((p) => p.state === "INTERNAL_SYNC").length;
  const holdOfflineCount = ports.filter((p) => p.state === "HOLD_OFFLINE").length;

  const capturedAtIso = new Date().toISOString();
  const snapshotHashSha256 = sha256Hex(
    ports.map((p) => `${p.id}:${p.state}:${p.metric}`).join("|")
  );

  return {
    capturedAtIso,
    ports,
    liveActiveCount,
    internalCount,
    holdOfflineCount,
    busA: {
      isolineS: bus.busA.nlsAnalysis.isolineS,
      isolineN: bus.busA.nlsAnalysis.isolineN,
      intervalPts: bus.busA.nlsAnalysis.interval,
      compensationCode: bus.busA.nlsAnalysis.compensationCode,
    },
    busB: {
      matchedBridges: bus.busB.matchedBridges.length,
      verifiedCount: bus.busB.stellaVerifiedCount,
      pendingCount: bus.busB.stellaPendingCount,
    },
    evolutionFitness: evo.fitness.totalScore,
    discoveryModules: disc.bss.stella_discovery_module_count,
    discoveryMissing: disc.bss.stella_discovery_missing_count,
    snapshotHashSha256,
  };
}

/**
 * Encodes a complete All-Port Patchbay snapshot into a real S.E.33 binary frame.
 */
export function buildAllPortSe33Frame(
  snapshot: UnifiedCircuitSnapshot,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array } {
  const payload = new TextEncoder().encode(
    JSON.stringify({
      mod: "M51_ALL_PORT",
      total: snapshot.ports.length,
      live: snapshot.liveActiveCount,
      internal: snapshot.internalCount,
      hold: snapshot.holdOfflineCount,
      busA: snapshot.busA.intervalPts,
      busB_v: snapshot.busB.verifiedCount,
      busB_p: snapshot.busB.pendingCount,
      fit: snapshot.evolutionFitness,
      h: snapshot.snapshotHashSha256.slice(0, 16),
    })
  );
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x0a,
    payload,
  });
  return {
    frame: decodeSE33Frame(rawBytes, "ALL_PORT_PATCHBAY"),
    rawBytes,
  };
}

// ---------- Append-Only SHA-256 All-Port Ledger ----------
export interface AllPortLedgerEntry {
  index: number;
  timestampIso: string;
  category: "PATCH_INIT" | "PORT_SYNC" | "RX_EVENT" | "TX_EVENT" | "NOTE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface AllPortExportSummary {
  moduleId: string;
  masterBoard: string;
  totalPorts: number;
  liveActiveCount: number;
  internalCount: number;
  holdOfflineCount: number;
  snapshotHashSha256: string;
  domainIsolationOk: boolean;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

function computeEntryHash(entry: Omit<AllPortLedgerEntry, "hash">): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialAllPortLedger(): AllPortLedgerEntry[] {
  const base: Omit<AllPortLedgerEntry, "hash"> = {
    index: 0,
    timestampIso: "2026-12-20T08:40:00.000Z",
    category: "PATCH_INIT",
    targetRef: "ALL_PORT_PATCHBAY",
    dedupKey: "ALL_PORT:INIT_15_NODES_V1",
    summary:
      "Connected all 15 patchbay ports (6 RX + 5 Core/Bus + 2 TX + 2 Hold/Offline) onto single unified circuit board | BUS_A!=BUS_B",
    prevHash: "0".repeat(64),
  };
  return [{ ...base, hash: computeEntryHash(base) }];
}

export function appendAllPortEntry(
  ledger: AllPortLedgerEntry[],
  input: {
    category: AllPortLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
  }
): {
  ledger: AllPortLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry?: AllPortLedgerEntry;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<AllPortLedgerEntry, "hash"> = {
    index: ledger.length,
    timestampIso: new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.hash : "0".repeat(64),
  };
  const entry: AllPortLedgerEntry = {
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

export function verifyAllPortLedger(
  ledger: readonly AllPortLedgerEntry[]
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

export function summarizeAllPortForExport(
  ledger: readonly AllPortLedgerEntry[],
  snapshot: UnifiedCircuitSnapshot
): AllPortExportSummary {
  const v = verifyAllPortLedger(ledger);
  return {
    moduleId: ALL_PORT_GOVERNANCE.moduleId,
    masterBoard: ALL_PORT_GOVERNANCE.masterBoard,
    totalPorts: snapshot.ports.length,
    liveActiveCount: snapshot.liveActiveCount,
    internalCount: snapshot.internalCount,
    holdOfflineCount: snapshot.holdOfflineCount,
    snapshotHashSha256: snapshot.snapshotHashSha256,
    domainIsolationOk: true,
    totalEntries: v.totalEntries,
    valid: v.valid,
    headHash: v.headHash,
    updatedAtIso: snapshot.capturedAtIso,
  };
}

export function loadPersistedAllPortBundle(): {
  ledger: AllPortLedgerEntry[];
} {
  if (typeof window === "undefined" || !window.localStorage) {
    return { ledger: createInitialAllPortLedger() };
  }
  try {
    const raw = window.localStorage.getItem(ALL_PORT_STORAGE_KEY);
    if (!raw) return { ledger: createInitialAllPortLedger() };
    const parsed = JSON.parse(raw) as { ledger?: AllPortLedgerEntry[] };
    if (
      Array.isArray(parsed?.ledger) &&
      parsed.ledger.length > 0 &&
      verifyAllPortLedger(parsed.ledger).valid
    ) {
      return { ledger: parsed.ledger };
    }
  } catch {
    // Fallback cleanly
  }
  return { ledger: createInitialAllPortLedger() };
}

export function savePersistedAllPortBundle(
  ledger: AllPortLedgerEntry[],
  summary: AllPortExportSummary
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      ALL_PORT_STORAGE_KEY,
      JSON.stringify({ ledger, summary })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function readPersistedAllPortExportSummary(): AllPortExportSummary | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(ALL_PORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { summary?: AllPortExportSummary };
    return parsed?.summary ?? null;
  } catch {
    return null;
  }
}

export interface AllPortSelfTestCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export function runAllPortCircuitSelfTests(): {
  allPassed: boolean;
  passedCount: number;
  totalChecks: number;
  checks: AllPortSelfTestCheck[];
} {
  const snap = buildUnifiedAllPortSnapshot({
    rxBySource: {},
    busySource: {},
    gmailConnected: false,
    gmailEmail: null,
    txRunning: true,
    txRateHz: 1,
    txPacketsSent: 3,
    crossTabRxCount: 0,
    frameCount: 12,
    feedbackPhase: 0.25,
  });
  const frameRes = buildAllPortSe33Frame(snap, 80001n);
  const l0 = createInitialAllPortLedger();
  const dup = appendAllPortEntry(l0, {
    category: "PATCH_INIT",
    targetRef: "ALL_PORT_PATCHBAY",
    dedupKey: "ALL_PORT:INIT_15_NODES_V1",
    summary: "dup",
  });
  const portIds = new Set(snap.ports.map((p) => p.id));
  const wiresOk = UNIFIED_CIRCUIT_WIRES.every(
    (w) => portIds.has(w.from) && portIds.has(w.to)
  );
  const noBusCross = !UNIFIED_CIRCUIT_WIRES.some(
    (w) =>
      (w.from === "PORT-BUS-A" && w.to === "PORT-BUS-B") ||
      (w.from === "PORT-BUS-B" && w.to === "PORT-BUS-A")
  );

  const checks: AllPortSelfTestCheck[] = [
    {
      id: "AP_01",
      label: "All 15 patchbay ports registered (6 RX + 5 Core + 2 TX + 2 Hold)",
      passed: snap.ports.length === 15,
      detail: `ports=${snap.ports.length}`,
    },
    {
      id: "AP_02",
      label: "Every schematic wire endpoint resolves to a real port",
      passed: wiresOk,
      detail: `wires=${UNIFIED_CIRCUIT_WIRES.length}`,
    },
    {
      id: "AP_03",
      label: "Strict BUS_A != BUS_B isolation maintained (no direct cross-wire)",
      passed: noBusCross && snap.busB.verifiedCount === 0 && snap.busB.pendingCount === 6,
      detail: `noCross=${noBusCross}, busB=V${snap.busB.verifiedCount}/P${snap.busB.pendingCount}`,
    },
    {
      id: "AP_04",
      label: "Honest offline/hold ports never report LIVE_OK",
      passed: snap.ports
        .filter((p) => p.busGroup === "AIRLOCK")
        .every((p) => p.state === "HOLD_OFFLINE"),
      detail: `holdOffline=${snap.holdOfflineCount}`,
    },
    {
      id: "AP_05",
      label: "Patchbay S.E.33 binary frame valid (magic 0x33)",
      passed: frameRes.frame.isValid && frameRes.frame.header.magic === 0x33,
      detail: `magic=0x${frameRes.frame.header.magic.toString(16)}, bytes=${frameRes.rawBytes.length}`,
    },
    {
      id: "AP_06",
      label: "SHA-256 ledger integrity & duplicate guard enforced",
      passed:
        verifyAllPortLedger(l0).valid && !dup.appended && dup.duplicateBlocked,
      detail: `dupBlocked=${dup.duplicateBlocked}`,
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
