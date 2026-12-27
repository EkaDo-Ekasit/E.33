import { describe, expect, it } from "vitest";
import {
  analyzeEntityGraph,
  appendEntityGraphEntry,
  buildEntityGraphSe33Frame,
  createInitialEntityGraphLedger,
  ENTITY_GRAPH_EDGES,
  ENTITY_GRAPH_GOVERNANCE,
  ENTITY_GRAPH_NODES,
  findShortestEntityPath,
  RAW_MERMAID_SOURCE,
  runAllEntityGraphSelfTests,
  verifyEntityGraphLedger,
} from "../utils/entityRelationshipGraph";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 41 — Entity Relationship & Verification Graph (A4M / EWBG / STELLA / NIVF)", () => {
  it("preserves exact topology of 11 nodes (A..K), 10 edges, and 1 connected component (v2)", () => {
    const analysis = analyzeEntityGraph(ENTITY_GRAPH_NODES, ENTITY_GRAPH_EDGES);
    expect(ENTITY_GRAPH_GOVERNANCE.masterTimeCellCount).toBe(1);
    expect(ENTITY_GRAPH_GOVERNANCE.legalOwnershipAssertion).toBe("DISABLED");
    expect(ENTITY_GRAPH_GOVERNANCE.revision).toBe("V2");
    expect(analysis.totalNodes).toBe(11);
    expect(analysis.totalEdges).toBe(10);
    expect(analysis.connectedComponents).toBe(1);
    expect(analysis.solidDirectedCount).toBe(3);
    expect(analysis.solidAssociationCount).toBe(2);
    expect(analysis.dottedCount).toBe(5);
    expect(analysis.requiresVerificationCount).toBe(4);
    expect(analysis.terminatedProposalCount).toBe(1);

    const nodeE = ENTITY_GRAPH_NODES.find((n) => n.id === "E");
    const nodeF = ENTITY_GRAPH_NODES.find((n) => n.id === "F");
    const nodeH = ENTITY_GRAPH_NODES.find((n) => n.id === "H");
    const nodeK = ENTITY_GRAPH_NODES.find((n) => n.id === "K");
    expect(nodeE?.subtitle).toBe("SBI — Hong Kong");
    expect(nodeE?.jurisdiction).toBe("Hong Kong");
    expect(nodeF?.title).toBe("Stellar Biomolecular Research");
    expect(nodeH?.title).toBe("Nusasiri / STELLA X");
    expect(nodeK?.title).toBe("NewGenIvf Group");
  });

  it("enforces honest verification separation and terminated proposal status on dotted edges", () => {
    const bToC = ENTITY_GRAPH_EDGES.find((e) => e.id === "E_B_C");
    const eToF = ENTITY_GRAPH_EDGES.find((e) => e.id === "E_E_F");
    const gToH = ENTITY_GRAPH_EDGES.find((e) => e.id === "E_G_H");
    const cToJ = ENTITY_GRAPH_EDGES.find((e) => e.id === "E_C_J");
    const jToK = ENTITY_GRAPH_EDGES.find((e) => e.id === "E_J_K");

    expect(bToC?.mermaidOperator).toBe("-->");
    expect(eToF?.status).toBe("REQUIRES_VERIFICATION");
    expect(eToF?.mermaidOperator).toBe("-.->");
    expect(eToF?.labelTh).toContain("ยังไม่ใช่หลักฐานถือหุ้น");
    expect(gToH?.labelTh).toContain("ต้องแยกนิติบุคคลและช่วงเวลา");
    expect(cToJ?.status).toBe("REQUIRES_VERIFICATION");
    expect(cToJ?.mermaidOperator).toBe("-.->");
    expect(cToJ?.labelTh).toContain("ต้องตรวจเอกสารผู้ถือหุ้น");
    expect(jToK?.status).toBe("TERMINATED_PROPOSAL");
    expect(jToK?.labelTh).toContain("ยุติ 31 มี.ค. 2025");
  });

  it("traces shortest paths accurately while counting unverified dotted hops", () => {
    const pathAK = findShortestEntityPath("A", "K");
    expect(pathAK.found).toBe(true);
    expect(pathAK.nodePath[0]).toBe("A");
    expect(pathAK.nodePath[pathAK.nodePath.length - 1]).toBe("K");
    expect(pathAK.nodePath.join("->")).toBe("A->B->C->J->K");
    expect(pathAK.dottedEdgesInPath).toBe(2);

    const pathGI = findShortestEntityPath("G", "I");
    expect(pathGI.found).toBe(true);
    expect(pathGI.nodePath.join("->")).toBe("G->H->I");
    expect(pathGI.dottedEdgesInPath).toBe(1);
  });

  it("computes 64-char SHA-256 provenance, guards duplicates in ledger, emits S.E.33 frame, updates Export Section [37], and passes 6/6 self-tests", () => {
    const analysis = analyzeEntityGraph();
    expect(RAW_MERMAID_SOURCE).toContain("flowchart TD");
    expect(analysis.sourceMermaidSha256).toHaveLength(64);

    const l0 = createInitialEntityGraphLedger();
    expect(l0).toHaveLength(2);
    expect(l0[0].seq).toBe(1);
    expect(l0[1].seq).toBe(2);
    expect(l0[1].dedupKey).toBe("ENTITY_GRAPH:MERMAID_REVISION_V2_HK_NIVF");
    expect(verifyEntityGraphLedger(l0).valid).toBe(true);

    const dup = appendEntityGraphEntry(l0, {
      category: "GRAPH_IMPORT",
      targetRef: "A..K",
      dedupKey: "ENTITY_GRAPH:MERMAID_IMPORT_11N_10E",
      summary: "Duplicate import",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const added = appendEntityGraphEntry(l0, {
      category: "VERIFICATION_NOTE",
      targetRef: "E_E_F",
      dedupKey: "ENTITY_GRAPH:VERIFY_SBI_SBR_01",
      summary: "Pending corporate registry verification for SBI (BVI) and SBR GmbH.",
    });
    expect(added.appended).toBe(true);
    expect(verifyEntityGraphLedger(added.ledger).valid).toBe(true);

    const frame = buildEntityGraphSe33Frame(added.ledger, 9982n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "entity_graph_ewbg",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
    });
    expect(md).toContain(
      "[37. NS-TC-000001 ENTITY RELATIONSHIP & VERIFICATION GRAPH (A4M/EWBG/STELLA/NIVF)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllEntityGraphSelfTests().allPassed).toBe(true);
  });
});
