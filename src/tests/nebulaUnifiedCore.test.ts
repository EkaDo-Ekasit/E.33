import { describe, expect, it } from "vitest";
import {
  appendNebulaCoreEntry,
  buildNebulaCoreSe33Frame,
  buildNebulaHexDump,
  createInitialNebulaCoreLedger,
  NEBULA_CIRCUIT_REGISTRY,
  NEBULA_CORE_GOVERNANCE,
  NEBULA_RELATION_REGISTRY,
  nebulaUnifiedGetCycles,
  nebulaUnifiedGetEvents,
  nebulaUnifiedGetIssues,
  nebulaUnifiedInit,
  nebulaUnifiedRun,
  nebulaUnifiedScan,
  runAllNebulaCoreSelfTests,
  summarizeEvidenceDistribution,
  verifyNebulaCoreLedger,
} from "../utils/nebulaUnifiedCore";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 52 — NEBULA-STELLA Unified Core (AArch64)", () => {
  it("matches exact assembly circuit & relation layouts with zero SOURCE_VERIFIED claims", () => {
    expect(NEBULA_CORE_GOVERNANCE.project).toBe("NS-NEBULA-AUTO-CORE-001");
    expect(NEBULA_CORE_GOVERNANCE.eventCapacity).toBe(128);
    expect(NEBULA_CIRCUIT_REGISTRY).toHaveLength(4);
    expect(NEBULA_RELATION_REGISTRY).toHaveLength(12);

    const dist = summarizeEvidenceDistribution();
    expect(dist[1]).toBe(0); // SOURCE_VERIFIED
    expect(dist[2]).toBe(2); // COMPANY_REPORTED
    expect(dist[3]).toBe(1); // HISTORICAL
    expect(dist[4]).toBe(2); // UNVERIFIED
    expect(dist[5]).toBe(7); // MODEL_HYPOTHESIS

    const hexCircuit = buildNebulaHexDump("circuit_registry", nebulaUnifiedInit());
    expect(hexCircuit).toHaveLength(4);
    expect(hexCircuit[0].offsetHex).toBe("0x0000");
    expect(hexCircuit[0].bytesHex).toContain("01 00 00 00");
    expect(hexCircuit[3].bytesHex).toContain("09 00 00 00");
  });

  it("emulates init/scan/run faithfully, detects invalid circuit IDs, and saturates at 128 events", () => {
    let vm = nebulaUnifiedInit();
    const run1 = nebulaUnifiedRun(vm);
    vm = run1.vm;

    expect(run1.ret).toBe(1);
    expect(nebulaUnifiedGetCycles(vm)).toBe(1);
    expect(vm.scannedRelations).toBe(12);
    expect(nebulaUnifiedGetIssues(vm)).toBe(0);
    expect(nebulaUnifiedGetEvents(vm)).toBe(5);
    expect(vm.events.map((e) => e.eventCode)).toEqual([500, 101, 102, 103, 104]);

    const fault = nebulaUnifiedScan(nebulaUnifiedInit(), [
      ...NEBULA_RELATION_REGISTRY,
      { index: 12, sourceId: 900, targetId: 901, circuitId: 99, evidenceState: 0, evidenceLabel: "UNKNOWN" },
      { index: 13, sourceId: 902, targetId: 903, circuitId: 0, evidenceState: 0, evidenceLabel: "UNKNOWN" },
    ]);
    expect(fault.scannedCount).toBe(14);
    expect(fault.issueCount).toBe(2);

    let capVm = nebulaUnifiedInit();
    for (let i = 0; i < 26; i++) {
      capVm = nebulaUnifiedRun(capVm).vm;
    }
    expect(capVm.cycles).toBe(26);
    expect(capVm.eventCount).toBe(128);
    expect(capVm.droppedEvents).toBe(2);
  });

  it("encodes valid S.E.33 frame, enforces SHA-256 ledger dup guard, updates Export [48]/[49], and passes 6/6 self-tests", () => {
    const vm = nebulaUnifiedRun(nebulaUnifiedInit()).vm;
    const { frame } = buildNebulaCoreSe33Frame(vm, 91001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialNebulaCoreLedger();
    expect(verifyNebulaCoreLedger(l0).valid).toBe(true);
    const dup = appendNebulaCoreEntry(l0, {
      category: "CORE_INIT",
      targetRef: NEBULA_CORE_GOVERNANCE.project,
      dedupKey: "NEBULA_CORE:INIT_4CIRCUITS_12RELS_V1",
      summary: "dup",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const md = generateMasterExportMarkdown({
      activeMainTab: "nebula_unified_core",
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
    expect(md).toContain("[48. NS-TC-000001 NEBULA-STELLA UNIFIED CORE (AArch64)]");
    expect(md).toContain("SCOPE NOTICE]");

    const st = runAllNebulaCoreSelfTests();
    expect(st.allPassed).toBe(true);
    expect(st.passedCount).toBe(6);
  });
});
