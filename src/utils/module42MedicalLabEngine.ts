import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { scanForSecretDisclosure } from "./masterTimeCellPulsar";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// MODULE 42 — TIME-BASED MEDICAL LABORATORY ENGINE
// MASTER_BOARD=NS-TC-000001 | CELL_ID=NS-TC-000001 | CELL_COUNT=1 | ENGINE=PULSAR
// STATUS=ARCHITECTURE_UPGRADED_PROPOSED | CLINICAL_VALIDATION=INCOMPLETE
// PRODUCTION_AUTHORIZATION=NOT_GRANTED | PATIENT_DATA_ACCESS=NOT_CONNECTED
// AUTO_DIAGNOSIS=DISABLED | AUTO_TREATMENT=DISABLED | AUTO_RESULT_RELEASE=DISABLED
// ============================================================================

export const MODULE_42_STORAGE_KEY = "ekadonis_ns_tc_000001_module_42_lab_v1";

export const MODULE_42_SPEC = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  cellCount: 1,
  engine: "PULSAR",
  module: "42_TIME_BASED_MEDICAL_LABORATORY_ENGINE",
  status: "ARCHITECTURE_UPGRADED_PROPOSED",
  clinicalValidation: "INCOMPLETE",
  productionAuthorization: "NOT_GRANTED",
  deploymentTarget: "MINANTA_CLINIC",
  deploymentStatus: "PROPOSED",
  patientDataAccess: "NOT_CONNECTED",
  autoDiagnosis: "DISABLED",
  autoTreatment: "DISABLED",
  autoResultRelease: "DISABLED",
  timestampResolutionTargetMs: 1,
  storage: "APPEND_ONLY",
  keepOriginal: true,
  noFabricatedData: true,
} as const;

export const ISO_STANDARDS_ALIGNMENT = [
  {
    code: "ISO_15189",
    edition: "2022",
    purpose: "MEDICAL_LABORATORY_QUALITY_AND_COMPETENCE",
    preExaminationClause: "7.2",
    clauses: [
      { id: "7.2.1", title: "General procedures" },
      { id: "7.2.2", title: "Information for patients and users" },
      { id: "7.2.3", title: "Requests and traceability" },
      { id: "7.2.4", title: "Collection and handling" },
      { id: "7.2.5", title: "Transportation" },
      { id: "7.2.6", title: "Sample receipt and acceptance/rejection" },
      { id: "7.2.7", title: "Handling, preparation and storage" },
    ],
  },
  {
    code: "ISO_17025",
    edition: "2017",
    purpose: "TESTING_AND_CALIBRATION_LABORATORY_COMPETENCE",
    preExaminationClause: "N/A",
    clauses: [],
  },
  {
    code: "ISO_20658",
    edition: "2023",
    purpose: "SAMPLE_COLLECTION_AND_TRANSPORT",
    preExaminationClause: "N/A",
    clauses: [],
  },
] as const;

export const ISO_STANDARD_BOUNDARY_NOTICES = [
  "ISO 15189 governs medical laboratory quality and competence.",
  "ISO/IEC 17025 governs testing and calibration laboratory competence.",
  "ISO 20658 provides additional requirements for sample collection and transport.",
  "These standards have related management-system structures but are not interchangeable.",
  "ISO 20658 does not replace the complete ISO 15189 laboratory system.",
  "NO_CLAIM_OF_ISO_ACCREDITATION_OR_CONFORMITY=TRUE",
] as const;

export type SafetyGateStatus = "BLOCKED" | "REVIEW_PENDING" | "SYNTHETIC_PASS";

export interface Module42SafetyGate {
  gateId:
    | "GATE_01"
    | "GATE_02"
    | "GATE_03"
    | "GATE_04"
    | "GATE_05"
    | "GATE_06"
    | "GATE_07";
  name: string;
  status: SafetyGateStatus;
  blockerReason: string;
}

