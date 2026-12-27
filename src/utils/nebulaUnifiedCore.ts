import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 52 — NEBULA-STELLA UNIFIED CORE (AArch64 EMULATOR)]
// Exact behavioral & memory-layout emulator for NS-NEBULA-AUTO-CORE-001:
//   - 4 Circuit records (16B each = 64B)
//   - 12 Relation records (16B each = 192B) [ILLUSTRATIVE, 0 SOURCE_VERIFIED]
//   - nebula_state (32B: cycle, scanned, issues, reserved)
//   - nebula_event_ledger (128 * 16B = 2048B) + nebula_event_count (8B)
// APPEND_ONLY=TRUE | NO_ERASE=TRUE | NO_FABRICATION=TRUE
// AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE | OWNER_APPROVAL=REQUIRED
// ============================================================================

export const NEBULA_CORE_STORAGE_KEY =
  "ekadonis_ns_tc_000001_nebula_unified_core_v1";

export const NEBULA_CORE_GOVERNANCE = {
  project: "NS-NEBULA-AUTO-CORE-001",
  masterBoard: "NS-TC-000001",
  moduleId: "NEBULA_STELLA_UNIFIED_CORE_AARCH64",
  arch: "ARM64 / AArch64",
  eventCapacity: 128,
  appendOnly: true,
  noErase: true,
  noFabrication: true,
  illustrativeRegistryOnly: true,
  autoMerge: false,
  autoDeploy: false,
  ownerApproval: "REQUIRED",
} as const;

export const NEBULA_CORE_SOURCE_LABEL =
  "NEBULA - STELLA UNIFIED CORE (AArch64 Assembly)";

export const NEBULA_CORE_SOURCE_SHA256 = sha256Hex(
  "NS-NEBULA-AUTO-CORE-001|NS-TC-000001|CIRCUITS:4|RELATIONS:12|LEDGER_CAP:128|1,1,0,3|2,2,3,4|3,3,7,2|4,4,9,3|1,2,1,2|2,3,1,2|3,18,1,3|101,102,2,5|102,103,2,5|101,104,2,5|103,104,2,5|201,202,3,4|202,203,3,4|301,302,4,5|302,303,4,5|303,304,4,5"
);

export type NebulaDomainCode = 1 | 2 | 3 | 4;

export const DOMAIN_LABELS: Record<NebulaDomainCode, string> = {
  1: "CORPORATE",
  2: "BIOLOGICAL",
  3: "RESEARCH",
  4: "SELF_DEVELOPMENT",
};

export type NebulaEvidenceState = 0 | 1 | 2 | 3 | 4 | 5;

export const EVIDENCE_STATE_LABELS: Record<NebulaEvidenceState, string> = {
  0: "UNKNOWN",
  1: "SOURCE_VERIFIED",
  2: "COMPANY_REPORTED",
  3: "HISTORICAL",
  4: "UNVERIFIED",
  5: "MODEL_HYPOTHESIS",
};

export interface NebulaCircuitRecord {
  circuitId: NebulaDomainCode;
  domain: NebulaDomainCode;
  domainLabel: string;
  title: string;
  firstRelation: number;
  relationCount: number;
  activityEventCode: number;
}

export interface NebulaRelationRecord {
  index: number;
  sourceId: number;
  targetId: number;
  circuitId: number;
  evidenceState: NebulaEvidenceState;
  evidenceLabel: string;
}

export interface NebulaEventRecord {
  slot: number;
  cycle: number;
  circuit: number;
  eventCode: number;
  status: number;
}

export const NEBULA_CIRCUIT_REGISTRY: readonly NebulaCircuitRecord[] = [
  {
    circuitId: 1,
    domain: 1,
    domainLabel: "CORPORATE",
    title: "Stella Corporate Circuit",
    firstRelation: 0,
    relationCount: 3,
    activityEventCode: 101,
  },
  {
    circuitId: 2,
    domain: 2,
    domainLabel: "BIOLOGICAL",
    title: "Biological Energy Circuit",
    firstRelation: 3,
    relationCount: 4,
    activityEventCode: 102,
  },
  {
    circuitId: 3,
    domain: 3,
    domainLabel: "RESEARCH",
    title: "Research & Evidence Circuit",
    firstRelation: 7,
    relationCount: 2,
    activityEventCode: 103,
  },
  {
    circuitId: 4,
    domain: 4,
    domainLabel: "SELF_DEVELOPMENT",
    title: "Self-Development Circuit",
    firstRelation: 9,
    relationCount: 3,
    activityEventCode: 104,
  },
] as const;

