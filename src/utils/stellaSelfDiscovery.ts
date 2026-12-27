import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 47 — STELLA SELF-DISCOVERY ENGINE (AArch64)]
// PROJECT=NS-NEBULA-AUTO-CORE-001 | CELL=NS-TC-000001 | ARCH=ARM64/AArch64
// READ_ONLY=TRUE | APPEND_ONLY=TRUE | NO_ERASE=TRUE | NO_FABRICATED_DATA=TRUE
// AUTO_MERGE=FALSE | AUTO_DEPLOY=FALSE | OWNER_APPROVAL=REQUIRED
// STATIC_REGISTRY_ONLY: Does NOT access GitHub or the filesystem.
// ============================================================================

export const STELLA_DISCOVERY_STORAGE_KEY =
  "ekadonis_ns_tc_000001_stella_self_discovery_v1";

export const STELLA_DISCOVERY_GOVERNANCE = {
  project: "NS-NEBULA-AUTO-CORE-001",
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "STELLA_SELF_DISCOVERY_ENGINE",
  architecture: "ARM64 / AArch64",
  readOnly: true,
  appendOnly: true,
  noErase: true,
  noFabricatedData: true,
  autoMerge: false,
  autoDeploy: false,
  ownerApproval: "REQUIRED",
  githubAccess: false,
  filesystemAccess: false,
  recordSizeBytes: 20,
  registryBaseAddr: 0x40003000,
} as const;

export type DiscoveryTabLink =
  | "stella_aarch64_engine"
  | "entity_graph_ewbg"
  | "self_improvement_loop"
  | "system_circuit_bus";

export interface StellaModuleRecord {
  moduleId: number;
  name: string;
  labelTh: string;
  dep1: number;
  dep2: number;
  dep3: number;
  flags: number;
  address: number;
  layer: 0 | 1 | 2 | 3;
  studioLink?: DiscoveryTabLink;
}

export const STELLA_MODULE_REGISTRY: ReadonlyArray<StellaModuleRecord> = [
  {
    moduleId: 1,
    name: "STELLA_CORE",
    labelTh: "แกนหลักระบบ STELLA (AArch64)",
    dep1: 0,
    dep2: 0,
    dep3: 0,
    flags: 1,
    address: 0x40003000,
    layer: 0,
    studioLink: "stella_aarch64_engine",
  },
  {
    moduleId: 2,
    name: "ENTITY_REGISTRY",
    labelTh: "ทะเบียนนิติบุคคล (7 เอนทิตี)",
    dep1: 1,
    dep2: 0,
    dep3: 0,
    flags: 1,
    address: 0x40003014,
    layer: 1,
    studioLink: "stella_aarch64_engine",
  },
  {
    moduleId: 3,
    name: "RELATIONSHIP_ENGINE",
    labelTh: "เครื่องมือวิเคราะห์ความสัมพันธ์",
    dep1: 1,
    dep2: 2,
    dep3: 0,
    flags: 1,
    address: 0x40003028,
    layer: 2,
    studioLink: "entity_graph_ewbg",
  },
  {
    moduleId: 4,
    name: "EVIDENCE_ENGINE",
    labelTh: "เครื่องมือตรวจสอบสถานะหลักฐาน",
    dep1: 1,
    dep2: 2,
    dep3: 0,
    flags: 1,
    address: 0x4000303c,
    layer: 2,
    studioLink: "system_circuit_bus",
  },
  {
    moduleId: 5,
    name: "SELF_DEVELOPMENT_ENGINE",
    labelTh: "วงจรระบบพัฒนาตัวเองแบบปิด",
    dep1: 1,
    dep2: 2,
    dep3: 4,
    flags: 1,
    address: 0x40003050,
    layer: 3,
    studioLink: "self_improvement_loop",
  },
  {
    moduleId: 6,
    name: "RESEARCH_ENGINE",
    labelTh: "เครื่องมือวิจัย (RESEARCH_ONLY)",
    dep1: 1,
    dep2: 2,
    dep3: 4,
    flags: 1,
    address: 0x40003064,
    layer: 3,
    studioLink: "entity_graph_ewbg",
  },
  {
    moduleId: 7,
    name: "TIMELINE_ENGINE",
    labelTh: "เครื่องมือลำดับเวลา / ไทม์ไลน์",
    dep1: 1,
    dep2: 4,
    dep3: 0,
    flags: 1,
    address: 0x40003078,
    layer: 3,
    studioLink: "system_circuit_bus",
  },
];

