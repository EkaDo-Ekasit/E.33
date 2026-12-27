import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// G01_NEXT :: SOLAR_CYCLE -> MATERNAL_CIRCADIAN_SIGNAL -> FETAL_CLOCK_DEVELOPMENT
//          -> CARDIAC_PERIPHERAL_CLOCK -> EMT_SIGNAL_HISTORY -> EPDC_FATE
// SIMULATION_ONLY | CLIN_VAL=0 | NON_CLINICAL_RESEARCH_MODEL
// ============================================================================

export const G01_LEDGER_STORAGE_KEY = "ekadonis_g01_next_circadian_ledger_v1";

export type G01PathwayNodeId =
  | "SOLAR_CYCLE"
  | "MATERNAL_CIRCADIAN_SIGNAL"
  | "FETAL_CLOCK_DEVELOPMENT"
  | "CARDIAC_PERIPHERAL_CLOCK"
  | "EMT_SIGNAL_HISTORY"
  | "EPDC_FATE";

export type G01ValidationPillarId =
  | "CLOCK_GENE_EXPRESSION"
  | "LONGITUDINAL_RHYTHM"
  | "LINEAGE_TRACING"
  | "SPATIAL_TRANSCRIPTOMICS"
  | "FUNCTIONAL_PERTURBATION";

export type G01EpistemicRuleId =
  | "SUNLIGHT!=CELLULAR_CLOCK"
  | "ZEITGEBER!=OSCILLATOR"
  | "CLOCK_GENE_EXPRESSION!=FUNCTIONAL_RHYTHM"
  | "CORRELATION!=CAUSALITY";

export const G01_PATHWAY_NODES: ReadonlyArray<{
  order: number;
  id: G01PathwayNodeId;
  role: string;
  mechanismNote: string;
}> = [
  {
    order: 1,
    id: "SOLAR_CYCLE",
    role: "External Photic Zeitgeber",
    mechanismNote: "24h environmental light/dark photoperiod (external cue, not intracellular clock).",
  },
  {
    order: 2,
    id: "MATERNAL_CIRCADIAN_SIGNAL",
    role: "Gestational Endocrine/Metabolic Relay",
    mechanismNote: "Maternal melatonin/corticosterone/nutrient rhythms entrain fetal tissues across placenta.",
  },
  {
    order: 3,
    id: "FETAL_CLOCK_DEVELOPMENT",
    role: "Emergent Core TTFL Oscillator",
    mechanismNote: "Developmental maturation of BMAL1/CLOCK/PER/CRY transcriptional-translational feedback loop.",
  },
  {
    order: 4,
    id: "CARDIAC_PERIPHERAL_CLOCK",
    role: "Tissue-Autonomous Cardiac Oscillator",
    mechanismNote: "Peripheral cardiac clock coupling temporal phase to metabolic and developmental signaling.",
  },
  {
    order: 5,
    id: "EMT_SIGNAL_HISTORY",
    role: "Epicardial EMT Temporal Trajectory",
    mechanismNote: "Cumulative Snail/Slug/TGF-beta/Notch activation window across epicardial delamination.",
  },
  {
    order: 6,
    id: "EPDC_FATE",
    role: "Epicardium-Derived Cell Lineage Output",
    mechanismNote: "Simulated fate split: cardiac fibroblasts, vascular smooth muscle, pericytes, quiescent epicardium.",
  },
];

export const G01_VALIDATION_PILLARS: ReadonlyArray<{
  id: G01ValidationPillarId;
  title: string;
  requirement: string;
}> = [
  {
    id: "CLOCK_GENE_EXPRESSION",
    title: "Clock Gene Expression",
    requirement: "Core TTFL transcripts (Bmal1, Clock, Per1/2, Cry1/2) measured; necessary but insufficient for rhythm.",
  },
  {
    id: "LONGITUDINAL_RHYTHM",
    title: "Longitudinal Rhythm",
    requirement: "Multi-cycle time-series (>=48h, constant condition DD) distinguishing true oscillator from masking.",
  },
  {
    id: "LINEAGE_TRACING",
    title: "Lineage Tracing",
    requirement: "Genetic/clonal fate-mapping linking epicardial precursors to differentiated EPDC descendants.",
  },
  {
    id: "SPATIAL_TRANSCRIPTOMICS",
    title: "Spatial Transcriptomics",
    requirement: "Spatial gene-expression mapping across epicardial, subepicardial EMT zone & myocardium.",
  },
  {
    id: "FUNCTIONAL_PERTURBATION",
    title: "Functional Perturbation",
    requirement: "Targeted clock/EMT genetic or phase perturbation demonstrating causal necessity/sufficiency.",
  },
];

