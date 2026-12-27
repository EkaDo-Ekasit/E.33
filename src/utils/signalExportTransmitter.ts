import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import { scanForSecretDisclosure } from "./masterTimeCellPulsar";
import { runUnifiedSystemCircuit } from "./systemCircuitBus";
import {
  DEFAULT_EVOLUTION_PARAMS,
  evaluateEvolutionParams,
} from "./selfImprovementLoop";
import { emulateStellaDiscoveryScan } from "./stellaSelfDiscovery";
import { EXTERNAL_CIRCUIT_GOVERNANCE } from "./externalSystemCircuit";

// ============================================================================
// [NS-TC-000001 / MODULE 49 — LIVE SIGNAL EXPORT TRANSMITTER]
// MODE: LOCAL_CLIENT_BROADCAST_ONLY (S.E.33 Ring Buffer + BroadcastChannel + JSONL)
// HARDWARE_RF_TX=FALSE | CLOUD_WEBHOOK=DISABLED | SECRET_GUARD=ACTIVE
// AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE | NO_FAKE_TRANSMISSION=TRUE
// ============================================================================

export const SIGNAL_TX_STORAGE_KEY =
  "ekadonis_ns_tc_000001_signal_export_tx_v1";

export const SIGNAL_TX_BROADCAST_CHANNEL_NAME =
  "ekadonis_ns_tc_000001_signal_bus_v1";

export const SIGNAL_TX_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "LIVE_SIGNAL_EXPORT_TRANSMITTER",
  mode: "LOCAL_CLIENT_BROADCAST_ONLY",
  hardwareRfTx: false,
  cloudWebhookEnabled: false,
  secretLeakGuard: "ACTIVE",
  noFakeTransmission: true,
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export type SignalTxRateHz = 0.5 | 1 | 2 | 4;

export interface SignalExportPacket {
  packetSeq: number;
  timestampIso: string;
  rateHz: SignalTxRateHz;
  channelName: string;
  phase: number; // 0..1
  sampleValue: number; // -1..1 live oscilloscope value
  invertedSampleValue: number; // 180° inverted value
  busA: {
    scenarioId: string;
    isolineS: number;
    isolineN: number;
    intervalPts: number;
    compensationCode: string;
    feedbackDeltaDb: number;
  };
  busB: {
    matchedBridges: number;
    stellaVerifiedCount: number;
    stellaPendingCount: number;
  };
  m46Fitness: number;
  m47Modules: number;
  m47Missing: number;
  secretGuardClean: boolean;
  se33Valid: boolean;
  se33HexPreview: string;
  se33ByteLength: number;
  packetHashSha256: string;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join(" ");
}

/**
 * Generates one real, secret-scanned, S.E.33 binary-encoded export packet
 * multiplexing live telemetry from Modules 45, 46, 47, and 48.
 */
export function buildSignalExportPacket(params: {
  packetSeq: number;
  seqId: bigint;
  rateHz: SignalTxRateHz;
  phase: number;
  timestampIso?: string;
}): {
  packet: SignalExportPacket;
  frame: SE33FrameData;
  rawBytes: Uint8Array;
} {
  const timestampIso = params.timestampIso ?? new Date().toISOString();
  const phaseNorm = ((params.phase % 1) + 1) % 1;
  const bus = runUnifiedSystemCircuit({ feedbackPhase: phaseNorm });
  const evo = evaluateEvolutionParams({
    ...DEFAULT_EVOLUTION_PARAMS,
    feedbackPhase: phaseNorm,
  });
  const disc = emulateStellaDiscoveryScan();

  const sampleValue = round3(
    Math.sin(phaseNorm * Math.PI * 2) * 0.65 +
      Math.sin(phaseNorm * Math.PI * 4) * 0.25
  );
  const invertedSampleValue = round3(-sampleValue);

  const compactPayload = JSON.stringify({
    tx: params.packetSeq,
    m45: {
      s: bus.busA.nlsAnalysis.isolineS,
      n: bus.busA.nlsAnalysis.isolineN,
      gap: bus.busA.nlsAnalysis.interval,
      comp: bus.busA.nlsAnalysis.compensationCode,
      v: bus.busB.stellaVerifiedCount,
      p: bus.busB.stellaPendingCount,
    },
    m46: evo.fitness.totalScore,
    m47: {
      m: disc.bss.stella_discovery_module_count,
      miss: disc.bss.stella_discovery_missing_count,
    },
    hw: EXTERNAL_CIRCUIT_GOVERNANCE.hardwareConnected,
  });

  const secretFindings = scanForSecretDisclosure(compactPayload);
  const secretGuardClean = secretFindings.length === 0;

  const rawBytes = encodeSE33Frame({
    sequenceId: params.seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x08,
    payload: new TextEncoder().encode(compactPayload),
  });
  const frame = decodeSE33Frame(rawBytes, "NS_TC_SIGNAL_TX");

  const hexFull = bytesToHex(rawBytes);
  const se33HexPreview = hexFull.slice(0, 71); // First 24 bytes

  const packetHashSha256 = sha256Hex(
    `${params.packetSeq}|${timestampIso}|${sampleValue}|${bus.busDigestSha256}|${compactPayload}`
  );

  const packet: SignalExportPacket = {
    packetSeq: params.packetSeq,
    timestampIso,
    rateHz: params.rateHz,
    channelName: SIGNAL_TX_BROADCAST_CHANNEL_NAME,
    phase: round3(phaseNorm),
    sampleValue,
    invertedSampleValue,
    busA: {
      scenarioId: bus.busA.scenarioId,
      isolineS: bus.busA.nlsAnalysis.isolineS,
      isolineN: bus.busA.nlsAnalysis.isolineN,
      intervalPts: bus.busA.nlsAnalysis.interval,
      compensationCode: bus.busA.nlsAnalysis.compensationCode,
      feedbackDeltaDb: bus.busA.feedbackDeltaDb,
    },
    busB: {
      matchedBridges: bus.busB.matchedBridges.length,
      stellaVerifiedCount: bus.busB.stellaVerifiedCount,
      stellaPendingCount: bus.busB.stellaPendingCount,
    },
    m46Fitness: evo.fitness.totalScore,
    m47Modules: disc.bss.stella_discovery_module_count,
    m47Missing: disc.bss.stella_discovery_missing_count,
    secretGuardClean,
    se33Valid: frame.isValid && frame.header.magic === 0x33,
    se33HexPreview,
    se33ByteLength: rawBytes.length,
    packetHashSha256,
  };

  return { packet, frame, rawBytes };
}

