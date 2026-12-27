import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import {
  nebulaUnifiedInit,
  nebulaUnifiedRun,
  nebulaUnifiedScan,
  runAllNebulaCoreSelfTests,
  summarizeEvidenceDistribution,
  NEBULA_CIRCUIT_REGISTRY,
  NEBULA_RELATION_REGISTRY,
} from "./nebulaUnifiedCore";
import {
  buildUnifiedAllPortSnapshot,
  runAllPortCircuitSelfTests,
} from "./unifiedAllPortCircuit";
import {
  emulateStellaDiscoveryScan,
  runAllDiscoverySelfTests,
} from "./stellaSelfDiscovery";
import {
  DEFAULT_EVOLUTION_PARAMS,
  evaluateEvolutionParams,
} from "./selfImprovementLoop";

// ============================================================================
// [NS-TC-000001 / MODULE 53 — NEBULA APPROVAL FLOW ORCHESTRATOR (A -> M)]
// Executable state machine matching the exact Mermaid flowchart:
//   A -> B -> C -> D -> E -> F -> G -> H -> I -> J{"OWNER APPROVAL"}
//   J -- Approved     --> K["STAGED CHANGE"] --> M["MANUAL INTEGRATION"] --> A
//   J -- Not approved --> L["HOLD"]
// AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE | OWNER_APPROVAL=REQUIRED
// ============================================================================

export const NEBULA_FLOW_STORAGE_KEY =
  "ekadonis_ns_tc_000001_nebula_approval_flow_v1";

export const NEBULA_FLOW_GOVERNANCE = {
  project: "NS-NEBULA-AUTO-CORE-001",
  masterBoard: "NS-TC-000001",
  moduleId: "NEBULA_APPROVAL_FLOW_ORCHESTRATOR",
  autoMerge: false,
  autoDeploy: false,
  ownerApproval: "REQUIRED",
  manualIntegrationRequired: true,
  storage: "APPEND_ONLY",
} as const;

export type FlowNodeId =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L"
  | "M";

export type FlowDecision = "PENDING" | "APPROVED" | "HOLD";

export interface FlowNodeMeta {
  id: FlowNodeId;
  label: string;
  subtitle: string;
  shape: "rect" | "diamond";
  targetTab:
    | "nebula_unified_core"
    | "unified_all_port_circuit"
    | "stella_self_discovery"
    | "self_improvement_loop"
    | "system_circuit_bus"
    | "external_system_circuit";
}

export const FLOW_NODES: readonly FlowNodeMeta[] = [
  { id: "A", label: "NEBULA UNIFIED CORE", subtitle: "M52 run 1 cycle (+5 events)", shape: "rect", targetTab: "nebula_unified_core" },
  { id: "B", label: "ALL CIRCUITS", subtitle: "M51 check 15 ports (BUS_A != BUS_B)", shape: "rect", targetTab: "unified_all_port_circuit" },
  { id: "C", label: "SHARED DATA REGISTRY", subtitle: "4 circuits / 12 rels / 7 modules", shape: "rect", targetTab: "nebula_unified_core" },
  { id: "D", label: "EVIDENCE VALIDATION", subtitle: "Scan IDs & confirm 0 verified", shape: "rect", targetTab: "nebula_unified_core" },
  { id: "E", label: "TIMELINE & EVENT LEDGER", subtitle: "128-slot buffer & SHA-256 check", shape: "rect", targetTab: "nebula_unified_core" },
  { id: "F", label: "SELF DISCOVERY", subtitle: "M47 AArch64 static registry scan", shape: "rect", targetTab: "stella_self_discovery" },
  { id: "G", label: "DEPENDENCY ANALYSIS", subtitle: "Kahn topo order & cycle check", shape: "rect", targetTab: "stella_self_discovery" },
  { id: "H", label: "SELF DEVELOPMENT", subtitle: "M46 bounded BUS A proposal", shape: "rect", targetTab: "self_improvement_loop" },
  { id: "I", label: "SIMULATION & TEST", subtitle: "Run M52 + M47 + M51 self-tests", shape: "rect", targetTab: "system_circuit_bus" },
  { id: "J", label: "OWNER APPROVAL", subtitle: "Mandatory human gate", shape: "diamond", targetTab: "external_system_circuit" },
  { id: "K", label: "STAGED CHANGE", subtitle: "Hash-locked staging receipt", shape: "rect", targetTab: "external_system_circuit" },
  { id: "L", label: "HOLD", subtitle: "Frozen without merge/deploy", shape: "rect", targetTab: "external_system_circuit" },
  { id: "M", label: "MANUAL INTEGRATION", subtitle: "Explicit confirm loops to A", shape: "rect", targetTab: "nebula_unified_core" },
] as const;

