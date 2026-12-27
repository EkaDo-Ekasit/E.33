import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 42 — BIOPHILIA NLS SPECTRAL & PHASE-INVERSION SIM]
// SOURCE=USER_PYTHON_BiophiliaNLSProcessor | BANDS=9 (1.8..8.2 Hz)
// SIMULATION_ONLY=TRUE | CLINICAL_VALIDATION=NOT_ESTABLISHED | APPEND_ONLY
// ============================================================================

export const BIOPHILIA_NLS_STORAGE_KEY =
  "ekadonis_ns_tc_000001_biophilia_nls_v1";

export const BIOPHILIA_NLS_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "BIOPHILIA_NLS_PROCESSOR_SIM",
  mode: "DIGITAL_SIMULATION_ONLY",
  clinicalValidation: "NOT_ESTABLISHED",
  therapeuticClaim: "DISABLED",
  noFabricatedData: true,
  storage: "APPEND_ONLY",
  compensationThresholdPts: 0.25,
  nonFunctionalLimitPts: 6.5,
  maxPoints: 6.6,
  maxDb: 260.0,
} as const;

export interface NlsFrequencyBand {
  freqHz: number;
  label: string;
}

export const NLS_FREQUENCY_BANDS: ReadonlyArray<NlsFrequencyBand> = [
  { freqHz: 1.8, label: "Skeletal System (ระบบกระดูก)" },
  { freqHz: 2.6, label: "Coarse Connective Tissue / Joints / Cardiac Valves" },
  { freqHz: 3.4, label: "Unstriated Muscular Tissue (กล้ามเนื้อเรียบ)" },
  { freqHz: 4.2, label: "Tessellated Epithelium of Digestive Tract" },
  { freqHz: 4.9, label: "Parenchymatous Liver & Biliary Tract" },
  { freqHz: 5.8, label: "Lymphatic System / Spleen / Prostate" },
  { freqHz: 6.6, label: "Peripheral Nervous System / Thyroid" },
  { freqHz: 7.4, label: "Sensory Analysers / Subcortical / Lungs" },
  { freqHz: 8.2, label: "Retina / Optic Nerve / Cerebral Cortex (เปลือกสมอง)" },
];

export type NlsPresetId =
  | "MANUAL_EXAMPLE"
  | "BALANCED_COMPENSATED"
  | "CATABOLIC_CHRONIC"
  | "NON_FUNCTIONAL_LIMIT";

export interface NlsPreset {
  id: NlsPresetId;
  label: string;
  description: string;
  signalS: number[];
  signalN: number[];
}

export const NLS_PRESETS: Record<NlsPresetId, NlsPreset> = {
  MANUAL_EXAMPLE: {
    id: "MANUAL_EXAMPLE",
    label: "ตัวอย่างจากสคริปต์ (Anabolic / Decompensated)",
    description: "ค่าจำลองตั้งต้นจากโค้ด BiophiliaNLSProcessor ของผู้ใช้",
    signalS: [1.5, 2.1, 2.8, 3.2, 4.1, 4.5, 5.0, 5.2, 5.8],
    signalN: [1.4, 2.0, 3.5, 4.0, 4.8, 5.2, 5.9, 6.1, 6.4],
  },
  BALANCED_COMPENSATED: {
    id: "BALANCED_COMPENSATED",
    label: "สมดุล/ชดเชยได้ (Compensated < 0.25)",
    description: "ตัวอย่างระยะห่างระหว่าง Isoline S และ N ต่ำกว่า 0.25 คะแนน",
    signalS: [2.2, 2.6, 3.0, 3.5, 3.9, 4.1, 4.4, 4.7, 5.0],
    signalN: [2.3, 2.5, 3.1, 3.6, 3.8, 4.3, 4.5, 4.8, 5.1],
  },
  CATABOLIC_CHRONIC: {
    id: "CATABOLIC_CHRONIC",
    label: "Catabolic (Isoline N < Isoline S)",
    description: "ตัวอย่างสัญญาณจำลองที่ค่าเฉลี่ย N ต่ำกว่า S เกิน 0.25 คะแนน",
    signalS: [3.2, 3.8, 4.3, 4.6, 5.0, 5.4, 5.7, 6.0, 6.2],
    signalN: [2.4, 2.9, 3.4, 3.9, 4.1, 4.5, 4.7, 5.0, 5.2],
  },
  NON_FUNCTIONAL_LIMIT: {
    id: "NON_FUNCTIONAL_LIMIT",
    label: "เกินเพดาน 6.5 Points (Non-functional Limit)",
    description: "ตัวอย่างสัญญาณจำลองที่มีหลายย่านความถี่แตะหรือเกินเส้น 6.5 คะแนน",
    signalS: [3.0, 3.6, 4.2, 4.8, 5.1, 5.5, 5.8, 6.0, 6.1],
    signalN: [3.4, 4.2, 5.0, 5.8, 6.2, 6.55, 6.6, 6.6, 6.6],
  },
};