export function serializePacketsToJsonl(
  packets: readonly SignalExportPacket[]
): string {
  return packets.map((p) => JSON.stringify(p)).join("\n");
}

// ---------- Append-Only SHA-256 Signal TX Audit Ledger ----------
export interface SignalTxLedgerEntry {
  index: number;
  timestampIso: string;
  category: "TX_INIT" | "TX_START" | "TX_PAUSE" | "TX_EXPORT" | "NOTE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface SignalTxExportSummary {
  moduleId: string;
  masterBoard: string;
  mode: string;
  txRunning: boolean;
  rateHz: SignalTxRateHz;
  packetsSent: number;
  channelName: string;
  lastPacketHash: string;
  hardwareRfTx: boolean;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

function computeEntryHash(entry: Omit<SignalTxLedgerEntry, "hash">): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialSignalTxLedger(): SignalTxLedgerEntry[] {
  const base: Omit<SignalTxLedgerEntry, "hash"> = {
    index: 0,
    timestampIso: "2026-12-20T08:31:00.000Z",
    category: "TX_INIT",
    targetRef: SIGNAL_TX_BROADCAST_CHANNEL_NAME,
    dedupKey: "SIGNAL_TX:INIT_LOCAL_BROADCAST_V1",
    summary: `Initialized local signal exporter (${SIGNAL_TX_BROADCAST_CHANNEL_NAME}) | HARDWARE_RF_TX=FALSE | SECRET_GUARD=ACTIVE`,
    prevHash: "0".repeat(64),
  };
  return [{ ...base, hash: computeEntryHash(base) }];
}

export function appendSignalTxEntry(
  ledger: SignalTxLedgerEntry[],
  input: {
    category: SignalTxLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
  }
): {
  ledger: SignalTxLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry?: SignalTxLedgerEntry;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<SignalTxLedgerEntry, "hash"> = {
    index: ledger.length,
    timestampIso: new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.hash : "0".repeat(64),
  };
  const entry: SignalTxLedgerEntry = { ...base, hash: computeEntryHash(base) };
  return {
    ledger: [...ledger, entry],
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifySignalTxLedger(ledger: SignalTxLedgerEntry[]): {
  valid: boolean;
  headHash: string;
  brokenAtIndex: number | null;
} {
  if (ledger.length === 0) {
    return { valid: false, headHash: "", brokenAtIndex: 0 };
  }
  let expectedPrev = "0".repeat(64);
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (e.index !== i || e.prevHash !== expectedPrev) {
      return { valid: false, headHash: e.hash, brokenAtIndex: i };
    }
    const { hash, ...rest } = e;
    if (computeEntryHash(rest) !== hash) {
      return { valid: false, headHash: hash, brokenAtIndex: i };
    }
    expectedPrev = hash;
  }
  return { valid: true, headHash: expectedPrev, brokenAtIndex: null };
}

export function summarizeSignalTxForExport(
  ledger: SignalTxLedgerEntry[],
  runtime?: {
    txRunning?: boolean;
    rateHz?: SignalTxRateHz;
    packetsSent?: number;
    lastPacketHash?: string;
  }
): SignalTxExportSummary {
  const verify = verifySignalTxLedger(ledger);
  return {
    moduleId: SIGNAL_TX_GOVERNANCE.moduleId,
    masterBoard: SIGNAL_TX_GOVERNANCE.masterBoard,
    mode: SIGNAL_TX_GOVERNANCE.mode,
    txRunning: runtime?.txRunning ?? true,
    rateHz: runtime?.rateHz ?? 1,
    packetsSent: runtime?.packetsSent ?? 0,
    channelName: SIGNAL_TX_BROADCAST_CHANNEL_NAME,
    lastPacketHash: runtime?.lastPacketHash ?? "0".repeat(64),
    hardwareRfTx: SIGNAL_TX_GOVERNANCE.hardwareRfTx,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso:
      ledger[ledger.length - 1]?.timestampIso ?? new Date().toISOString(),
  };
}

export function loadPersistedSignalTxBundle(): {
  ledger: SignalTxLedgerEntry[];
  summary: SignalTxExportSummary;
} {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(SIGNAL_TX_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          ledger?: SignalTxLedgerEntry[];
        };
        if (Array.isArray(parsed.ledger) && parsed.ledger.length > 0) {
          return {
            ledger: parsed.ledger,
            summary: summarizeSignalTxForExport(parsed.ledger),
          };
        }
      }
    }
  } catch {
    // Clean fallback
  }
  const ledger = createInitialSignalTxLedger();
  return { ledger, summary: summarizeSignalTxForExport(ledger) };
}

