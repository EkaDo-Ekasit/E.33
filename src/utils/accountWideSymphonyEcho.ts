import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import { OrganSystemId } from "./crossSystemBreeding";

// ============================================================================
// NEBULA N-001 :: ACCOUNT-WIDE SYMPHONY ECHO CAPSULE
// CAPSULE_ID: N001-ACCOUNT-WIDE-SYMPHONY-ECHO | DATE: 2026-12-09 | NO_VERSION
// ============================================================================
// GOVERNANCE: NO_BULK_MERGE | NO_BULK_DEPLOYMENT | NO_DEFAULT_BRANCH_WRITES |
//             NO_AUTOMATIC_FANOUT | UNKNOWN_SOURCE_HOLD | ADD_MORE_NEVER_ERASE |
//             VERIFY_BEFORE_INTEGRATION | SIMULATION_ONLY
// ============================================================================

export const SYMPHONY_LEDGER_STORAGE_KEY = "ekadonis_account_wide_symphony_echo_v1";

export const SYMPHONY_CAPSULE_SPEC = {
  capsuleId: "N001-ACCOUNT-WIDE-SYMPHONY-ECHO",
  project: "NEBULA N-001",
  date: "2026-12-09",
  version: "NO_VERSION",
  inventory: {
    discovered: 176,
    livePublic: 7,
    livePrivate: 169,
    archived: 0,
    inventorySetDelta: "HOLD" as const,
  },
  audit: {
    rootTreeSampleCurrent: 16,
    existingL2L3BatchEntries: 40,
    coverageCrosswalk: "PENDING" as const,
    fullAccountAudit: "NOT_COMPLETE" as const,
  },
  canonical: {
    repo: "EkaDo-Ekasit/ekadonis-api",
    branch: "n001-bridge-live",
  },
  controlPlane: {
    repo: "EkaDo-Ekasit/Update-Hub",
    branch: "account-wide-rollout-ledger-20261209",
    pr: 3,
    status: "DRAFT_OPEN_UNMERGED" as const,
  },
  governance: {
    noBulkMerge: true,
    noBulkDeployment: true,
    noDefaultBranchWrites: true,
    noAutomaticFanout: true,
    unknownSourceHold: true,
    addMoreNeverErase: true,
    verifyBeforeIntegration: true,
    simulationOnly: true,
  },
} as const;

export const SYMPHONY_SYSTEMS: ReadonlyArray<OrganSystemId> = [
  "HEART",
  "BRAIN",
  "KIDNEY",
  "LYMPHATIC",
] as const;

export interface DirectedBiologicalEdge {
  edgeId: string;
  source: OrganSystemId;
  target: OrganSystemId;
  pathwayLabel: string;
  evidenceStatus: "SIMULATION_ONLY" | "LITERATURE_INDEXED_UNVERIFIED" | "HOLD_UNKNOWN_SOURCE";
  reviewStatus: "PENDING" | "ACCEPTED_WITH_EVIDENCE" | "DISPUTED" | "HOLD_UNKNOWN_SOURCE";
}

export interface SupplementaryResearchSource {
  sourceId: string;
  title: string;
  targetAxes: string;
  identifierType: "DOI" | "PMID" | "PMCID" | "PROVISIONAL_SLOT";
  identifierValue: string;
  status: "REVIEW_PENDING" | "VERIFIED_METADATA_ONLY" | "HOLD_UNKNOWN_SOURCE";
}

export interface SymphonyNextAction {
  step: string;
  code: string;
  description: string;
  requiresVerification: boolean;
  status: "PENDING" | "IN_REVIEW" | "COMPLETED_WITH_EVIDENCE" | "BLOCKED_HOLD";
  evidenceNote: string;
}

export interface SymphonyAuditEvent {
  seq: number;
  eventId: string;
  actionType:
    | "GENESIS_ECHO"
    | "ACTION_PROGRESS"
    | "EDGE_REVIEW_UPDATE"
    | "SOURCE_ADDED"
    | "GOVERNANCE_BLOCK";
  summary: string;
  detail: string;
  timestampUtc: string;
  previousHash: string;
  eventHash: string;
}

