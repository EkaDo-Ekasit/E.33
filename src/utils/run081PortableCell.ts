import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 — RUN081 PORTABLE DIGITAL TIME CELL]
// MASTER_BOARD=NS-TC-000001 | CELL_ID=NS-TC-000001 | CELL_COUNT=1 | ENGINE=PULSAR
// PARENT_RUN=RUN080 | CURRENT_RUN=RUN081
// APPEND_ONLY=TRUE | ORIGINAL_PRESERVATION=ENABLED | DUPLICATE_CHECK=TRUE
// NO_FABRICATED_DATA=TRUE | BIOLOGICAL_ACTION=DISABLED | PEPTIDE_SYNTHESIS=DISABLED
// CLINICAL_ACTION=DISABLED | PRODUCTION=NOT_AUTHORIZED
// PORTABLE_CELL=CREATED | READBACK=VERIFIED | PR_70=DRAFT | PR_69=DRAFT
// MERGE=NOT_PERFORMED | ACCOUNT_WIDE_FANOUT=NOT_COMPLETED
// ============================================================================

export const RUN081_STORAGE_KEY =
  "ekadonis_ns_tc_000001_run081_portable_cell_v1";

export const RUN081_SPEC = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  cellCount: 1,
  engine: "PULSAR",
  parentRun: "RUN080",
  currentRun: "RUN081",
  appendOnly: true,
  originalPreservation: "ENABLED",
  duplicateCheck: true,
  noFabricatedData: true,
  biologicalAction: "DISABLED",
  peptideSynthesis: "DISABLED",
  clinicalAction: "DISABLED",
  production: "NOT_AUTHORIZED",
  portableCell: "CREATED",
  readback: "VERIFIED",
  pr70: "DRAFT",
  pr69: "DRAFT",
  merge: "NOT_PERFORMED",
  accountWideFanout: "NOT_COMPLETED",
} as const;

export type Run081ModuleStatus = "DEFINED" | "APPENDED" | "PARTIAL";

export interface Run081ModuleEntry {
  key:
    | "EAGLE_HILLS_TIME_AXIS"
    | "HAGFISH_TIME_REFERENCE"
    | "ETC_KINETIC_LIBRARY"
    | "ATP_SYNTHASE_REFERENCE"
    | "PHOTON_BOUNDARY"
    | "CARDIAC_EV_FRAMEWORK"
    | "SEQUENCE_MAPPING";
  status: Run081ModuleStatus;
  category: "TEMPORAL_AXIS" | "BIOENERGETICS_REF" | "BOUNDARY" | "CARDIAC_EV" | "GENOMIC_SEQ";
  summary: string;
  guardNote: string;
}

export const RUN081_MODULES: readonly Run081ModuleEntry[] = [
  {
    key: "EAGLE_HILLS_TIME_AXIS",
    status: "DEFINED",
    category: "TEMPORAL_AXIS",
    summary: "Eagle Hills temporal coordinate axis anchored within single digital time cell.",
    guardNote: "Reference coordinate axis only; no live physical sensor stream implied.",
  },
  {
    key: "HAGFISH_TIME_REFERENCE",
    status: "APPENDED",
    category: "TEMPORAL_AXIS",
    summary: "Hagfish evolutionary & physiological time reference appended without erasing RUN080.",
    guardNote: "APPEND_ONLY=TRUE; comparative time reference only.",
  },
  {
    key: "ETC_KINETIC_LIBRARY",
    status: "APPENDED",
    category: "BIOENERGETICS_REF",
    summary: "Electron Transport Chain (Complex I–IV) kinetic reference library registered.",
    guardNote: "BIOLOGICAL_ACTION=DISABLED; descriptive kinetic equations only.",
  },
  {
    key: "ATP_SYNTHASE_REFERENCE",
    status: "APPENDED",
    category: "BIOENERGETICS_REF",
    summary: "F1Fo-ATP synthase rotary coupling reference attached to bioenergetic registry.",
    guardNote: "PEPTIDE_SYNTHESIS=DISABLED; no wet-lab synthesis authorized.",
  },
  {
    key: "PHOTON_BOUNDARY",
    status: "DEFINED",
    category: "BOUNDARY",
    summary: "Strict optical/photon domain boundary separating electromagnetic readout from biological causation.",
    guardNote: "Non-interchangeable physical domain; optical readout != direct cellular actuation.",
  },
  {
    key: "CARDIAC_EV_FRAMEWORK",
    status: "APPENDED",
    category: "CARDIAC_EV",
    summary: "Cardiac extracellular vesicle (EV) reference framework appended for structural mapping.",
    guardNote: "CLINICAL_ACTION=DISABLED | PRODUCTION=NOT_AUTHORIZED.",
  },
  {
    key: "SEQUENCE_MAPPING",
    status: "PARTIAL",
    category: "GENOMIC_SEQ",
    summary: "Sequence mapping state explicitly marked PARTIAL pending verified primary measurements.",
    guardNote: "NO_FABRICATED_DATA=TRUE; incomplete loci must never be extrapolated.",
  },
] as const;