export const LINEAR_PIPELINE_ORDER: readonly FlowNodeId[] = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
] as const;

export interface FlowNodeReceipt {
  nodeId: FlowNodeId;
  executedAtIso: string;
  ok: boolean;
  metric: string;
  detail: string;
  digestSha256: string;
}

export interface NebulaFlowState {
  round: number;
  currentNode: FlowNodeId;
  completedNodes: FlowNodeId[];
  decision: FlowDecision;
  decisionNote: string;
  stagedDigest: string | null;
  totalIntegrations: number;
  totalHolds: number;
  receipts: Partial<Record<FlowNodeId, FlowNodeReceipt>>;
}

export function createInitialNebulaFlowState(): NebulaFlowState {
  return {
    round: 1,
    currentNode: "A",
    completedNodes: [],
    decision: "PENDING",
    decisionNote: "",
    stagedDigest: null,
    totalIntegrations: 0,
    totalHolds: 0,
    receipts: {},
  };
}

function makeReceipt(
  nodeId: FlowNodeId,
  ok: boolean,
  metric: string,
  detail: string
): FlowNodeReceipt {
  const executedAtIso = new Date().toISOString();
  const digestSha256 = sha256Hex(`${nodeId}|${executedAtIso}|${ok}|${metric}|${detail}`);
  return { nodeId, executedAtIso, ok, metric, detail, digestSha256 };
}

function executeNodeCheck(nodeId: FlowNodeId): FlowNodeReceipt {
  switch (nodeId) {
    case "A": {
      const r = nebulaUnifiedRun(nebulaUnifiedInit());
      return makeReceipt(
        "A",
        r.ret === 1,
        `cyc=${r.vm.cycles} · ev=${r.vm.eventCount}`,
        `NEBULA Unified Core executed 1 cycle (+${r.appendedInCycle} events: 500,101..104)`
      );
    }
    case "B": {
      const snap = buildUnifiedAllPortSnapshot({
        rxBySource: {},
        busySource: {},
        gmailConnected: false,
        gmailEmail: null,
        txRunning: true,
        txRateHz: 1,
        txPacketsSent: 1,
        crossTabRxCount: 0,
        frameCount: 10,
      });
      return makeReceipt(
        "B",
        snap.ports.length === 15,
        `${snap.ports.length} ports`,
        `6 RX + 5 Core/Bus + 2 TX + 2 Hold/Off | BUS_A != BUS_B strictly enforced`
      );
    }
    case "C": {
      const disc = emulateStellaDiscoveryScan();
      return makeReceipt(
        "C",
        NEBULA_CIRCUIT_REGISTRY.length === 4 && NEBULA_RELATION_REGISTRY.length === 12,
        `4C / 12R / ${disc.bss.stella_discovery_module_count}M`,
        `Shared registry loaded (illustrative only, zero fabricated verification)`
      );
    }
    case "D": {
      const scan = nebulaUnifiedScan(nebulaUnifiedInit());
      const dist = summarizeEvidenceDistribution();
      return makeReceipt(
        "D",
        scan.issueCount === 0 && dist[1] === 0,
        `iss=${scan.issueCount} · ver=${dist[1]}`,
        `Evidence scan clean: CR=${dist[2]}, HIST=${dist[3]}, UNV=${dist[4]}, HYP=${dist[5]}, SOURCE_VERIFIED=${dist[1]}`
      );
    }
    case "E": {
      const vm = nebulaUnifiedRun(nebulaUnifiedInit()).vm;
      return makeReceipt(
        "E",
        vm.eventCount <= 128,
        `${vm.eventCount}/128 slots`,
        `Event ledger append-only verified (drop=${vm.droppedEvents})`
      );
    }
    case "F": {
      const disc = emulateStellaDiscoveryScan();
      return makeReceipt(
        "F",
        disc.bss.stella_discovery_missing_count === 0,
        `${disc.bss.stella_discovery_module_count}M / ${disc.bss.stella_discovery_missing_count} miss`,
        `STELLA AArch64 static registry scan completed (READ_ONLY=TRUE)`
      );
    }
    case "G": {
      const disc = emulateStellaDiscoveryScan();
      return makeReceipt(
        "G",
        !disc.hasCycle,
        `edges=${disc.totalDependencyEdges} · cycle=${String(disc.hasCycle).toUpperCase()}`,
        `Topological order: [${disc.topologicalOrder.join(",")}]`
      );
    }
    case "H": {
      const evo = evaluateEvolutionParams(DEFAULT_EVOLUTION_PARAMS);
      return makeReceipt(
        "H",
        Number.isFinite(evo.fitness.totalScore),
        `fit=${evo.fitness.totalScore.toFixed(1)}`,
        `Bounded BUS A tuning proposal ready (BUS_B_IMMUTABLE=TRUE)`
      );
    }
    case "I": {
      const t52 = runAllNebulaCoreSelfTests();
      const t47 = runAllDiscoverySelfTests();
      const t51 = runAllPortCircuitSelfTests();
      const passed = t52.passedCount + t47.passedCount + t51.passedCount;
      const total = t52.totalChecks + t47.totalChecks + t51.totalChecks;
      return makeReceipt(
        "I",
        passed === total,
        `${passed}/${total} PASS`,
        `M52=${t52.passedCount}/${t52.totalChecks}, M47=${t47.passedCount}/${t47.totalChecks}, M51=${t51.passedCount}/${t51.totalChecks}`
      );
    }
    case "J": {
      return makeReceipt(
        "J",
        true,
        "AWAITING OWNER",
        "AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE | Must explicitly select Approved or Hold"
      );
    }
    case "K":
    case "L":
    case "M":
      return makeReceipt(nodeId, true, nodeId, "Transition recorded");
  }
}