export interface SymphonyState {
  inventoryReconciledCount: number;
  inventorySetDeltaStatus: "HOLD" | "RECONCILED_WITH_EVIDENCE";
  auditBatchesChecked: number;
  coverageCrosswalkStatus: "PENDING" | "PARTIAL_VERIFIED";
  fullAccountAuditStatus: "NOT_COMPLETE" | "COMPLETE_VERIFIED";
  edges: DirectedBiologicalEdge[];
  supplementarySources: SupplementaryResearchSource[];
  nextActions: SymphonyNextAction[];
  events: SymphonyAuditEvent[];
  blockedAttemptsCount: number;
}

export interface SymphonyExportSummary {
  capsuleId: string;
  project: string;
  date: string;
  discoveredRepos: number;
  livePublic: number;
  livePrivate: number;
  directedEdges: number;
  pendingReviews: number;
  supplementarySourcesCount: number;
  prNumber: number;
  prStatus: string;
  blockedAttemptsCount: number;
  headHash: string;
  valid: boolean;
}

export const DEFAULT_SYMPHONY_CAPSULE_BLOCK = `CAPSULE_ID: N001-ACCOUNT-WIDE-SYMPHONY-ECHO
PROJECT: NEBULA N-001
DATE: 2026-12-09
VERSION: NO_VERSION
INVENTORY: DISCOVERED=176 LIVE_PUBLIC=7 LIVE_PRIVATE=169 ARCHIVED=0 INVENTORY_SET_DELTA=HOLD
AUDIT: ROOT_TREE_SAMPLE_CURRENT=16 EXISTING_L2_L3_BATCH_ENTRIES=40 COVERAGE_CROSSWALK=PENDING FULL_ACCOUNT_AUDIT=NOT_COMPLETE
CANONICAL: EkaDo-Ekasit/ekadonis-api@n001-bridge-live
CONTROL_PLANE: EkaDo-Ekasit/Update-Hub@account-wide-rollout-ledger-20261209 PR#3 DRAFT_OPEN_UNMERGED
SYMPHONY: HEART | BRAIN | KIDNEY | LYMPHATIC (12_BIOLOGICAL_DIRECTED_EDGES | 12_RECIPROCAL_REVIEWS_PENDING | SIX_NEW_SUPPLEMENTARY_SOURCES)
GUARDS: NO_BULK_MERGE | NO_BULK_DEPLOYMENT | NO_DEFAULT_BRANCH_WRITES | NO_AUTOMATIC_FANOUT | UNKNOWN_SOURCE_HOLD | ADD_MORE_NEVER_ERASE | VERIFY_BEFORE_INTEGRATION | SIMULATION_ONLY`;

const EDGE_PATHWAY_LABELS: Record<string, string> = {
  "HEART->BRAIN": "Baroreceptor & vagal afferent autonomic signaling",
  "HEART->KIDNEY": "Renal perfusion pressure & ANP/BNP natriuretic signaling",
  "HEART->LYMPHATIC": "Thoracic duct venous return & interstitial fluid clearance",
  "BRAIN->HEART": "Sympathetic/parasympathetic cardiac chronotropic & inotropic drive",
  "BRAIN->KIDNEY": "Hypothalamic-neurohypophyseal (AVP) & renal sympathetic nerve axis",
  "BRAIN->LYMPHATIC": "Glymphatic-meningeal lymphatic clearance & neuroimmune efflux",
  "KIDNEY->HEART": "RAAS humoral load, electrolyte & extracellular volume feedback",
  "KIDNEY->BRAIN": "Osmoreceptor feedback, uremic toxin clearance & EPO signaling",
  "KIDNEY->LYMPHATIC": "Renal capsular/hilar lymphatic interstitial drainage",
  "LYMPHATIC->HEART": "Chyle & central venous preload return via subclavian junction",
  "LYMPHATIC->BRAIN": "Cervical lymph-node antigen surveillance & meningeal drainage",
  "LYMPHATIC->KIDNEY": "Perirenal immune trafficking & macromolecular balance",
};

