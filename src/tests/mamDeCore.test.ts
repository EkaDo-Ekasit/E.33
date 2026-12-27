import { describe, expect, it } from "vitest";
import {
  appendMamDeLedgerRecord,
  buildDynamicPhaseTrajectory,
  buildMamDeSe33Frame,
  computeMdeiFromNormalized,
  createInitialMamDeLedger,
  DEFAULT_MAM_DE_CONTRACT_BLOCK,
  MAM_DE_CORE_SPEC,
  MAM_DE_PRIMARY_VARIABLES,
  MAM_DE_SUPPORTING_VARIABLES,
  normalizeMamParameters,
  parseMamDeContractBlock,
  runAllMamDeSelfTests,
  verifyMamDeLedger,
} from "../utils/mamDeCore";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("N001-MAM-DE-CORE Unified Cross-Research Data Contract", () => {
  it("defines exact 4 primary parameters, MDEI formula, REST->WORKLOAD->RECOVERY, 6 supporting vars, and 4 integrity guards", () => {
    expect(MAM_DE_CORE_SPEC.coreId).toBe("N001-MAM-DE-CORE");
    expect(MAM_DE_CORE_SPEC.mode).toBe("SIMULATION ONLY");
    expect(MAM_DE_CORE_SPEC.purpose).toBe("UNIFIED CROSS-RESEARCH DATA CONTRACT");
    expect(MAM_DE_CORE_SPEC.formula).toBe("MDEI=(SD*SA*SC*SP)^(1/4)");
    expect(MAM_DE_CORE_SPEC.dynamicValidationSequence).toEqual(["REST", "WORKLOAD", "RECOVERY"]);
    expect(MAM_DE_CORE_SPEC.noUniversalOptimumWithoutValidation).toBe(true);
    expect(MAM_DE_CORE_SPEC.preserveOriginalLineage).toBe(true);
    expect(MAM_DE_CORE_SPEC.appendOnly).toBe(true);
    expect(MAM_DE_CORE_SPEC.sourceVerificationRequired).toBe(true);

    expect(MAM_DE_PRIMARY_VARIABLES.map((v) => v.key)).toEqual(["D", "A", "C", "P"]);
    expect(MAM_DE_SUPPORTING_VARIABLES.map((v) => v.key)).toEqual([
      "ROS",
      "NADH/NAD+",
      "ATP/ADP",
      "ATP CONSUMPTION",
      "MEMBRANE POTENTIAL",
      "CELL SURVIVAL",
    ]);
  });

  it("computes MDEI=(SD*SA*SC*SP)^(1/4), keeps RAW_DATA separate from NORMALIZED_DATA, and models dynamic phases", () => {
    const exact = computeMdeiFromNormalized(0.81, 0.81, 0.81, 0.81);
    expect(exact.mdei).toBeCloseTo(0.81, 4);

    const asym = computeMdeiFromNormalized(1.0, 0.5, 0.5, 0.25);
    expect(asym.mdei).toBeCloseTo(0.5, 4);

    const raw = {
      dDistanceNm: 18.0,
      aContactAreaPct: 19.5,
      cCalciumFluxUmPerS: 2.2,
      pAtpProductionRate: 78.0,
    };
    const norm = normalizeMamParameters(raw);
    expect(norm.sd).not.toBe(raw.dDistanceNm);
    expect(norm.mdei).toBeGreaterThan(0);
    expect(norm.mdei).toBeLessThanOrEqual(1);

    const phases = buildDynamicPhaseTrajectory(raw, {
      rosRfu: 1.0,
      nadhNadRatio: 0.42,
      atpAdpRatio: 6.4,
      atpConsumptionRate: 64.0,
      membranePotentialMv: -158.0,
      cellSurvivalPct: 98.5,
    });
    expect(phases.map((p) => p.phase)).toEqual(["REST", "WORKLOAD", "RECOVERY"]);
    expect(phases[1].supporting.atpConsumptionRate).toBeGreaterThan(phases[0].supporting.atpConsumptionRate);
    expect(phases[1].netAtpBalanceRate).not.toBe(phases[1].raw.pAtpProductionRate);
  });

  it("enforces NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION, OBSERVATION!=HYPOTHESIS, ATP_PRODUCTION!=ATP_AVAILABLE, and SOURCE_VERIFICATION", () => {
    const l0 = createInitialMamDeLedger();
    const g = l0[0].record;

    // 1. Universal optimum without validation ref -> blocked
    const optBlocked = appendMamDeLedgerRecord(l0, {
      ...g,
      recordId: "MAM-OPT-1",
      claimUniversalOptimum: true,
      optimumValidationRef: "",
    });
    expect(optBlocked.ok).toBe(false);

    // 2. Identical observation & hypothesis -> blocked
    const sameObsHyp = appendMamDeLedgerRecord(l0, {
      ...g,
      recordId: "MAM-OBS-1",
      observation: "Exact same string",
      hypothesis: "Exact same string",
    });
    expect(sameObsHyp.ok).toBe(false);

    // 3. Conflating ATP production rate with ATP available -> blocked
    const atpConflate = appendMamDeLedgerRecord(l0, {
      ...g,
      recordId: "MAM-ATP-1",
      hypothesis: "ATP production = ATP available pool",
    });
    expect(atpConflate.ok).toBe(false);

    // 4. UNKNOWN source & empty lineage -> blocked
    const unknownSrc = appendMamDeLedgerRecord(l0, {
      ...g,
      recordId: "MAM-SRC-1",
      sourceReference: "UNKNOWN",
      lineageParentId: "",
    });
    expect(unknownSrc.ok).toBe(false);

    // 5. Valid append & tamper check
    const valid = appendMamDeLedgerRecord(l0, {
      ...g,
      recordId: "MAM-DE-0002",
      lineageParentId: g.recordId,
      sourceReference: "DOI:10.0000/SIM_MAM_PHASE_CHECK",
    });
    expect(valid.ok).toBe(true);
    expect(verifyMamDeLedger(valid.nextLedger).valid).toBe(true);

    const tampered = valid.nextLedger.map((e, i) =>
      i === 1 ? { ...e, record: { ...e.record, observation: "TAMPERED" } } : e
    );
    expect(verifyMamDeLedger(tampered).valid).toBe(false);

    expect(parseMamDeContractBlock(DEFAULT_MAM_DE_CONTRACT_BLOCK).valid).toBe(true);
    expect(
      parseMamDeContractBlock(
        DEFAULT_MAM_DE_CONTRACT_BLOCK.replace("NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION", "")
      ).valid
    ).toBe(false);
  });

  it("emits S.E.33 frame, renders Master Export Section 18, and passes 8/8 self-tests", () => {
    const l0 = createInitialMamDeLedger();
    const frame = buildMamDeSe33Frame(l0, 99001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "mam_de",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 88,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.98,
      mamDeCore: {
        coreId: MAM_DE_CORE_SPEC.coreId,
        mode: MAM_DE_CORE_SPEC.mode,
        formula: MAM_DE_CORE_SPEC.formula,
        totalEntries: l0.length,
        latestRecordId: l0[0].record.recordId,
        latestMdeiRest: l0[0].record.phases[0].normalized.mdei,
        latestMdeiWorkload: l0[0].record.phases[1].normalized.mdei,
        latestMdeiRecovery: l0[0].record.phases[2].normalized.mdei,
        holdCount: 0,
        headHash: l0[0].entryHash,
        valid: true,
      },
    });
    expect(md).toContain("[18. N001-MAM-DE-CORE (ER-MITO BIOENERGETIC CONTRACT)]");
    expect(md).toContain("MDEI=(SD*SA*SC*SP)^(1/4)");
    expect(md).toContain("NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllMamDeSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
  });
});
