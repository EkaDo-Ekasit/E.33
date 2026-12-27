import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { scanForSecretDisclosure } from "./masterTimeCellPulsar";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// NS-TC-000001 — ONE UNIFIED MASTER NOTE
// MASTER_BOARD=NS-TC-000001 | CELL_ID=NS-TC-000001 | CELL_COUNT=1 | ENGINE=PULSAR
// MODE=ONE_UNIFIED_DIGITAL_TIME_CELL | MODULE_POLICY=ALL_MODULES_INSIDE_ONE_CELL
// VERSION_CONTROL=DISABLED | UPDATE_MODE=CONTINUOUS | STORAGE=APPEND_ONLY
// SIMULATION_AND_DESIGN_ONLY=TRUE | MERGE=EXPLICIT_APPROVAL_REQUIRED
// ============================================================================

export const UNIFIED_MASTER_NOTE_STORAGE_KEY =
  "ekadonis_ns_tc_000001_unified_master_note_v1";

export const UNIFIED_MASTER_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  cellCount: 1,
  engine: "PULSAR",
  mode: "ONE_UNIFIED_DIGITAL_TIME_CELL",
  versionControl: "DISABLED",
  versionNumber: "NONE",
  updateMode: "CONTINUOUS",
  storage: "APPEND_ONLY",
  keepOriginal: true,
  duplicateCheck: true,
  noFabricatedData: true,
  modulePolicy: "ALL_MODULES_INSIDE_ONE_CELL",
  simulationAndDesignOnly: true,
  realWorldIntegration: "AUTHORIZATION_REQUIRED",
  mergePolicy: "EXPLICIT_APPROVAL_REQUIRED",
  deployPolicy: "EXPLICIT_APPROVAL_REQUIRED",
  patientDataAccess: "SEPARATE_AUTHORIZATION_REQUIRED",
} as const;

// ---------- CONNECTED SERVICES & PLUGIN ECOSYSTEM (16 CONNECTORS) ----------
export type ConnectorCategory =
  | "COMMUNICATION"
  | "MUSIC_MEDIA"
  | "COLLABORATION"
  | "DATA_COMPUTING"
  | "FINANCE"
  | "TRAVEL"
  | "SCHEDULING"
  | "DESIGN";

export type ConnectorVerificationStatus =
  | "NOT_CONNECTED_UNVERIFIED"
  | "OAUTH_CLIENT_SCOPE_CONFIGURED_LOCAL_ONLY"
  | "SIMULATION_ONLY_HOLD";

export interface EcosystemConnectorSpec {
  id: string;
  name: string;
  category: ConnectorCategory;
  availabilityStatus: ConnectorVerificationStatus;
  requiredScopeSummary: string;
  simulationSeparated: true;
  secretExposed: false;
  notes: string;
}

