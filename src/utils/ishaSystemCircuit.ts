import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 43 — ISHA BIOPHILIA SYSTEM CIRCUIT SIMULATION]
// SOURCE=USER_PYTHON_ISHABiophiliaSystemCircuit | 5-STAGE SIGNAL PIPELINE
// SIMULATION_ONLY=TRUE | HARDWARE_CONNECTED=FALSE | CLINICAL_VALIDATION=NONE
// ============================================================================

export const ISHA_CIRCUIT_STORAGE_KEY =
  "ekadonis_ns_tc_000001_isha_system_circuit_v1";

export const ISHA_CIRCUIT_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "ISHA_BIOPHILIA_SYSTEM_CIRCUIT_SIM",
  mode: "DIGITAL_SIMULATION_ONLY",
  hardwareConnected: false,
  clinicalValidation: "NOT_ESTABLISHED",
  therapeuticClaim: "DISABLED",
  noFabricatedData: true,
  storage: "APPEND_ONLY",
  compensationThresholdPts: 0.25,
  nonFunctionalLimitPts: 6.5,
  maxDb: 260.0,
  maxPoints: 6.6,
} as const;

export type InductorMode = "ALPHA_RHYTHM" | "THETA_RHYTHM";
export type ReprinterCarrier = "Water" | "Alcohol" | "Sugar" | "Paraffin";

export const VALID_REPRINTER_CARRIERS: ReadonlyArray<ReprinterCarrier> = [
  "Water",
  "Alcohol",
  "Sugar",
  "Paraffin",
];

export interface CircuitFrequencyBand {
  freqHz: number;
  label: string;
}

export const CIRCUIT_ORGAN_BANDS: ReadonlyArray<CircuitFrequencyBand> = [
  { freqHz: 1.8, label: "Skeletal system (ระบบกระดูก)" },
  { freqHz: 2.6, label: "Coarse connective tissue, joints, cardiac valves" },
  { freqHz: 3.4, label: "Unstriated muscular tissue (กล้ามเนื้อเรียบ)" },
  { freqHz: 4.2, label: "Tessellated epithelium of digestive tract" },
  { freqHz: 4.9, label: "Parenchymatous liver & biliary tract" },
  { freqHz: 5.8, label: "Lymphoid ring, upper respiratory, lymphatic system, spleen" },
  { freqHz: 6.6, label: "Peripheral nervous system, bronchus epithelium, thyroid" },
  { freqHz: 7.4, label: "Sensory analysers, subcortical, pons, cerebellum, lungs" },
  { freqHz: 8.2, label: "Retina, optic nerve, cerebral cortex (เปลือกสมอง)" },
];

export const DEFAULT_SIGNAL_S_DB: ReadonlyArray<number> = [
  85.0, 110.0, 140.0, 160.0, 180.0, 195.0, 210.0, 220.0, 230.0,
];

export const DEFAULT_SIGNAL_N_DB: ReadonlyArray<number> = [
  70.0, 95.0, 120.0, 145.0, 165.0, 175.0, 190.0, 200.0, 205.0,
];

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * 1. Digital Trigger Sensor: sin(2 * pi * target_freq * linspace(0, 1, 100))
 */
export function digitalTriggerSensor(
  targetFreqHz: number,
  sampleCount: number = 100
): number[] {
  const n = Math.max(2, Math.floor(sampleCount));
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    out.push(round4(Math.sin(2 * Math.PI * targetFreqHz * t)));
  }
  return out;
}

/**
 * 2. Analog Trigger Sensor (pn-junction transistor stabilization & amplification model):
 *    tanh(raw_signal) * gain (default 1.2)
 */
export function analogTriggerSensor(
  rawSignal: readonly number[],
  gain: number = 1.2
): number[] {
  const safeGain = Number.isFinite(gain) ? Math.max(0.2, Math.min(3.0, gain)) : 1.2;
  return rawSignal.map((x) => round4(Math.tanh(x) * safeGain));
}

/**
 * 3. Amplitude Scale Conversion: clip((db_value / 260.0) * 6.6, 0.0, 6.6)
 */
