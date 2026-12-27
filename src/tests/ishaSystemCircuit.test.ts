import { describe, expect, it } from "vitest";
import {
  analogTriggerSensor,
  appendCircuitEntry,
  buildCircuitSe33Frame,
  buildCircuitStageTraces,
  CIRCUIT_ORGAN_BANDS,
  computeCompositeInvertedWave,
  createInitialCircuitLedger,
  dbToPointsCircuit,
  DEFAULT_SIGNAL_N_DB,
  DEFAULT_SIGNAL_S_DB,
  digitalTriggerSensor,
  ISHA_CIRCUIT_GOVERNANCE,
  processCyberneticSignals,
  reprinterCircuit,
  runAllCircuitSelfTests,
  runFullCircuitSimulation,
  verifyCircuitLedger,
} from "../utils/ishaSystemCircuit";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 43 — ISHA Biophilia System Circuit Simulation", () => {
  it("models digital trigger (100 pts) and analog pn-junction tanh*1.2 stage with clamped dB->Points scaling", () => {
    expect(ISHA_CIRCUIT_GOVERNANCE.hardwareConnected).toBe(false);
    expect(ISHA_CIRCUIT_GOVERNANCE.clinicalValidation).toBe("NOT_ESTABLISHED");
    expect(CIRCUIT_ORGAN_BANDS).toHaveLength(9);

    const pulse = digitalTriggerSensor(8.2, 100);
    const amp = analogTriggerSensor(pulse);
    expect(pulse).toHaveLength(100);
    expect(amp).toHaveLength(100);
    expect(Math.max(...amp.map((v) => Math.abs(v)))).toBeLessThanOrEqual(1.2);

    expect(dbToPointsCircuit(-5)).toBe(0);
    expect(dbToPointsCircuit(130)).toBe(3.3);
    expect(dbToPointsCircuit(300)).toBe(6.6);
  });

  it("matches default Python S/N dB example (S=4.315, N=3.85, gap=0.465, Catabolic, functional=true) and detects >6.5 limit", () => {
    const res = processCyberneticSignals(DEFAULT_SIGNAL_S_DB, DEFAULT_SIGNAL_N_DB);
    expect(res.isolineSPoints).toBe(4.315);
    expect(res.isolineNPoints).toBe(3.85);
    expect(res.intervalPoints).toBe(0.465);
    expect(res.compensationCode).toBe("DECOMPENSATED");
    expect(res.processCode).toBe("CATABOLIC");
    expect(res.systemFunctional).toBe(true);

    const over = processCyberneticSignals(DEFAULT_SIGNAL_S_DB, [
      100, 120, 140, 160, 180, 200, 220, 240, 260,
    ]);
    expect(over.systemFunctional).toBe(false);
  });

  it("handles Reprinter 180-deg inversion, carrier validation (Sugar/Water fallback), and max 5 frequency limit", () => {
    const rep = reprinterCircuit(DEFAULT_SIGNAL_N_DB, "Sugar", 5);
    expect(rep.carrier).toBe("Sugar");
    expect(rep.maxAllowedFrequencies).toBe(5);
    expect(rep.invertedWaveformPreview).toEqual([-70, -95, -120, -145, -165]);

    const fallback = reprinterCircuit(DEFAULT_SIGNAL_N_DB, "Unknown", 5);
    expect(fallback.carrier).toBe("Water");

    // Test adjustable analog gain, composite Reprinter wave cap, and 5-stage trace
    const gainSim = runFullCircuitSimulation({ analogGain: 2.0, targetFreqHz: 5.8 });
    expect(gainSim.analogGain).toBe(2.0);
    expect(gainSim.analogPeak).toBeGreaterThan(1.2);
    expect(gainSim.analogPeak).toBeLessThanOrEqual(2.0);

    const comp = computeCompositeInvertedWave([1.8, 2.6, 3.4, 4.2, 4.9, 5.8], 5, 96);
    expect(comp.activeFreqs).toHaveLength(5);
    expect(comp.sourceWave).toHaveLength(96);
    expect(comp.maxResidual).toBe(0);

    const traces = buildCircuitStageTraces(gainSim, comp.activeFreqs);
    expect(traces).toHaveLength(5);
    expect(traces.map((t) => t.stage)).toEqual([1, 2, 3, 4, 5]);
  });

  it("enforces SHA-256 ledger dup guard, emits valid S.E.33 frame, updates Export Section [39], and passes 6/6 self-tests", () => {
    const sim = runFullCircuitSimulation({});
    const l0 = createInitialCircuitLedger();
    expect(verifyCircuitLedger(l0).valid).toBe(true);

    const dup = appendCircuitEntry(l0, {
      category: "CIRCUIT_INIT",
      inductorMode: "ALPHA_RHYTHM",
      carrier: "Sugar",
      processCode: "CATABOLIC",
      dedupKey: "ISHA_CIRCUIT:INIT_ALPHA_8.2HZ_SUGAR",
      summary: "Duplicate init",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const frame = buildCircuitSe33Frame(sim, l0, 9996n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "isha_system_circuit",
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
      "[39. NS-TC-000001 ISHA BIOPHILIA SYSTEM CIRCUIT SIMULATION (5-STAGE)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllCircuitSelfTests().allPassed).toBe(true);
  });
});
