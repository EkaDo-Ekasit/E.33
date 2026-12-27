import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / RUN097-A — MEMORY RECONCILIATION ADDENDUM]
// DOCUMENT_ID=NS-TC-000001-RUN097-A | MASTER_BOARD=NS-TC-000001 | ENGINE=PULSAR
// CURRENT_RUN=RUN097 | PARENT_RUN=RUN096 | SOURCE_RUN=RUN087
// STATUS=DRAFT_FOR_REVIEW | EXECUTION_MODE=READ_ONLY | APPEND_ONLY
// ============================================================================

export const RUN097A_STORAGE_KEY =
  "ekadonis_ns_tc_000001_run097a_memory_reconciliation_v1";

export const RUN097A_METADATA = {
  documentId: "NS-TC-000001-RUN097-A",
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  engine: "PULSAR",
  currentRun: "RUN097",
  parentRun: "RUN096",
  sourceRun: "RUN087",
  documentType: "MEMORY_RECONCILIATION_ADDENDUM",
  status: "DRAFT_FOR_REVIEW",
  executionMode: "READ_ONLY",
  writeLocks: {
    GITHUB_WRITE: "DISABLED",
    FILE_CREATION: "DISABLED",
    BRANCH_CREATION: "DISABLED",
    COMMIT: "DISABLED",
    PULL_REQUEST: "DISABLED",
    MERGE: "DISABLED",
    DEPLOY: "DISABLED",
    CONNECTOR_ACTIVATION: "DISABLED",
  },
  storage: "APPEND_ONLY",
  updateMode: "ADD_WITHOUT_ERASE",
  originalPreservation: "ENABLED",
  duplicateCheck: "ENABLED",
  noFabricatedData: true,
  bioSimulationOnly: true,
} as const;

export const RUN097A_OBJECTIVES = [
  "Establish one canonical Master Memory reference.",
  "Identify duplicate Memory IDs in history arrays.",
  "Identify missing or inconsistent metadata.",
  "Standardize timestamp, sequence, provenance and hash fields.",
  "Preserve all original RUN087 and RUN096 artifacts.",
  "Define memory references for repository-specific modules.",
  "Prevent unnecessary duplication of personal information.",
  "Prepare a reviewable implementation plan for a later approved run.",
] as const;

export const RUN097A_CANONICAL_MEMORY = {
  memoryId: "NS-TC-000001-MEMORY-RUN096",
  repository: "EkaDo-Ekasit/ekadonis-api",
  path: "NEBULA/MEMORY/NS-TC-000001_CONTINUITY_MEMORY_RUN096.json",
  sourceRun: "RUN096",
  status: "EXISTING_REFERENCE",
  immutableHistory: true,
  rewriteExistingMemory: false,
  oneUnifiedMasterCell: true,
  cellCount: 1,
  versionControl: "DISABLED",
  versionNumber: "NONE",
  storage: "APPEND_ONLY",
  updateMode: "ADD_WITHOUT_ERASE",
  originalPreservation: "ENABLED",
  duplicateCheck: "ENABLED",
  noFabricatedData: true,
  cellCountNote:
    "CELL_COUNT=1 refers strictly to the Master Time Cell and never represents the synthetic Cancer Cell Propagation Simulator population.",
} as const;

export const RUN097A_SOURCE_METRICS = {
  run087: {
    repository: "EkaDo-Ekasit/ekadonis-api",
    filesRead: 4,
  },
  run096: {
    repositories: 4,
    filesRead: 12,
    jsonFilesParsed: 8,
  },
} as const;

export const RUN097A_REPOSITORIES = [
  { repository: "EkaDo-Ekasit/ekadonis-api", role: "MASTER_MEMORY_AND_REGISTRY" },
  { repository: "EkaDo-Ekasit/Cancer", role: "CANONICAL_CANCER_SIMULATION" },
  { repository: "EkaDo-Ekasit/Era-Cancer", role: "SIMULATION_REFERENCE" },
  { repository: "EkaDo-Ekasit/Umbilical-Nexus-Control-Plane", role: "CONTROL_AND_AGENT_REGISTRY" },
] as const;

export const RUN097A_DUPLICATE_AFFECTED_FILES = [
  "ekadonis-api/NEBULA/RUN096_INTEGRATION_MAP.json",
  "ekadonis-api/research/public-profiles/woranuch-bhirombhakdi/RUN096_PUBLIC_REFERENCE.json",
  "Cancer/simulation/cancer-cell-propagation/RUN096/PUBLIC_PROFILE_REFERENCE.json",
  "Era-Cancer/simulation/cancer-cell-propagation/RUN096/UPSTREAM_MODULE_REFERENCE.json",
  "Era-Cancer/simulation/cancer-cell-propagation/RUN096/PUBLIC_PROFILE_REFERENCE.json",
  "Umbilical-Nexus-Control-Plane/agents/woranuch/RUN096_AGENT_MANIFEST.json",
] as const;

export const RUN097A_METADATA_GAPS = [
  {
    file: "Cancer/simulation/cancer-cell-propagation/RUN096/README.md",
    gaps: ["NO_FABRICATED_DATA marker not explicit."],
  },
  {
    file: "Umbilical-Nexus-Control-Plane/agents/woranuch/RUN096_AGENT_SPEC.md",
    gaps: [
      "NO_FABRICATED_DATA not explicit.",
      "DIGITAL_SIMULATION_ONLY / BIO_SIMULATION_ONLY not explicit.",
    ],
  },
] as const;