export const G01_EPISTEMIC_RULES: ReadonlyArray<{
  id: G01EpistemicRuleId;
  guardDescription: string;
}> = [
  {
    id: "SUNLIGHT!=CELLULAR_CLOCK",
    guardDescription: "External solar cycle cannot be equated with autonomous cellular oscillator dynamics.",
  },
  {
    id: "ZEITGEBER!=OSCILLATOR",
    guardDescription: "Entraining zeitgeber cues can mask rhythmicity; true oscillation requires autonomous persistence.",
  },
  {
    id: "CLOCK_GENE_EXPRESSION!=FUNCTIONAL_RHYTHM",
    guardDescription: "Static clock-gene transcript abundance does not prove phase-coherent functional physiology.",
  },
  {
    id: "CORRELATION!=CAUSALITY",
    guardDescription: "Co-variation without lineage tracing, spatial localization, and perturbation stays correlative only.",
  },
];

export interface G01SimulationParams {
  photoperiodHours: number; // 4..20
  constantDarknessDD: boolean; // true tests free-running autonomous oscillator without photic drive
  zeitgeberStrength: number; // 0..1
  maternalPhaseShiftHours: number; // -6..+6
  gestationalMaturation: number; // 0..1 (0=maternal-dependent, 1=mature autonomous fetal TTFL)
  cardiacCoupling: number; // 0..1
  emtSensitivity: number; // 0..1.5
}

export const DEFAULT_G01_SIMULATION_PARAMS: G01SimulationParams = {
  photoperiodHours: 12,
  constantDarknessDD: false,
  zeitgeberStrength: 0.85,
  maternalPhaseShiftHours: 0,
  gestationalMaturation: 0.72,
  cardiacCoupling: 0.82,
  emtSensitivity: 1.0,
};

export interface G01HourlyPoint {
  hour: number;
  solarCycle: number;
  maternalSignal: number;
  fetalClock: number;
  cardiacClock: number;
  emtSignal: number;
  cumulativeEmtHistory: number;
}

export interface G01EpdcFateDistribution {
  cardiacFibroblastPct: number;
  vascularSmoothMusclePct: number;
  coronaryPericytePct: number;
  quiescentEpicardialPct: number;
}

export interface G01SimulationResult {
  params: G01SimulationParams;
  series72h: G01HourlyPoint[];
  meanSolarAmplitude: number;
  meanMaternalAmplitude: number;
  fetalIntrinsicAmplitude: number;
  cardiacPhaseLagHours: number;
  finalCumulativeEmt: number;
  phaseCoherenceIndex: number;
  freeRunningOscillatorDetected: boolean;
  epdcFate: G01EpdcFateDistribution;
}

export type G01ClaimScope =
  | "CORRELATIVE_OBSERVATION"
  | "AUTONOMOUS_RHYTHM"
  | "CAUSAL_EPDC_FATE";

export type G01ValidationStatusMap = Record<G01ValidationPillarId, boolean>;

export interface G01ValidationEvaluation {
  claimScope: G01ClaimScope;
  pillars: G01ValidationStatusMap;
  passedPillarsCount: number;
  missingPillars: G01ValidationPillarId[];
  violatedRules: G01EpistemicRuleId[];
  verdict: "VERIFIED_SIMULATION_GATE" | "CORRELATIVE_ONLY_HOLD" | "EPISTEMIC_RULE_VIOLATION_HOLD";
  summary: string;
}

export interface G01AuditLedgerEntry {
  seq: number;
  recordId: string;
  eventType: "GENESIS" | "G01_VALIDATION_AUDIT";
  recordedAtUtc: string;
  tag: string;
  claimScope: G01ClaimScope;
  verdict: G01ValidationEvaluation["verdict"];
  passedPillarsCount: number;
  violatedRules: G01EpistemicRuleId[];
  freeRunningOscillatorDetected: boolean;
  phaseCoherenceIndex: number;
  epdcFate: G01EpdcFateDistribution;
  prevHash: string;
  entryHash: string;
}

