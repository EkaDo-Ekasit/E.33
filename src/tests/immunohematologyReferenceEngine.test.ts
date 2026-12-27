import { describe, expect, it } from "vitest";
import {
  ABO_DISCREPANCY_GROUPS,
  appendImmunoRecord,
  buildImmunohematologySe33Frame,
  createInitialImmunohematologyLedger,
  evaluateAboGrouping,
  evaluatePretransfusionCompatibility,
  IMMUNOHEMATOLOGY_DOMAINS,
  IMMUNOHEMATOLOGY_SPEC,
  ISBT_SYSTEM_REFERENCES,
  runAllImmunohematologySelfTests,
  validateLaboratoryQc,
  verifyImmunoLedger,
} from "../utils/immunohematologyReferenceEngine";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("Immunohematology Reference Engine [31]..[38]", () => {
  it("enforces NS-TC-000001 parent linkage, governance boundaries, and 9 ISBT domains", () => {
    expect(IMMUNOHEMATOLOGY_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(IMMUNOHEMATOLOGY_SPEC.cellCount).toBe(1);
    expect(IMMUNOHEMATOLOGY_SPEC.parent).toBe("24_INTEGRATED_BIOLOGICAL_REFERENCE_PLANE");
    expect(IMMUNOHEMATOLOGY_SPEC.noAutoTransfusionDecision).toBe(true);
    expect(IMMUNOHEMATOLOGY_SPEC.clinicalValidation).toBe("NOT_COMPLETE");
    expect(IMMUNOHEMATOLOGY_SPEC.productionDeployment).toBe("NOT_AUTHORIZED");
    expect(IMMUNOHEMATOLOGY_DOMAINS).toHaveLength(9);
    expect(ISBT_SYSTEM_REFERENCES).toHaveLength(9);
    expect(ABO_DISCREPANCY_GROUPS).toHaveLength(4);
  });

  it("evaluates ABO Forward+Reverse grouping, B3 mixed-field lab requirement, and O-cell Group IV discrepancy", () => {
    const concordantO = evaluateAboGrouping({
      antiA: "0",
      antiB: "0",
      a1Cells: "4+",
      bCells: "4+",
      oCells: "0",
      technicalErrorChecked: true,
      patientHistoryReviewed: true,
      datStatus: "NOT_INDICATED",
    });
    expect(concordantO.concordant).toBe(true);
    expect(concordantO.discrepancyGroup).toBe("NONE");

    const b3NoLab = evaluateAboGrouping({
      antiA: "0",
      antiB: "mf",
      a1Cells: "4+",
      bCells: "0",
      oCells: "0",
      labEvidenceConfirmed: false,
    });
    expect(b3NoLab.concordant).toBe(false);
    expect(b3NoLab.mixedFieldDetected).toBe(true);
    expect(b3NoLab.subgroupFlag).toBe("SUSPECT_B3_SUBGROUP");
    expect(b3NoLab.discrepancyGroup).toBe("GROUP_II_WEAK_OR_MISSING_ANTIGENS");

    const oCellReactive = evaluateAboGrouping({
      antiA: "0",
      antiB: "0",
      a1Cells: "4+",
      bCells: "4+",
      oCells: "2+",
    });
    expect(oCellReactive.concordant).toBe(false);
    expect(oCellReactive.discrepancyGroup).toBe("GROUP_IV_MISCELLANEOUS");

    const unknownCheck = evaluateAboGrouping({
      antiA: "4+",
      antiB: "0",
      a1Cells: "0",
      bCells: "UNKNOWN",
      oCells: "0",
    });
    expect(unknownCheck.concordant).toBe(false);
    expect(unknownCheck.discrepancyGroup).toBe("UNKNOWN_REQUIRES_HOLD");
  });

  it("enforces fail-closed Pretransfusion Compatibility, 7-gate Lab QC, and SHA-256 tamper detection", () => {
    const blockedPretx = evaluatePretransfusionCompatibility({
      patientIdentityVerified: true,
      unitIdentityVerified: true,
      aboRhdValidated: true,
      antibodyHistoryChecked: false,
      crossmatchControlled: "COMPATIBLE_LAB_CONTROLLED",
      clinicalReleaseReviewer: "MT-01",
    });
    expect(blockedPretx.readyForHumanReleaseReview).toBe(false);
    expect(blockedPretx.autoTransfusionDecisionBlocked).toBe(true);
    expect(blockedPretx.status).toBe("BLOCKED_MISSING_PREREQUISITES");

    const qcValid = validateLaboratoryQc({
      internalQcPassed: true,
      reagentLotNumber: "LOT-2026-09",
      methodValidated: true,
      equipmentValidated: true,
      eqaIqaStatus: "SATISFACTORY",
      operatorId: "OP-07",
      auditTrailEnabled: true,
    });
    expect(qcValid.compliant).toBe(true);

    const qcMissingOp = validateLaboratoryQc({
      internalQcPassed: true,
      reagentLotNumber: "LOT-2026-09",
      methodValidated: true,
      equipmentValidated: true,
      eqaIqaStatus: "SATISFACTORY",
      operatorId: "",
      auditTrailEnabled: true,
    });
    expect(qcMissingOp.compliant).toBe(false);

    const ledger = createInitialImmunohematologyLedger();
    expect(verifyImmunoLedger(ledger).valid).toBe(true);

    const blockedAutoTx = appendImmunoRecord(ledger, {
      ...ledger[0].record,
      recordId: "IHE-BLOCKED",
      autoTransfusionAttempt: true,
    });
    expect(blockedAutoTx.ok).toBe(false);

    const tampered = ledger.map((entry, idx) =>
      idx === 0 ? { ...entry, record: { ...entry.record, title: "TAMPERED" } } : entry
    );
    expect(verifyImmunoLedger(tampered).valid).toBe(false);
  });

  it("emits valid S.E.33 frame, renders Export Section 25, and passes all 8 self-tests", () => {
    const ledger = createInitialImmunohematologyLedger();
    const frame = buildImmunohematologySe33Frame(ledger, 99961n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "immunohematology",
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
    expect(md).toContain("[25. NS-TC-000001 IMMUNOHEMATOLOGY REFERENCE ENGINE");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllImmunohematologySelfTests();
    expect(report.totalChecks).toBe(8);
    expect(report.passedCount).toBe(8);
    expect(report.allPassed).toBe(true);
  });
});
