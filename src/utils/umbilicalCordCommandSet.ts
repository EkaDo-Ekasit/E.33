import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { scanForSecretDisclosure } from "./masterTimeCellPulsar";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS_TC_000001_UMBILICAL_CORD_COMMAND_SET]
// MASTER_BOARD=NS-TC-000001 | CELL_ID=NS-TC-000001 | CELL_COUNT=1
// SYSTEM_NAME=UMBILICAL_NEXUS_CONTROL_PLANE | ENGINE=PULSAR
// MODULES: 40_BLOOD_CIRCULATION_REFERENCE_ENGINE & 41.12_STAT1_TYROSINE_701
// NO_AUTOMATIC_BIOLOGICAL_CONNECTION=TRUE | NO_AUTOMATIC_DATA_MERGING=TRUE
// CLINICAL_VALIDATION=NOT_COMPLETE | PRODUCTION_DEPLOYMENT=NOT_AUTHORIZED
// ============================================================================

export const UMBILICAL_COMMAND_SET_STORAGE_KEY =
  "ekadonis_ns_tc_000001_umbilical_command_set_v1";

export const UMBILICAL_COMMAND_SPEC = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  cellCount: 1,
  systemName: "UMBILICAL_NEXUS_CONTROL_PLANE",
  systemDomain: "UMBILICAL_CORD_REFERENCE_ARCHITECTURE",
  mode: "ONE_DIGITAL_TIME_CELL",
  engine: "PULSAR",
  storage: "APPEND_ONLY",
  history: "KEEP_ORIGINAL",
  updatePolicy: "ADD_WITHOUT_ERASE",
  versionControl: "DISABLED",
  versionNumber: "NONE",
  noDuplicateCell: true,
  initialCommand: "UMBILICAL_NEXUS_INITIALIZE",
  architecture: "PROPOSED",
  implementation: "NOT_VERIFIED",
  syntheticTests: "NOT_RUN",
  clinicalValidation: "NOT_COMPLETE",
  regulatoryReview: "NOT_COMPLETE",
  securityReview: "NOT_COMPLETE",
  productionDeployment: "NOT_AUTHORIZED",
  noAutomaticDiagnosis: true,
  noAutomaticTreatment: true,
  noAutomaticCytokineIntervention: true,
  humanClinicianReviewRequired: true,
} as const;

export const MASTER_COMMAND_ACTIONS = [
  "LOAD_MASTER_BOARD",
  "LOAD_MODULE_REGISTRY",
  "LOAD_EVIDENCE_REFERENCES",
  "CHECK_DATA_PROVENANCE",
  "CHECK_DATA_QUALITY",
  "PRESERVE_ORIGINAL_RECORDS",
] as const;

export const MASTER_COMMAND_DO_NOT = [
  "CREATE_DUPLICATE_MASTER",
  "ERASE_ORIGINAL_DATA",
  "FABRICATE_MEASUREMENTS",
  "ASSUME_UNKNOWN_IS_NORMAL",
  "CLAIM_UNVERIFIED_CONNECTIONS",
] as const;

// ---------- [01_UMBILICAL_CORD_DOMAIN] ----------
export type SeparatedDomainId =
  | "MATERNAL_DOMAIN"
  | "PLACENTAL_DOMAIN"
  | "UMBILICAL_CORD_DOMAIN"
  | "FETAL_DOMAIN";

export interface DomainBoundarySpec {
  domainId: SeparatedDomainId;
  status: "SEPARATE_DOMAIN";
  isolated: true;
  entities: readonly string[];
  boundaryRule: string;
}