export function dbToPointsCircuit(dbValue: number): number {
  const safe = Number.isFinite(dbValue) ? dbValue : 0;
  const scaled = (safe / ISHA_CIRCUIT_GOVERNANCE.maxDb) * ISHA_CIRCUIT_GOVERNANCE.maxPoints;
  return round3(Math.max(0.0, Math.min(6.6, scaled)));
}

export interface CyberneticAnalysisResult {
  pointsS: number[];
  pointsN: number[];
  isolineSPoints: number;
  isolineNPoints: number;
  intervalPoints: number;
  compensationCode: "COMPENSATED" | "DECOMPENSATED";
  compensation: string;
  processCode: "ANABOLIC" | "CATABOLIC";
  processType: string;
  systemFunctional: boolean;
}

/**
 * 4. Cybernetic "White Box" Analysis comparing S (Input/Red) and N (Output/Blue) in dB.
 */
export function processCyberneticSignals(
  signalSDb: readonly number[],
  signalNDb: readonly number[]
): CyberneticAnalysisResult {
  const count = Math.min(
    CIRCUIT_ORGAN_BANDS.length,
    signalSDb.length,
    signalNDb.length
  );
  const pointsS: number[] = [];
  const pointsN: number[] = [];
  let sumS = 0;
  let sumN = 0;

  for (let i = 0; i < count; i++) {
    const ps = (Math.max(0, Math.min(260, signalSDb[i])) / 260.0) * 6.6;
    const pn = (Math.max(0, Math.min(260, signalNDb[i])) / 260.0) * 6.6;
    pointsS.push(round3(ps));
    pointsN.push(round3(pn));
    sumS += ps;
    sumN += pn;
  }

  const rawIsolineS = count > 0 ? sumS / count : 0;
  const rawIsolineN = count > 0 ? sumN / count : 0;
  const rawInterval = Math.abs(rawIsolineN - rawIsolineS);

  const isCompensated = rawInterval < ISHA_CIRCUIT_GOVERNANCE.compensationThresholdPts;
  const compensationCode = isCompensated ? "COMPENSATED" : "DECOMPENSATED";
  const compensation = isCompensated
    ? "Compensated Process (ระบบยังปรับสมดุลฟื้นฟูตนเองได้)"
    : "Decompensated Process (ระบบเสียสมดุลการปรับตัว)";

  // Matches Python script: classifies Anabolic (N > S) vs Catabolic (N <= S) directly
  const isAnabolic = rawIsolineN > rawIsolineS;
  const processCode = isAnabolic ? "ANABOLIC" : "CATABOLIC";
  const processType = isAnabolic
    ? "Anabolic Process (สภาวะตอบสนองเฉียบพลัน/ภูมิแพ้)"
    : "Catabolic Process (สภาวะเรื้อรัง/การดูดซับพลังงาน)";

  const systemFunctional = pointsN.every(
    (p) => p <= ISHA_CIRCUIT_GOVERNANCE.nonFunctionalLimitPts
  );

  return {
    pointsS,
    pointsN,
    isolineSPoints: round3(rawIsolineS),
    isolineNPoints: round3(rawIsolineN),
    intervalPoints: round3(rawInterval),
    compensationCode,
    compensation,
    processCode,
    processType,
    systemFunctional,
  };
}

export interface ReprinterOutput {
  carrier: ReprinterCarrier;
  maxAllowedFrequencies: number;
  invertedWaveformPreview: number[];
  fullInvertedSignal: number[];
}

/**
 * 5. Reprinter Unit: 180° inverted signal stored into virtual carrier matrix (max 5 freqs/bottle).
 */
export function reprinterCircuit(
  pathologicalSignal: readonly number[],
  carrier: string = "Water",
  maxFreqs: number = 5
): ReprinterOutput {
  const selectedCarrier: ReprinterCarrier = VALID_REPRINTER_CARRIERS.includes(
    carrier as ReprinterCarrier
  )
    ? (carrier as ReprinterCarrier)
    : "Water";
  const safeMax = Math.max(1, Math.min(5, Math.floor(maxFreqs)));
  const fullInvertedSignal = pathologicalSignal.map((v) => {
    const inv = -1.0 * v;
    return Object.is(inv, -0) ? 0 : round3(inv);
  });
  return {
    carrier: selectedCarrier,
    maxAllowedFrequencies: safeMax,
    invertedWaveformPreview: fullInvertedSignal.slice(0, 5),
    fullInvertedSignal,
  };
}

