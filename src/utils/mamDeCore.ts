import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// NEBULA N-001 :: N001-MAM-DE-CORE
// PURPOSE=UNIFIED CROSS-RESEARCH DATA CONTRACT | MODE=SIMULATION ONLY
// ============================================================================
// D = ER-MITO DISTANCE
// A = CONTACT AREA
// C = MITOCHONDRIAL CALCIUM FLUX
// P = ATP PRODUCTION RATE
// MDEI = (SD * SA * SC * SP)^(1/4)
// DYNAMIC VALIDATION = REST -> WORKLOAD -> RECOVERY
// SUPPORTING VARIABLES = ROS; NADH/NAD+; ATP/ADP; ATP CONSUMPTION;
//                        MEMBRANE POTENTIAL; CELL SURVIVAL
// INTEGRITY = RAW_DATA!=NORMALIZED_DATA; OBSERVATION!=HYPOTHESIS;
//             SIMULATION!=EXPERIMENT; ATP_PRODUCTION!=ATP_AVAILABLE
// NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION
// PRESERVE_ORIGINAL_LINEAGE; APPEND_ONLY; SOURCE_VERIFICATION_REQUIRED
// ============================================================================

export const MAM_DE_LEDGER_STORAGE_KEY = "ekadonis_n001_mam_de_core_v1";

export type DynamicPhase = "REST" | "WORKLOAD" | "RECOVERY";

export const MAM_DE_CORE_SPEC = {
  coreId: "N001-MAM-DE-CORE",
  project: "NEBULA N-001",
  mode: "SIMULATION ONLY",
  purpose: "UNIFIED CROSS-RESEARCH DATA CONTRACT",
  formula: "MDEI=(SD*SA*SC*SP)^(1/4)",
  dynamicValidationSequence: ["REST", "WORKLOAD", "RECOVERY"] as const,
  noUniversalOptimumWithoutValidation: true,
  preserveOriginalLineage: true,
  appendOnly: true,
  sourceVerificationRequired: true,
  integrityGuards: [
    "RAW_DATA!=NORMALIZED_DATA",
    "OBSERVATION!=HYPOTHESIS",
    "SIMULATION!=EXPERIMENT",
    "ATP_PRODUCTION!=ATP_AVAILABLE",
  ] as const,
} as const;

export const MAM_DE_PRIMARY_VARIABLES = [
  { key: "D", name: "ER-MITO DISTANCE", rawUnit: "nm", normalizedSymbol: "SD" },
  { key: "A", name: "CONTACT AREA", rawUnit: "% OMM contact", normalizedSymbol: "SA" },
  { key: "C", name: "MITOCHONDRIAL CALCIUM FLUX", rawUnit: "uM/s", normalizedSymbol: "SC" },
  { key: "P", name: "ATP PRODUCTION RATE", rawUnit: "nmol/min/mg", normalizedSymbol: "SP" },
] as const;

export const MAM_DE_SUPPORTING_VARIABLES = [
  { key: "ROS", label: "ROS", unit: "RFU (normalized Sim)", guardNote: "Oxidative load indicator" },
  { key: "NADH/NAD+", label: "NADH/NAD+", unit: "ratio", guardNote: "Redox state balance" },
  { key: "ATP/ADP", label: "ATP/ADP", unit: "ratio", guardNote: "Energetic charge (distinct from production rate)" },
  { key: "ATP CONSUMPTION", label: "ATP CONSUMPTION", unit: "nmol/min/mg", guardNote: "Demand sink (ATP_PRODUCTION != ATP_AVAILABLE)" },
  { key: "MEMBRANE POTENTIAL", label: "MEMBRANE POTENTIAL", unit: "mV (ΔΨm)", guardNote: "Electrochemical proton motive gradient" },
  { key: "CELL SURVIVAL", label: "CELL SURVIVAL", unit: "%", guardNote: "Simulated viability boundary" },
] as const;

export interface MamRawMeasurements {
  dDistanceNm: number;
  aContactAreaPct: number;
  cCalciumFluxUmPerS: number;
  pAtpProductionRate: number;
}

export interface MamNormalizedScores {
  sd: number; // [0..1]
  sa: number; // [0..1]
  sc: number; // [0..1]
  sp: number; // [0..1]
  mdei: number; // (SD * SA * SC * SP)^(1/4)
}

