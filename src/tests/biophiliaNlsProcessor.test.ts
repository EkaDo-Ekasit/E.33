import { describe, expect, it } from "vitest";
import {
  analyzeNlsEntropy,
  appendBiophiliaEntry,
  BIOPHILIA_NLS_GOVERNANCE,
  buildBiophiliaSe33Frame,
  buildSampleWaveformPair,
  createInitialBiophiliaLedger,
  dbToPoints,
  generatePhaseInvertedWaveform,
  NLS_FREQUENCY_BANDS,
  NLS_PRESETS,
  pointsToDb,
  runAllBiophiliaSelfTests,
  verifyBiophiliaLedger,
} from "../utils/biophiliaNlsProcessor";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 42 — Biophilia NLS Spectral & Phase-Inversion Simulator", () => {
  it("preserves all 9 frequency bands (1.8..8.2 Hz) and linear dB <-> Points conversions", () => {
    expect(BIOPHILIA_NLS_GOVERNANCE.mode).toBe("DIGITAL_SIMULATION_ONLY");
    expect(BIOPHILIA_NLS_GOVERNANCE.clinicalValidation).toBe("NOT_ESTABLISHED");
    expect(NLS_FREQUENCY_BANDS).toHaveLength(9);
    expect(NLS_FREQUENCY_BANDS[0].freqHz).toBe(1.8);
    expect(NLS_FREQUENCY_BANDS[8].freqHz).toBe(8.2);

    expect(dbToPoints(0)).toBe(0);
    expect(dbToPoints(130)).toBe(3.3);
    expect(dbToPoints(260)).toBe(6.6);
    expect(pointsToDb(3.3)).toBe(130);
  });

  it("matches exact Python example entropy output (Isoline S=3.8, N=4.367, Interval=0.567, Anabolic)", () => {
    const res = analyzeNlsEntropy(
      NLS_PRESETS.MANUAL_EXAMPLE.signalS,
      NLS_PRESETS.MANUAL_EXAMPLE.signalN
    );
    expect(res.isolineS).toBe(3.8);
    expect(res.isolineN).toBe(4.367);
    expect(res.interval).toBe(0.567);
    expect(res.compensationCode).toBe("DECOMPENSATED");
    expect(res.processCode).toBe("ANABOLIC");
    expect(res.processType).toBe("Anabolic Process (สภาวะเฉียบพลัน/ภูมิแพ้/อักเสบ)");
  });

  it("classifies Compensated (<0.25), Catabolic (N < S), Non-functional limit (>6.5), and 180-deg phase inversion", () => {
    const bal = analyzeNlsEntropy(
      NLS_PRESETS.BALANCED_COMPENSATED.signalS,
      NLS_PRESETS.BALANCED_COMPENSATED.signalN
    );
    expect(bal.compensationCode).toBe("COMPENSATED");
    expect(bal.processCode).toBe("NORMAL_BALANCED");

    const cat = analyzeNlsEntropy(
      NLS_PRESETS.CATABOLIC_CHRONIC.signalS,
      NLS_PRESETS.CATABOLIC_CHRONIC.signalN
    );
    expect(cat.compensationCode).toBe("DECOMPENSATED");
    expect(cat.processCode).toBe("CATABOLIC");
    expect(cat.processType).toBe("Catabolic Process (สภาวะเรื้อรัง/การดูดซับพลังงาน)");

    const lim = analyzeNlsEntropy(
      NLS_PRESETS.NON_FUNCTIONAL_LIMIT.signalS,
      NLS_PRESETS.NON_FUNCTIONAL_LIMIT.signalN
    );
    expect(lim.bandsAboveLimitCount).toBeGreaterThanOrEqual(4);

    const inv = generatePhaseInvertedWaveform([1.2, -0.5, 0, 2.35]);
    expect(inv).toEqual([-1.2, 0.5, 0, -2.35]);
    const pair = buildSampleWaveformPair(
      NLS_PRESETS.MANUAL_EXAMPLE.signalS,
      NLS_PRESETS.MANUAL_EXAMPLE.signalN
    );
    expect(pair.maxResidual).toBe(0);
  });

  it("enforces SHA-256 ledger dup guard, emits valid S.E.33 frame, updates Export Section [38], and passes 6/6 self-tests", () => {
    const ex = analyzeNlsEntropy(
      NLS_PRESETS.MANUAL_EXAMPLE.signalS,
      NLS_PRESETS.MANUAL_EXAMPLE.signalN
    );
    const l0 = createInitialBiophiliaLedger();
    expect(verifyBiophiliaLedger(l0).valid).toBe(true);

    const dup = appendBiophiliaEntry(l0, {
      category: "SIM_INIT",
      compensationCode: ex.compensationCode,
      processCode: ex.processCode,
      dedupKey: "BIOPHILIA_NLS:MANUAL_EXAMPLE_INIT",
      summary: "Duplicate init",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const frame = buildBiophiliaSe33Frame(ex, l0, 9992n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "biophilia_nls_sim",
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
      "[38. NS-TC-000001 BIOPHILIA NLS SPECTRAL & PHASE-INVERSION SIM]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllBiophiliaSelfTests().allPassed).toBe(true);
  });
});