export type NlsCompensationStatus = "COMPENSATED" | "DECOMPENSATED";
export type NlsProcessCode =
  | "NORMAL_BALANCED"
  | "ANABOLIC"
  | "CATABOLIC";

export interface NlsEntropyAnalysis {
  isolineS: number;
  isolineN: number;
  interval: number;
  compensationCode: NlsCompensationStatus;
  status: string;
  processCode: NlsProcessCode;
  processType: string;
  bandsAboveLimitCount: number;
  bandDeltas: Array<{
    freqHz: number;
    label: string;
    s: number;
    n: number;
    delta: number;
    aboveLimit: boolean;
  }>;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Converts simulated Noise Rate from dB (0 - 260 dB) to Points (0 - 6.6).
 */
export function dbToPoints(dbVal: number): number {
  const safe = Number.isFinite(dbVal) ? Math.max(0, Math.min(260, dbVal)) : 0;
  return round3((safe / BIOPHILIA_NLS_GOVERNANCE.maxDb) * BIOPHILIA_NLS_GOVERNANCE.maxPoints);
}

/**
 * Inverse helper converting Points (0 - 6.6) back to simulated dB (0 - 260).
 */
export function pointsToDb(points: number): number {
  const safe = Number.isFinite(points) ? Math.max(0, Math.min(6.6, points)) : 0;
  return round3((safe / BIOPHILIA_NLS_GOVERNANCE.maxPoints) * BIOPHILIA_NLS_GOVERNANCE.maxDb);
}

/**
 * Exact TypeScript port of BiophiliaNLSProcessor.analyze_entropy(signal_S, signal_N).
 * Fixes the stray citation-index markers [5]/[6] present in the pasted Python text.
 */
export function analyzeNlsEntropy(
  signalS: readonly number[],
  signalN: readonly number[]
): NlsEntropyAnalysis {
  const count = Math.min(
    NLS_FREQUENCY_BANDS.length,
    signalS.length,
    signalN.length
  );
  if (count === 0) {
    return {
      isolineS: 0,
      isolineN: 0,
      interval: 0,
      compensationCode: "COMPENSATED",
      status: "Compensated (ร่างกายยังปรับสมดุลและฟื้นฟูตนเองได้)",
      processCode: "NORMAL_BALANCED",
      processType: "Normal / Balanced",
      bandsAboveLimitCount: 0,
      bandDeltas: [],
    };
  }

  let sumS = 0;
  let sumN = 0;
  let bandsAboveLimitCount = 0;
  const bandDeltas: NlsEntropyAnalysis["bandDeltas"] = [];

  for (let i = 0; i < count; i++) {
    const s = Number.isFinite(signalS[i]) ? signalS[i] : 0;
    const n = Number.isFinite(signalN[i]) ? signalN[i] : 0;
    sumS += s;
    sumN += n;
    const aboveLimit =
      s > BIOPHILIA_NLS_GOVERNANCE.nonFunctionalLimitPts ||
      n > BIOPHILIA_NLS_GOVERNANCE.nonFunctionalLimitPts;
    if (aboveLimit) bandsAboveLimitCount += 1;
    bandDeltas.push({
      freqHz: NLS_FREQUENCY_BANDS[i].freqHz,
      label: NLS_FREQUENCY_BANDS[i].label,
      s: round3(s),
      n: round3(n),
      delta: round3(n - s),
      aboveLimit,
    });
  }

  const rawIsolineS = sumS / count;
  const rawIsolineN = sumN / count;
  const rawInterval = Math.abs(rawIsolineN - rawIsolineS);

  let compensationCode: NlsCompensationStatus;
  let status: string;
  let processCode: NlsProcessCode;
  let processType: string;

  if (rawInterval < BIOPHILIA_NLS_GOVERNANCE.compensationThresholdPts) {
    compensationCode = "COMPENSATED";
    status = "Compensated (ร่างกายยังปรับสมดุลและฟื้นฟูตนเองได้)";
    processCode = "NORMAL_BALANCED";
    processType = "Normal / Balanced";
  } else {
    compensationCode = "DECOMPENSATED";
    status = "Decompensated (ระบบเสียสมดุลในการฟื้นฟู)";
    if (rawIsolineN > rawIsolineS) {
      processCode = "ANABOLIC";
      processType = "Anabolic Process (สภาวะเฉียบพลัน/ภูมิแพ้/อักเสบ)";
    } else {
      processCode = "CATABOLIC";
      processType = "Catabolic Process (สภาวะเรื้อรัง/การดูดซับพลังงาน)";
    }
  }

  return {
    isolineS: round3(rawIsolineS),
    isolineN: round3(rawIsolineN),
    interval: round3(rawInterval),
    compensationCode,
    status,
    processCode,
    processType,
    bandsAboveLimitCount,
    bandDeltas,
  };
}

/**
 * Exact port of generate_meta_therapy_waveform(pathological_wave): -1.0 * wave (180° phase inversion).
 * Non-clinical mathematical demonstration of wave phase inversion only.
 */
export function generatePhaseInvertedWaveform(
  pathologicalWave: readonly number[]
): number[] {
  return pathologicalWave.map((v) => {
    const inverted = -1.0 * v;
    return Object.is(inverted, -0) ? 0 : round3(inverted);
  });
}

export function buildSampleWaveformPair(
  signalS: readonly number[],
  signalN: readonly number[],
  sampleCount: number = 72
): {
  samples: Array<{
    idx: number;
    phaseRad: number;
    inputWave: number;
    invertedWave: number;
    sumWave: number;
  }>;
  maxResidual: number;
} {
  // Synthesize a deterministic representative signal from the spectral S/N deltas
  const baseWave: number[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const t = (i / sampleCount) * Math.PI * 2;
    let val = 0;
    const count = Math.min(signalS.length, signalN.length, 4);
    for (let k = 0; k < count; k++) {
      const amp = ((signalN[k] - signalS[k]) || 0.2) * 0.45;
      val += amp * Math.sin((k + 1) * t);
    }
    baseWave.push(round3(val));
  }
  const inverted = generatePhaseInvertedWaveform(baseWave);
  let maxResidual = 0;
  const samples = baseWave.map((inputWave, idx) => {
    const invertedWave = inverted[idx];
    const sumWave = round3(inputWave + invertedWave);
    maxResidual = Math.max(maxResidual, Math.abs(sumWave));
    return {
      idx,
      phaseRad: round3((idx / sampleCount) * Math.PI * 2),
      inputWave,
      invertedWave,
      sumWave: Object.is(sumWave, -0) ? 0 : sumWave,
    };
  });
  return { samples, maxResidual };
}

// ---------- Append-Only SHA-256 Ledger & Export Summary ----------
export interface BiophiliaLedgerEntry {
  seq: number;
  dedupKey: string;
  category: "SIM_INIT" | "SPECTRAL_SNAPSHOT" | "PHASE_INVERSION_TEST";
  compensationCode: NlsCompensationStatus;
  processCode: NlsProcessCode;
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface BiophiliaExportSummary {
  masterBoard: string;
  moduleId: string;
  isolineS: number;
  isolineN: number;
  interval: number;
  compensationCode: NlsCompensationStatus;
  processCode: NlsProcessCode;
  bandsAboveLimitCount: number;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildPayload(e: Omit<BiophiliaLedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    category: e.category,
    compensationCode: e.compensationCode,
    processCode: e.processCode,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialBiophiliaLedger(): BiophiliaLedgerEntry[] {
  const def = NLS_PRESETS.MANUAL_EXAMPLE;
  const analysis = analyzeNlsEntropy(def.signalS, def.signalN);
  const b1: Omit<BiophiliaLedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "BIOPHILIA_NLS:MANUAL_EXAMPLE_INIT",
    category: "SIM_INIT",
    compensationCode: analysis.compensationCode,
    processCode: analysis.processCode,
    summary: `Initialized BiophiliaNLSProcessor sim (9 bands 1.8..8.2 Hz): Isoline S=${analysis.isolineS}, N=${analysis.isolineN}, Interval=${analysis.interval} (${analysis.processCode}). SIMULATION_ONLY.`,
    recordedAtUtc: "2026-12-19T07:53:13.000Z",
    prevHash: "GENESIS_NS_TC_000001_BIOPHILIA_NLS",
  };
  const h1 = sha256Hex(buildPayload(b1));
  return [{ ...b1, hash: h1 }];
}

export function appendBiophiliaEntry(
  ledger: readonly BiophiliaLedgerEntry[],
  input: {
    category: BiophiliaLedgerEntry["category"];
    compensationCode: NlsCompensationStatus;
    processCode: NlsProcessCode;
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): {
  appended: boolean;
  duplicateBlocked: boolean;
  reason: string;
  ledger: BiophiliaLedgerEntry[];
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
    `${input.category}:${input.processCode}:${cleanSummary.toUpperCase()}`;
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
  const base: Omit<BiophiliaLedgerEntry, "hash"> = {
    seq,
    dedupKey,
    category: input.category,
    compensationCode: input.compensationCode,
    processCode: input.processCode,
    summary: cleanSummary,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_BIOPHILIA_NLS",
  };
  const hash = sha256Hex(buildPayload(base));
  return {
    appended: true,
    duplicateBlocked: false,
    reason: `Appended seq #${seq} (${dedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifyBiophiliaLedger(
  ledger: readonly BiophiliaLedgerEntry[]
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
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_BIOPHILIA_NLS") {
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
        compensationCode: e.compensationCode,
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

export function summarizeBiophiliaForExport(
  analysis: NlsEntropyAnalysis,
  ledger: readonly BiophiliaLedgerEntry[]
): BiophiliaExportSummary {
  const vfy = verifyBiophiliaLedger(ledger);
  return {
    masterBoard: BIOPHILIA_NLS_GOVERNANCE.masterBoard,
    moduleId: BIOPHILIA_NLS_GOVERNANCE.moduleId,
    isolineS: analysis.isolineS,
    isolineN: analysis.isolineN,
    interval: analysis.interval,
    compensationCode: analysis.compensationCode,
    processCode: analysis.processCode,
    bandsAboveLimitCount: analysis.bandsAboveLimitCount,
    totalEntries: vfy.totalEntries,
    valid: vfy.valid,
    headHash: vfy.headHash,
  };
}

export function loadPersistedBiophiliaBundle(): {
  ledger: BiophiliaLedgerEntry[];
  summary: BiophiliaExportSummary | null;
} {
  try {
    if (typeof localStorage === "undefined") {
      return { ledger: createInitialBiophiliaLedger(), summary: null };
    }
    const raw = localStorage.getItem(BIOPHILIA_NLS_STORAGE_KEY);
    if (!raw) {
      return { ledger: createInitialBiophiliaLedger(), summary: null };
    }
    const parsed = JSON.parse(raw) as {
      ledger?: BiophiliaLedgerEntry[];
      summary?: BiophiliaExportSummary;
    };
    const validLedger =
      Array.isArray(parsed.ledger) &&
      parsed.ledger.length > 0 &&
      verifyBiophiliaLedger(parsed.ledger).valid
        ? parsed.ledger
        : createInitialBiophiliaLedger();
    return { ledger: validLedger, summary: parsed.summary ?? null };
  } catch {
    return { ledger: createInitialBiophiliaLedger(), summary: null };
  }
}

export function savePersistedBiophiliaBundle(
  ledger: readonly BiophiliaLedgerEntry[],
  summary: BiophiliaExportSummary
): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(
        BIOPHILIA_NLS_STORAGE_KEY,
        JSON.stringify({ ledger, summary })
      );
    }
  } catch {
    // ignore storage errors
  }
}

export function readPersistedBiophiliaExportSummary(): BiophiliaExportSummary | null {
  return loadPersistedBiophiliaBundle().summary;
}

export function buildBiophiliaSe33Frame(
  analysis: NlsEntropyAnalysis,
  ledger: readonly BiophiliaLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const sum = summarizeBiophiliaForExport(analysis, ledger);
  const payload = JSON.stringify({
    mod: "BIOPHILIA_NLS_SIM",
    s: sum.isolineS,
    n: sum.isolineN,
    gap: sum.interval,
    proc: sum.processCode,
    lim: sum.bandsAboveLimitCount,
    head: sum.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x06,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_BIOPHILIA_NLS_SIM");
}

export function runAllBiophiliaSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Frequency bands match manual (9 bands, 1.8 .. 8.2 Hz)
  checks.push({
    id: "NLS_01_FREQ_BANDS",
    label: "9 organ/tissue frequency bands span 1.8 Hz to 8.2 Hz",
    passed:
      NLS_FREQUENCY_BANDS.length === 9 &&
      NLS_FREQUENCY_BANDS[0].freqHz === 1.8 &&
      NLS_FREQUENCY_BANDS[8].freqHz === 8.2,
    detail: `bands=${NLS_FREQUENCY_BANDS.length} (${NLS_FREQUENCY_BANDS[0].freqHz}..${NLS_FREQUENCY_BANDS[8].freqHz} Hz)`,
  });

  // 2. dB -> Points conversion (0..260 -> 0..6.6)
  const p0 = dbToPoints(0);
  const p130 = dbToPoints(130);
  const p260 = dbToPoints(260);
  checks.push({
    id: "NLS_02_DB_CONVERSION",
    label: "Linear dB->Points conversion maps 0->0, 130->3.3, 260->6.6",
    passed: p0 === 0 && p130 === 3.3 && p260 === 6.6,
    detail: `0->${p0}, 130->${p130}, 260->${p260}`,
  });

  // 3. Exact Python example entropy calculation (S=3.8, N=4.367, Interval=0.567, Anabolic)
  const ex = analyzeNlsEntropy(
    NLS_PRESETS.MANUAL_EXAMPLE.signalS,
    NLS_PRESETS.MANUAL_EXAMPLE.signalN
  );
  checks.push({
    id: "NLS_03_MANUAL_EXAMPLE_MATCH",
    label: "Default S/N arrays match isoline S=3.8, N=4.367, interval=0.567 (Anabolic)",
    passed:
      ex.isolineS === 3.8 &&
      ex.isolineN === 4.367 &&
      ex.interval === 0.567 &&
      ex.compensationCode === "DECOMPENSATED" &&
      ex.processCode === "ANABOLIC",
    detail: `S=${ex.isolineS}, N=${ex.isolineN}, gap=${ex.interval}, ${ex.processCode}`,
  });

  // 4. Compensated (<0.25) & Catabolic (N < S) detection
  const bal = analyzeNlsEntropy(
    NLS_PRESETS.BALANCED_COMPENSATED.signalS,
    NLS_PRESETS.BALANCED_COMPENSATED.signalN
  );
  const cat = analyzeNlsEntropy(
    NLS_PRESETS.CATABOLIC_CHRONIC.signalS,
    NLS_PRESETS.CATABOLIC_CHRONIC.signalN
  );
  checks.push({
    id: "NLS_04_BRANCH_LOGIC",
    label: "Classifies Compensated (<0.25) and Catabolic (N < S) branches accurately",
    passed:
      bal.compensationCode === "COMPENSATED" &&
      bal.processCode === "NORMAL_BALANCED" &&
      cat.compensationCode === "DECOMPENSATED" &&
      cat.processCode === "CATABOLIC",
    detail: `balGap=${bal.interval} (${bal.processCode}), catGap=${cat.interval} (${cat.processCode})`,
  });

  // 5. 180-degree phase inversion cancellation (wave + (-1 * wave) === 0)
  const waveRes = buildSampleWaveformPair(
    NLS_PRESETS.MANUAL_EXAMPLE.signalS,
    NLS_PRESETS.MANUAL_EXAMPLE.signalN
  );
  checks.push({
    id: "NLS_05_PHASE_INVERSION_180",
    label: "180° inverted waveform (-1.0 * wave) cancels input exactly to 0.000",
    passed: waveRes.maxResidual === 0 && waveRes.samples.length === 72,
    detail: `samples=${waveRes.samples.length}, maxResidual=${waveRes.maxResidual}`,
  });

  // 6. Append-only ledger dup guard & S.E.33 frame
  const l0 = createInitialBiophiliaLedger();
  const dup = appendBiophiliaEntry(l0, {
    category: "SIM_INIT",
    compensationCode: ex.compensationCode,
    processCode: ex.processCode,
    dedupKey: "BIOPHILIA_NLS:MANUAL_EXAMPLE_INIT",
    summary: "Duplicate init",
  });
  const frame = buildBiophiliaSe33Frame(ex, l0, 9991n);
  checks.push({
    id: "NLS_06_LEDGER_AND_SE33",
    label: "SHA-256 ledger blocks duplicates and builds valid S.E.33 frame (0x33)",
    passed:
      !dup.appended &&
      dup.duplicateBlocked &&
      verifyBiophiliaLedger(l0).valid &&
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