export interface MamSupportingReadouts {
  rosRfu: number;
  nadhNadRatio: number;
  atpAdpRatio: number;
  atpConsumptionRate: number;
  membranePotentialMv: number;
  cellSurvivalPct: number;
}

export interface MamDynamicPhaseSnapshot {
  phase: DynamicPhase;
  raw: MamRawMeasurements;
  normalized: MamNormalizedScores;
  supporting: MamSupportingReadouts;
  netAtpBalanceRate: number; // P - ATP_CONSUMPTION (rate difference, NOT steady pool)
}

export interface MamDeContractRecord {
  recordId: string;
  lineageParentId: string;
  sourceReference: string;
  sourceVerifiedStatus: "SIMULATION_ONLY_CITED" | "UNVERIFIED_HOLD";
  claimUniversalOptimum: boolean;
  optimumValidationRef: string;
  observation: string;
  hypothesis: string;
  phases: [MamDynamicPhaseSnapshot, MamDynamicPhaseSnapshot, MamDynamicPhaseSnapshot];
  integrityPass: boolean;
  holdReasons: string[];
}

export interface MamDeLedgerEntry {
  seq: number;
  entryId: string;
  record: MamDeContractRecord;
  timestampUtc: string;
  previousHash: string;
  entryHash: string;
}

export interface MamDeExportSummary {
  coreId: string;
  mode: string;
  formula: string;
  totalEntries: number;
  latestRecordId: string;
  latestMdeiRest: number;
  latestMdeiWorkload: number;
  latestMdeiRecovery: number;
  holdCount: number;
  headHash: string;
  valid: boolean;
}

export const DEFAULT_MAM_DE_CONTRACT_BLOCK = `N001-MAM-DE-CORE
MODE=SIMULATION ONLY
PURPOSE=UNIFIED CROSS-RESEARCH DATA CONTRACT
D=ER-MITO DISTANCE
A=CONTACT AREA
C=MITOCHONDRIAL CALCIUM FLUX
P=ATP PRODUCTION RATE
MDEI=(SD*SA*SC*SP)^(1/4)
DYNAMIC VALIDATION=REST->WORKLOAD->RECOVERY
SUPPORTING VARIABLES=ROS;NADH/NAD+;ATP/ADP;ATP CONSUMPTION;MEMBRANE POTENTIAL;CELL SURVIVAL
INTEGRITY=RAW_DATA!=NORMALIZED_DATA; OBSERVATION!=HYPOTHESIS; SIMULATION!=EXPERIMENT; ATP_PRODUCTION!=ATP_AVAILABLE
NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION
PRESERVE_ORIGINAL_LINEAGE; APPEND_ONLY; SOURCE_VERIFICATION_REQUIRED`;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/**
 * Normalizes raw MAM parameters strictly into a SEPARATE MamNormalizedScores object
 * without ever overwriting raw measurements (RAW_DATA != NORMALIZED_DATA).
 */
export function normalizeMamParameters(raw: MamRawMeasurements): MamNormalizedScores {
  // Distance D: bell-shaped simulation score around 18 nm (purely heuristic sim scaling, NOT a proven biological optimum)
  const sd = clamp01(Math.exp(-Math.pow((raw.dDistanceNm - 18) / 14, 2)));
  // Contact area A (% OMM): saturating curve normalized cleanly to [0, 1]
  const sa = clamp01(raw.aContactAreaPct / 30);
  // Calcium flux C (uM/s): bell-shaped transport capacity avoiding overload saturation
  const sc = clamp01(
    raw.cCalciumFluxUmPerS <= 0
      ? 0
      : Math.exp(-Math.pow((raw.cCalciumFluxUmPerS - 2.4) / 2.2, 2))
  );
  // ATP production rate P (nmol/min/mg): normalized against reference simulation ceiling (120)
  const sp = clamp01(raw.pAtpProductionRate / 120);

  return computeMdeiFromNormalized(sd, sa, sc, sp);
}

/**
 * Computes exact geometric mean MDEI = (SD * SA * SC * SP)^(1/4) with strict finite & [0,1] bounds.
 */