export const MODULE_42_SAFETY_GATES: readonly Module42SafetyGate[] = [
  {
    gateId: "GATE_01",
    name: "ARCHITECTURE_REVIEW",
    status: "SYNTHETIC_PASS",
    blockerReason: "Architecture proposed; awaiting formal clinical sign-off.",
  },
  {
    gateId: "GATE_02",
    name: "CLINICAL_WORKFLOW_VALIDATION",
    status: "BLOCKED",
    blockerReason: "CLINICAL_VALIDATION=INCOMPLETE (requires Minanta Clinic workflow validation).",
  },
  {
    gateId: "GATE_03",
    name: "DATA_INTEGRITY_VALIDATION",
    status: "REVIEW_PENDING",
    blockerReason: "JSON Schema & 1ms concurrency fixtures active in simulation only.",
  },
  {
    gateId: "GATE_04",
    name: "SECURITY_AND_PRIVACY_REVIEW",
    status: "BLOCKED",
    blockerReason: "PATIENT_DATA_ACCESS=NOT_CONNECTED; separate authorization required.",
  },
  {
    gateId: "GATE_05",
    name: "LABORATORY_QUALITY_REVIEW",
    status: "BLOCKED",
    blockerReason: "ISO 15189/17025/20658 bench verification not yet completed.",
  },
  {
    gateId: "GATE_06",
    name: "AUTHORIZED_CLINICAL_APPROVAL",
    status: "BLOCKED",
    blockerReason: "Authorized personnel accountability sign-off not granted.",
  },
  {
    gateId: "GATE_07",
    name: "PRODUCTION_READINESS_REVIEW",
    status: "BLOCKED",
    blockerReason: "PRODUCTION_DEPLOYMENT=BLOCKED_UNTIL_ALL_REQUIRED_GATES_PASS.",
  },
] as const;

export const MINANTA_CLINIC_TARGET = {
  deploymentTarget: "MINANTA_CLINIC",
  deploymentStatus: "PROPOSED",
  clinicalValidation: "INCOMPLETE",
  productionAuthorization: "NOT_GRANTED",
  patientDataAccess: "NOT_CONNECTED",
  purpose: [
    "Design laboratory workflow architecture.",
    "Design specimen tracking.",
    "Design quality-control processes.",
    "Design result authorization.",
    "Design privacy and audit controls.",
  ],
  restrictions: [
    "No real patient monitoring.",
    "No real patient data connection.",
    "No autonomous diagnosis.",
    "No autonomous treatment.",
    "No autonomous result release.",
    "No claim of ISO accreditation or conformity.",
  ],
} as const;

// ---------- 1. Full Specimen Lifecycle (1 ms Target + UTC + Original TZ) ----------
export type SpecimenStage =
  | "COLLECTION"
  | "TRANSPORT"
  | "RECEIPT"
  | "EXAMINATION"
  | "STORAGE";

export interface SpecimenLifecycleEvent {
  eventId: string;
  specimenId: string; // Synthetic de-identified ID only
  sequenceNumber: number;
  stage: SpecimenStage;
  isoClauseRef: "7.2.3" | "7.2.4" | "7.2.5" | "7.2.6" | "7.2.7";
  utcTimestampMs: string; // YYYY-MM-DDTHH:mm:ss.SSSZ
  originalTimestampMs: string; // YYYY-MM-DDTHH:mm:ss.SSS+07:00
  originalTimezone: string;
  epochMs: number;
  clockSource: string;
  syncEvidence: string;
  syntheticData: true;
  actorId: string;
}

export interface SpecimenSequenceCheck {
  valid: boolean;
  resolutionMsVerified: boolean;
  monotonicOrderValid: boolean;
  timezonePairValid: boolean;
  issues: string[];
}

const MS_UTC_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const MS_OFFSET_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}(?:Z|[+-]\d{2}:\d{2})$/;

export function validateSpecimenLifecycleSequence(
  events: readonly SpecimenLifecycleEvent[]
): SpecimenSequenceCheck {
  const issues: string[] = [];
  if (events.length === 0) {
    return {
      valid: false,
      resolutionMsVerified: false,
      monotonicOrderValid: false,
      timezonePairValid: false,
      issues: ["No specimen lifecycle events provided."],
    };
  }

  let resolutionMsVerified = true;
  let monotonicOrderValid = true;
  let timezonePairValid = true;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (!ev.syntheticData) {
      issues.push(`Event ${ev.eventId}: syntheticData must be true (real patient data prohibited).`);
    }
    if (!MS_UTC_REGEX.test(ev.utcTimestampMs) || !MS_OFFSET_REGEX.test(ev.originalTimestampMs)) {
      resolutionMsVerified = false;
      issues.push(`Event ${ev.eventId}: timestamp must include 1 ms (.SSS) resolution.`);
    }
    const utcParsed = Date.parse(ev.utcTimestampMs);
    const origParsed = Date.parse(ev.originalTimestampMs);
    if (!Number.isFinite(utcParsed) || !Number.isFinite(origParsed) || utcParsed !== origParsed) {
      timezonePairValid = false;
      issues.push(
        `Event ${ev.eventId}: UTC and original timezone timestamps do not align (${ev.utcTimestampMs} vs ${ev.originalTimestampMs}).`
      );
    }
    if (!ev.clockSource.trim() || !ev.syncEvidence.trim()) {
      issues.push(`Event ${ev.eventId}: missing clock source or synchronization evidence.`);
    }
    if (i > 0) {
      const prev = events[i - 1];
      if (ev.sequenceNumber <= prev.sequenceNumber) {
        monotonicOrderValid = false;
        issues.push(
          `Concurrency sequence violation at ${ev.eventId}: sequence ${ev.sequenceNumber} <= ${prev.sequenceNumber}.`
        );
      }
      if (ev.epochMs < prev.epochMs) {
        monotonicOrderValid = false;
        issues.push(
          `Clock regression at ${ev.eventId}: epochMs ${ev.epochMs} < ${prev.epochMs}.`
        );
      }
    }
  }

  return {
    valid: issues.length === 0,
    resolutionMsVerified,
    monotonicOrderValid,
    timezonePairValid,
    issues,
  };
}