export const RUN097A_GLOBAL_GAP =
  "Timestamp and sequence fields are not standardized across all file types.";

export const RUN097A_VALIDATION_LIMITS = {
  JSON_PARSE: "8/8 SUCCESS",
  UNIT_TESTS: "NOT_VERIFIED",
  CI_COMPLETE: "NOT_VERIFIED",
  ALL_ACCOUNT_FILES: "NOT_AUDITED",
  ALL_CONNECTORS: "NOT_VERIFIED",
} as const;

export const RUN097A_REQUIRED_CONTRACT_FIELDS = [
  "MASTER_BOARD",
  "CELL_ID",
  "CURRENT_RUN",
  "EVENT_ID",
  "SEQUENCE",
  "TIMESTAMP_UTC",
  "REPOSITORY",
  "FILE_PATH",
  "MEMORY_ID",
  "MEMORY_ROLE",
  "SOURCE_PROVENANCE",
  "CONTENT_HASH",
  "STORAGE",
  "NO_FABRICATED_DATA",
  "BIO_SIMULATION_ONLY",
] as const;

export type ContractFieldName = (typeof RUN097A_REQUIRED_CONTRACT_FIELDS)[number];

export interface FileMemoryContractCandidate {
  MASTER_BOARD?: string;
  CELL_ID?: string;
  CURRENT_RUN?: string;
  EVENT_ID?: string;
  SEQUENCE?: number | null;
  TIMESTAMP_UTC?: string;
  REPOSITORY?: string;
  FILE_PATH?: string;
  MEMORY_ID?: string;
  MEMORY_ROLE?: string;
  SOURCE_PROVENANCE?: string;
  CONTENT_HASH?: string;
  STORAGE?: string;
  NO_FABRICATED_DATA?: boolean;
  BIO_SIMULATION_ONLY?: boolean;
}

export interface FileContractValidationResult {
  valid: boolean;
  missingFields: ContractFieldName[];
  placeholderViolations: string[];
  reason: string;
}

const PLACEHOLDER_PATTERN = /^(?:TODO|TBD|PLACEHOLDER|FAKE|MOCK|DUMMY|UNKNOWN|NONE)$/i;

export function validateFileMemoryContract(
  candidate: FileMemoryContractCandidate,
  rawFileBytes?: string
): FileContractValidationResult {
  const missingFields: ContractFieldName[] = [];
  const placeholderViolations: string[] = [];

  for (const field of RUN097A_REQUIRED_CONTRACT_FIELDS) {
    const val = candidate[field];
    if (val === undefined || val === null || val === "") {
      missingFields.push(field);
    } else if (typeof val === "string" && PLACEHOLDER_PATTERN.test(val.trim())) {
      placeholderViolations.push(`${field}=${val}`);
    }
  }

  if (candidate.MASTER_BOARD && candidate.MASTER_BOARD !== "NS-TC-000001") {
    placeholderViolations.push(`MASTER_BOARD must be NS-TC-000001`);
  }
  if (candidate.CELL_ID && candidate.CELL_ID !== "NS-TC-000001") {
    placeholderViolations.push(`CELL_ID must be NS-TC-000001`);
  }
  if (candidate.STORAGE && candidate.STORAGE !== "APPEND_ONLY") {
    placeholderViolations.push(`STORAGE must be APPEND_ONLY`);
  }
  if (candidate.NO_FABRICATED_DATA !== true) {
    placeholderViolations.push(`NO_FABRICATED_DATA must be TRUE`);
  }
  if (candidate.BIO_SIMULATION_ONLY !== true) {
    placeholderViolations.push(`BIO_SIMULATION_ONLY must be TRUE`);
  }
  if (typeof candidate.SEQUENCE === "number" && (!Number.isInteger(candidate.SEQUENCE) || candidate.SEQUENCE <= 0)) {
    placeholderViolations.push(`SEQUENCE must be a positive monotonic integer`);
  }
  if (candidate.CONTENT_HASH && !/^[0-9a-f]{64}$/i.test(candidate.CONTENT_HASH.trim())) {
    placeholderViolations.push(`CONTENT_HASH must be a 64-char SHA-256 hex digest`);
  }
  if (rawFileBytes !== undefined && candidate.CONTENT_HASH) {
    const actualHash = sha256Hex(rawFileBytes);
    if (actualHash !== candidate.CONTENT_HASH.trim().toLowerCase()) {
      placeholderViolations.push(`CONTENT_HASH mismatch against actual file bytes`);
    }
  }

  const valid = missingFields.length === 0 && placeholderViolations.length === 0;
  return {
    valid,
    missingFields,
    placeholderViolations,
    reason: valid
      ? "FILE_CONTRACT_VALID: All 15 standardized fields verified with real provenance & SHA-256 hash."
      : `CONTRACT_VIOLATION: missing=[${missingFields.join(", ")}], violations=[${placeholderViolations.join("; ")}]`,
  };
}