export function computeMdeiFromNormalized(
  sd: number,
  sa: number,
  sc: number,
  sp: number
): MamNormalizedScores {
  const safeSd = clamp01(sd);
  const safeSa = clamp01(sa);
  const safeSc = clamp01(sc);
  const safeSp = clamp01(sp);
  const product = safeSd * safeSa * safeSc * safeSp;
  const mdei = product > 0 ? Number(Math.pow(product, 0.25).toFixed(4)) : 0;
  return {
    sd: Number(safeSd.toFixed(4)),
    sa: Number(safeSa.toFixed(4)),
    sc: Number(safeSc.toFixed(4)),
    sp: Number(safeSp.toFixed(4)),
    mdei,
  };
}

export function buildDynamicPhaseTrajectory(
  baselineRaw: MamRawMeasurements,
  baselineSupporting: MamSupportingReadouts
): [MamDynamicPhaseSnapshot, MamDynamicPhaseSnapshot, MamDynamicPhaseSnapshot] {
  // Phase 1: REST
  const restRaw: MamRawMeasurements = { ...baselineRaw };
  const restNorm = normalizeMamParameters(restRaw);
  const restSup: MamSupportingReadouts = { ...baselineSupporting };
  const restSnap: MamDynamicPhaseSnapshot = {
    phase: "REST",
    raw: restRaw,
    normalized: restNorm,
    supporting: restSup,
    netAtpBalanceRate: Number((restRaw.pAtpProductionRate - restSup.atpConsumptionRate).toFixed(2)),
  };

  // Phase 2: WORKLOAD (tighter ER-Mito distance, higher contact & Ca2+ flux, higher ATP consumption & ROS)
  const workRaw: MamRawMeasurements = {
    dDistanceNm: Number(Math.max(6, baselineRaw.dDistanceNm * 0.82).toFixed(2)),
    aContactAreaPct: Number(Math.min(45, baselineRaw.aContactAreaPct * 1.28).toFixed(2)),
    cCalciumFluxUmPerS: Number((baselineRaw.cCalciumFluxUmPerS * 1.45).toFixed(2)),
    pAtpProductionRate: Number((baselineRaw.pAtpProductionRate * 1.32).toFixed(2)),
  };
  const workNorm = normalizeMamParameters(workRaw);
  const workSup: MamSupportingReadouts = {
    rosRfu: Number((baselineSupporting.rosRfu * 1.42).toFixed(2)),
    nadhNadRatio: Number(Math.max(0.05, baselineSupporting.nadhNadRatio * 0.84).toFixed(3)),
    atpAdpRatio: Number(Math.max(0.2, baselineSupporting.atpAdpRatio * 0.78).toFixed(2)),
    atpConsumptionRate: Number((baselineSupporting.atpConsumptionRate * 1.55).toFixed(2)),
    membranePotentialMv: Number((baselineSupporting.membranePotentialMv + 12).toFixed(1)),
    cellSurvivalPct: Number(Math.max(0, baselineSupporting.cellSurvivalPct - 2.5).toFixed(1)),
  };
  const workSnap: MamDynamicPhaseSnapshot = {
    phase: "WORKLOAD",
    raw: workRaw,
    normalized: workNorm,
    supporting: workSup,
    netAtpBalanceRate: Number((workRaw.pAtpProductionRate - workSup.atpConsumptionRate).toFixed(2)),
  };

  // Phase 3: RECOVERY
  const recRaw: MamRawMeasurements = {
    dDistanceNm: Number((baselineRaw.dDistanceNm * 0.96).toFixed(2)),
    aContactAreaPct: Number((baselineRaw.aContactAreaPct * 1.05).toFixed(2)),
    cCalciumFluxUmPerS: Number((baselineRaw.cCalciumFluxUmPerS * 1.06).toFixed(2)),
    pAtpProductionRate: Number((baselineRaw.pAtpProductionRate * 1.08).toFixed(2)),
  };
  const recNorm = normalizeMamParameters(recRaw);
  const recSup: MamSupportingReadouts = {
    rosRfu: Number((baselineSupporting.rosRfu * 1.1).toFixed(2)),
    nadhNadRatio: Number((baselineSupporting.nadhNadRatio * 0.96).toFixed(3)),
    atpAdpRatio: Number((baselineSupporting.atpAdpRatio * 0.95).toFixed(2)),
    atpConsumptionRate: Number((baselineSupporting.atpConsumptionRate * 1.04).toFixed(2)),
    membranePotentialMv: Number((baselineSupporting.membranePotentialMv + 2).toFixed(1)),
    cellSurvivalPct: Number(Math.max(0, baselineSupporting.cellSurvivalPct - 0.5).toFixed(1)),
  };
  const recSnap: MamDynamicPhaseSnapshot = {
    phase: "RECOVERY",
    raw: recRaw,
    normalized: recNorm,
    supporting: recSup,
    netAtpBalanceRate: Number((recRaw.pAtpProductionRate - recSup.atpConsumptionRate).toFixed(2)),
  };

  return [restSnap, workSnap, recSnap];
}

