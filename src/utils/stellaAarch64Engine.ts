import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 44 — STELLA RELATIONSHIP RESEARCH SYSTEM (AArch64)]
// PROJECT=NS-NEBULA-AUTO-CORE-001 | MODE=RESEARCH_ONLY | TARGET=LINUX AArch64
// APPEND_ONLY=TRUE | NO_ERASE=TRUE | NO_FABRICATED_DATA=TRUE
// ============================================================================

export const STELLA_ASM_STORAGE_KEY =
  "ekadonis_ns_tc_000001_stella_aarch64_v1";

export const STELLA_ASM_GOVERNANCE = {
  project: "NS-NEBULA-AUTO-CORE-001",
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "STELLA_RELATIONSHIP_RESEARCH_AARCH64",
  mode: "RESEARCH_ONLY",
  target: "Linux AArch64",
  appendOnly: true,
  noErase: true,
  noFabricatedData: true,
  autoMerge: false,
  autoDeploy: false,
  recordSizeBytes: 16,
  entityBaseAddr: 0x40002000,
  relationBaseAddr: 0x40002070,
} as const;

export type EvidenceStateCode = 0 | 1 | 2 | 3 | 4;

export const EVIDENCE_STATE_META: Record<
  EvidenceStateCode,
  { code: EvidenceStateCode; key: string; labelTh: string; isVerified: boolean }
> = {
  0: { code: 0, key: "UNKNOWN", labelTh: "ไม่ทราบสถานะ", isVerified: false },
  1: { code: 1, key: "SOURCE_VERIFIED", labelTh: "ยืนยันจากแหล่งต้นทางแล้ว", isVerified: true },
  2: { code: 2, key: "COMPANY_REPORTED", labelTh: "ตามรายงานบริษัท (ต้องตรวจเพิ่ม)", isVerified: false },
  3: { code: 3, key: "HISTORICAL", labelTh: "ความสัมพันธ์ในอดีต", isVerified: false },
  4: { code: 4, key: "UNVERIFIED", labelTh: "ยังไม่ยืนยัน", isVerified: false },
};

export const RELATION_TYPE_LABELS: Record<number, string> = {
  1: "OWNERSHIP_CLAIM",
  2: "BUSINESS_RELATIONSHIP",
  3: "BRAND_OR_SERVICE",
};

export interface StellaEntityRecord {
  id: number;
  code: string;
  name: string;
  circuit: 1 | 2;
  status: number;
  reserved: number;
  address: number;
}

export interface StellaRelationRecord {
  index: number;
  sourceId: number;
  targetId: number;
  relationType: number;
  evidenceState: EvidenceStateCode;
  note: string;
  address: number;
}

export const STELLA_ENTITIES: ReadonlyArray<StellaEntityRecord> = [
  { id: 1, code: "E01", name: "Stella X", circuit: 1, status: 0, reserved: 0, address: 0x40002000 },
  { id: 2, code: "E02", name: "World Medical Alliance Thailand", circuit: 1, status: 0, reserved: 0, address: 0x40002010 },
  { id: 3, code: "E03", name: "Panacee", circuit: 1, status: 0, reserved: 0, address: 0x40002020 },
  { id: 4, code: "E04", name: "PSP Specialties", circuit: 2, status: 0, reserved: 0, address: 0x40002030 },
  { id: 5, code: "E05", name: "PSP Ventures", circuit: 2, status: 0, reserved: 0, address: 0x40002040 },
  { id: 6, code: "E06", name: "Geneus Genetics", circuit: 2, status: 0, reserved: 0, address: 0x40002050 },
  { id: 7, code: "E07", name: "Geneus DNA", circuit: 2, status: 0, reserved: 0, address: 0x40002060 },
];