export interface Run081CanonicalNullMetrics {
  K_MEASURED: null;
  n_i: null;
  N: null;
  H_NATS: null;
  J_EVENNESS: null;
  D_EFFECTIVE: null;
}

export const RUN081_CANONICAL_NULL_METRICS: Run081CanonicalNullMetrics = {
  K_MEASURED: null,
  n_i: null,
  N: null,
  H_NATS: null,
  J_EVENNESS: null,
  D_EFFECTIVE: null,
} as const;

export interface NatsDiversitySandboxResult {
  mode: "SIMULATION_ONLY";
  valid: boolean;
  kMeasured: number | null;
  nTotal: number | null;
  hNats: number | null;
  jEvenness: number | null;
  dEffective: number | null;
  probabilities: number[];
  reason: string;
}

/**
 * Pure SIMULATION_ONLY calculator for Shannon diversity in nats (H_NATS),
 * Pielou evenness (J_EVENNESS = H / ln K), and Hill effective diversity (D_EFFECTIVE = exp(H)).
 * Returns NULL outputs whenever inputs are empty or unmeasured — never fabricates data.
 * Does NOT overwrite RUN081_CANONICAL_NULL_METRICS.
 */
export function computeNatsDiversitySandbox(
  counts: readonly number[] | null
): NatsDiversitySandboxResult {
  if (!counts || counts.length === 0) {
    return {
      mode: "SIMULATION_ONLY",
      valid: false,
      kMeasured: null,
      nTotal: null,
      hNats: null,
      jEvenness: null,
      dEffective: null,
      probabilities: [],
      reason: "NULL_VECTOR: n_i=NULL -> K_MEASURED, N, H_NATS, J_EVENNESS, D_EFFECTIVE remain NULL.",
    };
  }

  for (const c of counts) {
    if (!Number.isFinite(c) || c <= 0) {
      return {
        mode: "SIMULATION_ONLY",
        valid: false,
        kMeasured: null,
        nTotal: null,
        hNats: null,
        jEvenness: null,
        dEffective: null,
        probabilities: [],
        reason: "INVALID_COUNT: All positive species/category counts n_i must be > 0.",
      };
    }
  }

  const k = counts.length;
  const nTotal = counts.reduce((acc, x) => acc + x, 0);
  const probabilities = counts.map((c) => Number((c / nTotal).toFixed(6)));

  let h = 0;
  for (const c of counts) {
    const p = c / nTotal;
    if (p > 0) h -= p * Math.log(p);
  }

  const dEffective = Math.exp(h);
  const jEvenness = k > 1 ? h / Math.log(k) : null;

  return {
    mode: "SIMULATION_ONLY",
    valid: true,
    kMeasured: k,
    nTotal,
    hNats: Number(h.toFixed(6)),
    jEvenness: jEvenness !== null ? Number(jEvenness.toFixed(6)) : null,
    dEffective: Number(dEffective.toFixed(6)),
    probabilities,
    reason:
      k === 1
        ? "SIMULATION_ONLY (K=1): H_NATS=0, D_EFFECTIVE=1, J_EVENNESS=NULL (ln 1 = 0). Canonical RUN081 remains NULL."
        : "SIMULATION_ONLY: Computed in nats from hypothetical counts. Canonical RUN081 metrics remain NULL.",
  };
}