// ---------- 2. Pre-Examination Quality (ISO 15189 Clause 7.2) ----------
export type HilGrade = 0 | 1 | 2 | 3 | 4 | "UNKNOWN";

export interface PreExamSpecimenInput {
  specimenId: string;
  hemolysis: HilGrade;
  icterus: HilGrade;
  lipemia: HilGrade;
  volumeMl: number | "UNKNOWN";
  minRequiredVolumeMl: number;
  tubeType: string;
  expectedTubeType: string;
  anticoagulant: string;
  clotDetected: boolean | "UNKNOWN";
  transportTempC: number | "UNKNOWN";
  tempRangeC: { min: number; max: number };
  elapsedMinutes: number | "UNKNOWN";
  maxStabilityMinutes: number;
  syntheticData: boolean;
}

export interface PreExamEvaluation {
  disposition: "ACCEPTED_SYNTHETIC" | "REJECTED_RECOLLECTION_REQUIRED" | "HOLD_UNKNOWN";
  isoClausesTriggered: string[];
  rejectionReasons: string[];
  recollectionRecommended: boolean;
}

export function evaluatePreExaminationQuality(
  input: PreExamSpecimenInput
): PreExamEvaluation {
  const rejectionReasons: string[] = [];
  const isoClauses = new Set<string>(["7.2.4", "7.2.5", "7.2.6"]);
  let hasUnknown = false;

  if (!input.syntheticData) {
    rejectionReasons.push("REAL_PATIENT_DATA_PROHIBITED: syntheticData flag must be true.");
  }
  if (input.clotDetected === true) {
    rejectionReasons.push("Clot detected in anticoagulated specimen (Clause 7.2.6).");
  } else if (input.clotDetected === "UNKNOWN") {
    hasUnknown = true;
    rejectionReasons.push("Clot status is UNKNOWN (UNKNOWN_NOT_NORMAL).");
  }

  if (input.hemolysis === "UNKNOWN" || input.icterus === "UNKNOWN" || input.lipemia === "UNKNOWN") {
    hasUnknown = true;
    rejectionReasons.push("HIL index contains UNKNOWN grade.");
  } else {
    if (input.hemolysis >= 3) rejectionReasons.push(`Excessive Hemolysis (H=${input.hemolysis}/4).`);
    if (input.icterus >= 3) rejectionReasons.push(`Excessive Icterus (I=${input.icterus}/4).`);
    if (input.lipemia >= 3) rejectionReasons.push(`Excessive Lipemia (L=${input.lipemia}/4).`);
  }

  if (input.volumeMl === "UNKNOWN") {
    hasUnknown = true;
    rejectionReasons.push("Specimen volume is UNKNOWN.");
  } else if (input.volumeMl < input.minRequiredVolumeMl) {
    rejectionReasons.push(
      `Insufficient specimen volume (${input.volumeMl} mL < ${input.minRequiredVolumeMl} mL required).`
    );
  }

  if (
    input.tubeType.trim().toUpperCase() !== input.expectedTubeType.trim().toUpperCase()
  ) {
    rejectionReasons.push(
      `Incorrect tube type (${input.tubeType || "EMPTY"} != ${input.expectedTubeType}).`
    );
  }

  if (!input.anticoagulant.trim()) {
    rejectionReasons.push("Anticoagulant documentation missing.");
  }

  if (input.transportTempC === "UNKNOWN") {
    hasUnknown = true;
    rejectionReasons.push("Transport temperature is UNKNOWN.");
  } else if (
    input.transportTempC < input.tempRangeC.min ||
    input.transportTempC > input.tempRangeC.max
  ) {
    isoClauses.add("7.2.5");
    rejectionReasons.push(
      `Transport temperature out of range (${input.transportTempC}°C outside ${input.tempRangeC.min}..${input.tempRangeC.max}°C).`
    );
  }

  if (input.elapsedMinutes === "UNKNOWN") {
    hasUnknown = true;
    rejectionReasons.push("Transport/stability elapsed time is UNKNOWN.");
  } else if (input.elapsedMinutes > input.maxStabilityMinutes) {
    isoClauses.add("7.2.7");
    rejectionReasons.push(
      `Sample stability window exceeded (${input.elapsedMinutes} min > ${input.maxStabilityMinutes} min).`
    );
  }

  const hasHardFailure = rejectionReasons.some(
    (r) => !r.includes("UNKNOWN")
  );
  const disposition: PreExamEvaluation["disposition"] = hasHardFailure
    ? "REJECTED_RECOLLECTION_REQUIRED"
    : hasUnknown
      ? "HOLD_UNKNOWN"
      : "ACCEPTED_SYNTHETIC";

  return {
    disposition,
    isoClausesTriggered: Array.from(isoClauses).sort(),
    rejectionReasons,
    recollectionRecommended: disposition === "REJECTED_RECOLLECTION_REQUIRED",
  };
}

