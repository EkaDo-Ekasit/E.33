import { describe, expect, it } from "vitest";
import {
  appendG01AuditRecord,
  buildG01Se33Frame,
  createInitialG01Ledger,
  DEFAULT_G01_SIMULATION_PARAMS,
  evaluateG01ValidationGate,
  G01_EPISTEMIC_RULES,
  G01_PATHWAY_NODES,
  G01_VALIDATION_PILLARS,
  G01ValidationStatusMap,
  runAllG01SelfTests,
  simulateG01NextTrajectory,
  verifyG01LedgerChain,
} from "../utils/g01NextCircadian";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("G01_NEXT Circadian -> Cardiac Peripheral Clock -> EPDC Fate & Epistemic Rule Guards", () => {
  it("models all 6 cascade nodes, 5 validation pillars, and 4 epistemic rules accurately", () => {
    expect(G01_PATHWAY_NODES.map((n) => n.id)).toEqual([
      "SOLAR_CYCLE",
      "MATERNAL_CIRCADIAN_SIGNAL",
      "FETAL_CLOCK_DEVELOPMENT",
      "CARDIAC_PERIPHERAL_CLOCK",
      "EMT_SIGNAL_HISTORY",
      "EPDC_FATE",
    ]);
    expect(G01_VALIDATION_PILLARS).toHaveLength(5);
    expect(G01_EPISTEMIC_RULES).toHaveLength(4);
  });

  it("distinguishes photic drive vs free-running DD oscillation and conserves EPDC fate sum = 100%", () => {
    const ddSim = simulateG01NextTrajectory({
      ...DEFAULT_G01_SIMULATION_PARAMS,
      constantDarknessDD: true,
    });
    expect(ddSim.meanSolarAmplitude).toBe(0);
    expect(ddSim.freeRunningOscillatorDetected).toBe(true);

    const fateSum =
      ddSim.epdcFate.cardiacFibroblastPct +
      ddSim.epdcFate.vascularSmoothMusclePct +
      ddSim.epdcFate.coronaryPericytePct +
      ddSim.epdcFate.quiescentEpicardialPct;
    expect(fateSum).toBeCloseTo(100, 1);
  });

  it("enforces all 4 != epistemic rules (HOLD on unvalidated rhythm or causality claims)", () => {
    const sim = simulateG01NextTrajectory(DEFAULT_G01_SIMULATION_PARAMS);
    const none: G01ValidationStatusMap = {
      CLOCK_GENE_EXPRESSION: false,
      LONGITUDINAL_RHYTHM: false,
      LINEAGE_TRACING: false,
      SPATIAL_TRANSCRIPTOMICS: false,
      FUNCTIONAL_PERTURBATION: false,
    };

    const gSunlight = evaluateG01ValidationGate(none, "AUTONOMOUS_RHYTHM", sim);
    expect(gSunlight.verdict).toBe("EPISTEMIC_RULE_VIOLATION_HOLD");
    expect(gSunlight.violatedRules).toContain("SUNLIGHT!=CELLULAR_CLOCK");
    expect(gSunlight.violatedRules).toContain("ZEITGEBER!=OSCILLATOR");

    const exprOnly = evaluateG01ValidationGate(
      { ...none, CLOCK_GENE_EXPRESSION: true },
      "AUTONOMOUS_RHYTHM",
      sim
    );
    expect(exprOnly.violatedRules).toContain("CLOCK_GENE_EXPRESSION!=FUNCTIONAL_RHYTHM");
    expect(exprOnly.violatedRules).toContain("ZEITGEBER!=OSCILLATOR");

    const corrOnly = evaluateG01ValidationGate(
      {
        CLOCK_GENE_EXPRESSION: true,
        LONGITUDINAL_RHYTHM: true,
        LINEAGE_TRACING: true,
        SPATIAL_TRANSCRIPTOMICS: true,
        FUNCTIONAL_PERTURBATION: false,
      },
      "CAUSAL_EPDC_FATE",
      sim
    );
    expect(corrOnly.verdict).toBe("CORRELATIVE_ONLY_HOLD");
    expect(corrOnly.violatedRules).toEqual(["CORRELATION!=CAUSALITY"]);

    const full5 = evaluateG01ValidationGate(
      {
        CLOCK_GENE_EXPRESSION: true,
        LONGITUDINAL_RHYTHM: true,
        LINEAGE_TRACING: true,
        SPATIAL_TRANSCRIPTOMICS: true,
        FUNCTIONAL_PERTURBATION: true,
      },
      "CAUSAL_EPDC_FATE",
      sim
    );
    expect(full5.verdict).toBe("VERIFIED_SIMULATION_GATE");
    expect(full5.violatedRules).toHaveLength(0);
  });

  it("maintains append-only SHA-256 ledger, builds valid S.E.33 frame, renders in Master Export & passes 8/8 self-tests", () => {
    const sim = simulateG01NextTrajectory(DEFAULT_G01_SIMULATION_PARAMS);
    const gate = evaluateG01ValidationGate(
      {
        CLOCK_GENE_EXPRESSION: true,
        LONGITUDINAL_RHYTHM: true,
        LINEAGE_TRACING: true,
        SPATIAL_TRANSCRIPTOMICS: true,
        FUNCTIONAL_PERTURBATION: true,
      },
      "CAUSAL_EPDC_FATE",
      sim
    );
    const ledger = appendG01AuditRecord(createInitialG01Ledger(), "UNIT_TEST", gate, sim);
    expect(verifyG01LedgerChain(ledger).valid).toBe(true);

    const frame = buildG01Se33Frame(ledger, sim, 9912n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "g01_next",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 185,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.96,
      g01NextCircadian: {
        totalEntries: ledger.length,
        latestVerdict: gate.verdict,
        latestClaimScope: gate.claimScope,
        passedPillarsCount: 5,
        phaseCoherenceIndex: sim.phaseCoherenceIndex,
        freeRunningOscillatorDetected: sim.freeRunningOscillatorDetected,
        headHash: ledger[ledger.length - 1].entryHash,
        valid: true,
      },
    });
    expect(md).toContain("[12. G01_NEXT CIRCADIAN -> CARDIAC EPDC PATHWAY (CLIN_VAL=0)]");
    expect(md).toContain("VERIFIED_SIMULATION_GATE");

    const rep = runAllG01SelfTests();
    expect(rep.totalChecks).toBe(8);
    expect(rep.passedCount).toBe(8);
    expect(rep.allPassed).toBe(true);
  });
});