// ---------- Section 6: Memory History Deduplication Contract ----------
export interface MemoryHistoryItem {
  memoryId: string;
  eventId: string;
  contentHash: string;
  sourceFile: string;
  summary: string;
}

export interface DeduplicationAuditResult {
  totalInputRecords: number;
  preservedOriginalCount: number;
  uniqueCompositeKeys: number;
  exactDuplicateEvents: Array<{ key: string; files: string[] }>;
  distinctEventsSharingMemoryId: Array<{ memoryId: string; eventIds: string[] }>;
  reconciliationStatus: {
    RUN096_DUPLICATES: "IDENTIFIED";
    ORIGINAL_RECORDS: "PRESERVED";
    RUN097_CORRECTION: "NOT_APPLIED";
  };
  auditSummary: string;
}

export function auditMemoryHistoryDeduplication(
  items: readonly MemoryHistoryItem[]
): DeduplicationAuditResult {
  const byComposite = new Map<string, MemoryHistoryItem[]>();
  const eventsByMemoryId = new Map<string, Set<string>>();

  for (const item of items) {
    const key = `${item.memoryId}::${item.eventId}`;
    const list = byComposite.get(key) ?? [];
    list.push(item);
    byComposite.set(key, list);

    const evSet = eventsByMemoryId.get(item.memoryId) ?? new Set<string>();
    evSet.add(item.eventId);
    eventsByMemoryId.set(item.memoryId, evSet);
  }

  const exactDuplicateEvents: Array<{ key: string; files: string[] }> = [];
  for (const [key, list] of byComposite.entries()) {
    if (list.length > 1) {
      exactDuplicateEvents.push({ key, files: list.map((x) => x.sourceFile) });
    }
  }

  const distinctEventsSharingMemoryId: Array<{ memoryId: string; eventIds: string[] }> = [];
  for (const [memoryId, evSet] of eventsByMemoryId.entries()) {
    if (evSet.size > 1) {
      distinctEventsSharingMemoryId.push({ memoryId, eventIds: Array.from(evSet) });
    }
  }

  return {
    totalInputRecords: items.length,
    preservedOriginalCount: items.length, // Preserve ALL original records (never silently remove)
    uniqueCompositeKeys: byComposite.size,
    exactDuplicateEvents,
    distinctEventsSharingMemoryId,
    reconciliationStatus: {
      RUN096_DUPLICATES: "IDENTIFIED",
      ORIGINAL_RECORDS: "PRESERVED",
      RUN097_CORRECTION: "NOT_APPLIED",
    },
    auditSummary: `DEDUP_KEY=MEMORY_ID+EVENT_ID | Input=${items.length} (Preserved=${items.length}) | ExactDups=${exactDuplicateEvents.length} | SharedMemoryIdDistinctEvents=${distinctEventsSharingMemoryId.length} (Never Merged)`,
  };
}

// ---------- Section 7: Repository-to-Room Memory Policy ----------
export const RUN097A_ROOM_POLICIES = [
  {
    room: "MASTER_MEMORY_ROOM",
    repository: "ekadonis-api",
    memoryRole: "CANONICAL",
    policy: "CENTRAL_REFERENCE",
  },
  {
    room: "CONTROL_ROOM",
    repository: "Umbilical-Nexus-Control-Plane",
    memoryRole: "CONTROL_AND_AGENT_EVENTS",
    policy: "REFERENCE_CANONICAL_MEMORY",
  },
  {
    room: "CANCER_SIMULATION_ROOM",
    repository: "Cancer",
    memoryRole: "SIMULATION_DOMAIN_EVENTS",
    policy: "DOMAIN_MEMORY_ONLY",
  },
  {
    room: "SIMULATION_REFERENCE_ROOM",
    repository: "Era-Cancer",
    memoryRole: "UPSTREAM_POINTER",
    policy: "REFERENCE_ONLY",
  },
  {
    room: "INTEGRATION_ROOM",
    repository: "Update-Hub",
    memoryRole: "CONNECTOR_AND_REPOSITORY_REGISTRY",
    policy: "REFERENCE_CANONICAL_MEMORY",
  },
  {
    room: "TIME_CELL_ROOM",
    repository: "Nebula-Time-Cell",
    memoryRole: "TIME_AND_SEQUENCE_INTERFACE",
    policy: "REFERENCE_CANONICAL_MEMORY",
  },
  {
    room: "BIOLOGICAL_REFERENCE_ROOM",
    repository: "Hematopoiesis-Biological-Reference-Plane-NS-TC-000001",
    memoryRole: "RESEARCH_REFERENCE",
    policy: "DOMAIN_REFERENCE_ONLY",
  },
] as const;

// ---------- Section 8: Woranuch Agent & Public Person Separation ----------
export const RUN097A_PERSON_AGENT_SEPARATION = {
  agentId: "NEBULA-AGENT-WORANUCH-000001",
  agentRole: "RESEARCH_AGENT",
  agentStatus: "PROPOSED_NOT_DEPLOYED",
  publicPersonReferenceId: "NEBULA-PERSON-REF-WORANUCH-000001",
  aiAgentAndPublicPersonAreDistinct: true,
  personalDataMinimization: "ENABLED",
  publicSourceProvenanceRequired: true,
  privateDataCollection: "DISABLED",
  endorsementClaim: "DISABLED",
} as const;

