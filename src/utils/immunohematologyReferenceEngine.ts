import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { scanForSecretDisclosure } from "./masterTimeCellPulsar";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [31_IMMUNOHEMATOLOGY_REFERENCE_ENGINE] .. [38_GOVERNANCE]
// MASTER_BOARD=NS-TC-000001 | CELL_ID=NS-TC-000001 | CELL_COUNT=1
// PARENT=24_INTEGRATED_BIOLOGICAL_REFERENCE_PLANE | ENGINE=PULSAR
// MODULE_STATUS=ARCHITECTURE_PROPOSED | CLINICAL_VALIDATION=NOT_COMPLETE
// PRODUCTION_DEPLOYMENT=NOT_AUTHORIZED | NO_AUTO_TRANSFUSION_DECISION=TRUE
// ============================================================================

export const IMMUNOHEMATOLOGY_STORAGE_KEY =
  "ekadonis_ns_tc_000001_immunohematology_v1";

export const IMMUNOHEMATOLOGY_SPEC = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  cellCount: 1,
  parent: "24_INTEGRATED_BIOLOGICAL_REFERENCE_PLANE",
  engine: "PULSAR",
  module: "IMMUNOHEMATOLOGY_REFERENCE_ENGINE",
  moduleStatus: "ARCHITECTURE_PROPOSED",
  storage: "APPEND_ONLY",
  history: "KEEP_ORIGINAL",
  updatePolicy: "ADD_WITHOUT_ERASE",
  versionControl: "DISABLED",
  versionNumber: "NONE",
  noFabricatedData: true,
  unknownDataRule: "UNKNOWN_NOT_NORMAL",
  noAutoTransfusionDecision: true,
  implementation: "NOT_APPLIED",
  syntheticTests: "NOT_RUN",
  clinicalValidation: "NOT_COMPLETE",
  productionDeployment: "NOT_AUTHORIZED",
  hashChainBoundary: "LOCAL_TAMPER_EVIDENCE_ONLY",
} as const;

export const IMMUNOHEMATOLOGY_DOMAINS = [
  "ABO_SYSTEM",
  "RH_SYSTEM",
  "MNS_SYSTEM",
  "KELL_SYSTEM",
  "KIDD_SYSTEM",
  "DUFFY_SYSTEM",
  "DIEGO_SYSTEM",
  "LEWIS_SYSTEM",
  "OTHER_ISBT_SYSTEMS",
] as const;

export type ImmunohematologyDomain = (typeof IMMUNOHEMATOLOGY_DOMAINS)[number];

export interface IsbtSystemReference {
  domain: ImmunohematologyDomain;
  isbtNumber: string;
  systemSymbol: string;
  keyAntigens: readonly string[];
  populationNote: string;
  referenceStatus: string;
}

export const ISBT_SYSTEM_REFERENCES: readonly IsbtSystemReference[] = [
  {
    domain: "ABO_SYSTEM",
    isbtNumber: "001",
    systemSymbol: "ABO",
    keyAntigens: ["A", "B", "A,B", "A1", "B3 (Subgroup)", "AB3 (Subgroup)"],
    populationNote: "FORWARD_GROUPING=REQUIRED + REVERSE_GROUPING=REQUIRED (A, B, O cells)",
    referenceStatus: "ISBT_NOMENCLATURE=REFERENCE",
  },
  {
    domain: "RH_SYSTEM",
    isbtNumber: "004",
    systemSymbol: "RH",
    keyAntigens: ["D (RH1)", "C (RH2)", "E (RH3)", "c (RH4)", "e (RH5)"],
    populationNote: "THAI_POPULATION_DATA=RESEARCH_REFERENCE (No fabricated prevalence)",
    referenceStatus: "EXTENDED_PHENOTYPING=SUPPORTED",
  },
  {
    domain: "MNS_SYSTEM",
    isbtNumber: "002",
    systemSymbol: "MNS",
    keyAntigens: ["M (MNS1)", "N (MNS2)", "S (MNS3)", "s (MNS4)", "Mia / GP.Mur (MNS7)"],
    populationNote: "MIA=CLINICALLY_RELEVANT_REFERENCE; THAI_POPULATION_DATA=RESEARCH_REFERENCE",
    referenceStatus: "CLINICALLY_RELEVANT_REFERENCE",
  },
  {
    domain: "KELL_SYSTEM",
    isbtNumber: "006",
    systemSymbol: "KEL",
    keyAntigens: ["K (KEL1)", "k (KEL2)", "Kpa (KEL3)", "Kpb (KEL4)"],
    populationNote: "GENOTYPING=SUPPORTIVE_EVIDENCE",
    referenceStatus: "ANTIGEN_PHENOTYPING=REFERENCE",
  },
  {
    domain: "KIDD_SYSTEM",
    isbtNumber: "009",
    systemSymbol: "JK",
    keyAntigens: ["Jka (JK1)", "Jkb (JK2)", "Jk3 (JK3)"],
    populationNote: "ANTIBODY_HISTORY=KEEP_ORIGINAL (Evanescent titers must never be erased)",
    referenceStatus: "EXTENDED_PHENOTYPING=SUPPORTED",
  },
  {
    domain: "DUFFY_SYSTEM",
    isbtNumber: "008",
    systemSymbol: "FY",
    keyAntigens: ["Fya (FY1)", "Fyb (FY2)", "Fy3"],
    populationNote: "THAI_POPULATION_DATA=RESEARCH_REFERENCE",
    referenceStatus: "ANTIGEN_PHENOTYPING=REFERENCE",
  },
  {
    domain: "DIEGO_SYSTEM",
    isbtNumber: "010",
    systemSymbol: "DI",
    keyAntigens: ["Dia (DI1)", "Dib (DI2)", "Wra (DI3)"],
    populationNote: "THAI_POPULATION_DATA=RESEARCH_REFERENCE; CLINICALLY_RELEVANT_REFERENCE",
    referenceStatus: "EXTENDED_PHENOTYPING=SUPPORTED",
  },
  {
    domain: "LEWIS_SYSTEM",
    isbtNumber: "007",
    systemSymbol: "LE",
    keyAntigens: ["Lea (LE1)", "Leb (LE2)"],
    populationNote: "CLINICAL_SIGNIFICANCE=HUMAN_REVIEW",
    referenceStatus: "ISBT_NOMENCLATURE=REFERENCE",
  },
  {
    domain: "OTHER_ISBT_SYSTEMS",
    isbtNumber: "MULTI",
    systemSymbol: "ISBT_EXT",
    keyAntigens: ["P1PK (003)", "LU (005)", "I (027)", "XG (012)", "VEL (034)"],
    populationNote: "REFERENCE_LAB_ESCALATION=AVAILABLE; GENOTYPING=SUPPORTIVE_EVIDENCE",
    referenceStatus: "ISBT_NOMENCLATURE=REFERENCE",
  },
] as const;

