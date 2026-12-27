import { describe, expect, it } from "vitest";
import {
  appendWeiboSnapshotEntry,
  buildWeiboSnapshotSe33Frame,
  checkThermodynamicEntropyBoundary,
  createInitialWeiboSnapshotLedger,
  evaluateCrossProviderPooling,
  parseChineseHeatLabel,
  runAllWeiboSnapshotSelfTests,
  verifyWeiboSnapshotLedger,
  WEIBO_OBSERVED_SOURCES,
  WEIBO_SNAPSHOT_SPEC,
} from "../utils/weiboEntropySnapshot";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001_WEIBO_LATE_SNAPSHOT_2026-12-12", () => {
  it("parses raw 万 labels and verifies RANKING_IS Shannon entropy parity", () => {
    expect(parseChineseHeatLabel("116.3万")).toBe(1_163_000);
    expect(parseChineseHeatLabel("83.9万")).toBe(839_000);
    expect(parseChineseHeatLabel("64万")).toBe(640_000);
    expect(parseChineseHeatLabel("108万")).toBe(1_080_000);

    const rankingIs = WEIBO_OBSERVED_SOURCES[0];
    expect(rankingIs.sourceId).toBe("RANKING_IS");
    expect(rankingIs.entropy.n).toBe(3);
    expect(rankingIs.entropy.sum).toBe(2_642_000);
    expect(rankingIs.entropy.probabilities[0]).toBeCloseTo(0.440196821, 8);
    expect(rankingIs.entropy.probabilities[1]).toBeCloseTo(0.317562453, 8);
    expect(rankingIs.entropy.probabilities[2]).toBeCloseTo(0.242240727, 8);
    expect(rankingIs.entropy.shannonHBits).toBeCloseTo(1.542126, 5);
    expect(rankingIs.entropy.hMaxBits).toBeCloseTo(1.584963, 5);
    expect(rankingIs.entropy.hNormalized).toBeCloseTo(0.972973, 5);
  });

  it("preserves TUNBANG N=1 edge case and WHATSHOT_TOP / HOTFLASHNEWS NOT_CALCULATED states", () => {
    const tunbang = WEIBO_OBSERVED_SOURCES[1];
    expect(tunbang.entropy.n).toBe(1);
    expect(tunbang.entropy.shannonHBits).toBe(0);
    expect(tunbang.entropy.hMaxBits).toBe(0);
    expect(tunbang.entropy.hNormalized).toBe("UNDEFINED");
    expect(tunbang.timezone).toBe("NOT_STATED");

    const whatshot = WEIBO_OBSERVED_SOURCES[2];
    expect(whatshot.entropy.shannonHBits).toBe("NOT_CALCULATED");
    expect(whatshot.entropy.reason).toBe("NO_COMPATIBLE_HEAT_VECTOR");

    const hotflash = WEIBO_OBSERVED_SOURCES[3];
    expect(hotflash.entropy.shannonHBits).toBe("NOT_CALCULATED");
    expect(hotflash.entropy.reason).toBe("NO_COMPLETE_WEIBO_ONLY_HEAT_VECTOR");
  });

  it("enforces NO_CROSS_PROVIDER_POOLING=TRUE and ENTROPY_BOUNDARY (BIT vs J_MOL-1_K-1)", () => {
    expect(WEIBO_SNAPSHOT_SPEC.noCrossProviderPooling).toBe(true);

    const pooled = evaluateCrossProviderPooling(["RANKING_IS", "TUNBANG"]);
    expect(pooled.allowed).toBe(false);
    expect(pooled.reason).toContain("NO_CROSS_PROVIDER_POOLING=TRUE");

    const single = evaluateCrossProviderPooling(["RANKING_IS"]);
    expect(single.allowed).toBe(true);

    const mol = checkThermodynamicEntropyBoundary("Map Weibo H to MOLECULAR_ENTROPY");
    const gibbs = checkThermodynamicEntropyBoundary("Estimate GIBBS_FREE_ENERGY from heat");
    const trans = checkThermodynamicEntropyBoundary("Compute TRANSLATION_PROBABILITY");
    const pep = checkThermodynamicEntropyBoundary("Predict PEPTIDE_GENERATION_PROBABILITY");
    expect(mol.allowed).toBe(false);
    expect(gibbs.allowed).toBe(false);
    expect(trans.allowed).toBe(false);
    expect(pep.allowed).toBe(false);

    const validClaim = checkThermodynamicEntropyBoundary("Shannon H in BIT for top-3 visible topics.");
    expect(validClaim.allowed).toBe(true);
  });

  it("maintains append-only SHA-256 ledger, emits valid S.E.33 frame, renders Export Section 29, and passes 6/6 self-tests", () => {
    const l0 = createInitialWeiboSnapshotLedger();
    const l1 = appendWeiboSnapshotEntry(l0, {
      sourceId: "HOTFLASHNEWS",
      summary: "Confirmed CROSS_PLATFORM_HEAT_INDEX=3215 across 13 platforms (not native Weibo heat).",
    });
    expect(l1.length).toBe(3);
    expect(l1[0].hash).toBe(l0[0].hash);
    expect(verifyWeiboSnapshotLedger(l1).valid).toBe(true);

    const frame = buildWeiboSnapshotSe33Frame(l1, 9301n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "weibo_snapshot",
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
    expect(md).toContain("[29. NS-TC-000001 WEIBO LATE SNAPSHOT (2026-12-12 | SHANNON BIT BOUNDARY)]");
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllWeiboSnapshotSelfTests().allPassed).toBe(true);
  });
});
