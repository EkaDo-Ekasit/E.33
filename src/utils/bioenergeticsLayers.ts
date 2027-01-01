import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 59 — BIOENERGETICS 3-LAYER SIMULATION]
// Educational in-silico physiology model ported from `bioenergetics_layers.py`:
//   01 ENERGY   : ETC (Complex I/III/IV) -> H+ gradient -> ATP (with O2 limit)
//   02 CONTROL  : Hodgkin-Huxley neuron -> Na+ influx -> Na+/K+-ATPase cost
//   03 MOVEMENT : Ca2+ Hill-equation myosin/actin cross-bridge -> force & ATP
//
// Uses a generic host/plugin contract (`SimulationPlugin`) decoupled from any
// DNA synthesis or sequence export functionality. Non-clinical simulation only.
// ============================================================================

export const BIOENERGETICS_STORAGE_KEY =
  "ekadonis_ns_tc_000001_bioenergetics_layers_v1";

export const F_CONST_C = 1.602e-19; // Elementary charge per ion (C)

export const BIOENERGETICS_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  moduleId: "BIOENERGETICS_3_LAYER_SIM",
  scope: "NON_CLINICAL_EDUCATIONAL_SIMULATION",
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export type AutonomicMode = "rest" | "parasympathetic" | "sympathetic";

export const AUTONOMIC_MODE_FACTORS: Record<AutonomicMode, number> = {
  rest: 0.0,
  parasympathetic: 0.4,
  sympathetic: 1.5,
};

export const MUSCLE_CROSS_BRIDGE_STAGES: ReadonlyArray<string> = [
  "Ca2+ จับ Troponin",
  "Tropomyosin เปิดจุดจับ Actin",
  "Myosin จับ Actin",
  "ปล่อย Pi → Power Stroke",
  "ATP จับ Myosin → หลุดจาก Actin",
  "ATP → ADP + Pi ง้างหัว Myosin",
];

export const ETC_COMPLEX_PROTONS = {
  nadh: { complexI: 4, complexIII: 4, complexIV: 2 }, // 10 H+ / NADH
  fadh2: { complexI: 0, complexIII: 4, complexIV: 2 }, // 6 H+ / FADH2 (bypasses Complex I)
  hPerAtp: 4,
} as const;

export interface EnergyOxidizeResult {
  nadhUsed: number;
  fadh2Used: number;
  o2Used: number;
  h2o: number;
  hPumped: number;
  atp: number;
  o2Limited: boolean;
  complexIProtons: number;
  complexIIIProtons: number;
  complexIVProtons: number;
}

export interface NeuronTracePoint {
  tMs: number;
  vMv: number;
}

export interface NeuronRunResult {
  mode: AutonomicMode;
  spikes: number[];
  nSpikes: number;
  rateHz: number;
  vRest: number;
  vPeak: number;
  naIons: number;
  atpPump: number;
  voltageTrace: NeuronTracePoint[];
}

export interface MuscleStepResult {
  atpUsed: number;
  force: number;
  ca: number;
}

export interface BioenergeticsRunParams {
  mode?: AutonomicMode;
  durationMs?: number;
  glucosePerS?: number;
  atpPool?: number;
  heads?: number;
  iStim?: number;
  o2PerS?: number;
  vRest?: number;
}

export interface BioenergeticsRunResult {
  mode: AutonomicMode;
  durationMs: number;
  nSpikes: number;
  rateHz: number;
  vPeak: number;
  spikes: number[];
  atpProduced: number;
  atpNeuron: number;
  atpMuscle: number;
  atpPoolStart: number;
  atpPoolEnd: number;
  peakForce: number;
  o2Limited: boolean;
  forceTrace: Array<{ tMs: number; force: number; ca: number; pool: number }>;
  voltageTrace: NeuronTracePoint[];
}

