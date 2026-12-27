import { describe, expect, it } from "vitest";
import {
  ALL_PORT_GOVERNANCE,
  appendAllPortEntry,
  buildAllPortSe33Frame,
  buildUnifiedAllPortSnapshot,
  createInitialAllPortLedger,
  runAllPortCircuitSelfTests,
  UNIFIED_CIRCUIT_WIRES,
  verifyAllPortLedger,
} from "../utils/unifiedAllPortCircuit";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 51 — Unified All-Port Circuit Patchbay", () => {
  it("registers all 15 ports on one board with strict BUS_A != BUS_B isolation and honest offline airlock flags", () => {
    expect(ALL_PORT_GOVERNANCE.totalPorts).toBe(15);
    expect(ALL_PORT_GOVERNANCE.noFakeData).toBe(true);
    expect(ALL_PORT_GOVERNANCE.hardwareRfTx).toBe(false);
    expect(ALL_PORT_GOVERNANCE.hardwareConnected).toBe(false);

    const snap = buildUnifiedAllPortSnapshot({
      rxBySource: {},
      busySource: {},
      gmailConnected: false,
      gmailEmail: null,
      txRunning: true,
      txRateHz: 1,
      txPacketsSent: 5,
      crossTabRxCount: 1,
      frameCount: 10,
      feedbackPhase: 0.25,
    });

    expect(snap.ports).toHaveLength(15);
    expect(snap.ports.filter((p) => p.column === "RX")).toHaveLength(6);
    expect(snap.ports.filter((p) => p.column === "CORE")).toHaveLength(5);
    expect(snap.ports.filter((p) => p.column === "TX")).toHaveLength(4);
    expect(snap.busB.verifiedCount).toBe(0);
    expect(snap.busB.pendingCount).toBe(6);

    const ids = new Set(snap.ports.map((p) => p.id));
    for (const wire of UNIFIED_CIRCUIT_WIRES) {
      expect(ids.has(wire.from)).toBe(true);
      expect(ids.has(wire.to)).toBe(true);
    }
    expect(
      UNIFIED_CIRCUIT_WIRES.some(
        (w) =>
          (w.from === "PORT-BUS-A" && w.to === "PORT-BUS-B") ||
          (w.from === "PORT-BUS-B" && w.to === "PORT-BUS-A")
      )
    ).toBe(false);
  });

  it("encodes valid S.E.33 sync frames, enforces SHA-256 ledger dup guard, updates Export [47]/[48], and passes 6/6 self-tests", () => {
    const snap = buildUnifiedAllPortSnapshot({
      rxBySource: {},
      busySource: {},
      gmailConnected: false,
      gmailEmail: null,
      txRunning: true,
      txRateHz: 2,
      txPacketsSent: 8,
      crossTabRxCount: 0,
      frameCount: 20,
    });
    const { frame } = buildAllPortSe33Frame(snap, 81001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialAllPortLedger();
    expect(verifyAllPortLedger(l0).valid).toBe(true);
    const dup = appendAllPortEntry(l0, {
      category: "PATCH_INIT",
      targetRef: "ALL_PORT_PATCHBAY",
      dedupKey: "ALL_PORT:INIT_15_NODES_V1",
      summary: "dup",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const md = generateMasterExportMarkdown({
      activeMainTab: "unified_all_port_circuit",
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
    expect(md).toContain("[47. NS-TC-000001 UNIFIED ALL-PORT CIRCUIT PATCHBAY]");
    expect(md).toContain("SCOPE NOTICE]");

    const st = runAllPortCircuitSelfTests();
    expect(st.allPassed).toBe(true);
    expect(st.passedCount).toBe(6);
  });
});
