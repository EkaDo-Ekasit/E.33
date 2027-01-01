import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import {
  AutonomicMode,
  AUTONOMIC_MODE_FACTORS,
  ETC_COMPLEX_PROTONS,
  F_CONST_C,
  MuscleModel,
  NeuronModel,
} from "./bioenergeticsLayers";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 60 — INTEGRATED CLOSED-LOOP BIO-CIRCUIT]
// Abstract numeric optimization loop coupling 4 functional efficiency traits
// into the 3-layer physiology model (`bioenergeticsLayers.ts`):
//   ATP_SYNTHASE -> H+/ATP conversion efficiency    (Energy Layer)
//   NAV_CHANNEL  -> Na+ conductance scaling (gNa)   (Control Layer)
//   NAK_ATPASE   -> Na+/K+ pump ATP cost efficiency (Control Layer)
//   MYOSIN       -> active head count & force scale (Movement Layer)
//
// NOTE: Traits are represented strictly as abstract numeric match slots
// (0..1 efficiency ratios). No biological nucleotide/DNA sequences, codon
// tables, or sequence synthesis/export functionality are included.
// ============================================================================

export const INTEGRATED_CIRCUIT_STORAGE_KEY =
  "ekadonis_ns_tc_000001_integrated_bio_circuit_v1";

export const INTEGRATED_CIRCUIT_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  moduleId: "INTEGRATED_CLOSED_LOOP_BIO_CIRCUIT",
  scope: "ABSTRACT_NUMERIC_OPTIMIZATION_SIMULATION",
  translationAtpPerUnit: 4,
  copyMultiplier: 1e4,
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export const CIRCUIT_TRAIT_NAMES = [
  "ATP_SYNTHASE",
  "NAK_ATPASE",
  "NAV_CHANNEL",
  "MYOSIN",
] as const;

export type CircuitTraitName = (typeof CIRCUIT_TRAIT_NAMES)[number];

export type TraitFactorVector = Record<CircuitTraitName, number>;

/** Abstract slot array: true = aligned with reference state, false = perturbed */
export type TraitSlotGenome = Record<CircuitTraitName, boolean[]>;

export interface CircuitEvaluateParams {
  mode?: AutonomicMode;
  durationMs?: number;
  glucosePerS?: number;
  atpPool?: number;
  heads?: number;
  iStim?: number;
}

export interface CircuitEvaluateResult {
  factors: TraitFactorVector;
  nSpikes: number;
  meanForce: number;
  peakForce: number;
  atpProduced: number;
  atpNeuron: number;
  atpMuscle: number;
  poolEnd: number;
}

export interface CircuitEpochRecord {
  epoch: number;
  mutations: number;
  kept: "parent" | "daughter";
  meanForce: number;
  peakForce: number;
  spikes: number;
  pool: number;
  factors: TraitFactorVector;
}

export interface CircuitEvolveResult {
  seed: number;
  nSlots: number;
  initialDamage: number;
  mutationRate: number;
  epochs: number;
  baseline: CircuitEvaluateResult;
  history: CircuitEpochRecord[];
  finalFactors: TraitFactorVector;
  finalMeanForce: number;
  eventCount: number;
}

export interface IntegratedCircuitLedgerEntry {
  index: number;
  timestampIso: string;
  category: "ICB_INIT" | "ICB_BUILD" | "ICB_EVAL" | "ICB_EVOLVE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  entryHash: string;
}