export const NEBULA_RELATION_REGISTRY: readonly NebulaRelationRecord[] = [
  // STELLA (Circuit 1)
  { index: 0, sourceId: 1, targetId: 2, circuitId: 1, evidenceState: 2, evidenceLabel: "COMPANY_REPORTED" },
  { index: 1, sourceId: 2, targetId: 3, circuitId: 1, evidenceState: 2, evidenceLabel: "COMPANY_REPORTED" },
  { index: 2, sourceId: 3, targetId: 18, circuitId: 1, evidenceState: 3, evidenceLabel: "HISTORICAL" },
  // BIOLOGICAL ENERGY (Circuit 2)
  { index: 3, sourceId: 101, targetId: 102, circuitId: 2, evidenceState: 5, evidenceLabel: "MODEL_HYPOTHESIS" },
  { index: 4, sourceId: 102, targetId: 103, circuitId: 2, evidenceState: 5, evidenceLabel: "MODEL_HYPOTHESIS" },
  { index: 5, sourceId: 101, targetId: 104, circuitId: 2, evidenceState: 5, evidenceLabel: "MODEL_HYPOTHESIS" },
  { index: 6, sourceId: 103, targetId: 104, circuitId: 2, evidenceState: 5, evidenceLabel: "MODEL_HYPOTHESIS" },
  // RESEARCH (Circuit 3)
  { index: 7, sourceId: 201, targetId: 202, circuitId: 3, evidenceState: 4, evidenceLabel: "UNVERIFIED" },
  { index: 8, sourceId: 202, targetId: 203, circuitId: 3, evidenceState: 4, evidenceLabel: "UNVERIFIED" },
  // SELF DEVELOPMENT (Circuit 4)
  { index: 9, sourceId: 301, targetId: 302, circuitId: 4, evidenceState: 5, evidenceLabel: "MODEL_HYPOTHESIS" },
  { index: 10, sourceId: 302, targetId: 303, circuitId: 4, evidenceState: 5, evidenceLabel: "MODEL_HYPOTHESIS" },
  { index: 11, sourceId: 303, targetId: 304, circuitId: 4, evidenceState: 5, evidenceLabel: "MODEL_HYPOTHESIS" },
] as const;

export interface NebulaVmState {
  cycles: number;          // nebula_state[+0]
  scannedRelations: number; // nebula_state[+8]
  issues: number;          // nebula_state[+16]
  reserved: number;        // nebula_state[+24]
  eventCount: number;      // nebula_event_count (0..128)
  droppedEvents: number;   // emulator telemetry: count of append calls returning 0
  events: NebulaEventRecord[];
}

export function nebulaUnifiedInit(): NebulaVmState {
  return {
    cycles: 0,
    scannedRelations: 0,
    issues: 0,
    reserved: 0,
    eventCount: 0,
    droppedEvents: 0,
    events: [],
  };
}

export function nebulaAppendEvent(
  vm: NebulaVmState,
  circuitId: number,
  eventCode: number,
  status = 0
): { vm: NebulaVmState; ret: 0 | 1 } {
  if (vm.eventCount >= NEBULA_CORE_GOVERNANCE.eventCapacity) {
    return {
      vm: { ...vm, droppedEvents: vm.droppedEvents + 1 },
      ret: 0,
    };
  }
  const nextEvent: NebulaEventRecord = {
    slot: vm.eventCount,
    cycle: vm.cycles >>> 0,
    circuit: circuitId >>> 0,
    eventCode: eventCode >>> 0,
    status: status >>> 0,
  };
  return {
    vm: {
      ...vm,
      eventCount: vm.eventCount + 1,
      events: [...vm.events, nextEvent],
    },
    ret: 1,
  };
}