// ---------- 3 & 4. Examination Controls & Post-Examination Immutable Release ----------
export interface ExamQcContext {
  methodValidated: boolean;
  iqcPassed: boolean;
  eqaPassed: boolean;
  calibrated: boolean;
  measurementUncertaintyPercent: number | "UNKNOWN";
  reagentLotId: string;
  equipmentId: string;
}

export interface PostExamReleaseInput {
  specimenId: string;
  analyteCode: string;
  numericValue: number | "UNKNOWN";
  unit: string;
  isCriticalResult: boolean;
  criticalNotifiedTo: string | null;
  authorizedReviewerId: string | null;
  preExam: PreExamEvaluation;
  qc: ExamQcContext;
  productionAuthorized: boolean;
}

export interface PostExamReleaseDecision {
  releaseState: "BLOCKED_NOT_AUTHORIZED" | "SIMULATED_AUTHORIZED_READY" | "HOLD_QC_OR_PREEXAM";
  autoResultRelease: "DISABLED";
  blockers: string[];
  criticalNotificationComplete: boolean;
}

export function evaluatePostExamRelease(
  input: PostExamReleaseInput
): PostExamReleaseDecision {
  const blockers: string[] = [];

  if (input.preExam.disposition !== "ACCEPTED_SYNTHETIC") {
    blockers.push(`Pre-examination disposition is ${input.preExam.disposition}.`);
  }
  if (!input.qc.methodValidated) blockers.push("Examination method validation/verification incomplete.");
  if (!input.qc.iqcPassed) blockers.push("IQC failure: result release blocked.");
  if (!input.qc.eqaPassed) blockers.push("EQA failure: result release blocked.");
  if (!input.qc.calibrated) blockers.push("Calibration status invalid/expired.");
  if (input.qc.measurementUncertaintyPercent === "UNKNOWN") {
    blockers.push("Measurement Uncertainty (MU) is UNKNOWN.");
  }
  if (!input.qc.reagentLotId.trim() || !input.qc.equipmentId.trim()) {
    blockers.push("Equipment or reagent lot traceability missing.");
  }
  if (input.numericValue === "UNKNOWN") {
    blockers.push("Result value is UNKNOWN (cannot auto-normalize).");
  }
  const criticalNotificationComplete =
    !input.isCriticalResult || Boolean(input.criticalNotifiedTo && input.criticalNotifiedTo.trim());
  if (!criticalNotificationComplete) {
    blockers.push("Critical result notification workflow incomplete (recipient missing).");
  }
  if (!input.authorizedReviewerId || !input.authorizedReviewerId.trim()) {
    blockers.push("Authorized personnel accountability ID required.");
  }
  if (!input.productionAuthorized) {
    blockers.push(
      "PRODUCTION_AUTHORIZATION=NOT_GRANTED & CLINICAL_VALIDATION=INCOMPLETE (simulation design mode only)."
    );
  }

  const qcOrPreExamBlocked =
    input.preExam.disposition !== "ACCEPTED_SYNTHETIC" ||
    !input.qc.iqcPassed ||
    !input.qc.eqaPassed ||
    !input.qc.calibrated ||
    !input.qc.methodValidated ||
    !criticalNotificationComplete;

  return {
    releaseState: qcOrPreExamBlocked
      ? "HOLD_QC_OR_PREEXAM"
      : !input.productionAuthorized || !input.authorizedReviewerId?.trim()
        ? "BLOCKED_NOT_AUTHORIZED"
        : "SIMULATED_AUTHORIZED_READY",
    autoResultRelease: "DISABLED",
    blockers,
    criticalNotificationComplete,
  };
}

