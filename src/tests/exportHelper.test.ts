import { describe, expect, it } from "vitest";
import { createSampleFrames } from "../utils/se33Protocol";
import {
  computeAnalyticalSixSigma,
  computeGenotypeFrequencies,
  GENESIS_HASH,
} from "../utils/populationGenetics";
import { fnv1a64Hex, generateMasterExportMarkdown } from "../utils/exportHelper";

describe("exportHelper & 1-COPY-BOX MASTER v16.0", () => {
  it("computes exact 64-bit FNV-1a parity for PEANYA", () => {
    expect(fnv1a64Hex("PEANYA")).toBe("cfa279648f797bf3");
  });

  it("computes QGI alongside Six Sigma metric", () => {
    const res = computeAnalyticalSixSigma(10.0, 1.2, 1.4);
    expect(res.sigmaMetric).toBeCloseTo(6.285714, 4);
    expect(res.qgi).toBeCloseTo(0.571428, 4);
    expect(res.tier).toBe("World Class (≥6σ)");
  });

  it("generates complete 1-COPY-BOX MASTER v16.0 Markdown with runtime state and audit records", () => {
    const frames = createSampleFrames();
    const baseline = computeGenotypeFrequencies(0.05, 0.25);

    const md = generateMasterExportMarkdown({
      activeMainTab: "genetics",
      isStreaming: true,
      streamRateHz: 2,
      frames,
      heartRateHistory: [
        {
          bpm: 72,
          timestamp: "22:45:00",
          note: "5-chamber cardiac resonance",
          bioResonance: 11.675,
        },
      ],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 210,
      integrityPercentage: "83.3",
      avgResonanceIndex: 0.942,
      exportedAt: "2026-11-16T14:00:00.000Z",
      snapshots: [
        {
          id: "snap-1",
          name: "Baseline Resting Capture",
          timestamp: "2026-11-16T13:55:00.000Z",
          entryCount: 4,
        },
      ],
      geneticsLedger: [
        {
          seq: 1,
          recordId: "BIO-AUDIT-0001",
          payload: {
            auditTag: "BIO-QUANTUM_GENETICS_AUDIT",
            recordedAt: "2026-11-16T13:50:00.000Z",
            params: {
              initialQ: 0.05,
              inbreedingF: 0.25,
              selectionS: 0.2,
              dominanceH: 0.1,
              effectivePopSize: 120,
              includeDrift: false,
              mutationRateMu: 0.0001,
              generations: 25,
            },
            baseline,
            finalGeneration: {
              generation: 25,
              p: 0.96,
              q: 0.04,
              effectiveF: 0.25,
              driftF: 0,
              hweAA: 0.9216,
              hweAa: 0.0768,
              hweaa: 0.0016,
              freqAA: 0.9408,
              freqAa: 0.0576,
              freqaa: 0.0112,
              meanFitness: 0.996,
              geneticLoad: 0.004,
              hweLoad: 0.001,
              excessLoad: 0.003,
              affectedPer10k: 112,
              heterozygosityRetentionPct: 75,
            },
          },
          prevHash: GENESIS_HASH,
          recordHash: "a".repeat(64),
        },
      ],
    });

    expect(md).toContain("# EKADONIS × PEANYA — Global Consolidated Export (1-COPY-BOX MASTER v16.0)");
    expect(md).toContain("FNV-1a-64(\"PEANYA\") = cfa279648f797bf3");
    expect(md).toContain("Morse(\"PEANYA\") = .--. . .- -. -.-- .-");
    expect(md).toContain("Active Module Tab : genetics | Stream=ONLINE (2 Hz)");
    expect(md).toContain("72 BPM (1.20 BPS | 833 ms R-R)");
    expect(md).toContain("Baseline Resting Capture");
    expect(md).toContain("BIO-AUDIT-0001");
    expect(md).toContain("P(aa)=1.4375%");
    expect(md).toContain("Sigma=6.2857σ");
    expect(md).toContain("QGI=0.5714 (IMPRECISION_DOMINANT)");
    expect(md).toContain("STATE: S_26 CONSOLIDATION LOCKED");
    expect(md).toContain("## Runtime Summary Table");
  });

  it("handles empty frames, heart rate logs, snapshots, and ledger safely", () => {
    const md = generateMasterExportMarkdown({
      activeMainTab: "plasma",
      isStreaming: false,
      streamRateHz: 1,
      frames: [],
      heartRateHistory: [],
      bpmThresholdBounds: { low: 45, high: 130 },
      hrUnit: "MS_INTERVAL",
      avgLatencyNs: 0,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.72,
      snapshots: [],
      geneticsLedger: [],
      exportedAt: "2026-11-16T14:05:00.000Z",
    });

    expect(md).toContain("ADAPTATION_REQUIRED (<0.85)");
    expect(md).toContain("(No live heart rate entries recorded in session)");
    expect(md).toContain("No saved Bio-Telemetry localStorage snapshots");
    expect(md).toContain("No committed Bio-Audit genetics entries in append-only ledger");
    expect(md).toContain("No S.E.33 binary frames currently buffered");
  });
});
