import { describe, expect, it } from "vitest";
import {
  appendInboundBridgeEntry,
  buildInboundSe33Frame,
  createInitialInboundBridgeLedger,
  INBOUND_BRIDGE_GOVERNANCE,
  INBOUND_PUBLIC_SOURCES,
  parseLocalFileInboundContent,
  parseNoaaKpPayload,
  parseOpenMeteoPayload,
  parseUsgsQuakesPayload,
  runAllInboundBridgeSelfTests,
  validateCustomInboundUrl,
  verifyInboundBridgeLedger,
} from "../utils/inboundExternalBridge";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 50 — Live Inbound External Bridge (RX)", () => {
  it("defines 3 real CORS-open public HTTPS telemetry sources with strict no-fake-data governance", () => {
    expect(INBOUND_PUBLIC_SOURCES).toHaveLength(3);
    expect(INBOUND_BRIDGE_GOVERNANCE.noFakeData).toBe(true);
    expect(INBOUND_BRIDGE_GOVERNANCE.inMemoryOAuthOnly).toBe(true);
    expect(INBOUND_BRIDGE_GOVERNANCE.strictHttpsCustomUrl).toBe(true);
    for (const src of INBOUND_PUBLIC_SOURCES) {
      expect(src.endpointUrl?.startsWith("https://")).toBe(true);
      expect(src.requiresAuth).toBe(false);
    }
  });

  it("parses NOAA Kp, Open-Meteo, and USGS payloads cleanly and blocks unsafe URLs / secret files", () => {
    const noaa = parseNoaaKpPayload(
      [
        ["time_tag", "Kp"],
        ["2026-12-20 08:00:00.000", "4.33"],
      ],
      "2026-12-20T08:36:00.000Z"
    );
    expect(noaa.status).toBe("LIVE_OK");
    expect(noaa.primaryMetricValue).toBe(4.33);

    const meteo = parseOpenMeteoPayload(
      {
        current: {
          temperature_2m: 32,
          relative_humidity_2m: 60,
          surface_pressure: 1013.25,
          wind_speed_10m: 8,
        },
      },
      "2026-12-20T08:36:00.000Z"
    );
    expect(meteo.status).toBe("LIVE_OK");
    expect(meteo.normalizedSignal).toBeCloseTo(0, 3);

    const usgs = parseUsgsQuakesPayload(
      { features: [{ properties: { mag: 3.1 } }] },
      "2026-12-20T08:36:00.000Z"
    );
    expect(usgs.status).toBe("LIVE_OK");
    expect(usgs.primaryMetricValue).toBe(3.1);

    expect(validateCustomInboundUrl("http://example.com").valid).toBe(false);
    expect(validateCustomInboundUrl("https://localhost/api").valid).toBe(false);
    expect(validateCustomInboundUrl("https://192.168.1.1/data").valid).toBe(false);
    expect(validateCustomInboundUrl("https://api.open-meteo.com/v1/forecast").valid).toBe(true);

    const safeFile = parseLocalFileInboundContent({
      filename: "sample.csv",
      content: "t,v\n1,10\n2,20\n",
    });
    expect(safeFile.status).toBe("LIVE_OK");

    const leakFile = parseLocalFileInboundContent({
      filename: "secret.txt",
      content: "API_KEY=demo_secret_token_value_99999",
    });
    expect(leakFile.status).toBe("BLOCKED_GUARD");
    expect(leakFile.secretGuardClean).toBe(false);
  });

  it("wraps inbound samples in valid S.E.33 frames, enforces ledger dup guard, updates Export [46]/[47], and passes 6/6 self-tests", () => {
    const noaa = parseNoaaKpPayload(
      [
        ["time_tag", "Kp"],
        ["2026-12-20 08:00:00.000", "2.5"],
      ],
      "2026-12-20T08:36:00.000Z"
    );
    const { frame } = buildInboundSe33Frame(noaa, 70001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialInboundBridgeLedger();
    expect(verifyInboundBridgeLedger(l0).valid).toBe(true);
    const dup = appendInboundBridgeEntry(l0, {
      category: "RX_INIT",
      targetRef: "INBOUND_BRIDGE_RX",
      dedupKey: "INBOUND_BRIDGE:INIT_REAL_RX_V1",
      summary: "dup",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const md = generateMasterExportMarkdown({
      activeMainTab: "inbound_external_bridge",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
    });
    expect(md).toContain("[46. NS-TC-000001 LIVE INBOUND EXTERNAL BRIDGE (RX)]");
    expect(md).toContain("SCOPE NOTICE]");

    const st = runAllInboundBridgeSelfTests();
    expect(st.allPassed).toBe(true);
    expect(st.passedCount).toBe(6);
  });
});
