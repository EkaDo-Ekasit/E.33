import { describe, expect, it } from "vitest";
import {
  appendNebulaLabLedgerEntry,
  buildNebulaLabSe33Frame,
  computeSampleSha256,
  createInitialNebulaLabLedger,
  createInitialNebulaLabState,
  formatEventsJsonl,
  NEBULA_LAB_DEFAULT_SAMPLE_CONTENT,
  NEBULA_LAB_GOVERNANCE,
  NEBULA_LAB_ROOT,
  NEBULA_LAB_SAMPLE_PATH,
  resolveSandboxPath,
  runAllNebulaLabSelfTests,
  runFullNebulaLabSimulation,
  stepNebulaLabSimulation,
  summarizeNebulaLabForExport,
  verifyNebulaLabLedger,
  verifySampleIntegrity,
} from "../utils/nebulaSafeLab";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 57 — NEBULA Safe Sandbox Lab", () => {
  it("runs the exact 4-stage Python lifecycle with deterministic SHA-256 and JSONL output", () => {
    expect(NEBULA_LAB_GOVERNANCE.noExternalAccess).toBe(true);
    expect(NEBULA_LAB_GOVERNANCE.isolatedVirtualFs).toBe(true);

    const run = runFullNebulaLabSimulation(createInitialNebulaLabState(), {
      timestampIso: "2026-12-22T00:00:00.000Z",
    });
    expect(run.state.runCount).toBe(1);
    expect(run.state.stage).toBe("SIMULATION_COMPLETE");
    expect(run.state.virtualFilePath).toBe(NEBULA_LAB_SAMPLE_PATH);
    expect(run.state.virtualFileContent).toBe(NEBULA_LAB_DEFAULT_SAMPLE_CONTENT);
    expect(run.digest).toBe(computeSampleSha256(NEBULA_LAB_DEFAULT_SAMPLE_CONTENT));

    expect(run.newEvents.map((e) => e.event)).toEqual([
      "LAB_INITIALIZED",
      "LOADER_START",
      "PAYLOAD_EXECUTED",
      "SIMULATION_COMPLETE",
    ]);

    const jsonl = formatEventsJsonl(run.state.events);
    const parsed = jsonl
      .split("\n")
      .map((line) => JSON.parse(line) as { event: string; details: unknown });
    expect(parsed).toHaveLength(4);
    expect(parsed[0].details).toBe("NEBULA");
    expect(parsed[3].details).toBe("No external access");

    // Step-by-step restarts cleanly on next run
    const nextStep = stepNebulaLabSimulation(run.state, {
      timestampIso: "2026-12-22T00:00:05.000Z",
    });
    expect(nextStep.state.runCount).toBe(2);
    expect(nextStep.state.stage).toBe("LAB_INITIALIZED");
  });

  it("blocks sandbox path traversal and detects virtual sample.txt tampering", () => {
    expect(resolveSandboxPath("sample.txt").allowed).toBe(true);
    expect(resolveSandboxPath("../events.jsonl").allowed).toBe(false);
    expect(resolveSandboxPath("/etc/passwd").allowed).toBe(false);
    expect(resolveSandboxPath("a\\b.txt").allowed).toBe(false);
    expect(resolveSandboxPath("").allowed).toBe(false);

    const run = runFullNebulaLabSimulation(createInitialNebulaLabState());
    expect(verifySampleIntegrity(run.state).status).toBe("INTACT");
    expect(
      verifySampleIntegrity({
        ...run.state,
        virtualFileContent: "modified content",
      }).status
    ).toBe("MODIFIED");
  });

  it("emits valid S.E.33 frame, enforces SHA-256 ledger dedup guard, exports Section [53]/[54], and passes 6/6 self-tests", () => {
    const run = runFullNebulaLabSimulation(createInitialNebulaLabState(), {
      timestampIso: "2026-12-22T00:00:00.000Z",
    });
    const { frame } = buildNebulaLabSe33Frame(run.state, 97001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const l0 = createInitialNebulaLabLedger();
    expect(verifyNebulaLabLedger(l0).valid).toBe(true);
    const dup = appendNebulaLabLedgerEntry(l0, {
      category: "LAB_INIT",
      targetRef: NEBULA_LAB_ROOT,
      dedupKey: "NEBULA_LAB:GENESIS_V1",
      summary: "dup",
    });
    expect(dup.duplicateBlocked).toBe(true);
    expect(dup.appended).toBe(false);

    const summary = summarizeNebulaLabForExport(run.state, l0);
    const md = generateMasterExportMarkdown({
      activeMainTab: "nebula_safe_lab",
      isStreaming: true,
      streamRateHz: 1,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
      nebulaSafeLab: summary,
    });
    expect(md).toContain("[53. NS-TC-000001 NEBULA SAFE SANDBOX LAB]");
    expect(md).toContain("NoExternalAccess=TRUE");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllNebulaLabSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(6);
    expect(report.totalCount).toBe(6);
  });
});