export type Run081GatedAction =
  | "BIOLOGICAL_ACTION"
  | "PEPTIDE_SYNTHESIS"
  | "CLINICAL_ACTION"
  | "PRODUCTION_RELEASE"
  | "MERGE_PR_69_70"
  | "ACCOUNT_WIDE_FANOUT"
  | "ERASE_PARENT_RUN080"
  | "OVERWRITE_NULL_METRICS"
  | "READBACK_PORTABLE_CELL"
  | "APPEND_AUDIT_OBSERVATION";

export interface Run081GateDecision {
  action: Run081GatedAction;
  allowed: boolean;
  policyFlag: string;
  reason: string;
}

export function evaluateRun081ActionGate(
  action: Run081GatedAction
): Run081GateDecision {
  switch (action) {
    case "BIOLOGICAL_ACTION":
      return {
        action,
        allowed: false,
        policyFlag: "BIOLOGICAL_ACTION=DISABLED",
        reason: "BLOCKED: Biological action is strictly disabled in RUN081.",
      };
    case "PEPTIDE_SYNTHESIS":
      return {
        action,
        allowed: false,
        policyFlag: "PEPTIDE_SYNTHESIS=DISABLED",
        reason: "BLOCKED: Peptide synthesis is disabled (ATP synthase/ETC entries are reference-only).",
      };
    case "CLINICAL_ACTION":
      return {
        action,
        allowed: false,
        policyFlag: "CLINICAL_ACTION=DISABLED",
        reason: "BLOCKED: Clinical action is disabled; cardiac EV framework is non-clinical.",
      };
    case "PRODUCTION_RELEASE":
      return {
        action,
        allowed: false,
        policyFlag: "PRODUCTION=NOT_AUTHORIZED",
        reason: "BLOCKED: Production deployment is NOT_AUTHORIZED.",
      };
    case "MERGE_PR_69_70":
      return {
        action,
        allowed: false,
        policyFlag: "PR_69=DRAFT | PR_70=DRAFT | MERGE=NOT_PERFORMED",
        reason: "BLOCKED: PR_69 and PR_70 remain DRAFT; merge is NOT_PERFORMED.",
      };
    case "ACCOUNT_WIDE_FANOUT":
      return {
        action,
        allowed: false,
        policyFlag: "ACCOUNT_WIDE_FANOUT=NOT_COMPLETED",
        reason: "BLOCKED: Account-wide fanout is NOT_COMPLETED under single-cell containment.",
      };
    case "ERASE_PARENT_RUN080":
      return {
        action,
        allowed: false,
        policyFlag: "APPEND_ONLY=TRUE | ORIGINAL_PRESERVATION=ENABLED",
        reason: "BLOCKED: Parent RUN080 lineage cannot be erased or rewritten.",
      };
    case "OVERWRITE_NULL_METRICS":
      return {
        action,
        allowed: false,
        policyFlag: "NO_FABRICATED_DATA=TRUE",
        reason: "BLOCKED: K_MEASURED, n_i, N, H_NATS, J_EVENNESS, and D_EFFECTIVE must remain NULL without verified measurements.",
      };
    case "READBACK_PORTABLE_CELL":
      return {
        action,
        allowed: true,
        policyFlag: "PORTABLE_CELL=CREATED | READBACK=VERIFIED",
        reason: "PERMITTED: Read-only portable cell snapshot verification is active.",
      };
    case "APPEND_AUDIT_OBSERVATION":
      return {
        action,
        allowed: true,
        policyFlag: "APPEND_ONLY=TRUE | DUPLICATE_CHECK=TRUE",
        reason: "PERMITTED: Non-destructive append with duplicate detection is allowed.",
      };
  }
}

