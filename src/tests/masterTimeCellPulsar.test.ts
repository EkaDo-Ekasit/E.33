import { describe, expect, it } from "vitest";
import {
  appendMasterTimeCellEntry,
  buildMasterTimeCellSe33Frame,
  convertAsiaBangkokToUtc,
  createInitialMasterTimeCellLedger,
  DEFAULT_MASTER_TIME_CELL_BLOCK,
  isSuspectedFakeHash,
  MASTER_TIME_CELL_SPEC,
  parseMasterTimeCellBlock,
  runAllMasterTimeCellSelfTests,
  scanForSecretDisclosure,
  verifyMasterTimeCellLedger,
  verifyRealSha256Parity,
} from "../utils/masterTimeCellPulsar";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("MASTER_BOARD=NS-TC-000001 ONE_DIGITAL_TIME_CELL (PULSAR)", () => {
  it("locks canonical board, cellId, mode, engine, storage, history, TZM, and safety flags", () => {
    expect(MASTER_TIME_CELL_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(MASTER_TIME_CELL_SPEC.cellId).toBe("NS-TC-000001");
    expect(MASTER_TIME_CELL_SPEC.mode).toBe("ONE_DIGITAL_TIME_CELL");
    expect(MASTER_TIME_CELL_SPEC.engine).toBe("PULSAR");
    expect(MASTER_TIME_CELL_SPEC.storage).toBe("APPEND-ONLY");
    expect(MASTER_TIME_CELL_SPEC.history).toBe("KEEP-ORIGINAL");
    expect(MASTER_TIME_CELL_SPEC.updatePolicy).toBe("ADD-WITHOUT-ERASE");
    expect(MASTER_TIME_CELL_SPEC.tzm).toBe("ASIA_BANGKOK_TO_UTC");
    expect(MASTER_TIME_CELL_SPEC.noDuplicateCell).toBe(true);
    expect(MASTER_TIME_CELL_SPEC.noFakeHash).toBe(true);
    expect(MASTER_TIME_CELL_SPEC.noSecretDisclosure).toBe(true);
    expect(MASTER_TIME_CELL_SPEC.sim).toBe(true);
    expect(MASTER_TIME_CELL_SPEC.phys).toBe("NOT_CLAIM");
  });

  it("converts Asia/Bangkok (+07:00) timestamps accurately to UTC while preserving inputRaw", () => {
    const res = convertAsiaBangkokToUtc("2026-12-10T19:30:00");
    expect(res.ok).toBe(true);
    expect(res.tzm?.inputRaw).toBe("2026-12-10T19:30:00");
    expect(res.tzm?.bangkokIso).toBe("2026-12-10T19:30:00.000+07:00");
    expect(res.tzm?.utcIso).toBe("2026-12-10T12:30:00.000Z");

    const invalid = convertAsiaBangkokToUtc("not-a-timestamp");
    expect(invalid.ok).toBe(false);
  });

  it("enforces NO_DUPLICATE_CELL, ADD-WITHOUT-ERASE, NO_FAKE_HASH, NO_SECRET_DISCLOSURE, and PHYS=NOT_CLAIM", async () => {
    const l0 = createInitialMasterTimeCellLedger();
    expect(verifyMasterTimeCellLedger(l0).valid).toBe(true);
    expect((await verifyRealSha256Parity(l0[0])).matches).toBe(true);

    // Duplicate / mismatched cellId blocked
    expect(
      appendMasterTimeCellEntry(l0, {
        masterBoard: "NS-TC-000001",
        cellId: "NS-TC-000002",
        eventId: "PULSAR-EV-2",
        eventType: "PULSAR_PULSE",
        sourceLabel: "TEST",
        note: "Duplicate cell",
        payloadSummary: "Blocked",
        bangkokTimestampInput: "2026-12-10T20:00:00+07:00",
      }).ok
    ).toBe(false);

    // Overwriting existing eventId blocked (HISTORY=KEEP-ORIGINAL)
    expect(
      appendMasterTimeCellEntry(l0, {
        eventId: l0[0].payload.eventId,
        eventType: "ADD_WITHOUT_ERASE_UPDATE",
        sourceLabel: "TEST",
        note: "Overwrite attempt",
        payloadSummary: "Blocked",
        bangkokTimestampInput: "2026-12-10T20:00:00+07:00",
      }).ok
    ).toBe(false);

    // Fake hashes detected
    expect(isSuspectedFakeHash("0".repeat(64))).toBe(true);
    expect(isSuspectedFakeHash("deadbeef" + "0".repeat(56))).toBe(true);
    expect(isSuspectedFakeHash(l0[0].entryHash)).toBe(false);

    // Secret disclosure blocked
    expect(
      scanForSecretDisclosure("API_KEY=AIzaSyDummySecretValue1234567890").length
    ).toBeGreaterThan(0);
    expect(
      appendMasterTimeCellEntry(l0, {
        eventId: "PULSAR-EV-SEC",
        eventType: "PULSAR_PULSE",
        sourceLabel: "TEST",
        note: "token: ghp_abcdefghijklmnopqrstuvwxyz123456",
        payloadSummary: "Secret leak",
        bangkokTimestampInput: "2026-12-10T20:00:00+07:00",
      }).ok
    ).toBe(false);

    // Physical execution claim blocked
    expect(
      appendMasterTimeCellEntry(l0, {
        eventId: "PULSAR-EV-PHYS",
        eventType: "PULSAR_PULSE",
        sourceLabel: "TEST",
        note: "PHYS=CLAIMED hardware active",
        payloadSummary: "Blocked",
        bangkokTimestampInput: "2026-12-10T20:00:00+07:00",
      }).ok
    ).toBe(false);

    // Valid ADD-WITHOUT-ERASE append + tamper detection
    const next = appendMasterTimeCellEntry(l0, {
      eventId: "PULSAR-NS-TC-000001-0002",
      eventType: "ADD_WITHOUT_ERASE_UPDATE",
      supersedesEventId: l0[0].payload.eventId,
      sourceLabel: "PULSAR_CLOCK",
      note: "Preserved original genesis while appending UTC-mirrored update.",
      payloadSummary: "SIM=TRUE | PHYS=NOT_CLAIM",
      bangkokTimestampInput: "2026-12-10T20:30:00+07:00",
    });
    expect(next.ok).toBe(true);
    expect(next.nextLedger).toHaveLength(2);
    expect(next.nextLedger[0].payload.eventId).toBe(l0[0].payload.eventId);
    expect(verifyMasterTimeCellLedger(next.nextLedger).valid).toBe(true);

    const tampered = next.nextLedger.map((e, i) =>
      i === 0 ? { ...e, payload: { ...e.payload, note: "MUTATED" } } : e
    );
    expect(verifyMasterTimeCellLedger(tampered).valid).toBe(false);
  });

  it("validates master block, emits S.E.33 frame, renders Export Section 20, and passes 8/8 self-tests", () => {
    expect(parseMasterTimeCellBlock(DEFAULT_MASTER_TIME_CELL_BLOCK).valid).toBe(true);
    expect(
      parseMasterTimeCellBlock(
        DEFAULT_MASTER_TIME_CELL_BLOCK.replace("NO_FAKE_HASH=TRUE", "NO_FAKE_HASH=FALSE")
      ).valid
    ).toBe(false);

    const l0 = createInitialMasterTimeCellLedger();
    const frame = buildMasterTimeCellSe33Frame(l0, 99601n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "pulsar_cell",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 84,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.99,
      masterTimeCellPulsar: {
        masterBoard: MASTER_TIME_CELL_SPEC.masterBoard,
        cellId: MASTER_TIME_CELL_SPEC.cellId,
        mode: MASTER_TIME_CELL_SPEC.mode,
        engine: MASTER_TIME_CELL_SPEC.engine,
        storage: MASTER_TIME_CELL_SPEC.storage,
        history: MASTER_TIME_CELL_SPEC.history,
        updatePolicy: MASTER_TIME_CELL_SPEC.updatePolicy,
        tzmMode: MASTER_TIME_CELL_SPEC.tzm,
        totalEntries: l0.length,
        latestEventId: l0[0].payload.eventId,
        latestBangkokIso: l0[0].payload.tzm.bangkokIso,
        latestUtcIso: l0[0].payload.tzm.utcIso,
        pulsarPhaseDeg: l0[0].payload.tzm.pulsarPhaseDeg,
        headHash: l0[0].entryHash,
        valid: true,
        sim: true,
        phys: "NOT_CLAIM",
      },
    });
    expect(md).toContain("[20. MASTER_BOARD=NS-TC-000001 ONE DIGITAL TIME CELL (PULSAR)]");
    expect(md).toContain("ENGINE=PULSAR");
    expect(md).toContain("NO_DUPLICATE_CELL=TRUE");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllMasterTimeCellSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
  });
});