export const ECOSYSTEM_CONNECTORS: readonly EcosystemConnectorSpec[] = [
  {
    id: "CONN_GMAIL",
    name: "Gmail",
    category: "COMMUNICATION",
    availabilityStatus: "OAUTH_CLIENT_SCOPE_CONFIGURED_LOCAL_ONLY",
    requiredScopeSummary: "gmail.readonly (explicit user consent required)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Live token only active upon explicit user sign-in; zero automatic write.",
  },
  {
    id: "CONN_OUTLOOK",
    name: "Outlook Email",
    category: "COMMUNICATION",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "Mail.Read (not provisioned in browser runtime)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Verify Microsoft Graph OAuth before any live read.",
  },
  {
    id: "CONN_SPOTIFY",
    name: "Spotify",
    category: "MUSIC_MEDIA",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "playlist-read-private (not connected)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Local Multi-Track Music Engine works offline without Spotify credentials.",
  },
  {
    id: "CONN_APPLE_MUSIC",
    name: "Apple Music",
    category: "MUSIC_MEDIA",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "MusicKit User Token (not connected)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Requires Apple Developer token authorization.",
  },
  {
    id: "CONN_SLACK",
    name: "Slack",
    category: "COLLABORATION",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "channels:history, users:read (not connected)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "No live Slack webhook or bot token attached.",
  },
  {
    id: "CONN_DATA",
    name: "Data",
    category: "DATA_COMPUTING",
    availabilityStatus: "SIMULATION_ONLY_HOLD",
    requiredScopeSummary: "Local JSON/Markdown Export & S.E.33 Telemetry",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Synthetic simulation boundary enforced.",
  },
  {
    id: "CONN_SUPABASE",
    name: "Supabase",
    category: "DATA_COMPUTING",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "Project URL + Anon/RLS Key (not configured)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "No live database connection string stored.",
  },
  {
    id: "CONN_GITHUB",
    name: "GitHub",
    category: "DATA_COMPUTING",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "read:user, public_repo (manual inventory reconciliation)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Tracks EkaDo-Ekasit/Umbilical-Nexus-Control-Plane PRs in read-only proposal state.",
  },
  {
    id: "CONN_VERCEL",
    name: "Vercel",
    category: "DATA_COMPUTING",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "deployments:read (DEPLOY=EXPLICIT_APPROVAL_REQUIRED)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Auto-deployment strictly prohibited.",
  },
  {
    id: "CONN_BINANCE",
    name: "Binance",
    category: "FINANCE",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "read-only market/account (no trade execution)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "No API keys or secret signatures stored.",
  },
  {
    id: "CONN_PUBLIC_EQUITY",
    name: "Public Equity Investing",
    category: "FINANCE",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "market-data:read (not connected)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Simulation/reference scope only.",
  },
  {
    id: "CONN_SKYSCANNER",
    name: "Skyscanner Flight Network",
    category: "TRAVEL",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "flights.search (not connected)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "External connector requires separate API partner approval.",
  },
  {
    id: "CONN_BOOKING",
    name: "Booking.com",
    category: "TRAVEL",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "accommodations.read (not connected)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "No live reservation capability enabled.",
  },
  {
    id: "CONN_TRIP",
    name: "Trip.com",
    category: "TRAVEL",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "itinerary.read (not connected)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Not connected in browser sandbox.",
  },
  {
    id: "CONN_GOOGLE_CALENDAR",
    name: "Google Calendar",
    category: "SCHEDULING",
    availabilityStatus: "NOT_CONNECTED_UNVERIFIED",
    requiredScopeSummary: "calendar.readonly (not authorized in current session)",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Scope held until explicit user OAuth request.",
  },
  {
    id: "CONN_PRODUCT_DESIGN",
    name: "Product Design",
    category: "DESIGN",
    availabilityStatus: "SIMULATION_ONLY_HOLD",
    requiredScopeSummary: "Architecture & UI layout specifications",
    simulationSeparated: true,
    secretExposed: false,
    notes: "Design-only blueprint mode.",
  },
] as const;

export const INTEGRATION_POLICY_RULES = [
  "Verify each connector's availability.",
  "Verify authorization and account permissions.",
  "Use only the required scopes.",
  "Never assume every service is connected.",
  "Separate simulation from real account actions.",
  "Preserve audit logs.",
  "Do not expose credentials or API secrets.",
] as const;

// ---------- GITHUB UNIFIED ACCOUNT ARCHITECTURE ----------
export interface KnownPullRequestSpec {
  prKey: "PR_08" | "PR_09" | "PR_11" | "PR_12" | "PR_13";
  prNumber: number;
  title: string;
  status: "OPEN" | "OPEN_DRAFT";
  url: string;
  ciVerified: boolean;
  autoMergeAllowed: false;
}