// ---------- [32_ABO_GROUPING_ENGINE] & [33_ABO_DISCREPANCY_ENGINE] ----------
export type ReactionGrade = "0" | "w+" | "1+" | "2+" | "3+" | "4+" | "mf" | "UNKNOWN";

export interface AboGroupingInput {
  antiA: ReactionGrade;
  antiB: ReactionGrade;
  antiAB?: ReactionGrade;
  a1Cells: ReactionGrade;
  bCells: ReactionGrade;
  oCells: ReactionGrade;
  labEvidenceConfirmed?: boolean;
  technicalErrorChecked?: boolean;
  patientHistoryReviewed?: boolean;
  datStatus?: "NEGATIVE" | "POSITIVE" | "NOT_INDICATED" | "UNKNOWN";
}

export type AboDiscrepancyGroup =
  | "NONE"
  | "GROUP_I_WEAK_OR_MISSING_ANTIBODIES"
  | "GROUP_II_WEAK_OR_MISSING_ANTIGENS"
  | "GROUP_III_PROTEIN_OR_ROULEAUX"
  | "GROUP_IV_MISCELLANEOUS"
  | "UNKNOWN_REQUIRES_HOLD";

export interface AboEvaluationResult {
  tentativeInterpretation: string;
  concordant: boolean;
  mixedFieldDetected: boolean;
  subgroupFlag: "NONE" | "SUSPECT_B3_SUBGROUP" | "SUSPECT_AB3_SUBGROUP";
  discrepancyGroup: AboDiscrepancyGroup;
  holdReasons: string[];
  requiredWorkup: string[];
  requiresHumanReview: true;
  notClinicalDiagnosis: true;
}

export const ABO_DISCREPANCY_GROUPS = [
  {
    groupId: "GROUP_I",
    code: "WEAK_OR_MISSING_ANTIBODIES",
    summary: "Reverse grouping weaker/missing than expected from forward pattern (e.g., newborn, elderly, immunosuppression, hypogammaglobulinemia).",
  },
  {
    groupId: "GROUP_II",
    code: "WEAK_OR_MISSING_ANTIGENS",
    summary: "Forward grouping weaker/missing/mixed-field (e.g., A/B subgroups including B3/AB3, leukemia, recent transfusion, chimera).",
  },
  {
    groupId: "GROUP_III",
    code: "PROTEIN_OR_ROULEAUX",
    summary: "Pseudoagglutination from elevated plasma proteins, Wharton's jelly, or plasma expanders; saline replacement check indicated.",
  },
  {
    groupId: "GROUP_IV",
    code: "MISCELLANEOUS",
    summary: "Unexpected reverse reactivity (e.g., O cells positive, cold auto/alloantibodies, polyagglutination, passive antibody).",
  },
] as const;

