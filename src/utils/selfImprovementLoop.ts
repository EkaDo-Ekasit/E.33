import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import {
  CIRCUIT_ORGAN_BANDS,
  InductorMode,
  ReprinterCarrier,
  VALID_REPRINTER_CARRIERS,
} from "./ishaSystemCircuit";
import {
  CircuitBusParams,
  DEFAULT_CIRCUIT_BUS_PARAMS,
  runUnifiedSystemCircuit,
  UnifiedSystemCircuitState,
} from "./systemCircuitBus";
import { analyzeNlsEntropy, dbToPoints } from "./biophiliaNlsProcessor";

// ============================================================================
// [NS-TC-000001 / MODULE 46 — CLOSED-LOOP SELF-IMPROVEMENT CIRCUIT]
// PIPELINE: OBSERVE -> DIAGNOSE -> HYPOTHESIZE -> EVALUATE/GATE -> COMMIT ↺
// MUTATION_SCOPE: BUS_A_SIM_PARAMS_ONLY | BUS_B_IMMUTABLE=TRUE
// AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE | AUTO_VERIFY_EVIDENCE=FALSE
// ============================================================================

export const SELF_IMPROVEMENT_STORAGE_KEY =
  "ekadonis_ns_tc_000001_self_improvement_loop_v1";

export const SELF_IMPROVEMENT_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "SELF_IMPROVEMENT_CLOSED_LOOP",
  mutationScope: "BUS_A_SIM_PARAMS_ONLY",
  busBImmutable: true,
  autoVerifyEvidence: false,
  autoMerge: false,
  autoDeploy: false,
  clinicalValidation: "NOT_ESTABLISHED",
  noFabricatedData: true,
  storage: "APPEND_ONLY",
  targetGapPts: 0.25,
} as const;

export type EvolutionStage =
  | "OBSERVE"
  | "DIAGNOSE"
  | "HYPOTHESIZE"
  | "EVALUATE_GATE"
  | "COMMIT";

export type EvolutionDecision = "ACCEPTED" | "REJECTED_REGRESSION" | "PENDING_APPROVAL" | "BASELINE";

export interface EvolutionParams extends CircuitBusParams {
  feedbackBiasDb: number; // -24..+24 dB simulation compensation offset (BUS A only)
}

export const DEFAULT_EVOLUTION_PARAMS: EvolutionParams = {
  ...DEFAULT_CIRCUIT_BUS_PARAMS,
  feedbackBiasDb: 0,
};

export interface FitnessBreakdown {
  totalScore: number; // 0..100
  signalBalanceScore: number; // 0..100 (weight 0.55)
  waveCancelScore: number; // 0..100 (weight 0.20)
  domainIsolationScore: number; // 0..100 (weight 0.15)
  governanceCoverageScore: number; // 0..100 (weight 0.10)
  effectiveIntervalPts: number;
  compensationCode: "COMPENSATED" | "DECOMPENSATED";
  maxWaveResidual: number;
  diagnosticsTh: string[];
}

export interface EvolutionCandidate {
  id: string;
  generation: number;
  strategy: string;
  params: EvolutionParams;
  baselineFitness: FitnessBreakdown;
  candidateFitness: FitnessBreakdown;
  deltaScore: number;
  passesNonRegression: boolean;
  passesGovernanceLock: boolean;
  busState: UnifiedSystemCircuitState;
  rationaleTh: string;
}

export interface EvolutionHistoryPoint {
  generation: number;
  fitness: number;
  intervalPts: number;
  decision: EvolutionDecision;
  strategy: string;
}