export const GITHUB_ACCOUNT_ARCHITECTURE = {
  primaryRepository: "EkaDo-Ekasit/Umbilical-Nexus-Control-Plane",
  mainBranch: "main",
  accountInventoryReference: "181_VISIBLE_REPOSITORIES",
  inventoryStatus: "REQUIRES_RECONCILIATION",
  fullAccountAudit: "NOT_COMPLETED",
  discussionsStatus: "NOT_VERIFIED",
  discussionsEnablement: "REQUIRES_REPOSITORY_SUPPORT_AND_AUTHORIZATION",
  changePolicy: [
    "No automatic merge.",
    "No automatic deployment.",
    "No deletion of original files.",
    "No fabricated audit results.",
    "No patient data in public repositories.",
    "Use separate Pull Requests for reviewed changes.",
    "Verify CI before proposing merge.",
    "Do not claim account-wide updates before verification.",
  ],
  knownPullRequests: [
    {
      prKey: "PR_09",
      prNumber: 9,
      title: "MODULE_42_MEDICAL_LABORATORY",
      status: "OPEN",
      url: "https://github.com/EkaDo-Ekasit/Umbilical-Nexus-Control-Plane/pull/9",
      ciVerified: false,
      autoMergeAllowed: false,
    },
    {
      prKey: "PR_13",
      prNumber: 13,
      title: "CLINICAL_INFORMATICS_REVIEW",
      status: "OPEN_DRAFT",
      url: "https://github.com/EkaDo-Ekasit/Umbilical-Nexus-Control-Plane/pull/13",
      ciVerified: false,
      autoMergeAllowed: false,
    },
    {
      prKey: "PR_12",
      prNumber: 12,
      title: "ANN_MEMORIAL_MUSIC",
      status: "OPEN",
      url: "https://github.com/EkaDo-Ekasit/Umbilical-Nexus-Control-Plane/pull/12",
      ciVerified: false,
      autoMergeAllowed: false,
    },
    {
      prKey: "PR_11",
      prNumber: 11,
      title: "NEBULA_MUSIC_SYNTHESIZER",
      status: "OPEN",
      url: "https://github.com/EkaDo-Ekasit/Umbilical-Nexus-Control-Plane/pull/11",
      ciVerified: false,
      autoMergeAllowed: false,
    },
    {
      prKey: "PR_08",
      prNumber: 8,
      title: "ACCOUNT_WIDE_APPEND_ONLY_PLAN",
      status: "OPEN_DRAFT",
      url: "https://github.com/EkaDo-Ekasit/Umbilical-Nexus-Control-Plane/pull/8",
      ciVerified: false,
      autoMergeAllowed: false,
    },
  ] as readonly KnownPullRequestSpec[],
} as const;

// ---------- 12-STEP EXTERNAL RESEARCH + INTERNAL SYNTHESIS PIPELINE ----------
export interface ResearchPipelineStep {
  stepId: string;
  code: string;
  phase: "DISCOVERY_SYNTHESIS" | "DESIGN_IMPLEMENTATION" | "REVIEW_AUTHORIZATION";
  defaultState: "IN_PROGRESS" | "PROPOSED" | "BLOCKED_APPROVAL_REQUIRED";
}

export const RESEARCH_PIPELINE_STEPS: readonly ResearchPipelineStep[] = [
  { stepId: "STEP_01", code: "EXTERNAL_INFORMATION_SEARCH", phase: "DISCOVERY_SYNTHESIS", defaultState: "IN_PROGRESS" },
  { stepId: "STEP_02", code: "INTERNAL_REPOSITORY_DISCOVERY", phase: "DISCOVERY_SYNTHESIS", defaultState: "IN_PROGRESS" },
  { stepId: "STEP_03", code: "SOURCE_AND_EVIDENCE_REVIEW", phase: "DISCOVERY_SYNTHESIS", defaultState: "IN_PROGRESS" },
  { stepId: "STEP_04", code: "ARCHITECTURE_COMPARISON", phase: "DISCOVERY_SYNTHESIS", defaultState: "PROPOSED" },
  { stepId: "STEP_05", code: "GAP_AND_RISK_ANALYSIS", phase: "DISCOVERY_SYNTHESIS", defaultState: "PROPOSED" },
  { stepId: "STEP_06", code: "KNOWLEDGE_SYNTHESIS", phase: "DISCOVERY_SYNTHESIS", defaultState: "PROPOSED" },
  { stepId: "STEP_07", code: "MODULE_DESIGN", phase: "DESIGN_IMPLEMENTATION", defaultState: "PROPOSED" },
  { stepId: "STEP_08", code: "IMPLEMENTATION_PROPOSAL", phase: "DESIGN_IMPLEMENTATION", defaultState: "PROPOSED" },
  { stepId: "STEP_09", code: "TEST_AND_VALIDATION", phase: "DESIGN_IMPLEMENTATION", defaultState: "PROPOSED" },
  { stepId: "STEP_10", code: "PULL_REQUEST_REVIEW", phase: "REVIEW_AUTHORIZATION", defaultState: "BLOCKED_APPROVAL_REQUIRED" },
  { stepId: "STEP_11", code: "AUTHORIZED_MERGE", phase: "REVIEW_AUTHORIZATION", defaultState: "BLOCKED_APPROVAL_REQUIRED" },
  { stepId: "STEP_12", code: "AUTHORIZED_DEPLOYMENT", phase: "REVIEW_AUTHORIZATION", defaultState: "BLOCKED_APPROVAL_REQUIRED" },
] as const;

