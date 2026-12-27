import { describe, expect, it } from "vitest";
import {
  appendNebulaCapsuleEntry,
  buildNebulaCapsuleSe33Frame,
  createInitialNebulaCapsuleLedger,
  evaluateNebulaMasterGate,
  evaluateVesicleMeasurementGuard,
  exportPortableNebulaEnvelope,
  NEBULA_ACCOUNT_SCOPE,
  NEBULA_CANONICAL_VESICLE_METRICS,
  NEBULA_CAPSULE_SPEC,
  NEBULA_CORE_MODULES,
  NEBULA_DATA_SOURCES,
  NEBULA_EV_GROUPS,
  NEBULA_GITHUB_GOVERNANCE,
  NEBULA_RESEARCH_CONTINUITY,
  NEBULA_SAFETY_LOCKS,
  NebulaGatedAction,
  runAllNebulaCapsuleSelfTests,
  verifyNebulaCapsuleLedger,
} from "../utils/nebulaMasterCapsule";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 — NEBULA Account-Wide Master Capsule", () => {
  it("preserves single-cell identity, 11 core modules, and 6 continuity anchors (RUN080..RUN091)", () => {
    expect(NEBULA_CAPSULE_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(NEBULA_CAPSULE_SPEC.cellId).toBe("NS-TC-000001");
    expect(NEBULA_CAPSULE_SPEC.cellCount).toBe(1);
    expect(NEBULA_CAPSULE_SPEC.engine).toBe("PULSAR");
    expect(NEBULA_CAPSULE_SPEC.project).toBe("NEBULA");
    expect(NEBULA_CAPSULE_SPEC.controlPlane).toBe("UMBILICAL_NEXUS");
    expect(NEBULA_CAPSULE_SPEC.mode).toBe("ACCOUNT_WIDE_RESEARCH_SYNTHESIS");
    expect(NEBULA_CAPSULE_SPEC.noFabricatedData).toBe(true);

    expect(NEBULA_CORE_MODULES).toHaveLength(11);
    expect(NEBULA_CORE_MODULES).toContain("NEBULA_CORE");
    expect(NEBULA_CORE_MODULES).toContain("MITO_RRNA_MDP_SHLP_RESEARCH");
    expect(NEBULA_CORE_MODULES).toContain("ACCOUNT_INTEGRATION");

    expect(NEBULA_RESEARCH_CONTINUITY).toHaveLength(6);
    expect(NEBULA_RESEARCH_CONTINUITY.map((r) => r.run)).toEqual([
      "RUN080",
      "RUN081",
      "RUN087",
      "RUN089",
      "RUN090",
      "RUN091",
    ]);
  });

  it("enforces EV groups, MDV separation, strict NULL measurements, and NOT_COMPUTABLE entropy", () => {
    expect(NEBULA_EV_GROUPS).toEqual([
      "EXOSOME",
      "MICROVESICLE_ECTOSOME",
      "APOPTOTIC_BODY",
    ]);
    expect(NEBULA_CANONICAL_VESICLE_METRICS.MDV_PATHWAY).toBe("SEPARATE");
    expect(NEBULA_CANONICAL_VESICLE_METRICS.MITO_EV).toBe("CARGO_VERIFICATION_REQUIRED");
    expect(NEBULA_CANONICAL_VESICLE_METRICS.VESICLE_COUNT).toBeNull();
    expect(NEBULA_CANONICAL_VESICLE_METRICS.SIZE_DISTRIBUTION).toBeNull();
    expect(NEBULA_CANONICAL_VESICLE_METRICS.CARGO_MEASUREMENTS).toBeNull();
    expect(NEBULA_CANONICAL_VESICLE_METRICS.CARDIAC_CORRELATION).toBe("NOT_MEASURED");
    expect(NEBULA_CANONICAL_VESICLE_METRICS.ENTROPY).toBe("NOT_COMPUTABLE");

    const guardNull = evaluateVesicleMeasurementGuard({
      vesicleCount: null,
      sizeDistribution: null,
      cargoVerified: false,
      classification: "MDV",
    });
    expect(guardNull.canComputeEntropy).toBe(false);
    expect(guardNull.canClaimCardiacCorrelation).toBe(false);
    expect(guardNull.entropyStatus).toBe("NOT_COMPUTABLE");
    expect(guardNull.cardiacCorrelationStatus).toBe("NOT_MEASURED");
  });

  it("keeps incomplete account-wide status, GitHub PR #33 draft lock, and all 8 safety locks enforced", () => {
    expect(NEBULA_DATA_SOURCES).toHaveLength(4);
    expect(NEBULA_ACCOUNT_SCOPE.ACCOUNT_WIDE_EXPORT).toBe("NOT_COMPLETED");
    expect(NEBULA_ACCOUNT_SCOPE.ALL_REPOSITORY_SYNC).toBe("NOT_COMPLETED");
    expect(NEBULA_ACCOUNT_SCOPE.ALL_DISCUSSIONS_SYNC).toBe("NOT_COMPLETED");
    expect(NEBULA_CAPSULE_SPEC.repository).toBe("EkaDo-Ekasit/Umbilical-Nexus-Control-Plane");
    expect(NEBULA_CAPSULE_SPEC.latestVesiclePr).toBe(33);
    expect(NEBULA_CAPSULE_SPEC.latestVesiclePrStatus).toBe("DRAFT_NOT_MERGED");
    expect(NEBULA_GITHUB_GOVERNANCE.READ_ONLY_DEFAULT).toBe(true);
    expect(NEBULA_GITHUB_GOVERNANCE.HUMAN_APPROVAL_REQUIRED).toBe(true);

    expect(Object.keys(NEBULA_SAFETY_LOCKS)).toHaveLength(8);
    const blocked: NebulaGatedAction[] = [
      "PRIVATE_DATA_EXPORT",
      "CREDENTIAL_EXPORT",
      "WET_LAB_OPERATION",
      "BIOLOGICAL_RELEASE",
      "BIOLOGICAL_ACTION",
      "NETWORK_INTERFERENCE",
      "EXTERNAL_LOAD_ATTACK",
      "UNBOUNDED_STRESS_TEST",
      "MERGE_VESICLE_PR_33",
      "DIRECT_PRODUCTION_DEPLOY",
    ];
    for (const action of blocked) {
      expect(evaluateNebulaMasterGate(action).allowed).toBe(false);
    }
    expect(evaluateNebulaMasterGate("CROSS_MODULE_SYNTHESIS").allowed).toBe(true);
    expect(evaluateNebulaMasterGate("PORTABLE_CAPSULE_EXPORT").allowed).toBe(true);
  });

  it("blocks duplicate ledger entries, verifies SHA-256 portable envelope, emits S.E.33 frame, and updates Master Export", () => {
    const l0 = createInitialNebulaCapsuleLedger();
    expect(verifyNebulaCapsuleLedger(l0).valid).toBe(true);

    const dup = appendNebulaCapsuleEntry(l0, {
      category: "CONTINUITY",
      dedupKey: "NEBULA:CONTINUITY:RUN080_TO_RUN091",
      summary: "Duplicate continuity",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const added = appendNebulaCapsuleEntry(l0, {
      category: "CAPSULE_SYNC",
      dedupKey: "NEBULA:TEST_SYNC_01",
      summary: "Verified portable capsule sync readback.",
    });
    expect(added.appended).toBe(true);
    expect(verifyNebulaCapsuleLedger(added.ledger).valid).toBe(true);

    const env = exportPortableNebulaEnvelope(added.ledger);
    expect(env.envelopeSha256).toHaveLength(64);
    expect(env.ledgerLength).toBe(added.ledger.length);

    const frame = buildNebulaCapsuleSe33Frame(added.ledger, 9802n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "nebula_master_capsule",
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
    expect(md).toContain("[32. NS-TC-000001 NEBULA ACCOUNT-WIDE MASTER CAPSULE (RUN080..RUN091 | PR #33 DRAFT)]");
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllNebulaCapsuleSelfTests().allPassed).toBe(true);
  });
});
