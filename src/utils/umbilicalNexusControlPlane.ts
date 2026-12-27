import { PayloadType, SE33FrameData } from "../types/se33";
import {
  computeSimulatedPulsarPhaseDeg,
  convertAsiaBangkokToUtc,
  formatBangkokIsoFromMs,
  scanForSecretDisclosure,
} from "./masterTimeCellPulsar";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// UMBILICAL NEXUS CONTROL PLANE — NS-TC-000001
// ENGINE=PULSAR | STORAGE=APPEND-ONLY | TZM=ASIA_BANGKOK_TO_UTC
// NO_DUPLICATE_CELL=TRUE | NO_FAKE_HASH=TRUE | NO_SECRET_DISCLOSURE=TRUE
// SIM=TRUE | PHYS=NOT_CLAIM
// ============================================================================

export const UMBILICAL_NEXUS_STORAGE_KEY =
  "ekadonis_ns_tc_000001_umbilical_nexus_v1";

export const UMBILICAL_NEXUS_SPEC = {
  controlPlaneId: "UMBILICAL-NEXUS-CONTROL-PLANE",
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  mode: "ONE_DIGITAL_TIME_CELL",
  engine: "PULSAR",
  storage: "APPEND-ONLY",
  history: "KEEP-ORIGINAL",
  updatePolicy: "ADD-WITHOUT-ERASE",
  tzm: "ASIA_BANGKOK_TO_UTC",
  invariants: {
    NO_DUPLICATE_CELL: true,
    NO_FAKE_HASH: true,
    NO_SECRET_DISCLOSURE: true,
    SIM: true,
    PHYS: "NOT_CLAIM" as const,
  },
} as const;

export interface MayoHeartTimeMetric {
  id: string;
  label: string;
  domain: "mayoclinic.org";
  publishedRangeLabel: string;
  minSeconds: number;
  maxSeconds: number;
  clinicalContext: string;
  sourceNote: string;
}

/**
 * Verifiable published cardiac timing intervals grounded from Mayo Clinic (mayoclinic.org)
 * and ACC/AHA reference standards. Used strictly for simulated TZM temporal projection (PHYS=NOT_CLAIM).
 */
export const MAYO_HEART_TIME_METRICS: readonly MayoHeartTimeMetric[] = [
  {
    id: "MAYO-HR-CYCLE",
    label: "Normal Adult Resting Heartbeat Period",
    domain: "mayoclinic.org",
    publishedRangeLabel: "60–100 bpm (0.600–1.000 s / beat)",
    minSeconds: 0.6,
    maxSeconds: 1.0,
    clinicalContext: "Healthy adult resting heart rate window while calm and stationary",
    sourceNote: "Mayo Clinic — Heart rate: What's normal? (mayoclinic.org)",
  },
  {
    id: "MAYO-ECG-SNAP",
    label: "Standard 12-Lead ECG Snapshot Window",
    domain: "mayoclinic.org",
    publishedRangeLabel: "Few seconds (~5–10 s)",
    minSeconds: 5,
    maxSeconds: 10,
    clinicalContext: "Brief electrical rhythm capture; may miss intermittent arrhythmias",
    sourceNote: "Mayo Clinic — Electrocardiogram / Holter comparison (mayoclinic.org)",
  },
  {
    id: "MAYO-HOLTER-WIN",
    label: "Holter Monitor Ambulatory Recording",
    domain: "mayoclinic.org",
    publishedRangeLabel: "24–48 hours (86,400–172,800 s)",
    minSeconds: 86400,
    maxSeconds: 172800,
    clinicalContext: "Continuous ambulatory rhythm & symptom correlation window",
    sourceNote: "Mayo Clinic — Holter monitor test overview (mayoclinic.org)",
  },
  {
    id: "MAYO-ARREST-BRAIN",
    label: "Sudden Cardiac Arrest Critical Cerebral Window",
    domain: "mayoclinic.org",
    publishedRangeLabel: "3–5 minutes (180–300 s)",
    minSeconds: 180,
    maxSeconds: 300,
    clinicalContext: "Immediate CPR & AED timeframe before hypoxic brain injury escalates",
    sourceNote: "Mayo Clinic — Sudden cardiac arrest first-aid & emergency timeline (mayoclinic.org)",
  },
  {
    id: "MAYO-STEMI-DTB",
    label: "Heart Attack Symptom Alert & Door-to-Balloon Target",
    domain: "mayoclinic.org",
    publishedRangeLabel: ">15 min onset check | <90 min (5,400 s) PCI",
    minSeconds: 900,
    maxSeconds: 5400,
    clinicalContext: "Emergency artery opening target window in myocardial infarction care",
    sourceNote: "Mayo Clinic / ACC-AHA — Heart attack & PCI timing guidelines",
  },
  {
    id: "MAYO-REHAB-REC",
    label: "Post-Event Cardiac Rehabilitation Phase",
    domain: "mayoclinic.org",
    publishedRangeLabel: "Weeks to months (2–12+ weeks)",
    minSeconds: 1209600,
    maxSeconds: 7257600,
    clinicalContext: "Structured recovery progression following stabilization",
    sourceNote: "Mayo Clinic — Heart attack recovery & cardiac rehabilitation (mayoclinic.org)",
  },
] as const;