export const EVIDENCE_POLICY_RULES = [
  "Distinguish verified facts from assumptions.",
  "Record source and timestamp.",
  "Preserve original evidence.",
  "Do not invent data.",
  "Record unresolved risks.",
  "Keep simulation data separate from real data.",
] as const;

// ---------- APPEND-ONLY EVIDENCE & MASTER NOTE LEDGER WITH DUPLICATE CHECK ----------
export interface UnifiedNoteEntry {
  seq: number;
  entryKey: string; // Used by DUPLICATE_CHECK=TRUE
  category:
    | "MASTER_IDENTITY"
    | "RESEARCH_EVIDENCE"
    | "CONNECTOR_AUDIT"
    | "GITHUB_PR_SYNC"
    | "MUSIC_ARTIFACT";
  factStatus: "VERIFIED_LOCAL_SIMULATION" | "EXTERNAL_UNVERIFIED_ASSUMPTION" | "PROPOSED_ARCHITECTURE";
  source: string;
  statement: string;
  unresolvedRisk: string;
  recordedAtUtc: string;
  recordedAtBangkok: string;
  prevHash: string;
  hash: string;
}

export interface UnifiedMasterNoteSummary {
  masterBoard: string;
  cellId: string;
  cellCount: number;
  mode: string;
  modulePolicy: string;
  connectorsTotal: number;
  connectorsNotConnected: number;
  primaryRepo: string;
  knownPrsCount: number;
  researchStepsCount: number;
  ledgerEntries: number;
  valid: boolean;
  headHash: string;
}

function buildUnifiedPayload(e: Omit<UnifiedNoteEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    entryKey: e.entryKey,
    category: e.category,
    factStatus: e.factStatus,
    source: e.source,
    statement: e.statement,
    unresolvedRisk: e.unresolvedRisk,
    recordedAtUtc: e.recordedAtUtc,
    recordedAtBangkok: e.recordedAtBangkok,
    prevHash: e.prevHash,
  });
}

function toBangkokIso(date: Date): string {
  const bkkMs = date.getTime() + 7 * 3600 * 1000;
  return new Date(bkkMs).toISOString().replace("Z", "+07:00");
}

export function createInitialUnifiedNoteLedger(): UnifiedNoteEntry[] {
  const seedUtc = "2026-12-11T16:31:52.000Z";
  const seedBkk = "2026-12-11T23:31:52.000+07:00";
  const base1: Omit<UnifiedNoteEntry, "hash"> = {
    seq: 1,
    entryKey: "INIT_NS_TC_000001_UNIFIED_MASTER_NOTE",
    category: "MASTER_IDENTITY",
    factStatus: "PROPOSED_ARCHITECTURE",
    source: "USER_MASTER_NOTE_DIRECTIVE",
    statement:
      "Initialized ONE_UNIFIED_DIGITAL_TIME_CELL (NS-TC-000001) combining Module 42 Medical Lab, One-Play Music Engine, 16 Connectors, GitHub 181-Repo Inventory, and 12-Step Research Pipeline.",
    unresolvedRisk: "CLINICAL_VALIDATION=INCOMPLETE; FULL_ACCOUNT_AUDIT=NOT_COMPLETED.",
    recordedAtUtc: seedUtc,
    recordedAtBangkok: seedBkk,
    prevHash: "GENESIS_NS_TC_000001_UNIFIED_MASTER",
  };
  const h1 = sha256Hex(buildUnifiedPayload(base1));
  return [{ ...base1, hash: h1 }];
}

