import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import { scanForSecretDisclosure } from "./masterTimeCellPulsar";
import {
  auditGithubActionsPinning,
  NEXUS_CONNECTOR_REGISTRY,
} from "./umbilicalNexusControlPlane";
import { ISHA_CIRCUIT_GOVERNANCE } from "./ishaSystemCircuit";
import { runUnifiedSystemCircuit } from "./systemCircuitBus";
import {
  DEFAULT_EVOLUTION_PARAMS,
  evaluateEvolutionParams,
  SELF_IMPROVEMENT_GOVERNANCE,
} from "./selfImprovementLoop";
import {
  emulateStellaDiscoveryScan,
  STELLA_DISCOVERY_GOVERNANCE,
} from "./stellaSelfDiscovery";

// ============================================================================
// [NS-TC-000001 / MODULE 48 — EXTERNAL SYSTEM CIRCUIT GATEWAY]
// POLICY: READ_ONLY_FIRST | OWNER_APPROVAL=REQUIRED | NO_FAKE_CONNECTIONS
// DRY_RUN_ENVELOPE_ONLY=TRUE | AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE
// REAL OAUTH: Gmail (gmail.readonly) client-side via src/services/gmailOAuthService.ts
// HOLD SLOTS: GitHub / Outlook / External Hardware / Commerce Platforms
// ============================================================================

export const EXTERNAL_CIRCUIT_STORAGE_KEY =
  "ekadonis_ns_tc_000001_external_system_circuit_v1";

export const EXTERNAL_CIRCUIT_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "EXTERNAL_SYSTEM_CIRCUIT_GATEWAY",
  mode: "READ_ONLY_AIRLOCK",
  ownerApproval: "REQUIRED",
  dryRunEnvelopeOnly: true,
  noFakeConnections: true,
  autoMerge: false,
  autoDeploy: false,
  hardwareConnected: ISHA_CIRCUIT_GOVERNANCE.hardwareConnected,
  secretLeakGuard: "ACTIVE",
  storage: "APPEND_ONLY",
} as const;

export type ExternalConnectorState =
  | "OAUTH_CLIENT_READY"
  | "PUBLIC_REF_ONLY"
  | "HOLD_NO_TOKEN"
  | "HOLD_NO_CONNECTOR"
  | "HARDWARE_DISCONNECTED";

export type ExternalCircuitTabLink =
  | "umbilical_nexus"
  | "isha_system_circuit"
  | "system_circuit_bus"
  | "self_improvement_loop"
  | "stella_self_discovery"
  | "email_manifest";

export interface ExternalCircuitConnector {
  id: string;
  label: string;
  category: "WORKSPACE_OAUTH" | "CODE_CI" | "MAIL_LEGACY" | "PUBLIC_DATA" | "HARDWARE" | "AUTH_PLATFORM" | "THIRD_PARTY";
  state: ExternalConnectorState;
  direction: "READ_ONLY_INBOUND" | "DRY_RUN_OUTBOUND" | "HOLD_BLOCKED";
  ownerApprovalRequired: boolean;
  truthBoundaryTh: string;
  targetTab?: ExternalCircuitTabLink;
}