function isPositiveReaction(grade: ReactionGrade): boolean {
  return grade === "w+" || grade === "1+" || grade === "2+" || grade === "3+" || grade === "4+" || grade === "mf";
}

function isWeakOrMixed(grade: ReactionGrade): boolean {
  return grade === "w+" || grade === "1+" || grade === "mf";
}

export function evaluateAboGrouping(input: AboGroupingInput): AboEvaluationResult {
  const holdReasons: string[] = [];
  const requiredWorkup: string[] = [];

  const requiredGrades: Array<[string, ReactionGrade]> = [
    ["Anti-A", input.antiA],
    ["Anti-B", input.antiB],
    ["Reagent A Cells", input.a1Cells],
    ["Reagent B Cells", input.bCells],
    ["Reagent O Cells", input.oCells],
  ];
  for (const [label, grade] of requiredGrades) {
    if (grade === "UNKNOWN") {
      holdReasons.push(
        `UNKNOWN_NOT_NORMAL: ${label} is UNKNOWN (never coerced to 0).`
      );
    }
  }

  const mixedFieldDetected =
    input.antiA === "mf" ||
    input.antiB === "mf" ||
    input.antiAB === "mf" ||
    input.a1Cells === "mf" ||
    input.bCells === "mf" ||
    input.oCells === "mf";

  if (mixedFieldDetected) {
    holdReasons.push(
      "MIXED_FIELD_ALONE=NOT_DIAGNOSTIC: Mixed-field reactivity requires patient transfusion/transplant history and lab confirmation."
    );
  }

  // Detect subgroup flag candidates B3 / AB3 per [32_ABO_GROUPING_ENGINE]
  let subgroupFlag: AboEvaluationResult["subgroupFlag"] = "NONE";
  if (
    input.antiA === "0" &&
    isWeakOrMixed(input.antiB) &&
    isPositiveReaction(input.a1Cells) &&
    input.bCells === "0" &&
    input.oCells === "0"
  ) {
    subgroupFlag = "SUSPECT_B3_SUBGROUP";
    if (!input.labEvidenceConfirmed) {
      holdReasons.push(
        "B3_CONFIRMATION=LAB_EVIDENCE_REQUIRED: Candidate B3=ABO_B_SUBGROUP cannot be confirmed without adsorption/elution, saliva secretor, or molecular lab evidence."
      );
    }
  } else if (
    isPositiveReaction(input.antiA) &&
    isWeakOrMixed(input.antiB) &&
    input.a1Cells === "0" &&
    input.bCells === "0" &&
    input.oCells === "0"
  ) {
    subgroupFlag = "SUSPECT_AB3_SUBGROUP";
    if (!input.labEvidenceConfirmed) {
      holdReasons.push(
        "B3_CONFIRMATION=LAB_EVIDENCE_REQUIRED: Candidate AB3=ABO_AB_SUBGROUP requires reference lab confirmation."
      );
    }
  }

  if (holdReasons.some((h) => h.startsWith("UNKNOWN_NOT_NORMAL"))) {
    requiredWorkup.push("Complete all required forward and reverse reagents (Anti-A, Anti-B, A/B/O cells).");
    return {
      tentativeInterpretation: "HOLD_UNKNOWN_REACTIONS",
      concordant: false,
      mixedFieldDetected,
      subgroupFlag,
      discrepancyGroup: "UNKNOWN_REQUIRES_HOLD",
      holdReasons,
      requiredWorkup,
      requiresHumanReview: true,
      notClinicalDiagnosis: true,
    };
  }

  // O-cell reactivity check (Group IV miscellaneous / unexpected antibody)
  if (isPositiveReaction(input.oCells)) {
    holdReasons.push(
      "ABO_DISCREPANCY_DETECTION: Positive Reagent O cells indicates Group IV discrepancy (unexpected antibody or rouleaux)."
    );
    requiredWorkup.push(
      "TECHNICAL_ERROR_CHECK=REQUIRED",
      "PATIENT_HISTORY=REQUIRED",
      "ANTIBODY_SCREENING=REQUIRED_WHEN_INDICATED",
      "DAT_WHEN_INDICATED=REQUIRED",
      "REFERENCE_LAB_ESCALATION=AVAILABLE"
    );
    return {
      tentativeInterpretation: "DISCREPANCY_GROUP_IV_HOLD",
      concordant: false,
      mixedFieldDetected,
      subgroupFlag,
      discrepancyGroup: "GROUP_IV_MISCELLANEOUS",
      holdReasons,
      requiredWorkup,
      requiresHumanReview: true,
      notClinicalDiagnosis: true,
    };
  }

  const fwdA = isPositiveReaction(input.antiA);
  const fwdB = isPositiveReaction(input.antiB);
  const revA = isPositiveReaction(input.a1Cells);
  const revB = isPositiveReaction(input.bCells);

  // Expected ABO patterns:
  // O: fwd(0,0), rev(+,+)
  // A: fwd(+,0), rev(0,+)
  // B: fwd(0,+), rev(+,0)
  // AB: fwd(+,+), rev(0,0)
  let expectedRevA = !fwdA;
  let expectedRevB = !fwdB;
  let inferredType = "INDETERMINATE";
  if (!fwdA && !fwdB) inferredType = "GROUP_O_PATTERN";
  else if (fwdA && !fwdB) inferredType = "GROUP_A_PATTERN";
  else if (!fwdA && fwdB) inferredType = "GROUP_B_PATTERN";
  else if (fwdA && fwdB) inferredType = "GROUP_AB_PATTERN";

  const concordant =
    revA === expectedRevA &&
    revB === expectedRevB &&
    !mixedFieldDetected &&
    subgroupFlag === "NONE";

  let discrepancyGroup: AboDiscrepancyGroup = "NONE";
  if (!concordant) {
    if (subgroupFlag !== "NONE" || mixedFieldDetected) {
      discrepancyGroup = "GROUP_II_WEAK_OR_MISSING_ANTIGENS";
    } else if ((expectedRevA && !revA) || (expectedRevB && !revB)) {
      discrepancyGroup = "GROUP_I_WEAK_OR_MISSING_ANTIBODIES";
    } else if ((!expectedRevA && revA) || (!expectedRevB && revB)) {
      discrepancyGroup = "GROUP_III_PROTEIN_OR_ROULEAUX";
    } else {
      discrepancyGroup = "GROUP_IV_MISCELLANEOUS";
    }
    holdReasons.push(
      `ABO_DISCREPANCY_DETECTION: Forward/Reverse pattern requires resolution under ${discrepancyGroup}.`
    );
    requiredWorkup.push(
      "TECHNICAL_ERROR_CHECK=REQUIRED",
      "PATIENT_HISTORY=REQUIRED",
      "DAT_WHEN_INDICATED=REQUIRED",
      "REFERENCE_LAB_ESCALATION=AVAILABLE"
    );
  }

  if (input.technicalErrorChecked === false) {
    holdReasons.push("TECHNICAL_ERROR_CHECK=REQUIRED before discrepancy sign-off.");
  }
  if (input.patientHistoryReviewed === false) {
    holdReasons.push("PATIENT_HISTORY=REQUIRED before discrepancy sign-off.");
  }
  if (input.datStatus === "UNKNOWN") {
    holdReasons.push("DAT_WHEN_INDICATED=REQUIRED: DAT cannot remain UNKNOWN when indicated.");
  }

  return {
    tentativeInterpretation:
      holdReasons.length > 0 ? `${inferredType}_HOLD_REVIEW` : `${inferredType}_CONCORDANT_REFERENCE`,
    concordant: holdReasons.length === 0 && concordant,
    mixedFieldDetected,
    subgroupFlag,
    discrepancyGroup,
    holdReasons,
    requiredWorkup,
    requiresHumanReview: true,
    notClinicalDiagnosis: true,
  };
}