export function validateMamDeContractRecord(record: MamDeContractRecord): {
  valid: boolean;
  holdReasons: string[];
} {
  const holdReasons: string[] = [];

  if (!record.recordId.trim()) {
    holdReasons.push("Missing recordId.");
  }
  if (!record.lineageParentId.trim()) {
    holdReasons.push("PRESERVE_ORIGINAL_LINEAGE: lineageParentId required.");
  }
  if (!record.sourceReference.trim() || record.sourceReference.trim().toUpperCase() === "UNKNOWN") {
    holdReasons.push("SOURCE_VERIFICATION_REQUIRED: non-UNKNOWN sourceReference required.");
  }
  if (!record.observation.trim() || !record.hypothesis.trim()) {
    holdReasons.push("OBSERVATION!=HYPOTHESIS: both separate observation and hypothesis required.");
  }
  if (
    record.observation.trim().toLowerCase() === record.hypothesis.trim().toLowerCase()
  ) {
    holdReasons.push("OBSERVATION!=HYPOTHESIS: observation and hypothesis cannot be identical.");
  }
  if (
    /experimentally proven|wet[- ]?lab completed|clinical cure/i.test(
      `${record.observation} ${record.hypothesis}`
    )
  ) {
    holdReasons.push("SIMULATION!=EXPERIMENT: cannot assert experimental or clinical proof inside simulation.");
  }
  if (
    /atp production\s*(==|=|equals|is directly)\s*atp available/i.test(
      `${record.observation} ${record.hypothesis}`
    )
  ) {
    holdReasons.push("ATP_PRODUCTION!=ATP_AVAILABLE: cannot equate ATP production rate with steady pool availability.");
  }
  if (record.claimUniversalOptimum && !record.optimumValidationRef.trim()) {
    holdReasons.push(
      "NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION: universal optimum claim requires explicit validation reference."
    );
  }
  if (
    record.phases.length !== 3 ||
    record.phases[0].phase !== "REST" ||
    record.phases[1].phase !== "WORKLOAD" ||
    record.phases[2].phase !== "RECOVERY"
  ) {
    holdReasons.push("DYNAMIC VALIDATION requires ordered REST -> WORKLOAD -> RECOVERY phases.");
  }
  for (const snap of record.phases) {
    const vals = [
      snap.raw.dDistanceNm,
      snap.raw.aContactAreaPct,
      snap.raw.cCalciumFluxUmPerS,
      snap.raw.pAtpProductionRate,
      snap.normalized.sd,
      snap.normalized.sa,
      snap.normalized.sc,
      snap.normalized.sp,
      snap.normalized.mdei,
      snap.supporting.rosRfu,
      snap.supporting.nadhNadRatio,
      snap.supporting.atpAdpRatio,
      snap.supporting.atpConsumptionRate,
      snap.supporting.membranePotentialMv,
      snap.supporting.cellSurvivalPct,
    ];
    if (vals.some((v) => !Number.isFinite(v))) {
      holdReasons.push(`Non-finite numeric value detected in phase ${snap.phase}.`);
    }
  }

  return { valid: holdReasons.length === 0, holdReasons };
}

