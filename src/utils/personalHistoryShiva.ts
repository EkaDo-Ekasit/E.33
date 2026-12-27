import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// PERSONAL-HISTORY / SHIVA-FAMILY-FORM
// YEAR: 2025 / B.E. 2568 | YEAR_BASIS: INFERRED FROM CONTEXT
// SOURCE STATUS: USER-PROVIDED / NOT INDEPENDENTLY VERIFIED
// INTEGRITY: ADD MORE, NEVER ERASE | VERIFY BEFORE INTEGRATION | NO INFERRED RELATIONSHIP CONCLUSION
// ============================================================================

export const PERSONAL_HISTORY_SHIVA_STORAGE_KEY =
  "ekadonis_personal_history_shiva_family_v1";

export const SHIVA_FAMILY_ARCHIVE_SPEC = {
  archiveId: "PERSONAL-HISTORY / SHIVA-FAMILY-FORM",
  yearGregorian: 2025,
  yearBe: 2568,
  yearBasis: "INFERRED FROM CONTEXT",
  place: {
    name: "เทวาลัยพระพิฆเนศบางใหญ่",
    address: "6/39 ถนนกาญจนาภิเษก",
    subdistrict: "เสาธงหิน",
    district: "บางใหญ่",
    province: "นนทบุรี",
  },
  deity: {
    names: "พระศิวะ + พระแม่อุมาเทวี",
    form: "ปางครอบครัว",
  },
  sourceStatus: "USER-PROVIDED / NOT INDEPENDENTLY VERIFIED",
  integrityRules: [
    "ADD MORE, NEVER ERASE",
    "VERIFY BEFORE INTEGRATION",
    "NO INFERRED RELATIONSHIP CONCLUSION",
  ] as const,
} as const;

export const INITIAL_UNKNOWN_FIELDS = [
  { key: "original_wish", label: "คำขอพรเดิม", status: "UNKNOWN" as const },
  { key: "renounced_item", label: "สิ่งที่สละ", status: "UNKNOWN" as const },
  {
    key: "severed_target",
    label: "สิ่งที่ต้องการให้ขาดออกจากกัน",
    status: "UNKNOWN" as const,
  },
  {
    key: "temple_visit_date",
    label: "วันที่ไปเทวาลัย",
    status: "UNKNOWN" as const,
  },
  {
    key: "wish_outcome",
    label: "ผลลัพธ์ของคำขอพร",
    status: "UNKNOWN" as const,
  },
] as const;

export const DEFAULT_SHIVA_ARCHIVE_BLOCK = `PERSONAL-HISTORY / SHIVA-FAMILY-FORM

YEAR: 2025 / B.E. 2568
YEAR_BASIS: INFERRED FROM CONTEXT

PLACE:
เทวาลัยพระพิฆเนศบางใหญ่
6/39 ถนนกาญจนาภิเษก
เสาธงหิน / บางใหญ่ / นนทบุรี

DEITY:
พระศิวะ + พระแม่อุมาเทวี
FORM: ปางครอบครัว

USER-REPORTED EVENT:
ผู้ใช้เล่าว่าได้ขอพรต่อพระศิวะ
และในปีเดียวกันยอมสละสิ่งที่เคยขอพร
โดยระบุว่าเป็นการผิดคำเพราะตัวเอง
เพื่อให้บางอย่างขาดออกจากกัน

SEPARATE EVENT:
ศาลหลักเมืองนนทบุรี
ไปกับภรรยาเก่า 7 ครั้ง ทุกวันอาทิตย์
เพื่อขอพร

SOURCE STATUS:
USER-PROVIDED / NOT INDEPENDENTLY VERIFIED

UNKNOWN:
- คำขอพรเดิม
- สิ่งที่สละ
- สิ่งที่ต้องการให้ขาดออกจากกัน
- วันที่ไปเทวาลัย
- ผลลัพธ์ของคำขอพร

INTEGRITY:
ADD MORE, NEVER ERASE
VERIFY BEFORE INTEGRATION
NO INFERRED RELATIONSHIP CONCLUSION`;

export type PersonalHistoryEventCategory =
  | "USER_REPORTED_EVENT"
  | "SEPARATE_EVENT"
  | "UNKNOWN_CLARIFICATION";