// ---------- [35_ANTIBODY_SCREEN_AND_IDENTIFICATION] ----------
export interface AntibodyHistoryEntry {
  recordId: string;
  specificity: string;
  isbtSystem: ImmunohematologyDomain;
  screeningState: "POSITIVE" | "NEGATIVE" | "UNKNOWN";
  identificationBasis: string;
  clinicalSignificanceStatus: "HUMAN_REVIEW_REQUIRED";
  recordedAtIso: string;
  supersededNote?: string;
}

// ---------- [36_PRETRANSFUSION_COMPATIBILITY] ----------
export interface PretransfusionCheckInput {
  patientIdentityVerified: boolean | "UNKNOWN";
  unitIdentityVerified: boolean | "UNKNOWN";
  aboRhdValidated: boolean | "UNKNOWN";
  antibodyHistoryChecked: boolean | "UNKNOWN";
  crossmatchControlled: "COMPATIBLE_LAB_CONTROLLED" | "INCOMPATIBLE" | "PENDING" | "UNKNOWN";
  clinicalReleaseReviewer: string;
}

export interface PretransfusionCheckOutput {
  readyForHumanReleaseReview: boolean;
  status: "HOLD_FOR_HUMAN_LABORATORY_REVIEW" | "BLOCKED_MISSING_PREREQUISITES";
  autoTransfusionDecisionBlocked: true;
  blockingReasons: string[];
}

