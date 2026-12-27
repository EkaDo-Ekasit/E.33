import { describe, expect, it } from "vitest";
import {
  appendBgRuntimeEntry,
  BG_CHANNEL_NODES,
  BG_RUNTIME_GOVERNANCE,
  buildBgRuntimeSe33Frame,
  computeBgFnv1a64Hex,
  createBgJob,
  createInitialBgRuntimeLedger,
  createInitialBgSnapshot,
  executeBgJobSynchronously,
  runAllBgRuntimeSelfTests,
  summarizeBgRuntimeForExport,
  verifyBgRuntimeLedger,
} from "../utils/backgroundRuntimeCircuit";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 55 — Background Runtime Circuit", () => {
  it("defines 8 real runtime channels and honest OS-daemon sandbox boundary", () => {
    expect(BG_CHANNEL_NODES).toHaveLength(8);
    expect(BG_RUNTIME_GOVERNANCE.osDaemonWhenBrowserClosed).toBe(false);
    expect(BG_RUNTIME_GOVERNANCE.autoMerge).toBe(false);
    expect(BG_RUNTIME_GOVERNANCE.autoDeploy).toBe(false);
  });

  it("computes deterministic FNV-1a-64 checksums and executes queued background jobs", () => {
    const h1 = computeBgFnv1a64Hex("PEANYA");
    const h2 = computeBgFnv1a64Hex("PEANYA");
    expect(h1).toHaveLength(16);
    expect(h1).toBe(h2);

    const queued = createBgJob({
      kind: "INTEGRITY_AUDIT",
      label: "Unit Audit",
      payload: "NS-TC-000001",
      queuedWhileOffline: true,
    });
    expect(queued.state).toBe("QUEUED");
    expect(queued.queuedWhileOffline).toBe(true);

    const done = executeBgJobSynchronously(queued);
    expect(done.state).toBe("COMPLETED");
    expect(done.checksumFnv64).toHaveLength(16);
    expect(done.detail).toContain("PEANYA=");
  });

  it("emits valid S.E.33 frame, enforces SHA-256 ledger dedup guard, exports Section [51]/[52], and passes 6/6 self-tests", () => {
    const snap = {
      ...createInitialBgSnapshot(),
      workerStatus: "RUNNING" as const,
      workerTicks: 7,
      swStatus: "ACTIVE" as const,
    };
    const { frame } = buildBgRuntimeSe33Frame(snap, 95001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialBgRuntimeLedger();
    expect(verifyBgRuntimeLedger(l0).valid).toBe(true);
    const dup = appendBgRuntimeEntry(l0, {
      category: "BG_INIT",
      targetRef: "BACKGROUND_RUNTIME_CIRCUIT",
      dedupKey: "BG_RUNTIME:GENESIS_V1",
      summary: "dup",
    });
    expect(dup.duplicateBlocked).toBe(true);
    expect(dup.appended).toBe(false);

    const summary = summarizeBgRuntimeForExport(snap, l0);
    const md = generateMasterExportMarkdown({
      activeMainTab: "background_runtime_circuit",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
      backgroundRuntimeCircuit: summary,
    });
    expect(md).toContain("[51. NS-TC-000001 BACKGROUND RUNTIME CIRCUIT]");
    expect(md).toContain("Worker=RUNNING");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllBgRuntimeSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(6);
  });
});