export interface FullCircuitSimulationResult {
  inductorMode: InductorMode;
  targetFreqHz: number;
  analogGain: number;
  digitalPulse: number[];
  amplifiedSignal: number[];
  cybernetic: CyberneticAnalysisResult;
  reprinter: ReprinterOutput;
  analogPeak: number;
  digitalPeak: number;
}

export function runFullCircuitSimulation(params: {
  inductorMode?: InductorMode;
  targetFreqHz?: number;
  analogGain?: number;
  signalSDb?: readonly number[];
  signalNDb?: readonly number[];
  carrier?: string;
  maxFreqs?: number;
}): FullCircuitSimulationResult {
  const inductorMode = params.inductorMode ?? "ALPHA_RHYTHM";
  const targetFreqHz = params.targetFreqHz ?? 8.2;
  const analogGain =
    typeof params.analogGain === "number" && Number.isFinite(params.analogGain)
      ? Math.max(0.2, Math.min(3.0, params.analogGain))
      : 1.2;
  const sDb = params.signalSDb ?? DEFAULT_SIGNAL_S_DB;
  const nDb = params.signalNDb ?? DEFAULT_SIGNAL_N_DB;

  const digitalPulse = digitalTriggerSensor(targetFreqHz, 100);
  const amplifiedSignal = analogTriggerSensor(digitalPulse, analogGain);
  const cybernetic = processCyberneticSignals(sDb, nDb);
  const reprinter = reprinterCircuit(
    nDb,
    params.carrier ?? "Sugar",
    params.maxFreqs ?? 5
  );

  const digitalPeak = round4(
    Math.max(...digitalPulse.map((v) => Math.abs(v)), 0)
  );
  const analogPeak = round4(
    Math.max(...amplifiedSignal.map((v) => Math.abs(v)), 0)
  );

  return {
    inductorMode,
    targetFreqHz,
    analogGain,
    digitalPulse,
    amplifiedSignal,
    cybernetic,
    reprinter,
    digitalPeak,
    analogPeak,
  };
}

/**
 * Generates composite waveform and 180-degree phase-inverted Reprinter signal
 * for a selected list of organ frequencies (capped strictly at maxFreqs <= 5).
 */
export function computeCompositeInvertedWave(
  selectedFreqsHz: readonly number[],
  maxFreqs: number = 5,
  sampleCount: number = 96
): {
  activeFreqs: number[];
  sourceWave: number[];
  invertedWave: number[];
  maxResidual: number;
} {
  const safeMax = Math.max(1, Math.min(5, Math.floor(maxFreqs)));
  const activeFreqs = selectedFreqsHz.slice(0, safeMax);
  const n = Math.max(16, Math.floor(sampleCount));
  const sourceWave: number[] = [];
  const invertedWave: number[] = [];
  let maxResidual = 0;

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    let sum = 0;
    for (const f of activeFreqs) {
      sum += Math.sin(2 * Math.PI * f * t);
    }
    const norm = activeFreqs.length > 0 ? sum / activeFreqs.length : 0;
    const src = round4(norm);
    const inv = Object.is(-src, -0) ? 0 : round4(-1.0 * src);
    sourceWave.push(src);
    invertedWave.push(inv);
    maxResidual = Math.max(maxResidual, Math.abs(round4(src + inv)));
  }

  return { activeFreqs, sourceWave, invertedWave, maxResidual };
}

export interface CircuitStageTrace {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  formula: string;
  inputSummary: string;
  outputSummary: string;
  samplePreview: string;
  statusTag: string;
}