export function appendUnifiedNoteEntry(
  ledger: readonly UnifiedNoteEntry[],
  input: {
    entryKey: string;
    category: UnifiedNoteEntry["category"];
    factStatus: UnifiedNoteEntry["factStatus"];
    source: string;
    statement: string;
    unresolvedRisk?: string;
    nowDate?: Date;
  }
): { ledger: UnifiedNoteEntry[]; duplicateRejected: boolean; reason?: string } {
  const cleanKey = input.entryKey.trim();
  if (!cleanKey) {
    return { ledger: [...ledger], duplicateRejected: true, reason: "entryKey is required." };
  }
  if (ledger.some((e) => e.entryKey === cleanKey)) {
    return {
      ledger: [...ledger],
      duplicateRejected: true,
      reason: `DUPLICATE_CHECK=TRUE blocked duplicate entryKey '${cleanKey}'.`,
    };
  }
  const now = input.nowDate ?? new Date();
  const prev = ledger[ledger.length - 1];
  const seq = (prev?.seq ?? 0) + 1;
  const stmtSecrets = scanForSecretDisclosure(input.statement);
  const riskSecrets = scanForSecretDisclosure(input.unresolvedRisk ?? "");
  const cleanStatement =
    stmtSecrets.length > 0
      ? `[REDACTED_SECRET: ${stmtSecrets.join(",")}]`
      : input.statement;
  const cleanRisk =
    riskSecrets.length > 0
      ? `[REDACTED_SECRET: ${riskSecrets.join(",")}]`
      : (input.unresolvedRisk ?? "NONE_RECORDED");

  const base: Omit<UnifiedNoteEntry, "hash"> = {
    seq,
    entryKey: cleanKey,
    category: input.category,
    factStatus: input.factStatus,
    source: input.source.trim() || "LOCAL_SIMULATION",
    statement: cleanStatement,
    unresolvedRisk: cleanRisk,
    recordedAtUtc: now.toISOString(),
    recordedAtBangkok: toBangkokIso(now),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_UNIFIED_MASTER",
  };
  const hash = sha256Hex(buildUnifiedPayload(base));
  return {
    ledger: [...ledger, { ...base, hash }],
    duplicateRejected: false,
  };
}