export interface PersonalHistoryArchiveRecord {
  recordId: string;
  parentRecordId: string;
  category: PersonalHistoryEventCategory;
  yearLabel: string;
  yearBasis: string;
  place: string;
  deityOrSite: string;
  summaryLines: string[];
  targetUnknownKey?: string | null;
  sourceStatus: "USER-PROVIDED / NOT INDEPENDENTLY VERIFIED";
  independentVerificationRef: string;
  relationshipConclusionInferred: false;
  separateFromOtherEvents: true;
}

export interface PersonalHistoryLedgerEntry {
  seq: number;
  entryId: string;
  record: PersonalHistoryArchiveRecord;
  recordedAtUtc: string;
  previousHash: string;
  entryHash: string;
}

export interface PersonalHistoryExportSummary {
  archiveId: string;
  yearLabel: string;
  yearBasis: string;
  sourceStatus: string;
  totalEntries: number;
  userReportedEventsCount: number;
  separateEventsCount: number;
  unknownFieldsCount: number;
  latestRecordId: string;
  headHash: string;
  valid: boolean;
}

/**
 * Blocks any inferred causal or relationship conclusion connecting separate events
 * or fabricating unverified verification claims.
 */
export function scanPersonalHistoryPolicyViolations(text: string): string[] {
  const issues: string[] = [];
  if (!text) return issues;

  if (
    /\b(caused divorce|caused separation|proves breakup|proves karmic|confirmed outcome|independently verified without source)\b/i.test(
      text
    ) ||
    /(ทำให้เลิกกัน|พิสูจน์ว่าเลิกกัน|ผลโดยตรงต่อภรรยาเก่า|เป็นผลจาก.*ภรรยาเก่า|ผิดคำ.*ภรรยาเก่า|ยืนยันแล้วว่าเกิดจากคำสาบาน|เชื่อมโยงโดยตรงกับศาลหลักเมือง)/.test(
      text
    )
  ) {
    issues.push(
      "NO INFERRED RELATIONSHIP CONCLUSION: Cannot infer causal or relationship conclusions between separate events."
    );
  }

  if (
    /\b(NO_INFERRED_RELATIONSHIP_CONCLUSION\s*=\s*FALSE|VERIFY_BEFORE_INTEGRATION\s*=\s*FALSE|ERASE_ORIGINAL)\b/i.test(
      text
    )
  ) {
    issues.push("INTEGRITY VIOLATION: Cannot override ADD MORE, NEVER ERASE or epistemic locks.");
  }

  return issues;
}

export function validatePersonalHistoryRecord(
  rec: PersonalHistoryArchiveRecord,
  existingLedger: PersonalHistoryLedgerEntry[]
): { valid: boolean; holdReasons: string[] } {
  const holdReasons: string[] = [];

  if (!rec.recordId.trim()) {
    holdReasons.push("Missing recordId.");
  } else if (existingLedger.some((e) => e.record.recordId === rec.recordId.trim())) {
    holdReasons.push(
      `ADD MORE, NEVER ERASE: recordId "${rec.recordId}" already exists; overwrite forbidden.`
    );
  }

  if (existingLedger.length > 0) {
    if (!rec.parentRecordId.trim()) {
      holdReasons.push("ADD MORE, NEVER ERASE: parentRecordId is required.");
    } else if (!existingLedger.some((e) => e.record.recordId === rec.parentRecordId.trim())) {
      holdReasons.push(
        `VERIFY BEFORE INTEGRATION: parentRecordId "${rec.parentRecordId}" not found in archive.`
      );
    }
  }

  if (!rec.place.trim()) {
    holdReasons.push("Missing place field.");
  }

  const nonEmptyLines = rec.summaryLines.map((l) => l.trim()).filter(Boolean);
  if (nonEmptyLines.length === 0) {
    holdReasons.push("Missing narrative / summary lines.");
  }

  if (rec.sourceStatus !== "USER-PROVIDED / NOT INDEPENDENTLY VERIFIED") {
    holdReasons.push(
      "VERIFY BEFORE INTEGRATION: sourceStatus must remain USER-PROVIDED / NOT INDEPENDENTLY VERIFIED without external proof."
    );
  }

  if (rec.relationshipConclusionInferred !== false || rec.separateFromOtherEvents !== true) {
    holdReasons.push(
      "NO INFERRED RELATIONSHIP CONCLUSION: Events must remain marked as separate without inferred conclusions."
    );
  }

  const combined = `${rec.place}\n${rec.deityOrSite}\n${nonEmptyLines.join("\n")}\n${rec.independentVerificationRef}`;
  holdReasons.push(...scanPersonalHistoryPolicyViolations(combined));

  return { valid: holdReasons.length === 0, holdReasons };
}