export function buildCircuitStageTraces(
  sim: FullCircuitSimulationResult,
  selectedFreqsHz: readonly number[]
): CircuitStageTrace[] {
  return [
    {
      stage: 1,
      title: "Digital Trigger Sensor (Microprocessor)",
      formula: `sin(2π × ${sim.targetFreqHz.toFixed(1)} Hz × linspace(0, 1, 100))`,
      inputSummary: `Mode=${sim.inductorMode} | Target=${sim.targetFreqHz.toFixed(1)} Hz`,
      outputSummary: `100 pulse samples | Peak ±${sim.digitalPeak.toFixed(4)}`,
      samplePreview: `[${sim.digitalPulse.slice(0, 5).join(", ")}, ...]`,
      statusTag: "PULSE_READY",
    },
    {
      stage: 2,
      title: "Analog Trigger Sensor (pn-junction Transistor)",
      formula: `tanh(raw_signal) × ${sim.analogGain.toFixed(2)}`,
      inputSummary: `Digital pulse (100 pts, ±${sim.digitalPeak.toFixed(3)})`,
      outputSummary: `Stabilized signal | Peak ±${sim.analogPeak.toFixed(4)}`,
      samplePreview: `[${sim.amplifiedSignal.slice(0, 5).join(", ")}, ...]`,
      statusTag: "AMPLIFIED_OK",
    },
    {
      stage: 3,
      title: "Amplitude Scale Conversion (dB → Points)",
      formula: "clip((dB / 260.0) × 6.6, 0.0, 6.6)",
      inputSummary: "9 organ bands in dB scale (0..260 dB)",
      outputSummary: `S=[${sim.cybernetic.pointsS[0]}..${sim.cybernetic.pointsS[8]}] | N=[${sim.cybernetic.pointsN[0]}..${sim.cybernetic.pointsN[8]}]`,
      samplePreview: `N pts: [${sim.cybernetic.pointsN.slice(0, 5).join(", ")}, ...]`,
      statusTag: "SCALED_0_6.6",
    },
    {
      stage: 4,
      title: 'Cybernetic "White Box" Analysis',
      formula: "interval = |mean(N) - mean(S)| (< 0.25 Compensated)",
      inputSummary: `Isoline S=${sim.cybernetic.isolineSPoints} | N=${sim.cybernetic.isolineNPoints}`,
      outputSummary: `Gap=${sim.cybernetic.intervalPoints} pts · ${sim.cybernetic.compensationCode} · ${sim.cybernetic.processCode}`,
      samplePreview: sim.cybernetic.systemFunctional
        ? "All N bands ≤ 6.5 pts (FUNCTIONAL)"
        : "One or more N bands > 6.5 pts (OVER_LIMIT)",
      statusTag: sim.cybernetic.systemFunctional ? "FUNCTIONAL" : "OVER_LIMIT",
    },
    {
      stage: 5,
      title: "Reprinter Unit (180° Phase Inversion)",
      formula: "inverted = -1.0 × signal (max 5 freqs/bottle)",
      inputSummary: `Carrier=${sim.reprinter.carrier} | Selected=${Math.min(selectedFreqsHz.length, sim.reprinter.maxAllowedFrequencies)}/${sim.reprinter.maxAllowedFrequencies} freqs`,
      outputSummary: `Inverted dB preview: [${sim.reprinter.invertedWaveformPreview.join(", ")}]`,
      samplePreview: `Active Hz: [${selectedFreqsHz.slice(0, sim.reprinter.maxAllowedFrequencies).join(", ")}]`,
      statusTag: "INVERTED_180",
    },
  ];
}