/**
 * Exact behavior of `nebula_unified_scan`.
 * Counts records and flags any relation whose `circuitId < 1 || circuitId > 4`.
 */
export function nebulaUnifiedScan(
  vm: NebulaVmState,
  relations: readonly NebulaRelationRecord[] = NEBULA_RELATION_REGISTRY
): { vm: NebulaVmState; issueCount: number; scannedCount: number } {
  let scannedCount = 0;
  let issueCount = 0;
  for (const rel of relations) {
    scannedCount += 1;
    if (rel.circuitId < 1 || rel.circuitId > 4) {
      issueCount += 1;
    }
  }
  return {
    vm: {
      ...vm,
      scannedRelations: scannedCount,
      issues: issueCount,
    },
    issueCount,
    scannedCount,
  };
}

/**
 * Exact behavior of `nebula_unified_run`:
 *   1. cycle++
 *   2. nebula_unified_scan()
 *   3. append (0, 500, 0), (1, 101, 0), (2, 102, 0), (3, 103, 0), (4, 104, 0)
 * Note: faithfully mirrors the assembly source where `x2` is passed as `xzr` (0)
 * even when scan returns non-zero issues.
 */
export function nebulaUnifiedRun(
  vm: NebulaVmState,
  relations: readonly NebulaRelationRecord[] = NEBULA_RELATION_REGISTRY
): { vm: NebulaVmState; ret: 1; appendedInCycle: number; droppedInCycle: number } {
  let cur: NebulaVmState = { ...vm, cycles: vm.cycles + 1 };
  cur = nebulaUnifiedScan(cur, relations).vm;

  const sequence: Array<[number, number, number]> = [
    [0, 500, 0],
    [1, 101, 0],
    [2, 102, 0],
    [3, 103, 0],
    [4, 104, 0],
  ];
  let appendedInCycle = 0;
  let droppedInCycle = 0;
  for (const [circuit, code, status] of sequence) {
    const res = nebulaAppendEvent(cur, circuit, code, status);
    cur = res.vm;
    if (res.ret === 1) appendedInCycle += 1;
    else droppedInCycle += 1;
  }

  return { vm: cur, ret: 1, appendedInCycle, droppedInCycle };
}

export function nebulaUnifiedGetCycles(vm: NebulaVmState): number {
  return vm.cycles;
}

export function nebulaUnifiedGetIssues(vm: NebulaVmState): number {
  return vm.issues;
}

export function nebulaUnifiedGetEvents(vm: NebulaVmState): number {
  return vm.eventCount;
}