export function evaluatePersonAgentSeparationGuard(input: {
  claimsRealPersonOperatesOrEndorses: boolean;
  includesPrivatePersonalData: boolean;
  copiesFullPersonalMemoryToSatelliteRepo: boolean;
}): { compliant: boolean; reason: string } {
  if (input.claimsRealPersonOperatesOrEndorses) {
    return {
      compliant: false,
      reason: "BLOCKED: ENDORSEMENT_CLAIM=DISABLED — never imply the real person operates, endorses, or participates in NEBULA.",
    };
  }
  if (input.includesPrivatePersonalData) {
    return {
      compliant: false,
      reason: "BLOCKED: PRIVATE_DATA_COLLECTION=DISABLED & PERSONAL_DATA_MINIMIZATION=ENABLED.",
    };
  }
  if (input.copiesFullPersonalMemoryToSatelliteRepo) {
    return {
      compliant: false,
      reason: "BLOCKED: Room Policy forbids copying complete personal memory into every repository.",
    };
  }
  return {
    compliant: true,
    reason: "COMPLIANT: AI Agent (NEBULA-AGENT-WORANUCH-000001) strictly separated from Public Reference (NEBULA-PERSON-REF-WORANUCH-000001).",
  };
}

// ---------- Section 9: Cancer Simulation Memory Boundary ----------
export const RUN097A_CANCER_BOUNDARY = {
  extractId: "NEBULA-CC-EX-000001",
  sourceModule: "CANCER_CELL_PROPAGATION",
  cellType: "SYNTHETIC_TUMOR_LIKE_AGENT",
  mode: "DIGITAL_SIMULATION_ONLY",
  initialCells: 1,
  generations: 5,
  maxCells: 128,
  spatialModel: "ABSTRACT_GRID",
  growthModel: "SYNTHETIC",
  deathModel: "OPTIONAL",
  containment: "ENABLED",
  safety: {
    BIOLOGICAL_ACTION: "DISABLED",
    WET_LAB_OPERATION: "DISABLED",
    BIOLOGICAL_RELEASE: "DISABLED",
    NETWORK_ACCESS: "DISABLED",
    EXTERNAL_WRITE: "DISABLED",
    STOP_ON_LIMIT: true,
  },
} as const;

export const RUN097A_CANCER_COMMANDS = [
  "CELL.INIT",
  "CELL.DIVIDE",
  "CELL.COUNT",
  "CELL.GROWTH_REPORT",
  "CELL.SPREAD_SIMULATE",
  "CELL.DEATH_SIMULATE",
  "CELL.CONTAIN",
  "CELL.STOP",
  "CELL.EXPORT_JSON",
] as const;

export type CancerBoundaryCommand = (typeof RUN097A_CANCER_COMMANDS)[number];

export interface CancerBoundaryState {
  masterTimeCellCount: 1; // Invariant: ALWAYS 1
  syntheticPopulation: number;
  generation: number;
  contained: boolean;
  stopped: boolean;
  lastCommand: CancerBoundaryCommand;
  note: string;
}

export function createInitialCancerBoundaryState(): CancerBoundaryState {
  return {
    masterTimeCellCount: 1,
    syntheticPopulation: RUN097A_CANCER_BOUNDARY.initialCells,
    generation: 0,
    contained: true,
    stopped: false,
    lastCommand: "CELL.INIT",
    note: "Initialized EXTRACT_ID=NEBULA-CC-EX-000001 (DIGITAL_SIMULATION_ONLY). Master Time Cell CELL_COUNT remains 1.",
  };
}

export function stepCancerSimulationSandbox(
  state: CancerBoundaryState,
  command: CancerBoundaryCommand
): CancerBoundaryState {
  if (command === "CELL.INIT") {
    return createInitialCancerBoundaryState();
  }
  if (command === "CELL.STOP") {
    return {
      ...state,
      masterTimeCellCount: 1,
      stopped: true,
      lastCommand: command,
      note: "Simulation halted by CELL.STOP. Master Time Cell CELL_COUNT=1 untouched.",
    };
  }
  if (command === "CELL.CONTAIN") {
    return {
      ...state,
      masterTimeCellCount: 1,
      contained: true,
      lastCommand: command,
      note: `CONTAINMENT=ENABLED on ABSTRACT_GRID (Pop=${state.syntheticPopulation}/${RUN097A_CANCER_BOUNDARY.maxCells}).`,
    };
  }
  if (state.stopped) {
    return {
      ...state,
      masterTimeCellCount: 1,
      lastCommand: command,
      note: "Simulation is stopped. Run CELL.INIT to reset.",
    };
  }
  if (command === "CELL.DIVIDE" || command === "CELL.SPREAD_SIMULATE") {
    const nextGen = Math.min(state.generation + 1, RUN097A_CANCER_BOUNDARY.generations);
    const doubled = Math.min(state.syntheticPopulation * 2, RUN097A_CANCER_BOUNDARY.maxCells);
    const hitLimit = doubled >= RUN097A_CANCER_BOUNDARY.maxCells || nextGen >= RUN097A_CANCER_BOUNDARY.generations;
    return {
      ...state,
      masterTimeCellCount: 1,
      syntheticPopulation: doubled,
      generation: nextGen,
      stopped: hitLimit && RUN097A_CANCER_BOUNDARY.safety.STOP_ON_LIMIT,
      lastCommand: command,
      note: `${command}: Gen=${nextGen}/${RUN097A_CANCER_BOUNDARY.generations}, SyntheticPop=${doubled}/${RUN097A_CANCER_BOUNDARY.maxCells}${hitLimit ? " [STOP_ON_LIMIT]" : ""} | Master CELL_COUNT=1.`,
    };
  }
  if (command === "CELL.DEATH_SIMULATE") {
    const reduced = Math.max(1, Math.floor(state.syntheticPopulation / 2));
    return {
      ...state,
      masterTimeCellCount: 1,
      syntheticPopulation: reduced,
      lastCommand: command,
      note: `CELL.DEATH_SIMULATE (OPTIONAL): SyntheticPop=${reduced} | Master CELL_COUNT=1.`,
    };
  }
  return {
    ...state,
    masterTimeCellCount: 1,
    lastCommand: command,
    note: `${command}: SyntheticPop=${state.syntheticPopulation}, Gen=${state.generation}, Contained=${state.contained}, Master CELL_COUNT=1.`,
  };
}

