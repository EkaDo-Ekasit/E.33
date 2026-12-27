import { describe, expect, it } from "vitest";
import {
  appendExternalCircuitEntry,
  buildExternalCircuitSe33Frame,
  buildOutboundDryRunEnvelope,
  checkOutboundPayloadGuard,
  createInitialExternalCircuitLedger,
  EXTERNAL_CIRCUIT_CONNECTORS,
  EXTERNAL_CIRCUIT_GOVERNANCE,
  runAllExternalCircuitSelfTests,
  runOfflineWorkflowAudit,
  SAMPLE_WORKFLOW_YAML,
  verifyExternalCircuitLedger,
} from "../utils/externalSystemCircuit";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 48 — External System Circuit Gateway (Airlock)", () => {
  it("keeps external connector statuses truthful with zero fake connections", () => {
    expect(EXTERNAL_CIRCUIT_CONNECTORS).toHaveLength(7);
    expect(EXTERNAL_CIRCUIT_GOVERNANCE.noFakeConnections).toBe(true);
    expect(EXTERNAL_CIRCUIT_GOVERNANCE.hardwareConnected).toBe(false);
    expect(EXTERNAL_CIRCUIT_GOVERNANCE.autoMerge).toBe(false);
    expect(EXTERNAL_CIRCUIT_GOVERNANCE.autoDeploy).toBe(false);

    const byId = Object.fromEntries(
      EXTERNAL_CIRCUIT_CONNECTORS.map((c) => [c.id, c])
    );
    expect(byId["EXT-GMAIL"].state).toBe("OAUTH_CLIENT_READY");
    expect(byId["EXT-GITHUB"].state).toBe("HOLD_NO_TOKEN");
    expect(byId["EXT-OUTLOOK"].state).toBe("HOLD_NO_CONNECTOR");
    expect(byId["EXT-HW-ISHA"].state).toBe("HARDWARE_DISCONNECTED");
  });

  it("builds a clean dry-run outbound envelope, blocks secret leaks, and audits GitHub Actions SHA pinning", () => {
    const pack = buildOutboundDryRunEnvelope("2026-12-20T08:25:00.000Z");
    expect(pack.safeToExport).toBe(true);
    expect(pack.envelope.dryRunOnly).toBe(true);
    expect(pack.envelope.ownerApproval).toBe("REQUIRED");
    expect(pack.envelope.internalDigests.m45SystemCircuitBus.connectedNodes).toBe(6);
    expect(pack.envelope.internalDigests.m47StellaSelfDiscovery.moduleCount).toBe(7);

    const leak = checkOutboundPayloadGuard("API_KEY=demo_secret_token_value");
    expect(leak.safe).toBe(false);
    expect(leak.findings.length).toBeGreaterThan(0);

    const audit = runOfflineWorkflowAudit(SAMPLE_WORKFLOW_YAML);
    expect(audit.totalUsesLines).toBe(3);
    expect(audit.pinnedCount).toBe(2);
    expect(audit.unpinnedCount).toBe(1);
  });

  it("enforces SHA-256 ledger dup guard, emits valid S.E.33 frame, updates Export Section [44], and passes 6/6 self-tests", () => {
    const l0 = createInitialExternalCircuitLedger();
    expect(verifyExternalCircuitLedger(l0).valid).toBe(true);

    const dup = appendExternalCircuitEntry(l0, {
      category: "EXT_INIT",
      targetRef: "EXT-GATEWAY-AIRLOCK",
      dedupKey: "EXT_CIRCUIT:INIT_7CONN_READONLY_V1",
      summary: "Duplicate test",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const frame = buildExternalCircuitSe33Frame(l0, 10004n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "external_system_circuit",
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
    expect(md).toContain(
      "[44. NS-TC-000001 EXTERNAL SYSTEM CIRCUIT GATEWAY (AIRLOCK)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    const st = runAllExternalCircuitSelfTests();
    expect(st.allPassed).toBe(true);
    expect(st.passedCount).toBe(6);
  });
});
