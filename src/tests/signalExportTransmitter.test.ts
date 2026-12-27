import { describe, expect, it } from "vitest";
import {
  appendSignalTxEntry,
  buildSignalExportPacket,
  createInitialSignalTxLedger,
  runAllSignalTxSelfTests,
  serializePacketsToJsonl,
  SIGNAL_TX_BROADCAST_CHANNEL_NAME,
  SIGNAL_TX_GOVERNANCE,
  verifySignalTxLedger,
} from "../utils/signalExportTransmitter";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 49 — Live Signal Export Transmitter", () => {
  it("keeps honesty governance flags locked for local broadcast only", () => {
    expect(SIGNAL_TX_GOVERNANCE.mode).toBe("LOCAL_CLIENT_BROADCAST_ONLY");
    expect(SIGNAL_TX_GOVERNANCE.hardwareRfTx).toBe(false);
    expect(SIGNAL_TX_GOVERNANCE.cloudWebhookEnabled).toBe(false);
    expect(SIGNAL_TX_GOVERNANCE.noFakeTransmission).toBe(true);
    expect(SIGNAL_TX_GOVERNANCE.secretLeakGuard).toBe("ACTIVE");
    expect(SIGNAL_TX_GOVERNANCE.autoMerge).toBe(false);
    expect(SIGNAL_TX_GOVERNANCE.autoDeploy).toBe(false);
  });

  it("builds valid S.E.33 signal packets with exact 180-degree wave inversion, clean secret guard, and JSONL output", () => {
    const p1 = buildSignalExportPacket({
      packetSeq: 1,
      seqId: 50001n,
      rateHz: 1,
      phase: 0.15,
      timestampIso: "2026-12-20T08:31:00.000Z",
    });
    const p2 = buildSignalExportPacket({
      packetSeq: 2,
      seqId: 50002n,
      rateHz: 2,
      phase: 0.4,
      timestampIso: "2026-12-20T08:31:00.500Z",
    });

    expect(p1.frame.isValid).toBe(true);
    expect(p1.frame.header.magic).toBe(0x33);
    expect(p1.packet.se33Valid).toBe(true);
    expect(p1.packet.secretGuardClean).toBe(true);
    expect(p1.packet.channelName).toBe(SIGNAL_TX_BROADCAST_CHANNEL_NAME);
    expect(p1.packet.sampleValue + p1.packet.invertedSampleValue).toBeCloseTo(
      0,
      3
    );
    expect(p1.packet.busB.stellaVerifiedCount).toBe(0);
    expect(p1.packet.busB.stellaPendingCount).toBe(6);

    const jsonl = serializePacketsToJsonl([p1.packet, p2.packet]);
    const lines = jsonl.trim().split("\n");
    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0]).packetSeq).toBe(1);
    expect(JSON.parse(lines[1]).packetSeq).toBe(2);
  });

  it("enforces SHA-256 ledger dup guard, updates Export Section [45] + [46], and passes 6/6 self-tests", () => {
    const l0 = createInitialSignalTxLedger();
    expect(verifySignalTxLedger(l0).valid).toBe(true);

    const dup = appendSignalTxEntry(l0, {
      category: "TX_INIT",
      targetRef: SIGNAL_TX_BROADCAST_CHANNEL_NAME,
      dedupKey: "SIGNAL_TX:INIT_LOCAL_BROADCAST_V1",
      summary: "Duplicate test",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const md = generateMasterExportMarkdown({
      activeMainTab: "signal_export_transmitter",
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
    expect(md).toContain(
      "[45. NS-TC-000001 LIVE SIGNAL EXPORT TRANSMITTER (TX)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    const st = runAllSignalTxSelfTests();
    expect(st.allPassed).toBe(true);
    expect(st.passedCount).toBe(6);
  });
});