export const EXTERNAL_CIRCUIT_CONNECTORS: ReadonlyArray<ExternalCircuitConnector> = [
  {
    id: "EXT-GMAIL",
    label: "Gmail API (gmail.readonly)",
    category: "WORKSPACE_OAUTH",
    state: "OAUTH_CLIENT_READY",
    direction: "READ_ONLY_INBOUND",
    ownerApprovalRequired: true,
    truthBoundaryTh:
      "เชื่อมต่อจริงฝั่งไคลเอนต์ผ่าน Firebase Google Sign-In (in-memory token เท่านั้น อ่านอย่างเดียว ไม่แก้ไขกล่องจดหมาย)",
    targetTab: "umbilical_nexus",
  },
  {
    id: "EXT-GITHUB",
    label: "GitHub / Actions Pin Check",
    category: "CODE_CI",
    state: "HOLD_NO_TOKEN",
    direction: "HOLD_BLOCKED",
    ownerApprovalRequired: true,
    truthBoundaryTh:
      "ยังไม่มี GitHub OAuth/App Token ในเบราว์เซอร์ — ห้ามปลอมสถานะเชื่อมต่อ ใช้ตัวตรวจสอบ SHA-Pinning แบบออฟไลน์แทนได้",
    targetTab: "umbilical_nexus",
  },
  {
    id: "EXT-OUTLOOK",
    label: "Outlook (Microsoft Graph)",
    category: "MAIL_LEGACY",
    state: "HOLD_NO_CONNECTOR",
    direction: "HOLD_BLOCKED",
    ownerApprovalRequired: true,
    truthBoundaryTh:
      "ยังไม่ได้เชื่อมต่อ OAuth ของ Microsoft Graph — คงรายการ Metadata ตั้งต้น 9 แถวจาก Module 26 ไว้อ่านอย่างเดียว",
    targetTab: "email_manifest",
  },
  {
    id: "EXT-MAYO-PUBLIC",
    label: "Mayo Clinic Public Metrics",
    category: "PUBLIC_DATA",
    state: "PUBLIC_REF_ONLY",
    direction: "READ_ONLY_INBOUND",
    ownerApprovalRequired: false,
    truthBoundaryTh:
      "ข้อมูลอ้างอิงสาธารณะคงที่สำหรับเทียบเวลาแบบจำลอง (SIM=TRUE | ไม่ใช่ผลวินิจฉัยทางการแพทย์)",
    targetTab: "umbilical_nexus",
  },
  {
    id: "EXT-HW-ISHA",
    label: "ISHA Biophilia Hardware Unit",
    category: "HARDWARE",
    state: "HARDWARE_DISCONNECTED",
    direction: "HOLD_BLOCKED",
    ownerApprovalRequired: true,
    truthBoundaryTh:
      "ไม่มีฮาร์ดแวร์ Bio-inductor / Reprinter เชื่อมต่อจริง (HARDWARE_CONNECTED=FALSE) — รันแบบจำลองดิจิทัลใน M43 เท่านั้น",
    targetTab: "isha_system_circuit",
  },
  {
    id: "EXT-AUTH-FIREBASE",
    label: "Firebase Auth Client Runtime",
    category: "AUTH_PLATFORM",
    state: "OAUTH_CLIENT_READY",
    direction: "READ_ONLY_INBOUND",
    ownerApprovalRequired: true,
    truthBoundaryTh:
      "ใช้สำหรับยืนยันตัวตน Google Sign-In เพื่อขอสิทธิ์ gmail.readonly แบบชั่วคราวในหน่วยความจำเท่านั้น",
    targetTab: "umbilical_nexus",
  },
  {
    id: "EXT-PLATFORMS-HOLD",
    label: "External Platforms (Shop/Canva/Travel)",
    category: "THIRD_PARTY",
    state: "HOLD_NO_CONNECTOR",
    direction: "HOLD_BLOCKED",
    ownerApprovalRequired: true,
    truthBoundaryTh:
      "ช่องเชื่อมต่อสำรองภายใต้นโยบาย UNKNOWN_SOURCE=HOLD ไม่มีข้อมูลจำลองหรือ API ปลอม",
    targetTab: "umbilical_nexus",
  },
];

export const SAMPLE_WORKFLOW_YAML = `name: stella-ci-check
on: [pull_request]
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@b4ffde65f46336ab88eb53be808477a3936bae11
      - uses: actions/setup-node@v4
      - uses: actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f447e7fa02
`;

export interface ExternalGatewayEnvelope {
  schemaVersion: "1.0.0";
  envelopeId: string;
  generatedAtIso: string;
  dryRunOnly: true;
  autoMerge: false;
  autoDeploy: false;
  ownerApproval: "REQUIRED";
  sourceBoard: "NS-TC-000001";
  nexusRegistryCount: number;
  internalDigests: {
    m45SystemCircuitBus: {
      connectedNodes: number;
      domainIsolationOk: boolean;
      busDigestSha256: string;
    };
    m46SelfImprovementLoop: {
      mutationScope: string;
      baselineFitness: number;
      busBImmutable: boolean;
    };
    m47StellaSelfDiscovery: {
      moduleCount: number;
      totalEdges: number;
      missingCount: number;
      topologicalOrder: number[];
    };
  };
  externalConnectorSummary: {
    total: number;
    oauthReady: number;
    publicRef: number;
    holdOrDisconnected: number;
  };
}