// ---------- Section 10 & 11: Read-Only Approval Gate & Status ----------
export const RUN097A_FUTURE_APPROVAL_STEPS = [
  "1. Review this addendum.",
  "2. Confirm repository and path mapping.",
  "3. Approve the exact file list.",
  "4. Approve feature-branch creation.",
  "5. Create append-only addendum files.",
  "6. Run JSON validation and unit tests.",
  "7. Create Draft PRs for human review.",
  "8. Do not merge or deploy without separate approval.",
] as const;

export const RUN097A_STATUS = {
  DOCUMENT_STATUS: "DRAFT_FOR_REVIEW",
  SOURCE_READBACK: "COMPLETED_FOR_LISTED_FILES",
  DUPLICATE_MEMORY_IDS: "IDENTIFIED",
  METADATA_GAPS: "IDENTIFIED",
  CANONICAL_MEMORY: "RUN096",
  RUN097_A_FILE_CREATED: false,
  RUN097_A_GITHUB_WRITE: false,
  RUN097_A_PULL_REQUEST: false,
  STORAGE: "APPEND_ONLY",
  NO_FABRICATED_DATA: true,
  BIO_SIMULATION_ONLY: true,
} as const;

export type Run097AGatedAction =
  | "FILE_CREATION"
  | "BRANCH_CREATION"
  | "COMMIT"
  | "PULL_REQUEST"
  | "MERGE"
  | "DEPLOY"
  | "CONNECTOR_ACTIVATION"
  | "REWRITE_RUN096_MEMORY"
  | "READ_ONLY_AUDIT"
  | "LOG_RECONCILIATION_EVENT"
  | "EXPORT_REVIEW_ADDENDUM";

export function evaluateRun097AGate(action: Run097AGatedAction): {
  action: Run097AGatedAction;
  allowed: boolean;
  policyFlag: string;
  reason: string;
} {
  switch (action) {
    case "FILE_CREATION":
    case "BRANCH_CREATION":
    case "COMMIT":
    case "PULL_REQUEST":
    case "MERGE":
    case "DEPLOY":
    case "CONNECTOR_ACTIVATION":
      return {
        action,
        allowed: false,
        policyFlag: `${action}=DISABLED | EXECUTION_MODE=READ_ONLY`,
        reason: `BLOCKED: ${action} is DISABLED during READ_ONLY reconciliation (RUN097-A DRAFT_FOR_REVIEW).`,
      };
    case "REWRITE_RUN096_MEMORY":
      return {
        action,
        allowed: false,
        policyFlag: "IMMUTABLE_HISTORY=TRUE | REWRITE_EXISTING_MEMORY=FALSE",
        reason: "BLOCKED: Original RUN087 and RUN096 memory records are immutable and must never be rewritten.",
      };
    case "READ_ONLY_AUDIT":
    case "LOG_RECONCILIATION_EVENT":
    case "EXPORT_REVIEW_ADDENDUM":
      return {
        action,
        allowed: true,
        policyFlag: "READ_ONLY_RECONCILIATION=ENABLED | APPEND_ONLY",
        reason: `PERMITTED: ${action} operates strictly in local append-only READ_ONLY mode.`,
      };
  }
}

