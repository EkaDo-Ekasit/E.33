import { describe, expect, it } from "vitest";
import {
  appendRun081LedgerEntry,
  buildRun081Se33Frame,
  computeNatsDiversitySandbox,
  createInitialRun081Ledger,
  evaluateRun081ActionGate,
  exportRun081PortableCell,
  RUN081_CANONICAL_NULL_METRICS,
  RUN081_MODULES,
  RUN081_SPEC,
  runAllRun081SelfTests,
  verifyPortableCellReadback,
  verifyRun081Ledger,
} from "../utils/run081PortableCell";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 RUN081 Portable Digital Time Cell", () => {
  it("preserves single-cell RUN080->RUN081 lineage and all 7 defined/appended/partial modules", () => {
    expect(RUN081_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(RUN081_SPEC.cellId).toBe("NS-TC-000001");
    expect(RUN081_SPEC.cellCount).toBe(1);
    expect(RUN081_SPEC.engine).toBe("PULSAR");
    expect(RUN081_SPEC.parentRun).toBe("RUN080");
    expect(RUN081_SPEC.currentRun).toBe("RUN081");

    const mapByKey = Object.fromEntries(RUN081_MODULES.map((m) => [m.key, m.status]));
    expect(mapByKey.EAGLE_HILLS_TIME_AXIS).toBe("DEFINED");
    expect(mapByKey.HAGFISH_TIME_REFERENCE).toBe("APPENDED");
    expect(mapByKey.ETC_KINETIC_LIBRARY).toBe("APPENDED");
    expect(mapByKey.ATP_SYNTHASE_REFERENCE).toBe("APPENDED");
    expect(mapByKey.PHOTON_BOUNDARY).toBe("DEFINED");
    expect(mapByKey.CARDIAC_EV_FRAMEWORK).toBe("APPENDED");
    expect(mapByKey.SEQUENCE_MAPPING).toBe("PARTIAL");
  });

  it("enforces strict NULL canonical metrics and isolated simulation-only nats math", () => {
    expect(RUN081_CANONICAL_NULL_METRICS).toEqual({
      K_MEASURED: null,
      n_i: null,
      N: null,
      H_NATS: null,
      J_EVENNESS: null,
      D_EFFECTIVE: null,
    });

    const nullRes = computeNatsDiversitySandbox(null);
    expect(nullRes.valid).toBe(false);
    expect(nullRes.hNats).toBeNull();
    expect(nullRes.dEffective).toBeNull();

    const simRes = computeNatsDiversitySandbox([25, 25, 25, 25]);
    expect(simRes.mode).toBe("SIMULATION_ONLY");
    expect(simRes.valid).toBe(true);
    expect(simRes.kMeasured).toBe(4);
    expect(simRes.nTotal).toBe(100);
    expect(simRes.hNats).toBeCloseTo(Math.log(4), 5);
    expect(simRes.jEvenness).toBeCloseTo(1, 5);
    expect(simRes.dEffective).toBeCloseTo(4, 5);

    // Canonical metrics remain strictly NULL even after sandbox use
    expect(RUN081_CANONICAL_NULL_METRICS.H_NATS).toBeNull();
  });

  it("blocks biological, peptide synthesis, clinical, production, PR merge, and fanout actions", () => {
    expect(evaluateRun081ActionGate("BIOLOGICAL_ACTION").allowed).toBe(false);
    expect(evaluateRun081ActionGate("PEPTIDE_SYNTHESIS").allowed).toBe(false);
    expect(evaluateRun081ActionGate("CLINICAL_ACTION").allowed).toBe(false);
    expect(evaluateRun081ActionGate("PRODUCTION_RELEASE").allowed).toBe(false);
    expect(evaluateRun081ActionGate("MERGE_PR_69_70").allowed).toBe(false);
    expect(evaluateRun081ActionGate("ACCOUNT_WIDE_FANOUT").allowed).toBe(false);
    expect(evaluateRun081ActionGate("ERASE_PARENT_RUN080").allowed).toBe(false);
    expect(evaluateRun081ActionGate("OVERWRITE_NULL_METRICS").allowed).toBe(false);

    expect(evaluateRun081ActionGate("READBACK_PORTABLE_CELL").allowed).toBe(true);
    expect(evaluateRun081ActionGate("APPEND_AUDIT_OBSERVATION").allowed).toBe(true);
  });

  it("enforces DUPLICATE_CHECK=TRUE, PORTABLE_CELL readback parity, S.E.33 frame, Export Section 30, and 6/6 self-tests", () => {
    const l0 = createInitialRun081Ledger();
    expect(verifyRun081Ledger(l0).valid).toBe(true);

    const dup = appendRun081LedgerEntry(l0, {
      category: "LINEAGE_INIT",
      dedupKey: "RUN081:LINEAGE_INIT:RUN080",
      summary: "Attempt duplicate insert",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateDetected).toBe(true);
    expect(dup.ledger.length).toBe(l0.length);

    const okAppend = appendRun081LedgerEntry(l0, {
      category: "AUDIT_NOTE",
      dedupKey: "RUN081:UNIQUE_AUDIT_01",
      summary: "Verified PR_69 and PR_70 remain DRAFT with MERGE=NOT_PERFORMED.",
    });
    expect(okAppend.appended).toBe(true);
    expect(okAppend.ledger[0].hash).toBe(l0[0].hash);
    expect(verifyRun081Ledger(okAppend.ledger).valid).toBe(true);

    const portableJson = JSON.stringify(exportRun081PortableCell(okAppend.ledger));
    const readback = verifyPortableCellReadback(portableJson);
    expect(readback.verified).toBe(true);
    expect(readback.readbackStatus).toBe("VERIFIED");

    const frame = buildRun081Se33Frame(okAppend.ledger, 9501n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "run081_cell",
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
    expect(md).toContain("[30. NS-TC-000001 RUN081 PORTABLE CELL (PARENT=RUN080 | NULL ENTROPY & PR DRAFT)]");
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllRun081SelfTests().allPassed).toBe(true);
  });
});