export function create12DirectedBiologicalEdges(): DirectedBiologicalEdge[] {
  const edges: DirectedBiologicalEdge[] = [];
  let idx = 1;
  for (const source of SYMPHONY_SYSTEMS) {
    for (const target of SYMPHONY_SYSTEMS) {
      if (source === target) continue;
      const key = `${source}->${target}`;
      edges.push({
        edgeId: `EDGE-${String(idx).padStart(2, "0")}`,
        source,
        target,
        pathwayLabel: EDGE_PATHWAY_LABELS[key] ?? `${source} -> ${target} cross-system signaling`,
        evidenceStatus: "SIMULATION_ONLY",
        reviewStatus: "PENDING",
      });
      idx += 1;
    }
  }
  return edges;
}

export const INITIAL_SIX_SUPPLEMENTARY_SOURCES: ReadonlyArray<SupplementaryResearchSource> = [
  {
    sourceId: "SUP-01",
    title: "Heart-Brain Neurocardiac Autonomic Coupling Metadata Slot",
    targetAxes: "HEART <-> BRAIN",
    identifierType: "PROVISIONAL_SLOT",
    identifierValue: "VERIFY_DOI_OR_PMID_REQUIRED",
    status: "REVIEW_PENDING",
  },
  {
    sourceId: "SUP-02",
    title: "Cardio-Renal Hemodynamic & RAAS Axis Metadata Slot",
    targetAxes: "HEART <-> KIDNEY",
    identifierType: "PROVISIONAL_SLOT",
    identifierValue: "VERIFY_DOI_OR_PMID_REQUIRED",
    status: "REVIEW_PENDING",
  },
  {
    sourceId: "SUP-03",
    title: "Cardiac-Lymphatic Interstitial Fluid Clearance Metadata Slot",
    targetAxes: "HEART <-> LYMPHATIC",
    identifierType: "PROVISIONAL_SLOT",
    identifierValue: "VERIFY_DOI_OR_PMID_REQUIRED",
    status: "REVIEW_PENDING",
  },
  {
    sourceId: "SUP-04",
    title: "Brain-Kidney Sympathetic & Osmoregulatory Axis Metadata Slot",
    targetAxes: "BRAIN <-> KIDNEY",
    identifierType: "PROVISIONAL_SLOT",
    identifierValue: "VERIFY_DOI_OR_PMID_REQUIRED",
    status: "REVIEW_PENDING",
  },
  {
    sourceId: "SUP-05",
    title: "Meningeal Lymphatic-Glymphatic Drainage Axis Metadata Slot",
    targetAxes: "BRAIN <-> LYMPHATIC",
    identifierType: "PROVISIONAL_SLOT",
    identifierValue: "VERIFY_DOI_OR_PMID_REQUIRED",
    status: "REVIEW_PENDING",
  },
  {
    sourceId: "SUP-06",
    title: "Renal-Lymphatic Microvascular Drainage Axis Metadata Slot",
    targetAxes: "KIDNEY <-> LYMPHATIC",
    identifierType: "PROVISIONAL_SLOT",
    identifierValue: "VERIFY_DOI_OR_PMID_REQUIRED",
    status: "REVIEW_PENDING",
  },
];