export function formatDiscoveryHexAddr(addr: number): string {
  if (addr === 0) return "0x0";
  return `0x${addr.toString(16).padStart(8, "0")}`;
}

export function encode20ByteRecordLittleEndianHex(rec: {
  moduleId: number;
  dep1: number;
  dep2: number;
  dep3: number;
  flags: number;
}): string {
  const buf = new ArrayBuffer(20);
  const view = new DataView(buf);
  view.setUint32(0, rec.moduleId >>> 0, true);
  view.setUint32(4, rec.dep1 >>> 0, true);
  view.setUint32(8, rec.dep2 >>> 0, true);
  view.setUint32(12, rec.dep3 >>> 0, true);
  view.setUint32(16, rec.flags >>> 0, true);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join(" ");
}

export interface FindModuleResult {
  found: boolean;
  queriedId: number;
  returnX0: number;
  addressHex: string;
  stepsChecked: number;
  module: StellaModuleRecord | null;
}

export function stellaDiscoveryFindModule(
  moduleId: number,
  registry: ReadonlyArray<StellaModuleRecord> = STELLA_MODULE_REGISTRY
): FindModuleResult {
  const target = Math.floor(moduleId);
  let steps = 0;
  for (const mod of registry) {
    steps += 1;
    if (mod.moduleId === target) {
      return {
        found: true,
        queriedId: target,
        returnX0: mod.address,
        addressHex: formatDiscoveryHexAddr(mod.address),
        stepsChecked: steps,
        module: mod,
      };
    }
  }
  return {
    found: false,
    queriedId: target,
    returnX0: 0,
    addressHex: "0x0",
    stepsChecked: steps,
    module: null,
  };
}

export interface MissingDependencyDetail {
  moduleId: number;
  moduleName: string;
  slot: "dep1" | "dep2" | "dep3";
  missingId: number;
}

export interface DiscoveryScanResult {
  bss: {
    stella_discovery_module_count: number;
    stella_discovery_missing_count: number;
    stella_discovery_scan_status: number;
  };
  registers: {
    x0_returnCount: number;
    x21_moduleCount: number;
    x22_missingCount: number;
    x19_startAddr: number;
    x20_endAddr: number;
    totalBytes: number;
  };
  totalDependencyEdges: number;
  resolvedDependencies: number;
  missingDependencies: MissingDependencyDetail[];
  topologicalOrder: number[];
  hasCycle: boolean;
  initReturnX0: number;
}

/**
 * Exact emulation of:
 *   stella_discovery_init() -> x0=1
 *   stella_discovery_scan() -> x0=module_count, bss updated
 */
