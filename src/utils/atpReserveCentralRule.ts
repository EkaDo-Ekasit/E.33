import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { computeMdeiFromNormalized, DynamicPhase } from "./mamDeCore";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// NEBULA N-001 — MDEI / ATP RESERVE CENTRAL RESEARCH RULE
// PROJECT=NEBULA_N-001 | RESEARCH_CORE=MDEI | VALIDATION_ENGINE=ATP_RESERVE_CAPACITY
// ============================================================================
// MDEI_ROLE = INTEGRATED_DYNAMIC_EQUILIBRIUM_ANALYSIS
// ATP_RESERVE_ROLE = SYSTEM_LOAD_BEARING_CAPACITY_VALIDATION
// MDEI_MODEL = (S_D * S_A * S_C * S_P)^(1/4)
// ATP_RESERVE_MODEL: ARC = J_ATP_MAX - J_ATP_BASAL
// VALIDATION_SEQUENCE: REST -> WORKLOAD -> RECOVERY
// REQUIRED_SEPARATION: ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE
// RESEARCH_STATUS = PENDING_CALIBRATION_AND_VALIDATION
// ============================================================================

export const ATP_RESERVE_LEDGER_STORAGE_KEY =
  "ekadonis_n001_atp_reserve_central_rule_v1";

export const ATP_RESERVE_RULE_SPEC = {
  project: "NEBULA_N-001",
  ruleId: "N001-MDEI-ATP-RESERVE-CENTRAL-RULE",
  researchCore: "MDEI",
  validationEngine: "ATP_RESERVE_CAPACITY",
  mdeiRole: "INTEGRATED_DYNAMIC_EQUILIBRIUM_ANALYSIS",
  atpReserveRole: "SYSTEM_LOAD_BEARING_CAPACITY_VALIDATION",
  mdeiFormula: "(S_D*S_A*S_C*S_P)^(1/4)",
  arcFormula: "ARC=J_ATP_MAX-J_ATP_BASAL",
  validationSequence: ["REST", "WORKLOAD", "RECOVERY"] as const,
  requiredSeparation: "ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE",
  researchStatus: "PENDING_CALIBRATION_AND_VALIDATION" as const,
  integrationRules: {
    addMoreNeverErase: true,
    verifyBeforeIntegration: true,
    unknownSource: "HOLD" as const,
    userProvided: "NOT_VERIFIED" as const,
    version: "NO_VERSION" as const,
    mode: "SIMULATION_ONLY" as const,
    liveSync: "NOT_ENABLED" as const,
    clinicalValidation: "NOT_ESTABLISHED" as const,
  },
  prohibitions: [
    "NO_INVENTED_MEASUREMENTS",
    "NO_UNVERIFIED_BIOLOGICAL_LINKS",
    "NO_AUTOMATIC_MERGE",
    "NO_DEPLOYMENT_CLAIMS",
  ] as const,
} as const;

export interface AtpReservePhasePoint {
  phase: DynamicPhase;
  // MDEI normalized components (0..1)
  sD: number; // ER_MITOCHONDRIA_CONTACT_DISTANCE
  sA: number; // MAM_CONTACT_AREA
  sC: number; // MITOCHONDRIAL_CALCIUM_FLUX
  sP: number; // ATP_PRODUCTION_RATE
  mdei: number; // (S_D * S_A * S_C * S_P)^(1/4)
  // Strictly separated energetic quantities (ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE)
  atpPoolMm: number; // Concentration pool (mM, distinct from flux and reserve)
  jAtpBasal: number; // Basal ATP production flux J_ATP_BASAL (pmol/min or nmol/min/mg)
  jAtpMax: number; // Max ATP production capacity J_ATP_MAX
  arc: number; // ARC = J_ATP_MAX - J_ATP_BASAL
  arcPctOfMax: number; // ARC / J_ATP_MAX * 100
  loadBearingState: "RESERVE_SUFFICIENT" | "LOAD_STRESSED" | "RESERVE_DEPLETED_HOLD";
}