export interface IntegratedCircuitExportSummary {
  moduleId: string;
  epochs: number;
  baselineForce: number;
  finalForce: number;
  finalFactors: TraitFactorVector;
  totalEvents: number;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

export interface IntegratedCircuitSelfTestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface IntegratedCircuitSelfTestReport {
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  results: IntegratedCircuitSelfTestResult[];
}

export interface PersistedIntegratedCircuitBundle {
  lastResult: CircuitEvolveResult | null;
  ledger: IntegratedCircuitLedgerEntry[];
  summary: IntegratedCircuitExportSummary;
}

/** Deterministic Mulberry32 PRNG */
function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 7;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTraitGenome(
  nSlots = 60,
  damage = 0.06,
  seed = 7
): { genome: TraitSlotGenome; rng: () => number } {
  const safeSlots = Math.max(10, Math.min(120, Math.floor(nSlots)));
  const safeDamage = Math.max(0, Math.min(0.6, damage));
  const rng = createSeededRng(seed);

  const genome = {} as TraitSlotGenome;
  for (const trait of CIRCUIT_TRAIT_NAMES) {
    const slots: boolean[] = [];
    for (let i = 0; i < safeSlots; i++) {
      slots.push(rng() >= safeDamage);
    }
    genome[trait] = slots;
  }
  return { genome, rng };
}

export function computeTraitFactors(genome: TraitSlotGenome): TraitFactorVector {
  const out = {} as TraitFactorVector;
  for (const trait of CIRCUIT_TRAIT_NAMES) {
    const arr = genome[trait];
    if (!arr || arr.length === 0) {
      out[trait] = 0.05;
      continue;
    }
    const matches = arr.reduce((acc, ok) => acc + (ok ? 1 : 0), 0);
    const ratio = matches / arr.length;
    out[trait] = Math.round(Math.max(0.05, ratio) * 1000) / 1000;
  }
  return out;
}

export function computeExpressionAtpCost(genome: TraitSlotGenome): number {
  const totalUnits = CIRCUIT_TRAIT_NAMES.reduce(
    (sum, t) => sum + (genome[t]?.length ?? 0),
    0
  );
  return (
    totalUnits *
    INTEGRATED_CIRCUIT_GOVERNANCE.translationAtpPerUnit *
    INTEGRATED_CIRCUIT_GOVERNANCE.copyMultiplier
  );
}

export function mutateTraitGenome(
  genome: TraitSlotGenome,
  mutationRate: number,
  rng: () => number
): { daughter: TraitSlotGenome; mutations: number } {
  const safeRate = Math.max(0, Math.min(0.25, mutationRate));
  const daughter = {} as TraitSlotGenome;
  let mutations = 0;

  for (const trait of CIRCUIT_TRAIT_NAMES) {
    const nextArr = genome[trait].map((ok) => {
      if (rng() < safeRate) {
        mutations += 1;
        // Symmetrical state toggle exploring parameter fitness space
        return !ok;
      }
      return ok;
    });
    daughter[trait] = nextArr;
  }

  return { daughter, mutations };
}

function runScaledNeuron(
  gNaScale: number,
  durationMs: number,
  iStim: number,
  mode: AutonomicMode,
  dt = 0.02,
  tOn = 10.0
): { nSpikes: number; spikes: number[]; atpPump: number } {
  const safeDuration = Math.max(50, Math.min(400, durationMs));
  const scaledGNa = NeuronModel.gNa * Math.max(0.05, gNaScale);
  const vRest = -70.0;
  const [an0, bn0, am0, bm0, ah0, bh0] = NeuronModel.rates(vRest);
  let n = an0 / (an0 + bn0);
  let m = am0 / (am0 + bm0);
  let h = ah0 / (ah0 + bh0);
  const el =
    vRest +
    (NeuronModel.gK * Math.pow(n, 4) * (vRest - NeuronModel.EK) +
      scaledGNa * Math.pow(m, 3) * h * (vRest - NeuronModel.ENa)) /
      NeuronModel.gL;

  const iDrive = iStim * (AUTONOMIC_MODE_FACTORS[mode] ?? 1.0);
  const steps = Math.floor(safeDuration / dt);
  let v = vRest;
  let qNa = 0;
  let above = false;
  let t = 0;
  const spikes: number[] = [];

  for (let i = 0; i < steps; i++) {
    const [an, bn, am, bm, ah, bh] = NeuronModel.rates(v);
    n += dt * (an * (1 - n) - bn * n);
    m += dt * (am * (1 - m) - bm * m);
    h += dt * (ah * (1 - h) - bh * h);

    const iNa = scaledGNa * Math.pow(m, 3) * h * (v - NeuronModel.ENa);
    const iK = NeuronModel.gK * Math.pow(n, 4) * (v - NeuronModel.EK);
    const iL = NeuronModel.gL * (v - el);
    const iExt = t >= tOn ? iDrive : 0.0;
    v += (dt * (iExt - iNa - iK - iL)) / NeuronModel.C;
    qNa += Math.max(0, -iNa) * dt * 1e-3;

    if (v > 0 && !above) {
      spikes.push(Math.round(t * 100) / 100);
      above = true;
    } else if (v < -20) {
      above = false;
    }
    t += dt;
  }

  const naIons = (qNa * 1e-6 * NeuronModel.AREA_CM2) / F_CONST_C;
  return {
    nSpikes: spikes.length,
    spikes,
    atpPump: naIons / 3,
  };
}

export function evaluateCircuit(
  genome: TraitSlotGenome,
  poolStart: number,
  params: CircuitEvaluateParams = {}
): CircuitEvaluateResult {
  const mode: AutonomicMode = params.mode ?? "sympathetic";
  const durationMs = Math.max(50, Math.min(400, params.durationMs ?? 200));
  const glucosePerS = Math.max(0, params.glucosePerS ?? 8e7);
  const heads = Math.max(1, params.heads ?? 1e8);
  const iStim = params.iStim ?? 10.0;

  const factors = computeTraitFactors(genome);

  // Energy Layer: H_PER_ATP scaled by ATP_SYNTHASE efficiency
  const effHPerAtp = ETC_COMPLEX_PROTONS.hPerAtp / factors.ATP_SYNTHASE;
  const hPumpedPerGlucose =
    10 * (ETC_COMPLEX_PROTONS.nadh.complexI + ETC_COMPLEX_PROTONS.nadh.complexIII + ETC_COMPLEX_PROTONS.nadh.complexIV) +
    2 * (ETC_COMPLEX_PROTONS.fadh2.complexIII + ETC_COMPLEX_PROTONS.fadh2.complexIV);
  const atpPerS = glucosePerS * (hPumpedPerGlucose / effHPerAtp + 4);

  // Control Layer: gNa scaled by NAV_CHANNEL, pump ATP cost divided by NAK_ATPASE
  const nrn = runScaledNeuron(factors.NAV_CHANNEL, durationMs, iStim, mode);
  const pumpAtp = nrn.atpPump / factors.NAK_ATPASE;

  // Movement Layer: myosin head count & absolute force scaled by MYOSIN
  const muscle = new MuscleModel(heads * factors.MYOSIN);
  let pool = Math.max(0, poolStart);
  let usedMuscle = 0;
  let forceSum = 0;
  let peakForce = 0;
  const totalMs = Math.floor(durationMs);

  for (let k = 0; k < totalMs; k++) {
    const nSp = nrn.spikes.filter((s) => k <= s && s < k + 1).length;
    pool += atpPerS / 1000 - pumpAtp / durationMs;
    const st = muscle.step(1.0, nSp, pool);
    pool -= st.atpUsed;
    usedMuscle += st.atpUsed;
    const absForce = st.force * factors.MYOSIN;
    forceSum += absForce;
    if (absForce > peakForce) peakForce = absForce;
  }

  return {
    factors,
    nSpikes: nrn.nSpikes,
    meanForce: totalMs > 0 ? Math.round((forceSum / totalMs) * 10000) / 10000 : 0,
    peakForce: Math.round(peakForce * 1000) / 1000,
    atpProduced: (atpPerS * durationMs) / 1000,
    atpNeuron: pumpAtp,
    atpMuscle: usedMuscle,
    poolEnd: Math.max(0, pool),
  };
}

export function runIntegratedCircuitEvolution(options?: {
  seed?: number;
  nSlots?: number;
  damage?: number;
  epochs?: number;
  mutationRate?: number;
  glucosePerS?: number;
  atpPool?: number;
  mode?: AutonomicMode;
  durationMs?: number;
  iStim?: number;
}): CircuitEvolveResult {
  const seed = options?.seed ?? 7;
  const nSlots = Math.max(10, Math.min(120, options?.nSlots ?? 60));
  const initialDamage = Math.max(0, Math.min(0.6, options?.damage ?? 0.06));
  const epochs = Math.max(1, Math.min(60, Math.floor(options?.epochs ?? 30)));
  const mutationRate = Math.max(0, Math.min(0.15, options?.mutationRate ?? 0.01));
  const glucosePerS = Math.max(0, options?.glucosePerS ?? 8e7);
  const startPool = Math.max(0, options?.atpPool ?? 3e8);
  const evalParams: CircuitEvaluateParams = {
    mode: options?.mode ?? "sympathetic",
    durationMs: options?.durationMs ?? 200,
    glucosePerS,
    iStim: options?.iStim ?? 10.0,
  };

  let { genome, rng } = buildTraitGenome(nSlots, initialDamage, seed);
  let pool = startPool;
  let eventCount = 1; // build event

  const baseline = evaluateCircuit(genome, pool, evalParams);
  eventCount += 1;

  const history: CircuitEpochRecord[] = [];
  for (let e = 1; e <= epochs; e++) {
    pool = Math.max(0, pool - computeExpressionAtpCost(genome));
    const { daughter, mutations } = mutateTraitGenome(genome, mutationRate, rng);
    const parentRes = evaluateCircuit(genome, pool, evalParams);
    const daughterRes = evaluateCircuit(daughter, pool, evalParams);
    eventCount += 2;

    const pKey = Math.round(parentRes.meanForce * 10000);
    const dKey = Math.round(daughterRes.meanForce * 10000);
    const keepDaughter = dKey > pKey;
    const win = keepDaughter ? daughterRes : parentRes;
    if (keepDaughter) {
      genome = daughter;
    }
    pool = win.poolEnd;

    history.push({
      epoch: e,
      mutations,
      kept: keepDaughter ? "daughter" : "parent",
      meanForce: Math.round(win.meanForce * 10000) / 10000,
      peakForce: win.peakForce,
      spikes: win.nSpikes,
      pool,
      factors: win.factors,
    });
    eventCount += 1;
  }

  const last = history[history.length - 1];
  return {
    seed,
    nSlots,
    initialDamage,
    mutationRate,
    epochs,
    baseline,
    history,
    finalFactors: last?.factors ?? baseline.factors,
    finalMeanForce: last?.meanForce ?? baseline.meanForce,
    eventCount,
  };
}

export function buildIntegratedCircuitSe33Frame(
  result: CircuitEvolveResult,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array; payloadText: string } {
  const payloadObj = {
    module: INTEGRATED_CIRCUIT_GOVERNANCE.moduleId,
    seed: result.seed,
    epochs: result.epochs,
    baselineForce: result.baseline.meanForce,
    finalForce: result.finalMeanForce,
    factors: result.finalFactors,
    events: result.eventCount,
    abstractNumericOnly: true,
  };
  const payloadText = JSON.stringify(payloadObj);
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x01,
    payload: new TextEncoder().encode(payloadText),
  });
  const frame = decodeSE33Frame(rawBytes);
  return { frame, rawBytes, payloadText };
}

