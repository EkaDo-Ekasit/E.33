import { describe, expect, it } from "vitest";
import {
  appendVesicleLedgerEntry,
  buildVesicleSe33Frame,
  createInitialVesicleLedger,
  DEFAULT_VESICLE_CAPSULE_TEXT,
  DEFAULT_VESICLE_KAIABC_PARAMS,
  formatAsiaBangkokIso,
  parseVesicleCapsuleBlock,
  runAllVesicleSelfTests,
  simulateVesicleKaiAbc,
  validatePrimaryReference,
  verifyVesicleLedger,
  VESICLE_CAPSULE_SPEC,
  VESICLE_EPISTEMIC_GATES,
} from "../utils/vesicleCellTimeEcho";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NEBULA_N001 Vesicle Cell Time Echo (KaiABC / Synthetic GUV)", () => {
  it("preserves exact canonical identity, epistemic boundaries, and Asia/Bangkok ISO8601 timing", () => {
    expect(VESICLE_CAPSULE_SPEC.capsuleId).toBe("NEBULA_N001_VESICLE_CELL_TIME_ECHO");
    expect(VESICLE_CAPSULE_SPEC.core).toBe("KAIABC_CIRCADIAN_OSCILLATOR");
    expect(VESICLE_CAPSULE_SPEC.container).toBe("GUV_SYNTHETIC_VESICLE");
    expect(VESICLE_CAPSULE_SPEC.syntheticGuvClock).toBe("SUPPORTED");
    expect(VESICLE_CAPSULE_SPEC.evTransferOfCompleteClock).toBe("UNKNOWN");
    expect(VESICLE_CAPSULE_SPEC.wetLab).toBe("NOT_EXECUTED");
    expect(VESICLE_CAPSULE_SPEC.clinicalValidation).toBe("NOT_ESTABLISHED");
    expect(VESICLE_EPISTEMIC_GATES).toHaveLength(6);

    expect(formatAsiaBangkokIso(new Date("2026-12-08T08:20:57.000Z"))).toBe(
      "2026-12-08T15:20:57+07:00"
    );
  });

  it("simulates 72h KaiABC GUV PHASE_PERIOD_AMPLITUDE dynamics with WET_LAB=false", () => {
    const sim = simulateVesicleKaiAbc(DEFAULT_VESICLE_KAIABC_PARAMS);
    expect(sim.points).toHaveLength(37);
    expect(sim.effectivePeriodHours).toBe(24);
    expect(sim.cargoMetadata.vesicleVolumeFl).toBeGreaterThan(0);
    expect(sim.wetLabExecuted).toBe(false);
    expect(sim.clinicalValidationEstablished).toBe(false);
  });

  it("enforces VALIDATION=EVIDENCE_REQUIRED (DOI/PMID/PMC) & EV_TRANSFER_OF_COMPLETE_CLOCK=UNKNOWN HOLD", () => {
    expect(validatePrimaryReference("").gateDecision).toBe("HOLD_EVIDENCE_REQUIRED");
    expect(validatePrimaryReference("unverified-url").gateDecision).toBe("HOLD_EVIDENCE_REQUIRED");

    const doiOk = validatePrimaryReference("10.1126/science.1112223");
    expect(doiOk.validFormat).toBe(true);
    expect(doiOk.refType).toBe("DOI");
    expect(doiOk.gateDecision).toBe("READY_WITH_CITATION");

    const pmidOk = validatePrimaryReference("PMID:15831759");
    expect(pmidOk.refType).toBe("PMID");

    const pmcOk = validatePrimaryReference("PMC543210");
    expect(pmcOk.refType).toBe("PMC");

    const overclaim = validatePrimaryReference(
      "10.1126/science.1112223",
      "CLAIM_COMPLETE_EV_TRANSFER"
    );
    expect(overclaim.gateDecision).toBe("HOLD_EVIDENCE_REQUIRED");
  });

  it("validates capsule blocks fail-closed, maintains append-only SHA-256 ledger, builds S.E.33 frame, Master Export & 7/7 checks", () => {
    expect(parseVesicleCapsuleBlock(DEFAULT_VESICLE_CAPSULE_TEXT).valid).toBe(true);
    expect(parseVesicleCapsuleBlock("").valid).toBe(false);
    expect(
      parseVesicleCapsuleBlock(
        DEFAULT_VESICLE_CAPSULE_TEXT.replace("WET_LAB=NOT_EXECUTED", "WET_LAB=EXECUTED")
      ).valid
    ).toBe(false);

    const sim = simulateVesicleKaiAbc(DEFAULT_VESICLE_KAIABC_PARAMS);
    const validRef = validatePrimaryReference("10.1126/science.1112223");
    const ledger = appendVesicleLedgerEntry(
      createInitialVesicleLedger(),
      "10.1126/science.1112223",
      validRef,
      sim
    );
    expect(verifyVesicleLedger(ledger).valid).toBe(true);

    const tampered = ledger.map((e, i) => (i === 1 ? { ...e, reference: "TAMPERED" } : e));
    expect(verifyVesicleLedger(tampered).valid).toBe(false);

    const frame = buildVesicleSe33Frame(ledger, sim, 99001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "vesicle",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 90,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.96,
      vesicleCellTimeEcho: {
        capsuleId: VESICLE_CAPSULE_SPEC.capsuleId,
        totalEntries: ledger.length,
        effectivePeriodHours: sim.effectivePeriodHours,
        phaseDegrees: sim.phaseDegrees,
        sustainedAmplitude: sim.sustainedAmplitude,
        evTransferOfCompleteClock: "UNKNOWN",
        syntheticGuvClock: "SUPPORTED",
        wetLab: "NOT_EXECUTED",
        headHash: ledger[ledger.length - 1].entryHash,
        valid: true,
      },
    });
    expect(md).toContain("[14. NEBULA N-001 VESICLE CELL TIME ECHO (KAIABC / GUV)]");
    expect(md).toContain("NEBULA_N001_VESICLE_CELL_TIME_ECHO");
    expect(md).toContain("EV_TRANSFER_OF_COMPLETE_CLOCK=UNKNOWN (HOLD)");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllVesicleSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(7);
  });
});