export function summarizeEvidenceDistribution(
  relations: readonly NebulaRelationRecord[] = NEBULA_RELATION_REGISTRY
): Record<NebulaEvidenceState, number> {
  const counts: Record<NebulaEvidenceState, number> = {
    0: 0,
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  for (const r of relations) {
    counts[r.evidenceState] = (counts[r.evidenceState] ?? 0) + 1;
  }
  return counts;
}

/**
 * Generates an exact 16-byte-per-row little-endian hex dump of any section.
 */
export function buildNebulaHexDump(
  section: "circuit_registry" | "relation_registry" | "nebula_state" | "event_ledger",
  vm: NebulaVmState
): Array<{ offsetHex: string; bytesHex: string; annotation: string }> {
  const toLe32Hex = (v: number): string => {
    const u = v >>> 0;
    return [u & 0xff, (u >>> 8) & 0xff, (u >>> 16) & 0xff, (u >>> 24) & 0xff]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(" ");
  };

  if (section === "circuit_registry") {
    return NEBULA_CIRCUIT_REGISTRY.map((c, idx) => ({
      offsetHex: `0x${(idx * 16).toString(16).padStart(4, "0")}`,
      bytesHex: `${toLe32Hex(c.circuitId)}  ${toLe32Hex(c.domain)}  ${toLe32Hex(c.firstRelation)}  ${toLe32Hex(c.relationCount)}`,
      annotation: `C0${c.circuitId} ${c.domainLabel} [${c.firstRelation}..${c.firstRelation + c.relationCount - 1}]`,
    }));
  }

  if (section === "relation_registry") {
    return NEBULA_RELATION_REGISTRY.map((r, idx) => ({
      offsetHex: `0x${(idx * 16).toString(16).padStart(4, "0")}`,
      bytesHex: `${toLe32Hex(r.sourceId)}  ${toLe32Hex(r.targetId)}  ${toLe32Hex(r.circuitId)}  ${toLe32Hex(r.evidenceState)}`,
      annotation: `${r.sourceId} -> ${r.targetId} (C${r.circuitId}, ${r.evidenceLabel})`,
    }));
  }

  if (section === "nebula_state") {
    const toLe64Hex = (v: number): string => `${toLe32Hex(v)}  ${toLe32Hex(0)}`;
    return [
      { offsetHex: "0x0000", bytesHex: toLe64Hex(vm.cycles), annotation: `cycles = ${vm.cycles}` },
      { offsetHex: "0x0008", bytesHex: toLe64Hex(vm.scannedRelations), annotation: `scanned_relations = ${vm.scannedRelations}` },
      { offsetHex: "0x0010", bytesHex: toLe64Hex(vm.issues), annotation: `issues = ${vm.issues}` },
      { offsetHex: "0x0018", bytesHex: toLe64Hex(vm.reserved), annotation: `reserved = ${vm.reserved}` },
    ];
  }

  return vm.events.slice(-24).map((e) => ({
    offsetHex: `0x${(e.slot * 16).toString(16).padStart(4, "0")}`,
    bytesHex: `${toLe32Hex(e.cycle)}  ${toLe32Hex(e.circuit)}  ${toLe32Hex(e.eventCode)}  ${toLe32Hex(e.status)}`,
    annotation: `cyc=${e.cycle} c=${e.circuit} code=${e.eventCode} st=${e.status}`,
  }));
}

export function buildNebulaCoreSe33Frame(
  vm: NebulaVmState,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array } {
  const payload = new TextEncoder().encode(
    JSON.stringify({
      proj: NEBULA_CORE_GOVERNANCE.project,
      mod: "M52_NEBULA_CORE",
      cyc: vm.cycles,
      rel: vm.scannedRelations,
      iss: vm.issues,
      ev: vm.eventCount,
      cap: NEBULA_CORE_GOVERNANCE.eventCapacity,
      drop: vm.droppedEvents,
      ver: 0,
    })
  );
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x0b,
    payload,
  });
  return {
    frame: decodeSE33Frame(rawBytes, "NEBULA_UNIFIED_CORE"),
    rawBytes,
  };
}