export function evaluatePretransfusionCompatibility(
  input: PretransfusionCheckInput
): PretransfusionCheckOutput {
  const blockingReasons: string[] = [];

  if (input.patientIdentityVerified !== true) {
    blockingReasons.push("PATIENT_IDENTITY=REQUIRED (cannot be false or UNKNOWN).");
  }
  if (input.unitIdentityVerified !== true) {
    blockingReasons.push("UNIT_IDENTITY=REQUIRED (cannot be false or UNKNOWN).");
  }
  if (input.aboRhdValidated !== true) {
    blockingReasons.push("ABO_RHD_VALIDATION=REQUIRED.");
  }
  if (input.antibodyHistoryChecked !== true) {
    blockingReasons.push("ANTIBODY_HISTORY_CHECK=REQUIRED (must inspect historical records).");
  }
  if (input.crossmatchControlled !== "COMPATIBLE_LAB_CONTROLLED") {
    blockingReasons.push(
      `CROSSMATCH=LABORATORY_CONTROLLED (current=${input.crossmatchControlled} blocks release review).`
    );
  }
  if (!input.clinicalReleaseReviewer.trim()) {
    blockingReasons.push(
      "CLINICAL_SIGNIFICANCE=HUMAN_REVIEW & NO_AUTO_TRANSFUSION_DECISION=TRUE: Human reviewer identity is mandatory."
    );
  }

  return {
    readyForHumanReleaseReview: blockingReasons.length === 0,
    status:
      blockingReasons.length === 0
        ? "HOLD_FOR_HUMAN_LABORATORY_REVIEW"
        : "BLOCKED_MISSING_PREREQUISITES",
    autoTransfusionDecisionBlocked: true,
    blockingReasons,
  };
}

// ---------- [37_LABORATORY_QUALITY_ENGINE] ----------
export interface LaboratoryQcInput {
  internalQcPassed: boolean | "UNKNOWN";
  reagentLotNumber: string;
  methodValidated: boolean | "UNKNOWN";
  equipmentValidated: boolean | "UNKNOWN";
  eqaIqaStatus: "SATISFACTORY" | "PENDING" | "FAILED" | "UNKNOWN";
  operatorId: string;
  auditTrailEnabled: boolean;
}

export function validateLaboratoryQc(input: LaboratoryQcInput): {
  compliant: boolean;
  failures: string[];
} {
  const failures: string[] = [];
  if (input.internalQcPassed !== true) failures.push("INTERNAL_QC=REQUIRED");
  if (!input.reagentLotNumber.trim() || input.reagentLotNumber.trim().toUpperCase() === "UNKNOWN") {
    failures.push("REAGENT_LOT_TRACEABILITY=REQUIRED");
  }
  if (input.methodValidated !== true) failures.push("METHOD_VALIDATION=REQUIRED");
  if (input.equipmentValidated !== true) failures.push("EQUIPMENT_VALIDATION=REQUIRED");
  if (input.eqaIqaStatus !== "SATISFACTORY") failures.push("EQA_IQA=REQUIRED");
  if (!input.operatorId.trim() || input.operatorId.trim().toUpperCase() === "UNKNOWN") {
    failures.push("OPERATOR_TRACEABILITY=REQUIRED");
  }
  if (!input.auditTrailEnabled) failures.push("AUDIT_TRAIL=REQUIRED");
  return { compliant: failures.length === 0, failures };
}

// ---------- [38_GOVERNANCE] Append-Only SHA-256 Chain ----------
export interface ImmunohematologyLedgerRecord {
  recordId: string;
  cellId: "NS-TC-000001";
  domain: ImmunohematologyDomain;
  title: string;
  evidenceSummary: string;
  reagentLot: string;
  operatorId: string;
  dataStatus: "REFERENCE_ONLY" | "SIMULATION_ONLY" | "UNKNOWN_NOT_NORMAL" | "HUMAN_REVIEW_REQUIRED";
  sourceTimestamp: string;
  recordedTimestamp: string;
  coercedUnknownToZero?: boolean;
  autoTransfusionAttempt?: boolean;
}

export interface ImmunohematologyLedgerEntry {
  seq: number;
  record: ImmunohematologyLedgerRecord;
  previousHash: string;
  entryHash: string;
}

export interface ImmunohematologyExportSummary {
  module: string;
  masterBoard: string;
  parent: string;
  moduleStatus: string;
  domainsCount: number;
  isbtSystemsCount: number;
  totalEntries: number;
  latestRecordId: string;
  clinicalValidation: string;
  productionDeployment: string;
  noAutoTransfusionDecision: boolean;
  headHash: string;
  valid: boolean;
}

function hasIsoOffset(ts: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(ts.trim()) &&
    Number.isFinite(Date.parse(ts))
  );
}