function computeHistoryEntryHash(
  seq: number,
  entryId: string,
  record: PersonalHistoryArchiveRecord,
  recordedAtUtc: string,
  previousHash: string
): string {
  return sha256Hex(
    JSON.stringify({
      seq,
      entryId,
      record,
      recordedAtUtc,
      previousHash,
    })
  );
}

export function createInitialPersonalHistoryLedger(): PersonalHistoryLedgerEntry[] {
  const rec1: PersonalHistoryArchiveRecord = {
    recordId: "PH-SHIVA-FAMILY-2025-001",
    parentRecordId: "GENESIS",
    category: "USER_REPORTED_EVENT",
    yearLabel: "2025 / B.E. 2568",
    yearBasis: "INFERRED FROM CONTEXT",
    place: "เทวาลัยพระพิฆเนศบางใหญ่ · 6/39 ถนนกาญจนาภิเษก · เสาธงหิน / บางใหญ่ / นนทบุรี",
    deityOrSite: "พระศิวะ + พระแม่อุมาเทวี (ปางครอบครัว)",
    summaryLines: [
      "ผู้ใช้เล่าว่าได้ขอพรต่อพระศิวะ",
      "และในปีเดียวกันยอมสละสิ่งที่เคยขอพร",
      "โดยระบุว่าเป็นการผิดคำเพราะตัวเอง",
      "เพื่อให้บางอย่างขาดออกจากกัน",
    ],
    targetUnknownKey: null,
    sourceStatus: "USER-PROVIDED / NOT INDEPENDENTLY VERIFIED",
    independentVerificationRef: "USER_NARRATIVE_PENDING_PRIMARY_RECORDS",
    relationshipConclusionInferred: false,
    separateFromOtherEvents: true,
  };

  const ts1 = "2026-12-10T12:28:16.000Z";
  const hash1 = computeHistoryEntryHash(1, "PH-LOG-0001", rec1, ts1, "GENESIS");

  const rec2: PersonalHistoryArchiveRecord = {
    recordId: "PH-SEPARATE-NONTHABURI-002",
    parentRecordId: "PH-SHIVA-FAMILY-2025-001",
    category: "SEPARATE_EVENT",
    yearLabel: "UNSPECIFIED_YEAR (LOGGED_SEPARATELY)",
    yearBasis: "SEPARATE_EVENT_NO_INFERRED_LINK",
    place: "ศาลหลักเมืองนนทบุรี",
    deityOrSite: "ศาลหลักเมืองนนทบุรี (SEPARATE EVENT)",
    summaryLines: [
      "ศาลหลักเมืองนนทบุรี",
      "ไปกับภรรยาเก่า 7 ครั้ง ทุกวันอาทิตย์",
      "เพื่อขอพร",
    ],
    targetUnknownKey: null,
    sourceStatus: "USER-PROVIDED / NOT INDEPENDENTLY VERIFIED",
    independentVerificationRef: "USER_NARRATIVE_PENDING_PRIMARY_RECORDS",
    relationshipConclusionInferred: false,
    separateFromOtherEvents: true,
  };

  const ts2 = "2026-12-10T12:28:17.000Z";
  const hash2 = computeHistoryEntryHash(2, "PH-LOG-0002", rec2, ts2, hash1);

  return [
    {
      seq: 1,
      entryId: "PH-LOG-0001",
      record: rec1,
      recordedAtUtc: ts1,
      previousHash: "GENESIS",
      entryHash: hash1,
    },
    {
      seq: 2,
      entryId: "PH-LOG-0002",
      record: rec2,
      recordedAtUtc: ts2,
      previousHash: hash1,
      entryHash: hash2,
    },
  ];
}

