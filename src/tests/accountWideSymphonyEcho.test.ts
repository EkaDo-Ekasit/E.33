import { describe, expect, it } from "vitest";
import {
  advanceNextAction,
  appendSupplementarySource,
  buildSymphonySe33Frame,
  createInitialSymphonyState,
  DEFAULT_SYMPHONY_CAPSULE_BLOCK,
  evaluateRestrictedOperation,
  parseSymphonyCapsuleBlock,
  runAllSymphonySelfTests,
  SYMPHONY_CAPSULE_SPEC,
  updateDirectedEdgeReview,
  verifySymphonyLedger,
} from "../utils/accountWideSymphonyEcho";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NEBULA N-001 Account-Wide Symphony Echo (N001-ACCOUNT-WIDE-SYMPHONY-ECHO)", () => {
  it("preserves exact 176-repo inventory, audit figures, canonical/PR#3 control plane & 8 governance locks", () => {
    expect(SYMPHONY_CAPSULE_SPEC.capsuleId).toBe("N001-ACCOUNT-WIDE-SYMPHONY-ECHO");
    expect(SYMPHONY_CAPSULE_SPEC.project).toBe("NEBULA N-001");
    expect(SYMPHONY_CAPSULE_SPEC.date).toBe("2026-12-09");
    expect(SYMPHONY_CAPSULE_SPEC.version).toBe("NO_VERSION");

    expect(SYMPHONY_CAPSULE_SPEC.inventory.discovered).toBe(176);
    expect(SYMPHONY_CAPSULE_SPEC.inventory.livePublic).toBe(7);
    expect(SYMPHONY_CAPSULE_SPEC.inventory.livePrivate).toBe(169);
    expect(SYMPHONY_CAPSULE_SPEC.inventory.archived).toBe(0);
    expect(SYMPHONY_CAPSULE_SPEC.inventory.inventorySetDelta).toBe("HOLD");

    expect(SYMPHONY_CAPSULE_SPEC.audit.rootTreeSampleCurrent).toBe(16);
    expect(SYMPHONY_CAPSULE_SPEC.audit.existingL2L3BatchEntries).toBe(40);
    expect(SYMPHONY_CAPSULE_SPEC.audit.coverageCrosswalk).toBe("PENDING");
    expect(SYMPHONY_CAPSULE_SPEC.audit.fullAccountAudit).toBe("NOT_COMPLETE");

    expect(SYMPHONY_CAPSULE_SPEC.canonical.repo).toBe("EkaDo-Ekasit/ekadonis-api");
    expect(SYMPHONY_CAPSULE_SPEC.canonical.branch).toBe("n001-bridge-live");
    expect(SYMPHONY_CAPSULE_SPEC.controlPlane.repo).toBe("EkaDo-Ekasit/Update-Hub");
    expect(SYMPHONY_CAPSULE_SPEC.controlPlane.branch).toBe("account-wide-rollout-ledger-20261209");
    expect(SYMPHONY_CAPSULE_SPEC.controlPlane.pr).toBe(3);
    expect(SYMPHONY_CAPSULE_SPEC.controlPlane.status).toBe("DRAFT_OPEN_UNMERGED");

    expect(Object.values(SYMPHONY_CAPSULE_SPEC.governance).every(Boolean)).toBe(true);
  });

  it("initializes 12 directed biological edges, 12 pending reciprocal reviews, 6 sources & 8 next actions", () => {
    const s0 = createInitialSymphonyState();
    expect(s0.edges).toHaveLength(12);
    expect(s0.edges.every((e) => e.reviewStatus === "PENDING")).toBe(true);
    expect(s0.supplementarySources).toHaveLength(6);
    expect(s0.nextActions).toHaveLength(8);
    expect(verifySymphonyLedger(s0.events).valid).toBe(true);
  });

  it("blocks BULK_MERGE, BULK_DEPLOYMENT, DEFAULT_BRANCH_WRITE, AUTOMATIC_FANOUT & UNKNOWN_SOURCE", () => {
    const s0 = createInitialSymphonyState();

    const r1 = evaluateRestrictedOperation(s0, "BULK_MERGE");
    const r2 = evaluateRestrictedOperation(r1.nextState, "BULK_DEPLOYMENT");
    const r3 = evaluateRestrictedOperation(r2.nextState, "DEFAULT_BRANCH_WRITE", "main");
    const r4 = evaluateRestrictedOperation(r3.nextState, "AUTOMATIC_FANOUT");
    expect(r1.allowed).toBe(false);
    expect(r2.allowed).toBe(false);
    expect(r3.allowed).toBe(false);
    expect(r4.allowed).toBe(false);
    expect(r4.nextState.blockedAttemptsCount).toBe(4);

    // Requires explicit verification note
    const badAction = advanceNextAction(
      r4.nextState,
      "RECONCILE_INVENTORY_SET",
      "COMPLETED_WITH_EVIDENCE",
      ""
    );
    expect(badAction.ok).toBe(false);

    const goodAction = advanceNextAction(
      r4.nextState,
      "RECONCILE_INVENTORY_SET",
      "COMPLETED_WITH_EVIDENCE",
      "Verified 176 discovered repos (7 public + 169 private)"
    );
    expect(goodAction.ok).toBe(true);
    expect(goodAction.nextState.inventorySetDeltaStatus).toBe("RECONCILED_WITH_EVIDENCE");

    const badEdge = updateDirectedEdgeReview(
      goodAction.nextState,
      "EDGE-01",
      "ACCEPTED_WITH_EVIDENCE",
      ""
    );
    expect(badEdge.ok).toBe(false);

    const goodEdge = updateDirectedEdgeReview(
      goodAction.nextState,
      "EDGE-01",
      "ACCEPTED_WITH_EVIDENCE",
      "Verified baroreceptor afferent metadata slot"
    );
    expect(goodEdge.ok).toBe(true);

    const unknownSource = appendSupplementarySource(goodEdge.nextState, {
      sourceId: "SUP-X",
      title: "Unverified slot",
      targetAxes: "HEART <-> BRAIN",
      identifierType: "PROVISIONAL_SLOT",
      identifierValue: "UNKNOWN",
    });
    expect(unknownSource.ok).toBe(false);

    expect(parseSymphonyCapsuleBlock(DEFAULT_SYMPHONY_CAPSULE_BLOCK).valid).toBe(true);
    expect(
      parseSymphonyCapsuleBlock(DEFAULT_SYMPHONY_CAPSULE_BLOCK.replace("NO_BULK_MERGE", "")).valid
    ).toBe(false);
  });

  it("builds S.E.33 frame, renders Master Export Section 17 & passes 8/8 self-tests", () => {
    const s0 = createInitialSymphonyState();
    const frame = buildSymphonySe33Frame(s0, 98001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "symphony",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 90,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.98,
      symphonyEcho: {
        capsuleId: SYMPHONY_CAPSULE_SPEC.capsuleId,
        project: SYMPHONY_CAPSULE_SPEC.project,
        date: SYMPHONY_CAPSULE_SPEC.date,
        discoveredRepos: 176,
        livePublic: 7,
        livePrivate: 169,
        directedEdges: 12,
        pendingReviews: 12,
        supplementarySourcesCount: 6,
        prNumber: 3,
        prStatus: "DRAFT_OPEN_UNMERGED",
        blockedAttemptsCount: 0,
        headHash: s0.events[0].eventHash,
        valid: true,
      },
    });
    expect(md).toContain("[17. NEBULA N-001 ACCOUNT-WIDE SYMPHONY ECHO]");
    expect(md).toContain("N001-ACCOUNT-WIDE-SYMPHONY-ECHO");
    expect(md).toContain("DISCOVERED=176");
    expect(md).toContain("PR#3=DRAFT_OPEN_UNMERGED");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllSymphonySelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
  });
});