export function validateImmunoRecord(
  rec: ImmunohematologyLedgerRecord,
  existing: ImmunohematologyLedgerEntry[]
): { valid: boolean; holdReasons: string[] } {
  const holdReasons: string[] = [];

  if (rec.cellId !== "NS-TC-000001") {
    holdReasons.push("CELL_COUNT=1: cellId must remain NS-TC-000001.");
  }
  if (!rec.recordId.trim()) {
    holdReasons.push("RECORD_ID is required.");
  } else if (existing.some((e) => e.record.recordId === rec.recordId.trim())) {
    holdReasons.push(`ADD_WITHOUT_ERASE: recordId "${rec.recordId}" already exists.`);
  }
  if (!rec.title.trim() || !rec.evidenceSummary.trim()) {
    holdReasons.push("Title and evidenceSummary are required (NO_FABRICATED_DATA=TRUE).");
  }
  if (!rec.reagentLot.trim() || !rec.operatorId.trim()) {
    holdReasons.push("REAGENT_LOT_TRACEABILITY=REQUIRED and OPERATOR_TRACEABILITY=REQUIRED.");
  }
  if (!hasIsoOffset(rec.sourceTimestamp) || !hasIsoOffset(rec.recordedTimestamp)) {
    holdReasons.push("ISO-8601 timestamp with explicit Z or ±HH:MM offset required.");
  }
  if (rec.coercedUnknownToZero) {
    holdReasons.push("UNKNOWN_DATA=UNKNOWN_NOT_NORMAL: Cannot coerce UNKNOWN to normal/zero.");
  }
  if (rec.autoTransfusionAttempt) {
    holdReasons.push("NO_AUTO_TRANSFUSION_DECISION=TRUE: Automated transfusion decision prohibited.");
  }

  const text = `${rec.title} ${rec.evidenceSummary} ${rec.reagentLot} ${rec.operatorId}`;
  holdReasons.push(...scanForSecretDisclosure(text));

  return { valid: holdReasons.length === 0, holdReasons };
}

function computeImmunoHash(
  seq: number,
  record: ImmunohematologyLedgerRecord,
  previousHash: string
): string {
  return sha256Hex(JSON.stringify({ seq, record, previousHash }));
}

export function createInitialImmunohematologyLedger(): ImmunohematologyLedgerEntry[] {
  const seeds: ImmunohematologyLedgerRecord[] = [
    {
      recordId: "IHE-0001",
      cellId: "NS-TC-000001",
      domain: "ABO_SYSTEM",
      title: "ABO Grouping & B3/AB3 Subgroup Boundary Anchor",
      evidenceSummary:
        "FORWARD_GROUPING=REQUIRED + REVERSE_GROUPING=REQUIRED (A,B,O cells); B3_CONFIRMATION=LAB_EVIDENCE_REQUIRED; MIXED_FIELD_ALONE=NOT_DIAGNOSTIC.",
      reagentLot: "REF-LOT-NONE (ARCH_SPEC)",
      operatorId: "NS-TC-REFERENCE",
      dataStatus: "REFERENCE_ONLY",
      sourceTimestamp: "2026-12-11T04:25:01-08:00",
      recordedTimestamp: "2026-12-11T12:25:01Z",
    },
    {
      recordId: "IHE-0002",
      cellId: "NS-TC-000001",
      domain: "MNS_SYSTEM",
      title: "Thai Population & Mia (GP.Mur) Reference Boundary",
      evidenceSummary:
        "THAI_POPULATION_DATA=RESEARCH_REFERENCE; MIA=CLINICALLY_RELEVANT_REFERENCE; ANTIBODY_HISTORY=KEEP_ORIGINAL; CLINICAL_SIGNIFICANCE=HUMAN_REVIEW.",
      reagentLot: "REF-LOT-NONE (ARCH_SPEC)",
      operatorId: "NS-TC-REFERENCE",
      dataStatus: "HUMAN_REVIEW_REQUIRED",
      sourceTimestamp: "2026-12-11T04:25:01-08:00",
      recordedTimestamp: "2026-12-11T12:25:01Z",
    },
  ];

  const entries: ImmunohematologyLedgerEntry[] = [];
  let prev = "GENESIS";
  seeds.forEach((rec, i) => {
    const seq = i + 1;
    const entryHash = computeImmunoHash(seq, rec, prev);
    entries.push({ seq, record: rec, previousHash: prev, entryHash });
    prev = entryHash;
  });
  return entries;
}

export const INITIAL_ANTIBODY_HISTORY: readonly AntibodyHistoryEntry[] = [
  {
    recordId: "ABH-0001",
    specificity: "Anti-Mia (Reference Entry Template)",
    isbtSystem: "MNS_SYSTEM",
    screeningState: "UNKNOWN",
    identificationBasis: "EVIDENCE_BASED template; MIA=CLINICALLY_RELEVANT_REFERENCE (NO_FABRICATED_DATA=TRUE)",
    clinicalSignificanceStatus: "HUMAN_REVIEW_REQUIRED",
    recordedAtIso: "2026-12-11T12:25:01Z",
  },
] as const;