export interface G01ExportSummary {
  totalEntries: number;
  latestVerdict: G01ValidationEvaluation["verdict"];
  latestClaimScope: G01ClaimScope;
  passedPillarsCount: number;
  phaseCoherenceIndex: number;
  freeRunningOscillatorDetected: boolean;
  headHash: string;
  valid: boolean;
}

export interface G01SelfTestItem {
  id: number;
  name: string;
  status: "PASS" | "FAIL";
  detail: string;
}

export interface G01SelfTestReport {
  executedAt: string;
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: G01SelfTestItem[];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// ---------- 72-Hour Circadian -> Cardiac Peripheral -> EMT -> EPDC Trajectory ----------
export function simulateG01NextTrajectory(
  rawParams: G01SimulationParams
): G01SimulationResult {
  const params: G01SimulationParams = {
    photoperiodHours: clamp(rawParams.photoperiodHours, 4, 20),
    constantDarknessDD: Boolean(rawParams.constantDarknessDD),
    zeitgeberStrength: clamp(rawParams.zeitgeberStrength, 0, 1),
    maternalPhaseShiftHours: clamp(rawParams.maternalPhaseShiftHours, -6, 6),
    gestationalMaturation: clamp(rawParams.gestationalMaturation, 0, 1),
    cardiacCoupling: clamp(rawParams.cardiacCoupling, 0, 1),
    emtSensitivity: clamp(rawParams.emtSensitivity, 0, 1.5),
  };

  const omega24 = (2 * Math.PI) / 24.0;
  const fetalFreeRunOmega = (2 * Math.PI) / 24.4; // slight intrinsic ~24.4h tau when unmasked
  const series72h: G01HourlyPoint[] = [];

  let cumulativeEmt = 0;
  let sumSolar = 0;
  let sumMaternal = 0;
  let sumFetalSin = 0;
  let sumCardiacSin = 0;
  let sumFetalSq = 0;
  let sumCardiacSq = 0;
  let crossTerm = 0;

  const cardiacPhaseLagHours = 2.5 + (1 - params.cardiacCoupling) * 3.5;

  for (let hour = 0; hour <= 72; hour++) {
    const modHour = hour % 24;
    const isLight = !params.constantDarknessDD && modHour < params.photoperiodHours;
    const solarRaw = isLight
      ? 0.5 + 0.5 * Math.sin((Math.PI * modHour) / params.photoperiodHours)
      : 0;
    const solarCycle = Number((solarRaw * params.zeitgeberStrength).toFixed(4));

    // Maternal SCN relay dampens slightly in DD free-run but preserves intrinsic rhythm
    const ddDampMaternal = params.constantDarknessDD ? Math.exp(-hour / 240) * 0.85 : 1.0;
    const maternalBase =
      0.5 +
      0.45 *
        ddDampMaternal *
        Math.cos(omega24 * (hour - 6 - params.maternalPhaseShiftHours));
    const maternalSignal = Number(
      clamp(
        maternalBase * (0.35 + 0.65 * (params.constantDarknessDD ? 0.8 : params.zeitgeberStrength)),
        0,
        1
      ).toFixed(4)
    );

    // Fetal clock combines maternal entrainment + autonomous TTFL emergence
    const intrinsicOsc =
      0.5 + 0.45 * Math.cos(fetalFreeRunOmega * (hour - 7.5)) * params.gestationalMaturation;
    const maternalDrivenWeight = clamp(1 - 0.65 * params.gestationalMaturation, 0.2, 0.95);
    const fetalClock = Number(
      clamp(
        maternalDrivenWeight * maternalSignal + (1 - maternalDrivenWeight) * intrinsicOsc,
        0,
        1
      ).toFixed(4)
    );

    // Cardiac peripheral clock lags fetal/maternal cues & tracks intrinsic coupling
    const peripheralIntrinsic =
      0.5 +
      0.42 *
        params.gestationalMaturation *
        Math.cos(fetalFreeRunOmega * (hour - 7.5 - cardiacPhaseLagHours));
    const cardiacClock = Number(
      clamp(
        params.cardiacCoupling * (0.45 * fetalClock + 0.55 * peripheralIntrinsic) +
          (1 - params.cardiacCoupling) * 0.35,
        0,
        1
      ).toFixed(4)
    );

    // EMT signaling gated by cardiac peripheral clock threshold (>0.45) & phase alignment
    const alignmentPenalty = Math.abs(params.maternalPhaseShiftHours) / 12;
    const gatingBoost = Math.max(0, cardiacClock - 0.42) * 1.45;
    const emtSignal = Number(
      clamp(
        gatingBoost * params.emtSensitivity * (1 - 0.35 * alignmentPenalty),
        0,
        1.2
      ).toFixed(4)
    );
    cumulativeEmt = Number((cumulativeEmt + emtSignal * 0.045).toFixed(4));

    series72h.push({
      hour,
      solarCycle,
      maternalSignal,
      fetalClock,
      cardiacClock,
      emtSignal,
      cumulativeEmtHistory: cumulativeEmt,
    });

    sumSolar += solarCycle;
    sumMaternal += maternalSignal;

    const fCentered = fetalClock - 0.5;
    const cCentered = cardiacClock - 0.5;
    sumFetalSin += Math.abs(fCentered);
    sumCardiacSin += Math.abs(cCentered);
    sumFetalSq += fCentered * fCentered;
    sumCardiacSq += cCentered * cCentered;
    crossTerm += fCentered * cCentered;
  }

  const n = series72h.length;
  const denom = Math.sqrt(sumFetalSq * sumCardiacSq);
  const phaseCoherenceIndex = Number(
    clamp(denom > 1e-6 ? Math.abs(crossTerm) / denom : 0, 0, 1).toFixed(4)
  );
  const fetalIntrinsicAmplitude = Number(
    clamp((sumFetalSin / n) * 2.4 * params.gestationalMaturation, 0, 1).toFixed(4)
  );
  const freeRunningOscillatorDetected =
    params.gestationalMaturation >= 0.45 && fetalIntrinsicAmplitude >= 0.25;

  // Deterministic EPDC lineage allocation driven by EMT history & cardiac phase coherence
  const emtDrive = clamp(cumulativeEmt / 1.4, 0, 1);
  const coh = phaseCoherenceIndex;
  const rawFib = 22 + 32 * emtDrive * (0.6 + 0.4 * coh);
  const rawVsmc = 14 + 24 * emtDrive * coh * params.cardiacCoupling;
  const rawPeri = 10 + 16 * coh * (0.5 + 0.5 * emtDrive);
  const rawQuiescent = Math.max(8, 100 - (rawFib + rawVsmc + rawPeri));
  const totalShare = rawFib + rawVsmc + rawPeri + rawQuiescent;

  const cf = Number(((rawFib / totalShare) * 100).toFixed(1));
  const vsmc = Number(((rawVsmc / totalShare) * 100).toFixed(1));
  const peri = Number(((rawPeri / totalShare) * 100).toFixed(1));
  const qep = Number((100 - cf - vsmc - peri).toFixed(1));

  void sumCardiacSin;

  return {
    params,
    series72h,
    meanSolarAmplitude: Number((sumSolar / n).toFixed(4)),
    meanMaternalAmplitude: Number((sumMaternal / n).toFixed(4)),
    fetalIntrinsicAmplitude,
    cardiacPhaseLagHours: Number(cardiacPhaseLagHours.toFixed(2)),
    finalCumulativeEmt: cumulativeEmt,
    phaseCoherenceIndex,
    freeRunningOscillatorDetected,
    epdcFate: {
      cardiacFibroblastPct: cf,
      vascularSmoothMusclePct: vsmc,
      coronaryPericytePct: peri,
      quiescentEpicardialPct: qep,
    },
  };
}

// ---------- Epistemic Guard Evaluator (Enforces All 4 RULE Invariants) ----------
export function evaluateG01ValidationGate(
  pillars: G01ValidationStatusMap,
  claimScope: G01ClaimScope,
  simResult?: G01SimulationResult
): G01ValidationEvaluation {
  const violatedRules: G01EpistemicRuleId[] = [];
  const missingPillars: G01ValidationPillarId[] = [];

  for (const p of G01_VALIDATION_PILLARS) {
    if (!pillars[p.id]) missingPillars.push(p.id);
  }
  const passedPillarsCount = 5 - missingPillars.length;

  // RULE 1: SUNLIGHT!=CELLULAR_CLOCK
  // If user claims autonomous rhythm or causal fate without ANY cellular clock/rhythm validation
  if (
    (claimScope === "AUTONOMOUS_RHYTHM" || claimScope === "CAUSAL_EPDC_FATE") &&
    !pillars.CLOCK_GENE_EXPRESSION &&
    !pillars.LONGITUDINAL_RHYTHM
  ) {
    violatedRules.push("SUNLIGHT!=CELLULAR_CLOCK");
  }

  // RULE 2: ZEITGEBER!=OSCILLATOR
  // Claiming autonomous rhythm or causal mechanism without longitudinal multi-cycle proof (or when fetal intrinsic maturation is too low)
  if (
    (claimScope === "AUTONOMOUS_RHYTHM" || claimScope === "CAUSAL_EPDC_FATE") &&
    (!pillars.LONGITUDINAL_RHYTHM ||
      (simResult !== undefined && !simResult.freeRunningOscillatorDetected))
  ) {
    violatedRules.push("ZEITGEBER!=OSCILLATOR");
  }

  // RULE 3: CLOCK_GENE_EXPRESSION!=FUNCTIONAL_RHYTHM
  // Having static clock gene expression without longitudinal rhythm while claiming functional rhythm or causality
  if (
    pillars.CLOCK_GENE_EXPRESSION &&
    !pillars.LONGITUDINAL_RHYTHM &&
    (claimScope === "AUTONOMOUS_RHYTHM" || claimScope === "CAUSAL_EPDC_FATE")
  ) {
    violatedRules.push("CLOCK_GENE_EXPRESSION!=FUNCTIONAL_RHYTHM");
  }

  // RULE 4: CORRELATION!=CAUSALITY
  // Claiming CAUSAL_EPDC_FATE requires LINEAGE_TRACING + SPATIAL_TRANSCRIPTOMICS + FUNCTIONAL_PERTURBATION
  if (
    claimScope === "CAUSAL_EPDC_FATE" &&
    (!pillars.LINEAGE_TRACING ||
      !pillars.SPATIAL_TRANSCRIPTOMICS ||
      !pillars.FUNCTIONAL_PERTURBATION)
  ) {
    violatedRules.push("CORRELATION!=CAUSALITY");
  }

  if (violatedRules.length > 0) {
    const onlyCorrelation =
      violatedRules.length === 1 && violatedRules[0] === "CORRELATION!=CAUSALITY";
    return {
      claimScope,
      pillars,
      passedPillarsCount,
      missingPillars,
      violatedRules,
      verdict: onlyCorrelation ? "CORRELATIVE_ONLY_HOLD" : "EPISTEMIC_RULE_VIOLATION_HOLD",
      summary: `HOLD (${violatedRules.join(" | ")}) — Missing validation: ${missingPillars.join(", ") || "free-running autonomous maturation"}.`,
    };
  }

  if (claimScope === "CORRELATIVE_OBSERVATION") {
    return {
      claimScope,
      pillars,
      passedPillarsCount,
      missingPillars,
      violatedRules: [],
      verdict: "CORRELATIVE_ONLY_HOLD",
      summary: `BOUNDED_CORRELATION — Recorded ${passedPillarsCount}/5 validation pillars without claiming causal proof (CORRELATION!=CAUSALITY honored).`,
    };
  }

  return {
    claimScope,
    pillars,
    passedPillarsCount,
    missingPillars,
    violatedRules: [],
    verdict: "VERIFIED_SIMULATION_GATE",
    summary: `SIMULATION_GATE_PASS (${passedPillarsCount}/5 pillars) — All 4 epistemic rules respected; non-clinical model only (CLIN_VAL=0).`,
  };
}

// ---------- Append-Only SHA-256 Research Ledger ----------
function hashG01Entry(withoutHash: Omit<G01AuditLedgerEntry, "entryHash">): string {
  return sha256Hex(JSON.stringify(withoutHash));
}

export function createInitialG01Ledger(): G01AuditLedgerEntry[] {
  const defaultSim = simulateG01NextTrajectory(DEFAULT_G01_SIMULATION_PARAMS);
  const base: Omit<G01AuditLedgerEntry, "entryHash"> = {
    seq: 1,
    recordId: "G01-NEXT-0001-GENESIS",
    eventType: "GENESIS",
    recordedAtUtc: "2026-12-07T00:26:02.000Z",
    tag: "SOLAR_CYCLE>MATERNAL_CIRCADIAN>FETAL_CLOCK>CARDIAC>EMT>EPDC_FATE",
    claimScope: "CORRELATIVE_OBSERVATION",
    verdict: "CORRELATIVE_ONLY_HOLD",
    passedPillarsCount: 0,
    violatedRules: [],
    freeRunningOscillatorDetected: defaultSim.freeRunningOscillatorDetected,
    phaseCoherenceIndex: defaultSim.phaseCoherenceIndex,
    epdcFate: defaultSim.epdcFate,
    prevHash: "GENESIS",
  };
  return [{ ...base, entryHash: hashG01Entry(base) }];
}

export function appendG01AuditRecord(
  ledger: G01AuditLedgerEntry[],
  tag: string,
  evaluation: G01ValidationEvaluation,
  simResult: G01SimulationResult
): G01AuditLedgerEntry[] {
  const prev = ledger[ledger.length - 1];
  const nextSeq = (prev?.seq ?? 0) + 1;
  const cleanTag = tag.trim() || "G01_NEXT_AUDIT_CHECKPOINT";
  const base: Omit<G01AuditLedgerEntry, "entryHash"> = {
    seq: nextSeq,
    recordId: `G01-NEXT-${String(nextSeq).padStart(4, "0")}-${evaluation.claimScope.slice(0, 6)}`,
    eventType: "G01_VALIDATION_AUDIT",
    recordedAtUtc: new Date().toISOString(),
    tag: cleanTag,
    claimScope: evaluation.claimScope,
    verdict: evaluation.verdict,
    passedPillarsCount: evaluation.passedPillarsCount,
    violatedRules: [...evaluation.violatedRules],
    freeRunningOscillatorDetected: simResult.freeRunningOscillatorDetected,
    phaseCoherenceIndex: simResult.phaseCoherenceIndex,
    epdcFate: simResult.epdcFate,
    prevHash: prev?.entryHash ?? "GENESIS",
  };
  return [...ledger, { ...base, entryHash: hashG01Entry(base) }];
}

export function verifyG01LedgerChain(
  ledger: G01AuditLedgerEntry[]
): { valid: boolean; entries: number; reason?: string } {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, entries: 0, reason: "EMPTY_LEDGER" };
  }
  for (let i = 0; i < ledger.length; i++) {
    const item = ledger[i];
    const expectedPrev = i === 0 ? "GENESIS" : ledger[i - 1].entryHash;
    if (item.prevHash !== expectedPrev) {
      return { valid: false, entries: ledger.length, reason: `PREV_HASH_BROKEN_AT_${item.seq}` };
    }
    const { entryHash, ...rest } = item;
    if (entryHash !== hashG01Entry(rest)) {
      return { valid: false, entries: ledger.length, reason: `HASH_MISMATCH_AT_${item.seq}` };
    }
  }
  return { valid: true, entries: ledger.length };
}