export const STELLA_RELATIONS: ReadonlyArray<StellaRelationRecord> = [
  {
    index: 0,
    sourceId: 1,
    targetId: 2,
    relationType: 1,
    evidenceState: 2,
    note: "Stella X -> WMA: Reported ownership; requires verification",
    address: 0x40002070,
  },
  {
    index: 1,
    sourceId: 2,
    targetId: 3,
    relationType: 2,
    evidenceState: 2,
    note: "WMA -> Panacee: Reported business relationship",
    address: 0x40002080,
  },
  {
    index: 2,
    sourceId: 3,
    targetId: 0,
    relationType: 3,
    evidenceState: 3,
    note: "Panacee -> historical DNA clinic benefit: Historical service relation",
    address: 0x40002090,
  },
  {
    index: 3,
    sourceId: 4,
    targetId: 5,
    relationType: 1,
    evidenceState: 4,
    note: "PSP -> PSP Ventures: Ownership unverified",
    address: 0x400020a0,
  },
  {
    index: 4,
    sourceId: 5,
    targetId: 6,
    relationType: 1,
    evidenceState: 2,
    note: "PSP Ventures -> Geneus Genetics: Reported ownership; requires verification",
    address: 0x400020b0,
  },
  {
    index: 5,
    sourceId: 6,
    targetId: 7,
    relationType: 3,
    evidenceState: 2,
    note: "Geneus Genetics -> Geneus DNA: Reported brand/operator relation",
    address: 0x400020c0,
  },
];

export const RODATA_SYSTEM_NAME = "STELLA RELATIONSHIP RESEARCH SYSTEM\n";
export const RODATA_SYSTEM_MODE = "MODE: RESEARCH_ONLY\n";

export function formatHexAddr(addr: number): string {
  if (addr === 0) return "0x0";
  return `0x${addr.toString(16).padStart(8, "0")}`;
}

export function encodeRecordLittleEndianHex(
  w0: number,
  w1: number,
  w2: number,
  w3: number
): string {
  const buf = new ArrayBuffer(16);
  const view = new DataView(buf);
  view.setUint32(0, w0 >>> 0, true);
  view.setUint32(4, w1 >>> 0, true);
  view.setUint32(8, w2 >>> 0, true);
  view.setUint32(12, w3 >>> 0, true);
  const bytes = new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join(" ");
}

export function verifyRodataStringLengths(): {
  systemNameBytes: number;
  expectedSystemNameBytes: number;
  systemModeBytes: number;
  expectedSystemModeBytes: number;
  allMatch: boolean;
} {
  const enc = new TextEncoder();
  const nameLen = enc.encode(RODATA_SYSTEM_NAME).length;
  const modeLen = enc.encode(RODATA_SYSTEM_MODE).length;
  return {
    systemNameBytes: nameLen,
    expectedSystemNameBytes: 36,
    systemModeBytes: modeLen,
    expectedSystemModeBytes: 20,
    allMatch: nameLen === 36 && modeLen === 20,
  };
}

// ---------- Exact AArch64 Routine Emulators ----------
export function stellaCountEntities(
  entities: ReadonlyArray<StellaEntityRecord> = STELLA_ENTITIES
): number {
  const byteSpan = entities.length * STELLA_ASM_GOVERNANCE.recordSizeBytes;
  return Math.floor(byteSpan / STELLA_ASM_GOVERNANCE.recordSizeBytes);
}

export function stellaCountRelations(
  relations: ReadonlyArray<StellaRelationRecord> = STELLA_RELATIONS
): number {
  const byteSpan = relations.length * STELLA_ASM_GOVERNANCE.recordSizeBytes;
  return Math.floor(byteSpan / STELLA_ASM_GOVERNANCE.recordSizeBytes);
}

export function stellaCountVerified(
  relations: ReadonlyArray<StellaRelationRecord> = STELLA_RELATIONS
): number {
  let count = 0;
  for (const r of relations) {
    if (r.evidenceState === 1) count += 1;
  }
  return count;
}

export function stellaCountPending(
  relations: ReadonlyArray<StellaRelationRecord> = STELLA_RELATIONS
): number {
  let count = 0;
  for (const r of relations) {
    if (r.evidenceState !== 1) count += 1;
  }
  return count;
}

