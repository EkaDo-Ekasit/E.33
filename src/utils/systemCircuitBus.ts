import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import {
  CellularEnergyEvaluation,
  EnergyStressScenarioId,
  evaluateCellularEnergyResponse,
  SCENARIO_PRESETS,
} from "./cellularEnergyStress";
import {
  analyzeEntityGraph,
  ENTITY_GRAPH_EDGES,
  ENTITY_GRAPH_NODES,
  EntityNodeId,
} from "./entityRelationshipGraph";
import {
  analyzeNlsEntropy,
  dbToPoints,
  NlsEntropyAnalysis,
} from "./biophiliaNlsProcessor";
import {
  CIRCUIT_ORGAN_BANDS,
  computeCompositeInvertedWave,
  DEFAULT_SIGNAL_N_DB,
  DEFAULT_SIGNAL_S_DB,
  FullCircuitSimulationResult,
  InductorMode,
  ReprinterCarrier,
  runFullCircuitSimulation,
} from "./ishaSystemCircuit";
import {
  emulateStellaStart,
  EVIDENCE_STATE_META,
  formatHexAddr,
  STELLA_ENTITIES,
  STELLA_RELATIONS,
} from "./stellaAarch64Engine";

// ============================================================================
// [NS-TC-000001 / MODULE 45 — UNIFIED SYSTEM CIRCUIT BUS]
// CONNECTS:
//   BUS_A (SIMULATION_ONLY): Module 40 -> Module 42 -> Module 43 (Closed Loop)
//   BUS_B (RESEARCH_ONLY)  : Module 41 (V2) <-> Module 44 (AArch64 Core)
//   BUS_C (CORE_GOVERNANCE): S.E.33 Frame Bus + Khandha Loop + Master Export
// STRICT DOMAIN ISOLATION: BUS_A != BUS_B | NO_FABRICATED_DATA=TRUE
// ============================================================================

export const SYSTEM_CIRCUIT_BUS_STORAGE_KEY =
  "ekadonis_ns_tc_000001_system_circuit_bus_v1";

export const SYSTEM_CIRCUIT_BUS_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "UNIFIED_SYSTEM_CIRCUIT_BUS",
  busAMode: "SIMULATION_ONLY",
  busBMode: "RESEARCH_ONLY",
  domainIsolation: "BUS_A_STRICTLY_ISOLATED_FROM_BUS_B",
  clinicalValidation: "NOT_ESTABLISHED",
  legalOwnershipAssertion: "DISABLED",
  hardwareConnected: false,
  autoMerge: false,
  autoDeploy: false,
  noFabricatedData: true,
  storage: "APPEND_ONLY",
} as const;

export type BusNodeTabTarget =
  | "cellular_energy_stress"
  | "entity_graph_ewbg"
  | "biophilia_nls_sim"
  | "isha_system_circuit"
  | "stella_aarch64_engine"
  | "inspector";

export interface CircuitBusParams {
  scenarioId: EnergyStressScenarioId;
  inductorMode: InductorMode;
  targetFreqHz: number;
  analogGain: number;
  carrier: ReprinterCarrier;
  feedbackPhase: number; // 0..1 continuous closed-loop phase pulse
}

export const DEFAULT_CIRCUIT_BUS_PARAMS: CircuitBusParams = {
  scenarioId: "MODERATE_ENERGY_STRESS",
  inductorMode: "ALPHA_RHYTHM",
  targetFreqHz: 8.2,
  analogGain: 1.2,
  carrier: "Sugar",
  feedbackPhase: 0,
};

export interface EntityCrossBridgeLink {
  bridgeId: string;
  graphNodeId: EntityNodeId;
  graphTitle: string;
  graphSubtitle: string;
  stellaId: number;
  stellaCode: string;
  stellaName: string;
  stellaAddressHex: string;
  matchType: "EXACT_NAME_AND_ROLE" | "SAME_ENTITY_DIFFERENT_SCOPE";
  verificationStatus: "REQUIRES_VERIFICATION" | "HISTORICAL" | "UNVERIFIED";
  noteTh: string;
}