export function loadG01Ledger(): G01AuditLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialG01Ledger();
    const raw = localStorage.getItem(G01_LEDGER_STORAGE_KEY);
    if (!raw) return createInitialG01Ledger();
    const parsed = JSON.parse(raw) as G01AuditLedgerEntry[];
    return verifyG01LedgerChain(parsed).valid ? parsed : createInitialG01Ledger();
  } catch {
    return createInitialG01Ledger();
  }
}

export function saveG01Ledger(ledger: G01AuditLedgerEntry[]): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyG01LedgerChain(ledger).valid) return false;
    localStorage.setItem(G01_LEDGER_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

// ---------- S.E.33 Wire Protocol Bridge & Master Export Summary ----------
export function buildG01Se33Frame(
  ledger: G01AuditLedgerEventOrEntry,
  simResult: G01SimulationResult,
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const verify = verifyG01LedgerChain(ledger);
  const payloadObj = {
    protocol: "G01_NEXT_CIRCADIAN_EPDC",
    clinVal: 0,
    entries: ledger.length,
    valid: verify.valid,
    verdict: head?.verdict ?? "CORRELATIVE_ONLY_HOLD",
    phaseCoherence: simResult.phaseCoherenceIndex,
    freeRun: simResult.freeRunningOscillatorDetected,
    epdcFibPct: simResult.epdcFate.cardiacFibroblastPct,
    headHashPrefix: head?.entryHash.slice(0, 16) ?? "0000000000000000",
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.BIO_TELEMETRY,
    flags: 0x05,
    payload: payloadBytes,
  });
  return decodeSE33Frame(rawBuffer, "G01_NEXT_LAB");
}