export function buildOutboundDryRunEnvelope(
  nowIso: string = new Date().toISOString()
): {
  envelope: ExternalGatewayEnvelope;
  jsonText: string;
  secretFindings: string[];
  safeToExport: boolean;
} {
  const bus = runUnifiedSystemCircuit();
  const evo = evaluateEvolutionParams(DEFAULT_EVOLUTION_PARAMS);
  const disc = emulateStellaDiscoveryScan();

  const oauthReady = EXTERNAL_CIRCUIT_CONNECTORS.filter(
    (c) => c.state === "OAUTH_CLIENT_READY"
  ).length;
  const publicRef = EXTERNAL_CIRCUIT_CONNECTORS.filter(
    (c) => c.state === "PUBLIC_REF_ONLY"
  ).length;
  const holdOrDisconnected =
    EXTERNAL_CIRCUIT_CONNECTORS.length - oauthReady - publicRef;

  const envelope: ExternalGatewayEnvelope = {
    schemaVersion: "1.0.0",
    envelopeId: `EXT-ENV-${sha256Hex(`${nowIso}|${bus.busDigestSha256}`).slice(0, 12).toUpperCase()}`,
    generatedAtIso: nowIso,
    dryRunOnly: true,
    autoMerge: false,
    autoDeploy: false,
    ownerApproval: "REQUIRED",
    sourceBoard: "NS-TC-000001",
    nexusRegistryCount: NEXUS_CONNECTOR_REGISTRY.length,
    internalDigests: {
      m45SystemCircuitBus: {
        connectedNodes: bus.connectedNodeCount,
        domainIsolationOk: bus.domainIsolationOk,
        busDigestSha256: bus.busDigestSha256,
      },
      m46SelfImprovementLoop: {
        mutationScope: SELF_IMPROVEMENT_GOVERNANCE.mutationScope,
        baselineFitness: evo.fitness.totalScore,
        busBImmutable: SELF_IMPROVEMENT_GOVERNANCE.busBImmutable,
      },
      m47StellaSelfDiscovery: {
        moduleCount: disc.bss.stella_discovery_module_count,
        totalEdges: disc.totalDependencyEdges,
        missingCount: disc.bss.stella_discovery_missing_count,
        topologicalOrder: disc.topologicalOrder,
      },
    },
    externalConnectorSummary: {
      total: EXTERNAL_CIRCUIT_CONNECTORS.length,
      oauthReady,
      publicRef,
      holdOrDisconnected,
    },
  };

  const jsonText = JSON.stringify(envelope, null, 2);
  const secretFindings = scanForSecretDisclosure(jsonText);

  return {
    envelope,
    jsonText,
    secretFindings,
    safeToExport: secretFindings.length === 0,
  };
}

export function checkOutboundPayloadGuard(payloadText: string): {
  safe: boolean;
  findings: string[];
} {
  const findings = scanForSecretDisclosure(payloadText);
  return { safe: findings.length === 0, findings };
}

export function runOfflineWorkflowAudit(yamlText: string) {
  return auditGithubActionsPinning(yamlText);
}