export function savePersistedSignalTxBundle(
  ledger: SignalTxLedgerEntry[],
  summary: SignalTxExportSummary
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      SIGNAL_TX_STORAGE_KEY,
      JSON.stringify({ ledger, summary })
    );
  } catch {
    // Ignore storage errors
  }
}

export function readPersistedSignalTxExportSummary(): SignalTxExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(SIGNAL_TX_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { summary?: SignalTxExportSummary };
    return parsed.summary && parsed.summary.moduleId ? parsed.summary : null;
  } catch {
    return null;
  }
}

export function runAllSignalTxSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const tx1 = buildSignalExportPacket({
    packetSeq: 1,
    seqId: 10005n,
    rateHz: 1,
    phase: 0.25,
    timestampIso: "2026-12-20T08:31:00.000Z",
  });
  const tx2 = buildSignalExportPacket({
    packetSeq: 2,
    seqId: 10006n,
    rateHz: 1,
    phase: 0.75,
    timestampIso: "2026-12-20T08:31:01.000Z",
  });
  const jsonl = serializePacketsToJsonl([tx1.packet, tx2.packet]);
  const l0 = createInitialSignalTxLedger();
  const dup = appendSignalTxEntry(l0, {
    category: "TX_INIT",
    targetRef: SIGNAL_TX_BROADCAST_CHANNEL_NAME,
    dedupKey: "SIGNAL_TX:INIT_LOCAL_BROADCAST_V1",
    summary: "Dup test",
  });

  const checks = [
    {
      id: "TX_01",
      label: "S.E.33 packet valid (magic 0x33)",
      passed:
        tx1.packet.se33Valid &&
        tx1.frame.isValid &&
        tx1.frame.header.magic === 0x33 &&
        tx1.rawBytes.length > 20,
      detail: `bytes=${tx1.rawBytes.length}, magic=0x${tx1.frame.header.magic.toString(16)}`,
    },
    {
      id: "TX_02",
      label: "180° phase inversion exact",
      passed:
        Math.abs(tx1.packet.sampleValue + tx1.packet.invertedSampleValue) < 1e-6 &&
        tx1.packet.sampleValue !== tx2.packet.sampleValue,
      detail: `s1=${tx1.packet.sampleValue}, inv1=${tx1.packet.invertedSampleValue}`,
    },
    {
      id: "TX_03",
      label: "Secret guard clean & BUS B unfabricated",
      passed:
        tx1.packet.secretGuardClean &&
        tx1.packet.busB.stellaVerifiedCount === 0 &&
        tx1.packet.busB.stellaPendingCount === 6 &&
        SIGNAL_TX_GOVERNANCE.hardwareRfTx === false,
      detail: `clean=${tx1.packet.secretGuardClean}, v=${tx1.packet.busB.stellaVerifiedCount}, p=${tx1.packet.busB.stellaPendingCount}`,
    },
    {
      id: "TX_04",
      label: "JSONL serialization round-trips 2 lines",
      passed: jsonl.split("\n").length === 2,
      detail: `lines=${jsonl.split("\n").length}`,
    },
    {
      id: "TX_05",
      label: "SHA-256 ledger valid & dup guard active",
      passed:
        verifySignalTxLedger(l0).valid && dup.duplicateBlocked && !dup.appended,
      detail: `valid=${verifySignalTxLedger(l0).valid}, dupBlocked=${dup.duplicateBlocked}`,
    },
    {
      id: "TX_06",
      label: "Multiplexes M45/M46/M47 telemetry",
      passed:
        tx1.packet.m47Modules === 7 &&
        tx1.packet.m47Missing === 0 &&
        tx1.packet.busB.matchedBridges === 3,
      detail: `m47=${tx1.packet.m47Modules}, bridges=${tx1.packet.busB.matchedBridges}`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