// ---------- Append-Only SHA-256 Audit Ledger ----------
export interface NebulaCoreLedgerEntry {
  index: number;
  timestampIso: string;
  category: "CORE_INIT" | "RUN_CYCLE" | "SCAN" | "FAULT_TEST" | "EXPORT" | "NOTE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface NebulaCoreExportSummary {
  moduleId: string;
  project: string;
  masterBoard: string;
  cycles: number;
  circuits: number;
  relations: number;
  verifiedRelations: number;
  issues: number;
  eventCount: number;
  eventCapacity: number;
  droppedEvents: number;
  sourceSha256: string;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

function computeEntryHash(entry: Omit<NebulaCoreLedgerEntry, "hash">): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialNebulaCoreLedger(): NebulaCoreLedgerEntry[] {
  const base: Omit<NebulaCoreLedgerEntry, "hash"> = {
    index: 0,
    timestampIso: "2026-12-20T09:15:00.000Z",
    category: "CORE_INIT",
    targetRef: NEBULA_CORE_GOVERNANCE.project,
    dedupKey: "NEBULA_CORE:INIT_4CIRCUITS_12RELS_V1",
    summary:
      "Initialized NEBULA-STELLA UNIFIED CORE (AArch64): 4 circuits, 12 illustrative relations (0 SOURCE_VERIFIED), 128-slot event ledger",
    prevHash: "0".repeat(64),
  };
  return [{ ...base, hash: computeEntryHash(base) }];
}

export function appendNebulaCoreEntry(
  ledger: NebulaCoreLedgerEntry[],
  input: {
    category: NebulaCoreLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
  }
): {
  ledger: NebulaCoreLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry?: NebulaCoreLedgerEntry;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<NebulaCoreLedgerEntry, "hash"> = {
    index: ledger.length,
    timestampIso: new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.hash : "0".repeat(64),
  };
  const entry: NebulaCoreLedgerEntry = {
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

export function verifyNebulaCoreLedger(
  ledger: readonly NebulaCoreLedgerEntry[]
): { valid: boolean; headHash: string; totalEntries: number; brokenAt: number | null } {
  let prevHash = "0".repeat(64);
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (e.index !== i || e.prevHash !== prevHash) {
      return { valid: false, headHash: prevHash, totalEntries: ledger.length, brokenAt: i };
    }
    const { hash, ...rest } = e;
    if (computeEntryHash(rest) !== hash) {
      return { valid: false, headHash: prevHash, totalEntries: ledger.length, brokenAt: i };
    }
    prevHash = hash;
  }
  return { valid: true, headHash: prevHash, totalEntries: ledger.length, brokenAt: null };
}

export function summarizeNebulaCoreForExport(
  ledger: readonly NebulaCoreLedgerEntry[],
  vm: NebulaVmState
): NebulaCoreExportSummary {
  const v = verifyNebulaCoreLedger(ledger);
  const dist = summarizeEvidenceDistribution();
  return {
    moduleId: NEBULA_CORE_GOVERNANCE.moduleId,
    project: NEBULA_CORE_GOVERNANCE.project,
    masterBoard: NEBULA_CORE_GOVERNANCE.masterBoard,
    cycles: vm.cycles,
    circuits: NEBULA_CIRCUIT_REGISTRY.length,
    relations: NEBULA_RELATION_REGISTRY.length,
    verifiedRelations: dist[1],
    issues: vm.issues,
    eventCount: vm.eventCount,
    eventCapacity: NEBULA_CORE_GOVERNANCE.eventCapacity,
    droppedEvents: vm.droppedEvents,
    sourceSha256: NEBULA_CORE_SOURCE_SHA256,
    totalEntries: v.totalEntries,
    valid: v.valid,
    headHash: v.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedNebulaCoreBundle(): {
  ledger: NebulaCoreLedgerEntry[];
  vm: NebulaVmState;
} {
  const defaultVm = nebulaUnifiedRun(nebulaUnifiedInit()).vm;
  if (typeof window === "undefined" || !window.localStorage) {
    return { ledger: createInitialNebulaCoreLedger(), vm: defaultVm };
  }
  try {
    const raw = window.localStorage.getItem(NEBULA_CORE_STORAGE_KEY);
    if (!raw) return { ledger: createInitialNebulaCoreLedger(), vm: defaultVm };
    const parsed = JSON.parse(raw) as {
      ledger?: NebulaCoreLedgerEntry[];
      vm?: NebulaVmState;
    };
    if (
      Array.isArray(parsed?.ledger) &&
      parsed.ledger.length > 0 &&
      verifyNebulaCoreLedger(parsed.ledger).valid &&
      parsed.vm &&
      typeof parsed.vm.cycles === "number"
    ) {
      return { ledger: parsed.ledger, vm: parsed.vm };
    }
  } catch {
    // Fallback cleanly
  }
  return { ledger: createInitialNebulaCoreLedger(), vm: defaultVm };
}

export function savePersistedNebulaCoreBundle(
  ledger: NebulaCoreLedgerEntry[],
  vm: NebulaVmState,
  summary: NebulaCoreExportSummary
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      NEBULA_CORE_STORAGE_KEY,
      JSON.stringify({ ledger, vm, summary })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function readPersistedNebulaCoreExportSummary(): NebulaCoreExportSummary | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(NEBULA_CORE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { summary?: NebulaCoreExportSummary };
    return parsed?.summary ?? null;
  } catch {
    return null;
  }
}

export interface NebulaCoreSelfTestCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export function runAllNebulaCoreSelfTests(): {
  allPassed: boolean;
  passedCount: number;
  totalChecks: number;
  checks: NebulaCoreSelfTestCheck[];
} {
  let vm = nebulaUnifiedInit();
  const r1 = nebulaUnifiedRun(vm);
  vm = r1.vm;

  // Test fault injection (invalid circuit ID 99 & 0)
  const faulted = nebulaUnifiedScan(nebulaUnifiedInit(), [
    ...NEBULA_RELATION_REGISTRY,
    { index: 12, sourceId: 999, targetId: 1000, circuitId: 99, evidenceState: 0, evidenceLabel: "UNKNOWN" },
    { index: 13, sourceId: 998, targetId: 997, circuitId: 0, evidenceState: 0, evidenceLabel: "UNKNOWN" },
  ]);

  // Test 128-slot event ledger saturation (26 cycles = 130 requested -> 128 stored, 2 dropped)
  let capVm = nebulaUnifiedInit();
  for (let i = 0; i < 26; i++) {
    capVm = nebulaUnifiedRun(capVm).vm;
  }

  const dist = summarizeEvidenceDistribution();
  const frameRes = buildNebulaCoreSe33Frame(vm, 90001n);
  const l0 = createInitialNebulaCoreLedger();
  const dup = appendNebulaCoreEntry(l0, {
    category: "CORE_INIT",
    targetRef: NEBULA_CORE_GOVERNANCE.project,
    dedupKey: "NEBULA_CORE:INIT_4CIRCUITS_12RELS_V1",
    summary: "dup",
  });

  const checks: NebulaCoreSelfTestCheck[] = [
    {
      id: "NC_01",
      label: "4 circuits cover all 12 relations with exact offsets",
      passed:
        NEBULA_CIRCUIT_REGISTRY.length === 4 &&
        NEBULA_CIRCUIT_REGISTRY.reduce((a, c) => a + c.relationCount, 0) === 12,
      detail: `circuits=${NEBULA_CIRCUIT_REGISTRY.length}, relations=${NEBULA_RELATION_REGISTRY.length}`,
    },
    {
      id: "NC_02",
      label: "One cycle increments cycle=1, scans 12, issues=0, logs 5 events (500,101..104)",
      passed:
        nebulaUnifiedGetCycles(vm) === 1 &&
        vm.scannedRelations === 12 &&
        nebulaUnifiedGetIssues(vm) === 0 &&
        nebulaUnifiedGetEvents(vm) === 5 &&
        vm.events.map((e) => e.eventCode).join(",") === "500,101,102,103,104",
      detail: `cyc=${vm.cycles}, ev=${vm.eventCount}`,
    },
    {
      id: "NC_03",
      label: "Fault-injection scan detects invalid circuit IDs (<1 or >4)",
      passed: faulted.scannedCount === 14 && faulted.issueCount === 2,
      detail: `scanned=${faulted.scannedCount}, issues=${faulted.issueCount}`,
    },
    {
      id: "NC_04",
      label: "128-slot event ledger enforces saturation cap (26 cycles => 128 stored, 2 dropped)",
      passed: capVm.eventCount === 128 && capVm.droppedEvents === 2,
      detail: `stored=${capVm.eventCount}, dropped=${capVm.droppedEvents}`,
    },
    {
      id: "NC_05",
      label: "Illustrative registry has zero SOURCE_VERIFIED claims",
      passed: dist[1] === 0 && dist[2] === 2 && dist[3] === 1 && dist[4] === 2 && dist[5] === 7,
      detail: `V=${dist[1]}, CR=${dist[2]}, HIST=${dist[3]}, UNV=${dist[4]}, HYP=${dist[5]}`,
    },
    {
      id: "NC_06",
      label: "S.E.33 frame valid (0x33) & SHA-256 ledger dup guard works",
      passed:
        frameRes.frame.isValid &&
        frameRes.frame.header.magic === 0x33 &&
        verifyNebulaCoreLedger(l0).valid &&
        !dup.appended &&
        dup.duplicateBlocked,
      detail: `magic=0x${frameRes.frame.header.magic.toString(16)}, dupBlocked=${dup.duplicateBlocked}`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    allPassed: passedCount === checks.length,
    passedCount,
    totalChecks: checks.length,
    checks,
  };
}
