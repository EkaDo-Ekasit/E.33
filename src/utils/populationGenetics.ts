export interface MatingPreset {
  id: string;
  label: string;
  relationship: string;
  fValue: number;
  description: string;
}

export const MATING_PRESETS: MatingPreset[] = [
  {
    id: "unrelated",
    label: "Unrelated (HWE)",
    relationship: "Random mating baseline",
    fValue: 0,
    description: "Hardy-Weinberg equilibrium reference with zero identity-by-descent (F = 0).",
  },
  {
    id: "second_cousin",
    label: "Second Cousins",
    relationship: "F = 1/64",
    fValue: 0.015625,
    description: "Low-level pedigree relatedness (F = 0.015625).",
  },
  {
    id: "first_cousin",
    label: "First Cousins",
    relationship: "F = 1/16",
    fValue: 0.0625,
    description: "Standard first-cousin consanguinity coefficient (F = 0.0625).",
  },
  {
    id: "half_sib",
    label: "Half-Sib / Uncle-Niece",
    relationship: "F = 1/8",
    fValue: 0.125,
    description: "Second-degree pedigree inbreeding coefficient (F = 0.125).",
  },
  {
    id: "full_sib",
    label: "Full-Sib / Parent-Offspring",
    relationship: "F = 1/4",
    fValue: 0.25,
    description: "First-degree inbreeding benchmark (F = 0.25) used in BIO-QUANTUM_GENETICS_AUDIT.",
  },
  {
    id: "selfing",
    label: "Self-Fertilization Step",
    relationship: "F = 1/2",
    fValue: 0.5,
    description: "Single-generation selfing coefficient (F = 0.50).",
  },
];

export interface GenotypeFrequencies {
  p: number;
  q: number;
  F: number;
  hweAA: number;
  hweAa: number;
  hweaa: number;
  inbredAA: number;
  inbredAa: number;
  inbredaa: number;
  heterozygosityLoss: number;
  relativeRiskaa: number;
  affectedPer10kHwe: number;
  affectedPer10kInbred: number;
}

export interface SimulationParams {
  initialQ: number;
  inbreedingF: number;
  selectionS: number;
  dominanceH: number;
  effectivePopSize: number;
  includeDrift: boolean;
  mutationRateMu: number;
  generations: number;
}

export interface GenerationStep {
  generation: number;
  p: number;
  q: number;
  effectiveF: number;
  driftF: number;
  hweAA: number;
  hweAa: number;
  hweaa: number;
  freqAA: number;
  freqAa: number;
  freqaa: number;
  meanFitness: number;
  geneticLoad: number;
  hweLoad: number;
  excessLoad: number;
  affectedPer10k: number;
  heterozygosityRetentionPct: number;
}

export interface BioAuditRecordPayload {
  auditTag: string;
  recordedAt: string;
  params: SimulationParams;
  baseline: GenotypeFrequencies;
  finalGeneration: GenerationStep;
}

export interface BioAuditLedgerEntry {
  seq: number;
  recordId: string;
  payload: BioAuditRecordPayload;
  prevHash: string;
  recordHash: string;
}

export interface ChainVerificationResult {
  isValid: boolean;
  verifiedCount: number;
  brokenAtSeq: number | null;
  reason: string | null;
}

export const GENESIS_HASH = "0".repeat(64);

function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.min(1, Math.max(0, val));
}

export function computeGenotypeFrequencies(
  qInput: number,
  fInput: number
): GenotypeFrequencies {
  const q = clamp01(qInput);
  const p = 1 - q;
  const F = clamp01(fInput);

  const hweAA = p * p;
  const hweAa = 2 * p * q;
  const hweaa = q * q;

  const inbredAA = p * p * (1 - F) + p * F;
  const inbredAa = 2 * p * q * (1 - F);
  const inbredaa = q * q * (1 - F) + q * F;

  const heterozygosityLoss = hweAa - inbredAa; // equals 2pqF
  const relativeRiskaa = hweaa > 0 ? inbredaa / hweaa : 1;

  return {
    p,
    q,
    F,
    hweAA,
    hweAa,
    hweaa,
    inbredAA,
    inbredAa,
    inbredaa,
    heterozygosityLoss,
    relativeRiskaa,
    affectedPer10kHwe: hweaa * 10000,
    affectedPer10kInbred: inbredaa * 10000,
  };
}