export function appendPersonalHistoryEntry(
  ledger: PersonalHistoryLedgerEntry[],
  draft: Omit<
    PersonalHistoryArchiveRecord,
    "sourceStatus" | "relationshipConclusionInferred" | "separateFromOtherEvents"
  >
): {
  ok: boolean;
  holdReasons: string[];
  nextLedger: PersonalHistoryLedgerEntry[];
} {
  const candidate: PersonalHistoryArchiveRecord = {
    ...draft,
    sourceStatus: "USER-PROVIDED / NOT INDEPENDENTLY VERIFIED",
    relationshipConclusionInferred: false,
    separateFromOtherEvents: true,
  };

  const validation = validatePersonalHistoryRecord(candidate, ledger);
  if (!validation.valid) {
    return { ok: false, holdReasons: validation.holdReasons, nextLedger: ledger };
  }

  const head = ledger[ledger.length - 1];
  const nextSeq = (head?.seq ?? 0) + 1;
  const previousHash = head?.entryHash ?? "GENESIS";
  const entryId = `PH-LOG-${String(nextSeq).padStart(4, "0")}`;
  const ts = new Date().toISOString();
  const entryHash = computeHistoryEntryHash(nextSeq, entryId, candidate, ts, previousHash);

  return {
    ok: true,
    holdReasons: [],
    nextLedger: [
      ...ledger,
      {
        seq: nextSeq,
        entryId,
        record: candidate,
        recordedAtUtc: ts,
        previousHash,
        entryHash,
      },
    ],
  };
}

export function verifyPersonalHistoryLedger(ledger: PersonalHistoryLedgerEntry[]): {
  valid: boolean;
  failedSeq: number | null;
} {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, failedSeq: 0 };
  }
  let expectedPrev = "GENESIS";
  for (let i = 0; i < ledger.length; i++) {
    const entry = ledger[i];
    if (entry.seq !== i + 1) {
      return { valid: false, failedSeq: entry.seq };
    }
    if (entry.previousHash !== expectedPrev) {
      return { valid: false, failedSeq: entry.seq };
    }
    const recomputed = computeHistoryEntryHash(
      entry.seq,
      entry.entryId,
      entry.record,
      entry.recordedAtUtc,
      entry.previousHash
    );
    if (recomputed !== entry.entryHash) {
      return { valid: false, failedSeq: entry.seq };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, failedSeq: null };
}

export function parsePersonalHistoryBlock(text: string): {
  valid: boolean;
  missingTokens: string[];
  violations: string[];
  reason?: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      valid: false,
      missingTokens: ["EMPTY_BLOCK"],
      violations: [],
      reason: "VERIFY BEFORE INTEGRATION: Empty personal history block.",
    };
  }
  const required = [
    "PERSONAL-HISTORY / SHIVA-FAMILY-FORM",
    "2025 / B.E. 2568",
    "INFERRED FROM CONTEXT",
    "เทวาลัยพระพิฆเนศบางใหญ่",
    "พระศิวะ + พระแม่อุมาเทวี",
    "ปางครอบครัว",
    "ศาลหลักเมืองนนทบุรี",
    "USER-PROVIDED / NOT INDEPENDENTLY VERIFIED",
    "ADD MORE, NEVER ERASE",
    "VERIFY BEFORE INTEGRATION",
    "NO INFERRED RELATIONSHIP CONCLUSION",
  ];
  const missingTokens = required.filter((tok) => !trimmed.includes(tok));
  const violations = scanPersonalHistoryPolicyViolations(trimmed);
  if (missingTokens.length > 0 || violations.length > 0) {
    return {
      valid: false,
      missingTokens,
      violations,
      reason:
        violations[0] ??
        `HOLD: Missing required personal history tokens (${missingTokens.join(", ")})`,
    };
  }
  return { valid: true, missingTokens: [], violations: [] };
}

export function loadPersonalHistoryLedger(): PersonalHistoryLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") {
      return createInitialPersonalHistoryLedger();
    }
    const raw = localStorage.getItem(PERSONAL_HISTORY_SHIVA_STORAGE_KEY);
    if (!raw) return createInitialPersonalHistoryLedger();
    const parsed = JSON.parse(raw) as PersonalHistoryLedgerEntry[];
    return verifyPersonalHistoryLedger(parsed).valid
      ? parsed
      : createInitialPersonalHistoryLedger();
  } catch {
    return createInitialPersonalHistoryLedger();
  }
}