export function stellaFindEntity(
  id: number,
  entities: ReadonlyArray<StellaEntityRecord> = STELLA_ENTITIES
): {
  inputW0: number;
  found: boolean;
  address: number;
  hexAddress: string;
  steps: number;
  entity: StellaEntityRecord | null;
} {
  let steps = 0;
  for (const e of entities) {
    steps += 1;
    if (e.id === id) {
      return {
        inputW0: id,
        found: true,
        address: e.address,
        hexAddress: formatHexAddr(e.address),
        steps,
        entity: e,
      };
    }
  }
  return {
    inputW0: id,
    found: false,
    address: 0,
    hexAddress: "0x0",
    steps,
    entity: null,
  };
}

export function stellaValidateRelation(
  relationAddress: number,
  relations: ReadonlyArray<StellaRelationRecord> = STELLA_RELATIONS
): {
  inputX0: string;
  returnX0: 0 | 1;
  isNullPtr: boolean;
  evidenceState: EvidenceStateCode | null;
  evidenceKey: string;
  note: string;
} {
  if (relationAddress === 0) {
    return {
      inputX0: "0x0",
      returnX0: 0,
      isNullPtr: true,
      evidenceState: null,
      evidenceKey: "NULL_POINTER",
      note: "cbz x0 -> relation_invalid (returns 0)",
    };
  }
  const found = relations.find((r) => r.address === relationAddress);
  if (!found) {
    return {
      inputX0: formatHexAddr(relationAddress),
      returnX0: 0,
      isNullPtr: false,
      evidenceState: null,
      evidenceKey: "OUT_OF_RANGE",
      note: "Address not in relationship_registry (returns 0)",
    };
  }
  const meta = EVIDENCE_STATE_META[found.evidenceState];
  return {
    inputX0: formatHexAddr(relationAddress),
    returnX0: found.evidenceState === 1 ? 1 : 0,
    isNullPtr: false,
    evidenceState: found.evidenceState,
    evidenceKey: meta.key,
    note: found.note,
  };
}

export interface StellaStartEmulation {
  registers: {
    x19_entityCount: number;
    x20_relationCount: number;
    x21_verifiedCount: number;
    x22_pendingCount: number;
    x0_exitCode: number;
    x8_lastSyscall: number;
  };
  bss: {
    entity_count: number;
    relation_count: number;
    verified_count: number;
    pending_count: number;
  };
  stdout: string[];
  syscalls: string[];
  unusedDeclaredSymbols: string[];
}

export function emulateStellaStart(): StellaStartEmulation {
  const ec = stellaCountEntities();
  const rc = stellaCountRelations();
  const vc = stellaCountVerified();
  const pc = stellaCountPending();
  return {
    registers: {
      x19_entityCount: ec,
      x20_relationCount: rc,
      x21_verifiedCount: vc,
      x22_pendingCount: pc,
      x0_exitCode: 0,
      x8_lastSyscall: 93,
    },
    bss: {
      entity_count: ec,
      relation_count: rc,
      verified_count: vc,
      pending_count: pc,
    },
    stdout: [
      RODATA_SYSTEM_NAME.replace(/\n$/, ""),
      RODATA_SYSTEM_MODE.replace(/\n$/, ""),
    ],
    syscalls: [
      "svc #0 | x8=64 (sys_write) fd=1 buf=system_name len=36",
      "svc #0 | x8=64 (sys_write) fd=1 buf=system_mode len=20",
      "svc #0 | x8=93 (sys_exit)  status=0",
    ],
    unusedDeclaredSymbols: [
      "entity_label",
      "relation_label",
      "verified_label",
      "pending_label",
      "newline",
      "number_buffer",
    ],
  };
}