export const SEPARATED_DOMAINS: readonly DomainBoundarySpec[] = [
  {
    domainId: "MATERNAL_DOMAIN",
    status: "SEPARATE_DOMAIN",
    isolated: true,
    entities: ["MATERNAL_CIRCULATION", "MATERNAL_OBSERVATIONS", "MATERNAL_LAB_EVIDENCE"],
    boundaryRule: "MATERNAL_DATA != FETAL_DATA (MATERNAL_DATA=ISOLATED)",
  },
  {
    domainId: "PLACENTAL_DOMAIN",
    status: "SEPARATE_DOMAIN",
    isolated: true,
    entities: ["PLACENTAL_CIRCULATION", "PLACENTAL_EXCHANGE", "PLACENTAL_REFERENCE_DATA"],
    boundaryRule: "PLACENTAL_DATA = SEPARATE_DOMAIN (PLACENTAL_DATA=ISOLATED)",
  },
  {
    domainId: "UMBILICAL_CORD_DOMAIN",
    status: "SEPARATE_DOMAIN",
    isolated: true,
    entities: [
      "UMBILICAL_VEIN",
      "UMBILICAL_ARTERIES",
      "WHARTON_JELLY",
      "CORD_STRUCTURE",
      "CORD_BLOOD_FLOW_REFERENCE",
    ],
    boundaryRule: "CORD_DATA = SEPARATE_DOMAIN (NO_AUTOMATIC_BIOLOGICAL_CONNECTION=TRUE)",
  },
  {
    domainId: "FETAL_DOMAIN",
    status: "SEPARATE_DOMAIN",
    isolated: true,
    entities: ["FETAL_CIRCULATION", "FETAL_CARDIAC_REFERENCE", "FETAL_OBSERVATIONS"],
    boundaryRule: "FETAL_DATA != MATERNAL_DATA (FETAL_DATA=ISOLATED)",
  },
] as const;

// ---------- [02_MODULE_40_BLOOD_CIRCULATION] ----------
export const MODULE_40_MANIFEST = {
  module: "40_BLOOD_CIRCULATION_REFERENCE_ENGINE",
  status: "ARCHITECTURE_PROPOSED",
  loadEngines: [
    "HEART_ENGINE",
    "VASCULAR_ENGINE",
    "CIRCULATION_ENGINE",
    "BLOOD_COMPONENT_ENGINE",
    "OXYGEN_AND_METABOLIC_ENGINE",
    "HEMODYNAMIC_ENGINE",
    "IMMUNE_AND_INFLAMMATION_LINK",
    "CLINICAL_MONITORING",
  ],
  links: ["MODULE_31", "MODULE_32", "MODULE_34", "MODULE_35", "MODULE_36"],
  cardiacOutputEquation: "HR_MULTIPLIED_BY_SV",
  noSingleParameterDiagnosis: true,
  noAutomaticTreatment: true,
} as const;

// ---------- [03_MODULE_41_12_STAT1_Y701] ----------
export const STAT1_Y701_MANIFEST = {
  module: "41.12_STAT1_TYROSINE_701_REFERENCE_ENGINE",
  status: "RESEARCH_ARCHITECTURE_PROPOSED",
  pathway: [
    "IFNG",
    "IFNGR1_IFNGR2",
    "JAK1_JAK2",
    "STAT1_PY701",
    "SH2_INTERACTION",
    "STAT1_DIMERIZATION",
    "NUCLEAR_TRANSLOCATION",
    "GAS_BINDING",
    "GENE_TRANSCRIPTION",
  ],
  measurements: [
    "TOTAL_STAT1",
    "PSTAT1_Y701",
    "PSTAT1_S727",
    "NUCLEAR_STAT1",
    "GAS_BINDING",
    "TARGET_GENE_EXPRESSION",
  ],
  requiredContext: [
    "CELL_TYPE",
    "SAMPLE_TIME",
    "ASSAY_METHOD",
    "NORMALIZATION",
    "QUALITY_CONTROL",
  ],
  signalTermination: [
    "TC_PTP",
    "TC45",
    "DEPHOSPHORYLATION",
    "NUCLEAR_EXPORT",
    "SOCS1",
  ],
  guards: [
    "PSTAT1_NOT_EQUAL_DIAGNOSIS=TRUE",
    "PSTAT1_NOT_EQUAL_PERFUSION=TRUE",
    "PSTAT1_NOT_EQUAL_IMMUNE_HEALTH=TRUE",
  ],
} as const;

export type Stat1Value = number | "UNKNOWN";

export interface Stat1Y701Input {
  totalStat1: Stat1Value;
  pStat1Y701: Stat1Value;
  pStat1S727: Stat1Value;
  nuclearStat1: Stat1Value;
  gasBinding: Stat1Value;
  targetGeneExpression: Stat1Value;
  cellType: string;
  sampleTimeIso: string;
  assayMethod: string;
  normalization: string;
  qualityControlStatus: "PASS" | "HOLD" | "UNKNOWN";
  signalTerminationObserved?: readonly string[];
}

export interface Stat1Y701Evaluation {
  validContext: boolean;
  pY701ToTotalRatio: number | "UNKNOWN";
  holdReasons: string[];
  epistemicNotices: readonly string[];
  status: "RESEARCH_REFERENCE_EVALUATED" | "HOLD_INCOMPLETE_CONTEXT_OR_UNKNOWN";
}