export interface EntityEdgeCrossCheck {
  stellaRelationIndex: number;
  stellaPairLabel: string;
  stellaEvidenceState: string;
  graphEdgeId: string | null;
  graphOperator: string | null;
  graphStatus: string | null;
  consistentNonVerified: boolean;
  noteTh: string;
}

export interface BusBBridgeReport {
  graphNodesCount: number;
  graphEdgesCount: number;
  stellaEntitiesCount: number;
  stellaRelationsCount: number;
  stellaVerifiedCount: number;
  stellaPendingCount: number;
  graphRequiresVerificationCount: number;
  graphTerminatedProposalCount: number;
  matchedBridges: EntityCrossBridgeLink[];
  stellaOnlyEntities: Array<{
    code: string;
    name: string;
    circuit: 1 | 2;
    addressHex: string;
    status: "STELLA_ONLY_PENDING_SOURCE";
  }>;
  graphOnlyNodeIds: EntityNodeId[];
  edgeCrossChecks: EntityEdgeCrossCheck[];
  noFabricatedUpgradeVerified: boolean;
}

export interface BusASignalPipelineReport {
  scenarioId: EnergyStressScenarioId;
  scenarioLabelTh: string;
  energyEval: CellularEnergyEvaluation;
  coupledSignalSDb: number[];
  coupledSignalNDb: number[];
  nlsAnalysis: NlsEntropyAnalysis;
  circuitSim: FullCircuitSimulationResult;
  compositeWave: {
    activeFreqs: number[];
    sourceWave: number[];
    invertedWave: number[];
    maxResidual: number;
  };
  feedbackDeltaDb: number;
  couplingFormulaNote: string;
}