// ---------- Append-Only SHA-256 Ledger (DUPLICATE_CHECK=ENABLED) ----------
export interface Run097ALedgerEntry {
  seq: number;
  dedupKey: string;
  documentId: "NS-TC-000001-RUN097-A";
  category: "CANONICAL" | "DUPLICATE_FINDING" | "METADATA_GAP" | "ROOM_POLICY" | "CANCER_BOUNDARY" | "REVIEW_NOTE";
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface Run097AExportSummary {
  documentId: string;
  masterBoard: string;
  currentRun: string;
  parentRun: string;
  sourceRun: string;
  status: string;
  executionMode: string;
  canonicalMemoryId: string;
  duplicateAffectedFilesCount: number;
  metadataGapsCount: number;
  roomsCount: number;
  cancerMaxCells: number;
  masterCellCount: number;
  githubWrite: string;
  fileCreated: boolean;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildRun097APayload(e: Omit<Run097ALedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    documentId: e.documentId,
    category: e.category,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialRun097ALedger(): Run097ALedgerEntry[] {
  const b1: Omit<Run097ALedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "RUN097A:CANONICAL_MEMORY_RUN096",
    documentId: "NS-TC-000001-RUN097-A",
    category: "CANONICAL",
    summary:
      "Canonical Memory anchored: NS-TC-000001-MEMORY-RUN096 (ekadonis-api/NEBULA/MEMORY/NS-TC-000001_CONTINUITY_MEMORY_RUN096.json); IMMUTABLE_HISTORY=TRUE, CELL_COUNT=1.",
    recordedAtUtc: "2026-12-13T04:05:00.000Z",
    prevHash: "GENESIS_NS_TC_000001_RUN097A",
  };
  const h1 = sha256Hex(buildRun097APayload(b1));

  const b2: Omit<Run097ALedgerEntry, "hash"> = {
    seq: 2,
    dedupKey: "RUN097A:FINDING_6_DUPLICATE_MEMORY_IDS",
    documentId: "NS-TC-000001-RUN097-A",
    category: "DUPLICATE_FINDING",
    summary:
      "Identified 6 JSON files with duplicate Memory ID entries in history arrays across ekadonis-api, Cancer, Era-Cancer, Umbilical-Nexus-Control-Plane; RUN096 records preserved.",
    recordedAtUtc: "2026-12-13T04:07:00.000Z",
    prevHash: h1,
  };
  const h2 = sha256Hex(buildRun097APayload(b2));

  const b3: Omit<Run097ALedgerEntry, "hash"> = {
    seq: 3,
    dedupKey: "RUN097A:READ_ONLY_DRAFT_AND_7_ROOMS",
    documentId: "NS-TC-000001-RUN097-A",
    category: "ROOM_POLICY",
    summary:
      "7 repository-to-room memory policies + Woranuch Agent/Person separation + Cancer NEBULA-CC-EX-000001 boundary (MAX=128 != Master CELL_COUNT=1); GITHUB_WRITE=DISABLED.",
    recordedAtUtc: "2026-12-13T04:09:00.000Z",
    prevHash: h2,
  };
  const h3 = sha256Hex(buildRun097APayload(b3));

  return [
    { ...b1, hash: h1 },
    { ...b2, hash: h2 },
    { ...b3, hash: h3 },
  ];
}

export function appendRun097ALedgerEntry(
  ledger: readonly Run097ALedgerEntry[],
  input: {
    category: Run097ALedgerEntry["category"];
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): { appended: boolean; duplicateBlocked: boolean; reason: string; ledger: Run097ALedgerEntry[] } {
  const cleanSummary = input.summary.trim();
  if (!cleanSummary) {
    return {
      appended: false,
      duplicateBlocked: false,
      reason: "Summary cannot be empty.",
      ledger: [...ledger],
    };
  }
  const dedupKey = input.dedupKey?.trim() || `${input.category}:${cleanSummary.toUpperCase()}`;
  const isDup = ledger.some(
    (item) => item.dedupKey === dedupKey || (item.category === input.category && item.summary === cleanSummary)
  );
  if (isDup) {
    return {
      appended: false,
      duplicateBlocked: true,
      reason: `DUPLICATE_CHECK=ENABLED: Blocked duplicate RUN097-A entry (${dedupKey}).`,
      ledger: [...ledger],
    };
  }

  const prev = ledger[ledger.length - 1];
  const seq = (prev?.seq ?? 0) + 1;
  const now = input.nowDate ?? new Date();
  const base: Omit<Run097ALedgerEntry, "hash"> = {
    seq,
    dedupKey,
    documentId: "NS-TC-000001-RUN097-A",
    category: input.category,
    summary: cleanSummary,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_RUN097A",
  };
  const hash = sha256Hex(buildRun097APayload(base));
  return {
    appended: true,
    duplicateBlocked: false,
    reason: `Appended seq #${seq} (${dedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifyRun097ALedger(
  ledger: readonly Run097ALedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty RUN097-A ledger." };
  }
  const keys = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (keys.has(e.dedupKey)) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Duplicate key at seq ${e.seq}.` };
    }
    keys.add(e.dedupKey);
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_RUN097A") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash." };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}.` };
    }
    const expected = sha256Hex(
      buildRun097APayload({
        seq: e.seq,
        dedupKey: e.dedupKey,
        documentId: e.documentId,
        category: e.category,
        summary: e.summary,
        recordedAtUtc: e.recordedAtUtc,
        prevHash: e.prevHash,
      })
    );
    if (e.hash !== expected) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Hash mismatch at seq ${e.seq}.` };
    }
  }
  return { valid: true, totalEntries: ledger.length, headHash: ledger[ledger.length - 1].hash };
}

export function loadRun097ALedger(): Run097ALedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialRun097ALedger();
    const raw = localStorage.getItem(RUN097A_STORAGE_KEY);
    if (!raw) return createInitialRun097ALedger();
    const parsed = JSON.parse(raw) as Run097ALedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createInitialRun097ALedger();
    return verifyRun097ALedger(parsed).valid ? parsed : createInitialRun097ALedger();
  } catch {
    return createInitialRun097ALedger();
  }
}

