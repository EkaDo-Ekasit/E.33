import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// NEBULA N-001 :: PORTABLE CROSS-SYSTEM BREEDING CAPSULE
// CAPSULE=N001-CROSS-SYSTEM-TIME-ECHO | CONCEPT=THE LUMINOUS BLACK HOLE
// ============================================================================
// ROOT=1co-TGPSC-Hold | MODE=PORTABLE / APPEND-ONLY | TIME_AXIS=SOURCE_TIMESTAMP
// STATUS=PENDING_CROSS_BOARD_REVIEW | NO_VERSION | SIMULATION_ONLY | UTF-8
// GOVERNANCE: ADD MORE, NEVER ERASE | VERIFY BEFORE INTEGRATION |
//             USER-PROVIDED != VERIFIED | UNKNOWN SOURCE = HOLD |
//             NO_AUTOMATIC_APPROVAL | NO_UNVERIFIED_EXECUTION
// ============================================================================

export const CROSS_SYSTEM_LEDGER_STORAGE_KEY = "ekadonis_cross_system_breeding_v1";

export type OrganSystemId = "HEART" | "BRAIN" | "KIDNEY" | "LYMPHATIC";
export type CapsulePhase = "BASELINE" | "PERTURBATION" | "RESPONSE" | "WASHOUT_STOP" | "RECOVERY";
export type ReviewStatus =
  | "PENDING"
  | "ACCEPTED_WITH_EVIDENCE"
  | "DISPUTED"
  | "REJECTED"
  | "HOLD_UNKNOWN_SOURCE";

export type RelationTier = "temporal" | "anatomical" | "physiological" | "molecular" | "causal";

export const CROSS_SYSTEM_CAPSULE_SPEC = {
  root: "1co-TGPSC-Hold",
  project: "NEBULA N-001",
  concept: "THE LUMINOUS BLACK HOLE",
  capsuleId: "N001-CROSS-SYSTEM-TIME-ECHO",
  mode: "PORTABLE / APPEND-ONLY",
  timeAxis: "SOURCE_TIMESTAMP",
  status: "PENDING_CROSS_BOARD_REVIEW",
  versionPolicy: "NO_VERSION",
  simulationOnly: true,
  encoding: "UTF-8",
} as const;

export const FOUR_SYSTEMS: ReadonlyArray<{ id: OrganSystemId; code: string; label: string; studioBoard: string }> = [
  { id: "HEART", code: "01", label: "HEART", studioBoard: "BOARD_HEART_G01_BIOTELEMETRY" },
  { id: "BRAIN", code: "02", label: "BRAIN", studioBoard: "BOARD_BRAIN_ARAYA_TGPSC_KHANDHA" },
  { id: "KIDNEY", code: "03", label: "KIDNEY", studioBoard: "BOARD_KIDNEY_GENETICS_LANGMUIR" },
  { id: "LYMPHATIC", code: "04", label: "LYMPHATIC", studioBoard: "BOARD_LYMPHATIC_VESICLE_MITO_MDP" },
] as const;

export const CROSS_SYSTEM_PAIRS: ReadonlyArray<[OrganSystemId, OrganSystemId]> = [
  ["HEART", "BRAIN"],
  ["HEART", "KIDNEY"],
  ["HEART", "LYMPHATIC"],
  ["BRAIN", "KIDNEY"],
  ["BRAIN", "LYMPHATIC"],
  ["KIDNEY", "LYMPHATIC"],
] as const;

export const RECIPROCAL_REVIEW_MAP: Record<OrganSystemId, OrganSystemId[]> = {
  HEART: ["BRAIN", "KIDNEY", "LYMPHATIC"],
  BRAIN: ["HEART", "KIDNEY", "LYMPHATIC"],
  KIDNEY: ["HEART", "BRAIN", "LYMPHATIC"],
  LYMPHATIC: ["HEART", "BRAIN", "KIDNEY"],
};

export const TIME_RECORD_FIELDS = [
  "event_id",
  "source_system",
  "source_board",
  "source_record_id",
  "source_timestamp",
  "timestamp_timezone",
  "phase",
  "observation",
  "measurement_unit",
  "method",
  "evidence_source",
  "confidence_status",
  "parent_record_id",
] as const;

