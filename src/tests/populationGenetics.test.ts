import { describe, it, expect } from "vitest";
import {
  GENESIS_HASH,
  computeGenotypeFrequencies,
  simulatePopulationGenerations,
  createBioAuditEntry,
  verifyBioAuditChain,
  computeMortonCrowMuller,
  computeLangmuirOccupancy,
  computeAnalyticalSixSigma,
} from "../utils/populationGenetics";

describe("Population Genetics & Bio-Audit Engine", () => {
  it("computes exact Hardy-Weinberg vs Full-Sib Inbreeding (q=0.05, p=0.95, F=0.25)", () => {
    const res = computeGenotypeFrequencies(0.05, 0.25);

    expect(res.p).toBeCloseTo(0.95, 10);
    expect(res.q).toBeCloseTo(0.05, 10);
    expect(res.hweAA).toBeCloseTo(0.9025, 6);
    expect(res.hweAa).toBeCloseTo(0.095, 6);
    expect(res.hweaa).toBeCloseTo(0.0025, 6);

    // Wright's inbreeding genotype frequencies
    expect(res.inbredAA).toBeCloseTo(0.914375, 6);
    expect(res.inbredAa).toBeCloseTo(0.07125, 6);
    expect(res.inbredaa).toBeCloseTo(0.014375, 6);
    expect(res.inbredAA + res.inbredAa + res.inbredaa).toBeCloseTo(1.0, 10);
    expect(res.relativeRiskaa).toBeCloseTo(5.75, 6);
  });

  it("computes Morton-Crow-Muller survival, Langmuir occupancy, and Analytical Six Sigma benchmarks", () => {
    const mcm = computeMortonCrowMuller(0.25, 0.021, 0.485);
    expect(mcm.survivalPct).toBeCloseTo(86.7404, 2);

    const langmuir = computeLangmuirOccupancy(1e-9, 1.15e-11, 37.0);
    expect(langmuir.thetaPct).toBeCloseTo(98.863, 3);

    const sigma = computeAnalyticalSixSigma(10.0, 1.2, 1.4);
    expect(sigma.sigmaMetric).toBeCloseTo(6.2857, 3);
    expect(sigma.tier).toBe("World Class (≥6σ)");
  });

  it("purges deleterious recessive allele over generations under selection", () => {
    const steps = simulatePopulationGenerations({
      initialQ: 0.05,
      inbreedingF: 0.25,
      selectionS: 1.0,
      dominanceH: 0.0,
      effectivePopSize: 200,
      includeDrift: false,
      mutationRateMu: 0,
      generations: 20,
    });

    expect(steps).toHaveLength(21);
    expect(steps[0].q).toBeCloseTo(0.05, 6);
    expect(steps[20].q).toBeLessThan(steps[0].q);
    expect(steps[20].freqaa).toBeLessThan(steps[0].freqaa);
  });

  it("maintains append-only SHA-256 ledger integrity and detects tampering", async () => {
    const baseParams = {
      initialQ: 0.05,
      inbreedingF: 0.25,
      selectionS: 0.8,
      dominanceH: 0.05,
      effectivePopSize: 100,
      includeDrift: true,
      mutationRateMu: 1e-5,
      generations: 10,
    };
    const baseline = computeGenotypeFrequencies(0.05, 0.25);
    const steps = simulatePopulationGenerations(baseParams);

    const e1 = await createBioAuditEntry(1, GENESIS_HASH, {
      auditTag: "Benchmark Run 1",
      recordedAt: "2026-11-15T00:00:00.000Z",
      params: baseParams,
      baseline,
      finalGeneration: steps[steps.length - 1],
    });

    const e2 = await createBioAuditEntry(2, e1.recordHash, {
      auditTag: "Benchmark Run 2",
      recordedAt: "2026-11-15T00:01:00.000Z",
      params: { ...baseParams, inbreedingF: 0.125 },
      baseline: computeGenotypeFrequencies(0.05, 0.125),
      finalGeneration: steps[steps.length - 1],
    });

    const ok = await verifyBioAuditChain([e1, e2]);
    expect(ok.isValid).toBe(true);
    expect(ok.verifiedCount).toBe(2);

    // Tamper with payload of e1
    const tamperedE1 = {
      ...e1,
      payload: { ...e1.payload, auditTag: "Tampered" },
    };
    const bad = await verifyBioAuditChain([tamperedE1, e2]);
    expect(bad.isValid).toBe(false);
    expect(bad.brokenAtSeq).toBe(1);
  });
});