export function parseMamDeContractBlock(text: string): {
  valid: boolean;
  missingTokens: string[];
  reason?: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: false, missingTokens: ["EMPTY_BLOCK"], reason: "SOURCE_VERIFICATION_REQUIRED: empty contract block" };
  }
  const required = [
    "N001-MAM-DE-CORE",
    "MODE=SIMULATION ONLY",
    "MDEI=(SD*SA*SC*SP)^(1/4)",
    "REST->WORKLOAD->RECOVERY",
    "RAW_DATA!=NORMALIZED_DATA",
    "OBSERVATION!=HYPOTHESIS",
    "SIMULATION!=EXPERIMENT",
    "ATP_PRODUCTION!=ATP_AVAILABLE",
    "NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION",
    "PRESERVE_ORIGINAL_LINEAGE",
    "APPEND_ONLY",
  ];
  const missingTokens = required.filter((tok) => !trimmed.includes(tok));
  if (missingTokens.length > 0) {
    return {
      valid: false,
      missingTokens,
      reason: `CONTRACT HOLD: missing required tokens (${missingTokens.join(", ")})`,
    };
  }
  return { valid: true, missingTokens: [] };
}

function computeEntryHash(
  seq: number,
  entryId: string,
  record: MamDeContractRecord,
  timestampUtc: string,
  previousHash: string
): string {
  return sha256Hex(
    JSON.stringify({
      seq,
      entryId,
      record,
      timestampUtc,
      previousHash,
    })
  );
}

export function createGenesisMamDeRecord(): MamDeContractRecord {
  const phases = buildDynamicPhaseTrajectory(
    {
      dDistanceNm: 18.0,
      aContactAreaPct: 19.5,
      cCalciumFluxUmPerS: 2.2,
      pAtpProductionRate: 78.0,
    },
    {
      rosRfu: 1.0,
      nadhNadRatio: 0.42,
      atpAdpRatio: 6.4,
      atpConsumptionRate: 64.0,
      membranePotentialMv: -158.0,
      cellSurvivalPct: 98.5,
    }
  );
  const base: MamDeContractRecord = {
    recordId: "MAM-DE-0001",
    lineageParentId: "N001-ACCOUNT-WIDE-SYMPHONY-ECHO",
    sourceReference: "INTERNAL_SIM:MAM_ER_MITO_SYNTHETIC_BASELINE",
    sourceVerifiedStatus: "SIMULATION_ONLY_CITED",
    claimUniversalOptimum: false,
    optimumValidationRef: "",
    observation:
      "Simulated ER-Mito distance (18nm REST -> 14.76nm WORKLOAD -> 17.28nm RECOVERY) tracks transient Ca2+ flux rise alongside elevated ATP consumption.",
    hypothesis:
      "Dynamic tethering plasticity modulates MDEI across workload transitions, subject to wet-lab validation.",
    phases,
    integrityPass: true,
    holdReasons: [],
  };
  return base;
}

export function createInitialMamDeLedger(): MamDeLedgerEntry[] {
  const record = createGenesisMamDeRecord();
  const ts = "2026-12-09T00:00:00.000Z";
  const hash = computeEntryHash(1, "MAM-LEDGER-0001", record, ts, "GENESIS");
  return [
    {
      seq: 1,
      entryId: "MAM-LEDGER-0001",
      record,
      timestampUtc: ts,
      previousHash: "GENESIS",
      entryHash: hash,
    },
  ];
}

export function appendMamDeLedgerRecord(
  ledger: MamDeLedgerEntry[],
  draft: Omit<MamDeContractRecord, "integrityPass" | "holdReasons">
): { ok: boolean; holdReasons: string[]; nextLedger: MamDeLedgerEntry[] } {
  const candidate: MamDeContractRecord = {
    ...draft,
    integrityPass: true,
    holdReasons: [],
  };
  const check = validateMamDeContractRecord(candidate);
  if (!check.valid) {
    return { ok: false, holdReasons: check.holdReasons, nextLedger: ledger };
  }
  const head = ledger[ledger.length - 1];
  const nextSeq = (head?.seq ?? 0) + 1;
  const previousHash = head?.entryHash ?? "GENESIS";
  const entryId = `MAM-LEDGER-${String(nextSeq).padStart(4, "0")}`;
  const ts = new Date().toISOString();
  const entryHash = computeEntryHash(nextSeq, entryId, candidate, ts, previousHash);
  return {
    ok: true,
    holdReasons: [],
    nextLedger: [
      ...ledger,
      {
        seq: nextSeq,
        entryId,
        record: candidate,
        timestampUtc: ts,
        previousHash,
        entryHash,
      },
    ],
  };
}

