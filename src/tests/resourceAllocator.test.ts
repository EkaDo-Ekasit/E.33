import { describe, expect, it } from "vitest";
import {
  appendPartnerNode,
  createInitialPartnerRegistry,
} from "../utils/partnerRegistry";
import {
  buildAllocationSe33Frame,
  buildPresetAllocationPlan,
  commitAllocationPlan,
  createInitialAllocationBundle,
  MIN_SAFETY_FLOOR_PCT,
  normalizeComputeMix,
  rebalanceSlotsWithSafetyFloor,
  syncPlanWithPartners,
  verifyAllocationLedger,
} from "../utils/resourceAllocator";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("resourceAllocator (Compute Pool, Partner Quotas & Ledger)", () => {
  it("normalizes CPU/GPU/TPU/NPU/DPU compute mix strictly to 100%", () => {
    const normalized = normalizeComputeMix({
      CPU: 40,
      GPU: 40,
      TPU: 20,
      NPU: 20,
      DPU: 20,
    });
    const sum =
      normalized.CPU +
      normalized.GPU +
      normalized.TPU +
      normalized.NPU +
      normalized.DPU;
    expect(sum).toBe(100);
  });

  it("enforces fail-closed safety reserve floor >= 15% and keeps total slot weights at 100%", () => {
    const partners = createInitialPartnerRegistry();
    const plan = buildPresetAllocationPlan("equilibrium", partners);
    const totalPct = plan.slots.reduce((s, slot) => s + slot.weightPct, 0);
    expect(totalPct).toBe(100);

    const safetySlot = plan.slots.find((s) => s.slotId === "SYS-SAFETY-HOLD");
    expect(safetySlot).toBeDefined();
    expect(safetySlot!.weightPct).toBeGreaterThanOrEqual(MIN_SAFETY_FLOOR_PCT);

    // Attempt to push safety below floor — rebalance must clamp to >= MIN_SAFETY_FLOOR_PCT
    const attempted = plan.slots.map((s) =>
      s.slotId === "SYS-SAFETY-HOLD" ? { ...s, weightPct: 2 } : s
    );
    const rebalanced = rebalanceSlotsWithSafetyFloor(
      attempted,
      plan.totalComputeCu,
      plan.totalBandwidthKbps,
      plan.recommendedStreamHz
    );
    const clampedSafety = rebalanced.find((s) => s.slotId === "SYS-SAFETY-HOLD");
    expect(clampedSafety!.weightPct).toBeGreaterThanOrEqual(MIN_SAFETY_FLOOR_PCT);
    expect(rebalanced.reduce((s, slot) => s + slot.weightPct, 0)).toBe(100);
  });

  it("allocates elevated share to UNESCO China in unesco_priority preset", () => {
    const partners = createInitialPartnerRegistry();
    const eq = buildPresetAllocationPlan("equilibrium", partners);
    const unescoPrio = buildPresetAllocationPlan("unesco_priority", partners);

    const eqUnesco = eq.slots.find((s) => s.slotId === "UNESCO-CN-001")!;
    const prioUnesco = unescoPrio.slots.find((s) => s.slotId === "UNESCO-CN-001")!;

    expect(prioUnesco.weightPct).toBeGreaterThan(eqUnesco.weightPct);
    expect(prioUnesco.assignedCu).toBeGreaterThan(eqUnesco.assignedCu);
  });

  it("dynamically adds allocation slots when new partners are onboarded", async () => {
    const partners = createInitialPartnerRegistry();
    const initialPlan = buildPresetAllocationPlan("equilibrium", partners);

    const updatedPartners = await appendPartnerNode(partners, {
      nodeCode: "UNESCO-JP-003",
      organizationName: "UNESCO Japan Science Node",
      thaiLabel: "ยูเนสโก ญี่ปุ่น",
      countryCode: "JP",
      category: "UNESCO_NODE",
      scopeSummary: "Scientific collaboration",
      nowMs: 1796210000000,
    });

    const syncedPlan = syncPlanWithPartners(initialPlan, updatedPartners);
    expect(syncedPlan.slots.some((s) => s.slotId === "UNESCO-JP-003")).toBe(true);
    expect(syncedPlan.slots.reduce((sum, s) => sum + s.weightPct, 0)).toBe(100);
  });

  it("commits allocation plans to append-only ledger and verifies chain integrity", async () => {
    const partners = createInitialPartnerRegistry();
    const initialBundle = createInitialAllocationBundle(partners);
    expect(verifyAllocationLedger(initialBundle.ledger).valid).toBe(true);

    const nextPlan = buildPresetAllocationPlan("telemetry_turbo", partners);
    const nextBundle = await commitAllocationPlan(
      initialBundle,
      nextPlan,
      1796220000000
    );

    expect(nextBundle.ledger.length).toBe(2);
    expect(nextBundle.ledger[1].seq).toBe(2);
    expect(nextBundle.ledger[1].prevHash).toBe(nextBundle.ledger[0].recordHash);
    expect(verifyAllocationLedger(nextBundle.ledger).valid).toBe(true);
  });

  it("emits valid S.E.33 COMMAND frames and includes resource allocation in consolidated export", () => {
    const partners = createInitialPartnerRegistry();
    const plan = buildPresetAllocationPlan("unesco_priority", partners);
    const frame = buildAllocationSe33Frame(plan, 8888n);

    expect(frame.isValid).toBe(true);
    expect(frame.sourceNode).toBe("RESOURCE_ALLOCATOR");
    expect(frame.payloadText).toContain("SYSTEM_RESOURCE_ALLOCATION");

    const md = generateMasterExportMarkdown({
      activeMainTab: "resources",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 190,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.96,
      partnerNodes: partners,
      resourceAllocation: plan,
      exportedAt: "2026-12-02T08:58:43.000Z",
    });
    expect(md).toContain("[6. SYSTEM RESOURCE ALLOCATION]");
    expect(md).toContain("UNESCO-CN-001");
  });
});