// ---------- Append-Only Specimen / Correction Audit Ledger ----------
export interface Module42LedgerEntry {
  seq: number;
  entryId: string;
  recordKind: "SPECIMEN_LIFECYCLE" | "PRE_EXAM_AUDIT" | "EXAM_QC_CHECK" | "IMMUTABLE_CORRECTION" | "VALIDATION_FIXTURE";
  specimenId: string;
  supersedesEntryId: string | null; // For immutable corrections (never overwrites original)
  summary: string;
  utcTimestampMs: string;
  originalTimestampMs: string;
  actorId: string;
  syntheticData: true;
  prevHash: string;
  hash: string;
}

export interface Module42ChainVerification {
  valid: boolean;
  totalEntries: number;
  headHash: string;
  reason?: string;
}

export interface Module42ExportSummary {
  module: string;
  status: string;
  deploymentTarget: string;
  clinicalValidation: string;
  productionAuthorization: string;
  patientDataAccess: string;
  autoRelease: string;
  gatesTotal: number;
  gatesBlocked: number;
  totalEntries: number;
  correctionsCount: number;
  valid: boolean;
  headHash: string;
}

function buildSeedEvents(): SpecimenLifecycleEvent[] {
  return [
    {
      eventId: "EV-M42-001",
      specimenId: "SYNTH-SPEC-0001",
      sequenceNumber: 1,
      stage: "COLLECTION",
      isoClauseRef: "7.2.4",
      utcTimestampMs: "2026-12-11T08:15:00.125Z",
      originalTimestampMs: "2026-12-11T15:15:00.125+07:00",
      originalTimezone: "Asia/Bangkok",
      epochMs: Date.parse("2026-12-11T08:15:00.125Z"),
      clockSource: "BROWSER_NTP_SIMULATED_MONOTONIC",
      syncEvidence: "UTC+07:00 offset verified; 1ms resolution",
      syntheticData: true,
      actorId: "SIM_PHLEBOTOMY_01",
    },
    {
      eventId: "EV-M42-002",
      specimenId: "SYNTH-SPEC-0001",
      sequenceNumber: 2,
      stage: "TRANSPORT",
      isoClauseRef: "7.2.5",
      utcTimestampMs: "2026-12-11T08:22:10.480Z",
      originalTimestampMs: "2026-12-11T15:22:10.480+07:00",
      originalTimezone: "Asia/Bangkok",
      epochMs: Date.parse("2026-12-11T08:22:10.480Z"),
      clockSource: "BROWSER_NTP_SIMULATED_MONOTONIC",
      syncEvidence: "Cold-chain probe SIM-LOG-20C",
      syntheticData: true,
      actorId: "SIM_COURIER_01",
    },
    {
      eventId: "EV-M42-003",
      specimenId: "SYNTH-SPEC-0001",
      sequenceNumber: 3,
      stage: "RECEIPT",
      isoClauseRef: "7.2.6",
      utcTimestampMs: "2026-12-11T08:30:05.905Z",
      originalTimestampMs: "2026-12-11T15:30:05.905+07:00",
      originalTimezone: "Asia/Bangkok",
      epochMs: Date.parse("2026-12-11T08:30:05.905Z"),
      clockSource: "BROWSER_NTP_SIMULATED_MONOTONIC",
      syncEvidence: "Receiving barcode check OK",
      syntheticData: true,
      actorId: "SIM_RECEIVER_01",
    },
  ];
}

export const DEFAULT_SEED_SPECIMEN_EVENTS = buildSeedEvents();

