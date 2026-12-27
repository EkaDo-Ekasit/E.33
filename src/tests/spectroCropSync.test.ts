import { describe, expect, it } from "vitest";
import {
  appendSpectroCropVaultEntry,
  buildGitHubSyncManifest,
  buildSpectroCropSe33Frame,
  createInitialSpectroCropVault,
  DEFAULT_INSPECTOR_AUDIT_KV,
  DEFAULT_SPECTROCROP_PARAMS,
  NEBULA_INSPECTOR_AUDIT_CHECKPOINT,
  NEBULA_INSPECTOR_HOLD_GATES,
  parseInspectorAuditBlock,
  PDPC_ZERO_PII_AUDIT_CONTROLS,
  runAllSpectroCropChecks,
  searchSpectroCropRegistry,
  simulateSpectroCropReading,
  verifySpectroCropVault,
} from "../utils/spectroCropSync";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("SpectraCrop Search, BDMS/PDPC Zero-PII Guard & GitHub Sync Vault", () => {
  it("searches across internal studio, external web, public GitHub spectroscopy repos, and BDMS/PDPC notice", () => {
    const all = searchSpectroCropRegistry("", "ALL");
    expect(all.length).toBeGreaterThanOrEqual(11);

    const spectroMatches = searchSpectroCropRegistry("spectrocrop", "ALL");
    expect(spectroMatches.some((i) => i.scope === "INTERNAL_STUDIO")).toBe(true);
    expect(spectroMatches.some((i) => i.scope === "EXTERNAL_WEB")).toBe(true);
    expect(spectroMatches.some((i) => i.scope === "GITHUB_REPOS")).toBe(true);

    const commitMatch = searchSpectroCropRegistry("2f0ee47227e97bdf", "GITHUB_REPOS");
    expect(commitMatch).toHaveLength(1);
    expect(commitMatch[0].id).toBe("GH-COMMIT-2F0EE47");

    const bdms = searchSpectroCropRegistry("bdms", "PDPC_ADVISORY");
    expect(bdms).toHaveLength(1);
    expect(bdms[0].sourceRef).toContain("FB_IMG_1796626918095_bee8e06f.jpg");
  });

  it("simulates chlorophyll fluorescence Fv/Fm and Mn/P indices cleanly with non-hardware bounds", () => {
    const optimal = simulateSpectroCropReading(DEFAULT_SPECTROCROP_PARAMS);
    expect(optimal.fvFmRatio).toBeGreaterThan(0.75);
    expect(optimal.statusFlag).toBe("OPTIMAL_VITALITY");
    expect(optimal.hardwareConnected).toBe(false);
    expect(optimal.simulationOnly).toBe(true);

    const stressed = simulateSpectroCropReading({
      foFluorescence: 0.42,
      fmFluorescence: 0.85,
      manganesePpmFactor: 0.45,
      phosphorusPpmFactor: 0.48,
    });
    expect(stressed.fvFmRatio).toBeLessThan(0.68);
    expect(stressed.statusFlag).toBe("CRITICAL_PHOTO_INHIBITION");
  });

  it("maintains append-only SHA-256 vault and detects tampering immediately", () => {
    const genesis = createInitialSpectroCropVault();
    const sim = simulateSpectroCropReading(DEFAULT_SPECTROCROP_PARAMS);
    const updated = appendSpectroCropVaultEntry(genesis, "SYNC_VAULT_TEST", sim);
    expect(updated).toHaveLength(2);
    expect(verifySpectroCropVault(updated).valid).toBe(true);

    const tampered = updated.map((e, i) => (i === 1 ? { ...e, note: "TAMPERED" } : e));
    const tamperRes = verifySpectroCropVault(tampered);
    expect(tamperRes.valid).toBe(false);
    expect(tamperRes.reason).toContain("HASH_MISMATCH");
  });

  it("parses NEBULA_N-001 Inspector Key=Value block fail-closed & enforces 5 HOLD gates", () => {
    expect(NEBULA_INSPECTOR_AUDIT_CHECKPOINT.commit).toBe("2f0ee47227e97bdf");
    expect(NEBULA_INSPECTOR_AUDIT_CHECKPOINT.ciAfterCommit).toBe("NOT_YET_VERIFIED");
    expect(NEBULA_INSPECTOR_HOLD_GATES.map((g) => g.key)).toEqual([
      "MELA_RAW",
      "HESTA_MATRIX",
      "GATA6_QUERY",
      "CROSS_SPECIES",
      "UNKNOWN",
    ]);

    const valid = parseInspectorAuditBlock(DEFAULT_INSPECTOR_AUDIT_KV);
    expect(valid.valid).toBe(true);
    expect(valid.commit).toBe("2f0ee47227e97bdf");
    expect(valid.holdKeys).toHaveLength(5);

    expect(parseInspectorAuditBlock("").valid).toBe(false);
    expect(parseInspectorAuditBlock("ROOT=1co-TGPSC-Hold\nUNKNOWN=ALLOW").valid).toBe(false);
  });

  it("enforces PDPC Zero-PII controls, honest sandbox GitHub boundary, S.E.33 frame, Master Export & 7/7 checks", () => {
    expect(PDPC_ZERO_PII_AUDIT_CONTROLS).toHaveLength(4);
    expect(PDPC_ZERO_PII_AUDIT_CONTROLS.every((c) => c.passed)).toBe(true);

    const sim = simulateSpectroCropReading(DEFAULT_SPECTROCROP_PARAMS);
    const vault = appendSpectroCropVaultEntry(createInitialSpectroCropVault(), "EXPORT_TEST", sim);
    const manifest = buildGitHubSyncManifest(vault);
    expect(manifest.targetRepo).toBe("EkaDo-Ekasit/ekadonis-api");
    expect(manifest.targetBranch).toBe("n001-bridge-live");
    expect(manifest.latestUserProvidedCommit).toBe("2f0ee47227e97bdf");
    expect(manifest.ciAfterCommit).toBe("NOT_YET_VERIFIED");
    expect(manifest.sandboxRemotePushSupported).toBe(false);
    expect(manifest.reason).toBe("NO_GIT_REPOSITORY_AND_NO_GITHUB_PAT_IN_SANDBOX");
    expect(manifest.manifestSha256).toHaveLength(64);

    const frame = buildSpectroCropSe33Frame(vault, sim, 77001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "spectrocrop",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 100,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.95,
      spectroCropSync: {
        vaultEntries: vault.length,
        targetRepo: manifest.targetRepo,
        targetBranch: manifest.targetBranch,
        latestCommit: manifest.latestUserProvidedCommit,
        ciAfterCommit: manifest.ciAfterCommit,
        holdGatesCount: manifest.holdGates.length,
        fvFmRatio: sim.fvFmRatio,
        pdpcZeroPiiVerified: true,
        headHash: vault[vault.length - 1].entryHash,
        valid: true,
      },
    });
    expect(md).toContain("[13. SPECTROCROP SEARCH, BDMS/PDPC GUARD & GITHUB SYNC VAULT]");
    expect(md).toContain("COMMIT=2f0ee47227e97bdf");
    expect(md).toContain("CI_AFTER_COMMIT=NOT_YET_VERIFIED");
    expect(md).toContain("SCOPE NOTICE]");

    const selfTest = runAllSpectroCropChecks();
    expect(selfTest.allPassed).toBe(true);
    expect(selfTest.passedCount).toBe(7);
  });
});