export interface AtpReserveCentralRecord {
  recordId: string;
  parentRecordId: string;
  sourceReference: string;
  calibrationStatus: "PENDING_CALIBRATION_AND_VALIDATION" | "LITERATURE_CITED_UNVERIFIED" | "HOLD_UNKNOWN_SOURCE";
  userProvided: boolean;
  note: string;
  biologicalLinkClaim: string;
  biologicalLinkEvidenceRef: string;
  phases: [AtpReservePhasePoint, AtpReservePhasePoint, AtpReservePhasePoint];
  guardrailsPassed: boolean;
  holdReasons: string[];
}

export interface AtpReserveLedgerEntry {
  seq: number;
  entryId: string;
  record: AtpReserveCentralRecord;
  timestampUtc: string;
  previousHash: string;
  entryHash: string;
}

export interface AtpReserveExportSummary {
  ruleId: string;
  researchStatus: string;
  mode: string;
  totalEntries: number;
  latestRecordId: string;
  restMdei: number;
  restArc: number;
  workloadArc: number;
  recoveryArc: number;
  headHash: string;
  valid: boolean;
}

export const DEFAULT_ATP_RESERVE_BLOCK = `PROJECT=NEBULA_N-001
RESEARCH_CORE=MDEI
VALIDATION_ENGINE=ATP_RESERVE_CAPACITY
MDEI_ROLE=INTEGRATED_DYNAMIC_EQUILIBRIUM_ANALYSIS
ATP_RESERVE_ROLE=SYSTEM_LOAD_BEARING_CAPACITY_VALIDATION
MDEI_MODEL=(S_DS_AS_C*S_P)^(1/4)
ATP_RESERVE_MODEL: ARC=J_ATP_MAX-J_ATP_BASAL
VALIDATION_SEQUENCE: REST -> WORKLOAD -> RECOVERY
REQUIRED_SEPARATION: ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE
ADD_MORE_NEVER_ERASE | VERIFY_BEFORE_INTEGRATION | UNKNOWN_SOURCE=HOLD | USER_PROVIDED=NOT_VERIFIED
VERSION=NO_VERSION | MODE=SIMULATION_ONLY | LIVE_SYNC=NOT_ENABLED | CLINICAL_VALIDATION=NOT_ESTABLISHED
NO_INVENTED_MEASUREMENTS | NO_UNVERIFIED_BIOLOGICAL_LINKS | NO_AUTOMATIC_MERGE | NO_DEPLOYMENT_CLAIMS
RESEARCH_STATUS=PENDING_CALIBRATION_AND_VALIDATION`;

export function computeAtpReserveCapacity(
  jAtpMax: number,
  jAtpBasal: number
): {
  arc: number;
  arcPctOfMax: number;
  loadBearingState: AtpReservePhasePoint["loadBearingState"];
} {
  if (!Number.isFinite(jAtpMax) || !Number.isFinite(jAtpBasal) || jAtpMax <= 0 || jAtpBasal < 0) {
    return {
      arc: 0,
      arcPctOfMax: 0,
      loadBearingState: "RESERVE_DEPLETED_HOLD",
    };
  }
  const arc = Number((jAtpMax - jAtpBasal).toFixed(4));
  const arcPctOfMax = Number(((arc / jAtpMax) * 100).toFixed(2));
  let loadBearingState: AtpReservePhasePoint["loadBearingState"] = "RESERVE_SUFFICIENT";
  if (arc <= 0) {
    loadBearingState = "RESERVE_DEPLETED_HOLD";
  } else if (arcPctOfMax < 25) {
    loadBearingState = "LOAD_STRESSED";
  }
  return { arc, arcPctOfMax, loadBearingState };
}