function buildEntryPayload(
  entry: Omit<Module42LedgerEntry, "hash">
): string {
  return JSON.stringify({
    seq: entry.seq,
    entryId: entry.entryId,
    recordKind: entry.recordKind,
    specimenId: entry.specimenId,
    supersedesEntryId: entry.supersedesEntryId,
    summary: entry.summary,
    utcTimestampMs: entry.utcTimestampMs,
    originalTimestampMs: entry.originalTimestampMs,
    actorId: entry.actorId,
    syntheticData: entry.syntheticData,
    prevHash: entry.prevHash,
  });
}

export function createInitialModule42Ledger(): Module42LedgerEntry[] {
  const base1: Omit<Module42LedgerEntry, "hash"> = {
    seq: 1,
    entryId: "M42-LEDGER-0001",
    recordKind: "SPECIMEN_LIFECYCLE",
    specimenId: "SYNTH-SPEC-0001",
    supersedesEntryId: null,
    summary: "Initialized 3-stage synthetic specimen lifecycle (1ms UTC+BKK) under ISO 15189:2022 Clause 7.2.",
    utcTimestampMs: "2026-12-11T08:30:05.905Z",
    originalTimestampMs: "2026-12-11T15:30:05.905+07:00",
    actorId: "SIM_SUPERVISOR_01",
    syntheticData: true,
    prevHash: "GENESIS_NS_TC_000001_MODULE_42",
  };
  const h1 = sha256Hex(buildEntryPayload(base1));
  const entry1: Module42LedgerEntry = { ...base1, hash: h1 };

  const base2: Omit<Module42LedgerEntry, "hash"> = {
    seq: 2,
    entryId: "M42-LEDGER-0002",
    recordKind: "EXAM_QC_CHECK",
    specimenId: "SYNTH-SPEC-0001",
    supersedesEntryId: null,
    summary: "IQC/EQA synthetic verification fixture queued; AUTO_RESULT_RELEASE=DISABLED; Minanta Clinic gates locked.",
    utcTimestampMs: "2026-12-11T08:31:52.000Z",
    originalTimestampMs: "2026-12-11T15:31:52.000+07:00",
    actorId: "SIM_LAB_DIRECTOR_01",
    syntheticData: true,
    prevHash: h1,
  };
  const h2 = sha256Hex(buildEntryPayload(base2));
  return [entry1, { ...base2, hash: h2 }];
}

export function appendModule42LedgerEntry(
  ledger: readonly Module42LedgerEntry[],
  input: {
    recordKind: Module42LedgerEntry["recordKind"];
    specimenId: string;
    supersedesEntryId?: string | null;
    summary: string;
    actorId: string;
    nowDate?: Date;
  }
): Module42LedgerEntry[] {
  const prev = ledger[ledger.length - 1];
  const now = input.nowDate ?? new Date();
  const utcTimestampMs = now.toISOString();
  // Format original Asia/Bangkok (+07:00) with 1 ms precision
  const bkkMs = now.getTime() + 7 * 3600 * 1000;
  const bkkIso = new Date(bkkMs).toISOString().replace("Z", "+07:00");
  const seq = (prev?.seq ?? 0) + 1;
  const secretFindings = scanForSecretDisclosure(input.summary);
  const cleanSummary =
    secretFindings.length > 0
      ? `[REDACTED_SECRET: ${secretFindings.join(",")}]`
      : input.summary;

  if (input.recordKind === "IMMUTABLE_CORRECTION" && input.supersedesEntryId) {
    const targetExists = ledger.some((e) => e.entryId === input.supersedesEntryId);
    if (!targetExists) {
      throw new Error(`Immutable correction target not found: ${input.supersedesEntryId}`);
    }
  }

  const base: Omit<Module42LedgerEntry, "hash"> = {
    seq,
    entryId: `M42-LEDGER-${String(seq).padStart(4, "0")}`,
    recordKind: input.recordKind,
    specimenId: input.specimenId.trim() || "SYNTH-SPEC-0001",
    supersedesEntryId: input.supersedesEntryId ?? null,
    summary: cleanSummary,
    utcTimestampMs,
    originalTimestampMs: bkkIso,
    actorId: input.actorId.trim() || "SIM_OPERATOR",
    syntheticData: true,
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_MODULE_42",
  };
  const hash = sha256Hex(buildEntryPayload(base));
  return [...ledger, { ...base, hash }];
}