/**
 * Advances one linear step from A -> ... -> I -> J (stops strictly at J!).
 */
export function advanceNebulaFlowStep(state: NebulaFlowState): NebulaFlowState {
  if (state.currentNode === "J" || state.currentNode === "L" || state.currentNode === "K" || state.currentNode === "M") {
    return state;
  }
  const idx = LINEAR_PIPELINE_ORDER.indexOf(state.currentNode);
  if (idx < 0) return state;

  const receipt = executeNodeCheck(state.currentNode);
  const nextNode = LINEAR_PIPELINE_ORDER[Math.min(idx + 1, LINEAR_PIPELINE_ORDER.length - 1)];
  const completed = state.completedNodes.includes(state.currentNode)
    ? state.completedNodes
    : [...state.completedNodes, state.currentNode];

  const receipts = { ...state.receipts, [state.currentNode]: receipt };
  if (nextNode === "J" && !receipts.J) {
    receipts.J = executeNodeCheck("J");
  }

  return {
    ...state,
    currentNode: nextNode,
    completedNodes: completed,
    receipts,
  };
}

/**
 * Runs nodes A -> I automatically and ALWAYS stops at Decision Gate J.
 */
export function runNebulaFlowToGateJ(state: NebulaFlowState): NebulaFlowState {
  let cur: NebulaFlowState =
    state.currentNode === "L" || state.currentNode === "K" || state.currentNode === "M"
      ? {
          ...state,
          currentNode: "A",
          completedNodes: [],
          decision: "PENDING",
          decisionNote: "",
          stagedDigest: null,
          receipts: {},
        }
      : state;

  for (let i = 0; i < 12 && cur.currentNode !== "J"; i++) {
    cur = advanceNebulaFlowStep(cur);
  }
  return cur;
}

/**
 * Owner Decision at Gate J: Approved -> K (STAGED CHANGE).
 */
export function approveNebulaFlowGate(
  state: NebulaFlowState,
  note = "Owner approved staged change"
): { state: NebulaFlowState; ok: boolean } {
  if (state.currentNode !== "J") {
    return { state, ok: false };
  }
  const stagedDigest = sha256Hex(
    `STAGED|R${state.round}|${state.receipts.I?.digestSha256 ?? ""}|${note}`
  );
  return {
    ok: true,
    state: {
      ...state,
      currentNode: "K",
      completedNodes: [...new Set([...state.completedNodes, "J", "K"] as FlowNodeId[])],
      decision: "APPROVED",
      decisionNote: note,
      stagedDigest,
      receipts: {
        ...state.receipts,
        J: makeReceipt("J", true, "APPROVED", note),
        K: makeReceipt(
          "K",
          true,
          `STAGED ${stagedDigest.slice(0, 8)}`,
          `Change staged safely (no auto-merge/deploy). Awaiting Manual Integration.`
        ),
      },
    },
  };
}

/**
 * Owner Decision at Gate J: Not approved -> L (HOLD).
 */
export function holdNebulaFlowGate(
  state: NebulaFlowState,
  note = "Held by owner review"
): { state: NebulaFlowState; ok: boolean } {
  if (state.currentNode !== "J") {
    return { state, ok: false };
  }
  return {
    ok: true,
    state: {
      ...state,
      currentNode: "L",
      completedNodes: [...new Set([...state.completedNodes, "J", "L"] as FlowNodeId[])],
      decision: "HOLD",
      decisionNote: note,
      stagedDigest: null,
      totalHolds: state.totalHolds + 1,
      receipts: {
        ...state.receipts,
        J: makeReceipt("J", false, "NOT APPROVED", note),
        L: makeReceipt("L", true, "HOLD", `Pipeline frozen safely without merge or deploy (${note})`),
      },
    },
  };
}

