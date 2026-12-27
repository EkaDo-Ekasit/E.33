import { describe, expect, it } from "vitest";
import {
  appendDiscoveryEntry,
  buildDiscoverySe33Frame,
  buildFaultInjectionRegistry,
  createInitialDiscoveryLedger,
  emulateStellaDiscoveryScan,
  encode20ByteRecordLittleEndianHex,
  runAllDiscoverySelfTests,
  STELLA_DISCOVERY_GOVERNANCE,
  STELLA_MODULE_REGISTRY,
  stellaDiscoveryFindModule,
  verifyDiscoveryLedger,
} from "../utils/stellaSelfDiscovery";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / Module 47 — STELLA Self-Discovery Engine (AArch64)", () => {
  it("matches exact static registry scan (7 modules, 13 edges, 0 missing, no cycles) and governance policy", () => {
    expect(STELLA_DISCOVERY_GOVERNANCE.project).toBe("NS-NEBULA-AUTO-CORE-001");
    expect(STELLA_DISCOVERY_GOVERNANCE.readOnly).toBe(true);
    expect(STELLA_DISCOVERY_GOVERNANCE.autoMerge).toBe(false);
    expect(STELLA_DISCOVERY_GOVERNANCE.autoDeploy).toBe(false);
    expect(STELLA_DISCOVERY_GOVERNANCE.githubAccess).toBe(false);
    expect(STELLA_DISCOVERY_GOVERNANCE.filesystemAccess).toBe(false);

    const scan = emulateStellaDiscoveryScan();
    expect(scan.initReturnX0).toBe(1);
    expect(scan.bss.stella_discovery_module_count).toBe(7);
    expect(scan.bss.stella_discovery_missing_count).toBe(0);
    expect(scan.bss.stella_discovery_scan_status).toBe(1);
    expect(scan.totalDependencyEdges).toBe(13);
    expect(scan.resolvedDependencies).toBe(13);
    expect(scan.hasCycle).toBe(false);
    expect(scan.topologicalOrder).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(scan.registers.totalBytes).toBe(140);
  });

  it("emulates stella_discovery_find_module, 20B LE hex layout, and missing-dep fault probe", () => {
    const f1 = stellaDiscoveryFindModule(1);
    expect(f1.found).toBe(true);
    expect(f1.returnX0).toBe(0x40003000);

    const f5 = stellaDiscoveryFindModule(5);
    expect(f5.found).toBe(true);
    expect(f5.returnX0).toBe(0x40003050);
    expect(f5.module?.name).toBe("SELF_DEVELOPMENT_ENGINE");

    const fMissing = stellaDiscoveryFindModule(99);
    expect(fMissing.found).toBe(false);
    expect(fMissing.returnX0).toBe(0);

    expect(encode20ByteRecordLittleEndianHex(STELLA_MODULE_REGISTRY[0])).toBe(
      "01 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 01 00 00 00"
    );

    const faultScan = emulateStellaDiscoveryScan(
      buildFaultInjectionRegistry(7, 99)
    );
    expect(faultScan.bss.stella_discovery_missing_count).toBe(1);
    expect(faultScan.missingDependencies[0]).toEqual({
      moduleId: 7,
      moduleName: "TIMELINE_ENGINE",
      slot: "dep3",
      missingId: 99,
    });
  });

  it("enforces SHA-256 ledger dup guard, emits valid S.E.33 frame, updates Export Section [43], and passes 6/6 self-tests", () => {
    const l0 = createInitialDiscoveryLedger();
    expect(verifyDiscoveryLedger(l0).valid).toBe(true);

    const dup = appendDiscoveryEntry(l0, {
      category: "DISC_INIT",
      targetRef: "stella_module_registry",
      dedupKey: "STELLA_DISCOVERY:INIT_7M_0MISS_13EDGES",
      summary: "Duplicate test",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const frame = buildDiscoverySe33Frame(l0, 10003n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "stella_self_discovery",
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
      "[43. NS-TC-000001 STELLA SELF-DISCOVERY ENGINE (AArch64)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    const st = runAllDiscoverySelfTests();
    expect(st.allPassed).toBe(true);
    expect(st.passedCount).toBe(6);
  });
});