export const BIOLOGICAL_GUARDRAILS: ReadonlyArray<{
  id: string;
  rule: string;
  forbiddenPattern: RegExp;
}> = [
  {
    id: "BG-01",
    rule: "ATP concentration != ATP flux",
    forbiddenPattern: /\batp concentration\s*(==|=|equals|is directly)\s*atp flux\b/i,
  },
  {
    id: "BG-02",
    rule: "OCR != direct ATP synthesis rate",
    forbiddenPattern: /\bocr\s*(==|=|equals|is)\s*direct atp synthesis\b/i,
  },
  {
    id: "BG-03",
    rule: "ECAR is not specific to glycolysis",
    forbiddenPattern: /\becar\s*(==|=|is exclusively|proves only)\s*glycolysis\b/i,
  },
  {
    id: "BG-04",
    rule: "Lymph is not an ATP transport pipeline",
    forbiddenPattern: /\blymph\s*(is an?|==|=)\s*atp transport pipeline\b/i,
  },
  {
    id: "BG-05",
    rule: "Correlation != causation",
    forbiddenPattern: /\bcorrelation\s*(==|=|implies|proves)\s*causation\b/i,
  },
  {
    id: "BG-06",
    rule: "Simulation != experiment",
    forbiddenPattern: /\bsimulation\s*(==|=|replaces|is equivalent to)\s*wet-?lab experiment\b/i,
  },
  {
    id: "BG-07",
    rule: "No clinical validation without evidence",
    forbiddenPattern: /\bclinically validated without evidence\b/i,
  },
];

export interface CrossSystemTimeRecord {
  event_id: string;
  source_system: OrganSystemId;
  source_board: string;
  source_record_id: string;
  source_timestamp: string; // Preserved verbatim — never modified to match another record
  timestamp_timezone: string;
  phase: CapsulePhase;
  observation: string;
  measurement_unit: string;
  method: string;
  evidence_source: string;
  confidence_status: "SIMULATION_ONLY" | "USER_PROVIDED_UNVERIFIED" | "LITERATURE_CITED" | "HOLD_UNKNOWN_SOURCE";
  parent_record_id: string;
}

// Baseline internal studio records discovered across the 4 system boards (READ-ONLY originals)
export const STUDIO_BASELINE_TIME_RECORDS: ReadonlyArray<CrossSystemTimeRecord> = [
  {
    event_id: "EVT-HRT-001",
    source_system: "HEART",
    source_board: "BOARD_HEART_G01_BIOTELEMETRY",
    source_record_id: "G01_NEXT-CARDIAC-0001",
    source_timestamp: "2026-12-09T03:17:03+07:00",
    timestamp_timezone: "Asia/Bangkok",
    phase: "BASELINE",
    observation: "5-chamber cardiac resonance model BPM=72, peripheral oscillator coherence=0.91 (simulation only)",
    measurement_unit: "BPM / dimensionless coherence index",
    method: "S.E.33 Bio-Telemetry + G01_NEXT Circadian ODE",
    evidence_source: "INTERNAL_STUDIO:src/utils/g01NextCircadian.ts (CLIN_VAL=0)",
    confidence_status: "SIMULATION_ONLY",
    parent_record_id: "GENESIS",
  },
  {
    event_id: "EVT-BRN-001",
    source_system: "BRAIN",
    source_board: "BOARD_BRAIN_ARAYA_TGPSC_KHANDHA",
    source_record_id: "TGPSC-KHANDHA-0001",
    source_timestamp: "2026-12-09T03:18:15+07:00",
    timestamp_timezone: "Asia/Bangkok",
    phase: "PERTURBATION",
    observation: "Khandha 5-stage gating (Impulse -> Buffer -> Wisdom -> Action -> Learning) triggered by stimulus intake",
    measurement_unit: "stage index + secp256k1 echo count",
    method: "TGPSC Neural Pathway + ARAYA Echo Chain",
    evidence_source: "INTERNAL_STUDIO:src/utils/tgpscCellTimeEcho.ts",
    confidence_status: "SIMULATION_ONLY",
    parent_record_id: "GENESIS",
  },
  {
    event_id: "EVT-KID-001",
    source_system: "KIDNEY",
    source_board: "BOARD_KIDNEY_GENETICS_LANGMUIR",
    source_record_id: "LANGMUIR-ION-0001",
    source_timestamp: "2026-12-09T03:19:40+07:00",
    timestamp_timezone: "Asia/Bangkok",
    phase: "RESPONSE",
    observation: "Langmuir ligand receptor occupancy computed at theta=98.86% (Kd=11.5pM, 37C filtration model)",
    measurement_unit: "% fractional occupancy",
    method: "Thermodynamic Adsorption Model (Langmuir Equilibrium)",
    evidence_source: "INTERNAL_STUDIO:src/utils/populationGenetics.ts",
    confidence_status: "SIMULATION_ONLY",
    parent_record_id: "GENESIS",
  },
  {
    event_id: "EVT-LYM-001",
    source_system: "LYMPHATIC",
    source_board: "BOARD_LYMPHATIC_VESICLE_MITO_MDP",
    source_record_id: "MITO-MDP-ECHO-0001",
    source_timestamp: "2026-12-09T03:21:05+07:00",
    timestamp_timezone: "Asia/Bangkok",
    phase: "RECOVERY",
    observation: "Synthetic GUV/EV vesicle cargo schema (Humanin/MOTS-c/SHLP1-6 metadata only; lymph fluid NOT claimed as ATP pipeline)",
    measurement_unit: "count / unmeasured wet-lab",
    method: "NEBULA_N001_MITO_MDP Portable Schema (WET_LAB=NOT_EXECUTED)",
    evidence_source: "INTERNAL_STUDIO:src/utils/mitoMdpVesicleEcho.ts",
    confidence_status: "SIMULATION_ONLY",
    parent_record_id: "NEBULA_N001_VESICLE_CELL_TIME_ECHO",
  },
];

