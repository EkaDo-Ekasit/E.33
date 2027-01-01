import { describe, expect, it } from "vitest";
import {
  appendIcbLedgerEntry,
  buildIntegratedCircuitSe33Frame,
  buildTraitGenome,
  CIRCUIT_TRAIT_NAMES,
  computeExpressionAtpCost,
  computeTraitFactors,
  createInitialIcbLedger,
  evaluateCircuit,
  INTEGRATED_CIRCUIT_GOVERNANCE,
  mutateTraitGenome,
  runAllIcbSelfTests,
  runIntegratedCircuitEvolution,
  summarizeIcbForExport,
  verifyIcbLedger,
} from "../utils/integratedBioCircuit";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 60 — Integrated Closed-Loop Bio-Feedback Circuit", () => {
  it("computes abstract numeric trait factors, expression ATP cost, and deterministic mutations", () => {
    const { genome: g1 } = buildTraitGenome(60, 0.08, 42);
    const { genome: g2 } = buildTraitGenome(60, 0.08, 42);
    expect(g1).toEqual(g2);

    const factors = computeTraitFactors(g1);
    for (const trait of CIRCUIT_TRAIT_NAMES) {
      expect(factors[trait]).toBeGreaterThanOrEqual(0.05);
      expect(factors[trait]).toBeLessThanOrEqual(1);
    }

    const exprCost = computeExpressionAtpCost(g1);
    expect(exprCost).toBeGreaterThan(0);

    const perfect = buildTraitGenome(60, 0, 7).genome;
    const pFactors = computeTraitFactors(perfect);
    expect(pFactors.ATP_SYNTHASE).toBe(1);
    expect(pFactors.MYOSIN).toBe(1);

    let seedState = 123;
    const rng = () => {
      seedState = (seedState * 1664525 + 1013904223) >>> 0;
      return seedState / 4294967296;
    };
    const mutated = mutateTraitGenome(perfect, 0.1, rng);
    expect(mutated.mutations).toBeGreaterThan(0);
    const mFactors = computeTraitFactors(mutated.daughter);
    expect(mFactors.ATP_SYNTHASE).toBeLessThanOrEqual(1);
  });

  it("evaluates coupled Energy -> Control -> Movement loop and runs deterministic evolution", () => {
    const { genome } = buildTraitGenome(60, 0.06, 7);
    const evalRes = evaluateCircuit(genome, 1e9, { mode: "sympathetic" });
    expect(Number.isFinite(evalRes.meanForce)).toBe(true);
    expect(Number.isFinite(evalRes.poolEnd)).toBe(true);
    expect(evalRes.atpProduced).toBeGreaterThan(0);
    expect(evalRes.factors.ATP_SYNTHASE).toBeGreaterThan(0);
    expect(evalRes.factors.MYOSIN).toBeGreaterThan(0);

    const runA = runIntegratedCircuitEvolution({
      seed: 11,
      epochs: 6,
      damage: 0.1,
      mutationRate: 0.03,
    });
    const runB = runIntegratedCircuitEvolution({
      seed: 11,
      epochs: 6,
      damage: 0.1,
      mutationRate: 0.03,
    });
    expect(runA.finalMeanForce).toBe(runB.finalMeanForce);
    expect(runA.finalFactors).toEqual(runB.finalFactors);
    expect(runA.history).toHaveLength(6);
    expect(Number.isFinite(runA.finalMeanForce)).toBe(true);
    expect(runA.finalMeanForce).toBeGreaterThanOrEqual(runA.baseline.meanForce);
  });

  it("emits valid S.E.33 frame, enforces ledger dedup, exports Section [56]/[57], and passes 6/6 self-tests", () => {
    const run = runIntegratedCircuitEvolution({
      seed: 7,
      epochs: 4,
      damage: 0.06,
      mutationRate: 0.02,
    });
    const { frame } = buildIntegratedCircuitSe33Frame(run, 99100n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialIcbLedger();
    expect(verifyIcbLedger(l0).valid).toBe(true);
    const dup = appendIcbLedgerEntry(l0, {
      category: "ICB_INIT",
      targetRef: INTEGRATED_CIRCUIT_GOVERNANCE.moduleId,
      dedupKey: "ICB:GENESIS_V1",
      summary: "duplicate",
    });
    expect(dup.duplicateBlocked).toBe(true);

    const summary = summarizeIcbForExport(run, l0);
    const md = generateMasterExportMarkdown({
      activeMainTab: "integrated_bio_circuit",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
      integratedBioCircuit: summary,
    });
    expect(md).toContain("[56. NS-TC-000001 INTEGRATED BIO-FEEDBACK CIRCUIT]");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllIcbSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(6);
    expect(report.totalCount).toBe(6);
  });
});