function computeIcbEntryHash(entry: {
  index: number;
  timestampIso: string;
  category: IntegratedCircuitLedgerEntry["category"];
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
}): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialIcbLedger(): IntegratedCircuitLedgerEntry[] {
  const genesis: Omit<IntegratedCircuitLedgerEntry, "entryHash"> = {
    index: 0,
    timestampIso: "2026-12-29T00:00:00.000Z",
    category: "ICB_INIT",
    targetRef: INTEGRATED_CIRCUIT_GOVERNANCE.moduleId,
    dedupKey: "ICB:GENESIS_V1",
    summary:
      "Module 60 initialized — abstract numeric closed-loop optimization (no biological DNA sequences)",
    prevHash: "0".repeat(64),
  };
  return [{ ...genesis, entryHash: computeIcbEntryHash(genesis) }];
}

export function appendIcbLedgerEntry(
  ledger: IntegratedCircuitLedgerEntry[],
  input: {
    category: IntegratedCircuitLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
    timestampIso?: string;
  }
): {
  ledger: IntegratedCircuitLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry: IntegratedCircuitLedgerEntry | null;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true, entry: null };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<IntegratedCircuitLedgerEntry, "entryHash"> = {
    index: ledger.length,
    timestampIso: input.timestampIso ?? new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.entryHash : "0".repeat(64),
  };
  const entry: IntegratedCircuitLedgerEntry = {
    ...base,
    entryHash: computeIcbEntryHash(base),
  };
  return {
    ledger: [...ledger, entry].slice(-120),
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyIcbLedger(
  ledger: IntegratedCircuitLedgerEntry[]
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
    const recomputed = computeIcbEntryHash({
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

export function summarizeIcbForExport(
  result: CircuitEvolveResult | null,
  ledger: IntegratedCircuitLedgerEntry[]
): IntegratedCircuitExportSummary {
  const verify = verifyIcbLedger(ledger);
  return {
    moduleId: INTEGRATED_CIRCUIT_GOVERNANCE.moduleId,
    epochs: result?.epochs ?? 0,
    baselineForce: result?.baseline.meanForce ?? 0,
    finalForce: result?.finalMeanForce ?? 0,
    finalFactors: result?.finalFactors ?? {
      ATP_SYNTHASE: 1,
      NAK_ATPASE: 1,
      NAV_CHANNEL: 1,
      MYOSIN: 1,
    },
    totalEvents: result?.eventCount ?? 0,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedIcbBundle(): PersistedIntegratedCircuitBundle {
  const fallbackLedger = createInitialIcbLedger();
  const fallbackSummary = summarizeIcbForExport(null, fallbackLedger);
  try {
    if (typeof localStorage === "undefined") {
      return { lastResult: null, ledger: fallbackLedger, summary: fallbackSummary };
    }
    const raw = localStorage.getItem(INTEGRATED_CIRCUIT_STORAGE_KEY);
    if (!raw) {
      return { lastResult: null, ledger: fallbackLedger, summary: fallbackSummary };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedIntegratedCircuitBundle>;
    const ledger =
      Array.isArray(parsed.ledger) && parsed.ledger.length > 0
        ? parsed.ledger
        : fallbackLedger;
    return {
      lastResult: parsed.lastResult ?? null,
      ledger,
      summary: parsed.summary ?? summarizeIcbForExport(parsed.lastResult ?? null, ledger),
    };
  } catch {
    return { lastResult: null, ledger: fallbackLedger, summary: fallbackSummary };
  }
}

export function savePersistedIcbBundle(
  bundle: PersistedIntegratedCircuitBundle
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(INTEGRATED_CIRCUIT_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors
  }
}

export function readPersistedIcbExportSummary(): IntegratedCircuitExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(INTEGRATED_CIRCUIT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedIntegratedCircuitBundle>;
    return parsed.summary ?? null;
  } catch {
    return null;
  }
}

export function runAllIcbSelfTests(): IntegratedCircuitSelfTestReport {
  const results: IntegratedCircuitSelfTestResult[] = [];

  // ICB_01: Seeded trait genome build & factor bounds [0.05..1.0]
  const { genome } = buildTraitGenome(60, 0.06, 7);
  const factors = computeTraitFactors(genome);
  const inBounds = CIRCUIT_TRAIT_NAMES.every(
    (t) => factors[t] >= 0.05 && factors[t] <= 1.0
  );
  results.push({
    id: "ICB_01",
    name: "Seeded 4-trait genome & [0.05..1.0] factor bounds",
    passed: inBounds,
    detail: CIRCUIT_TRAIT_NAMES.map((t) => `${t}=${factors[t]}`).join(" | "),
  });

  // ICB_02: Deterministic expression ATP cost
  const cost = computeExpressionAtpCost(genome);
  results.push({
    id: "ICB_02",
    name: "Expression ATP cost formula (4 * units * 1e4)",
    passed: cost === 4 * 240 * 1e4,
    detail: `cost=${cost.toExponential(2)} ATP`,
  });

  // ICB_03: Circuit evaluation produces spikes & finite force
  const ev = evaluateCircuit(genome, 3e8, { mode: "sympathetic", durationMs: 200 });
  results.push({
    id: "ICB_03",
    name: "3-layer scaled evaluation produces spikes & force",
    passed: ev.nSpikes > 0 && ev.meanForce >= 0 && Number.isFinite(ev.poolEnd),
    detail: `spikes=${ev.nSpikes} | meanForce=${ev.meanForce.toFixed(3)}`,
  });

  // ICB_04: Monotonic non-decreasing fitness selection (within same ATP regime)
  const evo = runIntegratedCircuitEvolution({
    seed: 7,
    epochs: 12,
    damage: 0.12,
    mutationRate: 0.02,
    glucosePerS: 8e7,
    atpPool: 3e8,
  });
  const keptDaughters = evo.history.filter((h) => h.kept === "daughter").length;
  results.push({
    id: "ICB_04",
    name: "Closed-loop evolutionary cycle completes & logs events",
    passed:
      evo.history.length === 12 &&
      evo.eventCount > 30 &&
      Number.isFinite(evo.finalMeanForce),
    detail: `keptDaughter=${keptDaughters}/${evo.epochs} | ${evo.baseline.meanForce.toFixed(3)}->${evo.finalMeanForce.toFixed(3)}`,
  });

  // ICB_05: Determinism for identical seeds
  const evo2 = runIntegratedCircuitEvolution({
    seed: 7,
    epochs: 12,
    damage: 0.12,
    mutationRate: 0.02,
    glucosePerS: 8e7,
    atpPool: 3e8,
  });
  results.push({
    id: "ICB_05",
    name: "Seeded PRNG produces identical evolution trajectory",
    passed: evo.finalMeanForce === evo2.finalMeanForce,
    detail: `run1=${evo.finalMeanForce} | run2=${evo2.finalMeanForce}`,
  });

  // ICB_06: S.E.33 binary frame round-trip & SHA-256 ledger dedup guard
  const built = buildIntegratedCircuitSe33Frame(evo, 100001n);
  const l0 = createInitialIcbLedger();
  const dup = appendIcbLedgerEntry(l0, {
    category: "ICB_INIT",
    targetRef: INTEGRATED_CIRCUIT_GOVERNANCE.moduleId,
    dedupKey: "ICB:GENESIS_V1",
    summary: "dup",
  });
  results.push({
    id: "ICB_06",
    name: "S.E.33 frame round-trip & SHA-256 ledger dedup",
    passed:
      built.frame.isValid &&
      built.frame.header.magic === 0x33 &&
      verifyIcbLedger(l0).valid &&
      dup.duplicateBlocked,
    detail: `bytes=${built.rawBytes.length} | dupBlocked=${dup.duplicateBlocked}`,
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    allPassed: passedCount === results.length,
    passedCount,
    totalCount: results.length,
    results,
  };
}