export function emulateStellaDiscoveryScan(
  registry: ReadonlyArray<StellaModuleRecord> = STELLA_MODULE_REGISTRY
): DiscoveryScanResult {
  // 1. stella_discovery_init
  const initReturnX0 = 1;
  let x21 = 0; // module count
  let x22 = 0; // missing dependency count
  let totalEdges = 0;
  let resolvedEdges = 0;
  const missingDependencies: MissingDependencyDetail[] = [];

  for (const mod of registry) {
    x21 += 1;
    const slots: Array<{ slot: "dep1" | "dep2" | "dep3"; id: number }> = [
      { slot: "dep1", id: mod.dep1 },
      { slot: "dep2", id: mod.dep2 },
      { slot: "dep3", id: mod.dep3 },
    ];
    for (const s of slots) {
      if (s.id === 0) continue;
      totalEdges += 1;
      const found = stellaDiscoveryFindModule(s.id, registry);
      if (found.found) {
        resolvedEdges += 1;
      } else {
        x22 += 1;
        missingDependencies.push({
          moduleId: mod.moduleId,
          moduleName: mod.name,
          slot: s.slot,
          missingId: s.id,
        });
      }
    }
  }

  // Kahn's topological sort over resolved edges
  const idSet = new Set(registry.map((m) => m.moduleId));
  const inDegree = new Map<number, number>();
  const adj = new Map<number, number[]>();
  for (const m of registry) {
    inDegree.set(m.moduleId, 0);
    adj.set(m.moduleId, []);
  }
  for (const m of registry) {
    for (const dep of [m.dep1, m.dep2, m.dep3]) {
      if (dep !== 0 && idSet.has(dep)) {
        adj.get(dep)!.push(m.moduleId);
        inDegree.set(m.moduleId, (inDegree.get(m.moduleId) ?? 0) + 1);
      }
    }
  }
  const queue: number[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  queue.sort((a, b) => a - b);
  const topo: number[] = [];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    topo.push(cur);
    for (const nxt of adj.get(cur) ?? []) {
      const nextDeg = (inDegree.get(nxt) ?? 0) - 1;
      inDegree.set(nxt, nextDeg);
      if (nextDeg === 0) {
        queue.push(nxt);
        queue.sort((a, b) => a - b);
      }
    }
  }

  const startAddr = STELLA_DISCOVERY_GOVERNANCE.registryBaseAddr;
  const totalBytes = registry.length * STELLA_DISCOVERY_GOVERNANCE.recordSizeBytes;

  return {
    bss: {
      stella_discovery_module_count: x21,
      stella_discovery_missing_count: x22,
      stella_discovery_scan_status: 1,
    },
    registers: {
      x0_returnCount: x21,
      x21_moduleCount: x21,
      x22_missingCount: x22,
      x19_startAddr: startAddr,
      x20_endAddr: startAddr + totalBytes,
      totalBytes,
    },
    totalDependencyEdges: totalEdges,
    resolvedDependencies: resolvedEdges,
    missingDependencies,
    topologicalOrder: topo,
    hasCycle: topo.length !== registry.length,
    initReturnX0,
  };
}

export function buildFaultInjectionRegistry(
  targetModuleId: number,
  injectedMissingId: number
): StellaModuleRecord[] {
  return STELLA_MODULE_REGISTRY.map((m) =>
    m.moduleId === targetModuleId
      ? { ...m, dep3: injectedMissingId }
      : { ...m }
  );
}