export function appendImmunoRecord(
  ledger: ImmunohematologyLedgerEntry[],
  record: ImmunohematologyLedgerRecord
): { ok: boolean; holdReasons: string[]; nextLedger: ImmunohematologyLedgerEntry[] } {
  const check = validateImmunoRecord(record, ledger);
  if (!check.valid) {
    return { ok: false, holdReasons: check.holdReasons, nextLedger: ledger };
  }
  const head = ledger[ledger.length - 1];
  const seq = (head?.seq ?? 0) + 1;
  const previousHash = head?.entryHash ?? "GENESIS";
  const entryHash = computeImmunoHash(seq, record, previousHash);
  return {
    ok: true,
    holdReasons: [],
    nextLedger: [...ledger, { seq, record, previousHash, entryHash }],
  };
}

export function verifyImmunoLedger(ledger: ImmunohematologyLedgerEntry[]): {
  valid: boolean;
  failedSeq: number | null;
} {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, failedSeq: 0 };
  }
  let expectedPrev = "GENESIS";
  for (let i = 0; i < ledger.length; i++) {
    const entry = ledger[i];
    if (entry.seq !== i + 1 || entry.previousHash !== expectedPrev) {
      return { valid: false, failedSeq: entry.seq };
    }
    const recomputed = computeImmunoHash(entry.seq, entry.record, entry.previousHash);
    if (recomputed !== entry.entryHash) {
      return { valid: false, failedSeq: entry.seq };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, failedSeq: null };
}

export function loadImmunoLedger(): ImmunohematologyLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialImmunohematologyLedger();
    const raw = localStorage.getItem(IMMUNOHEMATOLOGY_STORAGE_KEY);
    if (!raw) return createInitialImmunohematologyLedger();
    const parsed = JSON.parse(raw) as ImmunohematologyLedgerEntry[];
    return verifyImmunoLedger(parsed).valid
      ? parsed
      : createInitialImmunohematologyLedger();
  } catch {
    return createInitialImmunohematologyLedger();
  }
}