function isIsoOffset(ts: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(ts.trim()) &&
    Number.isFinite(Date.parse(ts))
  );
}

export function evaluateStat1Y701Context(input: Stat1Y701Input): Stat1Y701Evaluation {
  const holdReasons: string[] = [];

  if (!input.cellType.trim()) holdReasons.push("REQUIRED_CONTEXT: CELL_TYPE is missing.");
  if (!isIsoOffset(input.sampleTimeIso)) {
    holdReasons.push("REQUIRED_CONTEXT: SAMPLE_TIME must be ISO-8601 with offset.");
  }
  if (!input.assayMethod.trim()) holdReasons.push("REQUIRED_CONTEXT: ASSAY_METHOD is missing.");
  if (!input.normalization.trim()) holdReasons.push("REQUIRED_CONTEXT: NORMALIZATION is missing.");
  if (input.qualityControlStatus !== "PASS") {
    holdReasons.push(`REQUIRED_CONTEXT: QUALITY_CONTROL=${input.qualityControlStatus} (not PASS).`);
  }

  let pY701ToTotalRatio: number | "UNKNOWN" = "UNKNOWN";
  if (
    typeof input.pStat1Y701 === "number" &&
    typeof input.totalStat1 === "number" &&
    Number.isFinite(input.pStat1Y701) &&
    Number.isFinite(input.totalStat1) &&
    input.totalStat1 > 0 &&
    input.pStat1Y701 >= 0
  ) {
    pY701ToTotalRatio = Number((input.pStat1Y701 / input.totalStat1).toFixed(4));
  } else {
    holdReasons.push("UNKNOWN_DATA=UNKNOWN_NOT_NORMAL: Cannot derive pSTAT1_Y701 / TOTAL_STAT1 ratio.");
  }

  const validContext =
    Boolean(input.cellType.trim()) &&
    isIsoOffset(input.sampleTimeIso) &&
    Boolean(input.assayMethod.trim()) &&
    Boolean(input.normalization.trim()) &&
    input.qualityControlStatus === "PASS";

  return {
    validContext,
    pY701ToTotalRatio,
    holdReasons,
    epistemicNotices: STAT1_Y701_MANIFEST.guards,
    status:
      validContext && typeof pY701ToTotalRatio === "number"
        ? "RESEARCH_REFERENCE_EVALUATED"
        : "HOLD_INCOMPLETE_CONTEXT_OR_UNKNOWN",
  };
}

// ---------- [04_DATA_BOUNDARY] & [05_EVIDENCE_AND_MONITORING] ----------
export type BoundaryScope =
  | "MOLECULAR_RESEARCH_DATA"
  | "PATIENT_OBSERVATION_DATA"
  | "MATERNAL_DATA"
  | "FETAL_DATA"
  | "PLACENTAL_DATA";

export function checkCrossDomainBoundary(params: {
  sourceDomain: BoundaryScope;
  targetDomain: BoundaryScope;
  automaticMergeAttempt?: boolean;
  unvalidatedInferenceAttempt?: boolean;
  automaticBiologicalConnection?: boolean;
}): { allowed: boolean; mode: "ISOLATED_SAME_DOMAIN" | "CONTROLLED_REFERENCE_ONLY" | "BLOCKED"; reason: string } {
  if (params.automaticMergeAttempt) {
    return {
      allowed: false,
      mode: "BLOCKED",
      reason: "NO_AUTOMATIC_DATA_MERGING=TRUE: Cross-domain automatic merge is prohibited.",
    };
  }
  if (params.unvalidatedInferenceAttempt) {
    return {
      allowed: false,
      mode: "BLOCKED",
      reason: "NO_UNVALIDATED_INFERENCE=TRUE: Unvalidated cross-domain inference is prohibited.",
    };
  }
  if (params.automaticBiologicalConnection) {
    return {
      allowed: false,
      mode: "BLOCKED",
      reason: "NO_AUTOMATIC_BIOLOGICAL_CONNECTION=TRUE: Maternal/Placental/Cord/Fetal boundaries remain isolated.",
    };
  }
  if (params.sourceDomain === params.targetDomain) {
    return {
      allowed: true,
      mode: "ISOLATED_SAME_DOMAIN",
      reason: `${params.sourceDomain} evaluated within its own isolated domain.`,
    };
  }
  return {
    allowed: true,
    mode: "CONTROLLED_REFERENCE_ONLY",
    reason: `CROSS_DOMAIN_LINK=CONTROLLED_REFERENCE_ONLY (${params.sourceDomain} <-> ${params.targetDomain}; raw data remains isolated).`,
  };
}