export function buildAtpReservePhasePoint(
  phase: DynamicPhase,
  params: {
    sD: number;
    sA: number;
    sC: number;
    sP: number;
    atpPoolMm: number;
    jAtpBasal: number;
    jAtpMax: number;
  }
): AtpReservePhasePoint {
  const mdeiResult = computeMdeiFromNormalized(params.sD, params.sA, params.sC, params.sP);
  const reserve = computeAtpReserveCapacity(params.jAtpMax, params.jAtpBasal);
  return {
    phase,
    sD: mdeiResult.sd,
    sA: mdeiResult.sa,
    sC: mdeiResult.sc,
    sP: mdeiResult.sp,
    mdei: mdeiResult.mdei,
    atpPoolMm: Number(params.atpPoolMm.toFixed(3)),
    jAtpBasal: Number(params.jAtpBasal.toFixed(3)),
    jAtpMax: Number(params.jAtpMax.toFixed(3)),
    arc: reserve.arc,
    arcPctOfMax: reserve.arcPctOfMax,
    loadBearingState: reserve.loadBearingState,
  };
}

export function buildDefaultReserveSequence(base: {
  sD: number;
  sA: number;
  sC: number;
  sP: number;
  atpPoolMm: number;
  jAtpBasal: number;
  jAtpMax: number;
}): [AtpReservePhasePoint, AtpReservePhasePoint, AtpReservePhasePoint] {
  const rest = buildAtpReservePhasePoint("REST", base);
  const workload = buildAtpReservePhasePoint("WORKLOAD", {
    sD: Math.min(1, base.sD * 1.04),
    sA: Math.min(1, base.sA * 1.1),
    sC: Math.min(1, base.sC * 1.08),
    sP: Math.min(1, base.sP * 1.12),
    atpPoolMm: Math.max(0.5, base.atpPoolMm * 0.91),
    jAtpBasal: base.jAtpBasal * 1.55,
    jAtpMax: base.jAtpMax,
  });
  const recovery = buildAtpReservePhasePoint("RECOVERY", {
    sD: base.sD,
    sA: Math.min(1, base.sA * 1.02),
    sC: base.sC,
    sP: Math.min(1, base.sP * 1.04),
    atpPoolMm: Math.max(0.5, base.atpPoolMm * 0.98),
    jAtpBasal: base.jAtpBasal * 1.08,
    jAtpMax: base.jAtpMax,
  });
  return [rest, workload, recovery];
}

export function checkAtpSeparationViolations(text: string): string[] {
  const violations: string[] = [];
  if (
    /\batp[_ ]?pool\s*(==|=|equals|is directly)\s*atp[_ ]?(production[_ ]?flux|reserve)\b/i.test(
      text
    )
  ) {
    violations.push("REQUIRED_SEPARATION: ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE");
  }
  if (
    /\batp[_ ]?production[_ ]?flux\s*(==|=|equals|is directly)\s*atp[_ ]?reserve\b/i.test(text)
  ) {
    violations.push("REQUIRED_SEPARATION: ATP_PRODUCTION_FLUX != ATP_RESERVE");
  }
  if (/\b(clinically validated|clinical deployment authorized|live sync enabled)\b/i.test(text)) {
    violations.push(
      "CLINICAL_VALIDATION=NOT_ESTABLISHED | LIVE_SYNC=NOT_ENABLED | NO_DEPLOYMENT_CLAIMS"
    );
  }
  return violations;
}