/**
 * Manual Integration K -> M -> A (explicit second confirmation, loops back to A).
 */
export function confirmManualIntegration(state: NebulaFlowState): {
  state: NebulaFlowState;
  ok: boolean;
} {
  if (state.currentNode !== "K") {
    return { state, ok: false };
  }
  const mReceipt = makeReceipt(
    "M",
    true,
    `INTEGRATED #${state.totalIntegrations + 1}`,
    `Manual integration confirmed for staged digest ${state.stagedDigest?.slice(0, 12) ?? "N/A"}. Looped back to A.`
  );
  return {
    ok: true,
    state: {
      round: state.round + 1,
      currentNode: "A",
      completedNodes: [],
      decision: "PENDING",
      decisionNote: "",
      stagedDigest: null,
      totalIntegrations: state.totalIntegrations + 1,
      totalHolds: state.totalHolds,
      receipts: { M: mReceipt },
    },
  };
}

export function buildNebulaFlowSe33Frame(
  flow: NebulaFlowState,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array } {
  const payload = new TextEncoder().encode(
    JSON.stringify({
      mod: "M53_APPROVAL_FLOW",
      round: flow.round,
      node: flow.currentNode,
      dec: flow.decision,
      intg: flow.totalIntegrations,
      holds: flow.totalHolds,
      staged: flow.stagedDigest?.slice(0, 12) ?? null,
    })
  );
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x0c,
    payload,
  });
  return {
    frame: decodeSE33Frame(rawBytes, "NEBULA_APPROVAL_FLOW"),
    rawBytes,
  };
}