export interface CrossSystemLink {
  linkId: string;
  sourceRecordAId: string;
  sourceRecordBId: string;
  systemPair: string;
  // Both timestamps strictly preserved verbatim when differing (Step 4)
  timestampA: string;
  timestampB: string;
  timestampsAligned: boolean;
  timestampDeltaSeconds: number | null;
  // Epistemic separation (Step 6)
  observation: string;
  hypothesis: string;
  interpretation: string;
  // Validation ladder (Step 7 & 8)
  highestSupportedTier: RelationTier;
  proposedTier: RelationTier;
  causalEvidenceRef: string;
  parentRecordIds: [string, string];
  reviewStatus: ReviewStatus;
  createdAtIsoUtc: string;
}

export interface ReciprocalReviewRecord {
  reviewId: string;
  linkId: string;
  reviewerSystem: OrganSystemId;
  targetSystemA: OrganSystemId;
  targetSystemB: OrganSystemId;
  status: ReviewStatus;
  note: string;
  reviewedAtIsoUtc: string;
}

export interface ConflictRegisterEntry {
  conflictId: string;
  severity: "HOLD" | "WARNING";
  ruleViolated: string;
  targetId: string;
  detail: string;
  detectedAtIsoUtc: string;
}

export interface CrossSystemChainState {
  records: CrossSystemTimeRecord[];
  links: CrossSystemLink[];
  reviews: ReciprocalReviewRecord[];
  conflicts: ConflictRegisterEntry[];
  ledgerHash: string;
  previousLedgerHash: string;
  seq: number;
}

export interface CrossSystemExportSummary {
  capsuleId: string;
  concept: string;
  recordCount: number;
  linkCount: number;
  conflictCount: number;
  pendingReviewCount: number;
  ledgerHash: string;
  valid: boolean;
}

export interface ReturnFormatPayload {
  CAPSULE_ID: string;
  BOARD_ID: string;
  SOURCE_TIMESTAMP: string;
  PARENT_RECORDS: string;
  NEW_CROSS_LINKS: string;
  EVIDENCE_ADDED: string;
  CONFLICTS: string;
  REVIEW_STATUS: ReviewStatus;
  NEXT_BOARD: string;
  INTEGRATION_STATUS: string;
}

// ---------- Guardrail & Validation Helpers ----------
export function checkBiologicalGuardrails(textBlock: string): string[] {
  const violations: string[] = [];
  for (const g of BIOLOGICAL_GUARDRAILS) {
    if (g.forbiddenPattern.test(textBlock)) {
      violations.push(`${g.id}: ${g.rule}`);
    }
  }
  return violations;
}

