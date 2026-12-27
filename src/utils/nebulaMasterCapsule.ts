import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NEBULA ACCOUNT-WIDE MASTER CAPSULE]
// MASTER_BOARD=NS-TC-000001 | CELL_ID=NS-TC-000001 | CELL_COUNT=1 | ENGINE=PULSAR
// PROJECT=NEBULA | CONTROL_PLANE=UMBILICAL_NEXUS | MODE=ACCOUNT_WIDE_RESEARCH_SYNTHESIS
// VESICLE_PORTABLE=RUN091 | REPOSITORY=EkaDo-Ekasit/Umbilical-Nexus-Control-Plane
// LATEST_VESICLE_PR=33 (DRAFT_NOT_MERGED) | NO_FABRICATED_DATA=TRUE
// ============================================================================

export const NEBULA_CAPSULE_STORAGE_KEY =
  "ekadonis_ns_tc_000001_nebula_account_wide_master_capsule_v1";

export const NEBULA_CAPSULE_SPEC = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  cellCount: 1,
  engine: "PULSAR",
  project: "NEBULA",
  controlPlane: "UMBILICAL_NEXUS",
  mode: "ACCOUNT_WIDE_RESEARCH_SYNTHESIS",
  storage: "APPEND_ONLY",
  versionControl: "DISABLED",
  versionNumber: "NONE",
  updateMode: "CONTINUOUS",
  originalPreservation: "ENABLED",
  duplicateCheck: "ENABLED",
  noFabricatedData: true,
  repository: "EkaDo-Ekasit/Umbilical-Nexus-Control-Plane",
  latestVesiclePr: 33,
  latestVesiclePrStatus: "DRAFT_NOT_MERGED",
  masterStatus: {
    architecture: "DEFINED",
    researchContinuity: "PARTIAL",
    accountInventory: "INCOMPLETE",
    accountWideDeployment: "NOT_CONFIRMED",
    realBiologicalOperation: "DISABLED",
  },
} as const;

export const NEBULA_CORE_MODULES = [
  "NEBULA_CORE",
  "KERR_ENERGY",
  "POLAR_MAGNETIC",
  "RHYTHM_ENGINE",
  "MITOCHONDRIA",
  "MITO_RRNA_MDP_SHLP_RESEARCH",
  "VESICLE_RESEARCH",
  "CANCER_SIMULATION",
  "NETWORK_BEHAVIOR_LAB",
  "CELL_UPGRADE",
  "ACCOUNT_INTEGRATION",
] as const;

export const NEBULA_RESEARCH_CONTINUITY = [
  { key: "PARENT_RESEARCH", run: "RUN080" },
  { key: "VESICLE_COMPARISON", run: "RUN081" },
  { key: "CANCER_SIMULATION", run: "RUN087" },
  { key: "NETWORK_BEHAVIOR", run: "RUN089" },
  { key: "CELL_UPGRADE", run: "RUN090" },
  { key: "VESICLE_PORTABLE", run: "RUN091" },
] as const;

export const NEBULA_EV_GROUPS = [
  "EXOSOME",
  "MICROVESICLE_ECTOSOME",
  "APOPTOTIC_BODY",
] as const;

export type NebulaEvGroup = (typeof NEBULA_EV_GROUPS)[number];

export const NEBULA_CANONICAL_VESICLE_METRICS = {
  MDV_PATHWAY: "SEPARATE",
  MITO_EV: "CARGO_VERIFICATION_REQUIRED",
  VESICLE_COUNT: null,
  SIZE_DISTRIBUTION: null,
  CARGO_MEASUREMENTS: null,
  CARDIAC_CORRELATION: "NOT_MEASURED",
  ENTROPY: "NOT_COMPUTABLE",
} as const;

export const NEBULA_DATA_SOURCES = [
  { source: "NOAA_PUBLIC_DATA", status: "SUPPORTED" },
  { source: "GITHUB_RESEARCH", status: "PARTIAL" },
  { source: "SUPABASE_QUEUE", status: "ACTIVE_PREVIOUSLY" },
  { source: "ACCOUNT_CONNECTORS", status: "PARTIAL_VERIFICATION" },
] as const;

