import { describe, expect, it } from "vitest";
import {
  buildMidTierOperatorSe33Frame,
  computeMeritComposite,
  createInitialMidTierBundle,
  registerMidTierCandidate,
  updateMidTierOperatorStatus,
  verifyMidTierAuditChain,
} from "../utils/midTierOperators";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("midTierOperators (Chinese-Thai ZH-TH Merit & RBAC Selection)", () => {
  it("seeds initial ZH-TH mid-tier roster with verified append-only audit chain", () => {
    const initial = createInitialMidTierBundle();
    expect(initial.operators.length).toBe(3);
    expect(initial.operators.every((o) => o.languagePair === "ZH-TH")).toBe(true);
    expect(
      initial.operators.every(
        (o) =>
          o.clearanceTier === "TIER_2_MID_INTERNAL" &&
          o.permissions.canModifySafetyFloor === false &&
          o.permissions.canEraseLedger === false
      )
    ).toBe(true);

    const check = verifyMidTierAuditChain(initial.auditChain);
    expect(check.valid).toBe(true);
    expect(check.checkedCount).toBe(3);
  });

  it("computes merit composite deterministically from language, technical, and safety scores", () => {
    // 90*0.4 + 80*0.35 + 100*0.25 = 36 + 28 + 25 = 89.0
    expect(computeMeritComposite(90, 80, 100)).toBe(89);
    expect(computeMeritComposite(120, -10, 50)).toBe(52.5);
  });

  it("promotes qualifying ZH-TH candidate to ACTIVE_MID_TIER and appends verified audit event", async () => {
    const initial = createInitialMidTierBundle();
    const updated = await updateMidTierOperatorStatus(
      initial,
      "OP-MID-CNTH-003",
      "ACTIVE_MID_TIER",
      1796230000000
    );

    const promoted = updated.operators.find(
      (o) => o.operatorCode === "OP-MID-CNTH-003"
    );
    expect(promoted?.status).toBe("ACTIVE_MID_TIER");
    expect(promoted?.permissions.canCoordinateUnescoNode).toBe(true);
    expect(promoted?.permissions.canModifySafetyFloor).toBe(false);
    expect(updated.auditChain.length).toBe(4);
    expect(verifyMidTierAuditChain(updated.auditChain).valid).toBe(true);
  });

  it("registers a new ZH-TH candidate and blocks promotion if merit score is below 75", async () => {
    const initial = createInitialMidTierBundle();
    const registered = await registerMidTierCandidate(initial, {
      operatorCode: "OP-MID-CNTH-004",
      displayAlias: "ZH-TH Trainee D",
      thaiRoleTitle: "ผู้ประสานงานทวิภาษา จีน-ไทย ระดับกลาง (ฝึกงาน)",
      role: "NODE_OPERATOR",
      proficiency: "ZH-TH_WORKING",
      assignedNodeCode: "UNESCO-CN-001",
      skills: ["Chinese-Thai Support"],
      langScore: 60,
      techScore: 65,
      safetyScore: 70,
      autoSelectIfQualified: true,
      nowMs: 1796240000000,
    });

    const trainee = registered.operators.find(
      (o) => o.operatorCode === "OP-MID-CNTH-004"
    )!;
    expect(trainee.meritComposite).toBe(64.3);
    expect(trainee.status).toBe("CANDIDATE_EVALUATION");

    await expect(
      updateMidTierOperatorStatus(registered, "OP-MID-CNTH-004", "ACTIVE_MID_TIER")
    ).rejects.toThrow(/below mid-tier threshold/i);
  });

  it("emits valid S.E.33 sync frame and integrates into Global Consolidated Export", () => {
    const initial = createInitialMidTierBundle();
    const op = initial.operators[0];
    const frame = buildMidTierOperatorSe33Frame(op, 7777n);

    expect(frame.isValid).toBe(true);
    expect(frame.sourceNode).toBe("OP-MID-CNTH-001");
    expect(frame.payloadText).toContain("MID_TIER_ZH_TH_SELECTION");

    const md = generateMasterExportMarkdown({
      activeMainTab: "mid_tier",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 175,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.96,
      midTierOperators: initial.operators,
      exportedAt: "2026-12-02T09:05:18.000Z",
    });

    expect(md).toContain("[7. MID-TIER ZH-TH OPERATOR ROSTER]");
    expect(md).toContain("OP-MID-CNTH-001");
  });
});