export const RAW_STELLA_AARCH64_ASM = `/* STELLA RELATIONSHIP RESEARCH SYSTEM — AArch64 Core
 * Project : NS-NEBULA-AUTO-CORE-001 | Cell : NS-TC-000001
 * MODE    : RESEARCH_ONLY | APPEND_ONLY: TRUE | NO_ERASE: TRUE
 * Target  : Linux AArch64 (16-byte aligned entity & relation structs)
 */
.global _start, stella_init, stella_count_entities, stella_count_relations
.global stella_count_verified, stella_count_pending, stella_find_entity, stella_validate_relation

entity_registry:
    .word 1, 1, 0, 0  /* E01 Stella X (Circuit 1) */
    .word 2, 1, 0, 0  /* E02 World Medical Alliance Thailand */
    .word 3, 1, 0, 0  /* E03 Panacee */
    .word 4, 2, 0, 0  /* E04 PSP Specialties (Circuit 2) */
    .word 5, 2, 0, 0  /* E05 PSP Ventures */
    .word 6, 2, 0, 0  /* E06 Geneus Genetics */
    .word 7, 2, 0, 0  /* E07 Geneus DNA */

relationship_registry:
    .word 1, 2, 1, 2  /* Stella X -> WMA (COMPANY_REPORTED) */
    .word 2, 3, 2, 2  /* WMA -> Panacee (COMPANY_REPORTED) */
    .word 3, 0, 3, 3  /* Panacee -> historical DNA benefit (HISTORICAL) */
    .word 4, 5, 1, 4  /* PSP -> PSP Ventures (UNVERIFIED) */
    .word 5, 6, 1, 2  /* PSP Ventures -> Geneus Genetics (COMPANY_REPORTED) */
    .word 6, 7, 3, 2  /* Geneus Genetics -> Geneus DNA (COMPANY_REPORTED) */`;

// ---------- Append-Only SHA-256 Ledger & Export Summary ----------
export interface StellaAsmLedgerEntry {
  seq: number;
  dedupKey: string;
  category: "ASM_INIT" | "ENTITY_LOOKUP" | "RELATION_CHECK" | "RESEARCH_NOTE";
  targetRef: string;
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface StellaAsmExportSummary {
  project: string;
  masterBoard: string;
  moduleId: string;
  entityCount: number;
  relationCount: number;
  verifiedCount: number;
  pendingCount: number;
  sourceSha256: string;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildPayload(e: Omit<StellaAsmLedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    category: e.category,
    targetRef: e.targetRef,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialStellaAsmLedger(): StellaAsmLedgerEntry[] {
  const emu = emulateStellaStart();
  const b1: Omit<StellaAsmLedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "STELLA_ASM:INIT_7E_6R_0V_6P",
    category: "ASM_INIT",
    targetRef: "_start",
    summary: `Emulated AArch64 _start: entities=${emu.bss.entity_count}, relations=${emu.bss.relation_count}, verified=${emu.bss.verified_count}, pending=${emu.bss.pending_count} (RESEARCH_ONLY, NO_ERASE).`,
    recordedAtUtc: "2026-12-20T08:01:58.000Z",
    prevHash: "GENESIS_NS_TC_000001_STELLA_ASM",
  };
  const h1 = sha256Hex(buildPayload(b1));
  return [{ ...b1, hash: h1 }];
}

export function appendStellaAsmEntry(
  ledger: readonly StellaAsmLedgerEntry[],
  input: {
    category: StellaAsmLedgerEntry["category"];
    targetRef: string;
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): {
  appended: boolean;
  duplicateBlocked: boolean;
  reason: string;
  ledger: StellaAsmLedgerEntry[];
} {
  const cleanSummary = input.summary.trim();
  const cleanTarget = input.targetRef.trim() || "GLOBAL";
  if (!cleanSummary) {
    return {
      appended: false,
      duplicateBlocked: false,
      reason: "Summary cannot be empty.",
      ledger: [...ledger],
    };
  }
  const dedupKey =
    input.dedupKey?.trim() ||
    `${input.category}:${cleanTarget.toUpperCase()}:${cleanSummary.toUpperCase()}`;
  const isDup = ledger.some(
    (item) =>
      item.dedupKey === dedupKey ||
      (item.category === input.category &&
        item.targetRef === cleanTarget &&
        item.summary === cleanSummary)
  );
  if (isDup) {
    return {
      appended: false,
      duplicateBlocked: true,
      reason: `DUPLICATE_CHECK=ENABLED: Blocked duplicate entry (${dedupKey}).`,
      ledger: [...ledger],
    };
  }

  const prev = ledger[ledger.length - 1];
  const seq = (prev?.seq ?? 0) + 1;
  const now = input.nowDate ?? new Date();
  const base: Omit<StellaAsmLedgerEntry, "hash"> = {
    seq,
    dedupKey,
    category: input.category,
    targetRef: cleanTarget,
    summary: cleanSummary,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_STELLA_ASM",
  };
  const hash = sha256Hex(buildPayload(base));
  return {
    appended: true,
    duplicateBlocked: false,
    reason: `Appended seq #${seq} (${dedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifyStellaAsmLedger(
  ledger: readonly StellaAsmLedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty ledger." };
  }
  const keys = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (keys.has(e.dedupKey)) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Dup at seq ${e.seq}` };
    }
    keys.add(e.dedupKey);
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_STELLA_ASM") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash" };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}` };
    }
    const expected = sha256Hex(
      buildPayload({
        seq: e.seq,
        dedupKey: e.dedupKey,
        category: e.category,
        targetRef: e.targetRef,
        summary: e.summary,
        recordedAtUtc: e.recordedAtUtc,
        prevHash: e.prevHash,
      })
    );
    if (e.hash !== expected) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Hash mismatch at seq ${e.seq}` };
    }
  }
  return { valid: true, totalEntries: ledger.length, headHash: ledger[ledger.length - 1].hash };
}

