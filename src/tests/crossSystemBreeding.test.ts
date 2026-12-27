import { describe, expect, it } from "vitest";
import {
  appendSourceTimeRecord,
  BIOLOGICAL_GUARDRAILS,
  breedCrossSystemLink,
  buildCrossSystemSe33Frame,
  buildReturnFormatBox,
  createInitialCrossSystemState,
  CROSS_SYSTEM_CAPSULE_SPEC,
  CROSS_SYSTEM_PAIRS,
  discoverBoardRecords,
  FOUR_SYSTEMS,
  RECIPROCAL_REVIEW_MAP,
  runAllCrossSystemSelfTests,
  STUDIO_BASELINE_TIME_RECORDS,
  TIME_RECORD_FIELDS,
  updateReciprocalReviewStatus,
  verifyCrossSystemChainState,
} from "../utils/crossSystemBreeding";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NEBULA N-001 Cross-System Breeding Capsule (THE LUMINOUS BLACK HOLE)", () => {
  it("defines 4 systems, 6 bidirectional pairs, reciprocal review matrix, and 13 required time record fields", () => {
    expect(CROSS_SYSTEM_CAPSULE_SPEC.capsuleId).toBe("N001-CROSS-SYSTEM-TIME-ECHO");
    expect(CROSS_SYSTEM_CAPSULE_SPEC.concept).toBe("THE LUMINOUS BLACK HOLE");
    expect(CROSS_SYSTEM_CAPSULE_SPEC.root).toBe("1co-TGPSC-Hold");
    expect(CROSS_SYSTEM_CAPSULE_SPEC.status).toBe("PENDING_CROSS_BOARD_REVIEW");
    expect(CROSS_SYSTEM_CAPSULE_SPEC.simulationOnly).toBe(true);

    expect(FOUR_SYSTEMS.map((s) => s.id)).toEqual(["HEART", "BRAIN", "KIDNEY", "LYMPHATIC"]);
    expect(CROSS_SYSTEM_PAIRS).toHaveLength(6);
    expect(RECIPROCAL_REVIEW_MAP.HEART).toEqual(["BRAIN", "KIDNEY", "LYMPHATIC"]);
    expect(TIME_RECORD_FIELDS).toHaveLength(13);
    expect(BIOLOGICAL_GUARDRAILS).toHaveLength(7);
    expect(STUDIO_BASELINE_TIME_RECORDS).toHaveLength(4);
  });

  it("preserves BOTH source_timestamp values verbatim when mismatched & rejects same-system breeding", () => {
    const s0 = createInitialCrossSystemState();
    expect(verifyCrossSystemChainState(s0)).toBe(true);

    const discovered = discoverBoardRecords(s0.records, "cardiac", "HEART");
    expect(discovered).toHaveLength(1);
    expect(discovered[0].event_id).toBe("EVT-HRT-001");

    const { nextState, link, addedConflicts } = breedCrossSystemLink(s0, {
      recordAId: "EVT-HRT-001",
      recordBId: "EVT-BRN-001",
      observation: "Heart BPM=72 precedes Brain Khandha perturbation",
      hypothesis: "Temporal co-occurrence in simulation",
      interpretation: "Requires reciprocal cross-board review",
      proposedTier: "temporal",
      causalEvidenceRef: "SIM_CHRONO_LOG_ONLY",
    });

    expect(addedConflicts).toHaveLength(0);
    expect(link.timestampsAligned).toBe(false);
    expect(link.timestampA).toBe("2026-12-09T03:17:03+07:00");
    expect(link.timestampB).toBe("2026-12-09T03:18:15+07:00");
    expect(link.timestampDeltaSeconds).toBe(72);
    expect(link.reviewStatus).toBe("PENDING");
    expect(nextState.reviews).toHaveLength(2);

    expect(() =>
      breedCrossSystemLink(nextState, {
        recordAId: "EVT-HRT-001",
        recordBId: "EVT-HRT-001",
        observation: "Same system test",
        hypothesis: "Should fail",
        interpretation: "Invalid pair",
        proposedTier: "temporal",
        causalEvidenceRef: "",
      })
    ).toThrow(/CROSS-SYSTEM RULE/);
  });

  it("enforces 7 biological guardrails, blocks unverified causal promotion, and enforces NO_AUTOMATIC_APPROVAL", () => {
    const s0 = createInitialCrossSystemState();

    // Biological guardrail + empty causal evidence test
    const badBreed = breedCrossSystemLink(s0, {
      recordAId: "EVT-KID-001",
      recordBId: "EVT-LYM-001",
      observation: "ATP concentration = ATP flux and Lymph is an ATP transport pipeline",
      hypothesis: "Unverified causal jump",
      interpretation: "Should trigger multiple holds and downgrade to temporal",
      proposedTier: "causal",
      causalEvidenceRef: "",
    });

    expect(badBreed.addedConflicts.length).toBeGreaterThanOrEqual(3);
    expect(badBreed.link.highestSupportedTier).toBe("temporal");
    expect(badBreed.link.reviewStatus).toBe("HOLD_UNKNOWN_SOURCE");

    // Unknown source rejected on appendSourceTimeRecord
    const unknownRes = appendSourceTimeRecord(badBreed.nextState, {
      ...STUDIO_BASELINE_TIME_RECORDS[0],
      event_id: "EVT-UNK-001",
      evidence_source: "UNKNOWN",
    });
    expect(unknownRes.ok).toBe(false);

    // NO_AUTOMATIC_APPROVAL test
    const reviewId = badBreed.nextState.reviews[0].reviewId;
    const autoApproveBlocked = updateReciprocalReviewStatus(
      badBreed.nextState,
      reviewId,
      "ACCEPTED_WITH_EVIDENCE",
      "",
      false
    );
    expect(autoApproveBlocked.ok).toBe(false);

    const validApprove = updateReciprocalReviewStatus(
      badBreed.nextState,
      reviewId,
      "ACCEPTED_WITH_EVIDENCE",
      "Verified conflict & temporal boundary preservation",
      true
    );
    expect(validApprove.ok).toBe(true);
    expect(verifyCrossSystemChainState(validApprove.nextState)).toBe(true);
  });

  it("renders 10-key RETURN FORMAT, S.E.33 frame, Section 16 Master Export, and passes 8/8 self-tests", () => {
    const s0 = createInitialCrossSystemState();
    const { nextState } = breedCrossSystemLink(s0, {
      recordAId: "EVT-HRT-001",
      recordBId: "EVT-LYM-001",
      observation: "Heart baseline timestamp precedes Lymphatic vesicle schema record",
      hypothesis: "Independent clocks preserved",
      interpretation: "Non-causal cross-system echo",
      proposedTier: "temporal",
      causalEvidenceRef: "SIM_AUDIT_LOG",
    });

    const box = buildReturnFormatBox(nextState);
    for (const key of [
      "CAPSULE_ID:",
      "BOARD_ID:",
      "SOURCE_TIMESTAMP:",
      "PARENT_RECORDS:",
      "NEW_CROSS_LINKS:",
      "EVIDENCE_ADDED:",
      "CONFLICTS:",
      "REVIEW_STATUS:",
      "NEXT_BOARD:",
      "INTEGRATION_STATUS:",
    ]) {
      expect(box).toContain(key);
    }

    const frame = buildCrossSystemSe33Frame(nextState, 97001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "cross_system",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 92,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.97,
      crossSystemBreeding: {
        capsuleId: CROSS_SYSTEM_CAPSULE_SPEC.capsuleId,
        concept: CROSS_SYSTEM_CAPSULE_SPEC.concept,
        recordCount: nextState.records.length,
        linkCount: nextState.links.length,
        conflictCount: nextState.conflicts.length,
        pendingReviewCount: nextState.reviews.filter((r) => r.status === "PENDING").length,
        ledgerHash: nextState.ledgerHash,
        valid: true,
      },
    });
    expect(md).toContain("[16. NEBULA N-001 CROSS-SYSTEM BREEDING CAPSULE (THE LUMINOUS BLACK HOLE)]");
    expect(md).toContain("N001-CROSS-SYSTEM-TIME-ECHO");
    expect(md).toContain("THE LUMINOUS BLACK HOLE");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllCrossSystemSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
  });
});