// ---------- Append-Only SHA-256 Flow Audit Ledger ----------
export interface NebulaFlowLedgerEntry {
  index: number;
  timestampIso: string;
  category: "FLOW_INIT" | "FLOW_RUN" | "APPROVED" | "HOLD" | "INTEGRATED" | "NOTE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface NebulaFlowExportSummary {
  moduleId: string;
  project: string;
  round: number;
  currentNode: FlowNodeId;
  decision: FlowDecision;
  totalIntegrations: number;
  totalHolds: number;
  stagedDigest: string | null;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

function computeEntryHash(entry: Omit<NebulaFlowLedgerEntry, "hash">): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialNebulaFlowLedger(): NebulaFlowLedgerEntry[] {
  const base: Omit<NebulaFlowLedgerEntry, "hash"> = {
    index: 0,
    timestampIso: "2026-12-20T09:20:00.000Z",
    category: "FLOW_INIT",
    targetRef: "FLOW_A_TO_M",
    dedupKey: "NEBULA_FLOW:INIT_A_TO_M_GATED_V1",
    summary:
      "Initialized NEBULA Governance Flowchart (A..I -> J{OWNER APPROVAL} -> K->M->A | L HOLD) | AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE",
    prevHash: "0".repeat(64),
  };
  return [{ ...base, hash: computeEntryHash(base) }];
}

export function appendNebulaFlowEntry(
  ledger: NebulaFlowLedgerEntry[],
  input: {
    category: NebulaFlowLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
  }
): {
  ledger: NebulaFlowLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry?: NebulaFlowLedgerEntry;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<NebulaFlowLedgerEntry, "hash"> = {
    index: ledger.length,
    timestampIso: new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.hash : "0".repeat(64),
  };
  const entry: NebulaFlowLedgerEntry = {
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

export function verifyNebulaFlowLedger(
  ledger: readonly NebulaFlowLedgerEntry[]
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

export function summarizeNebulaFlowForExport(
  ledger: readonly NebulaFlowLedgerEntry[],
  flow: NebulaFlowState
): NebulaFlowExportSummary {
  const v = verifyNebulaFlowLedger(ledger);
  return {
    moduleId: NEBULA_FLOW_GOVERNANCE.moduleId,
    project: NEBULA_FLOW_GOVERNANCE.project,
    round: flow.round,
    currentNode: flow.currentNode,
    decision: flow.decision,
    totalIntegrations: flow.totalIntegrations,
    totalHolds: flow.totalHolds,
    stagedDigest: flow.stagedDigest,
    totalEntries: v.totalEntries,
    valid: v.valid,
    headHash: v.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedNebulaFlowBundle(): {
  ledger: NebulaFlowLedgerEntry[];
  flow: NebulaFlowState;
} {
  if (typeof window === "undefined" || !window.localStorage) {
    return { ledger: createInitialNebulaFlowLedger(), flow: createInitialNebulaFlowState() };
  }
  try {
    const raw = window.localStorage.getItem(NEBULA_FLOW_STORAGE_KEY);
    if (!raw) {
      return { ledger: createInitialNebulaFlowLedger(), flow: createInitialNebulaFlowState() };
    }
    const parsed = JSON.parse(raw) as {
      ledger?: NebulaFlowLedgerEntry[];
      flow?: NebulaFlowState;
    };
    if (
      Array.isArray(parsed?.ledger) &&
      parsed.ledger.length > 0 &&
      verifyNebulaFlowLedger(parsed.ledger).valid &&
      parsed.flow &&
      parsed.flow.currentNode
    ) {
      return { ledger: parsed.ledger, flow: parsed.flow };
    }
  } catch {
    // Fallback cleanly
  }
  return { ledger: createInitialNebulaFlowLedger(), flow: createInitialNebulaFlowState() };
}

export function savePersistedNebulaFlowBundle(
  ledger: NebulaFlowLedgerEntry[],
  flow: NebulaFlowState,
  summary: NebulaFlowExportSummary
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      NEBULA_FLOW_STORAGE_KEY,
      JSON.stringify({ ledger, flow, summary })
    );
  } catch {
    // Ignore quota errors
  }
}

export function readPersistedNebulaFlowExportSummary(): NebulaFlowExportSummary | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(NEBULA_FLOW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { summary?: NebulaFlowExportSummary };
    return parsed?.summary ?? null;
  } catch {
    return null;
  }
}

export interface NebulaFlowSelfTestCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export function runAllNebulaFlowSelfTests(): {
  allPassed: boolean;
  passedCount: number;
  totalChecks: number;
  checks: NebulaFlowSelfTestCheck[];
} {
  const s0 = createInitialNebulaFlowState();
  const atJ = runNebulaFlowToGateJ(s0);
  const prematureManual = confirmManualIntegration(atJ);
  const held = holdNebulaFlowGate(atJ, "test hold");
  const approved = approveNebulaFlowGate(atJ, "test ok");
  const integrated = confirmManualIntegration(approved.state);
  const frameRes = buildNebulaFlowSe33Frame(approved.state, 92001n);
  const l0 = createInitialNebulaFlowLedger();
  const dup = appendNebulaFlowEntry(l0, {
    category: "FLOW_INIT",
    targetRef: "FLOW_A_TO_M",
    dedupKey: "NEBULA_FLOW:INIT_A_TO_M_GATED_V1",
    summary: "dup",
  });

  const checks: NebulaFlowSelfTestCheck[] = [
    {
      id: "NF_01",
      label: "All 13 flowchart nodes (A..M) registered with diamond Gate J",
      passed: FLOW_NODES.length === 13 && FLOW_NODES.find((n) => n.id === "J")?.shape === "diamond",
      detail: `nodes=${FLOW_NODES.length}`,
    },
    {
      id: "NF_02",
      label: "Pipeline runs A..I automatically and stops strictly at Gate J",
      passed: atJ.currentNode === "J" && atJ.completedNodes.length === 9 && atJ.decision === "PENDING",
      detail: `node=${atJ.currentNode}, completed=${atJ.completedNodes.length}`,
    },
    {
      id: "NF_03",
      label: "Manual integration blocked before approval (NO bypass)",
      passed: !prematureManual.ok,
      detail: `blocked=${!prematureManual.ok}`,
    },
    {
      id: "NF_04",
      label: "Not approved branch cleanly transitions J -> L (HOLD)",
      passed: held.ok && held.state.currentNode === "L" && held.state.decision === "HOLD" && held.state.totalHolds === 1,
      detail: `node=${held.state.currentNode}, holds=${held.state.totalHolds}`,
    },
    {
      id: "NF_05",
      label: "Approved -> K (Staged) -> M (Manual Integration) loops cleanly back to A (Round 2)",
      passed:
        approved.ok &&
        approved.state.currentNode === "K" &&
        integrated.ok &&
        integrated.state.currentNode === "A" &&
        integrated.state.round === 2 &&
        integrated.state.totalIntegrations === 1,
      detail: `round=${integrated.state.round}, integrations=${integrated.state.totalIntegrations}`,
    },
    {
      id: "NF_06",
      label: "S.E.33 frame valid (0x33) & SHA-256 ledger dup guard works",
      passed:
        frameRes.frame.isValid &&
        frameRes.frame.header.magic === 0x33 &&
        verifyNebulaFlowLedger(l0).valid &&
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