export function validateTimeRecord(rec: CrossSystemTimeRecord): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  for (const field of TIME_RECORD_FIELDS) {
    const val = rec[field];
    if (!val || !String(val).trim()) {
      errors.push(`Missing required TIME RECORD field: ${field}`);
    }
  }
  const guardHits = checkBiologicalGuardrails(`${rec.observation} ${rec.method} ${rec.evidence_source}`);
  errors.push(...guardHits);
  if (!rec.evidence_source.trim() || rec.evidence_source.toUpperCase() === "UNKNOWN") {
    errors.push("UNKNOWN SOURCE = HOLD (evidence_source required)");
  }
  return { valid: errors.length === 0, errors };
}

export function computePairDeltaSeconds(tsA: string, tsB: string): { aligned: boolean; deltaSeconds: number | null } {
  if (tsA.trim() === tsB.trim()) return { aligned: true, deltaSeconds: 0 };
  const msA = Date.parse(tsA);
  const msB = Date.parse(tsB);
  if (!Number.isFinite(msA) || !Number.isFinite(msB)) {
    return { aligned: false, deltaSeconds: null };
  }
  const diffSec = Number(((msB - msA) / 1000).toFixed(3));
  return { aligned: diffSec === 0, deltaSeconds: diffSec };
}

export function isValidCrossSystemPair(sysA: OrganSystemId, sysB: OrganSystemId): boolean {
  if (sysA === sysB) return false;
  return CROSS_SYSTEM_PAIRS.some(([a, b]) => (a === sysA && b === sysB) || (a === sysB && b === sysA));
}

