import { describe, expect, it } from "vitest";
import {
  appendBioenergeticsLedgerEntry,
  BIOENERGETICS_GOVERNANCE,
  BioenergeticsPlugin,
  buildBioenergeticsSe33Frame,
  createInitialBioenergeticsLedger,
  EnergyLayer,
  MUSCLE_CROSS_BRIDGE_STAGES,
  MuscleModel,
  NeuronModel,
  runAllBioenergeticsSelfTests,
  runAutonomicModeSweep,
  summarizeBioenergeticsForExport,
  verifyBioenergeticsLedger,
} from "../utils/bioenergeticsLayers";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 59 — Bioenergetics 3-Layer Simulation", () => {
  it("matches ETC glucose stoichiometry and O2-limited throttling", () => {
    const energy = new EnergyLayer();
    const g1 = energy.glucose(1);
    expect(g1.hPumped).toBe(112);
    expect(g1.o2Used).toBe(6);
    expect(g1.h2o).toBe(12);
    expect(g1.atp).toBe(32);
    expect(g1.o2Limited).toBe(false);

    const limited = energy.glucose(1, 3);
    expect(limited.o2Limited).toBe(true);
    expect(limited.o2Used).toBe(3);
    expect(limited.hPumped).toBe(56);
    expect(limited.atp).toBe(18);
  });

  it("simulates Hodgkin-Huxley firing modes, Na+/K+-ATPase cost, and Hill cross-bridge clamping", () => {
    const rest = new NeuronModel().run(200, 10, "rest");
    const symp = new NeuronModel().run(200, 10, "sympathetic");
    expect(rest.nSpikes).toBe(0);
    expect(symp.nSpikes).toBeGreaterThanOrEqual(5);
    expect(symp.vPeak).toBeGreaterThan(20);
    expect(symp.atpPump).toBeCloseTo(symp.naIons / 3, 2);

    expect(MUSCLE_CROSS_BRIDGE_STAGES).toHaveLength(6);
    const starved = new MuscleModel().step(1, 1, 0);
    const fed = new MuscleModel().step(1, 1, 1e9);
    expect(starved.force).toBe(0);
    expect(starved.atpUsed).toBe(0);
    expect(fed.force).toBeGreaterThan(0.5);
    expect(fed.atpUsed).toBeGreaterThan(0);

    const sweep = runAutonomicModeSweep({ durationMs: 200 });
    expect(sweep.map((s) => s.mode)).toEqual(["rest", "parasympathetic", "sympathetic"]);
    expect(sweep[2].peakForce).toBeGreaterThan(sweep[0].peakForce);
  });

  it("supports plugin host invoke(), emits valid S.E.33 frame, enforces ledger dedup, exports Section [55]/[56], and passes 6/6 self-tests", () => {
    const emitted: string[] = [];
    const plugin = new BioenergeticsPlugin();
    plugin.connect({ emit: (ev) => emitted.push(ev) });

    const r = plugin.invoke("energy", { glucose: 1 });
    expect(r.ok).toBe(true);
    expect(emitted).toContain("bioenergetics.energy");
    expect(plugin.invoke("unknown_cmd").ok).toBe(false);

    const run = plugin.run({ mode: "sympathetic", durationMs: 200 });
    const { frame } = buildBioenergeticsSe33Frame(run, 99001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialBioenergeticsLedger();
    expect(verifyBioenergeticsLedger(l0).valid).toBe(true);
    const dup = appendBioenergeticsLedgerEntry(l0, {
      category: "BIO_INIT",
      targetRef: BIOENERGETICS_GOVERNANCE.moduleId,
      dedupKey: "BIOENERGETICS:GENESIS_V1",
      summary: "dup",
    });
    expect(dup.duplicateBlocked).toBe(true);

    const summary = summarizeBioenergeticsForExport(run, l0, 1);
    const md = generateMasterExportMarkdown({
      activeMainTab: "bioenergetics_layers",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
      bioenergeticsLayers: summary,
    });
    expect(md).toContain("[55. NS-TC-000001 BIOENERGETICS 3-LAYER SIMULATION]");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllBioenergeticsSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(6);
    expect(report.totalCount).toBe(6);
  });
});