export interface BioenergeticsLedgerEntry {
  index: number;
  timestampIso: string;
  category: "BIO_INIT" | "BIO_RUN" | "BIO_ENERGY" | "BIO_MODE_SWEEP" | "BIO_PLUGIN";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  entryHash: string;
}

export interface BioenergeticsExportSummary {
  moduleId: string;
  mode: AutonomicMode;
  nSpikes: number;
  rateHz: number;
  peakForce: number;
  atpPerGlucose: number;
  o2Limited: boolean;
  totalRuns: number;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

export interface BioenergeticsSelfTestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface BioenergeticsSelfTestReport {
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  results: BioenergeticsSelfTestResult[];
}

export interface PersistedBioenergeticsBundle {
  lastRun: BioenergeticsRunResult | null;
  ledger: BioenergeticsLedgerEntry[];
  summary: BioenergeticsExportSummary;
}

// ---------- Generic Plugin Interface ----------
export interface SimulationHost {
  registerPlugin?: (plugin: SimulationPlugin) => void;
  emit?: (event: string, payload: Record<string, unknown>) => void;
}

export abstract class SimulationPlugin {
  abstract readonly name: string;
  readonly version: string = "0.1.0";
  host: SimulationHost | null = null;
  connected = false;

  connect(host: SimulationHost): void {
    this.host = host;
    host.registerPlugin?.(this);
    this.connected = true;
    this.onConnect();
  }

  disconnect(): void {
    this.connected = false;
    this.host = null;
  }

  emit(event: string, payload: Record<string, unknown>): void {
    this.host?.emit?.(`${this.name}.${event}`, payload);
  }

  protected onConnect(): void {
    // Optional lifecycle hook
  }

  abstract invoke(
    command: string,
    params?: Record<string, unknown>
  ): Record<string, unknown>;
}

// ---------- 01 ENERGY LAYER ----------
export class EnergyLayer {
  oxidize(nadh: number, fadh2: number, o2: number = Infinity): EnergyOxidizeResult {
    const safeNadh = Math.max(0, Number.isFinite(nadh) ? nadh : 0);
    const safeFadh2 = Math.max(0, Number.isFinite(fadh2) ? fadh2 : 0);
    const safeO2 = Number.isNaN(o2) ? Infinity : Math.max(0, o2);

    const need = 0.5 * (safeNadh + safeFadh2);
    const s = need > 0 ? Math.min(1.0, safeO2 / need) : 1.0;
    const nadhUsed = safeNadh * s;
    const fadh2Used = safeFadh2 * s;

    const complexIProtons = nadhUsed * ETC_COMPLEX_PROTONS.nadh.complexI;
    const complexIIIProtons =
      nadhUsed * ETC_COMPLEX_PROTONS.nadh.complexIII +
      fadh2Used * ETC_COMPLEX_PROTONS.fadh2.complexIII;
    const complexIVProtons =
      nadhUsed * ETC_COMPLEX_PROTONS.nadh.complexIV +
      fadh2Used * ETC_COMPLEX_PROTONS.fadh2.complexIV;
    const hPumped = complexIProtons + complexIIIProtons + complexIVProtons;
    const o2Used = 0.5 * (nadhUsed + fadh2Used);

    return {
      nadhUsed,
      fadh2Used,
      o2Used,
      h2o: o2Used * 2,
      hPumped,
      atp: hPumped / ETC_COMPLEX_PROTONS.hPerAtp,
      o2Limited: s < 1.0,
      complexIProtons,
      complexIIIProtons,
      complexIVProtons,
    };
  }

  glucose(n: number, o2: number = Infinity): EnergyOxidizeResult {
    const safeN = Math.max(0, Number.isFinite(n) ? n : 0);
    const r = this.oxidize(10 * safeN, 2 * safeN, o2);
    return {
      ...r,
      atp: r.atp + 4 * safeN, // substrate-level ATP
    };
  }
}

// ---------- 02 CONTROL LAYER (Hodgkin-Huxley) ----------
function vtrap(x: number, y: number): number {
  return Math.abs(x) < 1e-7 ? y : x / (1 - Math.exp(-x / y));
}

export class NeuronModel {
  static readonly C = 1.0;
  static readonly gNa = 120.0;
  static readonly gK = 36.0;
  static readonly gL = 0.3;
  static readonly ENa = 50.0;
  static readonly EK = -77.0;
  static readonly AREA_CM2 = 1.26e-5; // ~20 um soma

