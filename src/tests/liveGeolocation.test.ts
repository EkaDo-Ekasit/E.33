import { describe, expect, it } from "vitest";
import {
  appendLiveGeolocationEntry,
  buildLiveLocationSe33Frame,
  classifyGeolocationErrorCode,
  computeHaversineMeters,
  createGeoFixRecord,
  createInitialLiveGeolocationLedger,
  formatAccuracyLabel,
  formatCoordinates,
  isValidLatLng,
  LIVE_GEOLOCATION_GOVERNANCE,
  runAllLiveGeolocationSelfTests,
  summarizeLiveGeolocationForExport,
  verifyLiveGeolocationLedger,
} from "../utils/liveGeolocation";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 54 — Live Geolocation Access on App Entry", () => {
  it("enforces zero fabricated coordinates, valid attribution ID, and honest empty formatting", () => {
    expect(LIVE_GEOLOCATION_GOVERNANCE.noFabricatedCoords).toBe(true);
    expect(LIVE_GEOLOCATION_GOVERNANCE.internalAttributionId).toBe(
      "gmp_mcp_codeassist_v1_aistudio"
    );
    expect(isValidLatLng(13.7563, 100.5018)).toBe(true);
    expect(isValidLatLng(91, 100)).toBe(false);
    expect(formatCoordinates(null, null)).toBe("ยังไม่มีพิกัดจริง");
    expect(formatAccuracyLabel(null).label).toBe("UNKNOWN");
    expect(formatAccuracyLabel(15).tone).toBe("emerald");
  });

  it("computes Haversine distances, classifies error codes, and produces SHA-256 geo fix records", () => {
    const zeroDist = computeHaversineMeters(13.7563, 100.5018, 13.7563, 100.5018);
    expect(zeroDist).toBe(0);
    const approxKm = computeHaversineMeters(13.7563, 100.5018, 13.7653, 100.5018);
    expect(approxKm).toBeGreaterThan(980);
    expect(approxKm).toBeLessThan(1020);

    expect(classifyGeolocationErrorCode(1).status).toBe("PERMISSION_DENIED");
    expect(classifyGeolocationErrorCode(2).status).toBe("POSITION_UNAVAILABLE");
    expect(classifyGeolocationErrorCode(3).status).toBe("TIMEOUT");

    const f1 = createGeoFixRecord(
      { latitude: 13.7563, longitude: 100.5018, accuracy: 20 },
      "getCurrentPosition",
      1766361600000,
      null
    );
    expect(f1.sha256).toHaveLength(64);
    expect(f1.distanceFromPrevMeters).toBe(0);
  });

  it("emits valid S.E.33 frame, verifies append-only ledger, exports Section [50]/[51], and passes 6/6 self-tests", () => {
    const f1 = createGeoFixRecord(
      { latitude: 13.7563, longitude: 100.5018, accuracy: 18 },
      "getCurrentPosition",
      1766361600000,
      null
    );
    const { frame } = buildLiveLocationSe33Frame(f1, "GRANTED", 94001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const emptyFrame = buildLiveLocationSe33Frame(null, "PERMISSION_DENIED", 94002n);
    expect(emptyFrame.frame.isValid).toBe(true);
    expect(emptyFrame.payloadText).toContain('"hasRealFix":false');

    const l0 = createInitialLiveGeolocationLedger();
    expect(verifyLiveGeolocationLedger(l0).valid).toBe(true);
    const dup = appendLiveGeolocationEntry(l0, {
      category: "GEO_INIT",
      targetRef: "LIVE_GEOLOCATION_ACCESS",
      dedupKey: "LIVE_GEO:GENESIS_V1",
      summary: "dup",
    });
    expect(dup.duplicateBlocked).toBe(true);
    expect(dup.appended).toBe(false);

    const summary = summarizeLiveGeolocationForExport({
      fixes: [f1],
      status: "GRANTED",
      permissionState: "granted",
      weather: null,
      ledger: l0,
    });

    const md = generateMasterExportMarkdown({
      activeMainTab: "live_geolocation",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
      liveGeolocation: summary,
    });
    expect(md).toContain("[50. NS-TC-000001 LIVE GEOLOCATION ACCESS]");
    expect(md).toContain("HasRealFix=TRUE");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllLiveGeolocationSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(6);
  });
});