export const INITIAL_EIGHT_NEXT_ACTIONS: ReadonlyArray<SymphonyNextAction> = [
  {
    step: "01",
    code: "RECONCILE_INVENTORY_SET",
    description: "Reconcile 176 discovered repos (7 live public / 169 live private / 0 archived) & resolve INVENTORY_SET_DELTA=HOLD.",
    requiresVerification: true,
    status: "PENDING",
    evidenceNote: "",
  },
  {
    step: "02",
    code: "RECONCILE_ALL_AUDIT_BATCHES",
    description: "Reconcile 16 root tree samples & 40 existing L2/L3 batch entries into unified COVERAGE_CROSSWALK.",
    requiresVerification: true,
    status: "PENDING",
    evidenceNote: "",
  },
  {
    step: "03",
    code: "INSPECT_REMAINING_REPOSITORIES",
    description: "Inspect remaining repositories beyond current 16-repo root sample (read-only audit).",
    requiresVerification: true,
    status: "PENDING",
    evidenceNote: "",
  },
  {
    step: "04",
    code: "REVIEW_SOURCE_AND_DEPENDENCIES",
    description: "Review source manifests, lockfiles & six supplementary research references (no unverified external sync).",
    requiresVerification: true,
    status: "PENDING",
    evidenceNote: "",
  },
  {
    step: "05",
    code: "REVIEW_WORKFLOWS_AND_SECURITY",
    description: "Audit GitHub Actions workflows, branch protections & secret boundaries without triggering CI fanout.",
    requiresVerification: true,
    status: "PENDING",
    evidenceNote: "",
  },
  {
    step: "06",
    code: "PUBLIC_AND_AUTHORIZED_PRIVATE_BOARD_REVIEW",
    description: "Complete reciprocal review across public canonical (n001-bridge-live) & authorized private boards (PR #3).",
    requiresVerification: true,
    status: "PENDING",
    evidenceNote: "",
  },
  {
    step: "07",
    code: "PROJECT_SPECIFIC_SYNTHESIS",
    description: "Synthesize verified NEBULA N-001 cross-organ findings into append-only audit snapshot.",
    requiresVerification: true,
    status: "PENDING",
    evidenceNote: "",
  },
  {
    step: "08",
    code: "DRAFT_BRANCH_AND_HUMAN_REVIEW",
    description: "Prepare non-default draft PR updates ONLY; default branch writes, bulk merges, and bulk deployments remain blocked.",
    requiresVerification: true,
    status: "PENDING",
    evidenceNote: "",
  },
];

function computeEventHash(
  seq: number,
  eventId: string,
  actionType: SymphonyAuditEvent["actionType"],
  summary: string,
  detail: string,
  timestampUtc: string,
  previousHash: string
): string {
  return sha256Hex(
    JSON.stringify({
      seq,
      eventId,
      actionType,
      summary,
      detail,
      timestampUtc,
      previousHash,
    })
  );
}

export function createInitialSymphonyState(): SymphonyState {
  const ts = "2026-12-09T00:00:00.000Z";
  const genesisHash = computeEventHash(
    1,
    "SYM-EVT-0001",
    "GENESIS_ECHO",
    "NEBULA N-001 Account-Wide Symphony Echo Initialized",
    "DISCOVERED=176 (PUBLIC=7, PRIVATE=169, ARCHIVED=0) | 12_BIOLOGICAL_DIRECTED_EDGES | PR#3 DRAFT_OPEN_UNMERGED",
    ts,
    "GENESIS"
  );
  return {
    inventoryReconciledCount: SYMPHONY_CAPSULE_SPEC.audit.rootTreeSampleCurrent,
    inventorySetDeltaStatus: "HOLD",
    auditBatchesChecked: SYMPHONY_CAPSULE_SPEC.audit.existingL2L3BatchEntries,
    coverageCrosswalkStatus: "PENDING",
    fullAccountAuditStatus: "NOT_COMPLETE",
    edges: create12DirectedBiologicalEdges(),
    supplementarySources: INITIAL_SIX_SUPPLEMENTARY_SOURCES.map((s) => ({ ...s })),
    nextActions: INITIAL_EIGHT_NEXT_ACTIONS.map((a) => ({ ...a })),
    events: [
      {
        seq: 1,
        eventId: "SYM-EVT-0001",
        actionType: "GENESIS_ECHO",
        summary: "NEBULA N-001 Account-Wide Symphony Echo Initialized",
        detail:
          "DISCOVERED=176 (PUBLIC=7, PRIVATE=169, ARCHIVED=0) | 12_BIOLOGICAL_DIRECTED_EDGES | PR#3 DRAFT_OPEN_UNMERGED",
        timestampUtc: ts,
        previousHash: "GENESIS",
        eventHash: genesisHash,
      },
    ],
    blockedAttemptsCount: 0,
  };
}