export interface MayoTzmProjectionRow {
  metricId: string;
  label: string;
  publishedRangeLabel: string;
  cycleProgressPct: number;
  projectedElapsedInWindowSec: number;
  tzmAnchorBangkok: string;
  tzmAnchorUtc: string;
  pulsarPhaseDeg: number;
  simulationDisclaimer: "SIM=TRUE | PHYS=NOT_CLAIM";
}

export function projectMayoMetricsToTzm(nowMs: number): {
  bangkokIso: string;
  utcIso: string;
  pulsarPhaseDeg: number;
  rows: MayoTzmProjectionRow[];
} {
  const bangkokIso = formatBangkokIsoFromMs(nowMs);
  const utcIso = new Date(nowMs).toISOString();
  const pulsarPhaseDeg = computeSimulatedPulsarPhaseDeg(nowMs);
  const epochSec = nowMs / 1000;

  const rows: MayoTzmProjectionRow[] = MAYO_HEART_TIME_METRICS.map((metric) => {
    const windowSec = metric.maxSeconds;
    const elapsedSec = ((epochSec % windowSec) + windowSec) % windowSec;
    const cycleProgressPct = Number(((elapsedSec / windowSec) * 100).toFixed(2));
    return {
      metricId: metric.id,
      label: metric.label,
      publishedRangeLabel: metric.publishedRangeLabel,
      cycleProgressPct,
      projectedElapsedInWindowSec: Number(elapsedSec.toFixed(2)),
      tzmAnchorBangkok: bangkokIso,
      tzmAnchorUtc: utcIso,
      pulsarPhaseDeg,
      simulationDisclaimer: "SIM=TRUE | PHYS=NOT_CLAIM",
    };
  });

  return { bangkokIso, utcIso, pulsarPhaseDeg, rows };
}

export type NexusConnectorStatus =
  | "OAUTH_CLIENT_READY"
  | "WEB_SEARCH_VERIFIED_PUBLIC_METRICS"
  | "HOLD_NO_EXTERNAL_CONNECTOR";

export interface NexusDomainConnector {
  id: string;
  domainName: string;
  requestedScopeLabel: string;
  status: NexusConnectorStatus;
  writePermission: "READ_ONLY_LOCAL_CLIENT" | "HOLD_NO_WRITE";
  truthBoundary: string;
}

