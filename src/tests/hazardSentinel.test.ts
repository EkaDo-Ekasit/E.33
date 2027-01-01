import { describe, expect, it } from "vitest";
import {
  appendHazardLedgerEntry,
  assessHazardObservations,
  assessHazardPayload,
  buildHazardSentinelSe33Frame,
  createInitialHazardLedger,
  HAZARD_SENTINEL_GOVERNANCE,
  HazardObservation,
  HazardState,
  parseIsoTimestampUtc,
  runAllHazardSelfTests,
  summarizeHazardForExport,
  verifyHazardLedger,
} from "../utils/hazardSentinel";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

const NOW = "2026-12-31T12:00:00Z";

function makeObs(overrides: Partial<HazardObservation> = {}): HazardObservation {
  return {
    sensor_id: "WL-01",
    hazard: "flood_water_level",
    value: 1.5,
    unit: "m",
    observed_at: "2026-12-31T11:59:30Z",
    threshold_watch: 2.0,
    threshold_alert: 3.0,
    ...overrides,
  };
}

describe("NS-TC-000001 / Module 61 — Fail-Closed Hazard Sentinel (SIM_ONLY)", () => {
  it("parses timezone-aware ISO timestamps and rejects missing TZ or invalid dates", () => {
    expect(parseIsoTimestampUtc("2026-12-31T12:00:00Z")).toBe(
      parseIsoTimestampUtc("2026-12-31T19:00:00+07:00")
    );
    expect(() => parseIsoTimestampUtc("2026-12-31T12:00:00")).toThrow(
      /timezone/i
    );
    expect(() => parseIsoTimestampUtc("2026-02-30T12:00:00Z")).toThrow();
  });

  it("classifies consensus NORMAL / WATCH / ALERT_REVIEW and fails closed on every unsafe condition", () => {
    expect(assessHazardObservations([], { now: NOW }).state).toBe(
      HazardState.UNKNOWN
    );
    expect(
      assessHazardObservations(
        [makeObs({ hazard: "flood" }), makeObs({ hazard: "smoke" })],
        { now: NOW }
      ).state
    ).toBe(HazardState.UNKNOWN);
    expect(
      assessHazardObservations([makeObs()], { now: NOW, max_age_seconds: 0 })
        .state
    ).toBe(HazardState.UNKNOWN);
    expect(
      assessHazardObservations([makeObs()], { now: "2026-12-31T12:00:00" })
        .state
    ).toBe(HazardState.UNKNOWN);

    expect(
      assessHazardObservations([makeObs({ value: 1.2 })], { now: NOW }).state
    ).toBe(HazardState.NORMAL);
    expect(
      assessHazardObservations([makeObs({ value: 2.0 })], { now: NOW }).state
    ).toBe(HazardState.WATCH);
    expect(
      assessHazardObservations([makeObs({ value: 3.0 })], { now: NOW }).state
    ).toBe(HazardState.ALERT_REVIEW);

    // Disagreement -> UNKNOWN
    const disagree = assessHazardObservations(
      [makeObs({ sensor_id: "A", value: 1.0 }), makeObs({ sensor_id: "B", value: 3.5 })],
      { now: NOW }
    );
    expect(disagree.state).toBe(HazardState.UNKNOWN);
    expect(disagree.reason).toContain("disagree");
    expect(disagree.evidence).toHaveLength(2);

    // Future (>30s) & stale (>max_age_seconds)
    expect(
      assessHazardObservations(
        [makeObs({ observed_at: "2026-12-31T12:01:00Z" })],
        { now: NOW }
      ).state
    ).toBe(HazardState.UNKNOWN);
    expect(
      assessHazardObservations(
        [makeObs({ observed_at: "2026-12-31T11:50:00Z" })],
        { now: NOW, max_age_seconds: 300 }
      ).state
    ).toBe(HazardState.UNKNOWN);

    // Non-finite & watch >= alert
    expect(
      assessHazardObservations([makeObs({ value: Number.POSITIVE_INFINITY })], {
        now: NOW,
      }).state
    ).toBe(HazardState.UNKNOWN);
    expect(
      assessHazardObservations(
        [makeObs({ threshold_watch: 3, threshold_alert: 3 })],
        { now: NOW }
      ).state
    ).toBe(HazardState.UNKNOWN);
  });

  it("validates JSON payloads strictly, emits S.E.33 frame, enforces ledger dedup, exports Section [57]/[58], and passes 8/8 self-tests", () => {
    expect(assessHazardPayload(null, { now: NOW }).state).toBe(
      HazardState.UNKNOWN
    );
    expect(
      assessHazardPayload({ observations: [makeObs()], max_age_seconds: true }, { now: NOW })
        .state
    ).toBe(HazardState.UNKNOWN);
    expect(
      assessHazardPayload({ observations: [{ ...makeObs(), extra_field: 1 }] }, { now: NOW })
        .state
    ).toBe(HazardState.UNKNOWN);

    const ok = assessHazardPayload(
      { observations: [makeObs({ value: 2.5 })], max_age_seconds: 300 },
      { now: NOW }
    );
    expect(ok.state).toBe(HazardState.WATCH);
    expect(ok.mode).toBe("SIM_ONLY");
    expect(ok.requires_human_review).toBe(true);

    const { frame } = buildHazardSentinelSe33Frame(ok, 99201n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialHazardLedger();
    expect(verifyHazardLedger(l0).valid).toBe(true);
    const dup = appendHazardLedgerEntry(l0, {
      category: "HS_INIT",
      targetRef: HAZARD_SENTINEL_GOVERNANCE.moduleId,
      dedupKey: "HS:GENESIS_V1",
      summary: "duplicate",
    });
    expect(dup.duplicateBlocked).toBe(true);

    const summary = summarizeHazardForExport(ok, l0, 1);
    const md = generateMasterExportMarkdown({
      activeMainTab: "hazard_sentinel",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
      hazardSentinel: summary,
    });
    expect(md).toContain("[57. NS-TC-000001 FAIL-CLOSED HAZARD SENTINEL]");
    expect(md).toContain("[58. SCOPE NOTICE]");

    const report = runAllHazardSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
    expect(report.totalCount).toBe(8);
  });
});