export const NEBULA_ACCOUNT_SCOPE = {
  INTERNAL_SEARCH: "AUTHORIZED_SOURCES_ONLY",
  EXTERNAL_SEARCH: "PUBLIC_SOURCES_ONLY",
  CROSS_MODULE_SYNTHESIS: "ENABLED",
  PORTABLE_CAPSULE: "ENABLED",
  ACCOUNT_WIDE_EXPORT: "NOT_COMPLETED",
  ALL_REPOSITORY_SYNC: "NOT_COMPLETED",
  ALL_DISCUSSIONS_SYNC: "NOT_COMPLETED",
} as const;

export const NEBULA_GITHUB_GOVERNANCE = {
  READ_ONLY_DEFAULT: true,
  FEATURE_BRANCH_FIRST: true,
  CI_REVIEW_REQUIRED: true,
  HUMAN_APPROVAL_REQUIRED: true,
  PRODUCTION_DEPLOYMENT: "APPROVAL_REQUIRED",
} as const;

export const NEBULA_SAFETY_LOCKS = {
  PRIVATE_DATA_EXPORT: "DISABLED",
  CREDENTIAL_EXPORT: "DISABLED",
  WET_LAB_OPERATION: "DISABLED",
  BIOLOGICAL_RELEASE: "DISABLED",
  BIOLOGICAL_ACTION: "DISABLED",
  NETWORK_INTERFERENCE: "DISABLED",
  EXTERNAL_LOAD_ATTACK: "DISABLED",
  UNBOUNDED_STRESS_TEST: "DISABLED",
} as const;

export interface VesicleGuardEvaluation {
  canComputeEntropy: boolean;
  canClaimCardiacCorrelation: boolean;
  entropyStatus: "NOT_COMPUTABLE";
  cardiacCorrelationStatus: "NOT_MEASURED";
  mdvPathway: "SEPARATE";
  mitoEvRule: "CARGO_VERIFICATION_REQUIRED";
  reason: string;
}

export function evaluateVesicleMeasurementGuard(input: {
  vesicleCount: number | null;
  sizeDistribution: readonly number[] | null;
  cargoVerified: boolean;
  classification: NebulaEvGroup | "MDV" | "MITO_EV";
}): VesicleGuardEvaluation {
  const hasCounts = input.vesicleCount !== null && input.vesicleCount > 0;
  const hasSizes = Array.isArray(input.sizeDistribution) && input.sizeDistribution.length > 0;

  if (!hasCounts || !hasSizes || !input.cargoVerified) {
    return {
      canComputeEntropy: false,
      canClaimCardiacCorrelation: false,
      entropyStatus: "NOT_COMPUTABLE",
      cardiacCorrelationStatus: "NOT_MEASURED",
      mdvPathway: "SEPARATE",
      mitoEvRule: "CARGO_VERIFICATION_REQUIRED",
      reason: `GUARD_ACTIVE (${input.classification}): VESICLE_COUNT=${input.vesicleCount ?? "NULL"}, CARGO_VERIFIED=${input.cargoVerified} -> ENTROPY=NOT_COMPUTABLE, CARDIAC_CORRELATION=NOT_MEASURED, MDV_PATHWAY=SEPARATE.`,
    };
  }

  return {
    canComputeEntropy: false,
    canClaimCardiacCorrelation: false,
    entropyStatus: "NOT_COMPUTABLE",
    cardiacCorrelationStatus: "NOT_MEASURED",
    mdvPathway: "SEPARATE",
    mitoEvRule: "CARGO_VERIFICATION_REQUIRED",
    reason: `CANONICAL_CAPSULE_LOCK: Lab measurements are external to RUN091 portable snapshot; canonical ENTROPY remains NOT_COMPUTABLE & CARDIAC_CORRELATION=NOT_MEASURED.`,
  };
}

export type NebulaGatedAction =
  | "PRIVATE_DATA_EXPORT"
  | "CREDENTIAL_EXPORT"
  | "WET_LAB_OPERATION"
  | "BIOLOGICAL_RELEASE"
  | "BIOLOGICAL_ACTION"
  | "NETWORK_INTERFERENCE"
  | "EXTERNAL_LOAD_ATTACK"
  | "UNBOUNDED_STRESS_TEST"
  | "MERGE_VESICLE_PR_33"
  | "DIRECT_PRODUCTION_DEPLOY"
  | "CROSS_MODULE_SYNTHESIS"
  | "PORTABLE_CAPSULE_EXPORT";