// ---------- Append-Only SHA-256 External Gateway Ledger ----------
export interface ExternalCircuitLedgerEntry {
  index: number;
  timestampIso: string;
  category: "EXT_INIT" | "OAUTH_EVENT" | "PIN_AUDIT" | "ENVELOPE_EXPORT" | "SECRET_BLOCK" | "NOTE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface ExternalCircuitExportSummary {
  moduleId: string;
  masterBoard: string;
  totalConnectors: number;
  oauthReadyCount: number;
  publicRefCount: number;
  holdOrDisconnectedCount: number;
  hardwareConnected: boolean;
  ownerApprovalRequired: boolean;
  dryRunEnvelopeOnly: boolean;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

function computeEntryHash(
  entry: Omit<ExternalCircuitLedgerEntry, "hash">
): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialExternalCircuitLedger(): ExternalCircuitLedgerEntry[] {
  const oauthReady = EXTERNAL_CIRCUIT_CONNECTORS.filter(
    (c) => c.state === "OAUTH_CLIENT_READY"
  ).length;
  const holdCount = EXTERNAL_CIRCUIT_CONNECTORS.filter(
    (c) =>
      c.state === "HOLD_NO_TOKEN" ||
      c.state === "HOLD_NO_CONNECTOR" ||
      c.state === "HARDWARE_DISCONNECTED"
  ).length;
  const base: Omit<ExternalCircuitLedgerEntry, "hash"> = {
    index: 0,
    timestampIso: "2026-12-20T08:25:00.000Z",
    category: "EXT_INIT",
    targetRef: "EXT-GATEWAY-AIRLOCK",
    dedupKey: "EXT_CIRCUIT:INIT_7CONN_READONLY_V1",
    summary: `External gateway ready: 7 slots (${oauthReady} OAuth client ready, ${holdCount} HOLD/disconnected) | DRY_RUN_ONLY | OWNER_APPROVAL=REQUIRED`,
    prevHash: "0".repeat(64),
  };
  return [{ ...base, hash: computeEntryHash(base) }];
}

export function appendExternalCircuitEntry(
  ledger: ExternalCircuitLedgerEntry[],
  input: {
    category: ExternalCircuitLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
  }
): {
  ledger: ExternalCircuitLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry?: ExternalCircuitLedgerEntry;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<ExternalCircuitLedgerEntry, "hash"> = {
    index: ledger.length,
    timestampIso: new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.hash : "0".repeat(64),
  };
  const entry: ExternalCircuitLedgerEntry = {
    ...base,
    hash: computeEntryHash(base),
  };
  return {
    ledger: [...ledger, entry],
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyExternalCircuitLedger(
  ledger: ExternalCircuitLedgerEntry[]
): {
  valid: boolean;
  headHash: string;
  brokenAtIndex: number | null;
} {
  if (ledger.length === 0) {
    return { valid: false, headHash: "", brokenAtIndex: 0 };
  }
  let expectedPrev = "0".repeat(64);
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (e.index !== i || e.prevHash !== expectedPrev) {
      return { valid: false, headHash: e.hash, brokenAtIndex: i };
    }
    const { hash, ...rest } = e;
    if (computeEntryHash(rest) !== hash) {
      return { valid: false, headHash: hash, brokenAtIndex: i };
    }
    expectedPrev = hash;
  }
  return { valid: true, headHash: expectedPrev, brokenAtIndex: null };
}

export function summarizeExternalCircuitForExport(
  ledger: ExternalCircuitLedgerEntry[]
): ExternalCircuitExportSummary {
  const verify = verifyExternalCircuitLedger(ledger);
  const oauthReadyCount = EXTERNAL_CIRCUIT_CONNECTORS.filter(
    (c) => c.state === "OAUTH_CLIENT_READY"
  ).length;
  const publicRefCount = EXTERNAL_CIRCUIT_CONNECTORS.filter(
    (c) => c.state === "PUBLIC_REF_ONLY"
  ).length;
  const holdOrDisconnectedCount =
    EXTERNAL_CIRCUIT_CONNECTORS.length - oauthReadyCount - publicRefCount;

  return {
    moduleId: EXTERNAL_CIRCUIT_GOVERNANCE.moduleId,
    masterBoard: EXTERNAL_CIRCUIT_GOVERNANCE.masterBoard,
    totalConnectors: EXTERNAL_CIRCUIT_CONNECTORS.length,
    oauthReadyCount,
    publicRefCount,
    holdOrDisconnectedCount,
    hardwareConnected: EXTERNAL_CIRCUIT_GOVERNANCE.hardwareConnected,
    ownerApprovalRequired: EXTERNAL_CIRCUIT_GOVERNANCE.ownerApproval === "REQUIRED",
    dryRunEnvelopeOnly: EXTERNAL_CIRCUIT_GOVERNANCE.dryRunEnvelopeOnly,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso:
      ledger[ledger.length - 1]?.timestampIso ?? new Date().toISOString(),
  };
}

export function loadPersistedExternalCircuitBundle(): {
  ledger: ExternalCircuitLedgerEntry[];
  summary: ExternalCircuitExportSummary;
} {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(EXTERNAL_CIRCUIT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          ledger?: ExternalCircuitLedgerEntry[];
        };
        if (Array.isArray(parsed.ledger) && parsed.ledger.length > 0) {
          return {
            ledger: parsed.ledger,
            summary: summarizeExternalCircuitForExport(parsed.ledger),
          };
        }
      }
    }
  } catch {
    // Clean fallback
  }
  const ledger = createInitialExternalCircuitLedger();
  return { ledger, summary: summarizeExternalCircuitForExport(ledger) };
}

