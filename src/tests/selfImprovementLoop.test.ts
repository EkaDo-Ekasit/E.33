import { describe, expect, it } from "vitest";
import {
  appendEvolutionEntry,
  buildEvolutionSe33Frame,
  buildRegressionProbeCandidate,
  createInitialEvolutionLedger,
  decideCandidateOutcome,
  DEFAULT_EVOLUTION_PARAMS,
  evaluateEvolutionParams,
  proposeCandidateMutation,
  runAllEvolutionSelfTests,
  SELF_IMPROVEMENT_GOVERNANCE,
  verifyEvolutionLedger,
} from "../utils/selfImprovementLoop";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 46 — Closed-Loop Self-Improvement Circuit", () => {
  it("evaluates fitness breakdown and proposes a bounded BUS A improvement over baseline", () => {
    const base = evaluateEvolutionParams(DEFAULT_EVOLUTION_PARAMS);
    expect(base.fitness.totalScore).toBeGreaterThanOrEqual(0);
    expect(base.fitness.totalScore).toBeLessThanOrEqual(100);
    expect(base.fitness.domainIsolationScore).toBe(100);

    const cand = proposeCandidateMutation(DEFAULT_EVOLUTION_PARAMS, 1);
    expect(cand.passesNonRegression).toBe(true);
    expect(cand.deltaScore).toBeGreaterThan(0);
    expect(cand.candidateFitness.effectiveIntervalPts).toBeLessThan(
      base.fitness.effectiveIntervalPts
    );
    expect(cand.passesGovernanceLock).toBe(true);
  });

  it("blocks regressing candidates and keeps BUS B strictly immutable", () => {
    const regProbe = buildRegressionProbeCandidate(DEFAULT_EVOLUTION_PARAMS, 2);
    expect(regProbe.passesNonRegression).toBe(false);

    const outcome = decideCandidateOutcome(regProbe, DEFAULT_EVOLUTION_PARAMS);
    expect(outcome.decision).toBe("REJECTED_REGRESSION");
    expect(outcome.nextParams.feedbackBiasDb).toBe(
      DEFAULT_EVOLUTION_PARAMS.feedbackBiasDb
    );

    expect(SELF_IMPROVEMENT_GOVERNANCE.busBImmutable).toBe(true);
    expect(SELF_IMPROVEMENT_GOVERNANCE.autoMerge).toBe(false);
    expect(SELF_IMPROVEMENT_GOVERNANCE.autoDeploy).toBe(false);
    expect(SELF_IMPROVEMENT_GOVERNANCE.autoVerifyEvidence).toBe(false);
    expect(regProbe.busState.busB.stellaVerifiedCount).toBe(0);
    expect(regProbe.busState.busB.stellaPendingCount).toBe(6);
  });

  it("maintains append-only SHA-256 ledger, emits valid S.E.33 frame, updates Export Section [42], and passes 6/6 self-tests", () => {
    const l0 = createInitialEvolutionLedger();
    expect(verifyEvolutionLedger(l0).valid).toBe(true);

    const dup = appendEvolutionEntry(l0, {
      generation: 0,
      category: "EVO_INIT",
      decision: "BASELINE",
      fitnessScore: l0[0].fitnessScore,
      deltaScore: 0,
      intervalPts: l0[0].intervalPts,
      dedupKey: "SELF_IMPROVEMENT_LOOP:INIT_GEN0_V1",
      summary: "Duplicate test",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const frame = buildEvolutionSe33Frame(l0, DEFAULT_EVOLUTION_PARAMS, 0, 10002n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "self_improvement_loop",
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
      "[42. NS-TC-000001 SELF-IMPROVEMENT CLOSED-LOOP ENGINE (EVO)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    const st = runAllEvolutionSelfTests();
    expect(st.allPassed).toBe(true);
    expect(st.passedCount).toBe(6);
  });
});