export const RAW_STELLA_DISCOVERY_ASM = `/*
 * STELLA SELF-DISCOVERY ENGINE
 * Module: Self Discovery + Dependency Analyzer
 * Architecture: ARM64 / AArch64
 *
 * PROJECT: NS-NEBULA-AUTO-CORE-001
 * CELL: NS-TC-000001
 *
 * POLICY:
 * READ_ONLY             = TRUE
 * APPEND_ONLY           = TRUE
 * NO_ERASE              = TRUE
 * NO_FABRICATED_DATA    = TRUE
 * AUTO_MERGE            = FALSE
 * AUTO_DEPLOY           = FALSE
 * OWNER_APPROVAL        = REQUIRED
 *
 * This module inspects a static module registry.
 * It does not access GitHub or the filesystem.
 */

.global stella_discovery_init
.global stella_discovery_scan
.global stella_discovery_get_module_count
.global stella_discovery_get_missing_count
.global stella_discovery_find_module

.section .rodata
.align 3
/* Record layout (20 bytes): +0 module_id, +4 dep1, +8 dep2, +12 dep3, +16 flags */

.section .data
.align 3
stella_module_registry:
    .word 1, 0, 0, 0, 1    /* 1: STELLA_CORE */
    .word 2, 1, 0, 0, 1    /* 2: ENTITY_REGISTRY */
    .word 3, 1, 2, 0, 1    /* 3: RELATIONSHIP_ENGINE */
    .word 4, 1, 2, 0, 1    /* 4: EVIDENCE_ENGINE */
    .word 5, 1, 2, 4, 1    /* 5: SELF_DEVELOPMENT_ENGINE */
    .word 6, 1, 2, 4, 1    /* 6: RESEARCH_ENGINE */
    .word 7, 1, 4, 0, 1    /* 7: TIMELINE_ENGINE */
stella_module_registry_end:

.section .bss
.align 3
stella_discovery_module_count:  .skip 8
stella_discovery_missing_count: .skip 8
stella_discovery_scan_status:   .skip 8

.section .text
.align 4
stella_discovery_init:
    ldr x1, =stella_discovery_module_count
    str xzr, [x1]
    ldr x1, =stella_discovery_missing_count
    str xzr, [x1]
    ldr x1, =stella_discovery_scan_status
    str xzr, [x1]
    mov x0, #1
    ret

stella_discovery_find_module:
    mov w4, w0
    ldr x1, =stella_module_registry
    ldr x2, =stella_module_registry_end
find_module_loop:
    cmp x1, x2
    b.hs find_module_not_found
    ldr w3, [x1]
    cmp w3, w4
    b.eq find_module_found
    add x1, x1, #20
    b find_module_loop
find_module_found:
    mov x0, x1
    ret
find_module_not_found:
    mov x0, #0
    ret

stella_discovery_scan:
    stp x29, x30, [sp, #-16]!
    stp x19, x20, [sp, #-16]!
    stp x21, x22, [sp, #-16]!
    ldr x19, =stella_module_registry
    ldr x20, =stella_module_registry_end
    mov x21, #0
    mov x22, #0
scan_module_loop:
    cmp x19, x20
    b.hs scan_complete
    add x21, x21, #1
    ldr w0, [x19, #4]
    cbz w0, scan_dep2
    bl stella_discovery_find_module
    cbnz x0, scan_dep2
    add x22, x22, #1
scan_dep2:
    ldr w0, [x19, #8]
    cbz w0, scan_dep3
    bl stella_discovery_find_module
    cbnz x0, scan_dep3
    add x22, x22, #1
scan_dep3:
    ldr w0, [x19, #12]
    cbz w0, scan_next
    bl stella_discovery_find_module
    cbnz x0, scan_next
    add x22, x22, #1
scan_next:
    add x19, x19, #20
    b scan_module_loop
scan_complete:
    ldr x1, =stella_discovery_module_count
    str x21, [x1]
    ldr x1, =stella_discovery_missing_count
    str x22, [x1]
    ldr x1, =stella_discovery_scan_status
    mov x2, #1
    str x2, [x1]
    mov x0, x21
    ldp x21, x22, [sp], #16
    ldp x19, x20, [sp], #16
    ldp x29, x30, [sp], #16
    ret

stella_discovery_get_module_count:
    ldr x1, =stella_discovery_module_count
    ldr x0, [x1]
    ret

stella_discovery_get_missing_count:
    ldr x1, =stella_discovery_missing_count
    ldr x0, [x1]
    ret`;

export const STELLA_DISCOVERY_SOURCE_SHA256 = sha256Hex(RAW_STELLA_DISCOVERY_ASM);

