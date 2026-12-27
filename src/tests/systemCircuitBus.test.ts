import { describe, expect, it } from "vitest";
import {
  appendCircuitBusEntry,
  buildBusBBridgeReport,
  buildCircuitBusSe33Frame,
  createInitialCircuitBusLedger,
  deriveSpectralFromEnergy,
  runAllCircuitBusSelfTests,
  runUnifiedSystemCircuit,
  SYSTEM_CIRCUIT_BUS_GOVERNANCE,
  verifyCircuitBusLedger,
} from "../utils/systemCircuitBus";
import { evaluateCellularEnergyResponse, SCENARIO_PRESETS } from "../utils/cellularEnergyStress";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 45 — Unified System Circuit Bus (M40-M44)", () => {
  it("connects BUS A (M40 -> M42 -> M43) dynamically with non-clinical simulation coupling", () => {
    const homeo = runUnifiedSystemCircuit({ scenarioId: "HOMEOSTASIS", feedbackPhase: 0 });
    const ferro = runUnifiedSystemCircuit({ scenarioId: "FERROPTOSIS_CASCADE", feedbackPhase: 0 });

    expect(homeo.connectedNodeCount).toBe(6);
    expect(homeo.domainIsolationOk).toBe(true);
    expect(homeo.busA.coupledSignalSDb).toHaveLength(9);
    expect(homeo.busA.coupledSignalNDb).toHaveLength(9);
    expect(homeo.busA.energyEval.outcome.state).toBe("HOMEOSTASIS");
    expect(ferro.busA.energyEval.outcome.state).toBe("FERROPTOSIS");

    // Verify feedback phase shifts spectral outputs smoothly
    const evalMod = evaluateCellularEnergyResponse(SCENARIO_PRESETS.MODERATE_ENERGY_STRESS.input);
    const p0 = deriveSpectralFromEnergy(evalMod, 0);
    const pQuarter = deriveSpectralFromEnergy(evalMod, 0.25);
    expect(pQuarter.feedbackDeltaDb).toBeGreaterThan(p0.feedbackDeltaDb);
    expect(ferro.busA.circuitSim.cybernetic.isolineNPoints).not.toBe(
      homeo.busA.circuitSim.cybernetic.isolineNPoints
    );
  });

  it("bridges BUS B (M41 REV=V2 <-> M44 AArch64) with zero fabricated verification upgrades", () => {
    const busB = buildBusBBridgeReport();
    expect(busB.graphNodesCount).toBe(11);
    expect(busB.graphEdgesCount).toBe(10);
    expect(busB.stellaEntitiesCount).toBe(7);
    expect(busB.stellaRelationsCount).toBe(6);

    expect(busB.matchedBridges).toHaveLength(3);
    expect(busB.matchedBridges.map((b) => `${b.graphNodeId}:${b.stellaCode}`)).toEqual([
      "H:E01",
      "I:E02",
      "G:E03",
    ]);
    expect(busB.stellaOnlyEntities).toHaveLength(4);
    expect(busB.graphOnlyNodeIds).toHaveLength(8);
    expect(busB.stellaVerifiedCount).toBe(0);
    expect(busB.stellaPendingCount).toBe(6);
    expect(busB.noFabricatedUpgradeVerified).toBe(true);
    expect(SYSTEM_CIRCUIT_BUS_GOVERNANCE.domainIsolation).toBe(
      "BUS_A_STRICTLY_ISOLATED_FROM_BUS_B"
    );
  });

  it("maintains append-only SHA-256 ledger, emits valid S.E.33 frame, updates Export Section [41], and passes 6/6 self-tests", () => {
    const l0 = createInitialCircuitBusLedger();
    expect(verifyCircuitBusLedger(l0).valid).toBe(true);

    const dup = appendCircuitBusEntry(l0, {
      category: "BUS_INIT",
      targetRef: "M40..M44+CORE",
      dedupKey: "SYSTEM_CIRCUIT_BUS:INIT_M40_M44_V1",
      summary: "Duplicate test",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const st = runUnifiedSystemCircuit();
    const frame = buildCircuitBusSe33Frame(l0, st, 10001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "system_circuit_bus",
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
      "[41. NS-TC-000001 UNIFIED SYSTEM CIRCUIT BUS (M40-M44 INTERCONNECT)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    const selfTests = runAllCircuitBusSelfTests();
    expect(selfTests.allPassed).toBe(true);
    expect(selfTests.passedCount).toBe(6);
  });
});