export function parseSymphonyCapsuleBlock(text: string): {
  valid: boolean;
  missingTokens: string[];
  reason?: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: false, missingTokens: ["EMPTY_CAPSULE"], reason: "UNKNOWN_SOURCE_HOLD: empty input" };
  }
  const required = [
    "N001-ACCOUNT-WIDE-SYMPHONY-ECHO",
    "NEBULA N-001",
    "NO_VERSION",
    "NO_BULK_MERGE",
    "NO_BULK_DEPLOYMENT",
    "NO_DEFAULT_BRANCH_WRITES",
    "NO_AUTOMATIC_FANOUT",
    "UNKNOWN_SOURCE_HOLD",
    "SIMULATION_ONLY",
  ];
  const missingTokens = required.filter((tok) => !trimmed.includes(tok));
  if (missingTokens.length > 0) {
    return {
      valid: false,
      missingTokens,
      reason: `FAIL-CLOSED HOLD: missing required tokens (${missingTokens.join(", ")})`,
    };
  }
  return { valid: true, missingTokens: [] };
}

export function verifySymphonyLedger(events: SymphonyAuditEvent[]): {
  valid: boolean;
  failedSeq: number | null;
} {
  if (!Array.isArray(events) || events.length === 0) {
    return { valid: false, failedSeq: 0 };
  }
  let expectedPrev = "GENESIS";
  for (const ev of events) {
    if (ev.previousHash !== expectedPrev) {
      return { valid: false, failedSeq: ev.seq };
    }
    const recomputed = computeEventHash(
      ev.seq,
      ev.eventId,
      ev.actionType,
      ev.summary,
      ev.detail,
      ev.timestampUtc,
      ev.previousHash
    );
    if (recomputed !== ev.eventHash) {
      return { valid: false, failedSeq: ev.seq };
    }
    expectedPrev = ev.eventHash;
  }
  return { valid: true, failedSeq: null };
}

function appendSymphonyEvent(
  state: SymphonyState,
  actionType: SymphonyAuditEvent["actionType"],
  summary: string,
  detail: string
): SymphonyAuditEvent[] {
  const head = state.events[state.events.length - 1];
  const nextSeq = (head?.seq ?? 0) + 1;
  const previousHash = head?.eventHash ?? "GENESIS";
  const timestampUtc = new Date().toISOString();
  const eventId = `SYM-EVT-${String(nextSeq).padStart(4, "0")}`;
  const eventHash = computeEventHash(
    nextSeq,
    eventId,
    actionType,
    summary,
    detail,
    timestampUtc,
    previousHash
  );
  return [
    ...state.events,
    {
      seq: nextSeq,
      eventId,
      actionType,
      summary,
      detail,
      timestampUtc,
      previousHash,
      eventHash,
    },
  ];
}

export type RestrictedOperation =
  | "BULK_MERGE"
  | "BULK_DEPLOYMENT"
  | "DEFAULT_BRANCH_WRITE"
  | "AUTOMATIC_FANOUT";

export function evaluateRestrictedOperation(
  state: SymphonyState,
  operation: RestrictedOperation,
  targetBranch: string = "main"
): { allowed: false; reason: string; nextState: SymphonyState } {
  const ruleMap: Record<RestrictedOperation, string> = {
    BULK_MERGE: "NO_BULK_MERGE enforced: PR #3 remains DRAFT_OPEN_UNMERGED.",
    BULK_DEPLOYMENT: "NO_BULK_DEPLOYMENT enforced: SIMULATION_ONLY runtime boundary.",
    DEFAULT_BRANCH_WRITE: `NO_DEFAULT_BRANCH_WRITES enforced: writes to '${targetBranch}' blocked (use draft branch '${SYMPHONY_CAPSULE_SPEC.controlPlane.branch}').`,
    AUTOMATIC_FANOUT: "NO_AUTOMATIC_FANOUT enforced: explicit human review required per repository.",
  };
  const reason = ruleMap[operation];
  const nextEvents = appendSymphonyEvent(
    state,
    "GOVERNANCE_BLOCK",
    `Blocked ${operation}`,
    reason
  );
  return {
    allowed: false,
    reason,
    nextState: {
      ...state,
      blockedAttemptsCount: state.blockedAttemptsCount + 1,
      events: nextEvents,
    },
  };
}