export function summarizeStellaAsmForExport(
  ledger: readonly StellaAsmLedgerEntry[]
): StellaAsmExportSummary {
  const vfy = verifyStellaAsmLedger(ledger);
  return {
    project: STELLA_ASM_GOVERNANCE.project,
    masterBoard: STELLA_ASM_GOVERNANCE.masterBoard,
    moduleId: STELLA_ASM_GOVERNANCE.moduleId,
    entityCount: stellaCountEntities(),
    relationCount: stellaCountRelations(),
    verifiedCount: stellaCountVerified(),
    pendingCount: stellaCountPending(),
    sourceSha256: sha256Hex(RAW_STELLA_AARCH64_ASM),
    totalEntries: vfy.totalEntries,
    valid: vfy.valid,
    headHash: vfy.headHash,
  };
}

export function loadPersistedStellaAsmBundle(): {
  ledger: StellaAsmLedgerEntry[];
  summary: StellaAsmExportSummary | null;
} {
  try {
    if (typeof localStorage === "undefined") {
      return { ledger: createInitialStellaAsmLedger(), summary: null };
    }
    const raw = localStorage.getItem(STELLA_ASM_STORAGE_KEY);
    if (!raw) {
      return { ledger: createInitialStellaAsmLedger(), summary: null };
    }
    const parsed = JSON.parse(raw) as {
      ledger?: StellaAsmLedgerEntry[];
      summary?: StellaAsmExportSummary;
    };
    const validLedger =
      Array.isArray(parsed.ledger) &&
      parsed.ledger.length > 0 &&
      verifyStellaAsmLedger(parsed.ledger).valid
        ? parsed.ledger
        : createInitialStellaAsmLedger();
    return { ledger: validLedger, summary: parsed.summary ?? null };
  } catch {
    return { ledger: createInitialStellaAsmLedger(), summary: null };
  }
}

export function savePersistedStellaAsmBundle(
  ledger: readonly StellaAsmLedgerEntry[],
  summary: StellaAsmExportSummary
): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(
        STELLA_ASM_STORAGE_KEY,
        JSON.stringify({ ledger, summary })
      );
    }
  } catch {
    // ignore storage errors
  }
}

export function readPersistedStellaAsmExportSummary(): StellaAsmExportSummary | null {
  return loadPersistedStellaAsmBundle().summary;
}

