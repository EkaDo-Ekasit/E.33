import { describe, expect, it } from "vitest";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";
import {
  appendSyntheticLineageEntry,
  applyDrugToSystem,
  buildSyntheticLineageSe33Frame,
  copySyntheticVesicle,
  createInitialSyntheticLineageLedger,
  createSyntheticCancerSystem,
  createSyntheticVesicle,
  DEFAULT_SYNTHETIC_CONFIG,
  loadSystemIntoVesicle,
  releaseSyntheticVesicle,
  removeDrugFromSystem,
  runAllSyntheticLineageSelfTests,
  runReferenceThreePhaseProtocol,
  stepSyntheticCancerSystem,
  summarizeSyntheticCancerSystem,
  SYNTHETIC_SIM_GOVERNANCE,
  verifySyntheticLineageLedger,
} from "../utils/syntheticLineageSim";

describe("NS-TC-000001 / Module 38 — Synthetic Cellular Lineage & Vesicle Snapshot Sim", () => {
  it("initializes origin cell at grid center and executes deterministic 3-phase protocol (seed=12)", () => {
    const sys = createSyntheticCancerSystem(DEFAULT_SYNTHETIC_CONFIG, 1);
    expect(sys.cells).toHaveLength(1);
    expect(sys.cells[0].pos).toEqual([11, 11]);
    expect(sys.lineageTree[1]).toBeNull();
    expect(SYNTHETIC_SIM_GOVERNANCE.masterTimeCellCount).toBe(1);

    const runA = runReferenceThreePhaseProtocol(12);
    const runB = runReferenceThreePhaseProtocol(12);
    expect(runA.phase3Recovery).toEqual(runB.phase3Recovery);
    expect(runA.phase3Recovery.generation).toBe(30);
    expect(runA.phase3Recovery.totalCells).toBeGreaterThan(0);
    expect(runA.phase3Recovery.uniqueLineages).toBeGreaterThanOrEqual(2);
    expect(runA.finalState.history).toHaveLength(31);
    expect(runA.phase3Recovery.totalCells).toBeLessThanOrEqual(
      DEFAULT_SYNTHETIC_CONFIG.maxCells
    );
  });

  it("clamps drug concentration to [0.0, 2.5], resets cleanly, and stops at maxCells cap", () => {
    let sys = createSyntheticCancerSystem({ gridSize: 20, maxCells: 1, seed: 9 }, 1);
    const stepRes = stepSyntheticCancerSystem(sys);
    expect(stepRes.stepped).toBe(false);

    sys = applyDrugToSystem(sys, 5.0);
    expect(sys.drugConcentration).toBe(2.5);
    sys = removeDrugFromSystem(sys);
    expect(sys.drugConcentration).toBe(0.0);
    expect(summarizeSyntheticCancerSystem(sys).totalCells).toBe(1);
  });

  it("supports SyntheticVesicle load_system, copy_self deep isolation, and release cargo clearing", () => {
    const proto = runReferenceThreePhaseProtocol(12);
    const vLoaded = proto.vesicle;
    expect(vLoaded.metadata?.generation).toBe(30);
    expect(vLoaded.metadata?.snapshotSha256).toHaveLength(64);
    expect(vLoaded.cargoCells.length).toBeGreaterThan(0);
    expect(vLoaded.cargoCells.length).toBeLessThanOrEqual(32);

    const vClone = copySyntheticVesicle(vLoaded);
    expect(vClone.cargoCells).toHaveLength(vLoaded.cargoCells.length);

    const released = releaseSyntheticVesicle(vLoaded);
    expect(released.clearedVesicle.cargoCells).toHaveLength(0);
    expect(vClone.cargoCells.length).toBe(released.releasedCells.length);
    expect(released.system?.generation).toBe(30);
  });

  it("maintains append-only SHA-256 ledger, emits S.E.33 frame, updates Master Export Section 34, and passes 6/6 self-tests", () => {
    const proto = runReferenceThreePhaseProtocol(12);
    const l0 = createInitialSyntheticLineageLedger();
    expect(verifySyntheticLineageLedger(l0).valid).toBe(true);

    const dup = appendSyntheticLineageEntry(l0, {
      category: "SIM_INIT",
      dedupKey: "SYNTH_LINEAGE:SEED42_PROTOCOL_INIT",
      summary: "Duplicate init",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const added = appendSyntheticLineageEntry(l0, {
      category: "VESICLE_PACK",
      dedupKey: "SYNTH_LINEAGE:TEST_PACK_01",
      summary: "Packed deterministic seed=42 state",
    });
    expect(added.appended).toBe(true);
    expect(verifySyntheticLineageLedger(added.ledger).valid).toBe(true);

    const frame = buildSyntheticLineageSe33Frame(proto.finalState, added.ledger, 9952n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "synthetic_lineage_sim",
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
      "[34. NS-TC-000001 SYNTHETIC LINEAGE & VESICLE SNAPSHOT SIM (DIGITAL_SIMULATION_ONLY)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllSyntheticLineageSelfTests().allPassed).toBe(true);
  });
});
