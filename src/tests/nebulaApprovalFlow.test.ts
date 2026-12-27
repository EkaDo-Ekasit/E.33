import { describe, expect, it } from "vitest";
import {
  appendNebulaFlowEntry,
  approveNebulaFlowGate,
  buildNebulaFlowSe33Frame,
  confirmManualIntegration,
  createInitialNebulaFlowLedger,
  createInitialNebulaFlowState,
  FLOW_NODES,
  holdNebulaFlowGate,
  NEBULA_FLOW_GOVERNANCE,
  runAllNebulaFlowSelfTests,
  runNebulaFlowToGateJ,
  verifyNebulaFlowLedger,
} from "../utils/nebulaApprovalFlow";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 53 — NEBULA Approval Flowchart Orchestrator (A->M)", () => {
  it("defines all 13 nodes matching the Mermaid flowchart with mandatory owner approval flags", () => {
    expect(NEBULA_FLOW_GOVERNANCE.autoMerge).toBe(false);
    expect(NEBULA_FLOW_GOVERNANCE.autoDeploy).toBe(false);
    expect(NEBULA_FLOW_GOVERNANCE.ownerApproval).toBe("REQUIRED");
    expect(FLOW_NODES).toHaveLength(13);
    expect(FLOW_NODES.find((n) => n.id === "J")?.shape).toBe("diamond");
  });

  it("stops strictly at Gate J, blocks bypass integration, supports Hold (L), and loops K->M->A on approval", () => {
    const atJ = runNebulaFlowToGateJ(createInitialNebulaFlowState());
    expect(atJ.currentNode).toBe("J");
    expect(atJ.decision).toBe("PENDING");
    expect(atJ.completedNodes).toHaveLength(9);

    expect(confirmManualIntegration(atJ).ok).toBe(false);

    const held = holdNebulaFlowGate(atJ, "Needs more review");
    expect(held.ok).toBe(true);
    expect(held.state.currentNode).toBe("L");
    expect(held.state.decision).toBe("HOLD");
    expect(held.state.totalHolds).toBe(1);

    const approved = approveNebulaFlowGate(atJ, "Ready to stage");
    expect(approved.ok).toBe(true);
    expect(approved.state.currentNode).toBe("K");
    expect(approved.state.stagedDigest).toBeTruthy();

    const integrated = confirmManualIntegration(approved.state);
    expect(integrated.ok).toBe(true);
    expect(integrated.state.currentNode).toBe("A");
    expect(integrated.state.round).toBe(2);
    expect(integrated.state.totalIntegrations).toBe(1);
  });

  it("emits valid S.E.33 frame, enforces SHA-256 ledger dup guard, updates Export [49]/[50], and passes 6/6 self-tests", () => {
    const atJ = runNebulaFlowToGateJ(createInitialNebulaFlowState());
    const { frame } = buildNebulaFlowSe33Frame(atJ, 93001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialNebulaFlowLedger();
    expect(verifyNebulaFlowLedger(l0).valid).toBe(true);
    const dup = appendNebulaFlowEntry(l0, {
      category: "FLOW_INIT",
      targetRef: "FLOW_A_TO_M",
      dedupKey: "NEBULA_FLOW:INIT_A_TO_M_GATED_V1",
      summary: "dup",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const md = generateMasterExportMarkdown({
      activeMainTab: "nebula_approval_flow",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
    });
    expect(md).toContain("[49. NS-TC-000001 NEBULA APPROVAL FLOW ORCHESTRATOR (A->M)]");
    expect(md).toContain("SCOPE NOTICE]");

    const st = runAllNebulaFlowSelfTests();
    expect(st.allPassed).toBe(true);
    expect(st.passedCount).toBe(6);
  });
});