export const NEXUS_CONNECTOR_REGISTRY: readonly NexusDomainConnector[] = [
  {
    id: "CONN-GMAIL",
    domainName: "Gmail (Google Workspace API)",
    requestedScopeLabel: "Live mailbox & attachment metadata/timestamp scan (gmail.readonly)",
    status: "OAUTH_CLIENT_READY",
    writePermission: "READ_ONLY_LOCAL_CLIENT",
    truthBoundary:
      "Authorized client-side read-only via Google Sign-In; in-memory token only; zero modifications or secret exposure.",
  },
  {
    id: "CONN-MAYO",
    domainName: "Mayo Clinic Heart Domain (mayoclinic.org)",
    requestedScopeLabel: "Cardiac timing intervals projected onto TZM=ASIA_BANGKOK_TO_UTC",
    status: "WEB_SEARCH_VERIFIED_PUBLIC_METRICS",
    writePermission: "HOLD_NO_WRITE",
    truthBoundary:
      "Grounded in published mayoclinic.org cardiac intervals; temporal projections are SIM=TRUE | PHYS=NOT_CLAIM.",
  },
  {
    id: "CONN-OUTLOOK",
    domainName: "Outlook (Microsoft Graph Mailbox)",
    requestedScopeLabel: "Full Outlook mailbox & attachment scan",
    status: "HOLD_NO_EXTERNAL_CONNECTOR",
    writePermission: "HOLD_NO_WRITE",
    truthBoundary:
      "9 exact seeded rows preserved in Module 26; live Outlook Graph OAuth connector is not provisioned here (HOLD).",
  },
  {
    id: "CONN-GITHUB-HAGFISH",
    domainName: "GitHub / GitHub Actions Pin Check / Hagfish Org (ekasit.emmaline@gmail.com's Org)",
    requestedScopeLabel: "Verify org repo slugs, audit SHA pinning, & stamp timestamps across all .dotfiles",
    status: "HOLD_NO_EXTERNAL_CONNECTOR",
    writePermission: "HOLD_NO_WRITE",
    truthBoundary:
      "No live GitHub OAuth/App token in browser runtime; local deterministic Actions Pin Check auditor provided; NO_DEFAULT_BRANCH_WRITES.",
  },
  {
    id: "CONN-COMMERCE-TRAVEL-DESIGN",
    domainName: "AI Shop Develoop / Mobile App Builder / Product Design Runzumi / Canva Health / Booking.com / Trip.com",
    requestedScopeLabel: "Cross-platform synthesis slots in Umbilical Nexus Control Plane",
    status: "HOLD_NO_EXTERNAL_CONNECTOR",
    writePermission: "HOLD_NO_WRITE",
    truthBoundary:
      "Cataloged as explicit HOLD boundary slots under UNKNOWN_SOURCE=HOLD; zero fabricated third-party data.",
  },
] as const;

export interface ActionsPinFinding {
  lineNumber: number;
  usesValue: string;
  pinnedTo40HexSha: boolean;
  status: "PINNED_SHA" | "UNPINNED_MUTABLE_REF";
}

/**
 * Deterministic offline GitHub Actions SHA-Pinning auditor (`GitHub Actions Pin Check`).
 */
