import { describe, expect, it } from "vitest";
import {
  appendPersonalHistoryEntry,
  buildPersonalHistorySe33Frame,
  createInitialPersonalHistoryLedger,
  DEFAULT_SHIVA_ARCHIVE_BLOCK,
  INITIAL_UNKNOWN_FIELDS,
  parsePersonalHistoryBlock,
  runAllPersonalHistorySelfTests,
  SHIVA_FAMILY_ARCHIVE_SPEC,
  verifyPersonalHistoryLedger,
} from "../utils/personalHistoryShiva";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("PERSONAL-HISTORY / SHIVA-FAMILY-FORM", () => {
  it("preserves exact metadata, place, deity form, year basis, and integrity rules", () => {
    expect(SHIVA_FAMILY_ARCHIVE_SPEC.archiveId).toBe("PERSONAL-HISTORY / SHIVA-FAMILY-FORM");
    expect(SHIVA_FAMILY_ARCHIVE_SPEC.yearGregorian).toBe(2025);
    expect(SHIVA_FAMILY_ARCHIVE_SPEC.yearBe).toBe(2568);
    expect(SHIVA_FAMILY_ARCHIVE_SPEC.yearBasis).toBe("INFERRED FROM CONTEXT");
    expect(SHIVA_FAMILY_ARCHIVE_SPEC.place.name).toBe("เทวาลัยพระพิฆเนศบางใหญ่");
    expect(SHIVA_FAMILY_ARCHIVE_SPEC.deity.names).toBe("พระศิวะ + พระแม่อุมาเทวี");
    expect(SHIVA_FAMILY_ARCHIVE_SPEC.deity.form).toBe("ปางครอบครัว");
    expect(SHIVA_FAMILY_ARCHIVE_SPEC.sourceStatus).toBe(
      "USER-PROVIDED / NOT INDEPENDENTLY VERIFIED"
    );
    expect(SHIVA_FAMILY_ARCHIVE_SPEC.integrityRules).toEqual([
      "ADD MORE, NEVER ERASE",
      "VERIFY BEFORE INTEGRATION",
      "NO INFERRED RELATIONSHIP CONCLUSION",
    ]);
  });

  it("keeps USER-REPORTED EVENT separate from SEPARATE EVENT and preserves 5 UNKNOWN fields", () => {
    const l0 = createInitialPersonalHistoryLedger();
    expect(verifyPersonalHistoryLedger(l0).valid).toBe(true);
    expect(l0).toHaveLength(2);
    expect(l0[0].record.category).toBe("USER_REPORTED_EVENT");
    expect(l0[1].record.category).toBe("SEPARATE_EVENT");
    expect(l0[1].record.place).toBe("ศาลหลักเมืองนนทบุรี");
    expect(l0[0].record.relationshipConclusionInferred).toBe(false);
    expect(l0[1].record.relationshipConclusionInferred).toBe(false);
    expect(l0[0].record.separateFromOtherEvents).toBe(true);
    expect(l0[1].record.separateFromOtherEvents).toBe(true);

    expect(INITIAL_UNKNOWN_FIELDS).toHaveLength(5);
    expect(INITIAL_UNKNOWN_FIELDS.map((u) => u.label)).toEqual([
      "คำขอพรเดิม",
      "สิ่งที่สละ",
      "สิ่งที่ต้องการให้ขาดออกจากกัน",
      "วันที่ไปเทวาลัย",
      "ผลลัพธ์ของคำขอพร",
    ]);
  });

  it("blocks inferred relationship conclusions, duplicate recordIds, and missing parents, while verifying SHA-256 chain", () => {
    const l0 = createInitialPersonalHistoryLedger();

    // Block inferred relationship conclusion (EN and TH)
    expect(
      appendPersonalHistoryEntry(l0, {
        recordId: "PH-INF-1",
        parentRecordId: l0[1].record.recordId,
        category: "UNKNOWN_CLARIFICATION",
        yearLabel: "2025 / B.E. 2568",
        yearBasis: "INFERRED FROM CONTEXT",
        place: "เทวาลัยพระพิฆเนศบางใหญ่",
        deityOrSite: "พระศิวะ",
        summaryLines: ["caused divorce directly"],
        independentVerificationRef: "NONE",
      }).ok
    ).toBe(false);

    expect(
      appendPersonalHistoryEntry(l0, {
        recordId: "PH-INF-2",
        parentRecordId: l0[1].record.recordId,
        category: "UNKNOWN_CLARIFICATION",
        yearLabel: "2025 / B.E. 2568",
        yearBasis: "INFERRED FROM CONTEXT",
        place: "ศาลหลักเมืองนนทบุรี",
        deityOrSite: "ศาลหลักเมือง",
        summaryLines: ["เป็นผลจากการผิดคำกับภรรยาเก่าโดยตรง"],
        independentVerificationRef: "NONE",
      }).ok
    ).toBe(false);

    // Block overwrite
    expect(
      appendPersonalHistoryEntry(l0, {
        recordId: l0[0].record.recordId,
        parentRecordId: l0[1].record.recordId,
        category: "USER_REPORTED_EVENT",
        yearLabel: "2025 / B.E. 2568",
        yearBasis: "INFERRED FROM CONTEXT",
        place: "เทวาลัยพระพิฆเนศบางใหญ่",
        deityOrSite: "พระศิวะ",
        summaryLines: ["Overwrite"],
        independentVerificationRef: "NONE",
      }).ok
    ).toBe(false);

    // Valid append + tamper detection
    const next = appendPersonalHistoryEntry(l0, {
      recordId: "PH-ADD-0003",
      parentRecordId: l0[1].record.recordId,
      category: "UNKNOWN_CLARIFICATION",
      yearLabel: "2025 / B.E. 2568",
      yearBasis: "INFERRED FROM CONTEXT",
      place: "เทวาลัยพระพิฆเนศบางใหญ่",
      deityOrSite: "พระศิวะ + พระแม่อุมาเทวี (ปางครอบครัว)",
      summaryLines: ["เพิ่มบันทึกติดตาม: ยังรอวันที่ไปเทวาลัยที่ชัดเจน"],
      targetUnknownKey: "temple_visit_date",
      independentVerificationRef: "USER_FOLLOWUP_UNVERIFIED",
    });
    expect(next.ok).toBe(true);
    expect(verifyPersonalHistoryLedger(next.nextLedger).valid).toBe(true);

    const tampered = next.nextLedger.map((e, i) =>
      i === 0 ? { ...e, record: { ...e.record, place: "TAMPERED" } } : e
    );
    expect(verifyPersonalHistoryLedger(tampered).valid).toBe(false);
  });

  it("parses canonical archive block, emits S.E.33 frame, renders Export Section 21, and passes 8/8 self-tests", () => {
    expect(parsePersonalHistoryBlock(DEFAULT_SHIVA_ARCHIVE_BLOCK).valid).toBe(true);
    expect(
      parsePersonalHistoryBlock(
        DEFAULT_SHIVA_ARCHIVE_BLOCK.replace("NO INFERRED RELATIONSHIP CONCLUSION", "")
      ).valid
    ).toBe(false);

    const l0 = createInitialPersonalHistoryLedger();
    const frame = buildPersonalHistorySe33Frame(l0, 99701n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "personal_shiva",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 82,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.99,
      personalHistoryShiva: {
        archiveId: SHIVA_FAMILY_ARCHIVE_SPEC.archiveId,
        yearLabel: "2025 / B.E. 2568",
        yearBasis: SHIVA_FAMILY_ARCHIVE_SPEC.yearBasis,
        sourceStatus: SHIVA_FAMILY_ARCHIVE_SPEC.sourceStatus,
        totalEntries: l0.length,
        userReportedEventsCount: 1,
        separateEventsCount: 1,
        unknownFieldsCount: 5,
        latestRecordId: l0[1].record.recordId,
        headHash: l0[1].entryHash,
        valid: true,
      },
    });
    expect(md).toContain("[21. PERSONAL-HISTORY / SHIVA-FAMILY-FORM (2025 / B.E. 2568)]");
    expect(md).toContain("NO INFERRED RELATIONSHIP CONCLUSION");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllPersonalHistorySelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
  });
});