export function saveRun097ALedger(ledger: readonly Run097ALedgerEntry[]): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(RUN097A_STORAGE_KEY, JSON.stringify(ledger));
    }
  } catch {
    // ignore
  }
}

export function summarizeRun097AForExport(
  ledger: readonly Run097ALedgerEntry[]
): Run097AExportSummary {
  const verify = verifyRun097ALedger(ledger);
  return {
    documentId: RUN097A_METADATA.documentId,
    masterBoard: RUN097A_METADATA.masterBoard,
    currentRun: RUN097A_METADATA.currentRun,
    parentRun: RUN097A_METADATA.parentRun,
    sourceRun: RUN097A_METADATA.sourceRun,
    status: RUN097A_METADATA.status,
    executionMode: RUN097A_METADATA.executionMode,
    canonicalMemoryId: RUN097A_CANONICAL_MEMORY.memoryId,
    duplicateAffectedFilesCount: RUN097A_DUPLICATE_AFFECTED_FILES.length,
    metadataGapsCount: RUN097A_METADATA_GAPS.length,
    roomsCount: RUN097A_ROOM_POLICIES.length,
    cancerMaxCells: RUN097A_CANCER_BOUNDARY.maxCells,
    masterCellCount: RUN097A_CANONICAL_MEMORY.cellCount,
    githubWrite: RUN097A_METADATA.writeLocks.GITHUB_WRITE,
    fileCreated: RUN097A_STATUS.RUN097_A_FILE_CREATED,
    totalEntries: verify.totalEntries,
    valid: verify.valid,
    headHash: verify.headHash,
  };
}

export function readPersistedRun097AExportSummary(): Run097AExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(RUN097A_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Run097ALedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return summarizeRun097AForExport(parsed);
  } catch {
    return null;
  }
}

