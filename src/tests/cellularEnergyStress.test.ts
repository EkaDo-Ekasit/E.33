import { describe, expect, it } from "vitest";
import {
  appendCellularEnergyEntry,
  buildCellularEnergySe33Frame,
  CELLULAR_ENERGY_GOVERNANCE,
  createInitialCellularEnergyLedger,
  evaluateCellularEnergyResponse,
  runAllCellularEnergyStressSelfTests,
  SCENARIO_PRESETS,
  simulateEnergyTrajectory,
  verifyCellularEnergyLedger,
} from "../utils/cellularEnergyStress";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 40 — Cellular Energy Sensing, Adaptation, Protection & Death Engine", () => {
  it("evaluates Homeostasis vs Energy/Hypoxia Sensing (AMPK, mTORC1 inhibition, HIF-1a) and Metabolic Adaptation", () => {
    const homeo = evaluateCellularEnergyResponse(SCENARIO_PRESETS.HOMEOSTASIS.input);
    expect(homeo.outcome.state).toBe("HOMEOSTASIS");
    expect(homeo.adaptation.metabolicMode).toBe("OXPHOS_BALANCED");

    const adapt = evaluateCellularEnergyResponse(
      SCENARIO_PRESETS.MODERATE_ENERGY_STRESS.input
    );
    expect(adapt.sensors.ampkActivity).toBeGreaterThanOrEqual(50);
    expect(adapt.sensors.hif1AlphaStabilized).toBe(true);
    expect(adapt.adaptation.metabolicMode).toBe("HIF1A_ANAEROBIC_SHIFT");
    expect(adapt.protection.mdvBuddingActive).toBe(true);
    expect(adapt.outcome.state).toBe("ADAPTIVE_SURVIVAL");
  });

  it("activates PINK1/Parkin Mitophagy, UPRmt, NRF2 Antioxidant defense, and Cell Cycle Arrest under stress", () => {
    const mito = evaluateCellularEnergyResponse(
      SCENARIO_PRESETS.MITOPHAGY_RESCUE.input
    );
    expect(mito.protection.mitophagyPink1Parkin).toBe(true);
    expect(mito.protection.uprMtActive).toBe(true);
    expect(mito.protection.cellCycleArrested).toBe(true);
    expect(mito.protection.nrf2AntioxidantScore).toBeGreaterThan(40);
    expect(mito.adaptation.mitoDynamics).toBe("FISSION_SEGREGATION");
  });

  it("distinguishes ATP-dependent Apoptosis (>=25% ATP) from ATP-collapse Necrosis, Ferroptosis, and Parthanatos", () => {
    const apop = evaluateCellularEnergyResponse(
      SCENARIO_PRESETS.PROGRAMMED_APOPTOSIS.input
    );
    expect(apop.outcome.state).toBe("APOPTOSIS");
    expect(apop.outcome.atpSufficientForApoptosis).toBe(true);

    const nec = evaluateCellularEnergyResponse(
      SCENARIO_PRESETS.ATP_COLLAPSE_NECROSIS.input
    );
    expect(nec.outcome.state).toBe("NECROSIS_ATP_COLLAPSE");
    expect(nec.outcome.atpSufficientForApoptosis).toBe(false);

    const ferro = evaluateCellularEnergyResponse(
      SCENARIO_PRESETS.FERROPTOSIS_CASCADE.input
    );
    expect(ferro.outcome.state).toBe("FERROPTOSIS");

    const parth = evaluateCellularEnergyResponse({
      atpLevel: 24,
      oxygenLevel: 50,
      mitoMembranePotential: 40,
      rosLoad: 65,
      lipidPeroxidation: 35,
      gpx4Activity: 60,
      dnaDamageLoad: 92,
    });
    expect(parth.outcome.state).toBe("PARTHANATOS");
  });

  it("computes trajectory, enforces SHA-256 ledger dup guard, emits S.E.33 frame, updates Master Export Section 36, and passes 6/6 self-tests", () => {
    expect(CELLULAR_ENERGY_GOVERNANCE.masterTimeCellCount).toBe(1);
    const traj = simulateEnergyTrajectory("PROGRAMMED_APOPTOSIS", 10);
    expect(traj).toHaveLength(10);

    const l0 = createInitialCellularEnergyLedger();
    expect(verifyCellularEnergyLedger(l0).valid).toBe(true);

    const dup = appendCellularEnergyEntry(l0, {
      category: "SENSING",
      outcome: "ADAPTIVE_SURVIVAL",
      dedupKey: "CELL_ENERGY:ENGINE_INIT_NS_TC_000001",
      summary: "Duplicate init",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const added = appendCellularEnergyEntry(l0, {
      category: "CELL_DEATH_DECISION",
      outcome: "APOPTOSIS",
      dedupKey: "CELL_ENERGY:APOP_TEST_01",
      summary: "Verified ATP-sufficient MOMP -> Apoptosis path.",
    });
    expect(added.appended).toBe(true);
    expect(verifyCellularEnergyLedger(added.ledger).valid).toBe(true);

    const evalAdapt = evaluateCellularEnergyResponse(
      SCENARIO_PRESETS.MODERATE_ENERGY_STRESS.input
    );
    const frame = buildCellularEnergySe33Frame(evalAdapt, added.ledger, 9972n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "cellular_energy_stress",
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
      "[36. NS-TC-000001 CELLULAR ENERGY STRESS RESPONSE ENGINE (4-STAGE)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllCellularEnergyStressSelfTests().allPassed).toBe(true);
  });
});