// ---------- Append-Only SHA-256 Ledger & Export Summary ----------
export interface CircuitLedgerEntry {
  seq: number;
  dedupKey: string;
  category: "CIRCUIT_INIT" | "PIPELINE_RUN" | "REPRINTER_LOG";
  inductorMode: InductorMode;
  carrier: ReprinterCarrier;
  processCode: "ANABOLIC" | "CATABOLIC";
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface IshaCircuitExportSummary {
  masterBoard: string;
  moduleId: string;
  inductorMode: InductorMode;
  targetFreqHz: number;
  isolineSPoints: number;
  isolineNPoints: number;
  intervalPoints: number;
  compensationCode: "COMPENSATED" | "DECOMPENSATED";
  processCode: "ANABOLIC" | "CATABOLIC";
  systemFunctional: boolean;
  carrier: ReprinterCarrier;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildPayload(e: Omit<CircuitLedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    category: e.category,
    inductorMode: e.inductorMode,
    carrier: e.carrier,
    processCode: e.processCode,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialCircuitLedger(): CircuitLedgerEntry[] {
  const sim = runFullCircuitSimulation({
    inductorMode: "ALPHA_RHYTHM",
    targetFreqHz: 8.2,
    carrier: "Sugar",
  });
  const b1: Omit<CircuitLedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "ISHA_CIRCUIT:INIT_ALPHA_8.2HZ_SUGAR",
    category: "CIRCUIT_INIT",
    inductorMode: sim.inductorMode,
    carrier: sim.reprinter.carrier,
    processCode: sim.cybernetic.processCode,
    summary: `Initialized ISHABiophiliaSystemCircuit (ALPHA_RHYTHM, 8.2 Hz, Sugar): S=${sim.cybernetic.isolineSPoints}, N=${sim.cybernetic.isolineNPoints}, gap=${sim.cybernetic.intervalPoints} (${sim.cybernetic.processCode}). SIMULATION_ONLY.`,
    recordedAtUtc: "2026-12-19T09:05:50.000Z",
    prevHash: "GENESIS_NS_TC_000001_ISHA_CIRCUIT",
  };
  const h1 = sha256Hex(buildPayload(b1));
  return [{ ...b1, hash: h1 }];
}

export function appendCircuitEntry(
  ledger: readonly CircuitLedgerEntry[],
  input: {
    category: CircuitLedgerEntry["category"];
    inductorMode: InductorMode;
    carrier: ReprinterCarrier;
    processCode: "ANABOLIC" | "CATABOLIC";
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): {
  appended: boolean;
  duplicateBlocked: boolean;
  reason: string;
  ledger: CircuitLedgerEntry[];
} {
  const cleanSummary = input.summary.trim();
  if (!cleanSummary) {
    return {
      appended: false,
      duplicateBlocked: false,
      reason: "Summary cannot be empty.",
      ledger: [...ledger],
    };
  }
  const dedupKey =
    input.dedupKey?.trim() ||
    `${input.category}:${input.inductorMode}:${input.carrier}:${cleanSummary.toUpperCase()}`;
  const isDup = ledger.some(
    (item) =>
      item.dedupKey === dedupKey ||
      (item.category === input.category && item.summary === cleanSummary)
  );
  if (isDup) {
    return {
      appended: false,
      duplicateBlocked: true,
      reason: `DUPLICATE_CHECK=ENABLED: Blocked duplicate entry (${dedupKey}).`,
      ledger: [...ledger],
    };
  }

  const prev = ledger[ledger.length - 1];
  const seq = (prev?.seq ?? 0) + 1;
  const now = input.nowDate ?? new Date();
  const base: Omit<CircuitLedgerEntry, "hash"> = {
    seq,
    dedupKey,
    category: input.category,
    inductorMode: input.inductorMode,
    carrier: input.carrier,
    processCode: input.processCode,
    summary: cleanSummary,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_ISHA_CIRCUIT",
  };
  const hash = sha256Hex(buildPayload(base));
  return {
    appended: true,
    duplicateBlocked: false,
    reason: `Appended seq #${seq} (${dedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifyCircuitLedger(
  ledger: readonly CircuitLedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty ledger." };
  }
  const keys = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (keys.has(e.dedupKey)) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Dup at seq ${e.seq}` };
    }
    keys.add(e.dedupKey);
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_ISHA_CIRCUIT") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash" };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}` };
    }
    const expected = sha256Hex(
      buildPayload({
        seq: e.seq,
        dedupKey: e.dedupKey,
        category: e.category,
        inductorMode: e.inductorMode,
        carrier: e.carrier,
        processCode: e.processCode,
        summary: e.summary,
        recordedAtUtc: e.recordedAtUtc,
        prevHash: e.prevHash,
      })
    );
    if (e.hash !== expected) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Hash mismatch at seq ${e.seq}` };
    }
  }
  return { valid: true, totalEntries: ledger.length, headHash: ledger[ledger.length - 1].hash };
}