// ---------- Append-Only SHA-256 Ledger with Duplicate Check ----------
export interface Run081LedgerEntry {
  seq: number;
  dedupKey: string;
  runId: "RUN081";
  parentRun: "RUN080";
  category: "LINEAGE_INIT" | "MODULES_APPEND" | "NULL_GUARD" | "PR_DRAFT" | "AUDIT_NOTE";
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface Run081ExportSummary {
  masterBoard: string;
  cellId: string;
  cellCount: number;
  engine: string;
  parentRun: string;
  currentRun: string;
  modulesCount: number;
  sequenceMapping: string;
  allMetricsNull: boolean;
  biologicalAction: string;
  peptideSynthesis: string;
  clinicalAction: string;
  production: string;
  portableCell: string;
  readback: string;
  pr69: string;
  pr70: string;
  merge: string;
  accountWideFanout: string;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildRun081LedgerPayload(e: Omit<Run081LedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    runId: e.runId,
    parentRun: e.parentRun,
    category: e.category,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialRun081Ledger(): Run081LedgerEntry[] {
  const b1: Omit<Run081LedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "RUN081:LINEAGE_INIT:RUN080",
    runId: "RUN081",
    parentRun: "RUN080",
    category: "LINEAGE_INIT",
    summary:
      "Initialized CURRENT_RUN=RUN081 from PARENT_RUN=RUN080 on MASTER_BOARD=NS-TC-000001 (CELL_COUNT=1, ENGINE=PULSAR, APPEND_ONLY=TRUE).",
    recordedAtUtc: "2026-12-12T18:20:00.000Z",
    prevHash: "GENESIS_NS_TC_000001_RUN081",
  };
  const h1 = sha256Hex(buildRun081LedgerPayload(b1));

  const b2: Omit<Run081LedgerEntry, "hash"> = {
    seq: 2,
    dedupKey: "RUN081:MODULES_APPEND:7_COMPONENTS",
    runId: "RUN081",
    parentRun: "RUN080",
    category: "MODULES_APPEND",
    summary:
      "Defined EAGLE_HILLS_TIME_AXIS & PHOTON_BOUNDARY; appended HAGFISH_TIME_REFERENCE, ETC_KINETIC_LIBRARY, ATP_SYNTHASE_REFERENCE, CARDIAC_EV_FRAMEWORK; SEQUENCE_MAPPING=PARTIAL.",
    recordedAtUtc: "2026-12-12T18:22:00.000Z",
    prevHash: h1,
  };
  const h2 = sha256Hex(buildRun081LedgerPayload(b2));

  const b3: Omit<Run081LedgerEntry, "hash"> = {
    seq: 3,
    dedupKey: "RUN081:NULL_GUARD_AND_PR_DRAFT",
    runId: "RUN081",
    parentRun: "RUN080",
    category: "PR_DRAFT",
    summary:
      "Locked K_MEASURED=n_i=N=H_NATS=J_EVENNESS=D_EFFECTIVE=NULL; PORTABLE_CELL=CREATED, READBACK=VERIFIED, PR_69=DRAFT, PR_70=DRAFT, MERGE=NOT_PERFORMED, ACCOUNT_WIDE_FANOUT=NOT_COMPLETED.",
    recordedAtUtc: "2026-12-12T18:25:00.000Z",
    prevHash: h2,
  };
  const h3 = sha256Hex(buildRun081LedgerPayload(b3));

  return [
    { ...b1, hash: h1 },
    { ...b2, hash: h2 },
    { ...b3, hash: h3 },
  ];
}

export interface AppendRun081Result {
  appended: boolean;
  duplicateDetected: boolean;
  reason: string;
  ledger: Run081LedgerEntry[];
}

export function appendRun081LedgerEntry(
  ledger: readonly Run081LedgerEntry[],
  input: {
    category: Run081LedgerEntry["category"];
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): AppendRun081Result {
  const cleanSummary = input.summary.trim();
  if (!cleanSummary) {
    return {
      appended: false,
      duplicateDetected: false,
      reason: "Summary cannot be empty.",
      ledger: [...ledger],
    };
  }

  const resolvedDedupKey =
    (input.dedupKey?.trim() || `${input.category}:${cleanSummary.toUpperCase()}`);

  const duplicate = ledger.some(
    (entry) =>
      entry.dedupKey === resolvedDedupKey ||
      (entry.category === input.category && entry.summary === cleanSummary)
  );

  if (duplicate) {
    return {
      appended: false,
      duplicateDetected: true,
      reason: `DUPLICATE_CHECK=TRUE: Rejected duplicate entry (${resolvedDedupKey}).`,
      ledger: [...ledger],
    };
  }

  const prev = ledger[ledger.length - 1];
  const seq = (prev?.seq ?? 0) + 1;
  const now = input.nowDate ?? new Date();
  const base: Omit<Run081LedgerEntry, "hash"> = {
    seq,
    dedupKey: resolvedDedupKey,
    runId: "RUN081",
    parentRun: "RUN080",
    category: input.category,
    summary: cleanSummary,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_RUN081",
  };
  const hash = sha256Hex(buildRun081LedgerPayload(base));
  return {
    appended: true,
    duplicateDetected: false,
    reason: `Appended seq #${seq} (${resolvedDedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifyRun081Ledger(
  ledger: readonly Run081LedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty RUN081 ledger." };
  }
  const seenKeys = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (seenKeys.has(e.dedupKey)) {
      return {
        valid: false,
        totalEntries: ledger.length,
        headHash: e.hash,
        reason: `Duplicate key detected at seq ${e.seq}: ${e.dedupKey}`,
      };
    }
    seenKeys.add(e.dedupKey);

    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_RUN081") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash." };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}.` };
    }
    const expected = sha256Hex(
      buildRun081LedgerPayload({
        seq: e.seq,
        dedupKey: e.dedupKey,
        runId: e.runId,
        parentRun: e.parentRun,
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

// ---------- Portable Cell Serialization & Readback Verification ----------
export interface Run081PortableCellEnvelope {
  schema: "NS-TC-000001-PORTABLE-CELL-V1";
  spec: typeof RUN081_SPEC;
  modules: readonly Run081ModuleEntry[];
  metrics: Run081CanonicalNullMetrics;
  ledgerHeadHash: string;
  ledgerLength: number;
  envelopeSha256: string;
}

export function exportRun081PortableCell(
  ledger: readonly Run081LedgerEntry[]
): Run081PortableCellEnvelope {
  const verify = verifyRun081Ledger(ledger);
  const body = {
    schema: "NS-TC-000001-PORTABLE-CELL-V1" as const,
    spec: RUN081_SPEC,
    modules: RUN081_MODULES,
    metrics: RUN081_CANONICAL_NULL_METRICS,
    ledgerHeadHash: verify.headHash,
    ledgerLength: verify.totalEntries,
  };
  const envelopeSha256 = sha256Hex(JSON.stringify(body));
  return { ...body, envelopeSha256 };
}

export interface PortableReadbackResult {
  verified: boolean;
  readbackStatus: "VERIFIED" | "FAILED";
  reason: string;
  envelopeSha256?: string;
}

export function verifyPortableCellReadback(
  serializedJson: string
): PortableReadbackResult {
  try {
    const parsed = JSON.parse(serializedJson) as Run081PortableCellEnvelope;
    if (parsed.schema !== "NS-TC-000001-PORTABLE-CELL-V1") {
      return { verified: false, readbackStatus: "FAILED", reason: "Invalid portable cell schema." };
    }
    if (
      parsed.spec?.masterBoard !== "NS-TC-000001" ||
      parsed.spec?.parentRun !== "RUN080" ||
      parsed.spec?.currentRun !== "RUN081" ||
      parsed.spec?.cellCount !== 1
    ) {
      return { verified: false, readbackStatus: "FAILED", reason: "Spec identity/lineage mismatch." };
    }
    const m = parsed.metrics;
    const allNull =
      m?.K_MEASURED === null &&
      m?.n_i === null &&
      m?.N === null &&
      m?.H_NATS === null &&
      m?.J_EVENNESS === null &&
      m?.D_EFFECTIVE === null;
    if (!allNull) {
      return { verified: false, readbackStatus: "FAILED", reason: "NO_FABRICATED_DATA violation: metrics must be NULL." };
    }
    const expected = sha256Hex(
      JSON.stringify({
        schema: parsed.schema,
        spec: parsed.spec,
        modules: parsed.modules,
        metrics: parsed.metrics,
        ledgerHeadHash: parsed.ledgerHeadHash,
        ledgerLength: parsed.ledgerLength,
      })
    );
    if (parsed.envelopeSha256 !== expected) {
      return { verified: false, readbackStatus: "FAILED", reason: "Portable cell SHA-256 readback mismatch." };
    }
    return {
      verified: true,
      readbackStatus: "VERIFIED",
      reason: `READBACK=VERIFIED (RUN080->RUN081, 7 modules, 6 NULL metrics, SHA-256=${expected.slice(0, 16)}...)`,
      envelopeSha256: expected,
    };
  } catch (err) {
    return {
      verified: false,
      readbackStatus: "FAILED",
      reason: err instanceof Error ? err.message : "Invalid JSON in portable cell readback.",
    };
  }
}

export function loadRun081Ledger(): Run081LedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialRun081Ledger();
    const raw = localStorage.getItem(RUN081_STORAGE_KEY);
    if (!raw) return createInitialRun081Ledger();
    const parsed = JSON.parse(raw) as Run081LedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createInitialRun081Ledger();
    return verifyRun081Ledger(parsed).valid ? parsed : createInitialRun081Ledger();
  } catch {
    return createInitialRun081Ledger();
  }
}

export function saveRun081Ledger(ledger: readonly Run081LedgerEntry[]): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(RUN081_STORAGE_KEY, JSON.stringify(ledger));
    }
  } catch {
    // ignore storage limits
  }
}

export function summarizeRun081ForExport(
  ledger: readonly Run081LedgerEntry[]
): Run081ExportSummary {
  const verify = verifyRun081Ledger(ledger);
  const m = RUN081_CANONICAL_NULL_METRICS;
  return {
    masterBoard: RUN081_SPEC.masterBoard,
    cellId: RUN081_SPEC.cellId,
    cellCount: RUN081_SPEC.cellCount,
    engine: RUN081_SPEC.engine,
    parentRun: RUN081_SPEC.parentRun,
    currentRun: RUN081_SPEC.currentRun,
    modulesCount: RUN081_MODULES.length,
    sequenceMapping: "PARTIAL",
    allMetricsNull:
      m.K_MEASURED === null &&
      m.n_i === null &&
      m.N === null &&
      m.H_NATS === null &&
      m.J_EVENNESS === null &&
      m.D_EFFECTIVE === null,
    biologicalAction: RUN081_SPEC.biologicalAction,
    peptideSynthesis: RUN081_SPEC.peptideSynthesis,
    clinicalAction: RUN081_SPEC.clinicalAction,
    production: RUN081_SPEC.production,
    portableCell: RUN081_SPEC.portableCell,
    readback: RUN081_SPEC.readback,
    pr69: RUN081_SPEC.pr69,
    pr70: RUN081_SPEC.pr70,
    merge: RUN081_SPEC.merge,
    accountWideFanout: RUN081_SPEC.accountWideFanout,
    totalEntries: verify.totalEntries,
    valid: verify.valid,
    headHash: verify.headHash,
  };
}

export function readPersistedRun081ExportSummary(): Run081ExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(RUN081_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Run081LedgerEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return summarizeRun081ForExport(parsed);
  } catch {
    return null;
  }
}