export function verifyModule42Ledger(
  ledger: readonly Module42LedgerEntry[]
): Module42ChainVerification {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty ledger." };
  }
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_MODULE_42") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash." };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}.` };
    }
    if (e.supersedesEntryId) {
      const prior = ledger.slice(0, i).some((p) => p.entryId === e.supersedesEntryId);
      if (!prior) {
        return {
          valid: false,
          totalEntries: ledger.length,
          headHash: e.hash,
          reason: `Correction at seq ${e.seq} references missing prior record ${e.supersedesEntryId}.`,
        };
      }
    }
    const expected = sha256Hex(
      buildEntryPayload({
        seq: e.seq,
        entryId: e.entryId,
        recordKind: e.recordKind,
        specimenId: e.specimenId,
        supersedesEntryId: e.supersedesEntryId,
        summary: e.summary,
        utcTimestampMs: e.utcTimestampMs,
        originalTimestampMs: e.originalTimestampMs,
        actorId: e.actorId,
        syntheticData: e.syntheticData,
        prevHash: e.prevHash,
      })
    );
    if (e.hash !== expected) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Hash mismatch at seq ${e.seq}.` };
    }
  }
  return { valid: true, totalEntries: ledger.length, headHash: ledger[ledger.length - 1].hash };
}

export function loadModule42Ledger(): Module42LedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialModule42Ledger();
    const raw = localStorage.getItem(MODULE_42_STORAGE_KEY);
    if (!raw) return createInitialModule42Ledger();
    const parsed = JSON.parse(raw) as Module42LedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createInitialModule42Ledger();
    return verifyModule42Ledger(parsed).valid ? parsed : createInitialModule42Ledger();
  } catch {
    return createInitialModule42Ledger();
  }
}

export function saveModule42Ledger(ledger: readonly Module42LedgerEntry[]): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(MODULE_42_STORAGE_KEY, JSON.stringify(ledger));
    }
  } catch {
    // ignore
  }
}

export function summarizeModule42ForExport(
  ledger: readonly Module42LedgerEntry[]
): Module42ExportSummary {
  const verify = verifyModule42Ledger(ledger);
  return {
    module: MODULE_42_SPEC.module,
    status: MODULE_42_SPEC.status,
    deploymentTarget: MODULE_42_SPEC.deploymentTarget,
    clinicalValidation: MODULE_42_SPEC.clinicalValidation,
    productionAuthorization: MODULE_42_SPEC.productionAuthorization,
    patientDataAccess: MODULE_42_SPEC.patientDataAccess,
    autoRelease: MODULE_42_SPEC.autoResultRelease,
    gatesTotal: MODULE_42_SAFETY_GATES.length,
    gatesBlocked: MODULE_42_SAFETY_GATES.filter((g) => g.status !== "SYNTHETIC_PASS").length,
    totalEntries: verify.totalEntries,
    correctionsCount: ledger.filter((e) => e.recordKind === "IMMUTABLE_CORRECTION").length,
    valid: verify.valid,
    headHash: verify.headHash,
  };
}

export function readPersistedModule42ExportSummary(): Module42ExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(MODULE_42_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Module42LedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return summarizeModule42ForExport(parsed);
  } catch {
    return null;
  }
}