export function validateAtpReserveRecord(rec: AtpReserveCentralRecord): {
  valid: boolean;
  holdReasons: string[];
} {
  const holdReasons: string[] = [];
  if (!rec.recordId.trim()) holdReasons.push("Missing recordId.");
  if (!rec.parentRecordId.trim()) {
    holdReasons.push("ADD_MORE_NEVER_ERASE: parentRecordId required.");
  }
  if (
    !rec.sourceReference.trim() ||
    rec.sourceReference.trim().toUpperCase() === "UNKNOWN"
  ) {
    holdReasons.push("UNKNOWN_SOURCE=HOLD: non-UNKNOWN sourceReference required.");
  }
  if (rec.biologicalLinkClaim.trim() && !rec.biologicalLinkEvidenceRef.trim()) {
    holdReasons.push(
      "NO_UNVERIFIED_BIOLOGICAL_LINKS: biologicalLinkClaim requires biologicalLinkEvidenceRef."
    );
  }
  holdReasons.push(
    ...checkAtpSeparationViolations(
      `${rec.note} ${rec.biologicalLinkClaim}`
    )
  );
  if (
    rec.phases.length !== 3 ||
    rec.phases[0].phase !== "REST" ||
    rec.phases[1].phase !== "WORKLOAD" ||
    rec.phases[2].phase !== "RECOVERY"
  ) {
    holdReasons.push("VALIDATION_SEQUENCE must strictly follow REST -> WORKLOAD -> RECOVERY.");
  }
  for (const ph of rec.phases) {
    if (
      !Number.isFinite(ph.mdei) ||
      !Number.isFinite(ph.atpPoolMm) ||
      !Number.isFinite(ph.jAtpBasal) ||
      !Number.isFinite(ph.jAtpMax) ||
      !Number.isFinite(ph.arc)
    ) {
      holdReasons.push(`NO_INVENTED_MEASUREMENTS / Non-finite value in phase ${ph.phase}.`);
    }
    if (ph.jAtpMax <= 0 || ph.jAtpBasal < 0 || ph.atpPoolMm < 0) {
      holdReasons.push(`Invalid energetic bound in phase ${ph.phase}.`);
    }
  }
  return { valid: holdReasons.length === 0, holdReasons };
}

export function parseAtpReserveRuleBlock(text: string): {
  valid: boolean;
  missingTokens: string[];
  reason?: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      valid: false,
      missingTokens: ["EMPTY_BLOCK"],
      reason: "UNKNOWN_SOURCE=HOLD: empty central research rule block",
    };
  }
  const required = [
    "NEBULA_N-001",
    "ATP_RESERVE_CAPACITY",
    "ARC=J_ATP_MAX-J_ATP_BASAL",
    "REST -> WORKLOAD -> RECOVERY",
    "ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE",
    "UNKNOWN_SOURCE=HOLD",
    "CLINICAL_VALIDATION=NOT_ESTABLISHED",
    "PENDING_CALIBRATION_AND_VALIDATION",
  ];
  const missingTokens = required.filter((tok) => !trimmed.includes(tok));
  if (missingTokens.length > 0) {
    return {
      valid: false,
      missingTokens,
      reason: `RULE HOLD: missing required tokens (${missingTokens.join(", ")})`,
    };
  }
  return { valid: true, missingTokens: [] };
}