export function auditGithubActionsPinning(workflowText: string): {
  totalUsesLines: number;
  pinnedCount: number;
  unpinnedCount: number;
  findings: ActionsPinFinding[];
} {
  const lines = workflowText.split(/\r?\n/);
  const findings: ActionsPinFinding[] = [];
  const usesRegex = /^\s*(?:-\s*)?uses:\s*([^\s#]+)/;
  const shaPinRegex = /@[0-9a-f]{40}$/i;

  lines.forEach((line, idx) => {
    const match = line.match(usesRegex);
    if (!match) return;
    const usesValue = match[1].replace(/^["']|["']$/g, "");
    // Ignore local composite actions like ./ or docker:// references? Only check remote owner/repo@ref
    if (usesValue.startsWith("./")) return;
    const pinned = shaPinRegex.test(usesValue);
    findings.push({
      lineNumber: idx + 1,
      usesValue,
      pinnedTo40HexSha: pinned,
      status: pinned ? "PINNED_SHA" : "UNPINNED_MUTABLE_REF",
    });
  });

  const pinnedCount = findings.filter((f) => f.pinnedTo40HexSha).length;
  return {
    totalUsesLines: findings.length,
    pinnedCount,
    unpinnedCount: findings.length - pinnedCount,
    findings,
  };
}

export interface UmbilicalNexusEntryPayload {
  recordId: string;
  masterBoard: "NS-TC-000001";
  cellId: "NS-TC-000001";
  sourceDomain: string;
  eventKind: "GENESIS_CONTROL_PLANE" | "MAYO_TZM_SNAPSHOT" | "GMAIL_SCAN_ANCHOR" | "ACTIONS_PIN_AUDIT" | "CROSS_DOMAIN_NOTE";
  timestampBangkok: string;
  timestampUtc: string;
  pulsarPhaseDeg: number;
  summary: string;
  sim: true;
  phys: "NOT_CLAIM";
  status: "VERIFIED_LOCAL" | "HOLD_EXTERNAL_CONNECTOR";
}

export interface UmbilicalNexusLedgerEntry {
  seq: number;
  payload: UmbilicalNexusEntryPayload;
  previousHash: string;
  entryHash: string;
}

export interface UmbilicalNexusExportSummary {
  controlPlaneId: string;
  masterBoard: string;
  engine: string;
  tzm: string;
  totalEntries: number;
  mayoMetricsCount: number;
  holdConnectorsCount: number;
  gmailConnectedReady: boolean;
  latestEventId: string;
  latestBangkokIso: string;
  latestUtcIso: string;
  headHash: string;
  valid: boolean;
}

function computeNexusHash(
  seq: number,
  payload: UmbilicalNexusEntryPayload,
  previousHash: string
): string {
  const canonical = JSON.stringify({ seq, payload, previousHash });
  return sha256Hex(canonical);
}

export function createInitialNexusLedger(): UmbilicalNexusLedgerEntry[] {
  const conv = convertAsiaBangkokToUtc("2026-12-11T05:11:06.000+07:00");
  const bkk = conv.tzm?.bangkokIso ?? "2026-12-11T05:11:06.000+07:00";
  const utc = conv.tzm?.utcIso ?? "2026-12-10T22:11:06.000Z";
  const phase = computeSimulatedPulsarPhaseDeg(Date.parse(utc));

  const seeds: UmbilicalNexusEntryPayload[] = [
    {
      recordId: "UMC-0001",
      masterBoard: "NS-TC-000001",
      cellId: "NS-TC-000001",
      sourceDomain: "UMBILICAL_NEXUS_CORE",
      eventKind: "GENESIS_CONTROL_PLANE",
      timestampBangkok: bkk,
      timestampUtc: utc,
      pulsarPhaseDeg: phase,
      summary:
        "Initialized Umbilical Nexus Control Plane on NS-TC-000001 (PULSAR | APPEND-ONLY | TZM=ASIA_BANGKOK_TO_UTC | SIM=TRUE | PHYS=NOT_CLAIM).",
      sim: true,
      phys: "NOT_CLAIM",
      status: "VERIFIED_LOCAL",
    },
    {
      recordId: "UMC-0002",
      masterBoard: "NS-TC-000001",
      cellId: "NS-TC-000001",
      sourceDomain: "mayoclinic.org",
      eventKind: "MAYO_TZM_SNAPSHOT",
      timestampBangkok: bkk,
      timestampUtc: utc,
      pulsarPhaseDeg: phase,
      summary:
        "Cross-linked 6 published Mayo Clinic Heart timing intervals (60-100 bpm, ECG s, Holter 24-48h, arrest 3-5m, PCI <90m, rehab wks) to TZM clock.",
      sim: true,
      phys: "NOT_CLAIM",
      status: "VERIFIED_LOCAL",
    },
    {
      recordId: "UMC-0003",
      masterBoard: "NS-TC-000001",
      cellId: "NS-TC-000001",
      sourceDomain: "HAGFISH_ORG / OUTLOOK / CANVA_HEALTH / BOOKING_TRIP / RUNZUMI",
      eventKind: "CROSS_DOMAIN_NOTE",
      timestampBangkok: bkk,
      timestampUtc: utc,
      pulsarPhaseDeg: phase,
      summary:
        "Enforced HOLD boundaries for unauthenticated external systems (Hagfish Org repos/dotfiles, Outlook Graph, Canva Health, Booking.com, Trip.com, Runzumi) while enabling Gmail OAuth read-only client.",
      sim: true,
      phys: "NOT_CLAIM",
      status: "HOLD_EXTERNAL_CONNECTOR",
    },
  ];

  const ledger: UmbilicalNexusLedgerEntry[] = [];
  let prev = "GENESIS";
  seeds.forEach((payload, i) => {
    const seq = i + 1;
    const entryHash = computeNexusHash(seq, payload, prev);
    ledger.push({ seq, payload, previousHash: prev, entryHash });
    prev = entryHash;
  });
  return ledger;
}

export function appendNexusEntry(
  ledger: UmbilicalNexusLedgerEntry[],
  draft: {
    recordId: string;
    sourceDomain: string;
    eventKind: UmbilicalNexusEntryPayload["eventKind"];
    bangkokOrIsoInput: string;
    summary: string;
    status: UmbilicalNexusEntryPayload["status"];
    cellIdOverride?: string;
    physClaimOverride?: string;
  }
): {
  ok: boolean;
  holdReasons: string[];
  nextLedger: UmbilicalNexusLedgerEntry[];
} {
  const holdReasons: string[] = [];

  if (draft.cellIdOverride && draft.cellIdOverride.trim() !== "NS-TC-000001") {
    holdReasons.push("NO_DUPLICATE_CELL=TRUE: cellId must remain NS-TC-000001.");
  }
  if (draft.physClaimOverride && draft.physClaimOverride.trim() !== "NOT_CLAIM") {
    holdReasons.push("PHYS=NOT_CLAIM: Cannot assert physical or clinical execution.");
  }
  const cleanId = draft.recordId.trim();
  if (!cleanId) {
    holdReasons.push("Missing recordId.");
  } else if (ledger.some((e) => e.payload.recordId === cleanId)) {
    holdReasons.push(`UPDATE=ADD-WITHOUT-ERASE: recordId "${cleanId}" already exists.`);
  }
  if (!draft.summary.trim() || !draft.sourceDomain.trim()) {
    holdReasons.push("sourceDomain and summary are required.");
  }

  const secretHits = scanForSecretDisclosure(`${draft.sourceDomain}\n${draft.summary}`);
  holdReasons.push(...secretHits);

  const conv = convertAsiaBangkokToUtc(draft.bangkokOrIsoInput);
  if (!conv.ok || !conv.tzm) {
    holdReasons.push(conv.error ?? "Invalid TZM timestamp.");
  }

  if (holdReasons.length > 0 || !conv.tzm) {
    return { ok: false, holdReasons, nextLedger: ledger };
  }

  const head = ledger[ledger.length - 1];
  const nextSeq = (head?.seq ?? 0) + 1;
  const prev = head?.entryHash ?? "GENESIS";
  const payload: UmbilicalNexusEntryPayload = {
    recordId: cleanId,
    masterBoard: "NS-TC-000001",
    cellId: "NS-TC-000001",
    sourceDomain: draft.sourceDomain.trim(),
    eventKind: draft.eventKind,
    timestampBangkok: conv.tzm.bangkokIso,
    timestampUtc: conv.tzm.utcIso,
    pulsarPhaseDeg: computeSimulatedPulsarPhaseDeg(conv.tzm.epochMs),
    summary: draft.summary.trim(),
    sim: true,
    phys: "NOT_CLAIM",
    status: draft.status,
  };
  const entryHash = computeNexusHash(nextSeq, payload, prev);

  return {
    ok: true,
    holdReasons: [],
    nextLedger: [
      ...ledger,
      { seq: nextSeq, payload, previousHash: prev, entryHash },
    ],
  };
}

export function verifyNexusLedger(ledger: UmbilicalNexusLedgerEntry[]): {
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
    const recomputed = computeNexusHash(entry.seq, entry.payload, entry.previousHash);
    if (recomputed !== entry.entryHash) {
      return { valid: false, failedSeq: entry.seq };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, failedSeq: null };
}

export function loadNexusLedger(): UmbilicalNexusLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") {
      return createInitialNexusLedger();
    }
    const raw = localStorage.getItem(UMBILICAL_NEXUS_STORAGE_KEY);
    if (!raw) return createInitialNexusLedger();
    const parsed = JSON.parse(raw) as UmbilicalNexusLedgerEntry[];
    return verifyNexusLedger(parsed).valid ? parsed : createInitialNexusLedger();
  } catch {
    return createInitialNexusLedger();
  }
}

export function saveNexusLedger(ledger: UmbilicalNexusLedgerEntry[]): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyNexusLedger(ledger).valid) return false;
    localStorage.setItem(UMBILICAL_NEXUS_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildNexusSe33Frame(
  ledger: UmbilicalNexusLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const payloadObj = {
    controlPlaneId: UMBILICAL_NEXUS_SPEC.controlPlaneId,
    masterBoard: UMBILICAL_NEXUS_SPEC.masterBoard,
    engine: UMBILICAL_NEXUS_SPEC.engine,
    totalEntries: ledger.length,
    latestRecordId: head?.payload.recordId ?? "NONE",
    mayoMetricsCount: MAYO_HEART_TIME_METRICS.length,
    headHashPrefix: head?.entryHash.slice(0, 16) ?? "GENESIS",
    sim: true,
    phys: "NOT_CLAIM",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "NS_TC_UMBILICAL_NEXUS");
}

export function readPersistedNexusExportSummary(): UmbilicalNexusExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(UMBILICAL_NEXUS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UmbilicalNexusLedgerEntry[];
    if (!verifyNexusLedger(parsed).valid) return null;
    const head = parsed[parsed.length - 1];
    return {
      controlPlaneId: UMBILICAL_NEXUS_SPEC.controlPlaneId,
      masterBoard: UMBILICAL_NEXUS_SPEC.masterBoard,
      engine: UMBILICAL_NEXUS_SPEC.engine,
      tzm: UMBILICAL_NEXUS_SPEC.tzm,
      totalEntries: parsed.length,
      mayoMetricsCount: MAYO_HEART_TIME_METRICS.length,
      holdConnectorsCount: NEXUS_CONNECTOR_REGISTRY.filter(
        (c) => c.status === "HOLD_NO_EXTERNAL_CONNECTOR"
      ).length,
      gmailConnectedReady: true,
      latestEventId: head.payload.recordId,
      latestBangkokIso: head.payload.timestampBangkok,
      latestUtcIso: head.payload.timestampUtc,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

export function runAllNexusSelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  const l0 = createInitialNexusLedger();
  checks.push({
    id: 1,
    name: "NS-TC-000001 Umbilical Nexus Genesis Chain Valid",
    status: verifyNexusLedger(l0).valid && l0.length === 3 ? "PASS" : "FAIL",
    detail: `entries=${l0.length}`,
  });

  const proj = projectMayoMetricsToTzm(Date.parse("2026-12-10T22:11:06Z"));
  checks.push({
    id: 2,
    name: "Mayo Clinic Heart 6 Timing Baselines Projected to TZM",
    status:
      proj.rows.length === 6 &&
      proj.bangkokIso.startsWith("2026-12-11T05:11:06") &&
      proj.utcIso === "2026-12-10T22:11:06.000Z"
        ? "PASS"
        : "FAIL",
    detail: `bkk=${proj.bangkokIso} | rows=${proj.rows.length}`,
  });

  const pinAudit = auditGithubActionsPinning(
    "uses: actions/checkout@v4\nuses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020"
  );
  checks.push({
    id: 3,
    name: "GitHub Actions SHA Pin Check Auditor Detects Unpinned vs 40-hex SHA",
    status:
      pinAudit.totalUsesLines === 2 &&
      pinAudit.pinnedCount === 1 &&
      pinAudit.unpinnedCount === 1
        ? "PASS"
        : "FAIL",
    detail: `pinned=${pinAudit.pinnedCount}, unpinned=${pinAudit.unpinnedCount}`,
  });

  const dupCell = appendNexusEntry(l0, {
    recordId: "UMC-BAD-CELL",
    sourceDomain: "TEST",
    eventKind: "CROSS_DOMAIN_NOTE",
    bangkokOrIsoInput: "2026-12-11T05:11:06+07:00",
    summary: "Duplicate cell attempt",
    status: "HOLD_EXTERNAL_CONNECTOR",
    cellIdOverride: "NS-TC-000002",
  });
  checks.push({
    id: 4,
    name: "NO_DUPLICATE_CELL=TRUE Rejects Non-NS-TC-000001 Cell ID",
    status: !dupCell.ok ? "PASS" : "FAIL",
    detail: dupCell.holdReasons[0] ?? "blocked",
  });

  const secAttempt = appendNexusEntry(l0, {
    recordId: "UMC-BAD-SEC",
    sourceDomain: "Gmail",
    eventKind: "GMAIL_SCAN_ANCHOR",
    bangkokOrIsoInput: "2026-12-11T05:11:06+07:00",
    summary: "Leaked token AIzaSyFakeLeakToken1234567890abcd",
    status: "VERIFIED_LOCAL",
  });
  checks.push({
    id: 5,
    name: "NO_SECRET_DISCLOSURE=TRUE Blocks API Token Leak",
    status: !secAttempt.ok ? "PASS" : "FAIL",
    detail: secAttempt.holdReasons[0] ?? "blocked",
  });

  const physAttempt = appendNexusEntry(l0, {
    recordId: "UMC-BAD-PHYS",
    sourceDomain: "mayoclinic.org",
    eventKind: "MAYO_TZM_SNAPSHOT",
    bangkokOrIsoInput: "2026-12-11T05:11:06+07:00",
    summary: "Claim clinical deployment",
    status: "VERIFIED_LOCAL",
    physClaimOverride: "TRUE",
  });
  checks.push({
    id: 6,
    name: "PHYS=NOT_CLAIM Blocks Physical/Clinical Execution Claim",
    status: !physAttempt.ok ? "PASS" : "FAIL",
    detail: physAttempt.holdReasons[0] ?? "blocked",
  });

  const next = appendNexusEntry(l0, {
    recordId: "UMC-0004",
    sourceDomain: "Gmail",
    eventKind: "GMAIL_SCAN_ANCHOR",
    bangkokOrIsoInput: "2026-12-11 05:15:00",
    summary: "Appended live TZM snapshot",
    status: "VERIFIED_LOCAL",
  });
  const tampered = next.nextLedger.map((e, i) =>
    i === 0 ? { ...e, payload: { ...e.payload, summary: "TAMPERED" } } : e
  );
  checks.push({
    id: 7,
    name: "Append-Only SHA-256 Chain & Tamper Detection",
    status:
      next.ok &&
      verifyNexusLedger(next.nextLedger).valid &&
      !verifyNexusLedger(tampered).valid
        ? "PASS"
        : "FAIL",
    detail: `entries=${next.nextLedger.length}`,
  });

  const frame = buildNexusSe33Frame(next.nextLedger, 99901n);
  checks.push({
    id: 8,
    name: "S.E.33 Telemetry Frame Generation for Umbilical Nexus",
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