// ---------- Append-Only SHA-256 Discovery Ledger ----------
export interface StellaDiscoveryLedgerEntry {
  index: number;
  timestampIso: string;
  category: "DISC_INIT" | "DISC_SCAN" | "FAULT_PROBE" | "NOTE";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface StellaDiscoveryExportSummary {
  project: string;
  moduleId: string;
  masterBoard: string;
  moduleCount: number;
  missingCount: number;
  scanStatus: number;
  totalEdges: number;
  hasCycle: boolean;
  topologicalOrder: number[];
  sourceSha256: string;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

function computeEntryHash(
  entry: Omit<StellaDiscoveryLedgerEntry, "hash">
): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialDiscoveryLedger(): StellaDiscoveryLedgerEntry[] {
  const scan = emulateStellaDiscoveryScan();
  const base: Omit<StellaDiscoveryLedgerEntry, "hash"> = {
    index: 0,
    timestampIso: "2026-12-20T08:21:00.000Z",
    category: "DISC_INIT",
    targetRef: "stella_module_registry",
    dedupKey: "STELLA_DISCOVERY:INIT_7M_0MISS_13EDGES",
    summary: `Initialized & scanned static registry: modules=${scan.bss.stella_discovery_module_count}, edges=${scan.totalDependencyEdges}, missing=${scan.bss.stella_discovery_missing_count}, topo=[${scan.topologicalOrder.join(",")}]`,
    prevHash: "0".repeat(64),
  };
  return [{ ...base, hash: computeEntryHash(base) }];
}

export function appendDiscoveryEntry(
  ledger: StellaDiscoveryLedgerEntry[],
  input: {
    category: StellaDiscoveryLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
  }
): {
  ledger: StellaDiscoveryLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry?: StellaDiscoveryLedgerEntry;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<StellaDiscoveryLedgerEntry, "hash"> = {
    index: ledger.length,
    timestampIso: new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.hash : "0".repeat(64),
  };
  const entry: StellaDiscoveryLedgerEntry = {
    ...base,
    hash: computeEntryHash(base),
  };
  return {
    ledger: [...ledger, entry],
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyDiscoveryLedger(ledger: StellaDiscoveryLedgerEntry[]): {
  valid: boolean;
  headHash: string;
  brokenAtIndex: number | null;
} {
  if (ledger.length === 0) {
    return { valid: false, headHash: "", brokenAtIndex: 0 };
  }
  let expectedPrev = "0".repeat(64);
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (e.index !== i || e.prevHash !== expectedPrev) {
      return { valid: false, headHash: e.hash, brokenAtIndex: i };
    }
    const { hash, ...rest } = e;
    if (computeEntryHash(rest) !== hash) {
      return { valid: false, headHash: hash, brokenAtIndex: i };
    }
    expectedPrev = hash;
  }
  return { valid: true, headHash: expectedPrev, brokenAtIndex: null };
}

export function summarizeDiscoveryForExport(
  ledger: StellaDiscoveryLedgerEntry[]
): StellaDiscoveryExportSummary {
  const scan = emulateStellaDiscoveryScan();
  const verify = verifyDiscoveryLedger(ledger);
  return {
    project: STELLA_DISCOVERY_GOVERNANCE.project,
    moduleId: STELLA_DISCOVERY_GOVERNANCE.moduleId,
    masterBoard: STELLA_DISCOVERY_GOVERNANCE.masterBoard,
    moduleCount: scan.bss.stella_discovery_module_count,
    missingCount: scan.bss.stella_discovery_missing_count,
    scanStatus: scan.bss.stella_discovery_scan_status,
    totalEdges: scan.totalDependencyEdges,
    hasCycle: scan.hasCycle,
    topologicalOrder: scan.topologicalOrder,
    sourceSha256: STELLA_DISCOVERY_SOURCE_SHA256,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso:
      ledger[ledger.length - 1]?.timestampIso ?? new Date().toISOString(),
  };
}

export function loadPersistedDiscoveryBundle(): {
  ledger: StellaDiscoveryLedgerEntry[];
  summary: StellaDiscoveryExportSummary;
} {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(STELLA_DISCOVERY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          ledger?: StellaDiscoveryLedgerEntry[];
        };
        if (Array.isArray(parsed.ledger) && parsed.ledger.length > 0) {
          return {
            ledger: parsed.ledger,
            summary: summarizeDiscoveryForExport(parsed.ledger),
          };
        }
      }
    }
  } catch {
    // Fallback cleanly
  }
  const ledger = createInitialDiscoveryLedger();
  return { ledger, summary: summarizeDiscoveryForExport(ledger) };
}

