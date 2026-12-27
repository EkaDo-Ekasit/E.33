import { describe, expect, it } from "vitest";
import {
  appendBloodCirculationRecord,
  BLOOD_CIRCULATION_SPEC,
  BLOOD_COMPONENTS,
  buildBloodCirculationSe33Frame,
  CIRCULATION_LOOPS,
  CLINICAL_MONITORING_MODALITIES,
  createInitialBloodCirculationLedger,
  evaluateHemodynamicReference,
  HEART_CHAMBERS,
  IMMUNE_INFLAMMATION_NODES,
  IMMUNOHEMATOLOGY_CROSSLINKS,
  OXYGEN_METABOLIC_PATHWAY,
  runAllBloodCirculationSelfTests,
  VASCULAR_SYSTEMS,
  verifyBloodCirculationLedger,
} from "../utils/bloodCirculationReferenceEngine";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("Blood Circulation Reference Engine [40]..[40.9]", () => {
  it("enforces NS-TC-000001 parent, safety flags, vascular/circulation loops, and Module 31..36 links", () => {
    expect(BLOOD_CIRCULATION_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(BLOOD_CIRCULATION_SPEC.cellCount).toBe(1);
    expect(BLOOD_CIRCULATION_SPEC.parent).toBe("24_INTEGRATED_BIOLOGICAL_REFERENCE_PLANE");
    expect(BLOOD_CIRCULATION_SPEC.mode).toBe("PHYSIOLOGY_AND_EVIDENCE_MAPPING");
    expect(BLOOD_CIRCULATION_SPEC.noAutomaticTreatment).toBe(true);
    expect(BLOOD_CIRCULATION_SPEC.noAutomaticCytokineIntervention).toBe(true);
    expect(BLOOD_CIRCULATION_SPEC.noSingleParameterDiagnosis).toBe(true);
    expect(HEART_CHAMBERS).toHaveLength(4);
    expect(VASCULAR_SYSTEMS).toHaveLength(6);
    expect(CIRCULATION_LOOPS).toHaveLength(7);
    expect(
      CIRCULATION_LOOPS.find((l) => l.id === "PLACENTAL_CIRCULATION")?.requirement
    ).toBe("SEPARATE_DOMAIN");
    expect(BLOOD_COMPONENTS).toHaveLength(7);
    expect(IMMUNOHEMATOLOGY_CROSSLINKS).toHaveLength(5);
    expect(OXYGEN_METABOLIC_PATHWAY).toHaveLength(8);
    expect(IMMUNE_INFLAMMATION_NODES).toHaveLength(6);
    expect(CLINICAL_MONITORING_MODALITIES).toHaveLength(11);
  });

  it("computes CO, MAP, SVR, and DO2 accurately and holds UNKNOWN without zero coercion", () => {
    const validHemo = evaluateHemodynamicReference({
      heartRateBpm: 75,
      strokeVolumeMl: 70,
      sbpMmHg: 120,
      dbpMmHg: 75,
      cvpMmHg: 5,
      hemoglobinGDl: 15,
      spo2Pct: 100,
      dataQualityChecked: true,
      clinicianReviewCompleted: true,
    });
    expect(validHemo.cardiacOutputLMin).toBe(5.25);
    expect(validHemo.meanArterialPressureMmHg).toBe(90);
    expect(validHemo.systemicVascularResistanceDynSecCm5).toBeCloseTo(1295.24, 2);
    expect(validHemo.oxygenDeliveryMlMin).toBeCloseTo(1055.25, 2);
    expect(validHemo.holdReasons).toHaveLength(0);

    const unknownHemo = evaluateHemodynamicReference({
      heartRateBpm: "UNKNOWN",
      strokeVolumeMl: 70,
      sbpMmHg: 120,
      dbpMmHg: 80,
      cvpMmHg: "UNKNOWN",
      dataQualityChecked: false,
      clinicianReviewCompleted: false,
    });
    expect(unknownHemo.cardiacOutputLMin).toBe("UNKNOWN");
    expect(unknownHemo.systemicVascularResistanceDynSecCm5).toBe("NOT_VALID_OR_UNKNOWN");
    expect(unknownHemo.holdReasons.length).toBeGreaterThanOrEqual(4);
  });

  it("blocks automatic treatment / cytokine interventions and detects SHA-256 ledger tampering", () => {
    const ledger = createInitialBloodCirculationLedger();
    expect(verifyBloodCirculationLedger(ledger).valid).toBe(true);

    const blockedTx = appendBloodCirculationRecord(ledger, {
      ...ledger[0].record,
      recordId: "BCE-NO-TX",
      automaticTreatmentAttempt: true,
    });
    expect(blockedTx.ok).toBe(false);

    const blockedCyto = appendBloodCirculationRecord(ledger, {
      ...ledger[0].record,
      recordId: "BCE-NO-CYTO",
      automaticCytokineInterventionAttempt: true,
    });
    expect(blockedCyto.ok).toBe(false);

    const tampered = ledger.map((e, i) =>
      i === 0 ? { ...e, record: { ...e.record, title: "TAMPERED" } } : e
    );
    expect(verifyBloodCirculationLedger(tampered).valid).toBe(false);
  });

  it("emits valid S.E.33 frame, renders Export Section 26, and passes 8/8 self-tests", () => {
    const ledger = createInitialBloodCirculationLedger();
    const frame = buildBloodCirculationSe33Frame(ledger, 99971n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "blood_circulation",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 100,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.96,
    });
    expect(md).toContain("[26. NS-TC-000001 BLOOD CIRCULATION REFERENCE ENGINE");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllBloodCirculationSelfTests();
    expect(report.totalChecks).toBe(8);
    expect(report.passedCount).toBe(8);
    expect(report.allPassed).toBe(true);
  });
});