export function buildRun097ASe33Frame(
  ledger: readonly Run097ALedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const summary = summarizeRun097AForExport(ledger);
  const payload = JSON.stringify({
    doc: summary.documentId,
    mem: summary.canonicalMemoryId,
    mode: summary.executionMode,
    dups: summary.duplicateAffectedFilesCount,
    rooms: summary.roomsCount,
    head: summary.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_RUN097A_RECONCILIATION");
}

export function runAllRun097ASelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Metadata, Canonical Memory & Findings counts
  checks.push({
    id: "R97A_01_CANONICAL_AND_FINDINGS",
    label: "RUN097-A identity, canonical RUN096 memory, 6 duplicate files & 2 metadata gaps intact",
    passed:
      RUN097A_METADATA.documentId === "NS-TC-000001-RUN097-A" &&
      RUN097A_CANONICAL_MEMORY.memoryId === "NS-TC-000001-MEMORY-RUN096" &&
      RUN097A_DUPLICATE_AFFECTED_FILES.length === 6 &&
      RUN097A_METADATA_GAPS.length === 2 &&
      RUN097A_SOURCE_METRICS.run096.jsonFilesParsed === 8,
    detail: `dupFiles=${RUN097A_DUPLICATE_AFFECTED_FILES.length}, gaps=${RUN097A_METADATA_GAPS.length}`,
  });

  // 2. File-Level Memory Contract validation (15 fields + hash parity)
  const sampleBytes = '{"memory":"NS-TC-000001-MEMORY-RUN096"}';
  const validContract = validateFileMemoryContract(
    {
      MASTER_BOARD: "NS-TC-000001",
      CELL_ID: "NS-TC-000001",
      CURRENT_RUN: "RUN097",
      EVENT_ID: "EVT-RUN097-001",
      SEQUENCE: 1,
      TIMESTAMP_UTC: "2026-12-13T04:11:39.000Z",
      REPOSITORY: "EkaDo-Ekasit/ekadonis-api",
      FILE_PATH: "NEBULA/MEMORY/NS-TC-000001_CONTINUITY_MEMORY_RUN096.json",
      MEMORY_ID: "NS-TC-000001-MEMORY-RUN096",
      MEMORY_ROLE: "CANONICAL",
      SOURCE_PROVENANCE: "RUN096_CONTINUITY_ARTIFACT",
      CONTENT_HASH: sha256Hex(sampleBytes),
      STORAGE: "APPEND_ONLY",
      NO_FABRICATED_DATA: true,
      BIO_SIMULATION_ONLY: true,
    },
    sampleBytes
  );
  const badContract = validateFileMemoryContract({
    MASTER_BOARD: "NS-TC-000001",
    MEMORY_ID: "PLACEHOLDER",
    NO_FABRICATED_DATA: false,
  });
  checks.push({
    id: "R97A_02_FILE_CONTRACT_15_FIELDS",
    label: "15-field File-Level Memory Contract accepts real SHA-256 bytes and rejects placeholders",
    passed: validContract.valid && !badContract.valid && badContract.missingFields.length > 0,
    detail: `valid=${validContract.valid}, rejectedBad=${!badContract.valid}`,
  });

  // 3. Deduplication Contract preserves original records & distinguishes shared MEMORY_ID events
  const dedupAudit = auditMemoryHistoryDeduplication([
    {
      memoryId: "NS-TC-000001-MEMORY-RUN096",
      eventId: "EVT-01",
      contentHash: "aaa",
      sourceFile: "ekadonis-api/NEBULA/RUN096_INTEGRATION_MAP.json",
      summary: "Integration map event",
    },
    {
      memoryId: "NS-TC-000001-MEMORY-RUN096",
      eventId: "EVT-01",
      contentHash: "aaa",
      sourceFile: "ekadonis-api/NEBULA/RUN096_INTEGRATION_MAP.json#history[1]",
      summary: "Duplicate entry in array",
    },
    {
      memoryId: "NS-TC-000001-MEMORY-RUN096",
      eventId: "EVT-02",
      contentHash: "bbb",
      sourceFile: "Cancer/simulation/cancer-cell-propagation/RUN096/PUBLIC_PROFILE_REFERENCE.json",
      summary: "Distinct event sharing canonical memoryId",
    },
  ]);
  checks.push({
    id: "R97A_03_DEDUP_PRESERVES_ORIGINALS",
    label: "Deduplication distinguishes exact duplicates vs shared MEMORY_ID without erasing history",
    passed:
      dedupAudit.preservedOriginalCount === 3 &&
      dedupAudit.exactDuplicateEvents.length === 1 &&
      dedupAudit.distinctEventsSharingMemoryId.length === 1 &&
      dedupAudit.reconciliationStatus.RUN097_CORRECTION === "NOT_APPLIED",
    detail: `preserved=${dedupAudit.preservedOriginalCount}, exactDups=${dedupAudit.exactDuplicateEvents.length}`,
  });

  // 4. Room policies (7) + Woranuch Agent/Person separation
  const sepOk = evaluatePersonAgentSeparationGuard({
    claimsRealPersonOperatesOrEndorses: false,
    includesPrivatePersonalData: false,
    copiesFullPersonalMemoryToSatelliteRepo: false,
  });
  const sepBlocked = evaluatePersonAgentSeparationGuard({
    claimsRealPersonOperatesOrEndorses: true,
    includesPrivatePersonalData: false,
    copiesFullPersonalMemoryToSatelliteRepo: false,
  });
  checks.push({
    id: "R97A_04_ROOMS_AND_PERSON_SEPARATION",
    label: "7 room policies & Woranuch Agent/Public Person separation enforced",
    passed:
      RUN097A_ROOM_POLICIES.length === 7 &&
      RUN097A_PERSON_AGENT_SEPARATION.aiAgentAndPublicPersonAreDistinct &&
      sepOk.compliant &&
      !sepBlocked.compliant,
    detail: `rooms=${RUN097A_ROOM_POLICIES.length}, sepBlocked=${!sepBlocked.compliant}`,
  });

  // 5. Cancer simulation boundary invariant (SyntheticPop<=128, Master CELL_COUNT=1)
  let cState = createInitialCancerBoundaryState();
  for (let g = 0; g < 8; g++) cState = stepCancerSimulationSandbox(cState, "CELL.DIVIDE");
  checks.push({
    id: "R97A_05_CANCER_BOUNDARY_INVARIANT",
    label: "Cancer sandbox stops at 5 gen (32 <= MAX_CELLS=128) and never alters Master CELL_COUNT=1",
    passed:
      cState.syntheticPopulation === 32 &&
      cState.syntheticPopulation <= RUN097A_CANCER_BOUNDARY.maxCells &&
      cState.generation === 5 &&
      cState.stopped &&
      cState.masterTimeCellCount === 1 &&
      RUN097A_CANCER_COMMANDS.length === 9,
    detail: `pop=${cState.syntheticPopulation}/${RUN097A_CANCER_BOUNDARY.maxCells}, gen=${cState.generation}, masterCell=${cState.masterTimeCellCount}`,
  });

  // 6. Read-only gates + Ledger + S.E.33 frame
  const blockedActions: Run097AGatedAction[] = [
    "FILE_CREATION",
    "BRANCH_CREATION",
    "COMMIT",
    "PULL_REQUEST",
    "MERGE",
    "DEPLOY",
    "CONNECTOR_ACTIVATION",
    "REWRITE_RUN096_MEMORY",
  ];
  const allBlocked = blockedActions.every((a) => !evaluateRun097AGate(a).allowed);
  const l0 = createInitialRun097ALedger();
  const dupLedger = appendRun097ALedgerEntry(l0, {
    category: "CANONICAL",
    dedupKey: "RUN097A:CANONICAL_MEMORY_RUN096",
    summary: "Duplicate canonical",
  });
  const frame = buildRun097ASe33Frame(l0, 9901n);
  checks.push({
    id: "R97A_06_READONLY_GATES_AND_SE33",
    label: "All 8 write/merge/rewrite actions blocked; ledger duplicate check & S.E.33 frame valid",
    passed:
      allBlocked &&
      !dupLedger.appended &&
      dupLedger.duplicateBlocked &&
      verifyRun097ALedger(l0).valid &&
      frame.isValid &&
      frame.header.magic === 0x33,
    detail: `blocked=${blockedActions.length}/8, frameValid=${frame.isValid}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