  readonly vRest: number;
  readonly EL: number;
  v: number;
  n: number;
  m: number;
  h: number;

  static rates(v: number): [number, number, number, number, number, number] {
    const an = 0.01 * vtrap(v + 55, 10);
    const bn = 0.125 * Math.exp(-(v + 65) / 80);
    const am = 0.1 * vtrap(v + 40, 10);
    const bm = 4 * Math.exp(-(v + 65) / 18);
    const ah = 0.07 * Math.exp(-(v + 65) / 20);
    const bh = 1 / (1 + Math.exp(-(v + 35) / 10));
    return [an, bn, am, bm, ah, bh];
  }

  constructor(vRest = -70.0) {
    this.vRest = vRest;
    const [an, bn, am, bm, ah, bh] = NeuronModel.rates(vRest);
    const n = an / (an + bn);
    const m = am / (am + bm);
    const h = ah / (ah + bh);
    this.EL =
      vRest +
      (NeuronModel.gK * Math.pow(n, 4) * (vRest - NeuronModel.EK) +
        NeuronModel.gNa * Math.pow(m, 3) * h * (vRest - NeuronModel.ENa)) /
        NeuronModel.gL;
    this.v = vRest;
    this.n = n;
    this.m = m;
    this.h = h;
  }

  run(
    durationMs = 200,
    iStim = 10.0,
    mode: AutonomicMode = "parasympathetic",
    dt = 0.01,
    tOn = 10.0
  ): NeuronRunResult {
    const safeDuration = Math.max(20, Math.min(600, durationMs));
    const safeDt = Math.max(0.005, Math.min(0.025, dt));
    const iDrive = iStim * (AUTONOMIC_MODE_FACTORS[mode] ?? 1.0);
    const steps = Math.floor(safeDuration / safeDt);
    const sampleEvery = Math.max(1, Math.floor(steps / 300));

    const spikes: number[] = [];
    const voltageTrace: NeuronTracePoint[] = [];
    let qNa = 0.0;
    let vmax = this.v;
    let above = false;
    let t = 0.0;

    for (let i = 0; i < steps; i++) {
      const [an, bn, am, bm, ah, bh] = NeuronModel.rates(this.v);
      this.n += safeDt * (an * (1 - this.n) - bn * this.n);
      this.m += safeDt * (am * (1 - this.m) - bm * this.m);
      this.h += safeDt * (ah * (1 - this.h) - bh * this.h);

      const iNa =
        NeuronModel.gNa * Math.pow(this.m, 3) * this.h * (this.v - NeuronModel.ENa);
      const iK = NeuronModel.gK * Math.pow(this.n, 4) * (this.v - NeuronModel.EK);
      const iL = NeuronModel.gL * (this.v - this.EL);
      const iExt = t >= tOn ? iDrive : 0.0;

      this.v += (safeDt * (iExt - iNa - iK - iL)) / NeuronModel.C;
      qNa += Math.max(0.0, -iNa) * safeDt * 1e-3;
      if (this.v > vmax) vmax = this.v;

      if (this.v > 0 && !above) {
        spikes.push(Math.round(t * 100) / 100);
        above = true;
      } else if (this.v < -20) {
        above = false;
      }

      if (i % sampleEvery === 0) {
        voltageTrace.push({
          tMs: Math.round(t * 10) / 10,
          vMv: Math.round(this.v * 10) / 10,
        });
      }

      t += safeDt;
    }

    const naIons = (qNa * 1e-6 * NeuronModel.AREA_CM2) / F_CONST_C;
    return {
      mode,
      spikes,
      nSpikes: spikes.length,
      rateHz: spikes.length / (safeDuration / 1000),
      vRest: this.vRest,
      vPeak: Math.round(vmax * 10) / 10,
      naIons,
      atpPump: naIons / 3,
      voltageTrace,
    };
  }
}

// ---------- 03 MOVEMENT LAYER (Myosin/Actin Cross-Bridge) ----------
export class MuscleModel {
  readonly heads: number;
  readonly kcat: number;
  readonly caPulse: number;
  readonly caTauMs: number;
  readonly kHalf: number;
  readonly hill: number;
  ca = 0.0;

