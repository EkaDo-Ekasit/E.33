import { describe, expect, it } from "vitest";
import {
  appendCompassLedgerEntry,
  applyMagneticDeclination,
  buildLiveCompassSe33Frame,
  circularSmoothHeading,
  computeBackAzimuth,
  computeCompassDistanceMeters,
  computeForwardBearingDeg,
  computeHeadingStability,
  computeSignedTurnGuidance,
  computeSolarPosition,
  createCompassReading,
  createInitialCompassLedger,
  formatCompassHistoryCsv,
  formatDistanceLabel,
  headingToCardinal,
  headingToCardinal16,
  LIVE_COMPASS_GOVERNANCE,
  normalizeHeadingDeg,
  parseOrientationEvent,
  runAllLiveCompassSelfTests,
  summarizeLiveCompassForExport,
  verifyLiveCompassLedger,
} from "../utils/liveCompassCircuit";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 56 — Live Compass Circuit on App Entry", () => {
  it("normalizes angles, maps cardinals honestly, and smooths across 0°/360°", () => {
    expect(LIVE_COMPASS_GOVERNANCE.noFabricatedHeading).toBe(true);
    expect(normalizeHeadingDeg(-15)).toBe(345);
    expect(headingToCardinal(null).code).toBe("--");
    expect(headingToCardinal(359.5).code).toBe("N");
    expect(headingToCardinal(90).code).toBe("E");
    expect(headingToCardinal16(22.5).code).toBe("NNE");
    expect(headingToCardinal16(202.5).code).toBe("SSW");
    expect(headingToCardinal16(null).code).toBe("--");

    const wrap = circularSmoothHeading(359, 1, 0.5);
    expect(wrap === 0 || wrap >= 359.5 || wrap <= 0.5).toBe(true);
  });

  it("distinguishes iOS webkitCompassHeading, absolute orientation, and relative alpha", () => {
    const ios = parseOrientationEvent({
      webkitCompassHeading: 120.5,
      webkitCompassAccuracy: 10,
      beta: 4,
      gamma: -1,
    });
    expect(ios?.source).toBe("WEBKIT_COMPASS");
    expect(ios?.isTrueNorth).toBe(true);
    expect(ios?.rawHeadingDeg).toBe(120.5);

    const abs = parseOrientationEvent({ alpha: 90, absolute: true });
    expect(abs?.source).toBe("ABSOLUTE_ORIENTATION");
    expect(abs?.isTrueNorth).toBe(true);
    expect(abs?.rawHeadingDeg).toBe(270);

    const rel = parseOrientationEvent({ alpha: 90, absolute: false });
    expect(rel?.source).toBe("RELATIVE_ALPHA");
    expect(rel?.isTrueNorth).toBe(false);
  });

  it("computes declination, back azimuth, signed turn guidance, waypoint bearing, solar position, stability, and CSV export", () => {
    expect(applyMagneticDeclination(358, 5)).toBe(3);
    expect(applyMagneticDeclination(2, -5)).toBe(357);
    expect(applyMagneticDeclination(10, 99)).toBe(55); // clamped to +45
    expect(computeBackAzimuth(45)).toBe(225);
    expect(computeBackAzimuth(270)).toBe(90);

    const turnLeft = computeSignedTurnGuidance(10, 350);
    expect(turnLeft.direction).toBe("LEFT");
    expect(turnLeft.absDeg).toBe(20);

    const turnRight = computeSignedTurnGuidance(350, 10);
    expect(turnRight.direction).toBe("RIGHT");
    expect(turnRight.absDeg).toBe(20);

    const onTarget = computeSignedTurnGuidance(90, 91.5, 2);
    expect(onTarget.direction).toBe("ON_TARGET");

    const brg = computeForwardBearingDeg(13.7563, 100.5018, 13.7663, 100.5018);
    expect(brg !== null && (brg < 1 || brg > 359)).toBe(true);
    const dist = computeCompassDistanceMeters(13.7563, 100.5018, 13.7663, 100.5018);
    expect(dist).toBeGreaterThan(1090);
    expect(dist).toBeLessThan(1130);
    expect(formatDistanceLabel(dist)).toContain("กม.");
    expect(formatDistanceLabel(420)).toBe("420 ม.");

    const sun = computeSolarPosition(13.7563, 100.5018, new Date("2026-06-21T05:00:00Z"));
    expect(sun?.isDaylight).toBe(true);
    expect(sun!.altitudeDeg).toBeGreaterThan(50);

    const r1 = createCompassReading({
      rawHeadingDeg: 45,
      source: "ABSOLUTE_ORIENTATION",
      isTrueNorth: true,
      accuracyDeg: 8,
      pitchBetaDeg: 1,
      rollGammaDeg: 0,
      timestampMs: 1766361600000,
    });
    const r2 = createCompassReading({
      rawHeadingDeg: 46,
      source: "ABSOLUTE_ORIENTATION",
      isTrueNorth: true,
      accuracyDeg: 8,
      pitchBetaDeg: 1,
      rollGammaDeg: 0,
      timestampMs: 1766361601000,
    });
    const stab = computeHeadingStability([r1, r2]);
    expect(stab.quality).toBe("STEADY");
    expect(stab.stabilityPct).toBeGreaterThan(99);

    const csv = formatCompassHistoryCsv([r1, r2]);
    expect(csv.split("\n").length).toBe(3);
    expect(csv).toContain("readingId,capturedAtIso,headingDeg");
    expect(csv).toContain(r1.readingId);
  });

  it("emits valid S.E.33 frame, enforces SHA-256 ledger dedup guard, exports Section [52]/[53], and passes 10/10 self-tests", () => {
    const sample = createCompassReading({
      rawHeadingDeg: 42.5,
      source: "ABSOLUTE_ORIENTATION",
      isTrueNorth: true,
      accuracyDeg: 12,
      pitchBetaDeg: 1.5,
      rollGammaDeg: -0.5,
      timestampMs: 1766361600000,
    });
    const { frame } = buildLiveCompassSe33Frame(sample, "LIVE_TRUE_NORTH", 96001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialCompassLedger();
    expect(verifyLiveCompassLedger(l0).valid).toBe(true);
    const dup = appendCompassLedgerEntry(l0, {
      category: "CMP_INIT",
      targetRef: "LIVE_COMPASS_CIRCUIT",
      dedupKey: "LIVE_COMPASS:GENESIS_V1",
      summary: "dup",
    });
    expect(dup.duplicateBlocked).toBe(true);
    expect(dup.appended).toBe(false);

    const summary = summarizeLiveCompassForExport({
      reading: sample,
      status: "LIVE_TRUE_NORTH",
      totalSamples: 1,
      ledger: l0,
    });
    const md = generateMasterExportMarkdown({
      activeMainTab: "live_compass_circuit",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
      liveCompassCircuit: summary,
    });
    expect(md).toContain("[52. NS-TC-000001 LIVE COMPASS CIRCUIT]");
    expect(md).toContain("HasRealHeading=TRUE");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllLiveCompassSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(10);
    expect(report.totalCount).toBe(10);
  });
});