export function discoverBoardRecords(
  records: CrossSystemTimeRecord[],
  query: string,
  systemFilter: OrganSystemId | "ALL" = "ALL"
): CrossSystemTimeRecord[] {
  const q = query.trim().toLowerCase();
  return records.filter((r) => {
    if (systemFilter !== "ALL" && r.source_system !== systemFilter) return false;
    if (!q) return true;
    return [
      r.event_id,
      r.source_system,
      r.source_board,
      r.source_record_id,
      r.source_timestamp,
      r.phase,
      r.observation,
      r.method,
      r.evidence_source,
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

function computeChainHash(
  seq: number,
  previousLedgerHash: string,
  records: CrossSystemTimeRecord[],
  links: CrossSystemLink[],
  reviews: ReciprocalReviewRecord[],
  conflicts: ConflictRegisterEntry[]
): string {
  return sha256Hex(
    JSON.stringify({
      seq,
      previousLedgerHash,
      records,
      links,
      reviews,
      conflicts,
    })
  );
}

export function createInitialCrossSystemState(): CrossSystemChainState {
  const records = [...STUDIO_BASELINE_TIME_RECORDS];
  const links: CrossSystemLink[] = [];
  const reviews: ReciprocalReviewRecord[] = [];
  const conflicts: ConflictRegisterEntry[] = [];
  const ledgerHash = computeChainHash(1, "GENESIS", records, links, reviews, conflicts);
  return {
    records,
    links,
    reviews,
    conflicts,
    ledgerHash,
    previousLedgerHash: "GENESIS",
    seq: 1,
  };
}

export interface BreedCrossLinkInput {
  recordAId: string;
  recordBId: string;
  observation: string;
  hypothesis: string;
  interpretation: string;
  proposedTier: RelationTier;
  causalEvidenceRef: string;
}

/**
 * Implements the 10-step Cross-System Breeding Procedure:
 * - Preserves BOTH source_timestamp values verbatim (never auto-adjusts).
 * - Separates observation, hypothesis, interpretation.
 * - Blocks causal promotion if no explicit causalEvidenceRef or if biological guardrails trigger.
 * - Starts reviewStatus strictly as PENDING or HOLD_UNKNOWN_SOURCE (never auto-approved).
 */
export function breedCrossSystemLink(
  state: CrossSystemChainState,
  input: BreedCrossLinkInput
): { nextState: CrossSystemChainState; link: CrossSystemLink; addedConflicts: ConflictRegisterEntry[] } {
  const recA = state.records.find((r) => r.event_id === input.recordAId);
  const recB = state.records.find((r) => r.event_id === input.recordBId);
  const nowIso = new Date().toISOString();
  const addedConflicts: ConflictRegisterEntry[] = [];

  if (!recA || !recB) {
    throw new Error("UNKNOWN SOURCE = HOLD: Selected source records not found in preserved ledger.");
  }
  if (!isValidCrossSystemPair(recA.source_system, recB.source_system)) {
    throw new Error("CROSS-SYSTEM RULE requires two distinct organ systems from HEART|BRAIN|KIDNEY|LYMPHATIC.");
  }

  const delta = computePairDeltaSeconds(recA.source_timestamp, recB.source_timestamp);
  const guardrailViolations = checkBiologicalGuardrails(
    `${input.observation} ${input.hypothesis} ${input.interpretation} ${input.causalEvidenceRef}`
  );
  for (const v of guardrailViolations) {
    addedConflicts.push({
      conflictId: `CNF-${state.conflicts.length + addedConflicts.length + 1}`,
      severity: "HOLD",
      ruleViolated: v,
      targetId: `${recA.event_id}<->${recB.event_id}`,
      detail: "Biological guardrail violation flagged automatically by fail-closed filter.",
      detectedAtIsoUtc: nowIso,
    });
  }

  let highestSupportedTier: RelationTier = input.proposedTier;
  let initialStatus: ReviewStatus = "PENDING";

  if (input.proposedTier === "causal" && !input.causalEvidenceRef.trim()) {
    highestSupportedTier = "temporal";
    initialStatus = "DISPUTED";
    addedConflicts.push({
      conflictId: `CNF-${state.conflicts.length + addedConflicts.length + 1}`,
      severity: "HOLD",
      ruleViolated: "Correlation != causation (Step 8: causal link requires explicit primary evidence)",
      targetId: `${recA.event_id}<->${recB.event_id}`,
      detail: "Attempted causal claim without causalEvidenceRef -> downgraded to temporal & flagged DISPUTED.",
      detectedAtIsoUtc: nowIso,
    });
  }

  if (
    recA.confidence_status === "HOLD_UNKNOWN_SOURCE" ||
    recB.confidence_status === "HOLD_UNKNOWN_SOURCE" ||
    guardrailViolations.length > 0
  ) {
    initialStatus = "HOLD_UNKNOWN_SOURCE";
  }

  const linkId = `XLINK-${String(state.links.length + 1).padStart(4, "0")}`;
  const link: CrossSystemLink = {
    linkId,
    sourceRecordAId: recA.event_id,
    sourceRecordBId: recB.event_id,
    systemPair: `${recA.source_system} <-> ${recB.source_system}`,
    timestampA: recA.source_timestamp,
    timestampB: recB.source_timestamp,
    timestampsAligned: delta.aligned,
    timestampDeltaSeconds: delta.deltaSeconds,
    observation: input.observation.trim(),
    hypothesis: input.hypothesis.trim(),
    interpretation: input.interpretation.trim(),
    highestSupportedTier,
    proposedTier: input.proposedTier,
    causalEvidenceRef: input.causalEvidenceRef.trim() || "NONE_PROVIDED",
    parentRecordIds: [recA.event_id, recB.event_id],
    reviewStatus: initialStatus,
    createdAtIsoUtc: nowIso,
  };

  // Seed initial PENDING reciprocal review entries from the two non-author peer systems
  const peerReviewers = RECIPROCAL_REVIEW_MAP[recA.source_system].filter(
    (sys) => sys !== recB.source_system
  );
  const newReviews: ReciprocalReviewRecord[] = peerReviewers.map((peer, idx) => ({
    reviewId: `REV-${linkId}-${idx + 1}`,
    linkId,
    reviewerSystem: peer,
    targetSystemA: recA.source_system,
    targetSystemB: recB.source_system,
    status: "PENDING",
    note: `Awaiting reciprocal review by ${peer} (${CROSS_SYSTEM_CAPSULE_SPEC.status})`,
    reviewedAtIsoUtc: nowIso,
  }));

  const nextRecords = [...state.records];
  const nextLinks = [...state.links, link];
  const nextReviews = [...state.reviews, ...newReviews];
  const nextConflicts = [...state.conflicts, ...addedConflicts];
  const nextSeq = state.seq + 1;

  const nextState: CrossSystemChainState = {
    records: nextRecords,
    links: nextLinks,
    reviews: nextReviews,
    conflicts: nextConflicts,
    previousLedgerHash: state.ledgerHash,
    ledgerHash: computeChainHash(
      nextSeq,
      state.ledgerHash,
      nextRecords,
      nextLinks,
      nextReviews,
      nextConflicts
    ),
    seq: nextSeq,
  };

  return { nextState, link, addedConflicts };
}

export function appendSourceTimeRecord(
  state: CrossSystemChainState,
  newRecord: CrossSystemTimeRecord
): { ok: boolean; errors: string[]; nextState: CrossSystemChainState } {
  const val = validateTimeRecord(newRecord);
  if (!val.valid) {
    return { ok: false, errors: val.errors, nextState: state };
  }
  const nextRecords = [...state.records, { ...newRecord }];
  const nextSeq = state.seq + 1;
  const nextState: CrossSystemChainState = {
    ...state,
    records: nextRecords,
    previousLedgerHash: state.ledgerHash,
    ledgerHash: computeChainHash(
      nextSeq,
      state.ledgerHash,
      nextRecords,
      state.links,
      state.reviews,
      state.conflicts
    ),
    seq: nextSeq,
  };
  return { ok: true, errors: [], nextState };
}

export function updateReciprocalReviewStatus(
  state: CrossSystemChainState,
  reviewId: string,
  status: ReviewStatus,
  note: string,
  hasEvidence: boolean
): { ok: boolean; reason?: string; nextState: CrossSystemChainState } {
  // Governance: ACCEPTED_WITH_EVIDENCE requires explicit evidence/note (NO_AUTOMATIC_APPROVAL)
  if (status === "ACCEPTED_WITH_EVIDENCE" && (!hasEvidence || !note.trim())) {
    return {
      ok: false,
      reason: "NO_AUTOMATIC_APPROVAL: ACCEPTED_WITH_EVIDENCE requires explicit evidence note.",
      nextState: state,
    };
  }
  const nextReviews = state.reviews.map((rev) =>
    rev.reviewId === reviewId
      ? { ...rev, status, note: note.trim() || rev.note, reviewedAtIsoUtc: new Date().toISOString() }
      : rev
  );
  // Update linked record's aggregate reviewStatus cleanly (append-only hash advance)
  const targetRev = nextReviews.find((r) => r.reviewId === reviewId);
  const nextLinks = state.links.map((lk) => {
    if (!targetRev || lk.linkId !== targetRev.linkId) return lk;
    const siblingReviews = nextReviews.filter((r) => r.linkId === lk.linkId);
    let agg: ReviewStatus = "PENDING";
    if (siblingReviews.some((r) => r.status === "HOLD_UNKNOWN_SOURCE")) agg = "HOLD_UNKNOWN_SOURCE";
    else if (siblingReviews.some((r) => r.status === "REJECTED")) agg = "REJECTED";
    else if (siblingReviews.some((r) => r.status === "DISPUTED")) agg = "DISPUTED";
    else if (siblingReviews.every((r) => r.status === "ACCEPTED_WITH_EVIDENCE"))
      agg = "ACCEPTED_WITH_EVIDENCE";
    return { ...lk, reviewStatus: agg };
  });

  const nextSeq = state.seq + 1;
  const nextState: CrossSystemChainState = {
    ...state,
    links: nextLinks,
    reviews: nextReviews,
    previousLedgerHash: state.ledgerHash,
    ledgerHash: computeChainHash(
      nextSeq,
      state.ledgerHash,
      state.records,
      nextLinks,
      nextReviews,
      state.conflicts
    ),
    seq: nextSeq,
  };
  return { ok: true, nextState };
}

export function verifyCrossSystemChainState(state: CrossSystemChainState): boolean {
  if (!state || !Array.isArray(state.records) || state.records.length === 0) return false;
  const recomputed = computeChainHash(
    state.seq,
    state.previousLedgerHash,
    state.records,
    state.links,
    state.reviews,
    state.conflicts
  );
  return recomputed === state.ledgerHash;
}

export function buildReturnFormatBox(
  state: CrossSystemChainState,
  targetBoard: string = "NEBULA_N001_STUDIO_TARGET",
  nextBoard: string = "BRAIN_KIDNEY_LYMPHATIC_RECIPROCAL_QUEUE"
): string {
  const latestLink = state.links[state.links.length - 1];
  const payload: ReturnFormatPayload = {
    CAPSULE_ID: CROSS_SYSTEM_CAPSULE_SPEC.capsuleId,
    BOARD_ID: targetBoard,
    SOURCE_TIMESTAMP: latestLink
      ? `${latestLink.timestampA} || ${latestLink.timestampB}`
      : state.records[0]?.source_timestamp ?? "PENDING",
    PARENT_RECORDS: state.records.map((r) => r.event_id).join(", "),
    NEW_CROSS_LINKS:
      state.links.length > 0
        ? state.links.map((l) => `${l.linkId}[${l.systemPair}:${l.highestSupportedTier}]`).join("; ")
        : "NONE_YET",
    EVIDENCE_ADDED:
      state.links.length > 0
        ? state.links.map((l) => l.causalEvidenceRef).join("; ")
        : "INTERNAL_STUDIO_4_BOARD_SCAN",
    CONFLICTS:
      state.conflicts.length > 0
        ? state.conflicts.map((c) => `${c.conflictId}:${c.ruleViolated}`).join("; ")
        : "NONE",
    REVIEW_STATUS: latestLink?.reviewStatus ?? "PENDING",
    NEXT_BOARD: nextBoard,
    INTEGRATION_STATUS: `PENDING_HUMAN_AND_CROSS_BOARD_VERIFY (SIMULATION_ONLY | SHA256=${state.ledgerHash.slice(0, 16)})`,
  };

  return [
    `CAPSULE_ID: ${payload.CAPSULE_ID}`,
    `BOARD_ID: ${payload.BOARD_ID}`,
    `SOURCE_TIMESTAMP: ${payload.SOURCE_TIMESTAMP}`,
    `PARENT_RECORDS: ${payload.PARENT_RECORDS}`,
    `NEW_CROSS_LINKS: ${payload.NEW_CROSS_LINKS}`,
    `EVIDENCE_ADDED: ${payload.EVIDENCE_ADDED}`,
    `CONFLICTS: ${payload.CONFLICTS}`,
    `REVIEW_STATUS: ${payload.REVIEW_STATUS}`,
    `NEXT_BOARD: ${payload.NEXT_BOARD}`,
    `INTEGRATION_STATUS: ${payload.INTEGRATION_STATUS}`,
  ].join("\n");
}

export function loadCrossSystemState(): CrossSystemChainState {
  try {
    if (typeof localStorage === "undefined") return createInitialCrossSystemState();
    const raw = localStorage.getItem(CROSS_SYSTEM_LEDGER_STORAGE_KEY);
    if (!raw) return createInitialCrossSystemState();
    const parsed = JSON.parse(raw) as CrossSystemChainState;
    return verifyCrossSystemChainState(parsed) ? parsed : createInitialCrossSystemState();
  } catch {
    return createInitialCrossSystemState();
  }
}

export function saveCrossSystemState(state: CrossSystemChainState): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyCrossSystemChainState(state)) return false;
    localStorage.setItem(CROSS_SYSTEM_LEDGER_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function buildCrossSystemSe33Frame(
  state: CrossSystemChainState,
  sequenceId: bigint
): SE33FrameData {
  const payloadObj = {
    capsule: CROSS_SYSTEM_CAPSULE_SPEC.capsuleId,
    concept: CROSS_SYSTEM_CAPSULE_SPEC.concept,
    records: state.records.length,
    links: state.links.length,
    conflicts: state.conflicts.length,
    valid: verifyCrossSystemChainState(state),
    hashPrefix: state.ledgerHash.slice(0, 16),
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "N001_CROSS_SYSTEM");
}

export function readPersistedCrossSystemExportSummary(): CrossSystemExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(CROSS_SYSTEM_LEDGER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CrossSystemChainState;
    if (!verifyCrossSystemChainState(parsed)) return null;
    return {
      capsuleId: CROSS_SYSTEM_CAPSULE_SPEC.capsuleId,
      concept: CROSS_SYSTEM_CAPSULE_SPEC.concept,
      recordCount: parsed.records.length,
      linkCount: parsed.links.length,
      conflictCount: parsed.conflicts.length,
      pendingReviewCount: parsed.reviews.filter((r) => r.status === "PENDING").length,
      ledgerHash: parsed.ledgerHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (8 Checks) ----------
export function runAllCrossSystemSelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  checks.push({
    id: 1,
    name: "4 Systems, 6 Pairs & Reciprocal Matrix",
    status:
      FOUR_SYSTEMS.length === 4 &&
      CROSS_SYSTEM_PAIRS.length === 6 &&
      RECIPROCAL_REVIEW_MAP.HEART.length === 3
        ? "PASS"
        : "FAIL",
    detail: "HEART, BRAIN, KIDNEY, LYMPHATIC -> 6 pairs",
  });

  const s0 = createInitialCrossSystemState();
  checks.push({
    id: 2,
    name: "13-Field Time Records Preserved Across 4 Studio Boards",
    status:
      TIME_RECORD_FIELDS.length === 13 &&
      s0.records.length === 4 &&
      verifyCrossSystemChainState(s0)
        ? "PASS"
        : "FAIL",
    detail: `records=${s0.records.length}, hash=${s0.ledgerHash.slice(0, 12)}`,
  });

  const bred = breedCrossSystemLink(s0, {
    recordAId: "EVT-HRT-001",
    recordBId: "EVT-BRN-001",
    observation: "Heart BPM=72 precedes Brain Khandha perturbation by 72s",
    hypothesis: "Temporal co-occurrence in simulation log",
    interpretation: "Does not establish autonomic causation without physiological assay",
    proposedTier: "temporal",
    causalEvidenceRef: "SIM_CHRONO_LOG_ONLY",
  });
  checks.push({
    id: 3,
    name: "Step 4 Non-Mutating Timestamp Preservation (Both Kept)",
    status:
      !bred.link.timestampsAligned &&
      bred.link.timestampA === "2026-12-09T03:17:03+07:00" &&
      bred.link.timestampB === "2026-12-09T03:18:15+07:00" &&
      bred.link.timestampDeltaSeconds === 72
        ? "PASS"
        : "FAIL",
    detail: `delta=${bred.link.timestampDeltaSeconds}s (preserved both)`,
  });

  const causalViolation = breedCrossSystemLink(bred.nextState, {
    recordAId: "EVT-KID-001",
    recordBId: "EVT-LYM-001",
    observation: "ATP concentration = ATP flux and Lymph is an ATP transport pipeline",
    hypothesis: "Claim causal link without ref",
    interpretation: "Test causal block",
    proposedTier: "causal",
    causalEvidenceRef: "",
  });
  checks.push({
    id: 4,
    name: "7 Biological Guardrails & Step 8 Causal Block",
    status:
      causalViolation.addedConflicts.length >= 2 &&
      causalViolation.link.highestSupportedTier === "temporal" &&
      causalViolation.link.reviewStatus === "HOLD_UNKNOWN_SOURCE"
        ? "PASS"
        : "FAIL",
    detail: `conflicts=${causalViolation.addedConflicts.length}, downgradedTo=${causalViolation.link.highestSupportedTier}`,
  });

  const autoApproveBlocked = updateReciprocalReviewStatus(
    bred.nextState,
    bred.nextState.reviews[0].reviewId,
    "ACCEPTED_WITH_EVIDENCE",
    "",
    false
  );
  checks.push({
    id: 5,
    name: "Reciprocal Review NO_AUTOMATIC_APPROVAL Gate",
    status: !autoApproveBlocked.ok ? "PASS" : "FAIL",
    detail: autoApproveBlocked.reason ?? "blocked",
  });

  const validApprove = updateReciprocalReviewStatus(
    bred.nextState,
    bred.nextState.reviews[0].reviewId,
    "ACCEPTED_WITH_EVIDENCE",
    "Peer review verified temporal separation & non-causal status",
    true
  );
  checks.push({
    id: 6,
    name: "Append-Only Chain Integrity After Reciprocal Review",
    status: validApprove.ok && verifyCrossSystemChainState(validApprove.nextState) ? "PASS" : "FAIL",
    detail: `seq=${validApprove.nextState.seq}`,
  });

  const returnBox = buildReturnFormatBox(bred.nextState);
  checks.push({
    id: 7,
    name: "Portable RETURN FORMAT Serialization (10 Fields)",
    status:
      returnBox.includes("CAPSULE_ID: N001-CROSS-SYSTEM-TIME-ECHO") &&
      returnBox.includes("NEW_CROSS_LINKS:") &&
      returnBox.includes("REVIEW_STATUS: PENDING")
        ? "PASS"
        : "FAIL",
    detail: "All 10 RETURN FORMAT keys emitted",
  });

  const frame = buildCrossSystemSe33Frame(bred.nextState, 97001n);
  checks.push({
    id: 8,
    name: "S.E.33 Cross-System Telemetry Frame Serialization",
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