export interface EvolutionLedgerEntry {
  index: number;
  generation: number;
  timestampIso: string;
  category: "EVO_INIT" | "EVO_ACCEPT" | "EVO_REJECT" | "EVO_MANUAL" | "NOTE";
  decision: EvolutionDecision;
  fitnessScore: number;
  deltaScore: number;
  intervalPts: number;
  dedupKey: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface EvolutionExportSummary {
  moduleId: string;
  masterBoard: string;
  generation: number;
  currentFitness: number;
  baselineFitness: number;
  totalGain: number;
  effectiveIntervalPts: number;
  compensationCode: string;
  acceptedCount: number;
  rejectedCount: number;
  busBImmutableOk: boolean;
  stellaVerifiedCount: number;
  stellaPendingCount: number;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Evaluates a candidate EvolutionParams set against the real Module 45 bus,
 * applying `feedbackBiasDb` strictly to BUS A simulated signal N before re-scoring
 * Module 42 entropy gap. Never modifies BUS B verification records.
 */
export function evaluateEvolutionParams(params: EvolutionParams): {
  fitness: FitnessBreakdown;
  busState: UnifiedSystemCircuitState;
} {
  const safeBias = clamp(Number.isFinite(params.feedbackBiasDb) ? params.feedbackBiasDb : 0, -24, 24);
  const safeParams: EvolutionParams = {
    ...params,
    analogGain: clamp(Number.isFinite(params.analogGain) ? params.analogGain : 1.2, 0.4, 2.4),
    feedbackBiasDb: round2(safeBias),
  };

  const busState = runUnifiedSystemCircuit({
    scenarioId: safeParams.scenarioId,
    inductorMode: safeParams.inductorMode,
    targetFreqHz: safeParams.targetFreqHz,
    analogGain: safeParams.analogGain,
    carrier: safeParams.carrier,
    feedbackPhase: safeParams.feedbackPhase,
  });

  // Apply BUS A closed-loop bias offset to simulated signal N (clamped 0..260 dB)
  const biasedNDb = busState.busA.coupledSignalNDb.map((d) =>
    clamp(d + safeParams.feedbackBiasDb, 0, 260)
  );
  const biasedAnalysis = analyzeNlsEntropy(
    busState.busA.coupledSignalSDb.map((d) => dbToPoints(d)),
    biasedNDb.map((d) => dbToPoints(d))
  );

  // 1) Signal Balance Score: 100 when interval <= 0.05, smoothly drops as interval grows
  const gap = biasedAnalysis.interval;
  const signalBalanceScore = round2(
    clamp(100 - Math.max(0, gap - 0.02) * 58, 0, 100)
  );

  // 2) Wave Cancellation Score: 100 when residual is near 0
  const maxResidual = busState.busA.compositeWave.maxResidual;
  const waveCancelScore = round2(clamp(100 - maxResidual * 500, 0, 100));

  // 3) Strict Domain Isolation & Zero Fabrication Score
  const domainIsolationOk =
    busState.domainIsolationOk &&
    busState.busB.noFabricatedUpgradeVerified &&
    busState.busB.stellaVerifiedCount === 0 &&
    busState.busB.stellaPendingCount === 6;
  const domainIsolationScore = domainIsolationOk ? 100 : 0;

  // 4) Coverage Score (6 connected nodes, 3 matched bridges)
  const governanceCoverageScore =
    busState.connectedNodeCount === 6 && busState.busB.matchedBridges.length === 3
      ? 100
      : 50;

  const totalScore = round2(
    signalBalanceScore * 0.55 +
      waveCancelScore * 0.2 +
      domainIsolationScore * 0.15 +
      governanceCoverageScore * 0.1
  );

  const diagnosticsTh: string[] = [];
  if (gap >= SELF_IMPROVEMENT_GOVERNANCE.targetGapPts) {
    diagnosticsTh.push(
      `BUS A: ระยะห่างสัญญาณ S/N (${gap} pts) เกินเกณฑ์ชดเชย < 0.25 pts — แนะนำปรับ feedbackBiasDb`
    );
  } else {
    diagnosticsTh.push(
      `BUS A: สัญญาณอยู่ในช่วงชดเชยสมดุลแล้ว (${gap} pts < 0.25 pts)`
    );
  }
  if (busState.busB.stellaPendingCount > 0) {
    diagnosticsTh.push(
      `BUS B: พบ ${busState.busB.stellaPendingCount} ความสัมพันธ์รอหลักฐานต้นทาง (ล็อกห้ามระบบอัตโนมัติปรับสถานะเอง)`
    );
  }
  if (domainIsolationOk) {
    diagnosticsTh.push("GOVERNANCE: ยืนยันการแยกโดเมน BUS_A ≠ BUS_B และไม่สร้างข้อมูลเท็จ");
  }

  return {
    fitness: {
      totalScore,
      signalBalanceScore,
      waveCancelScore,
      domainIsolationScore,
      governanceCoverageScore,
      effectiveIntervalPts: round3(gap),
      compensationCode: biasedAnalysis.compensationCode,
      maxWaveResidual: maxResidual,
      diagnosticsTh,
    },
    busState,
  };
}

/**
 * Deterministic bounded self-tuning proposal generator.
 * Alternates between targeting the S/N gap (`feedbackBiasDb`), inductor tuning,
 * and analog gain calibration so evolution trajectories are reproducible and testable.
 */
export function proposeCandidateMutation(
  currentParams: EvolutionParams,
  nextGeneration: number
): EvolutionCandidate {
  const baseline = evaluateEvolutionParams(currentParams);
  const currentGap = baseline.fitness.effectiveIntervalPts;

  // Estimate signed direction (N - S) in pts -> dB conversion factor (260/6.6)
  const isolineS = baseline.busState.busA.nlsAnalysis.isolineS;
  const rawNDb = baseline.busState.busA.coupledSignalNDb.map((d) =>
    clamp(d + currentParams.feedbackBiasDb, 0, 260)
  );
  const biasedIsolineN =
    rawNDb.reduce((acc, d) => acc + dbToPoints(d), 0) / Math.max(1, rawNDb.length);
  const signedErrorPts = biasedIsolineN - isolineS;

  let strategy = "";
  let nextParams: EvolutionParams = { ...currentParams };
  let rationaleTh = "";

  const stepMode = nextGeneration % 4;
  if (currentGap >= 0.04 && (stepMode === 1 || stepMode === 2 || stepMode === 3)) {
    const dbCorrection = -signedErrorPts * (260 / 6.6) * 0.55;
    const boundedStep = clamp(dbCorrection, -8.5, 8.5);
    const updatedBias = round2(clamp(currentParams.feedbackBiasDb + boundedStep, -24, 24));
    nextParams = { ...nextParams, feedbackBiasDb: updatedBias };
    strategy = "CLOSED_LOOP_BIAS_TUNE";
    rationaleTh = `ปรับชดเชย feedbackBiasDb ${boundedStep >= 0 ? "+" : ""}${boundedStep.toFixed(2)} dB (สู่ ${updatedBias} dB) เพื่อลดระยะห่าง S/N (${currentGap} pts)`;
  } else if (stepMode === 0) {
    // Rotate gain slightly or probe carrier to test robustness under non-regression gate
    const nextGain = round2(clamp(currentParams.analogGain + (nextGeneration % 8 === 0 ? -0.1 : 0.1), 0.4, 2.4));
    const carrierIdx = VALID_REPRINTER_CARRIERS.indexOf(currentParams.carrier);
    const nextCarrier: ReprinterCarrier =
      VALID_REPRINTER_CARRIERS[(carrierIdx + 1) % VALID_REPRINTER_CARRIERS.length];
    nextParams = {
      ...nextParams,
      analogGain: nextGain,
      carrier: nextCarrier,
    };
    strategy = "GAIN_CARRIER_PROBE";
    rationaleTh = `ทดสอบปรับ analogGain=${nextGain}x และ carrier=${nextCarrier} ภายใต้ด่านป้องกันการถดถอย (Non-Regression Gate)`;
  } else {
    // Fine frequency & rhythm tune
    const nextMode: InductorMode =
      currentParams.inductorMode === "ALPHA_RHYTHM" ? "THETA_RHYTHM" : "ALPHA_RHYTHM";
    const bandIdx = Math.max(
      0,
      CIRCUIT_ORGAN_BANDS.findIndex((b) => b.freqHz === currentParams.targetFreqHz)
    );
    const nextFreq = CIRCUIT_ORGAN_BANDS[(bandIdx + 1) % CIRCUIT_ORGAN_BANDS.length].freqHz;
    nextParams = {
      ...nextParams,
      inductorMode: nextMode,
      targetFreqHz: nextFreq,
    };
    strategy = "RESONANCE_BAND_PROBE";
    rationaleTh = `ทดลองย่านความถี่ ${nextFreq} Hz (${nextMode}) โดยไม่แตะต้องล็อก BUS B`;
  }

  const candidateEval = evaluateEvolutionParams(nextParams);
  const deltaScore = round2(candidateEval.fitness.totalScore - baseline.fitness.totalScore);
  const passesGovernanceLock =
    candidateEval.busState.domainIsolationOk &&
    candidateEval.busState.busB.stellaVerifiedCount === 0 &&
    candidateEval.busState.busB.stellaPendingCount === 6;
  const passesNonRegression = deltaScore > 0;

  return {
    id: `CAND-G${nextGeneration}-${strategy}`,
    generation: nextGeneration,
    strategy,
    params: nextParams,
    baselineFitness: baseline.fitness,
    candidateFitness: candidateEval.fitness,
    deltaScore,
    passesNonRegression,
    passesGovernanceLock,
    busState: candidateEval.busState,
    rationaleTh,
  };
}

/**
 * Generates an intentionally regressing candidate (for testing the Non-Regression Gate).
 */
export function buildRegressionProbeCandidate(
  currentParams: EvolutionParams,
  nextGeneration: number
): EvolutionCandidate {
  const baseline = evaluateEvolutionParams(currentParams);
  const badBias = currentParams.feedbackBiasDb >= 0 ? -24 : 24;
  const badParams: EvolutionParams = {
    ...currentParams,
    feedbackBiasDb: badBias,
  };
  const badEval = evaluateEvolutionParams(badParams);
  const deltaScore = round2(badEval.fitness.totalScore - baseline.fitness.totalScore);
  return {
    id: `CAND-G${nextGeneration}-REGRESSION_PROBE`,
    generation: nextGeneration,
    strategy: "REGRESSION_PROBE",
    params: badParams,
    baselineFitness: baseline.fitness,
    candidateFitness: badEval.fitness,
    deltaScore,
    passesNonRegression: deltaScore > 0,
    passesGovernanceLock:
      badEval.busState.domainIsolationOk &&
      badEval.busState.busB.stellaVerifiedCount === 0,
    busState: badEval.busState,
    rationaleTh: `ชุดทดสอบความทนทาน: ทดลองค่าสุดขอบ feedbackBiasDb=${badBias} dB เพื่อยืนยันว่าด่านคัดกรองจะปฏิเสธการถดถอย`,
  };
}

export function decideCandidateOutcome(
  candidate: EvolutionCandidate,
  currentParams: EvolutionParams
): {
  decision: "ACCEPTED" | "REJECTED_REGRESSION";
  nextParams: EvolutionParams;
  reasonTh: string;
} {
  if (!candidate.passesGovernanceLock) {
    return {
      decision: "REJECTED_REGRESSION",
      nextParams: currentParams,
      reasonTh: "ปฏิเสธ: ละเมิดกฎล็อกความปลอดภัย BUS B หรือการแยกโดเมน",
    };
  }
  if (!candidate.passesNonRegression) {
    return {
      decision: "REJECTED_REGRESSION",
      nextParams: currentParams,
      reasonTh: `ปฏิเสธการถดถอย (Δ=${candidate.deltaScore >= 0 ? "+" : ""}${candidate.deltaScore} คะแนน) — คงค่าเดิมที่ปลอดภัยไว้`,
    };
  }
  return {
    decision: "ACCEPTED",
    nextParams: candidate.params,
    reasonTh: `ยอมรับการปรับจูน BUS A (Δ=+${candidate.deltaScore} คะแนน) · ล็อก BUS B ยังคง Verified=0/Pending=6`,
  };
}

// ---------- Append-Only SHA-256 Evolution Ledger ----------
function computeEntryHash(entry: Omit<EvolutionLedgerEntry, "hash">): string {
  return sha256Hex(
    `${entry.index}|${entry.generation}|${entry.timestampIso}|${entry.category}|${entry.decision}|${entry.fitnessScore}|${entry.deltaScore}|${entry.intervalPts}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialEvolutionLedger(): EvolutionLedgerEntry[] {
  const baseEval = evaluateEvolutionParams(DEFAULT_EVOLUTION_PARAMS);
  const base: Omit<EvolutionLedgerEntry, "hash"> = {
    index: 0,
    generation: 0,
    timestampIso: "2026-12-20T08:14:00.000Z",
    category: "EVO_INIT",
    decision: "BASELINE",
    fitnessScore: baseEval.fitness.totalScore,
    deltaScore: 0,
    intervalPts: baseEval.fitness.effectiveIntervalPts,
    dedupKey: "SELF_IMPROVEMENT_LOOP:INIT_GEN0_V1",
    summary: `Baseline Gen 0 | Fitness=${baseEval.fitness.totalScore} | GAP=${baseEval.fitness.effectiveIntervalPts} pts | BUS_B_IMMUTABLE (0V/6P)`,
    prevHash: "0".repeat(64),
  };
  return [{ ...base, hash: computeEntryHash(base) }];
}

export function appendEvolutionEntry(
  ledger: EvolutionLedgerEntry[],
  input: {
    generation: number;
    category: EvolutionLedgerEntry["category"];
    decision: EvolutionDecision;
    fitnessScore: number;
    deltaScore: number;
    intervalPts: number;
    dedupKey: string;
    summary: string;
  }
): {
  ledger: EvolutionLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry?: EvolutionLedgerEntry;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<EvolutionLedgerEntry, "hash"> = {
    index: ledger.length,
    generation: input.generation,
    timestampIso: new Date().toISOString(),
    category: input.category,
    decision: input.decision,
    fitnessScore: round2(input.fitnessScore),
    deltaScore: round2(input.deltaScore),
    intervalPts: round3(input.intervalPts),
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.hash : "0".repeat(64),
  };
  const entry: EvolutionLedgerEntry = { ...base, hash: computeEntryHash(base) };
  return {
    ledger: [...ledger, entry],
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyEvolutionLedger(ledger: EvolutionLedgerEntry[]): {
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

export function summarizeEvolutionForExport(
  ledger: EvolutionLedgerEntry[],
  params: EvolutionParams = DEFAULT_EVOLUTION_PARAMS,
  generation: number = 0
): EvolutionExportSummary {
  const verify = verifyEvolutionLedger(ledger);
  const currentEval = evaluateEvolutionParams(params);
  const baselineFitness = ledger[0]?.fitnessScore ?? currentEval.fitness.totalScore;
  const acceptedCount = ledger.filter((e) => e.decision === "ACCEPTED").length;
  const rejectedCount = ledger.filter((e) => e.decision === "REJECTED_REGRESSION").length;

  return {
    moduleId: SELF_IMPROVEMENT_GOVERNANCE.moduleId,
    masterBoard: SELF_IMPROVEMENT_GOVERNANCE.masterBoard,
    generation,
    currentFitness: currentEval.fitness.totalScore,
    baselineFitness,
    totalGain: round2(currentEval.fitness.totalScore - baselineFitness),
    effectiveIntervalPts: currentEval.fitness.effectiveIntervalPts,
    compensationCode: currentEval.fitness.compensationCode,
    acceptedCount,
    rejectedCount,
    busBImmutableOk:
      currentEval.busState.busB.noFabricatedUpgradeVerified &&
      currentEval.busState.busB.stellaVerifiedCount === 0 &&
      currentEval.busState.busB.stellaPendingCount === 6,
    stellaVerifiedCount: currentEval.busState.busB.stellaVerifiedCount,
    stellaPendingCount: currentEval.busState.busB.stellaPendingCount,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso:
      ledger[ledger.length - 1]?.timestampIso ?? new Date().toISOString(),
  };
}

export function loadPersistedEvolutionBundle(): {
  ledger: EvolutionLedgerEntry[];
  params: EvolutionParams;
  generation: number;
  history: EvolutionHistoryPoint[];
  summary: EvolutionExportSummary;
} {
  const defaultEval = evaluateEvolutionParams(DEFAULT_EVOLUTION_PARAMS);
  const defaultHistory: EvolutionHistoryPoint[] = [
    {
      generation: 0,
      fitness: defaultEval.fitness.totalScore,
      intervalPts: defaultEval.fitness.effectiveIntervalPts,
      decision: "BASELINE",
      strategy: "BASELINE",
    },
  ];
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(SELF_IMPROVEMENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          ledger?: EvolutionLedgerEntry[];
          params?: EvolutionParams;
          generation?: number;
          history?: EvolutionHistoryPoint[];
        };
        if (Array.isArray(parsed.ledger) && parsed.ledger.length > 0) {
          const params = parsed.params ?? DEFAULT_EVOLUTION_PARAMS;
          const generation = parsed.generation ?? 0;
          const history =
            Array.isArray(parsed.history) && parsed.history.length > 0
              ? parsed.history
              : defaultHistory;
          return {
            ledger: parsed.ledger,
            params,
            generation,
            history,
            summary: summarizeEvolutionForExport(parsed.ledger, params, generation),
          };
        }
      }
    }
  } catch {
    // Fallback cleanly to deterministic baseline
  }
  const ledger = createInitialEvolutionLedger();
  return {
    ledger,
    params: DEFAULT_EVOLUTION_PARAMS,
    generation: 0,
    history: defaultHistory,
    summary: summarizeEvolutionForExport(ledger, DEFAULT_EVOLUTION_PARAMS, 0),
  };
}

export function savePersistedEvolutionBundle(bundle: {
  ledger: EvolutionLedgerEntry[];
  params: EvolutionParams;
  generation: number;
  history: EvolutionHistoryPoint[];
  summary: EvolutionExportSummary;
}): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(SELF_IMPROVEMENT_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function readPersistedEvolutionExportSummary(): EvolutionExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(SELF_IMPROVEMENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { summary?: EvolutionExportSummary };
    return parsed.summary && parsed.summary.moduleId ? parsed.summary : null;
  } catch {
    return null;
  }
}

export function buildEvolutionSe33Frame(
  ledger: EvolutionLedgerEntry[],
  params: EvolutionParams,
  generation: number,
  seqId: bigint
): SE33FrameData {
  const sum = summarizeEvolutionForExport(ledger, params, generation);
  const payload = [
    `EVO_LOOP:${sum.moduleId}`,
    `GEN:${sum.generation}`,
    `FIT:${sum.currentFitness}(d=${sum.totalGain >= 0 ? "+" : ""}${sum.totalGain})`,
    `GAP:${sum.effectiveIntervalPts}`,
    `ACC:${sum.acceptedCount}/REJ:${sum.rejectedCount}`,
    `BUS_B:${sum.busBImmutableOk ? "IMMUTABLE_OK" : "CHECK"}`,
    `HEAD:${sum.headHash.slice(0, 12)}`,
  ].join("|");
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x08,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(rawBytes, "NS_TC_SELF_IMPROVEMENT_LOOP");
}

export function runAllEvolutionSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const baseline = evaluateEvolutionParams(DEFAULT_EVOLUTION_PARAMS);
  const cand1 = proposeCandidateMutation(DEFAULT_EVOLUTION_PARAMS, 1);
  const regProbe = buildRegressionProbeCandidate(DEFAULT_EVOLUTION_PARAMS, 2);
  const regDecision = decideCandidateOutcome(regProbe, DEFAULT_EVOLUTION_PARAMS);
  const l0 = createInitialEvolutionLedger();
  const dup = appendEvolutionEntry(l0, {
    generation: 0,
    category: "EVO_INIT",
    decision: "BASELINE",
    fitnessScore: baseline.fitness.totalScore,
    deltaScore: 0,
    intervalPts: baseline.fitness.effectiveIntervalPts,
    dedupKey: "SELF_IMPROVEMENT_LOOP:INIT_GEN0_V1",
    summary: "Dup test",
  });
  const frame = buildEvolutionSe33Frame(l0, DEFAULT_EVOLUTION_PARAMS, 0, 10002n);

  const checks = [
    {
      id: "EVO_01",
      label: "Baseline fitness & diagnostics computed",
      passed:
        baseline.fitness.totalScore >= 0 &&
        baseline.fitness.totalScore <= 100 &&
        baseline.fitness.diagnosticsTh.length >= 2,
      detail: `fitness=${baseline.fitness.totalScore}, gap=${baseline.fitness.effectiveIntervalPts}`,
    },
    {
      id: "EVO_02",
      label: "Closed-loop proposal improves fitness",
      passed: cand1.passesNonRegression && cand1.deltaScore > 0,
      detail: `delta=+${cand1.deltaScore}, bias=${cand1.params.feedbackBiasDb} dB`,
    },
    {
      id: "EVO_03",
      label: "Non-regression gate blocks bad probe",
      passed:
        !regProbe.passesNonRegression &&
        regDecision.decision === "REJECTED_REGRESSION" &&
        regDecision.nextParams.feedbackBiasDb === DEFAULT_EVOLUTION_PARAMS.feedbackBiasDb,
      detail: `decision=${regDecision.decision}, delta=${regProbe.deltaScore}`,
    },
    {
      id: "EVO_04",
      label: "BUS B remains strictly immutable (0V/6P)",
      passed:
        cand1.passesGovernanceLock &&
        cand1.busState.busB.stellaVerifiedCount === 0 &&
        cand1.busState.busB.stellaPendingCount === 6 &&
        SELF_IMPROVEMENT_GOVERNANCE.autoMerge === false &&
        SELF_IMPROVEMENT_GOVERNANCE.autoDeploy === false,
      detail: `verified=${cand1.busState.busB.stellaVerifiedCount}, pending=${cand1.busState.busB.stellaPendingCount}`,
    },
    {
      id: "EVO_05",
      label: "SHA-256 ledger valid & dup guard active",
      passed: verifyEvolutionLedger(l0).valid && dup.duplicateBlocked && !dup.appended,
      detail: `valid=${verifyEvolutionLedger(l0).valid}, dupBlocked=${dup.duplicateBlocked}`,
    },
    {
      id: "EVO_06",
      label: "S.E.33 frame valid (magic 0x33)",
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