export function savePersistedExternalCircuitBundle(
  ledger: ExternalCircuitLedgerEntry[],
  summary: ExternalCircuitExportSummary
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      EXTERNAL_CIRCUIT_STORAGE_KEY,
      JSON.stringify({ ledger, summary })
    );
  } catch {
    // Ignore storage errors
  }
}

export function readPersistedExternalCircuitExportSummary(): ExternalCircuitExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(EXTERNAL_CIRCUIT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      summary?: ExternalCircuitExportSummary;
    };
    return parsed.summary && parsed.summary.moduleId ? parsed.summary : null;
  } catch {
    return null;
  }
}

export function buildExternalCircuitSe33Frame(
  ledger: ExternalCircuitLedgerEntry[],
  seqId: bigint
): SE33FrameData {
  const sum = summarizeExternalCircuitForExport(ledger);
  const payload = JSON.stringify({
    mod: "EXT_CIRCUIT",
    total: sum.totalConnectors,
    oauth: sum.oauthReadyCount,
    pub: sum.publicRefCount,
    hold: sum.holdOrDisconnectedCount,
    hw: sum.hardwareConnected,
    dryRun: sum.dryRunEnvelopeOnly,
    head: sum.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x08,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_EXTERNAL_CIRCUIT");
}

export function runAllExternalCircuitSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const env = buildOutboundDryRunEnvelope("2026-12-20T08:25:00.000Z");
  const badGuard = checkOutboundPayloadGuard("API_KEY=demo_secret_token_value");
  const wfAudit = runOfflineWorkflowAudit(SAMPLE_WORKFLOW_YAML);
  const l0 = createInitialExternalCircuitLedger();
  const dup = appendExternalCircuitEntry(l0, {
    category: "EXT_INIT",
    targetRef: "EXT-GATEWAY-AIRLOCK",
    dedupKey: "EXT_CIRCUIT:INIT_7CONN_READONLY_V1",
    summary: "Dup test",
  });
  const frame = buildExternalCircuitSe33Frame(l0, 10004n);

  const checks = [
    {
      id: "EXT_01",
      label: "7 external connector boundaries truthful",
      passed:
        EXTERNAL_CIRCUIT_CONNECTORS.length === 7 &&
        EXTERNAL_CIRCUIT_GOVERNANCE.hardwareConnected === false &&
        EXTERNAL_CIRCUIT_GOVERNANCE.noFakeConnections === true &&
        STELLA_DISCOVERY_GOVERNANCE.githubAccess === false,
      detail: `total=${EXTERNAL_CIRCUIT_CONNECTORS.length}, hw=${EXTERNAL_CIRCUIT_GOVERNANCE.hardwareConnected}`,
    },
    {
      id: "EXT_02",
      label: "Dry-run outbound envelope clean & locked",
      passed:
        env.safeToExport &&
        env.envelope.dryRunOnly === true &&
        env.envelope.autoMerge === false &&
        env.envelope.autoDeploy === false &&
        env.envelope.internalDigests.m47StellaSelfDiscovery.moduleCount === 7,
      detail: `id=${env.envelope.envelopeId}, safe=${env.safeToExport}`,
    },
    {
      id: "EXT_03",
      label: "Secret disclosure guard blocks credential leaks",
      passed: !badGuard.safe && badGuard.findings.length > 0,
      detail: `findings=${badGuard.findings.length}`,
    },
    {
      id: "EXT_04",
      label: "Offline GitHub Actions SHA-pinning auditor accurate",
      passed:
        wfAudit.totalUsesLines === 3 &&
        wfAudit.pinnedCount === 2 &&
        wfAudit.unpinnedCount === 1,
      detail: `pinned=${wfAudit.pinnedCount}/3, unpinned=${wfAudit.unpinnedCount}`,
    },
    {
      id: "EXT_05",
      label: "SHA-256 ledger valid & dup guard active",
      passed:
        verifyExternalCircuitLedger(l0).valid &&
        dup.duplicateBlocked &&
        !dup.appended,
      detail: `valid=${verifyExternalCircuitLedger(l0).valid}, dupBlocked=${dup.duplicateBlocked}`,
    },
    {
      id: "EXT_06",
      label: "S.E.33 frame valid (magic 0x33)",
      passed: frame.isValid && frame.header.magic === 0x33,
      detail: `isValid=${frame.isValid}, magic=0x${frame.header.magic.toString(16)}`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