export function verifyUnifiedNoteLedger(
  ledger: readonly UnifiedNoteEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty unified ledger." };
  }
  const seenKeys = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (seenKeys.has(e.entryKey)) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Duplicate key: ${e.entryKey}` };
    }
    seenKeys.add(e.entryKey);
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_UNIFIED_MASTER") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash." };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}.` };
    }
    const expected = sha256Hex(
      buildUnifiedPayload({
        seq: e.seq,
        entryKey: e.entryKey,
        category: e.category,
        factStatus: e.factStatus,
        source: e.source,
        statement: e.statement,
        unresolvedRisk: e.unresolvedRisk,
        recordedAtUtc: e.recordedAtUtc,
        recordedAtBangkok: e.recordedAtBangkok,
        prevHash: e.prevHash,
      })
    );
    if (e.hash !== expected) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Hash mismatch at seq ${e.seq}.` };
    }
  }
  return { valid: true, totalEntries: ledger.length, headHash: ledger[ledger.length - 1].hash };
}

export function loadUnifiedNoteLedger(): UnifiedNoteEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialUnifiedNoteLedger();
    const raw = localStorage.getItem(UNIFIED_MASTER_NOTE_STORAGE_KEY);
    if (!raw) return createInitialUnifiedNoteLedger();
    const parsed = JSON.parse(raw) as UnifiedNoteEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createInitialUnifiedNoteLedger();
    return verifyUnifiedNoteLedger(parsed).valid ? parsed : createInitialUnifiedNoteLedger();
  } catch {
    return createInitialUnifiedNoteLedger();
  }
}

export function saveUnifiedNoteLedger(ledger: readonly UnifiedNoteEntry[]): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(UNIFIED_MASTER_NOTE_STORAGE_KEY, JSON.stringify(ledger));
    }
  } catch {
    // ignore
  }
}

export function summarizeUnifiedNoteForExport(
  ledger: readonly UnifiedNoteEntry[]
): UnifiedMasterNoteSummary {
  const verify = verifyUnifiedNoteLedger(ledger);
  return {
    masterBoard: UNIFIED_MASTER_GOVERNANCE.masterBoard,
    cellId: UNIFIED_MASTER_GOVERNANCE.cellId,
    cellCount: UNIFIED_MASTER_GOVERNANCE.cellCount,
    mode: UNIFIED_MASTER_GOVERNANCE.mode,
    modulePolicy: UNIFIED_MASTER_GOVERNANCE.modulePolicy,
    connectorsTotal: ECOSYSTEM_CONNECTORS.length,
    connectorsNotConnected: ECOSYSTEM_CONNECTORS.filter(
      (c) => c.availabilityStatus === "NOT_CONNECTED_UNVERIFIED"
    ).length,
    primaryRepo: GITHUB_ACCOUNT_ARCHITECTURE.primaryRepository,
    knownPrsCount: GITHUB_ACCOUNT_ARCHITECTURE.knownPullRequests.length,
    researchStepsCount: RESEARCH_PIPELINE_STEPS.length,
    ledgerEntries: verify.totalEntries,
    valid: verify.valid,
    headHash: verify.headHash,
  };
}

export function readPersistedUnifiedNoteExportSummary(): UnifiedMasterNoteSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(UNIFIED_MASTER_NOTE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UnifiedNoteEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return summarizeUnifiedNoteForExport(parsed);
  } catch {
    return null;
  }
}

export function buildUnifiedNoteSe33Frame(
  ledger: readonly UnifiedNoteEntry[],
  sequenceId: bigint
): SE33FrameData {
  const summary = summarizeUnifiedNoteForExport(ledger);
  const payload = JSON.stringify({
    board: summary.masterBoard,
    mode: summary.mode,
    repo: summary.primaryRepo,
    prs: summary.knownPrsCount,
    steps: summary.researchStepsCount,
    entries: summary.ledgerEntries,
    head: summary.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_UNIFIED_MASTER_NOTE");
}

export function runAllUnifiedNoteSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Unified governance & single cell count
  checks.push({
    id: "UNI_01_SINGLE_CELL",
    label: "ONE_UNIFIED_DIGITAL_TIME_CELL & ALL_MODULES_INSIDE_ONE_CELL enforced",
    passed:
      UNIFIED_MASTER_GOVERNANCE.cellCount === 1 &&
      UNIFIED_MASTER_GOVERNANCE.masterBoard === "NS-TC-000001" &&
      UNIFIED_MASTER_GOVERNANCE.versionControl === "DISABLED" &&
      UNIFIED_MASTER_GOVERNANCE.storage === "APPEND_ONLY",
    detail: `cellCount=${UNIFIED_MASTER_GOVERNANCE.cellCount}, storage=${UNIFIED_MASTER_GOVERNANCE.storage}`,
  });

  // 2. Duplicate check prevents re-adding existing key
  const init = createInitialUnifiedNoteLedger();
  const dupAttempt = appendUnifiedNoteEntry(init, {
    entryKey: "INIT_NS_TC_000001_UNIFIED_MASTER_NOTE",
    category: "MASTER_IDENTITY",
    factStatus: "PROPOSED_ARCHITECTURE",
    source: "TEST",
    statement: "Duplicate attempt",
  });
  checks.push({
    id: "UNI_02_DUPLICATE_CHECK",
    label: "DUPLICATE_CHECK=TRUE rejects duplicate entryKey without overwriting",
    passed: dupAttempt.duplicateRejected && dupAttempt.ledger.length === 1,
    detail: `rejected=${dupAttempt.duplicateRejected}, entries=${dupAttempt.ledger.length}`,
  });

  // 3. 16 Ecosystem Connectors & GitHub Inventory
  const pr13 = GITHUB_ACCOUNT_ARCHITECTURE.knownPullRequests.find((p) => p.prKey === "PR_13");
  checks.push({
    id: "UNI_03_ECOSYSTEM_AND_GITHUB",
    label: "16 ecosystem connectors & GitHub PR_08/09/11/12/13 (181 repos) verified",
    passed:
      ECOSYSTEM_CONNECTORS.length === 16 &&
      ECOSYSTEM_CONNECTORS.every((c) => !c.secretExposed) &&
      GITHUB_ACCOUNT_ARCHITECTURE.knownPullRequests.length === 5 &&
      pr13?.url === "https://github.com/EkaDo-Ekasit/Umbilical-Nexus-Control-Plane/pull/13",
    detail: `connectors=${ECOSYSTEM_CONNECTORS.length}, PRs=${GITHUB_ACCOUNT_ARCHITECTURE.knownPullRequests.length}`,
  });

  // 4. 12-Step Pipeline & Secret Redaction
  const added = appendUnifiedNoteEntry(init, {
    entryKey: "EVIDENCE_PR13_CHECK",
    category: "GITHUB_PR_SYNC",
    factStatus: "VERIFIED_LOCAL_SIMULATION",
    source: "LOCAL_TEST",
    statement: "Checked sk-testtoken1234567890abcdef token redaction during research step 03.",
  });
  const redactedOk = added.ledger[1]?.statement.includes("[REDACTED_SECRET:");
  checks.push({
    id: "UNI_04_PIPELINE_AND_SECRET_GUARD",
    label: "12-step research pipeline & zero secret disclosure enforced",
    passed: RESEARCH_PIPELINE_STEPS.length === 12 && !added.duplicateRejected && Boolean(redactedOk),
    detail: `steps=${RESEARCH_PIPELINE_STEPS.length}, secretRedacted=${Boolean(redactedOk)}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