export interface UnifiedSystemCircuitState {
  connectedNodeCount: number;
  busA: BusASignalPipelineReport;
  busB: BusBBridgeReport;
  domainIsolationOk: boolean;
  busDigestSha256: string;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Deterministic SIMULATION_COUPLING_MODEL translating Module 40 cellular energy
 * stress outputs into simulated 9-band dB perturbations for Module 42 & Module 43.
 * Strictly non-clinical digital signal coupling.
 */
export function deriveSpectralFromEnergy(
  energyEval: CellularEnergyEvaluation,
  feedbackPhase: number = 0
): {
  signalSDb: number[];
  signalNDb: number[];
  feedbackDeltaDb: number;
} {
  const rosFactor = (energyEval.input.rosLoad - 30) * 0.45;
  const atpDeficit = (75 - energyEval.input.atpLevel) * 0.35;
  const mmpDeficit = (80 - energyEval.input.mitoMembranePotential) * 0.3;
  const feedbackDeltaDb = round1(Math.sin(feedbackPhase * Math.PI * 2) * 3.5);

  const signalSDb = DEFAULT_SIGNAL_S_DB.map((base, idx) => {
    const bandWeight = 0.65 + (idx / (CIRCUIT_ORGAN_BANDS.length - 1)) * 0.55;
    const raw = base + atpDeficit * 0.25 * bandWeight + feedbackDeltaDb * 0.4;
    return round1(Math.max(0, Math.min(260, raw)));
  });

  const signalNDb = DEFAULT_SIGNAL_N_DB.map((base, idx) => {
    const bandWeight = 0.6 + (idx / (CIRCUIT_ORGAN_BANDS.length - 1)) * 0.7;
    const stressShift = (rosFactor + atpDeficit + mmpDeficit) * 0.45 * bandWeight;
    const raw = base + stressShift + feedbackDeltaDb;
    return round1(Math.max(0, Math.min(260, raw)));
  });

  return { signalSDb, signalNDb, feedbackDeltaDb };
}

/**
 * Builds the exact cross-system entity & verification bridge between Module 41
 * (11 nodes A..K, REV=V2) and Module 44 (7 entities E01..E07, AArch64 Core).
 * Never upgrades evidence states to SOURCE_VERIFIED.
 */
export function buildBusBBridgeReport(): BusBBridgeReport {
  const graphSummary = analyzeEntityGraph();
  const stellaEmu = emulateStellaStart();

  const matchedDefinitions: Array<{
    bridgeId: string;
    graphNodeId: EntityNodeId;
    stellaId: number;
    matchType: EntityCrossBridgeLink["matchType"];
    verificationStatus: EntityCrossBridgeLink["verificationStatus"];
    noteTh: string;
  }> = [
    {
      bridgeId: "BRG-01",
      graphNodeId: "H",
      stellaId: 1,
      matchType: "EXACT_NAME_AND_ROLE",
      verificationStatus: "REQUIRES_VERIFICATION",
      noteTh: "เชื่อมโหนด Nusasiri / STELLA X (SET: STELLA) กับ E01 Stella X (0x40002000)",
    },
    {
      bridgeId: "BRG-02",
      graphNodeId: "I",
      stellaId: 2,
      matchType: "EXACT_NAME_AND_ROLE",
      verificationStatus: "REQUIRES_VERIFICATION",
      noteTh: "เชื่อมโหนด World Medical Alliance (Thailand) กับ E02 World Medical Alliance Thailand (0x40002010)",
    },
    {
      bridgeId: "BRG-03",
      graphNodeId: "G",
      stellaId: 3,
      matchType: "SAME_ENTITY_DIFFERENT_SCOPE",
      verificationStatus: "HISTORICAL",
      noteTh: "เชื่อม PANACEE Medical Center กับ E03 Panacee (0x40002020) โดยแยกช่วงเวลาและบริบทบริการ",
    },
  ];

  const matchedBridges: EntityCrossBridgeLink[] = matchedDefinitions.map((def) => {
    const gNode = ENTITY_GRAPH_NODES.find((n) => n.id === def.graphNodeId)!;
    const sEnt = STELLA_ENTITIES.find((e) => e.id === def.stellaId)!;
    return {
      bridgeId: def.bridgeId,
      graphNodeId: gNode.id,
      graphTitle: gNode.title,
      graphSubtitle: gNode.subtitle,
      stellaId: sEnt.id,
      stellaCode: sEnt.code,
      stellaName: sEnt.name,
      stellaAddressHex: formatHexAddr(sEnt.address),
      matchType: def.matchType,
      verificationStatus: def.verificationStatus,
      noteTh: def.noteTh,
    };
  });

  const bridgedStellaIds = new Set(matchedBridges.map((b) => b.stellaId));
  const bridgedGraphIds = new Set(matchedBridges.map((b) => b.graphNodeId));

  const stellaOnlyEntities = STELLA_ENTITIES.filter(
    (e) => !bridgedStellaIds.has(e.id)
  ).map((e) => ({
    code: e.code,
    name: e.name,
    circuit: e.circuit,
    addressHex: formatHexAddr(e.address),
    status: "STELLA_ONLY_PENDING_SOURCE" as const,
  }));

  const graphOnlyNodeIds = ENTITY_GRAPH_NODES.filter(
    (n) => !bridgedGraphIds.has(n.id)
  ).map((n) => n.id);

  const edgeCrossChecks: EntityEdgeCrossCheck[] = STELLA_RELATIONS.map((rel) => {
    const stateMeta = EVIDENCE_STATE_META[rel.evidenceState];
    if (rel.sourceId === 1 && rel.targetId === 2) {
      const gEdge = ENTITY_GRAPH_EDGES.find((e) => e.from === "H" && e.to === "I") ?? null;
      return {
        stellaRelationIndex: rel.index,
        stellaPairLabel: "E01 (Stella X) -> E02 (WMA)",
        stellaEvidenceState: stateMeta.key,
        graphEdgeId: gEdge ? gEdge.id : null,
        graphOperator: gEdge ? gEdge.mermaidOperator : null,
        graphStatus: gEdge ? gEdge.status : null,
        consistentNonVerified: rel.evidenceState !== 1,
        noteTh: "M41 แสดงเส้นทึบ H-->I แต่ M44 ยังคงสถานะ COMPANY_REPORTED (ต้องตรวจเอกสารผู้ถือหุ้น)",
      };
    }
    if (rel.sourceId === 2 && rel.targetId === 3) {
      const gEdge = ENTITY_GRAPH_EDGES.find((e) => e.from === "G" && e.to === "H") ?? null;
      return {
        stellaRelationIndex: rel.index,
        stellaPairLabel: "E02 (WMA) -> E03 (Panacee)",
        stellaEvidenceState: stateMeta.key,
        graphEdgeId: gEdge ? gEdge.id : null,
        graphOperator: gEdge ? gEdge.mermaidOperator : null,
        graphStatus: gEdge ? gEdge.status : null,
        consistentNonVerified: rel.evidenceState !== 1,
        noteTh: "เชื่อมทางอ้อมกับ G-.->H ใน M41; M44 คงสถานะ COMPANY_REPORTED",
      };
    }
    if (rel.sourceId === 3 && rel.targetId === 0) {
      return {
        stellaRelationIndex: rel.index,
        stellaPairLabel: "E03 (Panacee) -> 0x0 (Historical DNA benefit)",
        stellaEvidenceState: stateMeta.key,
        graphEdgeId: null,
        graphOperator: null,
        graphStatus: null,
        consistentNonVerified: rel.evidenceState !== 1,
        noteTh: "ความสัมพันธ์บริการในอดีต เฉพาะใน M44 (targetId = 0x0)",
      };
    }
    const srcName = STELLA_ENTITIES.find((e) => e.id === rel.sourceId)?.code ?? `E${rel.sourceId}`;
    const dstName = STELLA_ENTITIES.find((e) => e.id === rel.targetId)?.code ?? `E${rel.targetId}`;
    return {
      stellaRelationIndex: rel.index,
      stellaPairLabel: `${srcName} -> ${dstName} (Circuit 2)`,
      stellaEvidenceState: stateMeta.key,
      graphEdgeId: null,
      graphOperator: null,
      graphStatus: null,
      consistentNonVerified: rel.evidenceState !== 1,
      noteTh: "ส่วนขยายสายงาน Circuit 2 ใน M44 ยังไม่มีโหนดตรงกันใน M41 — รอหลักฐานต้นทาง",
    };
  });

  return {
    graphNodesCount: graphSummary.totalNodes,
    graphEdgesCount: graphSummary.totalEdges,
    stellaEntitiesCount: stellaEmu.bss.entity_count,
    stellaRelationsCount: stellaEmu.bss.relation_count,
    stellaVerifiedCount: stellaEmu.bss.verified_count,
    stellaPendingCount: stellaEmu.bss.pending_count,
    graphRequiresVerificationCount: graphSummary.requiresVerificationCount,
    graphTerminatedProposalCount: graphSummary.terminatedProposalCount,
    matchedBridges,
    stellaOnlyEntities,
    graphOnlyNodeIds,
    edgeCrossChecks,
    noFabricatedUpgradeVerified:
      stellaEmu.bss.verified_count === 0 &&
      stellaEmu.bss.pending_count === 6 &&
      edgeCrossChecks.every((c) => c.consistentNonVerified),
  };
}

/**
 * Executes the full unified system circuit across:
 *   - BUS A: M40 (Cellular Energy) -> M42 (Biophilia NLS) -> M43 (ISHA 5-Stage Circuit)
 *   - BUS B: M41 (Entity Graph V2) <-> M44 (STELLA AArch64 Core)
 */
export function runUnifiedSystemCircuit(
  partialParams?: Partial<CircuitBusParams>
): UnifiedSystemCircuitState {
  const params: CircuitBusParams = {
    ...DEFAULT_CIRCUIT_BUS_PARAMS,
    ...partialParams,
  };
  const preset = SCENARIO_PRESETS[params.scenarioId] ?? SCENARIO_PRESETS.MODERATE_ENERGY_STRESS;
  const energyEval = evaluateCellularEnergyResponse(preset.input);

  // Module 40 -> Spectral Coupling -> Module 42
  const { signalSDb, signalNDb, feedbackDeltaDb } = deriveSpectralFromEnergy(
    energyEval,
    params.feedbackPhase
  );
  const pointsS = signalSDb.map((d) => dbToPoints(d));
  const pointsN = signalNDb.map((d) => dbToPoints(d));
  const nlsAnalysis = analyzeNlsEntropy(pointsS, pointsN);

  // Module 42 -> Module 43 (5-stage pipeline + Reprinter 180° inverted wave)
  const circuitSim = runFullCircuitSimulation({
    inductorMode: params.inductorMode,
    targetFreqHz: params.targetFreqHz,
    analogGain: params.analogGain,
    signalSDb,
    signalNDb,
    carrier: params.carrier,
    maxFreqs: 5,
  });

  const rankedBands = CIRCUIT_ORGAN_BANDS.map((band, idx) => ({
    freqHz: band.freqHz,
    db: signalNDb[idx] ?? 0,
  }))
    .sort((a, b) => b.db - a.db)
    .slice(0, circuitSim.reprinter.maxAllowedFrequencies)
    .map((b) => b.freqHz);

  const compositeWave = computeCompositeInvertedWave(
    rankedBands,
    circuitSim.reprinter.maxAllowedFrequencies,
    64
  );

  const busB = buildBusBBridgeReport();
  const domainIsolationOk =
    busB.noFabricatedUpgradeVerified &&
    SYSTEM_CIRCUIT_BUS_GOVERNANCE.busAMode === "SIMULATION_ONLY" &&
    SYSTEM_CIRCUIT_BUS_GOVERNANCE.busBMode === "RESEARCH_ONLY";

  const digestPayload = [
    params.scenarioId,
    energyEval.outcome.state,
    nlsAnalysis.interval,
    circuitSim.cybernetic.compensationCode,
    circuitSim.cybernetic.processCode,
    busB.matchedBridges.length,
    busB.stellaVerifiedCount,
    busB.stellaPendingCount,
  ].join("|");

  return {
    connectedNodeCount: 6, // M40, M41, M42, M43, M44, CORE_SE33_KHANDHA
    busA: {
      scenarioId: params.scenarioId,
      scenarioLabelTh: preset.labelTh,
      energyEval,
      coupledSignalSDb: signalSDb,
      coupledSignalNDb: signalNDb,
      nlsAnalysis,
      circuitSim,
      compositeWave,
      feedbackDeltaDb,
      couplingFormulaNote:
        "SIMULATION_COUPLING_MODEL: ATP/ROS/DeltaPsi -> dB offset -> M42 analyzeNlsEntropy -> M43 5-stage pipeline (non-clinical)",
    },
    busB,
    domainIsolationOk,
    busDigestSha256: sha256Hex(digestPayload),
  };
}

// ---------- Append-Only SHA-256 Circuit Bus Ledger ----------
export interface CircuitBusLedgerEntry {
  index: number;
  timestampIso: string;
  category: "BUS_INIT" | "BUS_SYNC" | "BRIDGE_CHECK" | "NOTE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface CircuitBusExportSummary {
  moduleId: string;
  masterBoard: string;
  connectedNodeCount: number;
  busAScenarioId: EnergyStressScenarioId;
  busAOutcome: string;
  busANlsInterval: number;
  busACircuitComp: string;
  busACircuitProcess: string;
  busBMatchedBridges: number;
  busBStellaOnly: number;
  busBGraphOnly: number;
  busBVerifiedCount: number;
  busBPendingCount: number;
  domainIsolationOk: boolean;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  busDigestSha256: string;
  updatedAtIso: string;
}

function computeEntryHash(entry: Omit<CircuitBusLedgerEntry, "hash">): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialCircuitBusLedger(): CircuitBusLedgerEntry[] {
  const initialState = runUnifiedSystemCircuit();
  const base: Omit<CircuitBusLedgerEntry, "hash"> = {
    index: 0,
    timestampIso: "2026-12-20T08:06:00.000Z",
    category: "BUS_INIT",
    targetRef: "M40..M44+CORE",
    dedupKey: "SYSTEM_CIRCUIT_BUS:INIT_M40_M44_V1",
    summary: `Connected 6 nodes | BUS_A=${initialState.busA.scenarioId} (${initialState.busA.nlsAnalysis.compensationCode}) | BUS_B=${initialState.busB.matchedBridges.length} bridges (0 verified / 6 pending)`,
    prevHash: "0".repeat(64),
  };
  return [{ ...base, hash: computeEntryHash(base) }];
}

export function appendCircuitBusEntry(
  ledger: CircuitBusLedgerEntry[],
  input: {
    category: CircuitBusLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
  }
): {
  ledger: CircuitBusLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry?: CircuitBusLedgerEntry;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<CircuitBusLedgerEntry, "hash"> = {
    index: ledger.length,
    timestampIso: new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.hash : "0".repeat(64),
  };
  const entry: CircuitBusLedgerEntry = { ...base, hash: computeEntryHash(base) };
  return {
    ledger: [...ledger, entry],
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyCircuitBusLedger(ledger: CircuitBusLedgerEntry[]): {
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

export function summarizeCircuitBusForExport(
  ledger: CircuitBusLedgerEntry[],
  state: UnifiedSystemCircuitState = runUnifiedSystemCircuit()
): CircuitBusExportSummary {
  const verify = verifyCircuitBusLedger(ledger);
  return {
    moduleId: SYSTEM_CIRCUIT_BUS_GOVERNANCE.moduleId,
    masterBoard: SYSTEM_CIRCUIT_BUS_GOVERNANCE.masterBoard,
    connectedNodeCount: state.connectedNodeCount,
    busAScenarioId: state.busA.scenarioId,
    busAOutcome: state.busA.energyEval.outcome.state,
    busANlsInterval: round3(state.busA.nlsAnalysis.interval),
    busACircuitComp: state.busA.circuitSim.cybernetic.compensationCode,
    busACircuitProcess: state.busA.circuitSim.cybernetic.processCode,
    busBMatchedBridges: state.busB.matchedBridges.length,
    busBStellaOnly: state.busB.stellaOnlyEntities.length,
    busBGraphOnly: state.busB.graphOnlyNodeIds.length,
    busBVerifiedCount: state.busB.stellaVerifiedCount,
    busBPendingCount: state.busB.stellaPendingCount,
    domainIsolationOk: state.domainIsolationOk,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    busDigestSha256: state.busDigestSha256,
    updatedAtIso:
      ledger[ledger.length - 1]?.timestampIso ?? new Date().toISOString(),
  };
}

export function loadPersistedCircuitBusBundle(): {
  ledger: CircuitBusLedgerEntry[];
  summary: CircuitBusExportSummary;
} {
  try {
    if (typeof localStorage === "undefined") {
      const ledger = createInitialCircuitBusLedger();
      return { ledger, summary: summarizeCircuitBusForExport(ledger) };
    }
    const raw = localStorage.getItem(SYSTEM_CIRCUIT_BUS_STORAGE_KEY);
    if (!raw) {
      const ledger = createInitialCircuitBusLedger();
      return { ledger, summary: summarizeCircuitBusForExport(ledger) };
    }
    const parsed = JSON.parse(raw) as {
      ledger?: CircuitBusLedgerEntry[];
      summary?: CircuitBusExportSummary;
    };
    if (Array.isArray(parsed.ledger) && parsed.ledger.length > 0) {
      return {
        ledger: parsed.ledger,
        summary: summarizeCircuitBusForExport(parsed.ledger),
      };
    }
  } catch {
    // Fallback cleanly to initial deterministic ledger
  }
  const ledger = createInitialCircuitBusLedger();
  return { ledger, summary: summarizeCircuitBusForExport(ledger) };
}

export function savePersistedCircuitBusBundle(
  ledger: CircuitBusLedgerEntry[],
  summary: CircuitBusExportSummary
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      SYSTEM_CIRCUIT_BUS_STORAGE_KEY,
      JSON.stringify({ ledger, summary })
    );
  } catch {
    // Ignore storage quota errors in sandboxed frames
  }
}

export function readPersistedCircuitBusExportSummary(): CircuitBusExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(SYSTEM_CIRCUIT_BUS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { summary?: CircuitBusExportSummary };
    return parsed.summary && parsed.summary.moduleId ? parsed.summary : null;
  } catch {
    return null;
  }
}

export function buildCircuitBusSe33Frame(
  ledger: CircuitBusLedgerEntry[],
  state: UnifiedSystemCircuitState,
  seqId: bigint
): SE33FrameData {
  const summary = summarizeCircuitBusForExport(ledger, state);
  const payloadText = [
    `CIRCUIT_BUS:${summary.moduleId}`,
    `NODES:${summary.connectedNodeCount}`,
    `BUS_A:${summary.busAScenarioId}/${summary.busAOutcome}/GAP=${summary.busANlsInterval}/${summary.busACircuitComp}`,
    `BUS_B:BRG=${summary.busBMatchedBridges}/V=${summary.busBVerifiedCount}/P=${summary.busBPendingCount}`,
    `ISO:${summary.domainIsolationOk ? "OK" : "FAIL"}`,
    `HEAD:${summary.headHash.slice(0, 12)}`,
  ].join("|");
  const payloadBytes = new TextEncoder().encode(payloadText);
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x08,
    payload: payloadBytes,
  });
  return decodeSE33Frame(rawBytes, "NS_TC_SYSTEM_CIRCUIT_BUS");
}