export function verifyMamDeLedger(ledger: MamDeLedgerEntry[]): {
  valid: boolean;
  failedSeq: number | null;
} {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, failedSeq: 0 };
  }
  let expectedPrev = "GENESIS";
  for (const entry of ledger) {
    if (entry.previousHash !== expectedPrev) {
      return { valid: false, failedSeq: entry.seq };
    }
    const recomputed = computeEntryHash(
      entry.seq,
      entry.entryId,
      entry.record,
      entry.timestampUtc,
      entry.previousHash
    );
    if (recomputed !== entry.entryHash) {
      return { valid: false, failedSeq: entry.seq };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, failedSeq: null };
}

export function loadMamDeLedger(): MamDeLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialMamDeLedger();
    const raw = localStorage.getItem(MAM_DE_LEDGER_STORAGE_KEY);
    if (!raw) return createInitialMamDeLedger();
    const parsed = JSON.parse(raw) as MamDeLedgerEntry[];
    return verifyMamDeLedger(parsed).valid ? parsed : createInitialMamDeLedger();
  } catch {
    return createInitialMamDeLedger();
  }
}

export function saveMamDeLedger(ledger: MamDeLedgerEntry[]): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyMamDeLedger(ledger).valid) return false;
    localStorage.setItem(MAM_DE_LEDGER_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildMamDeSe33Frame(
  ledger: MamDeLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const phases = head?.record.phases;
  const payloadObj = {
    coreId: MAM_DE_CORE_SPEC.coreId,
    mode: MAM_DE_CORE_SPEC.mode,
    entries: ledger.length,
    mdeiRest: phases?.[0].normalized.mdei ?? 0,
    mdeiWorkload: phases?.[1].normalized.mdei ?? 0,
    mdeiRecovery: phases?.[2].normalized.mdei ?? 0,
    hashPrefix: head?.entryHash.slice(0, 16) ?? "GENESIS",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x07,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "N001_MAM_DE_CORE");
}

export function readPersistedMamDeExportSummary(): MamDeExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(MAM_DE_LEDGER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MamDeLedgerEntry[];
    const check = verifyMamDeLedger(parsed);
    if (!check.valid) return null;
    const head = parsed[parsed.length - 1];
    return {
      coreId: MAM_DE_CORE_SPEC.coreId,
      mode: MAM_DE_CORE_SPEC.mode,
      formula: MAM_DE_CORE_SPEC.formula,
      totalEntries: parsed.length,
      latestRecordId: head.record.recordId,
      latestMdeiRest: head.record.phases[0].normalized.mdei,
      latestMdeiWorkload: head.record.phases[1].normalized.mdei,
      latestMdeiRecovery: head.record.phases[2].normalized.mdei,
      holdCount: parsed.filter((e) => !e.record.integrityPass).length,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (8 Checks) ----------
export function runAllMamDeSelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  const exactGeo = computeMdeiFromNormalized(0.81, 0.81, 0.81, 0.81);
  const asymmetricGeo = computeMdeiFromNormalized(1.0, 0.5, 0.5, 0.25);
  checks.push({
    id: 1,
    name: "MDEI=(SD*SA*SC*SP)^(1/4) Geometric Mean Accuracy",
    status:
      Math.abs(exactGeo.mdei - 0.81) < 1e-4 &&
      Math.abs(asymmetricGeo.mdei - Math.pow(0.0625, 0.25)) < 1e-4
        ? "PASS"
        : "FAIL",
    detail: `MDEI(0.81)=${exactGeo.mdei}, MDEI(1,0.5,0.5,0.25)=${asymmetricGeo.mdei}`,
  });

  const ledger0 = createInitialMamDeLedger();
  const genesis = ledger0[0].record;
  checks.push({
    id: 2,
    name: "RAW_DATA != NORMALIZED_DATA & REST->WORKLOAD->RECOVERY Trajectory",
    status:
      genesis.phases.map((p) => p.phase).join("->") === "REST->WORKLOAD->RECOVERY" &&
      genesis.phases[0].raw.dDistanceNm === 18 &&
      genesis.phases[0].normalized.sd !== genesis.phases[0].raw.dDistanceNm
        ? "PASS"
        : "FAIL",
    detail: `REST MDEI=${genesis.phases[0].normalized.mdei}, WORKLOAD=${genesis.phases[1].normalized.mdei}`,
  });

  checks.push({
    id: 3,
    name: "6 Supporting Variables & ATP_PRODUCTION != ATP_AVAILABLE Balance",
    status:
      MAM_DE_SUPPORTING_VARIABLES.length === 6 &&
      genesis.phases[1].netAtpBalanceRate !== genesis.phases[1].raw.pAtpProductionRate
        ? "PASS"
        : "FAIL",
    detail: `NetBalance(WORKLOAD)=${genesis.phases[1].netAtpBalanceRate} vs P=${genesis.phases[1].raw.pAtpProductionRate}`,
  });

  const unvalidatedOpt = appendMamDeLedgerRecord(ledger0, {
    ...genesis,
    recordId: "MAM-OPT-BAD",
    claimUniversalOptimum: true,
    optimumValidationRef: "",
  });
  checks.push({
    id: 4,
    name: "NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION Gate",
    status: !unvalidatedOpt.ok ? "PASS" : "FAIL",
    detail: unvalidatedOpt.holdReasons[0] ?? "blocked",
  });

  const obsEqHyp = appendMamDeLedgerRecord(ledger0, {
    ...genesis,
    recordId: "MAM-OBS-BAD",
    observation: "Same text",
    hypothesis: "Same text",
  });
  const badAtp = appendMamDeLedgerRecord(ledger0, {
    ...genesis,
    recordId: "MAM-ATP-BAD",
    hypothesis: "ATP production = ATP available directly",
  });
  checks.push({
    id: 5,
    name: "OBSERVATION!=HYPOTHESIS & ATP_PRODUCTION!=ATP_AVAILABLE Guards",
    status: !obsEqHyp.ok && !badAtp.ok ? "PASS" : "FAIL",
    detail: "Rejected conflated obs/hyp and ATP conflation",
  });

  const badSource = appendMamDeLedgerRecord(ledger0, {
    ...genesis,
    recordId: "MAM-SRC-BAD",
    sourceReference: "UNKNOWN",
    lineageParentId: "",
  });
  checks.push({
    id: 6,
    name: "SOURCE_VERIFICATION_REQUIRED & PRESERVE_ORIGINAL_LINEAGE",
    status: !badSource.ok && badSource.holdReasons.length >= 2 ? "PASS" : "FAIL",
    detail: `holds=${badSource.holdReasons.length}`,
  });

  const validAppend = appendMamDeLedgerRecord(ledger0, {
    ...genesis,
    recordId: "MAM-DE-0002",
    lineageParentId: genesis.recordId,
    sourceReference: "DOI:10.0000/SIM_MAM_CROSS_VALIDATION",
  });
  const tampered = validAppend.nextLedger.map((e, i) =>
    i === 1 ? { ...e, record: { ...e.record, observation: "TAMPERED" } } : e
  );
  checks.push({
    id: 7,
    name: "Append-Only SHA-256 Chain & Tamper Detection",
    status:
      validAppend.ok &&
      verifyMamDeLedger(validAppend.nextLedger).valid &&
      !verifyMamDeLedger(tampered).valid
        ? "PASS"
        : "FAIL",
    detail: `entries=${validAppend.nextLedger.length}`,
  });

  const frame = buildMamDeSe33Frame(validAppend.nextLedger, 99001n);
  checks.push({
    id: 8,
    name: "S.E.33 Telemetry Frame & Contract Block Parity",
    status:
      frame.isValid &&
      frame.header.magic === 0x33 &&
      parseMamDeContractBlock(DEFAULT_MAM_DE_CONTRACT_BLOCK).valid
        ? "PASS"
        : "FAIL",
    detail: `checksum=0x${frame.checksum.toString(16).padStart(16, "0")}`,
  });

  const passedCount = checks.filter((c) => c.status === "PASS").length;
  return {
    totalChecks: checks.length,
    passedCount,
    allPassed: passedCount === checks.length,
    checks,
  };
}