export function advanceNextAction(
  state: SymphonyState,
  stepCode: string,
  status: SymphonyNextAction["status"],
  evidenceNote: string
): { ok: boolean; reason?: string; nextState: SymphonyState } {
  if (status === "COMPLETED_WITH_EVIDENCE" && !evidenceNote.trim()) {
    return {
      ok: false,
      reason: "VERIFY_BEFORE_INTEGRATION: explicit verification evidence note is required.",
      nextState: state,
    };
  }
  const target = state.nextActions.find((a) => a.code === stepCode);
  if (!target) {
    return { ok: false, reason: `Unknown NEXT_ACTION code: ${stepCode}`, nextState: state };
  }
  const nextActions = state.nextActions.map((a) =>
    a.code === stepCode ? { ...a, status, evidenceNote: evidenceNote.trim() || a.evidenceNote } : a
  );
  let inventorySetDeltaStatus = state.inventorySetDeltaStatus;
  let coverageCrosswalkStatus = state.coverageCrosswalkStatus;
  if (stepCode === "01" || stepCode === "RECONCILE_INVENTORY_SET") {
    if (status === "COMPLETED_WITH_EVIDENCE") inventorySetDeltaStatus = "RECONCILED_WITH_EVIDENCE";
  }
  if (stepCode === "RECONCILE_ALL_AUDIT_BATCHES" && status === "COMPLETED_WITH_EVIDENCE") {
    coverageCrosswalkStatus = "PARTIAL_VERIFIED";
  }

  const nextEvents = appendSymphonyEvent(
    state,
    "ACTION_PROGRESS",
    `NEXT_ACTION ${target.step} ${stepCode} -> ${status}`,
    evidenceNote.trim() || "Status updated"
  );
  return {
    ok: true,
    nextState: {
      ...state,
      inventorySetDeltaStatus,
      coverageCrosswalkStatus,
      nextActions,
      events: nextEvents,
    },
  };
}

export function updateDirectedEdgeReview(
  state: SymphonyState,
  edgeId: string,
  reviewStatus: DirectedBiologicalEdge["reviewStatus"],
  evidenceNote: string
): { ok: boolean; reason?: string; nextState: SymphonyState } {
  if (reviewStatus === "ACCEPTED_WITH_EVIDENCE" && !evidenceNote.trim()) {
    return {
      ok: false,
      reason: "VERIFY_BEFORE_INTEGRATION: ACCEPTED_WITH_EVIDENCE requires an evidence note.",
      nextState: state,
    };
  }
  const edge = state.edges.find((e) => e.edgeId === edgeId);
  if (!edge) return { ok: false, reason: "Edge not found", nextState: state };

  const edges = state.edges.map((e) =>
    e.edgeId === edgeId ? { ...e, reviewStatus } : e
  );
  const nextEvents = appendSymphonyEvent(
    state,
    "EDGE_REVIEW_UPDATE",
    `${edgeId} (${edge.source}->${edge.target}) -> ${reviewStatus}`,
    evidenceNote.trim() || edge.pathwayLabel
  );
  return {
    ok: true,
    nextState: {
      ...state,
      edges,
      events: nextEvents,
    },
  };
}

export function appendSupplementarySource(
  state: SymphonyState,
  input: Omit<SupplementaryResearchSource, "status">
): { ok: boolean; reason?: string; nextState: SymphonyState } {
  if (
    !input.title.trim() ||
    !input.identifierValue.trim() ||
    input.identifierValue.trim().toUpperCase() === "UNKNOWN"
  ) {
    return {
      ok: false,
      reason: "UNKNOWN_SOURCE_HOLD: valid source title and non-UNKNOWN identifier required.",
      nextState: state,
    };
  }
  const hasRealRef =
    input.identifierType === "DOI" ||
    input.identifierType === "PMID" ||
    input.identifierType === "PMCID";
  const newSource: SupplementaryResearchSource = {
    ...input,
    sourceId: input.sourceId.trim() || `SUP-${String(state.supplementarySources.length + 1).padStart(2, "0")}`,
    status: hasRealRef ? "VERIFIED_METADATA_ONLY" : "REVIEW_PENDING",
  };
  const nextEvents = appendSymphonyEvent(
    state,
    "SOURCE_ADDED",
    `Appended ${newSource.sourceId} (${newSource.identifierType})`,
    `${newSource.title} [${newSource.identifierValue}]`
  );
  return {
    ok: true,
    nextState: {
      ...state,
      supplementarySources: [...state.supplementarySources, newSource],
      events: nextEvents,
    },
  };
}