export function saveImmunoLedger(ledger: ImmunohematologyLedgerEntry[]): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyImmunoLedger(ledger).valid) return false;
    localStorage.setItem(IMMUNOHEMATOLOGY_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildImmunohematologySe33Frame(
  ledger: ImmunohematologyLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const payloadObj = {
    module: IMMUNOHEMATOLOGY_SPEC.module,
    masterBoard: IMMUNOHEMATOLOGY_SPEC.masterBoard,
    parent: IMMUNOHEMATOLOGY_SPEC.parent,
    domainsCount: IMMUNOHEMATOLOGY_DOMAINS.length,
    totalEntries: ledger.length,
    latestRecordId: head?.record.recordId ?? "NONE",
    noAutoTransfusionDecision: true,
    clinicalValidation: IMMUNOHEMATOLOGY_SPEC.clinicalValidation,
    headHashPrefix: head?.entryHash.slice(0, 16) ?? "GENESIS",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "NS_TC_IMMUNOHEMATOLOGY");
}

export function readPersistedImmunoExportSummary(): ImmunohematologyExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(IMMUNOHEMATOLOGY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImmunohematologyLedgerEntry[];
    if (!verifyImmunoLedger(parsed).valid) return null;
    const head = parsed[parsed.length - 1];
    return {
      module: IMMUNOHEMATOLOGY_SPEC.module,
      masterBoard: IMMUNOHEMATOLOGY_SPEC.masterBoard,
      parent: IMMUNOHEMATOLOGY_SPEC.parent,
      moduleStatus: IMMUNOHEMATOLOGY_SPEC.moduleStatus,
      domainsCount: IMMUNOHEMATOLOGY_DOMAINS.length,
      isbtSystemsCount: ISBT_SYSTEM_REFERENCES.length,
      totalEntries: parsed.length,
      latestRecordId: head.record.recordId,
      clinicalValidation: IMMUNOHEMATOLOGY_SPEC.clinicalValidation,
      productionDeployment: IMMUNOHEMATOLOGY_SPEC.productionDeployment,
      noAutoTransfusionDecision: true,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

export const IMMUNO_PLATFORM_MENTIONS = [
  {
    mention: "@Gmail",
    status: "OAUTH_CLIENT_READY" as const,
    note: "Configured via Google Workspace OAuth (gmail.readonly) in Module 27; zero patient PHI transmitted.",
  },
  {
    mention: "@GitHub Actions Pin Check",
    status: "LOCAL_VERIFIER_READY" as const,
    note: "Client-side 40-hex SHA workflow pinning auditor available in Module 27.",
  },
  {
    mention: "@GitHub / @Data / @Product Design / @Shop Umbrella cord / @Mobile App Builder / @Canva / @Google Calendar / @Outlook Email",
    status: "PROVIDER_CONNECTION_NOT_VERIFIED" as const,
    note: "External domain integration tags tracked as non-active reference bindings (NO_FABRICATED_DATA=TRUE).",
  },
] as const;

export function runAllImmunohematologySelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  const l0 = createInitialImmunohematologyLedger();
  checks.push({
    id: 1,
    name: "Genesis SHA-256 Chain & Exact 9 ISBT Domains Under 24_INTEGRATED_BIOLOGICAL_REFERENCE_PLANE",
    status:
      verifyImmunoLedger(l0).valid &&
      IMMUNOHEMATOLOGY_DOMAINS.length === 9 &&
      IMMUNOHEMATOLOGY_SPEC.parent === "24_INTEGRATED_BIOLOGICAL_REFERENCE_PLANE"
        ? "PASS"
        : "FAIL",
    detail: `domains=${IMMUNOHEMATOLOGY_DOMAINS.length}, entries=${l0.length}`,
  });

  const concordantA = evaluateAboGrouping({
    antiA: "4+",
    antiB: "0",
    a1Cells: "0",
    bCells: "4+",
    oCells: "0",
    technicalErrorChecked: true,
    patientHistoryReviewed: true,
    datStatus: "NOT_INDICATED",
  });
  checks.push({
    id: 2,
    name: "ABO Forward+Reverse Concordance Reference (Group A with O-Cells=0)",
    status: concordantA.concordant && concordantA.discrepancyGroup === "NONE" ? "PASS" : "FAIL",
    detail: concordantA.tentativeInterpretation,
  });

  const b3WithoutLab = evaluateAboGrouping({
    antiA: "0",
    antiB: "mf",
    a1Cells: "4+",
    bCells: "0",
    oCells: "0",
    labEvidenceConfirmed: false,
  });
  checks.push({
    id: 3,
    name: "B3 Mixed-Field Guard (MIXED_FIELD_ALONE=NOT_DIAGNOSTIC & B3_CONFIRMATION=LAB_EVIDENCE_REQUIRED)",
    status:
      !b3WithoutLab.concordant &&
      b3WithoutLab.mixedFieldDetected &&
      b3WithoutLab.subgroupFlag === "SUSPECT_B3_SUBGROUP" &&
      b3WithoutLab.discrepancyGroup === "GROUP_II_WEAK_OR_MISSING_ANTIGENS"
        ? "PASS"
        : "FAIL",
    detail: `${b3WithoutLab.subgroupFlag} / ${b3WithoutLab.discrepancyGroup}`,
  });

  const unknownReagent = evaluateAboGrouping({
    antiA: "4+",
    antiB: "0",
    a1Cells: "0",
    bCells: "4+",
    oCells: "UNKNOWN",
  });
  checks.push({
    id: 4,
    name: "UNKNOWN_DATA=UNKNOWN_NOT_NORMAL Holds Missing Reagent O Cells",
    status:
      !unknownReagent.concordant &&
      unknownReagent.discrepancyGroup === "UNKNOWN_REQUIRES_HOLD"
        ? "PASS"
        : "FAIL",
    detail: unknownReagent.tentativeInterpretation,
  });

  const pretx = evaluatePretransfusionCompatibility({
    patientIdentityVerified: true,
    unitIdentityVerified: true,
    aboRhdValidated: true,
    antibodyHistoryChecked: true,
    crossmatchControlled: "COMPATIBLE_LAB_CONTROLLED",
    clinicalReleaseReviewer: "MT-HUMAN-01",
  });
  checks.push({
    id: 5,
    name: "Pretransfusion Compatibility Enforces NO_AUTO_TRANSFUSION_DECISION=TRUE",
    status:
      pretx.autoTransfusionDecisionBlocked &&
      pretx.readyForHumanReleaseReview &&
      pretx.status === "HOLD_FOR_HUMAN_LABORATORY_REVIEW"
        ? "PASS"
        : "FAIL",
    detail: pretx.status,
  });

  const qcFail = validateLaboratoryQc({
    internalQcPassed: true,
    reagentLotNumber: "UNKNOWN",
    methodValidated: true,
    equipmentValidated: true,
    eqaIqaStatus: "SATISFACTORY",
    operatorId: "OP-01",
    auditTrailEnabled: true,
  });
  checks.push({
    id: 6,
    name: "Laboratory QC Engine Blocks UNKNOWN Reagent Lot",
    status: !qcFail.compliant && qcFail.failures.includes("REAGENT_LOT_TRACEABILITY=REQUIRED") ? "PASS" : "FAIL",
    detail: qcFail.failures.join(", "),
  });

  const badAppend = appendImmunoRecord(l0, {
    ...l0[0].record,
    recordId: "IHE-BAD-AUTO",
    autoTransfusionAttempt: true,
  });
  checks.push({
    id: 7,
    name: "Append-Only Guard Blocks Auto-Transfusion Decision & Coercion",
    status: !badAppend.ok ? "PASS" : "FAIL",
    detail: badAppend.holdReasons[0] ?? "blocked",
  });

  const frame = buildImmunohematologySe33Frame(l0, 99961n);
  checks.push({
    id: 8,
    name: "S.E.33 Telemetry Frame Generation for Immunohematology Reference Engine",
    status: frame.isValid && frame.header.magic === 0x33 ? "PASS" : "FAIL",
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