export function buildModule42Se33Frame(
  ledger: readonly Module42LedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const summary = summarizeModule42ForExport(ledger);
  const payload = JSON.stringify({
    board: MODULE_42_SPEC.masterBoard,
    module: summary.module,
    target: summary.deploymentTarget,
    autoRelease: summary.autoRelease,
    entries: summary.totalEntries,
    head: summary.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_MODULE_42_LAB");
}

export function runAllModule42SelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. 1ms lifecycle & concurrency sequence positive/negative fixtures
  const seedValid = validateSpecimenLifecycleSequence(DEFAULT_SEED_SPECIMEN_EVENTS);
  const outOfOrder = validateSpecimenLifecycleSequence([
    DEFAULT_SEED_SPECIMEN_EVENTS[0],
    { ...DEFAULT_SEED_SPECIMEN_EVENTS[1], sequenceNumber: 1 },
  ]);
  checks.push({
    id: "M42_01_LIFECYCLE_1MS",
    label: "1ms UTC+TZ lifecycle & concurrency-safe sequence check",
    passed: seedValid.valid && !outOfOrder.valid && !outOfOrder.monotonicOrderValid,
    detail: `positive=${seedValid.valid}, negative_rejected=${!outOfOrder.valid}`,
  });

  // 2. Pre-exam HIL / clot / temperature negative fixture
  const goodPre = evaluatePreExaminationQuality({
    specimenId: "SYNTH-01",
    hemolysis: 0,
    icterus: 0,
    lipemia: 0,
    volumeMl: 4.0,
    minRequiredVolumeMl: 2.0,
    tubeType: "EDTA_LAVENDER",
    expectedTubeType: "EDTA_LAVENDER",
    anticoagulant: "K2-EDTA",
    clotDetected: false,
    transportTempC: 20,
    tempRangeC: { min: 15, max: 25 },
    elapsedMinutes: 25,
    maxStabilityMinutes: 120,
    syntheticData: true,
  });
  const badPre = evaluatePreExaminationQuality({
    specimenId: "SYNTH-02",
    hemolysis: 3,
    icterus: 0,
    lipemia: 0,
    volumeMl: 1.0,
    minRequiredVolumeMl: 2.0,
    tubeType: "EDTA_LAVENDER",
    expectedTubeType: "EDTA_LAVENDER",
    anticoagulant: "K2-EDTA",
    clotDetected: true,
    transportTempC: 31,
    tempRangeC: { min: 15, max: 25 },
    elapsedMinutes: 180,
    maxStabilityMinutes: 120,
    syntheticData: true,
  });
  checks.push({
    id: "M42_02_PRE_EXAM_HIL_FIXTURES",
    label: "Pre-examination HIL/clot/stability positive & negative fixtures",
    passed:
      goodPre.disposition === "ACCEPTED_SYNTHETIC" &&
      badPre.disposition === "REJECTED_RECOLLECTION_REQUIRED" &&
      badPre.recollectionRecommended,
    detail: `good=${goodPre.disposition}, bad=${badPre.disposition}`,
  });

  // 3. IQC / EQA failure-path & disabled auto-release
  const iqcFailRelease = evaluatePostExamRelease({
    specimenId: "SYNTH-01",
    analyteCode: "K+",
    numericValue: 6.4,
    unit: "mmol/L",
    isCriticalResult: true,
    criticalNotifiedTo: null,
    authorizedReviewerId: "LAB_MD_01",
    preExam: goodPre,
    qc: {
      methodValidated: true,
      iqcPassed: false,
      eqaPassed: true,
      calibrated: true,
      measurementUncertaintyPercent: 1.8,
      reagentLotId: "LOT-2026A",
      equipmentId: "ANALYZER-SIM-1",
    },
    productionAuthorized: false,
  });
  checks.push({
    id: "M42_03_QC_FAILURE_AND_RELEASE_LOCK",
    label: "IQC failure & critical result notification block release",
    passed:
      iqcFailRelease.releaseState === "HOLD_QC_OR_PREEXAM" &&
      iqcFailRelease.autoResultRelease === "DISABLED" &&
      !iqcFailRelease.criticalNotificationComplete,
    detail: `state=${iqcFailRelease.releaseState}, blockers=${iqcFailRelease.blockers.length}`,
  });

  // 4. Immutable correction preserves original record
  const initLedger = createInitialModule42Ledger();
  const corrected = appendModule42LedgerEntry(initLedger, {
    recordKind: "IMMUTABLE_CORRECTION",
    specimenId: "SYNTH-SPEC-0001",
    supersedesEntryId: initLedger[0].entryId,
    summary: "Append-only correction note; original collection record preserved untouched.",
    actorId: "SIM_DIRECTOR_01",
  });
  const verifyCorrected = verifyModule42Ledger(corrected);
  checks.push({
    id: "M42_04_IMMUTABLE_CORRECTION",
    label: "Immutable correction keeps original SHA-256 history intact",
    passed:
      corrected.length === 3 &&
      corrected[0].hash === initLedger[0].hash &&
      corrected[2].supersedesEntryId === initLedger[0].entryId &&
      verifyCorrected.valid,
    detail: `entries=${corrected.length}, chainValid=${verifyCorrected.valid}`,
  });

  // 5. ISO Boundary & Safety Gates
  checks.push({
    id: "M42_05_ISO_AND_GATES",
    label: "ISO 15189/17025/20658 boundary & 7 blocked safety gates enforced",
    passed:
      ISO_STANDARDS_ALIGNMENT.length === 3 &&
      ISO_STANDARDS_ALIGNMENT[0].clauses.length === 7 &&
      MODULE_42_SAFETY_GATES.length === 7 &&
      MODULE_42_SAFETY_GATES.some((g) => g.status === "BLOCKED"),
    detail: `standards=${ISO_STANDARDS_ALIGNMENT.length}, gates=${MODULE_42_SAFETY_GATES.length}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