export function loadSymphonyState(): SymphonyState {
  try {
    if (typeof localStorage === "undefined") return createInitialSymphonyState();
    const raw = localStorage.getItem(SYMPHONY_LEDGER_STORAGE_KEY);
    if (!raw) return createInitialSymphonyState();
    const parsed = JSON.parse(raw) as SymphonyState;
    return verifySymphonyLedger(parsed.events).valid ? parsed : createInitialSymphonyState();
  } catch {
    return createInitialSymphonyState();
  }
}

export function saveSymphonyState(state: SymphonyState): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifySymphonyLedger(state.events).valid) return false;
    localStorage.setItem(SYMPHONY_LEDGER_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function buildSymphonySe33Frame(state: SymphonyState, sequenceId: bigint): SE33FrameData {
  const head = state.events[state.events.length - 1];
  const payloadObj = {
    capsule: SYMPHONY_CAPSULE_SPEC.capsuleId,
    discovered: SYMPHONY_CAPSULE_SPEC.inventory.discovered,
    edges: state.edges.length,
    pendingReviews: state.edges.filter((e) => e.reviewStatus === "PENDING").length,
    pr: SYMPHONY_CAPSULE_SPEC.controlPlane.pr,
    prStatus: SYMPHONY_CAPSULE_SPEC.controlPlane.status,
    hashPrefix: head?.eventHash.slice(0, 16) ?? "GENESIS",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x06,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "N001_SYMPHONY_ECHO");
}

export function readPersistedSymphonyExportSummary(): SymphonyExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(SYMPHONY_LEDGER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SymphonyState;
    const check = verifySymphonyLedger(parsed.events);
    if (!check.valid) return null;
    const head = parsed.events[parsed.events.length - 1];
    return {
      capsuleId: SYMPHONY_CAPSULE_SPEC.capsuleId,
      project: SYMPHONY_CAPSULE_SPEC.project,
      date: SYMPHONY_CAPSULE_SPEC.date,
      discoveredRepos: SYMPHONY_CAPSULE_SPEC.inventory.discovered,
      livePublic: SYMPHONY_CAPSULE_SPEC.inventory.livePublic,
      livePrivate: SYMPHONY_CAPSULE_SPEC.inventory.livePrivate,
      directedEdges: parsed.edges.length,
      pendingReviews: parsed.edges.filter((e) => e.reviewStatus === "PENDING").length,
      supplementarySourcesCount: parsed.supplementarySources.length,
      prNumber: SYMPHONY_CAPSULE_SPEC.controlPlane.pr,
      prStatus: SYMPHONY_CAPSULE_SPEC.controlPlane.status,
      blockedAttemptsCount: parsed.blockedAttemptsCount,
      headHash: head?.eventHash ?? "GENESIS",
      valid: true,
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (8 Checks) ----------
export function runAllSymphonySelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  checks.push({
    id: 1,
    name: "Inventory Parity (176 = 7 Public + 169 Private + 0 Archived)",
    status:
      SYMPHONY_CAPSULE_SPEC.inventory.livePublic +
        SYMPHONY_CAPSULE_SPEC.inventory.livePrivate +
        SYMPHONY_CAPSULE_SPEC.inventory.archived ===
        SYMPHONY_CAPSULE_SPEC.inventory.discovered &&
      SYMPHONY_CAPSULE_SPEC.inventory.inventorySetDelta === "HOLD"
        ? "PASS"
        : "FAIL",
    detail: "176 discovered | delta=HOLD",
  });

  checks.push({
    id: 2,
    name: "Canonical & Control-Plane Draft PR #3 Anchors",
    status:
      SYMPHONY_CAPSULE_SPEC.canonical.repo === "EkaDo-Ekasit/ekadonis-api" &&
      SYMPHONY_CAPSULE_SPEC.canonical.branch === "n001-bridge-live" &&
      SYMPHONY_CAPSULE_SPEC.controlPlane.pr === 3 &&
      SYMPHONY_CAPSULE_SPEC.controlPlane.status === "DRAFT_OPEN_UNMERGED"
        ? "PASS"
        : "FAIL",
    detail: "ekadonis-api@n001-bridge-live | Update-Hub PR#3",
  });

  const s0 = createInitialSymphonyState();
  checks.push({
    id: 3,
    name: "12 Directed Biological Edges & 12 Pending Reviews + 6 Sources",
    status:
      s0.edges.length === 12 &&
      s0.edges.every((e) => e.reviewStatus === "PENDING") &&
      s0.supplementarySources.length === 6 &&
      s0.nextActions.length === 8
        ? "PASS"
        : "FAIL",
    detail: "12 edges, 12 pending reviews, 6 sources, 8 actions",
  });

  const blockMerge = evaluateRestrictedOperation(s0, "BULK_MERGE");
  const blockMain = evaluateRestrictedOperation(blockMerge.nextState, "DEFAULT_BRANCH_WRITE", "main");
  checks.push({
    id: 4,
    name: "Governance Blocks (NO_BULK_MERGE & NO_DEFAULT_BRANCH_WRITES)",
    status:
      !blockMerge.allowed &&
      !blockMain.allowed &&
      blockMain.nextState.blockedAttemptsCount === 2
        ? "PASS"
        : "FAIL",
    detail: `blocked=${blockMain.nextState.blockedAttemptsCount}`,
  });

  const unverifiedAction = advanceNextAction(
    blockMain.nextState,
    "RECONCILE_INVENTORY_SET",
    "COMPLETED_WITH_EVIDENCE",
    ""
  );
  const validAction = advanceNextAction(
    blockMain.nextState,
    "RECONCILE_INVENTORY_SET",
    "COMPLETED_WITH_EVIDENCE",
    "Verified 7 public + 169 private repos via read-only inventory snapshot"
  );
  checks.push({
    id: 5,
    name: "VERIFY_BEFORE_INTEGRATION Gate on NEXT_ACTIONS",
    status:
      !unverifiedAction.ok &&
      validAction.ok &&
      validAction.nextState.inventorySetDeltaStatus === "RECONCILED_WITH_EVIDENCE"
        ? "PASS"
        : "FAIL",
    detail: validAction.nextState.inventorySetDeltaStatus,
  });

  const badSource = appendSupplementarySource(validAction.nextState, {
    sourceId: "SUP-BAD",
    title: "Unknown Test",
    targetAxes: "HEART <-> BRAIN",
    identifierType: "PROVISIONAL_SLOT",
    identifierValue: "UNKNOWN",
  });
  checks.push({
    id: 6,
    name: "UNKNOWN_SOURCE_HOLD Fail-Closed Reject",
    status: !badSource.ok ? "PASS" : "FAIL",
    detail: badSource.reason ?? "rejected",
  });

  const chainCheck = verifySymphonyLedger(validAction.nextState.events);
  const tampered = validAction.nextState.events.map((ev, i) =>
    i === 0 ? { ...ev, summary: "TAMPERED" } : ev
  );
  checks.push({
    id: 7,
    name: "SHA-256 Append-Only Ledger & Tamper Detection",
    status: chainCheck.valid && !verifySymphonyLedger(tampered).valid ? "PASS" : "FAIL",
    detail: `events=${validAction.nextState.events.length}`,
  });

  const frame = buildSymphonySe33Frame(validAction.nextState, 98001n);
  checks.push({
    id: 8,
    name: "S.E.33 Symphony Echo Frame & Capsule Parser Parity",
    status:
      frame.isValid &&
      frame.header.magic === 0x33 &&
      parseSymphonyCapsuleBlock(DEFAULT_SYMPHONY_CAPSULE_BLOCK).valid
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
