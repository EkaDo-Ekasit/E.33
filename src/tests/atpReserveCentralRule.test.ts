import { describe, expect, it } from "vitest";
import {
  appendAtpReserveRecord,
  ATP_RESERVE_RULE_SPEC,
  buildAtpReserveSe33Frame,
  computeAtpReserveCapacity,
  createInitialAtpReserveLedger,
  DEFAULT_ATP_RESERVE_BLOCK,
  parseAtpReserveRuleBlock,
  runAllAtpReserveSelfTests,
  verifyAtpReserveLedger,
} from "../utils/atpReserveCentralRule";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NEBULA N-001 MDEI / ATP Reserve Central Research Rule", () => {
  it("preserves exact roles, ARC model, validation sequence, separation invariant, and research status", () => {
    expect(ATP_RESERVE_RULE_SPEC.project).toBe("NEBULA_N-001");
    expect(ATP_RESERVE_RULE_SPEC.researchCore).toBe("MDEI");
    expect(ATP_RESERVE_RULE_SPEC.validationEngine).toBe("ATP_RESERVE_CAPACITY");
    expect(ATP_RESERVE_RULE_SPEC.mdeiRole).toBe("INTEGRATED_DYNAMIC_EQUILIBRIUM_ANALYSIS");
    expect(ATP_RESERVE_RULE_SPEC.atpReserveRole).toBe("SYSTEM_LOAD_BEARING_CAPACITY_VALIDATION");
    expect(ATP_RESERVE_RULE_SPEC.arcFormula).toBe("ARC=J_ATP_MAX-J_ATP_BASAL");
    expect(ATP_RESERVE_RULE_SPEC.validationSequence).toEqual(["REST", "WORKLOAD", "RECOVERY"]);
    expect(ATP_RESERVE_RULE_SPEC.requiredSeparation).toBe("ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE");
    expect(ATP_RESERVE_RULE_SPEC.researchStatus).toBe("PENDING_CALIBRATION_AND_VALIDATION");
    expect(ATP_RESERVE_RULE_SPEC.integrationRules.mode).toBe("SIMULATION_ONLY");
    expect(ATP_RESERVE_RULE_SPEC.integrationRules.clinicalValidation).toBe("NOT_ESTABLISHED");
    expect(ATP_RESERVE_RULE_SPEC.integrationRules.liveSync).toBe("NOT_ENABLED");
  });

  it("computes ARC = J_ATP_MAX - J_ATP_BASAL and transitions across REST -> WORKLOAD -> RECOVERY", () => {
    const sufficient = computeAtpReserveCapacity(120, 48);
    expect(sufficient.arc).toBe(72);
    expect(sufficient.arcPctOfMax).toBe(60);
    expect(sufficient.loadBearingState).toBe("RESERVE_SUFFICIENT");

    const stressed = computeAtpReserveCapacity(100, 82);
    expect(stressed.arc).toBe(18);
    expect(stressed.loadBearingState).toBe("LOAD_STRESSED");

    const depleted = computeAtpReserveCapacity(100, 110);
    expect(depleted.arc).toBe(-10);
    expect(depleted.loadBearingState).toBe("RESERVE_DEPLETED_HOLD");

    const l0 = createInitialAtpReserveLedger();
    const phases = l0[0].record.phases;
    expect(phases.map((p) => p.phase)).toEqual(["REST", "WORKLOAD", "RECOVERY"]);
    expect(phases[1].arc).toBeLessThan(phases[0].arc);
    expect(phases[2].arc).toBeGreaterThan(phases[1].arc);
  });

  it("enforces ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE, NO_UNVERIFIED_BIOLOGICAL_LINKS, UNKNOWN_SOURCE=HOLD & USER_PROVIDED=NOT_VERIFIED", () => {
    const l0 = createInitialAtpReserveLedger();
    const g = l0[0].record;

    // Separation guard
    expect(
      appendAtpReserveRecord(l0, {
        ...g,
        recordId: "ARC-SEP-1",
        note: "ATP_POOL = ATP_RESERVE",
      }).ok
    ).toBe(false);

    // Unverified biological link guard
    expect(
      appendAtpReserveRecord(l0, {
        ...g,
        recordId: "ARC-LNK-1",
        biologicalLinkClaim: "ER-Mito distance directly proves clinical cure",
        biologicalLinkEvidenceRef: "",
      }).ok
    ).toBe(false);

    // Unknown source hold
    expect(
      appendAtpReserveRecord(l0, {
        ...g,
        recordId: "ARC-UNK-1",
        sourceReference: "UNKNOWN",
      }).ok
    ).toBe(false);

    // Deployment claim guard
    expect(
      appendAtpReserveRecord(l0, {
        ...g,
        recordId: "ARC-DEP-1",
        note: "System clinically validated and live sync enabled",
      }).ok
    ).toBe(false);

    // Valid append + tamper detection
    const valid = appendAtpReserveRecord(l0, {
      ...g,
      recordId: "ARC-CENTRAL-0002",
      parentRecordId: g.recordId,
      userProvided: true,
      sourceReference: "DOI:10.0000/SIM_ATP_RESERVE_VERIFY",
    });
    expect(valid.ok).toBe(true);
    expect(valid.nextLedger[1].record.calibrationStatus).toBe("PENDING_CALIBRATION_AND_VALIDATION");
    expect(verifyAtpReserveLedger(valid.nextLedger).valid).toBe(true);

    const tampered = valid.nextLedger.map((e, i) =>
      i === 1 ? { ...e, record: { ...e.record, note: "TAMPERED" } } : e
    );
    expect(verifyAtpReserveLedger(tampered).valid).toBe(false);

    expect(parseAtpReserveRuleBlock(DEFAULT_ATP_RESERVE_BLOCK).valid).toBe(true);
    expect(
      parseAtpReserveRuleBlock(
        DEFAULT_ATP_RESERVE_BLOCK.replace("ARC=J_ATP_MAX-J_ATP_BASAL", "")
      ).valid
    ).toBe(false);
  });

  it("emits S.E.33 frame, renders Master Export Section 19, and passes 8/8 self-tests", () => {
    const l0 = createInitialAtpReserveLedger();
    const frame = buildAtpReserveSe33Frame(l0, 99501n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "atp_reserve",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 86,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.99,
      atpReserveCentral: {
        ruleId: ATP_RESERVE_RULE_SPEC.ruleId,
        researchStatus: ATP_RESERVE_RULE_SPEC.researchStatus,
        mode: ATP_RESERVE_RULE_SPEC.integrationRules.mode,
        totalEntries: l0.length,
        latestRecordId: l0[0].record.recordId,
        restMdei: l0[0].record.phases[0].mdei,
        restArc: l0[0].record.phases[0].arc,
        workloadArc: l0[0].record.phases[1].arc,
        recoveryArc: l0[0].record.phases[2].arc,
        headHash: l0[0].entryHash,
        valid: true,
      },
    });
    expect(md).toContain("[19. NEBULA N-001 MDEI / ATP RESERVE CENTRAL RESEARCH RULE]");
    expect(md).toContain("ARC=J_ATP_MAX-J_ATP_BASAL");
    expect(md).toContain("ATP_POOL!=ATP_PRODUCTION_FLUX!=ATP_RESERVE");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllAtpReserveSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
  });
});