export function simulatePopulationGenerations(
  rawParams: SimulationParams
): GenerationStep[] {
  const generations = Math.max(1, Math.min(100, Math.round(rawParams.generations)));
  const Ne = Math.max(2, Math.round(rawParams.effectivePopSize));
  const s = clamp01(rawParams.selectionS);
  const h = clamp01(rawParams.dominanceH);
  const fMating = clamp01(rawParams.inbreedingF);
  const mu = Math.max(0, Math.min(0.05, rawParams.mutationRateMu));

  let q = clamp01(rawParams.initialQ);
  const initialHweH = 2 * (1 - q) * q;
  const steps: GenerationStep[] = [];

  for (let gen = 0; gen <= generations; gen++) {
    const p = 1 - q;
    const driftF = rawParams.includeDrift
      ? 1 - Math.pow(1 - 1 / (2 * Ne), gen)
      : 0;
    const effectiveF = clamp01(1 - (1 - fMating) * (1 - driftF));

    const geno = computeGenotypeFrequencies(q, effectiveF);
    const meanFitness = Math.max(
      1e-9,
      geno.inbredAA * 1 +
        geno.inbredAa * (1 - h * s) +
        geno.inbredaa * (1 - s)
    );
    const geneticLoad = Math.max(0, 1 - meanFitness);

    const hweFitness =
      geno.hweAA * 1 + geno.hweAa * (1 - h * s) + geno.hweaa * (1 - s);
    const hweLoad = Math.max(0, 1 - hweFitness);

    const heterozygosityRetentionPct =
      initialHweH > 0 ? (geno.inbredAa / initialHweH) * 100 : 100;

    steps.push({
      generation: gen,
      p,
      q,
      effectiveF,
      driftF,
      hweAA: geno.hweAA,
      hweAa: geno.hweAa,
      hweaa: geno.hweaa,
      freqAA: geno.inbredAA,
      freqAa: geno.inbredAa,
      freqaa: geno.inbredaa,
      meanFitness,
      geneticLoad,
      hweLoad,
      excessLoad: Math.max(0, geneticLoad - hweLoad),
      affectedPer10k: geno.inbredaa * 10000,
      heterozygosityRetentionPct,
    });

    // Selection + forward mutation step to next generation
    const qAfterSel =
      (geno.inbredaa * (1 - s) + 0.5 * geno.inbredAa * (1 - h * s)) /
      meanFitness;
    q = clamp01(qAfterSel + mu * (1 - qAfterSel));
  }

  return steps;
}

export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`)
    .join(",")}}`;
}

export async function sha256Hex(text: string): Promise<string> {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && cryptoObj.subtle) {
    const bytes = new TextEncoder().encode(text);
    const digest = await cryptoObj.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic fallback for constrained environments without WebCrypto
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    ((h1 >>> 0).toString(16).padStart(8, "0") +
      (h2 >>> 0).toString(16).padStart(8, "0")).repeat(4)
  );
}

export async function createBioAuditEntry(
  seq: number,
  prevHash: string,
  payload: BioAuditRecordPayload
): Promise<BioAuditLedgerEntry> {
  const canonical = canonicalStringify(payload);
  const recordHash = await sha256Hex(`${seq}|${prevHash}|${canonical}`);
  return {
    seq,
    recordId: `BIO-AUDIT-${String(seq).padStart(4, "0")}`,
    payload,
    prevHash,
    recordHash,
  };
}