export function summarizeCircuitForExport(
  sim: FullCircuitSimulationResult,
  ledger: readonly CircuitLedgerEntry[]
): IshaCircuitExportSummary {
  const vfy = verifyCircuitLedger(ledger);
  return {
    masterBoard: ISHA_CIRCUIT_GOVERNANCE.masterBoard,
    moduleId: ISHA_CIRCUIT_GOVERNANCE.moduleId,
    inductorMode: sim.inductorMode,
    targetFreqHz: sim.targetFreqHz,
    isolineSPoints: sim.cybernetic.isolineSPoints,
    isolineNPoints: sim.cybernetic.isolineNPoints,
    intervalPoints: sim.cybernetic.intervalPoints,
    compensationCode: sim.cybernetic.compensationCode,
    processCode: sim.cybernetic.processCode,
    systemFunctional: sim.cybernetic.systemFunctional,
    carrier: sim.reprinter.carrier,
    totalEntries: vfy.totalEntries,
    valid: vfy.valid,
    headHash: vfy.headHash,
  };
}

export function loadPersistedCircuitBundle(): {
  ledger: CircuitLedgerEntry[];
  summary: IshaCircuitExportSummary | null;
} {
  try {
    if (typeof localStorage === "undefined") {
      return { ledger: createInitialCircuitLedger(), summary: null };
    }
    const raw = localStorage.getItem(ISHA_CIRCUIT_STORAGE_KEY);
    if (!raw) {
      return { ledger: createInitialCircuitLedger(), summary: null };
    }
    const parsed = JSON.parse(raw) as {
      ledger?: CircuitLedgerEntry[];
      summary?: IshaCircuitExportSummary;
    };
    const validLedger =
      Array.isArray(parsed.ledger) &&
      parsed.ledger.length > 0 &&
      verifyCircuitLedger(parsed.ledger).valid
        ? parsed.ledger
        : createInitialCircuitLedger();
    return { ledger: validLedger, summary: parsed.summary ?? null };
  } catch {
    return { ledger: createInitialCircuitLedger(), summary: null };
  }
}

export function savePersistedCircuitBundle(
  ledger: readonly CircuitLedgerEntry[],
  summary: IshaCircuitExportSummary
): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(
        ISHA_CIRCUIT_STORAGE_KEY,
        JSON.stringify({ ledger, summary })
      );
    }
  } catch {
    // ignore storage errors
  }
}

export function readPersistedCircuitExportSummary(): IshaCircuitExportSummary | null {
  return loadPersistedCircuitBundle().summary;
}