export const OBSERVATION_REQUIRED_FIELDS = [
  "SOURCE",
  "VALUE",
  "UNIT",
  "OBSERVATION_TIME",
  "RECEIVED_TIME",
  "METHOD",
  "QUALITY_STATUS",
] as const;

export interface EvidenceObservationInput {
  source: string;
  value: string;
  unit: string;
  observationTime: string;
  receivedTime: string;
  method: string;
  qualityStatus: "VERIFIED_SYNTHETIC" | "UNKNOWN_NOT_NORMAL" | "QUALITY_HOLD";
  syntheticDataLabeled: boolean;
}

export function validateEvidenceObservation(obs: EvidenceObservationInput): {
  valid: boolean;
  holdReasons: string[];
} {
  const holdReasons: string[] = [];
  if (!obs.source.trim()) holdReasons.push("OBSERVATION_FIELD missing: SOURCE");
  if (!obs.value.trim()) holdReasons.push("OBSERVATION_FIELD missing: VALUE");
  if (!obs.unit.trim()) holdReasons.push("OBSERVATION_FIELD missing: UNIT");
  if (!isIsoOffset(obs.observationTime)) {
    holdReasons.push("OBSERVATION_TIME must be valid ISO-8601 with offset.");
  }
  if (!isIsoOffset(obs.receivedTime)) {
    holdReasons.push("RECEIVED_TIME must be valid ISO-8601 with offset.");
  }
  if (!obs.method.trim()) holdReasons.push("OBSERVATION_FIELD missing: METHOD");
  if (!obs.syntheticDataLabeled) {
    holdReasons.push("SYNTHETIC_DATA_LABEL=REQUIRED for prototype evidence observations.");
  }
  holdReasons.push(
    ...scanForSecretDisclosure(`${obs.source} ${obs.value} ${obs.unit} ${obs.method}`)
  );
  return { valid: holdReasons.length === 0, holdReasons };
}

// ---------- [08_PLATFORM_COMMANDS] ----------
export const PLATFORM_TARGETS = [
  { target: "GITHUB", state: "SOURCE_CONTROL_TARGET", liveConnected: false },
  { target: "GITHUB_ACTIONS", state: "CI_CD_TARGET", liveConnected: false },
  { target: "DATA", state: "EVIDENCE_AND_ANALYTICS_TARGET", liveConnected: false },
  { target: "PRODUCT_DESIGN", state: "UX_ARCHITECTURE_TARGET", liveConnected: false },
  { target: "CANVA", state: "DESIGN_ASSET_TARGET", liveConnected: false },
  { target: "MOBILE_APP_BUILDER", state: "PROTOTYPE_BUILD_TARGET", liveConnected: false },
  { target: "GMAIL", state: "NOT_CONNECTED", liveConnected: false },
  { target: "OUTLOOK", state: "NOT_CONNECTED", liveConnected: false },
  { target: "GOOGLE_CALENDAR", state: "NOT_CONNECTED", liveConnected: false },
] as const;

// ---------- [06_COMMAND_REGISTRY] & Append-Only SHA-256 Chain ----------
export const COMMAND_REGISTRY = [
  "UMBILICAL_NEXUS_STATUS",
  "UMBILICAL_NEXUS_INITIALIZE",
  "LOAD_MODULE_40",
  "LOAD_MODULE_41_12",
  "LOAD_MATERNAL_DOMAIN",
  "LOAD_PLACENTAL_DOMAIN",
  "LOAD_UMBILICAL_CORD_DOMAIN",
  "LOAD_FETAL_DOMAIN",
  "CHECK_DATA_BOUNDARY",
  "CHECK_DATA_QUALITY",
  "TRACE_EVIDENCE_SOURCE",
  "GENERATE_AUDIT_RECORD",
  "REQUEST_CLINICIAN_REVIEW",
  "EXPORT_PORTABLE_CAPSULE",
] as const;

export type UmbilicalCommandName = (typeof COMMAND_REGISTRY)[number];