export async function verifyBioAuditChain(
  entries: BioAuditLedgerEntry[]
): Promise<ChainVerificationResult> {
  if (entries.length === 0) {
    return {
      isValid: true,
      verifiedCount: 0,
      brokenAtSeq: null,
      reason: null,
    };
  }

  let expectedPrev = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.seq !== i + 1) {
      return {
        isValid: false,
        verifiedCount: i,
        brokenAtSeq: entry.seq,
        reason: `Sequence gap at index ${i}: expected #${i + 1}, got #${entry.seq}`,
      };
    }
    if (entry.prevHash !== expectedPrev) {
      return {
        isValid: false,
        verifiedCount: i,
        brokenAtSeq: entry.seq,
        reason: `Previous hash mismatch at #${entry.seq}`,
      };
    }
    const recomputed = await sha256Hex(
      `${entry.seq}|${entry.prevHash}|${canonicalStringify(entry.payload)}`
    );
    if (recomputed !== entry.recordHash) {
      return {
        isValid: false,
        verifiedCount: i,
        brokenAtSeq: entry.seq,
        reason: `SHA-256 payload digest mismatch at #${entry.seq}`,
      };
    }
    expectedPrev = entry.recordHash;
  }

  return {
    isValid: true,
    verifiedCount: entries.length,
    brokenAtSeq: null,
    reason: null,
  };
}

export interface MortonCrowMullerResult {
  F: number;
  A: number;
  B: number;
  survivalProbability: number;
  survivalPct: number;
  geneticDeathsLoad: number;
}

export function computeMortonCrowMuller(
  fInput: number,
  aInput: number = 0.021,
  bInput: number = 0.485
): MortonCrowMullerResult {
  const F = clamp01(fInput);
  const A = Math.max(0, Number.isFinite(aInput) ? aInput : 0.021);
  const B = Math.max(0, Number.isFinite(bInput) ? bInput : 0.485);
  const exponent = -(A + B * F);
  const survivalProbability = Math.exp(exponent);
  return {
    F,
    A,
    B,
    survivalProbability,
    survivalPct: survivalProbability * 100,
    geneticDeathsLoad: A + B * F,
  };
}

export interface LangmuirOccupancyResult {
  ligandM: number;
  kdM: number;
  temperatureC: number;
  theta: number;
  thetaPct: number;
  freeReceptorPct: number;
}

export function computeLangmuirOccupancy(
  ligandM: number = 1e-9,
  kdM: number = 1.15e-11,
  temperatureC: number = 37.0
): LangmuirOccupancyResult {
  const safeL = Math.max(0, Number.isFinite(ligandM) ? ligandM : 1e-9);
  const safeKd = Math.max(1e-18, Number.isFinite(kdM) ? kdM : 1.15e-11);
  const theta = safeL + safeKd > 0 ? safeL / (safeL + safeKd) : 0;
  return {
    ligandM: safeL,
    kdM: safeKd,
    temperatureC: Number.isFinite(temperatureC) ? temperatureC : 37.0,
    theta,
    thetaPct: theta * 100,
    freeReceptorPct: (1 - theta) * 100,
  };
}

export interface SixSigmaResult {
  teaPct: number;
  biasPct: number;
  cvPct: number;
  sigmaMetric: number;
  qgi: number;
  normalizedCv: number;
  normalizedBias: number;
  tier: "World Class (≥6σ)" | "Excellent (5σ)" | "Good (4σ)" | "Marginal (3σ)" | "Unacceptable (<3σ)";
}

export function computeAnalyticalSixSigma(
  teaPct: number,
  biasPct: number,
  cvPct: number
): SixSigmaResult {
  const safeTea = Math.max(0.1, Number.isFinite(teaPct) ? teaPct : 10);
  const safeBias = Math.abs(Number.isFinite(biasPct) ? biasPct : 0);
  const safeCv = Math.max(0.01, Number.isFinite(cvPct) ? cvPct : 1);
  const sigmaMetric = (safeTea - safeBias) / safeCv;
  const qgi = safeBias / (1.5 * safeCv);

  let tier: SixSigmaResult["tier"] = "Unacceptable (<3σ)";
  if (sigmaMetric >= 6) tier = "World Class (≥6σ)";
  else if (sigmaMetric >= 5) tier = "Excellent (5σ)";
  else if (sigmaMetric >= 4) tier = "Good (4σ)";
  else if (sigmaMetric >= 3) tier = "Marginal (3σ)";

  return {
    teaPct: safeTea,
    biasPct: safeBias,
    cvPct: safeCv,
    sigmaMetric,
    qgi,
    normalizedCv: safeCv / safeTea,
    normalizedBias: safeBias / safeTea,
    tier,
  };
}