export function buildCircuitSe33Frame(
  sim: FullCircuitSimulationResult,
  ledger: readonly CircuitLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const sum = summarizeCircuitForExport(sim, ledger);
  const payload = JSON.stringify({
    mod: "ISHA_SYSTEM_CIRCUIT",
    mode: sum.inductorMode,
    hz: sum.targetFreqHz,
    s: sum.isolineSPoints,
    n: sum.isolineNPoints,
    gap: sum.intervalPoints,
    proc: sum.processCode,
    fn: sum.systemFunctional,
    car: sum.carrier,
    head: sum.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x07,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_ISHA_SYSTEM_CIRCUIT");
}

export function runAllCircuitSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Digital & Analog trigger sensors (100 samples, tanh(x)*1.2 bounded <= 1.2)
  const dig = digitalTriggerSensor(8.2, 100);
  const ana = analogTriggerSensor(dig);
  const maxAna = Math.max(...ana.map((v) => Math.abs(v)));
  checks.push({
    id: "CIR_01_TRIGGER_SENSORS",
    label: "Digital pulse (100 pts, 8.2 Hz) & pn-junction tanh*1.2 analog stage bounded",
    passed: dig.length === 100 && ana.length === 100 && maxAna <= 1.2 && maxAna > 0.85,
    detail: `len=${dig.length}, analogPeak=${maxAna.toFixed(4)}`,
  });

  // 2. Clamped dB -> Points scaling
  checks.push({
    id: "CIR_02_DB_CLAMP_SCALE",
    label: "db_to_points clips negative to 0 and >260 dB to 6.6 Points",
    passed:
      dbToPointsCircuit(-10) === 0 &&
      dbToPointsCircuit(130) === 3.3 &&
      dbToPointsCircuit(300) === 6.6,
    detail: `-10->${dbToPointsCircuit(-10)}, 130->${dbToPointsCircuit(130)}, 300->${dbToPointsCircuit(300)}`,
  });

  // 3. Exact Python example cybernetic result (S=4.315, N=3.85, gap=0.465, Catabolic, functional=true)
  const res = processCyberneticSignals(DEFAULT_SIGNAL_S_DB, DEFAULT_SIGNAL_N_DB);
  checks.push({
    id: "CIR_03_CYBERNETIC_EXAMPLE",
    label: "Default S/N dB arrays yield Decompensated Catabolic & systemFunctional=true",
    passed:
      res.isolineSPoints === 4.315 &&
      res.isolineNPoints === 3.85 &&
      res.intervalPoints === 0.465 &&
      res.compensationCode === "DECOMPENSATED" &&
      res.processCode === "CATABOLIC" &&
      res.systemFunctional === true,
    detail: `S=${res.isolineSPoints}, N=${res.isolineNPoints}, gap=${res.intervalPoints}, fn=${res.systemFunctional}`,
  });

  // 4. Functional limit (>6.5 points -> false)
  const over = processCyberneticSignals(DEFAULT_SIGNAL_S_DB, [
    100, 120, 140, 160, 180, 200, 220, 240, 260,
  ]);
  checks.push({
    id: "CIR_04_FUNCTIONAL_LIMIT",
    label: "Detects non-functional tissue threshold when any band exceeds 6.5 points",
    passed: over.systemFunctional === false,
    detail: `maxN=${Math.max(...over.pointsN)}, functional=${over.systemFunctional}`,
  });

  // 5. Reprinter carrier validation & 180° inversion preview
  const repSugar = reprinterCircuit(DEFAULT_SIGNAL_N_DB, "Sugar", 5);
  const repFallback = reprinterCircuit(DEFAULT_SIGNAL_N_DB, "InvalidMedium", 5);
  checks.push({
    id: "CIR_05_REPRINTER_UNIT",
    label: "Reprinter inverts signal 180°, previews 5 pts, and falls back invalid carrier to Water",
    passed:
      repSugar.carrier === "Sugar" &&
      repSugar.maxAllowedFrequencies === 5 &&
      repSugar.invertedWaveformPreview.length === 5 &&
      repSugar.invertedWaveformPreview[0] === -70 &&
      repFallback.carrier === "Water",
    detail: `carrier=${repSugar.carrier}, fallback=${repFallback.carrier}, p0=${repSugar.invertedWaveformPreview[0]}`,
  });

  // 6. Append-only SHA-256 ledger & S.E.33 frame
  const sim = runFullCircuitSimulation({});
  const l0 = createInitialCircuitLedger();
  const dup = appendCircuitEntry(l0, {
    category: "CIRCUIT_INIT",
    inductorMode: "ALPHA_RHYTHM",
    carrier: "Sugar",
    processCode: "CATABOLIC",
    dedupKey: "ISHA_CIRCUIT:INIT_ALPHA_8.2HZ_SUGAR",
    summary: "Duplicate init",
  });
  const frame = buildCircuitSe33Frame(sim, l0, 9995n);
  checks.push({
    id: "CIR_06_LEDGER_AND_SE33",
    label: "SHA-256 ledger blocks duplicates and builds valid S.E.33 frame (0x33)",
    passed:
      !dup.appended &&
      dup.duplicateBlocked &&
      verifyCircuitLedger(l0).valid &&
      frame.isValid &&
      frame.header.magic === 0x33,
    detail: `dupBlocked=${dup.duplicateBlocked}, magic=0x${frame.header.magic.toString(16)}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