export function buildStellaAsmSe33Frame(
  ledger: readonly StellaAsmLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const sum = summarizeStellaAsmForExport(ledger);
  const payload = JSON.stringify({
    mod: "STELLA_AARCH64",
    proj: sum.project,
    ent: sum.entityCount,
    rel: sum.relationCount,
    ver: sum.verifiedCount,
    pend: sum.pendingCount,
    head: sum.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x08,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_STELLA_AARCH64");
}

export function runAllStellaAsmSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Exact record counts (7 entities, 6 relations, 0 verified, 6 pending)
  const emu = emulateStellaStart();
  checks.push({
    id: "ASM_01_COUNTS_EXACT",
    label: "16B struct counts match: 7 entities, 6 relations, 0 verified, 6 pending",
    passed:
      emu.bss.entity_count === 7 &&
      emu.bss.relation_count === 6 &&
      emu.bss.verified_count === 0 &&
      emu.bss.pending_count === 6,
    detail: `ent=${emu.bss.entity_count}, rel=${emu.bss.relation_count}, ver=${emu.bss.verified_count}, pend=${emu.bss.pending_count}`,
  });

  // 2. .rodata sys_write lengths exact (36 & 20 bytes)
  const lens = verifyRodataStringLengths();
  checks.push({
    id: "ASM_02_RODATA_LENGTHS",
    label: "sys_write byte lengths match exact UTF-8 sizes (36 & 20)",
    passed: lens.allMatch,
    detail: `name=${lens.systemNameBytes}B, mode=${lens.systemModeBytes}B`,
  });

  // 3. stella_find_entity lookup (found E04, missing E99 -> 0x0)
  const f4 = stellaFindEntity(4);
  const f99 = stellaFindEntity(99);
  checks.push({
    id: "ASM_03_FIND_ENTITY",
    label: "stella_find_entity returns address for E04 and 0x0 for missing ID",
    passed: f4.found && f4.address === 0x40002030 && !f99.found && f99.address === 0,
    detail: `E04=${f4.hexAddress} (steps=${f4.steps}), E99=${f99.hexAddress}`,
  });

  // 4. stella_validate_relation (null -> 0, state 2/3/4 -> 0)
  const vNull = stellaValidateRelation(0);
  const v0 = stellaValidateRelation(STELLA_RELATIONS[0].address);
  const v3 = stellaValidateRelation(STELLA_RELATIONS[3].address);
  checks.push({
    id: "ASM_04_VALIDATE_RELATION",
    label: "stella_validate_relation rejects NULL and non-verified states (2/3/4 -> 0)",
    passed: vNull.returnX0 === 0 && v0.returnX0 === 0 && v3.returnX0 === 0,
    detail: `NULL->${vNull.returnX0}, R0(s=${v0.evidenceState})->${v0.returnX0}, R3(s=${v3.evidenceState})->${v3.returnX0}`,
  });

  // 5. Little-endian 16-byte memory encoding
  const dump0 = encodeRecordLittleEndianHex(1, 1, 0, 0);
  checks.push({
    id: "ASM_05_LE_MEMORY_DUMP",
    label: "Little-endian 16-byte struct serialization matches AArch64 .word layout",
    passed: dump0 === "01 00 00 00 01 00 00 00 00 00 00 00 00 00 00 00",
    detail: dump0.slice(0, 23) + "...",
  });

  // 6. Append-only SHA-256 ledger & S.E.33 frame
  const l0 = createInitialStellaAsmLedger();
  const dup = appendStellaAsmEntry(l0, {
    category: "ASM_INIT",
    targetRef: "_start",
    dedupKey: "STELLA_ASM:INIT_7E_6R_0V_6P",
    summary: "Duplicate init",
  });
  const frame = buildStellaAsmSe33Frame(l0, 9998n);
  checks.push({
    id: "ASM_06_LEDGER_AND_SE33",
    label: "SHA-256 ledger blocks duplicates and builds valid S.E.33 frame (0x33)",
    passed:
      !dup.appended &&
      dup.duplicateBlocked &&
      verifyStellaAsmLedger(l0).valid &&
      frame.isValid &&
      frame.header.magic === 0x33,
    detail: `dupBlocked=${dup.duplicateBlocked}, magic=0x${frame.header.magic.toString(16)}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
