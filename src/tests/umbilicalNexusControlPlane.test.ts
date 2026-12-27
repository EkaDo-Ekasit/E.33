import { describe, expect, it } from "vitest";
import {
  appendNexusEntry,
  auditGithubActionsPinning,
  buildNexusSe33Frame,
  createInitialNexusLedger,
  MAYO_HEART_TIME_METRICS,
  NEXUS_CONNECTOR_REGISTRY,
  projectMayoMetricsToTzm,
  runAllNexusSelfTests,
  UMBILICAL_NEXUS_SPEC,
  verifyNexusLedger,
} from "../utils/umbilicalNexusControlPlane";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("Umbilical Nexus Control Plane (NS-TC-000001)", () => {
  it("preserves PULSAR / APPEND-ONLY / TZM invariants and 6 Mayo Clinic Heart baselines", () => {
    expect(UMBILICAL_NEXUS_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(UMBILICAL_NEXUS_SPEC.cellId).toBe("NS-TC-000001");
    expect(UMBILICAL_NEXUS_SPEC.engine).toBe("PULSAR");
    expect(UMBILICAL_NEXUS_SPEC.storage).toBe("APPEND-ONLY");
    expect(UMBILICAL_NEXUS_SPEC.tzm).toBe("ASIA_BANGKOK_TO_UTC");
    expect(UMBILICAL_NEXUS_SPEC.invariants.NO_DUPLICATE_CELL).toBe(true);
    expect(UMBILICAL_NEXUS_SPEC.invariants.NO_FAKE_HASH).toBe(true);
    expect(UMBILICAL_NEXUS_SPEC.invariants.NO_SECRET_DISCLOSURE).toBe(true);
    expect(UMBILICAL_NEXUS_SPEC.invariants.SIM).toBe(true);
    expect(UMBILICAL_NEXUS_SPEC.invariants.PHYS).toBe("NOT_CLAIM");

    expect(MAYO_HEART_TIME_METRICS).toHaveLength(6);
    const proj = projectMayoMetricsToTzm(Date.parse("2026-12-10T22:11:06Z"));
    expect(proj.bangkokIso.startsWith("2026-12-11T05:11:06")).toBe(true);
    expect(proj.utcIso).toBe("2026-12-10T22:11:06.000Z");
    expect(proj.rows).toHaveLength(6);
    expect(proj.rows.every((r) => r.simulationDisclaimer === "SIM=TRUE | PHYS=NOT_CLAIM")).toBe(true);
  });

  it("audits GitHub Actions SHA pinning accurately and maintains honest connector HOLD boundaries", () => {
    const audit = auditGithubActionsPinning(`
      steps:
        - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683
        - uses: actions/setup-node@v4
        - uses: ./local-action
    `);
    expect(audit.totalUsesLines).toBe(2);
    expect(audit.pinnedCount).toBe(1);
    expect(audit.unpinnedCount).toBe(1);

    const gmailConn = NEXUS_CONNECTOR_REGISTRY.find((c) => c.id === "CONN-GMAIL");
    const hagfishConn = NEXUS_CONNECTOR_REGISTRY.find((c) => c.id === "CONN-GITHUB-HAGFISH");
    const outlookConn = NEXUS_CONNECTOR_REGISTRY.find((c) => c.id === "CONN-OUTLOOK");
    expect(gmailConn?.status).toBe("OAUTH_CLIENT_READY");
    expect(hagfishConn?.status).toBe("HOLD_NO_EXTERNAL_CONNECTOR");
    expect(outlookConn?.status).toBe("HOLD_NO_EXTERNAL_CONNECTOR");
  });

  it("blocks duplicate cell, secret disclosure, overwrite, and physical claims while detecting chain tampering", () => {
    const l0 = createInitialNexusLedger();
    expect(verifyNexusLedger(l0).valid).toBe(true);

    expect(
      appendNexusEntry(l0, {
        recordId: "UMC-DUP-CELL",
        sourceDomain: "TEST",
        eventKind: "CROSS_DOMAIN_NOTE",
        bangkokOrIsoInput: "2026-12-11T05:11:06+07:00",
        summary: "Test dup cell",
        status: "HOLD_EXTERNAL_CONNECTOR",
        cellIdOverride: "NS-TC-000002",
      }).ok
    ).toBe(false);

    expect(
      appendNexusEntry(l0, {
        recordId: "UMC-PHYS",
        sourceDomain: "mayoclinic.org",
        eventKind: "MAYO_TZM_SNAPSHOT",
        bangkokOrIsoInput: "2026-12-11T05:11:06+07:00",
        summary: "Physical deploy claim",
        status: "VERIFIED_LOCAL",
        physClaimOverride: "TRUE",
      }).ok
    ).toBe(false);

    expect(
      appendNexusEntry(l0, {
        recordId: "UMC-SEC",
        sourceDomain: "Gmail",
        eventKind: "GMAIL_SCAN_ANCHOR",
        bangkokOrIsoInput: "2026-12-11T05:11:06+07:00",
        summary: "Token sk-proj-abcd1234efgh5678ijkl9012",
        status: "VERIFIED_LOCAL",
      }).ok
    ).toBe(false);

    const next = appendNexusEntry(l0, {
      recordId: "UMC-0004",
      sourceDomain: "mayoclinic.org",
      eventKind: "MAYO_TZM_SNAPSHOT",
      bangkokOrIsoInput: "2026-12-11 05:30:00",
      summary: "Verified Mayo TZM phase log",
      status: "VERIFIED_LOCAL",
    });
    expect(next.ok).toBe(true);
    expect(verifyNexusLedger(next.nextLedger).valid).toBe(true);

    const tampered = next.nextLedger.map((e, i) =>
      i === 1 ? { ...e, payload: { ...e.payload, summary: "ALTERED" } } : e
    );
    expect(verifyNexusLedger(tampered).valid).toBe(false);
    expect(verifyNexusLedger(tampered).failedSeq).toBe(2);
  });

  it("emits valid S.E.33 frame, renders Master Export Section 23, and passes 8/8 self-tests", () => {
    const l0 = createInitialNexusLedger();
    const frame = buildNexusSe33Frame(l0, 99901n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "umbilical_nexus",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 82,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.99,
      umbilicalNexus: {
        controlPlaneId: UMBILICAL_NEXUS_SPEC.controlPlaneId,
        masterBoard: UMBILICAL_NEXUS_SPEC.masterBoard,
        engine: UMBILICAL_NEXUS_SPEC.engine,
        tzm: UMBILICAL_NEXUS_SPEC.tzm,
        totalEntries: l0.length,
        mayoMetricsCount: 6,
        holdConnectorsCount: 3,
        gmailConnectedReady: true,
        latestEventId: l0[l0.length - 1].payload.recordId,
        latestBangkokIso: l0[l0.length - 1].payload.timestampBangkok,
        latestUtcIso: l0[l0.length - 1].payload.timestampUtc,
        headHash: l0[l0.length - 1].entryHash,
        valid: true,
      },
    });

    expect(md).toContain("[23. UMBILICAL NEXUS CONTROL PLANE (LIVE GMAIL / MAYO HEART TZM / HOLD MATRIX)]");
    expect(md).toContain("UMBILICAL-NEXUS-CONTROL-PLANE");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllNexusSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
  });
});