export function savePersistedDiscoveryBundle(
  ledger: StellaDiscoveryLedgerEntry[],
  summary: StellaDiscoveryExportSummary
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      STELLA_DISCOVERY_STORAGE_KEY,
      JSON.stringify({ ledger, summary })
    );
  } catch {
    // Ignore storage errors in sandboxed iframes
  }
}

export function readPersistedDiscoveryExportSummary(): StellaDiscoveryExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(STELLA_DISCOVERY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      summary?: StellaDiscoveryExportSummary;
    };
    return parsed.summary && parsed.summary.moduleId ? parsed.summary : null;
  } catch {
    return null;
  }
}

export function buildDiscoverySe33Frame(
  ledger: StellaDiscoveryLedgerEntry[],
  seqId: bigint
): SE33FrameData {
  const sum = summarizeDiscoveryForExport(ledger);
  const payload = JSON.stringify({
    mod: "STELLA_DISCOVERY",
    proj: sum.project,
    mods: sum.moduleCount,
    edges: sum.totalEdges,
    miss: sum.missingCount,
    topo: sum.topologicalOrder,
    head: sum.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x08,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_STELLA_DISCOVERY");
}

export function runAllDiscoverySelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const scan = emulateStellaDiscoveryScan();
  const find5 = stellaDiscoveryFindModule(5);
  const find99 = stellaDiscoveryFindModule(99);
  const faultReg = buildFaultInjectionRegistry(7, 99);
  const faultScan = emulateStellaDiscoveryScan(faultReg);
  const l0 = createInitialDiscoveryLedger();
  const dup = appendDiscoveryEntry(l0, {
    category: "DISC_INIT",
    targetRef: "stella_module_registry",
    dedupKey: "STELLA_DISCOVERY:INIT_7M_0MISS_13EDGES",
    summary: "Dup test",
  });
  const frame = buildDiscoverySe33Frame(l0, 10003n);
  const hex1 = encode20ByteRecordLittleEndianHex(STELLA_MODULE_REGISTRY[0]);

  const checks = [
    {
      id: "DSC_01",
      label: "Scan finds 7 modules, 13 edges, 0 missing",
      passed:
        scan.bss.stella_discovery_module_count === 7 &&
        scan.bss.stella_discovery_missing_count === 0 &&
        scan.bss.stella_discovery_scan_status === 1 &&
        scan.totalDependencyEdges === 13 &&
        !scan.hasCycle,
      detail: `mods=${scan.bss.stella_discovery_module_count}, edges=${scan.totalDependencyEdges}, miss=${scan.bss.stella_discovery_missing_count}`,
    },
    {
      id: "DSC_02",
      label: "Find module 5 returns 0x40003050 & 99 returns 0",
      passed:
        find5.found &&
        find5.returnX0 === 0x40003050 &&
        !find99.found &&
        find99.returnX0 === 0,
      detail: `m5=${find5.addressHex}, m99=${find99.addressHex}`,
    },
    {
      id: "DSC_03",
      label: "Fault probe detects missing dependency ID 99",
      passed:
        faultScan.bss.stella_discovery_missing_count === 1 &&
        faultScan.missingDependencies[0]?.missingId === 99,
      detail: `faultMissing=${faultScan.bss.stella_discovery_missing_count}`,
    },
    {
      id: "DSC_04",
      label: "20-byte Little-Endian struct encoding exact",
      passed:
        hex1 ===
        "01 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 01 00 00 00",
      detail: `len=${hex1.split(" ").length}B`,
    },
    {
      id: "DSC_05",
      label: "SHA-256 ledger valid & dup guard active",
      passed:
        verifyDiscoveryLedger(l0).valid && dup.duplicateBlocked && !dup.appended,
      detail: `valid=${verifyDiscoveryLedger(l0).valid}, dupBlocked=${dup.duplicateBlocked}`,
    },
    {
      id: "DSC_06",
      label: "S.E.33 frame valid (magic 0x33)",
      passed: frame.isValid && frame.header.magic === 0x33,
      detail: `isValid=${frame.isValid}, magic=0x${frame.header.magic.toString(16)}`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