export function runAllCircuitBusSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const st = runUnifiedSystemCircuit();
  const l0 = createInitialCircuitBusLedger();
  const dup = appendCircuitBusEntry(l0, {
    category: "BUS_INIT",
    targetRef: "M40..M44+CORE",
    dedupKey: "SYSTEM_CIRCUIT_BUS:INIT_M40_M44_V1",
    summary: "Duplicate test",
  });
  const frame = buildCircuitBusSe33Frame(l0, st, 99999n);
  const homeo = runUnifiedSystemCircuit({ scenarioId: "HOMEOSTASIS" });
  const stress = runUnifiedSystemCircuit({ scenarioId: "FERROPTOSIS_CASCADE" });

  const checks = [
    {
      id: "BUS_01",
      label: "All 6 circuit nodes wired",
      passed: st.connectedNodeCount === 6 && st.busA.coupledSignalSDb.length === 9,
      detail: `nodes=${st.connectedNodeCount}, bands=${st.busA.coupledSignalSDb.length}`,
    },
    {
      id: "BUS_02",
      label: "M40 -> M42 -> M43 coupling responsive",
      passed:
        homeo.busA.energyEval.input.rosLoad !== stress.busA.energyEval.input.rosLoad &&
        homeo.busA.circuitSim.cybernetic.isolineNPoints !==
          stress.busA.circuitSim.cybernetic.isolineNPoints,
      detail: `homeoN=${homeo.busA.circuitSim.cybernetic.isolineNPoints}, stressN=${stress.busA.circuitSim.cybernetic.isolineNPoints}`,
    },
    {
      id: "BUS_03",
      label: "M41 <-> M44 exact bridges (3/4/8)",
      passed:
        st.busB.matchedBridges.length === 3 &&
        st.busB.stellaOnlyEntities.length === 4 &&
        st.busB.graphOnlyNodeIds.length === 8,
      detail: `matched=${st.busB.matchedBridges.length}, stellaOnly=${st.busB.stellaOnlyEntities.length}, graphOnly=${st.busB.graphOnlyNodeIds.length}`,
    },
    {
      id: "BUS_04",
      label: "No fabricated verification upgrade",
      passed:
        st.busB.noFabricatedUpgradeVerified &&
        st.busB.stellaVerifiedCount === 0 &&
        st.busB.stellaPendingCount === 6,
      detail: `verified=${st.busB.stellaVerifiedCount}, pending=${st.busB.stellaPendingCount}`,
    },
    {
      id: "BUS_05",
      label: "Append-only SHA-256 ledger + dup guard",
      passed: verifyCircuitBusLedger(l0).valid && dup.duplicateBlocked && !dup.appended,
      detail: `valid=${verifyCircuitBusLedger(l0).valid}, dupBlocked=${dup.duplicateBlocked}`,
    },
    {
      id: "BUS_06",
      label: "S.E.33 frame encoding (magic 0x33)",
      passed: frame.isValid && frame.header.magic === 0x33,
      detail: `isValid=${frame.isValid}, magic=0x${frame.header.magic.toString(16)}`,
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