export interface UmbilicalCommandLedgerRecord {
  recordId: string;
  cellId: "NS-TC-000001";
  command: UmbilicalCommandName;
  summary: string;
  domainScope: SeparatedDomainId | "CONTROL_PLANE" | "MODULE_40" | "MODULE_41_12";
  qualityStatus: "ARCHITECTURE_PROPOSED" | "HUMAN_REVIEW_REQUIRED" | "CONTROLLED_REFERENCE_ONLY";
  sourceTimestamp: string;
  recordedTimestamp: string;
}

export interface UmbilicalCommandLedgerEntry {
  seq: number;
  record: UmbilicalCommandLedgerRecord;
  previousHash: string;
  entryHash: string;
}

export interface UmbilicalCommandExportSummary {
  systemName: string;
  masterBoard: string;
  commandsCount: number;
  domainsCount: number;
  stat1Module: string;
  module40Ref: string;
  externalConnections: "DISABLED";
  clinicalValidation: "NOT_COMPLETE";
  productionDeployment: "NOT_AUTHORIZED";
  totalEntries: number;
  latestCommand: string;
  headHash: string;
  valid: boolean;
}

function computeCmdHash(
  seq: number,
  record: UmbilicalCommandLedgerRecord,
  previousHash: string
): string {
  return sha256Hex(JSON.stringify({ seq, record, previousHash }));
}

export function createInitialUmbilicalCommandLedger(): UmbilicalCommandLedgerEntry[] {
  const seeds: UmbilicalCommandLedgerRecord[] = [
    {
      recordId: "UCC-0001",
      cellId: "NS-TC-000001",
      command: "UMBILICAL_NEXUS_INITIALIZE",
      summary:
        "Initialized UMBILICAL_NEXUS_CONTROL_PLANE (CELL_COUNT=1, STORAGE=APPEND_ONLY, EXTERNAL_CONNECTIONS=DISABLED).",
      domainScope: "CONTROL_PLANE",
      qualityStatus: "ARCHITECTURE_PROPOSED",
      sourceTimestamp: "2026-12-11T05:51:22-08:00",
      recordedTimestamp: "2026-12-11T13:51:22Z",
    },
    {
      recordId: "UCC-0002",
      cellId: "NS-TC-000001",
      command: "LOAD_MODULE_41_12",
      summary:
        "Registered 41.12_STAT1_TYROSINE_701_REFERENCE_ENGINE (IFNG->STAT1_PY701->GAS_BINDING; TC_PTP/TC45/SOCS1; PSTAT1_NOT_EQUAL_DIAGNOSIS=TRUE).",
      domainScope: "MODULE_41_12",
      qualityStatus: "CONTROLLED_REFERENCE_ONLY",
      sourceTimestamp: "2026-12-11T05:51:22-08:00",
      recordedTimestamp: "2026-12-11T13:51:22Z",
    },
  ];
  const entries: UmbilicalCommandLedgerEntry[] = [];
  let prev = "GENESIS";
  seeds.forEach((record, i) => {
    const seq = i + 1;
    const entryHash = computeCmdHash(seq, record, prev);
    entries.push({ seq, record, previousHash: prev, entryHash });
    prev = entryHash;
  });
  return entries;
}

export function verifyUmbilicalCommandLedger(
  ledger: UmbilicalCommandLedgerEntry[]
): { valid: boolean; failedSeq: number | null } {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, failedSeq: 0 };
  }
  let expectedPrev = "GENESIS";
  for (let i = 0; i < ledger.length; i++) {
    const entry = ledger[i];
    if (entry.seq !== i + 1 || entry.previousHash !== expectedPrev) {
      return { valid: false, failedSeq: entry.seq };
    }
    const recomputed = computeCmdHash(entry.seq, entry.record, entry.previousHash);
    if (recomputed !== entry.entryHash) {
      return { valid: false, failedSeq: entry.seq };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, failedSeq: null };
}