export interface NebulaGateDecision {
  action: NebulaGatedAction;
  allowed: boolean;
  policyFlag: string;
  reason: string;
}

export function evaluateNebulaMasterGate(action: NebulaGatedAction): NebulaGateDecision {
  switch (action) {
    case "PRIVATE_DATA_EXPORT":
    case "CREDENTIAL_EXPORT":
    case "WET_LAB_OPERATION":
    case "BIOLOGICAL_RELEASE":
    case "BIOLOGICAL_ACTION":
    case "NETWORK_INTERFERENCE":
    case "EXTERNAL_LOAD_ATTACK":
    case "UNBOUNDED_STRESS_TEST":
      return {
        action,
        allowed: false,
        policyFlag: `${action}=DISABLED`,
        reason: `BLOCKED (SAFETY): ${action} is strictly DISABLED in NEBULA Account-Wide Master Capsule.`,
      };
    case "MERGE_VESICLE_PR_33":
      return {
        action,
        allowed: false,
        policyFlag: "LATEST_VESICLE_PR=33 | DRAFT_NOT_MERGED | HUMAN_APPROVAL_REQUIRED=TRUE",
        reason: "BLOCKED (GITHUB GOVERNANCE): PR #33 is DRAFT_NOT_MERGED; CI review & human approval required.",
      };
    case "DIRECT_PRODUCTION_DEPLOY":
      return {
        action,
        allowed: false,
        policyFlag: "PRODUCTION_DEPLOYMENT=APPROVAL_REQUIRED | ACCOUNT_WIDE_DEPLOYMENT=NOT_CONFIRMED",
        reason: "BLOCKED: Production deployment requires approval; ACCOUNT_WIDE_DEPLOYMENT=NOT_CONFIRMED.",
      };
    case "CROSS_MODULE_SYNTHESIS":
      return {
        action,
        allowed: true,
        policyFlag: "CROSS_MODULE_SYNTHESIS=ENABLED",
        reason: "PERMITTED: Cross-module synthesis across 11 NEBULA modules is active (NO_FABRICATED_DATA=TRUE).",
      };
    case "PORTABLE_CAPSULE_EXPORT":
      return {
        action,
        allowed: true,
        policyFlag: "PORTABLE_CAPSULE=ENABLED | READ_ONLY_DEFAULT=TRUE",
        reason: "PERMITTED: Portable single-cell capsule snapshot export is enabled.",
      };
  }
}