type G01AuditLedgerEventOrEntry = G01AuditLedgerEntry[];

export function readPersistedG01ExportSummary(): G01ExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(G01_LEDGER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as G01AuditLedgerEntry[];
    const check = verifyG01LedgerChain(parsed);
    if (!check.valid || parsed.length === 0) return null;
    const head = parsed[parsed.length - 1];
    return {
      totalEntries: parsed.length,
      latestVerdict: head.verdict,
      latestClaimScope: head.claimScope,
      passedPillarsCount: head.passedPillarsCount,
      phaseCoherenceIndex: head.phaseCoherenceIndex,
      freeRunningOscillatorDetected: head.freeRunningOscillatorDetected,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (8 Checks Covering Pathway, Validation & 4 Rules) ----------
export function runAllG01SelfTests(): G01SelfTestReport {
  const checks: G01SelfTestItem[] = [];
  let id = 1;

  // 1. 6-node pathway & 72h LD simulation
  const ldSim = simulateG01NextTrajectory(DEFAULT_G01_SIMULATION_PARAMS);
  const epdcSum =
    ldSim.epdcFate.cardiacFibroblastPct +
    ldSim.epdcFate.vascularSmoothMusclePct +
    ldSim.epdcFate.coronaryPericytePct +
    ldSim.epdcFate.quiescentEpicardialPct;
  checks.push({
    id: id++,
    name: "6-Node Trajectory & EPDC Fate Sum = 100%",
    status:
      G01_PATHWAY_NODES.length === 6 &&
      ldSim.series72h.length === 73 &&
      Math.abs(epdcSum - 100) <= 0.25
        ? "PASS"
        : "FAIL",
    detail: `points=${ldSim.series72h.length}, coh=${ldSim.phaseCoherenceIndex}, sum=${epdcSum.toFixed(1)}%`,
  });

  // 2. DD free-run separates solar signal from intrinsic fetal oscillator
  const ddSim = simulateG01NextTrajectory({
    ...DEFAULT_G01_SIMULATION_PARAMS,
    constantDarknessDD: true,
  });
  checks.push({
    id: id++,
    name: "DD Free-Run Mode (Zero Solar Drive + Intrinsic Oscillator)",
    status: ddSim.meanSolarAmplitude === 0 && ddSim.freeRunningOscillatorDetected ? "PASS" : "FAIL",
    detail: `solarMean=${ddSim.meanSolarAmplitude}, fetalAmp=${ddSim.fetalIntrinsicAmplitude}`,
  });

  // 3. RULE: SUNLIGHT!=CELLULAR_CLOCK
  const noPillars: G01ValidationStatusMap = {
    CLOCK_GENE_EXPRESSION: false,
    LONGITUDINAL_RHYTHM: false,
    LINEAGE_TRACING: false,
    SPATIAL_TRANSCRIPTOMICS: false,
    FUNCTIONAL_PERTURBATION: false,
  };
  const r1 = evaluateG01ValidationGate(noPillars, "AUTONOMOUS_RHYTHM", ldSim);
  checks.push({
    id: id++,
    name: "Rule Guard: SUNLIGHT!=CELLULAR_CLOCK",
    status:
      r1.verdict === "EPISTEMIC_RULE_VIOLATION_HOLD" &&
      r1.violatedRules.includes("SUNLIGHT!=CELLULAR_CLOCK")
        ? "PASS"
        : "FAIL",
    detail: r1.violatedRules.join(" | "),
  });

  // 4. RULE: CLOCK_GENE_EXPRESSION!=FUNCTIONAL_RHYTHM & ZEITGEBER!=OSCILLATOR
  const exprOnly: G01ValidationStatusMap = {
    ...noPillars,
    CLOCK_GENE_EXPRESSION: true,
  };
  const r2 = evaluateG01ValidationGate(exprOnly, "AUTONOMOUS_RHYTHM", ldSim);
  checks.push({
    id: id++,
    name: "Rule Guards: ZEITGEBER!=OSCILLATOR & EXPRESSION!=RHYTHM",
    status:
      r2.violatedRules.includes("ZEITGEBER!=OSCILLATOR") &&
      r2.violatedRules.includes("CLOCK_GENE_EXPRESSION!=FUNCTIONAL_RHYTHM")
        ? "PASS"
        : "FAIL",
    detail: r2.violatedRules.join(" | "),
  });

  // 5. RULE: CORRELATION!=CAUSALITY
  const corrOnly: G01ValidationStatusMap = {
    CLOCK_GENE_EXPRESSION: true,
    LONGITUDINAL_RHYTHM: true,
    LINEAGE_TRACING: true,
    SPATIAL_TRANSCRIPTOMICS: true,
    FUNCTIONAL_PERTURBATION: false,
  };
  const r3 = evaluateG01ValidationGate(corrOnly, "CAUSAL_EPDC_FATE", ldSim);
  checks.push({
    id: id++,
    name: "Rule Guard: CORRELATION!=CAUSALITY (Requires Perturbation)",
    status:
      r3.verdict === "CORRELATIVE_ONLY_HOLD" &&
      r3.violatedRules.includes("CORRELATION!=CAUSALITY")
        ? "PASS"
        : "FAIL",
    detail: r3.summary,
  });

  // 6. Full 5-pillar causal gate pass (non-clinical simulation gate)
  const full5: G01ValidationStatusMap = {
    CLOCK_GENE_EXPRESSION: true,
    LONGITUDINAL_RHYTHM: true,
    LINEAGE_TRACING: true,
    SPATIAL_TRANSCRIPTOMICS: true,
    FUNCTIONAL_PERTURBATION: true,
  };
  const r4 = evaluateG01ValidationGate(full5, "CAUSAL_EPDC_FATE", ddSim);
  checks.push({
    id: id++,
    name: "5-Pillar Full Validation Gate Pass (CLIN_VAL=0)",
    status: r4.verdict === "VERIFIED_SIMULATION_GATE" && r4.violatedRules.length === 0 ? "PASS" : "FAIL",
    detail: r4.summary,
  });

  // 7. Append-only SHA-256 chain & tamper detection
  const led0 = createInitialG01Ledger();
  const led1 = appendG01AuditRecord(led0, "SELF_TEST_AUDIT", r4, ddSim);
  const tampered = led1.map((e, i) => (i === 1 ? { ...e, passedPillarsCount: 0 } : e));
  checks.push({
    id: id++,
    name: "Append-Only SHA-256 Research Ledger + Tamper Guard",
    status: verifyG01LedgerChain(led1).valid && !verifyG01LedgerChain(tampered).valid ? "PASS" : "FAIL",
    detail: `entries=${led1.length}, tamperDetected=${!verifyG01LedgerChain(tampered).valid}`,
  });

  // 8. S.E.33 Bio-Telemetry Wire Frame
  const frame = buildG01Se33Frame(led1, ddSim, 44001n);
  checks.push({
    id: id++,
    name: "S.E.33 BIO_TELEMETRY Wire Frame Serialization",
    status: frame.isValid && frame.header.magic === 0x33 ? "PASS" : "FAIL",
    detail: `checksum=0x${frame.checksum.toString(16).padStart(16, "0")}`,
  });

  const passedCount = checks.filter((c) => c.status === "PASS").length;
  return {
    executedAt: new Date().toISOString(),
    totalChecks: checks.length,
    passedCount,
    allPassed: passedCount === checks.length,
    checks,
  };
}