function computeEntryHash(
  seq: number,
  entryId: string,
  record: AtpReserveCentralRecord,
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

export function createInitialAtpReserveLedger(): AtpReserveLedgerEntry[] {
  const phases = buildDefaultReserveSequence({
    sD: 0.85,
    sA: 0.72,
    sC: 0.8,
    sP: 0.78,
    atpPoolMm: 3.4,
    jAtpBasal: 48.0,
    jAtpMax: 120.0,
  });
  const record: AtpReserveCentralRecord = {
    recordId: "ARC-CENTRAL-0001",
    parentRecordId: "N001-MAM-DE-CORE",
    sourceReference: "INTERNAL_SIM:NEBULA_N001_ARC_CALIBRATION_DRAFT",
    calibrationStatus: "PENDING_CALIBRATION_AND_VALIDATION",
    userProvided: false,
    note: "Simulated load-bearing trajectory verifying ARC = J_ATP_MAX - J_ATP_BASAL remains distinct from ATP_POOL (mM) and J_ATP_BASAL flux.",
    biologicalLinkClaim: "",
    biologicalLinkEvidenceRef: "",
    phases,
    guardrailsPassed: true,
    holdReasons: [],
  };
  const ts = "2026-12-09T08:41:16.000Z";
  const hash = computeEntryHash(1, "ARC-LEDGER-0001", record, ts, "GENESIS");
  return [
    {
      seq: 1,
      entryId: "ARC-LEDGER-0001",
      record,
      timestampUtc: ts,
      previousHash: "GENESIS",
      entryHash: hash,
    },
  ];
}

export function appendAtpReserveRecord(
  ledger: AtpReserveLedgerEntry[],
  draft: Omit<AtpReserveCentralRecord, "guardrailsPassed" | "holdReasons">
): { ok: boolean; holdReasons: string[]; nextLedger: AtpReserveLedgerEntry[] } {
  const candidate: AtpReserveCentralRecord = {
    ...draft,
    calibrationStatus: draft.userProvided
      ? "PENDING_CALIBRATION_AND_VALIDATION"
      : draft.calibrationStatus,
    guardrailsPassed: true,
    holdReasons: [],
  };
  const check = validateAtpReserveRecord(candidate);
  if (!check.valid) {
    return { ok: false, holdReasons: check.holdReasons, nextLedger: ledger };
  }
  const head = ledger[ledger.length - 1];
  const nextSeq = (head?.seq ?? 0) + 1;
  const previousHash = head?.entryHash ?? "GENESIS";
  const entryId = `ARC-LEDGER-${String(nextSeq).padStart(4, "0")}`;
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

export function verifyAtpReserveLedger(ledger: AtpReserveLedgerEntry[]): {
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

export function loadAtpReserveLedger(): AtpReserveLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialAtpReserveLedger();
    const raw = localStorage.getItem(ATP_RESERVE_LEDGER_STORAGE_KEY);
    if (!raw) return createInitialAtpReserveLedger();
    const parsed = JSON.parse(raw) as AtpReserveLedgerEntry[];
    return verifyAtpReserveLedger(parsed).valid ? parsed : createInitialAtpReserveLedger();
  } catch {
    return createInitialAtpReserveLedger();
  }
}

export function saveAtpReserveLedger(ledger: AtpReserveLedgerEntry[]): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyAtpReserveLedger(ledger).valid) return false;
    localStorage.setItem(ATP_RESERVE_LEDGER_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildAtpReserveSe33Frame(
  ledger: AtpReserveLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const payloadObj = {
    ruleId: ATP_RESERVE_RULE_SPEC.ruleId,
    researchCore: ATP_RESERVE_RULE_SPEC.researchCore,
    validationEngine: ATP_RESERVE_RULE_SPEC.validationEngine,
    status: ATP_RESERVE_RULE_SPEC.researchStatus,
    restArc: head?.record.phases[0].arc ?? 0,
    workloadArc: head?.record.phases[1].arc ?? 0,
    recoveryArc: head?.record.phases[2].arc ?? 0,
    hashPrefix: head?.entryHash.slice(0, 16) ?? "GENESIS",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x08,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "N001_ATP_RESERVE_RULE");
}

export function readPersistedAtpReserveExportSummary(): AtpReserveExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(ATP_RESERVE_LEDGER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AtpReserveLedgerEntry[];
    if (!verifyAtpReserveLedger(parsed).valid) return null;
    const head = parsed[parsed.length - 1];
    return {
      ruleId: ATP_RESERVE_RULE_SPEC.ruleId,
      researchStatus: ATP_RESERVE_RULE_SPEC.researchStatus,
      mode: ATP_RESERVE_RULE_SPEC.integrationRules.mode,
      totalEntries: parsed.length,
      latestRecordId: head.record.recordId,
      restMdei: head.record.phases[0].mdei,
      restArc: head.record.phases[0].arc,
      workloadArc: head.record.phases[1].arc,
      recoveryArc: head.record.phases[2].arc,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (8 Checks) ----------
export function runAllAtpReserveSelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  const arcRes = computeAtpReserveCapacity(120, 48);
  const depleted = computeAtpReserveCapacity(100, 110);
  checks.push({
    id: 1,
    name: "ARC = J_ATP_MAX - J_ATP_BASAL Reserve Calculation & Depletion Flag",
    status:
      arcRes.arc === 72 &&
      arcRes.arcPctOfMax === 60 &&
      arcRes.loadBearingState === "RESERVE_SUFFICIENT" &&
      depleted.arc < 0 &&
      depleted.loadBearingState === "RESERVE_DEPLETED_HOLD"
        ? "PASS"
        : "FAIL",
    detail: `ARC=${arcRes.arc} (${arcRes.arcPctOfMax}%), depleted=${depleted.loadBearingState}`,
  });

  const ledger0 = createInitialAtpReserveLedger();
  const genesis = ledger0[0].record;
  checks.push({
    id: 2,
    name: "MDEI Equilibrium + REST->WORKLOAD->RECOVERY Reserve Sequence",
    status:
      genesis.phases.map((p) => p.phase).join("->") === "REST->WORKLOAD->RECOVERY" &&
      genesis.phases[1].arc < genesis.phases[0].arc &&
      genesis.phases[2].arc > genesis.phases[1].arc
        ? "PASS"
        : "FAIL",
    detail: `ARC: REST=${genesis.phases[0].arc} -> WORKLOAD=${genesis.phases[1].arc} -> RECOVERY=${genesis.phases[2].arc}`,
  });

  const sepViol = appendAtpReserveRecord(ledger0, {
    ...genesis,
    recordId: "ARC-SEP-BAD",
    note: "ATP_POOL = ATP_RESERVE directly",
  });
  checks.push({
    id: 3,
    name: "ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE Enforcement",
    status: !sepViol.ok ? "PASS" : "FAIL",
    detail: sepViol.holdReasons[0] ?? "blocked",
  });

  const linkViol = appendAtpReserveRecord(ledger0, {
    ...genesis,
    recordId: "ARC-LNK-BAD",
    biologicalLinkClaim: "ER-Mito distance directly fixes brain cognition",
    biologicalLinkEvidenceRef: "",
  });
  checks.push({
    id: 4,
    name: "NO_UNVERIFIED_BIOLOGICAL_LINKS Guard",
    status: !linkViol.ok ? "PASS" : "FAIL",
    detail: linkViol.holdReasons[0] ?? "blocked",
  });

  const unkSrc = appendAtpReserveRecord(ledger0, {
    ...genesis,
    recordId: "ARC-UNK-BAD",
    sourceReference: "UNKNOWN",
  });
  checks.push({
    id: 5,
    name: "UNKNOWN_SOURCE=HOLD & USER_PROVIDED=NOT_VERIFIED",
    status: !unkSrc.ok ? "PASS" : "FAIL",
    detail: unkSrc.holdReasons[0] ?? "held",
  });

  const depClaim = appendAtpReserveRecord(ledger0, {
    ...genesis,
    recordId: "ARC-DEP-BAD",
    note: "System clinically validated and live sync enabled",
  });
  checks.push({
    id: 6,
    name: "NO_DEPLOYMENT_CLAIMS & CLINICAL_VALIDATION=NOT_ESTABLISHED",
    status: !depClaim.ok ? "PASS" : "FAIL",
    detail: depClaim.holdReasons[0] ?? "blocked",
  });

  const validNext = appendAtpReserveRecord(ledger0, {
    ...genesis,
    recordId: "ARC-CENTRAL-0002",
    parentRecordId: genesis.recordId,
    userProvided: true,
    sourceReference: "DOI:10.0000/SIM_ATP_RESERVE_TEST",
  });
  const tampered = validNext.nextLedger.map((e, i) =>
    i === 1 ? { ...e, record: { ...e.record, note: "TAMPERED" } } : e
  );
  checks.push({
    id: 7,
    name: "SHA-256 Append-Only Chain & User-Provided Calibration Lock",
    status:
      validNext.ok &&
      validNext.nextLedger[1].record.calibrationStatus === "PENDING_CALIBRATION_AND_VALIDATION" &&
      verifyAtpReserveLedger(validNext.nextLedger).valid &&
      !verifyAtpReserveLedger(tampered).valid
        ? "PASS"
        : "FAIL",
    detail: `entries=${validNext.nextLedger.length}`,
  });

  const frame = buildAtpReserveSe33Frame(validNext.nextLedger, 99501n);
  checks.push({
    id: 8,
    name: "S.E.33 Telemetry Frame & Central Rule Block Parser",
    status:
      frame.isValid &&
      frame.header.magic === 0x33 &&
      parseAtpReserveRuleBlock(DEFAULT_ATP_RESERVE_BLOCK).valid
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