export function savePersonalHistoryLedger(
  ledger: PersonalHistoryLedgerEntry[]
): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyPersonalHistoryLedger(ledger).valid) return false;
    localStorage.setItem(PERSONAL_HISTORY_SHIVA_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildPersonalHistorySe33Frame(
  ledger: PersonalHistoryLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const payloadObj = {
    archiveId: SHIVA_FAMILY_ARCHIVE_SPEC.archiveId,
    year: "2025/2568",
    yearBasis: SHIVA_FAMILY_ARCHIVE_SPEC.yearBasis,
    sourceStatus: SHIVA_FAMILY_ARCHIVE_SPEC.sourceStatus,
    entries: ledger.length,
    latestRecordId: head?.record.recordId ?? "NONE",
    unknownCount: INITIAL_UNKNOWN_FIELDS.length,
    noInferredRelationshipConclusion: true,
    hashPrefix: head?.entryHash.slice(0, 16) ?? "GENESIS",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "PERSONAL_HISTORY_SHIVA");
}

export function readPersistedPersonalHistoryExportSummary(): PersonalHistoryExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(PERSONAL_HISTORY_SHIVA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersonalHistoryLedgerEntry[];
    if (!verifyPersonalHistoryLedger(parsed).valid) return null;
    const head = parsed[parsed.length - 1];
    return {
      archiveId: SHIVA_FAMILY_ARCHIVE_SPEC.archiveId,
      yearLabel: `${SHIVA_FAMILY_ARCHIVE_SPEC.yearGregorian} / B.E. ${SHIVA_FAMILY_ARCHIVE_SPEC.yearBe}`,
      yearBasis: SHIVA_FAMILY_ARCHIVE_SPEC.yearBasis,
      sourceStatus: SHIVA_FAMILY_ARCHIVE_SPEC.sourceStatus,
      totalEntries: parsed.length,
      userReportedEventsCount: parsed.filter(
        (e) => e.record.category === "USER_REPORTED_EVENT"
      ).length,
      separateEventsCount: parsed.filter((e) => e.record.category === "SEPARATE_EVENT").length,
      unknownFieldsCount: INITIAL_UNKNOWN_FIELDS.length,
      latestRecordId: head.record.recordId,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (8 Checks) ----------
export function runAllPersonalHistorySelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  const l0 = createInitialPersonalHistoryLedger();
  const v0 = verifyPersonalHistoryLedger(l0);
  checks.push({
    id: 1,
    name: "Initial Separated Events (Shiva Family + Nonthaburi City Pillar) & SHA-256 Chain",
    status:
      v0.valid &&
      l0.length === 2 &&
      l0[0].record.category === "USER_REPORTED_EVENT" &&
      l0[1].record.category === "SEPARATE_EVENT"
        ? "PASS"
        : "FAIL",
    detail: `entries=${l0.length}, valid=${v0.valid}`,
  });

  checks.push({
    id: 2,
    name: "Explicit 5 UNKNOWN Fields Preserved (No Fabrication)",
    status:
      INITIAL_UNKNOWN_FIELDS.length === 5 &&
      INITIAL_UNKNOWN_FIELDS.every((u) => u.status === "UNKNOWN")
        ? "PASS"
        : "FAIL",
    detail: INITIAL_UNKNOWN_FIELDS.map((u) => u.label).join(", "),
  });

  checks.push({
    id: 3,
    name: "NO INFERRED RELATIONSHIP CONCLUSION Lock Across Both Seed Records",
    status: l0.every(
      (e) =>
        e.record.relationshipConclusionInferred === false &&
        e.record.separateFromOtherEvents === true &&
        e.record.sourceStatus === "USER-PROVIDED / NOT INDEPENDENTLY VERIFIED"
    )
      ? "PASS"
      : "FAIL",
    detail: "separateFromOtherEvents=true, relationshipConclusionInferred=false",
  });

  const inferredBlock = appendPersonalHistoryEntry(l0, {
    recordId: "PH-INF-BAD",
    parentRecordId: l0[1].record.recordId,
    category: "UNKNOWN_CLARIFICATION",
    yearLabel: "2025 / B.E. 2568",
    yearBasis: "INFERRED FROM CONTEXT",
    place: "เทวาลัยพระพิฆเนศบางใหญ่",
    deityOrSite: "พระศิวะ",
    summaryLines: ["caused divorce directly because of the shrine visit"],
    targetUnknownKey: "wish_outcome",
    independentVerificationRef: "NONE",
  });
  checks.push({
    id: 4,
    name: "Fail-Closed Block on Unverified Relationship / Causal Inference",
    status: !inferredBlock.ok ? "PASS" : "FAIL",
    detail: inferredBlock.holdReasons[0] ?? "blocked",
  });

  const overwriteAttempt = appendPersonalHistoryEntry(l0, {
    recordId: l0[0].record.recordId,
    parentRecordId: l0[1].record.recordId,
    category: "USER_REPORTED_EVENT",
    yearLabel: "2025 / B.E. 2568",
    yearBasis: "INFERRED FROM CONTEXT",
    place: "เทวาลัยพระพิฆเนศบางใหญ่",
    deityOrSite: "พระศิวะ",
    summaryLines: ["Overwrite attempt"],
    independentVerificationRef: "NONE",
  });
  checks.push({
    id: 5,
    name: "ADD MORE, NEVER ERASE Duplicate recordId Guard",
    status: !overwriteAttempt.ok ? "PASS" : "FAIL",
    detail: overwriteAttempt.holdReasons[0] ?? "blocked",
  });

  const missingParent = appendPersonalHistoryEntry(l0, {
    recordId: "PH-NOPARENT-BAD",
    parentRecordId: "NON_EXISTENT_ID",
    category: "UNKNOWN_CLARIFICATION",
    yearLabel: "2025 / B.E. 2568",
    yearBasis: "INFERRED FROM CONTEXT",
    place: "เทวาลัยพระพิฆเนศบางใหญ่",
    deityOrSite: "พระศิวะ",
    summaryLines: ["Clarification note"],
    targetUnknownKey: "temple_visit_date",
    independentVerificationRef: "USER_NOTE",
  });
  checks.push({
    id: 6,
    name: "VERIFY BEFORE INTEGRATION Parent Lineage Check",
    status: !missingParent.ok ? "PASS" : "FAIL",
    detail: missingParent.holdReasons[0] ?? "blocked",
  });

  const validClarification = appendPersonalHistoryEntry(l0, {
    recordId: "PH-CLARIFY-0003",
    parentRecordId: l0[1].record.recordId,
    category: "UNKNOWN_CLARIFICATION",
    yearLabel: "2025 / B.E. 2568",
    yearBasis: "INFERRED FROM CONTEXT",
    place: "เทวาลัยพระพิฆเนศบางใหญ่",
    deityOrSite: "พระศิวะ + พระแม่อุมาเทวี (ปางครอบครัว)",
    summaryLines: ["บันทึกเพิ่มเติมจากผู้ใช้: ยังไม่ระบุวันที่ไปเทวาลัย (คงสถานะ USER-PROVIDED)"],
    targetUnknownKey: "temple_visit_date",
    independentVerificationRef: "USER_FOLLOWUP_UNVERIFIED",
  });
  const tampered = validClarification.nextLedger.map((e, i) =>
    i === 0
      ? { ...e, record: { ...e.record, summaryLines: ["TAMPERED"] } }
      : e
  );
  checks.push({
    id: 7,
    name: "Append-Only Clarification & SHA-256 Tamper Detection",
    status:
      validClarification.ok &&
      verifyPersonalHistoryLedger(validClarification.nextLedger).valid &&
      !verifyPersonalHistoryLedger(tampered).valid
        ? "PASS"
        : "FAIL",
    detail: `entries=${validClarification.nextLedger.length}`,
  });

  const frame = buildPersonalHistorySe33Frame(validClarification.nextLedger, 99701n);
  const blockOk = parsePersonalHistoryBlock(DEFAULT_SHIVA_ARCHIVE_BLOCK);
  const blockBad = parsePersonalHistoryBlock(
    DEFAULT_SHIVA_ARCHIVE_BLOCK.replace("NO INFERRED RELATIONSHIP CONCLUSION", "")
  );
  checks.push({
    id: 8,
    name: "S.E.33 Frame & Canonical Personal History Block Parser",
    status:
      frame.isValid &&
      frame.header.magic === 0x33 &&
      blockOk.valid &&
      !blockBad.valid
        ? "PASS"
        : "FAIL",
    detail: `checksum=0x${frame.checksum.toString(16).padStart(16, "0")}`,
  });

  const passedCount = checks.filter((c) => c.status === "PASS").length;
  return {
    totalChecks: checks.length,
    passedCount,
    allPassed: passedCount === checks.length,
    checks,
  };
}