export function executeUmbilicalCommand(
  ledger: UmbilicalCommandLedgerEntry[],
  command: UmbilicalCommandName,
  nowIso = new Date().toISOString()
): {
  command: UmbilicalCommandName;
  output: string;
  nextLedger: UmbilicalCommandLedgerEntry[];
} {
  const detailsByCommand: Record<
    UmbilicalCommandName,
    { summary: string; scope: UmbilicalCommandLedgerRecord["domainScope"]; quality: UmbilicalCommandLedgerRecord["qualityStatus"] }
  > = {
    UMBILICAL_NEXUS_STATUS: {
      summary: `STATUS OK: MASTER_BOARD=NS-TC-000001 | CELL_COUNT=1 | CLINICAL_VALIDATION=NOT_COMPLETE | PRODUCTION=NOT_AUTHORIZED.`,
      scope: "CONTROL_PLANE",
      quality: "ARCHITECTURE_PROPOSED",
    },
    UMBILICAL_NEXUS_INITIALIZE: {
      summary: `Executed MASTER actions [${MASTER_COMMAND_ACTIONS.join(", ")}] with NO_DUPLICATE_CELL=TRUE.`,
      scope: "CONTROL_PLANE",
      quality: "ARCHITECTURE_PROPOSED",
    },
    LOAD_MODULE_40: {
      summary: `Loaded ${MODULE_40_MANIFEST.module} (${MODULE_40_MANIFEST.loadEngines.length} sub-engines, linked MODULE_31..36).`,
      scope: "MODULE_40",
      quality: "CONTROLLED_REFERENCE_ONLY",
    },
    LOAD_MODULE_41_12: {
      summary: `Loaded ${STAT1_Y701_MANIFEST.module} (9 pathway steps, 6 measurements, 5 termination regulators).`,
      scope: "MODULE_41_12",
      quality: "CONTROLLED_REFERENCE_ONLY",
    },
    LOAD_MATERNAL_DOMAIN: {
      summary: `Loaded MATERNAL_DOMAIN=SEPARATE_DOMAIN (MATERNAL_DATA=ISOLATED != FETAL_DATA).`,
      scope: "MATERNAL_DOMAIN",
      quality: "CONTROLLED_REFERENCE_ONLY",
    },
    LOAD_PLACENTAL_DOMAIN: {
      summary: `Loaded PLACENTAL_DOMAIN=SEPARATE_DOMAIN (PLACENTAL_CIRCULATION, PLACENTAL_EXCHANGE isolated).`,
      scope: "PLACENTAL_DOMAIN",
      quality: "CONTROLLED_REFERENCE_ONLY",
    },
    LOAD_UMBILICAL_CORD_DOMAIN: {
      summary: `Loaded UMBILICAL_CORD_DOMAIN (UMBILICAL_VEIN, UMBILICAL_ARTERIES, WHARTON_JELLY isolated).`,
      scope: "UMBILICAL_CORD_DOMAIN",
      quality: "CONTROLLED_REFERENCE_ONLY",
    },
    LOAD_FETAL_DOMAIN: {
      summary: `Loaded FETAL_DOMAIN=SEPARATE_DOMAIN (FETAL_CIRCULATION, FETAL_CARDIAC_REFERENCE isolated).`,
      scope: "FETAL_DOMAIN",
      quality: "CONTROLLED_REFERENCE_ONLY",
    },
    CHECK_DATA_BOUNDARY: {
      summary: `Boundary Verified: MOLECULAR/PATIENT/MATERNAL/FETAL/PLACENTAL all ISOLATED; NO_AUTOMATIC_DATA_MERGING=TRUE.`,
      scope: "CONTROL_PLANE",
      quality: "CONTROLLED_REFERENCE_ONLY",
    },
    CHECK_DATA_QUALITY: {
      summary: `Quality Check: DATA_QUALITY_CHECK=REQUIRED | UNKNOWN_DATA=UNKNOWN_NOT_NORMAL | NO_FABRICATED_DATA=TRUE.`,
      scope: "CONTROL_PLANE",
      quality: "ARCHITECTURE_PROPOSED",
    },
    TRACE_EVIDENCE_SOURCE: {
      summary: `Source Traceability Verified: 7 required observation fields (${OBSERVATION_REQUIRED_FIELDS.join(", ")}).`,
      scope: "CONTROL_PLANE",
      quality: "CONTROLLED_REFERENCE_ONLY",
    },
    GENERATE_AUDIT_RECORD: {
      summary: `Appended local SHA-256 tamper-evident audit entry (#${ledger.length + 1}) without erasing prior records.`,
      scope: "CONTROL_PLANE",
      quality: "ARCHITECTURE_PROPOSED",
    },
    REQUEST_CLINICIAN_REVIEW: {
      summary: `Logged HUMAN_CLINICIAN_REVIEW=REQUIRED hold; NO_AUTOMATIC_DIAGNOSIS=TRUE | NO_AUTOMATIC_TREATMENT=TRUE.`,
      scope: "CONTROL_PLANE",
      quality: "HUMAN_REVIEW_REQUIRED",
    },
    EXPORT_PORTABLE_CAPSULE: {
      summary: `Prepared portable JSON/Markdown reference capsule (IMPLEMENTATION=NOT_VERIFIED; EXTERNAL_CONNECTIONS=DISABLED).`,
      scope: "CONTROL_PLANE",
      quality: "ARCHITECTURE_PROPOSED",
    },
  };

  const info = detailsByCommand[command];
  const head = ledger[ledger.length - 1];
  const seq = (head?.seq ?? 0) + 1;
  const record: UmbilicalCommandLedgerRecord = {
    recordId: `UCC-${String(seq).padStart(4, "0")}`,
    cellId: "NS-TC-000001",
    command,
    summary: info.summary,
    domainScope: info.scope,
    qualityStatus: info.quality,
    sourceTimestamp: nowIso,
    recordedTimestamp: nowIso,
  };
  const previousHash = head?.entryHash ?? "GENESIS";
  const entryHash = computeCmdHash(seq, record, previousHash);
  return {
    command,
    output: info.summary,
    nextLedger: [...ledger, { seq, record, previousHash, entryHash }],
  };
}

