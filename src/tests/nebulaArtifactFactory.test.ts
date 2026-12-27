import { describe, expect, it } from "vitest";
import {
  appendFactoryLedgerEntry,
  assembleArtifact,
  buildArtifactFactorySe33Frame,
  buildCanonicalArtifactJson,
  buildGenomeCore,
  compareSha256WithReference,
  createInitialFactoryLedger,
  createInitialFactoryStore,
  formatRegistryJsonl,
  generateStrain,
  isValidSha256Hex,
  manufactureArtifact,
  NEBULA_FACTORY_GOVERNANCE,
  runAllArtifactFactorySelfTests,
  summarizeFactoryForExport,
  USER_REFERENCE_SHA256,
  verifyArtifactBytes,
  verifyFactoryLedger,
} from "../utils/nebulaArtifactFactory";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 58 — NEBULA Defensive Artifact Factory (MC-001..MC-012)", () => {
  it("builds canonical sorted-key JSON with record-only behaviors and deterministic SHA-256", () => {
    expect(NEBULA_FACTORY_GOVERNANCE.productType).toBe("DEFENSIVE_TEST_ARTIFACT");
    expect(NEBULA_FACTORY_GOVERNANCE.appendOnly).toBe(true);
    expect(NEBULA_FACTORY_GOVERNANCE.noOverwrite).toBe(true);
    expect(NEBULA_FACTORY_GOVERNANCE.noExternalAccess).toBe(true);

    const genome = buildGenomeCore();
    const strain = generateStrain("MASTER", 1, "00000000-0000-4000-8000-000000000001");
    const assembled = assembleArtifact(genome, strain);
    const canonical = buildCanonicalArtifactJson(assembled);

    expect(canonical.indexOf('"behavior"')).toBeLessThan(canonical.indexOf('"genome"'));
    expect(canonical.indexOf('"genome"')).toBeLessThan(canonical.indexOf('"modules"'));
    expect(
      Object.values(assembled.behavior).every(
        (b) =>
          b.action === "CREATE_MARKER_ONLY" ||
          b.action === "RECORD_ONLY" ||
          b.action === "LOCAL_RECORD_ONLY"
      )
    ).toBe(true);

    const ver = verifyArtifactBytes(canonical);
    expect(ver.algorithm).toBe("SHA-256");
    expect(isValidSha256Hex(ver.digest)).toBe(true);
    expect(ver.size_bytes).toBeGreaterThan(100);
  });

  it("enforces MC-012 append-only Export Gate overwrite block and MC-011 sorted-key JSONL registry", () => {
    const first = manufactureArtifact(createInitialFactoryStore(), {
      explicitProductId: "NEBULA-FIXED-001",
      explicitStrainId: "00000000-0000-4000-8000-000000000001",
      timestampIso: "2026-12-27T00:00:00.000Z",
    });
    expect(first.ok).toBe(true);
    expect(first.product?.virtualPath).toBe("products/NEBULA-FIXED-001.json");

    const dup = manufactureArtifact(first.store, {
      explicitProductId: "NEBULA-FIXED-001",
      explicitStrainId: "00000000-0000-4000-8000-000000000002",
      timestampIso: "2026-12-27T00:00:01.000Z",
    });
    expect(dup.ok).toBe(false);
    expect(dup.overwriteBlocked).toBe(true);
    expect(dup.store.blockedOverwrites).toBe(1);
    expect(dup.store.products).toHaveLength(1);

    const jsonl = formatRegistryJsonl(first.store.registryEvents);
    const parsed = JSON.parse(jsonl) as { event_type: string; product_id: string };
    expect(parsed.event_type).toBe("PRODUCT_CREATED");
    expect(parsed.product_id).toBe("NEBULA-FIXED-001");
  });

  it("verifies reference SHA-256 anchor honestly, emits valid S.E.33 frame, exports Section [54]/[55], and passes 6/6 self-tests", () => {
    const run = manufactureArtifact(createInitialFactoryStore(), {
      explicitProductId: "NEBULA-FIXED-002",
      explicitStrainId: "00000000-0000-4000-8000-000000000003",
      timestampIso: "2026-12-27T00:00:00.000Z",
    });
    const digest = run.product!.verification.digest;
    expect(isValidSha256Hex(USER_REFERENCE_SHA256)).toBe(true);
    expect(compareSha256WithReference(digest, digest.toUpperCase()).status).toBe("MATCH");
    expect(compareSha256WithReference(digest, USER_REFERENCE_SHA256).status).toBe("MISMATCH");
    expect(compareSha256WithReference(digest, "invalid").status).toBe("INVALID_REFERENCE");

    const { frame } = buildArtifactFactorySe33Frame(run.store, 98001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialFactoryLedger();
    expect(verifyFactoryLedger(l0).valid).toBe(true);
    const dupLog = appendFactoryLedgerEntry(l0, {
      category: "FACTORY_INIT",
      targetRef: NEBULA_FACTORY_GOVERNANCE.moduleId,
      dedupKey: "NEBULA_FACTORY:GENESIS_V1",
      summary: "dup",
    });
    expect(dupLog.duplicateBlocked).toBe(true);

    const summary = summarizeFactoryForExport(run.store, l0, USER_REFERENCE_SHA256);
    const md = generateMasterExportMarkdown({
      activeMainTab: "nebula_artifact_factory",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
      nebulaArtifactFactory: summary,
    });
    expect(md).toContain("[54. NS-TC-000001 NEBULA ARTIFACT FACTORY (MC-001..MC-012)]");
    expect(md).toContain("NoExternalAccess=TRUE");
    expect(md).toContain("[55. SCOPE NOTICE]");

    const report = runAllArtifactFactorySelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(6);
    expect(report.totalCount).toBe(6);
  });
});
