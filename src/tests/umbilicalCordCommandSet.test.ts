import { describe, expect, it } from "vitest";
import {
  buildUmbilicalCommandSe33Frame,
  checkCrossDomainBoundary,
  COMMAND_REGISTRY,
  createInitialUmbilicalCommandLedger,
  evaluateStat1Y701Context,
  executeUmbilicalCommand,
  MODULE_40_MANIFEST,
  OBSERVATION_REQUIRED_FIELDS,
  PLATFORM_TARGETS,
  runAllUmbilicalCommandSelfTests,
  SEPARATED_DOMAINS,
  STAT1_Y701_MANIFEST,
  UMBILICAL_COMMAND_SPEC,
  validateEvidenceObservation,
  verifyUmbilicalCommandLedger,
} from "../utils/umbilicalCordCommandSet";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 Umbilical Cord Command Set & Module 41.12 STAT1-Y701", () => {
  it("enforces identity, separated 4 domains, 14 commands, and disabled external connections", () => {
    expect(UMBILICAL_COMMAND_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(UMBILICAL_COMMAND_SPEC.cellCount).toBe(1);
    expect(UMBILICAL_COMMAND_SPEC.systemName).toBe("UMBILICAL_NEXUS_CONTROL_PLANE");
    expect(UMBILICAL_COMMAND_SPEC.productionDeployment).toBe("NOT_AUTHORIZED");
    expect(UMBILICAL_COMMAND_SPEC.clinicalValidation).toBe("NOT_COMPLETE");
    expect(COMMAND_REGISTRY).toHaveLength(14);
    expect(SEPARATED_DOMAINS).toHaveLength(4);
    expect(SEPARATED_DOMAINS.every((d) => d.status === "SEPARATE_DOMAIN" && d.isolated)).toBe(true);
    expect(MODULE_40_MANIFEST.links).toEqual([
      "MODULE_31",
      "MODULE_32",
      "MODULE_34",
      "MODULE_35",
      "MODULE_36",
    ]);
    expect(PLATFORM_TARGETS.every((p) => !p.liveConnected)).toBe(true);
  });

  it("evaluates Module 41.12 STAT1-Y701 context, holds missing/UNKNOWN fields, and emits epistemic guards", () => {
    expect(STAT1_Y701_MANIFEST.pathway).toHaveLength(9);
    expect(STAT1_Y701_MANIFEST.measurements).toHaveLength(6);
    expect(STAT1_Y701_MANIFEST.requiredContext).toHaveLength(5);
    expect(STAT1_Y701_MANIFEST.signalTermination).toEqual([
      "TC_PTP",
      "TC45",
      "DEPHOSPHORYLATION",
      "NUCLEAR_EXPORT",
      "SOCS1",
    ]);

    const okEval = evaluateStat1Y701Context({
      totalStat1: 100,
      pStat1Y701: 25,
      pStat1S727: 10,
      nuclearStat1: 20,
      gasBinding: 8,
      targetGeneExpression: 2,
      cellType: "HUVEC",
      sampleTimeIso: "2026-12-11T05:51:22-08:00",
      assayMethod: "Western Blot",
      normalization: "Total STAT1",
      qualityControlStatus: "PASS",
    });
    expect(okEval.validContext).toBe(true);
    expect(okEval.pY701ToTotalRatio).toBe(0.25);
    expect(okEval.epistemicNotices).toContain("PSTAT1_NOT_EQUAL_DIAGNOSIS=TRUE");

    const holdEval = evaluateStat1Y701Context({
      totalStat1: "UNKNOWN",
      pStat1Y701: 25,
      pStat1S727: "UNKNOWN",
      nuclearStat1: "UNKNOWN",
      gasBinding: "UNKNOWN",
      targetGeneExpression: "UNKNOWN",
      cellType: "",
      sampleTimeIso: "invalid",
      assayMethod: "",
      normalization: "",
      qualityControlStatus: "UNKNOWN",
    });
    expect(holdEval.validContext).toBe(false);
    expect(holdEval.pY701ToTotalRatio).toBe("UNKNOWN");
  });

  it("blocks automatic merging/inference across domains and validates 7-field observations", () => {
    const blocked = checkCrossDomainBoundary({
      sourceDomain: "MATERNAL_DATA",
      targetDomain: "FETAL_DATA",
      automaticMergeAttempt: true,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.mode).toBe("BLOCKED");

    const badObs = validateEvidenceObservation({
      source: "SYNTHETIC_01",
      value: "12.5",
      unit: "mL",
      observationTime: "2026-12-11T05:51:22-08:00",
      receivedTime: "2026-12-11T13:51:22Z",
      method: "Ref",
      qualityStatus: "VERIFIED_SYNTHETIC",
      syntheticDataLabeled: false,
    });
    expect(badObs.valid).toBe(false);
    expect(OBSERVATION_REQUIRED_FIELDS).toHaveLength(7);
  });

  it("executes all commands append-only, emits S.E.33 frame, renders Export Section 27, and passes 8/8 self-tests", () => {
    const l0 = createInitialUmbilicalCommandLedger();
    expect(verifyUmbilicalCommandLedger(l0).valid).toBe(true);

    const next = executeUmbilicalCommand(l0, "LOAD_MODULE_40", "2026-12-11T13:55:00Z");
    expect(next.nextLedger).toHaveLength(l0.length + 1);
    expect(verifyUmbilicalCommandLedger(next.nextLedger).valid).toBe(true);

    const frame = buildUmbilicalCommandSe33Frame(next.nextLedger, 99981n);
    expect(frame.isValid).toBe(true);

    const md = generateMasterExportMarkdown({
      activeMainTab: "umbilical_command_set",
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
    expect(md).toContain("[27. NS-TC-000001 UMBILICAL CORD COMMAND SET");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllUmbilicalCommandSelfTests();
    expect(report.totalChecks).toBe(8);
    expect(report.passedCount).toBe(8);
    expect(report.allPassed).toBe(true);
  });
});