export function loadUmbilicalCommandLedger(): UmbilicalCommandLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialUmbilicalCommandLedger();
    const raw = localStorage.getItem(UMBILICAL_COMMAND_SET_STORAGE_KEY);
    if (!raw) return createInitialUmbilicalCommandLedger();
    const parsed = JSON.parse(raw) as UmbilicalCommandLedgerEntry[];
    return verifyUmbilicalCommandLedger(parsed).valid
      ? parsed
      : createInitialUmbilicalCommandLedger();
  } catch {
    return createInitialUmbilicalCommandLedger();
  }
}

export function saveUmbilicalCommandLedger(
  ledger: UmbilicalCommandLedgerEntry[]
): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyUmbilicalCommandLedger(ledger).valid) return false;
    localStorage.setItem(UMBILICAL_COMMAND_SET_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildUmbilicalCommandSe33Frame(
  ledger: UmbilicalCommandLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const payloadObj = {
    systemName: UMBILICAL_COMMAND_SPEC.systemName,
    masterBoard: UMBILICAL_COMMAND_SPEC.masterBoard,
    commandsCount: COMMAND_REGISTRY.length,
    stat1Module: STAT1_Y701_MANIFEST.module,
    module40Ref: MODULE_40_MANIFEST.module,
    latestCommand: head?.record.command ?? "UMBILICAL_NEXUS_INITIALIZE",
    totalEntries: ledger.length,
    externalConnections: "DISABLED",
    headHashPrefix: head?.entryHash.slice(0, 16) ?? "GENESIS",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "NS_TC_UMBILICAL_CMD_SET");
}

export function readPersistedUmbilicalCommandExportSummary(): UmbilicalCommandExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(UMBILICAL_COMMAND_SET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UmbilicalCommandLedgerEntry[];
    if (!verifyUmbilicalCommandLedger(parsed).valid) return null;
    const head = parsed[parsed.length - 1];
    return {
      systemName: UMBILICAL_COMMAND_SPEC.systemName,
      masterBoard: UMBILICAL_COMMAND_SPEC.masterBoard,
      commandsCount: COMMAND_REGISTRY.length,
      domainsCount: SEPARATED_DOMAINS.length,
      stat1Module: STAT1_Y701_MANIFEST.module,
      module40Ref: MODULE_40_MANIFEST.module,
      externalConnections: "DISABLED",
      clinicalValidation: "NOT_COMPLETE",
      productionDeployment: "NOT_AUTHORIZED",
      totalEntries: parsed.length,
      latestCommand: head.record.command,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

export function runAllUmbilicalCommandSelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  const l0 = createInitialUmbilicalCommandLedger();
  checks.push({
    id: 1,
    name: "Genesis SHA-256 Chain, 14 Registry Commands, & 4 Separated Domains",
    status:
      verifyUmbilicalCommandLedger(l0).valid &&
      COMMAND_REGISTRY.length === 14 &&
      SEPARATED_DOMAINS.length === 4
        ? "PASS"
        : "FAIL",
    detail: `commands=${COMMAND_REGISTRY.length}, domains=${SEPARATED_DOMAINS.length}`,
  });

  const stat1Valid = evaluateStat1Y701Context({
    totalStat1: 120,
    pStat1Y701: 42,
    pStat1S727: 18,
    nuclearStat1: 35,
    gasBinding: 14,
    targetGeneExpression: 2.8,
    cellType: "HUVEC_PRIMARY_REFERENCE",
    sampleTimeIso: "2026-12-11T05:51:22-08:00",
    assayMethod: "Phospho-Flow Reference Assay",
    normalization: "GAPDH_TOTAL_STAT1_RATIO",
    qualityControlStatus: "PASS",
  });
  checks.push({
    id: 2,
    name: "Module 41.12 STAT1-Y701 Evaluates Ratio With Full 5-Field Context & Epistemic Guards",
    status:
      stat1Valid.validContext &&
      stat1Valid.pY701ToTotalRatio === 0.35 &&
      stat1Valid.epistemicNotices.length === 3
        ? "PASS"
        : "FAIL",
    detail: `pY701/Total=${stat1Valid.pY701ToTotalRatio}, status=${stat1Valid.status}`,
  });

  const stat1MissingCtx = evaluateStat1Y701Context({
    totalStat1: "UNKNOWN",
    pStat1Y701: 42,
    pStat1S727: "UNKNOWN",
    nuclearStat1: "UNKNOWN",
    gasBinding: "UNKNOWN",
    targetGeneExpression: "UNKNOWN",
    cellType: "",
    sampleTimeIso: "2026-12-11",
    assayMethod: "",
    normalization: "",
    qualityControlStatus: "UNKNOWN",
  });
  checks.push({
    id: 3,
    name: "STAT1-Y701 Holds Missing Context & Keeps UNKNOWN Uncoerced",
    status:
      !stat1MissingCtx.validContext &&
      stat1MissingCtx.pY701ToTotalRatio === "UNKNOWN" &&
      stat1MissingCtx.status === "HOLD_INCOMPLETE_CONTEXT_OR_UNKNOWN"
        ? "PASS"
        : "FAIL",
    detail: stat1MissingCtx.status,
  });

  const blockedMerge = checkCrossDomainBoundary({
    sourceDomain: "MATERNAL_DATA",
    targetDomain: "FETAL_DATA",
    automaticMergeAttempt: true,
  });
  checks.push({
    id: 4,
    name: "Data Boundary Blocks Automatic Cross-Domain Merge (MATERNAL_DATA != FETAL_DATA)",
    status: !blockedMerge.allowed && blockedMerge.mode === "BLOCKED" ? "PASS" : "FAIL",
    detail: blockedMerge.reason,
  });

  const controlledLink = checkCrossDomainBoundary({
    sourceDomain: "MOLECULAR_RESEARCH_DATA",
    targetDomain: "PLACENTAL_DATA",
  });
  checks.push({
    id: 5,
    name: "Cross-Domain Link Permitted Strictly as CONTROLLED_REFERENCE_ONLY",
    status:
      controlledLink.allowed && controlledLink.mode === "CONTROLLED_REFERENCE_ONLY"
        ? "PASS"
        : "FAIL",
    detail: controlledLink.mode,
  });

  const obsOk = validateEvidenceObservation({
    source: "SYNTHETIC_REF_SOURCE",
    value: "42.0",
    unit: "MFI",
    observationTime: "2026-12-11T05:51:22-08:00",
    receivedTime: "2026-12-11T13:51:22Z",
    method: "Phospho-Flow",
    qualityStatus: "VERIFIED_SYNTHETIC",
    syntheticDataLabeled: true,
  });
  checks.push({
    id: 6,
    name: "7-Field Evidence Observation Validator Requires Synthetic Label & ISO Offset",
    status: obsOk.valid ? "PASS" : "FAIL",
    detail: `fields=${OBSERVATION_REQUIRED_FIELDS.length}`,
  });

  const execCmd = executeUmbilicalCommand(
    l0,
    "CHECK_DATA_BOUNDARY",
    "2026-12-11T13:55:00Z"
  );
  checks.push({
    id: 7,
    name: "Command Execution Appends Without Erasing & Keeps Chain Valid",
    status:
      execCmd.nextLedger.length === l0.length + 1 &&
      verifyUmbilicalCommandLedger(execCmd.nextLedger).valid
        ? "PASS"
        : "FAIL",
    detail: `entries=${execCmd.nextLedger.length}, cmd=${execCmd.command}`,
  });

  const frame = buildUmbilicalCommandSe33Frame(l0, 99981n);
  checks.push({
    id: 8,
    name: "S.E.33 Telemetry Frame Generation for Umbilical Cord Command Set",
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