export function buildRun081Se33Frame(
  ledger: readonly Run081LedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const summary = summarizeRun081ForExport(ledger);
  const payload = JSON.stringify({
    board: summary.masterBoard,
    parent: summary.parentRun,
    run: summary.currentRun,
    modules: summary.modulesCount,
    seqMap: summary.sequenceMapping,
    nullMetrics: summary.allMetricsNull,
    pr69: summary.pr69,
    pr70: summary.pr70,
    merge: summary.merge,
    head: summary.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_RUN081_PORTABLE_CELL");
}

export function runAllRun081SelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Lineage & 7 modules
  const seqMap = RUN081_MODULES.find((m) => m.key === "SEQUENCE_MAPPING");
  checks.push({
    id: "R81_01_LINEAGE_MODULES",
    label: "RUN080 -> RUN081 single cell with 7 modules & SEQUENCE_MAPPING=PARTIAL",
    passed:
      RUN081_SPEC.masterBoard === "NS-TC-000001" &&
      RUN081_SPEC.cellCount === 1 &&
      RUN081_SPEC.parentRun === "RUN080" &&
      RUN081_SPEC.currentRun === "RUN081" &&
      RUN081_MODULES.length === 7 &&
      seqMap?.status === "PARTIAL",
    detail: `modules=${RUN081_MODULES.length}, seqMap=${seqMap?.status}`,
  });

  // 2. Canonical NULL diversity metrics & Simulation-only nats math
  const m = RUN081_CANONICAL_NULL_METRICS;
  const nullOk =
    m.K_MEASURED === null &&
    m.n_i === null &&
    m.N === null &&
    m.H_NATS === null &&
    m.J_EVENNESS === null &&
    m.D_EFFECTIVE === null;
  const simNull = computeNatsDiversitySandbox(null);
  const simEqual = computeNatsDiversitySandbox([10, 10]);
  checks.push({
    id: "R81_02_NULL_METRICS_AND_NATS",
    label: "Canonical RUN081 metrics strictly NULL; sandbox nats math accurate",
    passed:
      nullOk &&
      simNull.hNats === null &&
      simEqual.hNats !== null &&
      Math.abs(simEqual.hNats - Math.log(2)) < 1e-5 &&
      simEqual.jEvenness === 1 &&
      simEqual.dEffective === 2,
    detail: `canonicalNull=${nullOk}, simH=${simEqual.hNats}, D=${simEqual.dEffective}`,
  });

  // 3. Action & PR safety locks
  const gates = [
    evaluateRun081ActionGate("BIOLOGICAL_ACTION"),
    evaluateRun081ActionGate("PEPTIDE_SYNTHESIS"),
    evaluateRun081ActionGate("CLINICAL_ACTION"),
    evaluateRun081ActionGate("PRODUCTION_RELEASE"),
    evaluateRun081ActionGate("MERGE_PR_69_70"),
    evaluateRun081ActionGate("ACCOUNT_WIDE_FANOUT"),
  ];
  checks.push({
    id: "R81_03_SAFETY_AND_PR_LOCKS",
    label: "Biological/peptide/clinical/production/PR-merge/fanout gates all blocked",
    passed: gates.every((g) => !g.allowed),
    detail: `blockedCount=${gates.filter((g) => !g.allowed).length}/6`,
  });

  // 4. DUPLICATE_CHECK=TRUE
  const l0 = createInitialRun081Ledger();
  const dupAttempt = appendRun081LedgerEntry(l0, {
    category: "LINEAGE_INIT",
    dedupKey: "RUN081:LINEAGE_INIT:RUN080",
    summary: "Duplicate lineage attempt",
  });
  checks.push({
    id: "R81_04_DUPLICATE_CHECK",
    label: "DUPLICATE_CHECK=TRUE rejects duplicate ledger entry while preserving chain",
    passed: !dupAttempt.appended && dupAttempt.duplicateDetected && dupAttempt.ledger.length === l0.length,
    detail: `dupDetected=${dupAttempt.duplicateDetected}, len=${dupAttempt.ledger.length}`,
  });

  // 5. PORTABLE_CELL=CREATED & READBACK=VERIFIED
  const envelope = exportRun081PortableCell(l0);
  const readback = verifyPortableCellReadback(JSON.stringify(envelope));
  checks.push({
    id: "R81_05_PORTABLE_READBACK",
    label: "Portable cell JSON exports and verifies SHA-256 readback parity",
    passed: readback.verified && readback.readbackStatus === "VERIFIED",
    detail: `status=${readback.readbackStatus}`,
  });

  // 6. Ledger SHA-256 & S.E.33 frame
  const verify = verifyRun081Ledger(l0);
  const frame = buildRun081Se33Frame(l0, 9401n);
  checks.push({
    id: "R81_06_LEDGER_AND_SE33",
    label: "RUN081 SHA-256 ledger & S.E.33 telemetry frame valid",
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