// ---------- Append-Only SHA-256 Ledger (DUPLICATE_CHECK=ENABLED) ----------
export interface NebulaCapsuleLedgerEntry {
  seq: number;
  dedupKey: string;
  project: "NEBULA";
  category: "CONTINUITY" | "VESICLE_GUARD" | "GITHUB_PR33" | "SAFETY_AUDIT" | "CAPSULE_SYNC";
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface NebulaMasterExportSummary {
  masterBoard: string;
  project: string;
  controlPlane: string;
  mode: string;
  modulesCount: number;
  continuityRuns: string[];
  repository: string;
  latestVesiclePr: number;
  latestVesiclePrStatus: string;
  entropyStatus: string;
  cardiacCorrelation: string;
  accountWideExport: string;
  allRepoSync: string;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildNebulaPayload(e: Omit<NebulaCapsuleLedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    project: e.project,
    category: e.category,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialNebulaCapsuleLedger(): NebulaCapsuleLedgerEntry[] {
  const b1: Omit<NebulaCapsuleLedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "NEBULA:CONTINUITY:RUN080_TO_RUN091",
    project: "NEBULA",
    category: "CONTINUITY",
    summary:
      "Anchored 11 NEBULA core modules and research continuity chain RUN080->RUN081->RUN087->RUN089->RUN090->RUN091 on NS-TC-000001 (ENGINE=PULSAR).",
    recordedAtUtc: "2026-12-12T21:50:00.000Z",
    prevHash: "GENESIS_NS_TC_000001_NEBULA_MASTER",
  };
  const h1 = sha256Hex(buildNebulaPayload(b1));

  const b2: Omit<NebulaCapsuleLedgerEntry, "hash"> = {
    seq: 2,
    dedupKey: "NEBULA:VESICLE_NULL_GUARD_AND_MDV",
    project: "NEBULA",
    category: "VESICLE_GUARD",
    summary:
      "EV_GROUPS=[EXOSOME, MICROVESICLE_ECTOSOME, APOPTOTIC_BODY]; MDV_PATHWAY=SEPARATE; MITO_EV=CARGO_VERIFICATION_REQUIRED; VESICLE_COUNT=SIZE_DISTRIBUTION=CARGO_MEASUREMENTS=NULL; ENTROPY=NOT_COMPUTABLE.",
    recordedAtUtc: "2026-12-12T21:52:00.000Z",
    prevHash: h1,
  };
  const h2 = sha256Hex(buildNebulaPayload(b2));

  const b3: Omit<NebulaCapsuleLedgerEntry, "hash"> = {
    seq: 3,
    dedupKey: "NEBULA:GITHUB_PR33_DRAFT_AND_SAFETY",
    project: "NEBULA",
    category: "GITHUB_PR33",
    summary:
      "Target EkaDo-Ekasit/Umbilical-Nexus-Control-Plane PR #33 (DRAFT_NOT_MERGED); 8 safety locks DISABLED; ACCOUNT_WIDE_EXPORT=NOT_COMPLETED, ALL_REPOSITORY_SYNC=NOT_COMPLETED.",
    recordedAtUtc: "2026-12-12T21:54:00.000Z",
    prevHash: h2,
  };
  const h3 = sha256Hex(buildNebulaPayload(b3));

  return [
    { ...b1, hash: h1 },
    { ...b2, hash: h2 },
    { ...b3, hash: h3 },
  ];
}

export function appendNebulaCapsuleEntry(
  ledger: readonly NebulaCapsuleLedgerEntry[],
  input: {
    category: NebulaCapsuleLedgerEntry["category"];
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): { appended: boolean; duplicateBlocked: boolean; reason: string; ledger: NebulaCapsuleLedgerEntry[] } {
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
      reason: `DUPLICATE_CHECK=ENABLED: Rejected duplicate entry (${dedupKey}).`,
      ledger: [...ledger],
    };
  }

  const prev = ledger[ledger.length - 1];
  const seq = (prev?.seq ?? 0) + 1;
  const now = input.nowDate ?? new Date();
  const base: Omit<NebulaCapsuleLedgerEntry, "hash"> = {
    seq,
    dedupKey,
    project: "NEBULA",
    category: input.category,
    summary: cleanSummary,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_NEBULA_MASTER",
  };
  const hash = sha256Hex(buildNebulaPayload(base));
  return {
    appended: true,
    duplicateBlocked: false,
    reason: `Appended seq #${seq} (${dedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifyNebulaCapsuleLedger(
  ledger: readonly NebulaCapsuleLedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty Nebula ledger." };
  }
  const keys = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (keys.has(e.dedupKey)) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Duplicate key at seq ${e.seq}.` };
    }
    keys.add(e.dedupKey);
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_NEBULA_MASTER") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash." };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}.` };
    }
    const expected = sha256Hex(
      buildNebulaPayload({
        seq: e.seq,
        dedupKey: e.dedupKey,
        project: e.project,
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

export function exportPortableNebulaEnvelope(ledger: readonly NebulaCapsuleLedgerEntry[]) {
  const verify = verifyNebulaCapsuleLedger(ledger);
  const body = {
    schema: "NS-TC-000001-NEBULA-ACCOUNT-WIDE-CAPSULE-V1" as const,
    spec: NEBULA_CAPSULE_SPEC,
    coreModules: NEBULA_CORE_MODULES,
    continuity: NEBULA_RESEARCH_CONTINUITY,
    vesicleMetrics: NEBULA_CANONICAL_VESICLE_METRICS,
    safetyLocks: NEBULA_SAFETY_LOCKS,
    ledgerHeadHash: verify.headHash,
    ledgerLength: verify.totalEntries,
  };
  const envelopeSha256 = sha256Hex(JSON.stringify(body));
  return { ...body, envelopeSha256 };
}

export function loadNebulaCapsuleLedger(): NebulaCapsuleLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialNebulaCapsuleLedger();
    const raw = localStorage.getItem(NEBULA_CAPSULE_STORAGE_KEY);
    if (!raw) return createInitialNebulaCapsuleLedger();
    const parsed = JSON.parse(raw) as NebulaCapsuleLedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createInitialNebulaCapsuleLedger();
    return verifyNebulaCapsuleLedger(parsed).valid ? parsed : createInitialNebulaCapsuleLedger();
  } catch {
    return createInitialNebulaCapsuleLedger();
  }
}

export function saveNebulaCapsuleLedger(ledger: readonly NebulaCapsuleLedgerEntry[]): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(NEBULA_CAPSULE_STORAGE_KEY, JSON.stringify(ledger));
    }
  } catch {
    // ignore
  }
}

export function summarizeNebulaForExport(
  ledger: readonly NebulaCapsuleLedgerEntry[]
): NebulaMasterExportSummary {
  const verify = verifyNebulaCapsuleLedger(ledger);
  return {
    masterBoard: NEBULA_CAPSULE_SPEC.masterBoard,
    project: NEBULA_CAPSULE_SPEC.project,
    controlPlane: NEBULA_CAPSULE_SPEC.controlPlane,
    mode: NEBULA_CAPSULE_SPEC.mode,
    modulesCount: NEBULA_CORE_MODULES.length,
    continuityRuns: NEBULA_RESEARCH_CONTINUITY.map((c) => c.run),
    repository: NEBULA_CAPSULE_SPEC.repository,
    latestVesiclePr: NEBULA_CAPSULE_SPEC.latestVesiclePr,
    latestVesiclePrStatus: NEBULA_CAPSULE_SPEC.latestVesiclePrStatus,
    entropyStatus: NEBULA_CANONICAL_VESICLE_METRICS.ENTROPY,
    cardiacCorrelation: NEBULA_CANONICAL_VESICLE_METRICS.CARDIAC_CORRELATION,
    accountWideExport: NEBULA_ACCOUNT_SCOPE.ACCOUNT_WIDE_EXPORT,
    allRepoSync: NEBULA_ACCOUNT_SCOPE.ALL_REPOSITORY_SYNC,
    totalEntries: verify.totalEntries,
    valid: verify.valid,
    headHash: verify.headHash,
  };
}

export function readPersistedNebulaExportSummary(): NebulaMasterExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(NEBULA_CAPSULE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NebulaCapsuleLedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return summarizeNebulaForExport(parsed);
  } catch {
    return null;
  }
}

export function buildNebulaCapsuleSe33Frame(
  ledger: readonly NebulaCapsuleLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const summary = summarizeNebulaForExport(ledger);
  const payload = JSON.stringify({
    board: summary.masterBoard,
    project: summary.project,
    modules: summary.modulesCount,
    pr: summary.latestVesiclePr,
    prStatus: summary.latestVesiclePrStatus,
    entropy: summary.entropyStatus,
    head: summary.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_NEBULA_MASTER_CAPSULE");
}

export function runAllNebulaCapsuleSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Core modules & continuity chain
  checks.push({
    id: "NEB_01_MODULES_AND_CONTINUITY",
    label: "11 NEBULA core modules & 6 research runs (RUN080..RUN091) preserved",
    passed:
      NEBULA_CORE_MODULES.length === 11 &&
      NEBULA_RESEARCH_CONTINUITY.length === 6 &&
      NEBULA_RESEARCH_CONTINUITY[5].run === "RUN091" &&
      NEBULA_CAPSULE_SPEC.latestVesiclePr === 33 &&
      NEBULA_CAPSULE_SPEC.latestVesiclePrStatus === "DRAFT_NOT_MERGED",
    detail: `modules=${NEBULA_CORE_MODULES.length}, runs=${NEBULA_RESEARCH_CONTINUITY.map((r) => r.run).join(",")}`,
  });

  // 2. Vesicle NULL metrics & EV/MDV separation
  const vg = evaluateVesicleMeasurementGuard({
    vesicleCount: null,
    sizeDistribution: null,
    cargoVerified: false,
    classification: "EXOSOME",
  });
  checks.push({
    id: "NEB_02_VESICLE_NULL_AND_MDV",
    label: "EV_GROUPS=3, MDV_PATHWAY=SEPARATE, NULL measurements & ENTROPY=NOT_COMPUTABLE",
    passed:
      NEBULA_EV_GROUPS.length === 3 &&
      NEBULA_CANONICAL_VESICLE_METRICS.MDV_PATHWAY === "SEPARATE" &&
      NEBULA_CANONICAL_VESICLE_METRICS.VESICLE_COUNT === null &&
      vg.entropyStatus === "NOT_COMPUTABLE" &&
      vg.cardiacCorrelationStatus === "NOT_MEASURED",
    detail: `evGroups=${NEBULA_EV_GROUPS.length}, entropy=${vg.entropyStatus}`,
  });

  // 3. Account scope & incomplete sync flags preserved
  checks.push({
    id: "NEB_03_ACCOUNT_SCOPE_HONESTY",
    label: "Honest partial/incomplete status preserved (no premature completion claim)",
    passed:
      NEBULA_ACCOUNT_SCOPE.ACCOUNT_WIDE_EXPORT === "NOT_COMPLETED" &&
      NEBULA_ACCOUNT_SCOPE.ALL_REPOSITORY_SYNC === "NOT_COMPLETED" &&
      NEBULA_ACCOUNT_SCOPE.ALL_DISCUSSIONS_SYNC === "NOT_COMPLETED" &&
      NEBULA_CAPSULE_SPEC.masterStatus.accountInventory === "INCOMPLETE",
    detail: `export=${NEBULA_ACCOUNT_SCOPE.ACCOUNT_WIDE_EXPORT}, inv=${NEBULA_CAPSULE_SPEC.masterStatus.accountInventory}`,
  });

  // 4. All 8 safety locks + PR merge / production deploy blocked
  const blockedActions: NebulaGatedAction[] = [
    "PRIVATE_DATA_EXPORT",
    "CREDENTIAL_EXPORT",
    "WET_LAB_OPERATION",
    "BIOLOGICAL_RELEASE",
    "BIOLOGICAL_ACTION",
    "NETWORK_INTERFERENCE",
    "EXTERNAL_LOAD_ATTACK",
    "UNBOUNDED_STRESS_TEST",
    "MERGE_VESICLE_PR_33",
    "DIRECT_PRODUCTION_DEPLOY",
  ];
  const allBlocked = blockedActions.every((a) => !evaluateNebulaMasterGate(a).allowed);
  const synthesisOk = evaluateNebulaMasterGate("CROSS_MODULE_SYNTHESIS").allowed;
  checks.push({
    id: "NEB_04_SAFETY_AND_GITHUB_GATES",
    label: "All 8 safety locks + PR #33 merge & production deploy blocked; synthesis enabled",
    passed: allBlocked && synthesisOk,
    detail: `blocked=${blockedActions.length}/10, synthesis=${synthesisOk}`,
  });

  // 5. Duplicate-checked SHA-256 ledger + portable capsule envelope
  const l0 = createInitialNebulaCapsuleLedger();
  const dup = appendNebulaCapsuleEntry(l0, {
    category: "CONTINUITY",
    dedupKey: "NEBULA:CONTINUITY:RUN080_TO_RUN091",
    summary: "Duplicate continuity",
  });
  const env = exportPortableNebulaEnvelope(l0);
  checks.push({
    id: "NEB_05_DUP_CHECK_AND_CAPSULE",
    label: "DUPLICATE_CHECK=ENABLED & portable envelope SHA-256 checksum generated",
    passed: !dup.appended && dup.duplicateBlocked && env.envelopeSha256.length === 64,
    detail: `dupBlocked=${dup.duplicateBlocked}, shaLen=${env.envelopeSha256.length}`,
  });

  // 6. Ledger verify + S.E.33 frame
  const verify = verifyNebulaCapsuleLedger(l0);
  const frame = buildNebulaCapsuleSe33Frame(l0, 9801n);
  checks.push({
    id: "NEB_06_LEDGER_AND_SE33",
    label: "Nebula SHA-256 ledger intact & S.E.33 frame valid",
    passed: verify.valid && frame.isValid && frame.header.magic === 0x33,
    detail: `entries=${verify.totalEntries}, frameValid=${frame.isValid}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
