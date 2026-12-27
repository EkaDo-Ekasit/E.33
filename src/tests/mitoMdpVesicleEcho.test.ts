import { describe, expect, it } from "vitest";
import {
  appendMitoMdpLedgerRecord,
  buildMitoMdpSe33Frame,
  createInitialMitoMdpLedger,
  createTemplateMitoMdpDataRecord,
  DEFAULT_MITO_MDP_BLOCK_TEXT,
  MITO_MDP_CAPSULE_SPEC,
  MITO_MDP_CATALOG,
  MITO_MDP_DATA_RECORD_FIELDS,
  MITO_MDP_PUBLISHED_REFERENCES,
  parseMitoMdpCapsuleBlock,
  runAllMitoMdpSelfTests,
  validateMitoMdpDataRecord,
  verifyMitoMdpLedger,
  VESICLE_CLASS_CATALOG,
} from "../utils/mitoMdpVesicleEcho";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NEBULA_N001_MITO_MDP_VESICLE_CELL_TIME_ECHO", () => {
  it("preserves exact parent lineage, 8 MDPs (MT-RNR1/MT-RNR2), 5 vesicle classes, and 6 references", () => {
    expect(MITO_MDP_CAPSULE_SPEC.capsuleId).toBe("NEBULA_N001_MITO_MDP_VESICLE_CELL_TIME_ECHO");
    expect(MITO_MDP_CAPSULE_SPEC.parentCapsuleId).toBe("NEBULA_N001_VESICLE_CELL_TIME_ECHO");
    expect(MITO_MDP_CAPSULE_SPEC.digitalVesicleRule).toBe(
      "PORTABLE_DATA_PACKAGE_NOT_BIOLOGICAL_PARTICLE"
    );
    expect(MITO_MDP_CAPSULE_SPEC.drivePeptideStatus).toBe("HOLD_UNTIL_CONFIRMED");
    expect(MITO_MDP_CAPSULE_SPEC.githubActions).toBe("NOT_CLAIMED");
    expect(MITO_MDP_CAPSULE_SPEC.runtimeActivation).toBe(false);

    expect(MITO_MDP_CATALOG).toHaveLength(8);
    expect(MITO_MDP_CATALOG.find((m) => m.mdpName === "MOTS-c")?.genomicOrigin).toBe("MT-RNR1");
    expect(MITO_MDP_CATALOG.filter((m) => m.genomicOrigin === "MT-RNR2")).toHaveLength(7);

    expect(VESICLE_CLASS_CATALOG.map((v) => v.code)).toEqual(["MDV", "MITOEV", "EV", "SV", "GUV"]);
    expect(MITO_MDP_PUBLISHED_REFERENCES).toHaveLength(6);
    expect(MITO_MDP_DATA_RECORD_FIELDS).toHaveLength(25);
  });

  it("enforces MTS!=MDP, NO_INVENTED_ACCESSION, NO_UNVERIFIED_MEASUREMENT, and fail-closed block guards", () => {
    const tpl = createTemplateMitoMdpDataRecord();
    expect(validateMitoMdpDataRecord(tpl).valid).toBe(true);

    const mtsViolation = validateMitoMdpDataRecord({ ...tpl, mdp_name: "MTS" });
    expect(mtsViolation.valid).toBe(false);

    const fakeAccession = validateMitoMdpDataRecord({
      ...tpl,
      peptide_sequence_accession: "INVENTED_SEQ_123",
    });
    expect(fakeAccession.valid).toBe(false);

    const fakeMeasurement = validateMitoMdpDataRecord({
      ...tpl,
      period_value_and_unit: "24.0 h",
    });
    expect(fakeMeasurement.valid).toBe(false);

    expect(parseMitoMdpCapsuleBlock(DEFAULT_MITO_MDP_BLOCK_TEXT).valid).toBe(true);
    expect(parseMitoMdpCapsuleBlock("").valid).toBe(false);
    expect(
      parseMitoMdpCapsuleBlock(DEFAULT_MITO_MDP_BLOCK_TEXT.replace("MTS!=MDP", "")).valid
    ).toBe(false);
  });

  it("maintains append-only SHA-256 ledger, builds S.E.33 frame, renders in Master Export & passes 8/8 checks", () => {
    const tpl = createTemplateMitoMdpDataRecord();
    const ledger = appendMitoMdpLedgerRecord(createInitialMitoMdpLedger(), tpl);
    expect(verifyMitoMdpLedger(ledger).valid).toBe(true);

    const tampered = ledger.map((e, i) =>
      i === 1 ? { ...e, record: { ...e.record, mdp_name: "TAMPERED" } } : e
    );
    expect(verifyMitoMdpLedger(tampered).valid).toBe(false);

    const frame = buildMitoMdpSe33Frame(ledger, 95001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "mito_mdp",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 95,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.96,
      mitoMdpVesicleEcho: {
        capsuleId: MITO_MDP_CAPSULE_SPEC.capsuleId,
        parentCapsuleId: MITO_MDP_CAPSULE_SPEC.parentCapsuleId,
        totalEntries: ledger.length,
        mdpCount: 8,
        drivePeptideStatus: "HOLD_UNTIL_CONFIRMED",
        wetLab: "NOT_EXECUTED",
        therapeuticDelivery: "NOT_ESTABLISHED",
        githubActions: "NOT_CLAIMED",
        headHash: ledger[ledger.length - 1].entryHash,
        valid: true,
      },
    });
    expect(md).toContain("[15. NEBULA N-001 MITO-MDP VESICLE CELL TIME ECHO]");
    expect(md).toContain("NEBULA_N001_MITO_MDP_VESICLE_CELL_TIME_ECHO");
    expect(md).toContain("PARENT=NEBULA_N001_VESICLE_CELL_TIME_ECHO");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllMitoMdpSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
  });
});