  constructor(
    heads = 1e8,
    kcat = 5.0,
    caPulse = 1.0,
    caTauMs = 30.0,
    kHalf = 0.5,
    hill = 2
  ) {
    this.heads = Math.max(1, heads);
    this.kcat = kcat;
    this.caPulse = caPulse;
    this.caTauMs = caTauMs;
    this.kHalf = kHalf;
    this.hill = hill;
  }

  step(dtMs: number, nSpikes: number, atpAvailable: number): MuscleStepResult {
    this.ca = this.ca * Math.exp(-dtMs / this.caTauMs) + this.caPulse * nSpikes;
    const caPow = Math.pow(this.ca, this.hill);
    const kPow = Math.pow(this.kHalf, this.hill);
    const act = caPow + kPow > 0 ? caPow / (caPow + kPow) : 0;
    const want = (this.heads * act * this.kcat * dtMs) / 1000;
    const used = Math.min(want, Math.max(0.0, atpAvailable));
    return {
      atpUsed: used,
      force: act * (want > 0 ? used / want : 1.0),
      ca: this.ca,
    };
  }
}

// ---------- Combined Plugin ----------
export class BioenergeticsPlugin extends SimulationPlugin {
  readonly name = "bioenergetics";

  invoke(
    command: string,
    params: Record<string, unknown> = {}
  ): Record<string, unknown> {
    try {
      let result: Record<string, unknown>;
      if (command === "energy") {
        const glucose = Number(params.glucose ?? 1);
        const o2 = params.o2 === undefined ? Infinity : Number(params.o2);
        result = { ...new EnergyLayer().glucose(glucose, o2) };
      } else if (command === "neuron") {
        const vRest = Number(params.vRest ?? -70);
        const durationMs = Number(params.durationMs ?? 200);
        const iStim = Number(params.iStim ?? 10);
        const mode = (params.mode as AutonomicMode) ?? "parasympathetic";
        result = { ...new NeuronModel(vRest).run(durationMs, iStim, mode) };
      } else if (command === "muscle_cycle") {
        result = { stages: [...MUSCLE_CROSS_BRIDGE_STAGES] };
      } else if (command === "run") {
        result = { ...this.run(params as BioenergeticsRunParams) };
      } else {
        return {
          ok: false,
          error: `unknown command: ${command}`,
          available: ["energy", "neuron", "muscle_cycle", "run"],
        };
      }
      result.ok = true;
      this.emit(command, result);
      return result;
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  run(params: BioenergeticsRunParams = {}): BioenergeticsRunResult {
    const mode: AutonomicMode = params.mode ?? "sympathetic";
    const durationMs = Math.max(50, Math.min(600, params.durationMs ?? 300));
    const glucosePerS = Math.max(0, params.glucosePerS ?? 2e8);
    const atpPoolStart = Math.max(0, params.atpPool ?? 1e9);
    const heads = Math.max(1, params.heads ?? 1e8);
    const iStim = params.iStim ?? 10.0;
    const o2PerS = params.o2PerS ?? Infinity;
    const vRest = params.vRest ?? -70.0;

    const nrn = new NeuronModel(vRest).run(durationMs, iStim, mode);
    const energyRate = new EnergyLayer().glucose(glucosePerS, o2PerS);
    const atpPerS = energyRate.atp;
    const muscle = new MuscleModel(heads);

    let pool = atpPoolStart;
    const dt = 1.0;
    let usedMuscle = 0.0;
    let peakForce = 0.0;
    const forceTrace: BioenergeticsRunResult["forceTrace"] = [];
    const totalSteps = Math.floor(durationMs / dt);
    const sampleStep = Math.max(1, Math.floor(totalSteps / 60));

    for (let k = 0; k < totalSteps; k++) {
      const nSp = nrn.spikes.filter((s) => k * dt <= s && s < (k + 1) * dt).length;
      pool += (atpPerS * dt) / 1000;
      pool -= (nrn.atpPump * dt) / durationMs;
      const st = muscle.step(dt, nSp, pool);
      pool -= st.atpUsed;
      usedMuscle += st.atpUsed;
      if (st.force > peakForce) peakForce = st.force;

      if (k % sampleStep === 0 || k === totalSteps - 1) {
        forceTrace.push({
          tMs: k * dt,
          force: Math.round(st.force * 1000) / 1000,
          ca: Math.round(st.ca * 1000) / 1000,
          pool: Math.max(0, pool),
        });
      }
    }

    return {
      mode,
      durationMs,
      nSpikes: nrn.nSpikes,
      rateHz: Math.round(nrn.rateHz * 10) / 10,
      vPeak: nrn.vPeak,
      spikes: nrn.spikes,
      atpProduced: (atpPerS * durationMs) / 1000,
      atpNeuron: nrn.atpPump,
      atpMuscle: usedMuscle,
      atpPoolStart,
      atpPoolEnd: pool,
      peakForce: Math.round(peakForce * 1000) / 1000,
      o2Limited: energyRate.o2Limited,
      forceTrace,
      voltageTrace: nrn.voltageTrace,
    };
  }
}

export function runAutonomicModeSweep(
  baseParams?: Omit<BioenergeticsRunParams, "mode">
): BioenergeticsRunResult[] {
  const plugin = new BioenergeticsPlugin();
  return (["rest", "parasympathetic", "sympathetic"] as AutonomicMode[]).map(
    (mode) => plugin.run({ ...baseParams, mode })
  );
}

export function formatSciNumber(value: number): string {
  if (!Number.isFinite(value)) return "∞";
  if (Math.abs(value) === 0) return "0";
  if (Math.abs(value) >= 1e5 || Math.abs(value) < 1e-2) {
    return value.toExponential(2);
  }
  return value.toFixed(1);
}

export function buildBioenergeticsSe33Frame(
  run: BioenergeticsRunResult,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array; payloadText: string } {
  const payloadObj = {
    module: BIOENERGETICS_GOVERNANCE.moduleId,
    mode: run.mode,
    nSpikes: run.nSpikes,
    rateHz: run.rateHz,
    vPeakMv: run.vPeak,
    peakForce: run.peakForce,
    o2Limited: run.o2Limited,
    atpProduced: Math.round(run.atpProduced),
    atpNeuron: Math.round(run.atpNeuron),
    atpMuscle: Math.round(run.atpMuscle),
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

function computeBioEntryHash(entry: {
  index: number;
  timestampIso: string;
  category: BioenergeticsLedgerEntry["category"];
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
}): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialBioenergeticsLedger(): BioenergeticsLedgerEntry[] {
  const genesis: Omit<BioenergeticsLedgerEntry, "entryHash"> = {
    index: 0,
    timestampIso: "2026-12-29T00:00:00.000Z",
    category: "BIO_INIT",
    targetRef: BIOENERGETICS_GOVERNANCE.moduleId,
    dedupKey: "BIOENERGETICS:GENESIS_V1",
    summary:
      "Module 59 initialized — 3-layer ATP -> Hodgkin-Huxley -> Cross-Bridge educational simulator",
    prevHash: "0".repeat(64),
  };
  return [{ ...genesis, entryHash: computeBioEntryHash(genesis) }];
}

export function appendBioenergeticsLedgerEntry(
  ledger: BioenergeticsLedgerEntry[],
  input: {
    category: BioenergeticsLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
    timestampIso?: string;
  }
): {
  ledger: BioenergeticsLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry: BioenergeticsLedgerEntry | null;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true, entry: null };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<BioenergeticsLedgerEntry, "entryHash"> = {
    index: ledger.length,
    timestampIso: input.timestampIso ?? new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.entryHash : "0".repeat(64),
  };
  const entry: BioenergeticsLedgerEntry = {
    ...base,
    entryHash: computeBioEntryHash(base),
  };
  return {
    ledger: [...ledger, entry].slice(-120),
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyBioenergeticsLedger(
  ledger: BioenergeticsLedgerEntry[]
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
    const recomputed = computeBioEntryHash({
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

export function summarizeBioenergeticsForExport(
  lastRun: BioenergeticsRunResult | null,
  ledger: BioenergeticsLedgerEntry[],
  totalRuns = 1
): BioenergeticsExportSummary {
  const verify = verifyBioenergeticsLedger(ledger);
  const stdGlucose = new EnergyLayer().glucose(1);
  return {
    moduleId: BIOENERGETICS_GOVERNANCE.moduleId,
    mode: lastRun?.mode ?? "sympathetic",
    nSpikes: lastRun?.nSpikes ?? 0,
    rateHz: lastRun?.rateHz ?? 0,
    peakForce: lastRun?.peakForce ?? 0,
    atpPerGlucose: stdGlucose.atp,
    o2Limited: lastRun?.o2Limited ?? false,
    totalRuns,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedBioenergeticsBundle(): PersistedBioenergeticsBundle {
  const fallbackLedger = createInitialBioenergeticsLedger();
  const fallbackSummary = summarizeBioenergeticsForExport(null, fallbackLedger, 0);
  try {
    if (typeof localStorage === "undefined") {
      return { lastRun: null, ledger: fallbackLedger, summary: fallbackSummary };
    }
    const raw = localStorage.getItem(BIOENERGETICS_STORAGE_KEY);
    if (!raw) {
      return { lastRun: null, ledger: fallbackLedger, summary: fallbackSummary };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedBioenergeticsBundle>;
    const ledger =
      Array.isArray(parsed.ledger) && parsed.ledger.length > 0
        ? parsed.ledger
        : fallbackLedger;
    return {
      lastRun: parsed.lastRun ?? null,
      ledger,
      summary: parsed.summary ?? summarizeBioenergeticsForExport(parsed.lastRun ?? null, ledger),
    };
  } catch {
    return { lastRun: null, ledger: fallbackLedger, summary: fallbackSummary };
  }
}

export function savePersistedBioenergeticsBundle(
  bundle: PersistedBioenergeticsBundle
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(BIOENERGETICS_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors
  }
}

export function readPersistedBioenergeticsExportSummary(): BioenergeticsExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(BIOENERGETICS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedBioenergeticsBundle>;
    return parsed.summary ?? null;
  } catch {
    return null;
  }
}

export function runAllBioenergeticsSelfTests(): BioenergeticsSelfTestReport {
  const results: BioenergeticsSelfTestResult[] = [];

  // BIO_01: ETC glucose stoichiometry (1 glucose -> 112 H+, 6 O2, 12 H2O, 32 ATP)
  const g1 = new EnergyLayer().glucose(1);
  results.push({
    id: "BIO_01",
    name: "ETC glucose stoichiometry (112 H+, 6 O2, 32 ATP)",
    passed:
      g1.hPumped === 112 &&
      g1.o2Used === 6 &&
      g1.h2o === 12 &&
      g1.atp === 32 &&
      !g1.o2Limited,
    detail: `H+=${g1.hPumped} | O2=${g1.o2Used} | H2O=${g1.h2o} | ATP=${g1.atp}`,
  });

  // BIO_02: Oxygen limitation scaling
  const limited = new EnergyLayer().glucose(1, 3);
  results.push({
    id: "BIO_02",
    name: "O2-limited ETC throttling (glucose=1, O2=3)",
    passed:
      limited.o2Limited &&
      limited.o2Used === 3 &&
      limited.hPumped === 56 &&
      limited.atp === 18,
    detail: `o2Limited=${limited.o2Limited} | O2=${limited.o2Used} | ATP=${limited.atp}`,
  });

  // BIO_03: Hodgkin-Huxley autonomic firing modes
  const restN = new NeuronModel().run(200, 10, "rest");
  const sympN = new NeuronModel().run(200, 10, "sympathetic");
  results.push({
    id: "BIO_03",
    name: "Hodgkin-Huxley firing: rest=0 vs sympathetic>0",
    passed: restN.nSpikes === 0 && sympN.nSpikes >= 5 && sympN.vPeak > 20,
    detail: `rest=${restN.nSpikes} | symp=${sympN.nSpikes} (vPeak=${sympN.vPeak} mV)`,
  });

  // BIO_04: Na+/K+-ATPase 3 Na+ : 1 ATP stoichiometry
  results.push({
    id: "BIO_04",
    name: "Na+/K+-ATPase stoichiometry (3 Na+ per ATP)",
    passed:
      sympN.naIons > 0 &&
      Math.abs(sympN.atpPump - sympN.naIons / 3) < 1e-6 * sympN.atpPump,
    detail: `Na+=${formatSciNumber(sympN.naIons)} | ATP=${formatSciNumber(sympN.atpPump)}`,
  });

  // BIO_05: Muscle cross-bridge ATP clamping & 6 stages
  const m = new MuscleModel();
  const dryStep = m.step(1, 1, 0);
  const fedStep = new MuscleModel().step(1, 1, 1e9);
  results.push({
    id: "BIO_05",
    name: "Cross-bridge Hill force & ATP-starvation clamp",
    passed:
      MUSCLE_CROSS_BRIDGE_STAGES.length === 6 &&
      dryStep.atpUsed === 0 &&
      dryStep.force === 0 &&
      fedStep.atpUsed > 0 &&
      fedStep.force > 0.5,
    detail: `stages=${MUSCLE_CROSS_BRIDGE_STAGES.length} | dryForce=${dryStep.force} | fedForce=${fedStep.force.toFixed(2)}`,
  });

  // BIO_06: Plugin host invoke + S.E.33 frame + SHA-256 ledger dedup
  const eventsSeen: string[] = [];
  const pl = new BioenergeticsPlugin();
  pl.connect({ emit: (ev) => eventsSeen.push(ev) });
  const runRes = pl.run({ mode: "sympathetic", durationMs: 200 });
  const invRes = pl.invoke("energy", { glucose: 1 });
  const built = buildBioenergeticsSe33Frame(runRes, 99001n);
  const l0 = createInitialBioenergeticsLedger();
  const dup = appendBioenergeticsLedgerEntry(l0, {
    category: "BIO_INIT",
    targetRef: BIOENERGETICS_GOVERNANCE.moduleId,
    dedupKey: "BIOENERGETICS:GENESIS_V1",
    summary: "dup",
  });
  results.push({
    id: "BIO_06",
    name: "Plugin invoke(), S.E.33 frame & ledger integrity",
    passed:
      invRes.ok === true &&
      eventsSeen.includes("bioenergetics.energy") &&
      built.frame.isValid &&
      built.frame.header.magic === 0x33 &&
      verifyBioenergeticsLedger(l0).valid &&
      dup.duplicateBlocked,
    detail: `events=${eventsSeen.length} | bytes=${built.rawBytes.length} | dupBlocked=${dup.duplicateBlocked}`,
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    allPassed: passedCount === results.length,
    passedCount,
    totalCount: results.length,
    results,
  };
}
