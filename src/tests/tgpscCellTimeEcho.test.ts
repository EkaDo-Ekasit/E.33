import { describe, expect, it } from "vitest";
import {
  appendAcceptedEchoWithRipple,
  buildPortableTgpscHtml,
  buildTgpscSe33Frame,
  createInitialTgpscLedger,
  encodePortableCapsule,
  formatAsiaBangkokTimestamp,
  runAllTgpscVerificationChecks,
  TGPSC_SPEC,
  validateAndDecodeReceiverInput,
  verifyTgpscLedgerChain,
} from "../utils/tgpscCellTimeEcho";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("TGPSC Cell Time Echo — Portable Codec, Fail-Closed Receiver & Echo Ledger", () => {
  it("encodes and decodes lossless UTF-8 (Thai/Chinese/Emoji) with GZIP + Base64URL + SHA-256", async () => {
    const text = "ROOT=1co-TGPSC-Hold | PROJECT=NEBULA N-001\nไทย-中文 Lossless UTF-8 🔐⚡";
    const cap = await encodePortableCapsule(text, 1800);

    expect(cap.copyMode).toBe("1_COPY_IF_FITS");
    expect(cap.totalChunks).toBe(1);
    expect(cap.singleCopyString.length).toBeLessThanOrEqual(1800);

    const decoded = await validateAndDecodeReceiverInput(cap.combinedOutput, "TEST_OPERATOR");
    expect(decoded.verdict).toBe("ACCEPT");
    expect(decoded.rebuiltText).toBe(text);
    expect(decoded.computedSha256).toBe(cap.sha256);
    expect(decoded.pathwayTrace.AXON).toBe("PASS");
  });

  it("splits overflowing payloads into SAFE_CHUNKS and reorders out-of-order chunks cleanly", async () => {
    const bigText = Array.from({ length: 40 }, (_, i) =>
      `Row-${i + 1}: ไทย-จีน Cross-Border Telemetry Payload Segment #${i * 31}`
    ).join("\n");
    const cap = await encodePortableCapsule(bigText, 240);

    expect(cap.copyMode).toBe("SAFE_CHUNKS");
    expect(cap.totalChunks).toBeGreaterThanOrEqual(2);
    cap.chunks.forEach((c) => expect(c.length).toBeLessThanOrEqual(240));

    const shuffled = [...cap.chunks].reverse().join("\n");
    const decoded = await validateAndDecodeReceiverInput(shuffled, "SHUFFLE_TEST");
    expect(decoded.verdict).toBe("ACCEPT");
    expect(decoded.rebuiltText).toBe(bigText);
    expect(decoded.chunksReceived).toEqual(Array.from({ length: cap.totalChunks }, (_, i) => i + 1));
  });

  it("enforces fail-closed HOLD/WAIT guards for missing, duplicate, mixed, corrupted, checksum mismatch, empty & unknown source", async () => {
    const bigText = Array.from({ length: 24 }, (_, i) => `Seg-${i}: 1co-TGPSC-Hold-${i * 7}`).join("\n");
    const capA = await encodePortableCapsule(bigText, 220);
    const capB = await encodePortableCapsule("Different capsule origin text", 220);

    const waitRes = await validateAndDecodeReceiverInput("   ", "SRC");
    expect(waitRes.verdict).toBe("WAIT");
    expect(waitRes.reason).toBe("INCOMPLETE_INPUT");

    const missRes = await validateAndDecodeReceiverInput(
      capA.chunks.slice(0, capA.chunks.length - 1).join("\n"),
      "SRC"
    );
    expect(missRes.verdict).toBe("HOLD");
    expect(missRes.reason).toBe("MISSING_CHUNK");

    const dupRes = await validateAndDecodeReceiverInput(
      [...capA.chunks, capA.chunks[0]].join("\n"),
      "SRC"
    );
    expect(dupRes.verdict).toBe("HOLD");
    expect(dupRes.reason).toBe("DUPLICATE_CHUNK");

    const mixRes = await validateAndDecodeReceiverInput(
      `${capA.chunks[0]}\n${capB.chunks[0]}`,
      "SRC"
    );
    expect(mixRes.verdict).toBe("HOLD");
    expect(mixRes.reason).toBe("MIXED_CAPSULE");

    const corruptRes = await validateAndDecodeReceiverInput("TGPSC1|S|BAD|!notb64!", "SRC");
    expect(corruptRes.verdict).toBe("HOLD");
    expect(corruptRes.reason).toBe("CORRUPTED_DATA");

    const single = await encodePortableCapsule("Hash verify test", 1800);
    const parts = single.singleCopyString.split("|");
    parts[3] = "a".repeat(64);
    const badHashRes = await validateAndDecodeReceiverInput(parts.join("|"), "SRC");
    expect(badHashRes.verdict).toBe("HOLD");
    expect(badHashRes.reason).toBe("INVALID_CHECKSUM");

    const unknownSrcRes = await validateAndDecodeReceiverInput(single.singleCopyString, "   ");
    expect(unknownSrcRes.verdict).toBe("HOLD");
    expect(unknownSrcRes.reason).toBe("UNKNOWN_SOURCE");
  });

  it("maintains append-only SHA-256 Echo + Immediate Ripple ledger with Asia/Bangkok timestamps, S.E.33 frame, HTML & Master Export", async () => {
    const genesis = createInitialTgpscLedger();
    expect(genesis).toHaveLength(1);
    expect(genesis[0].timezone).toBe("Asia/Bangkok");
    expect(formatAsiaBangkokTimestamp(new Date("2026-12-06T00:50:15.000Z"))).toContain("+07:00");

    const cap = await encodePortableCapsule("Echo + Immediate Ripple payload", 1800);
    const val = await validateAndDecodeReceiverInput(cap.singleCopyString, "NODE_BKK_01");
    const updated = appendAcceptedEchoWithRipple(genesis, val, "NODE_BKK_01");

    expect(updated).toHaveLength(3);
    expect(updated[1].eventType).toBe("ECHO_ACCEPTED");
    expect(updated[2].eventType).toBe("RIPPLE_EMITTED");
    expect(verifyTgpscLedgerChain(updated).valid).toBe(true);

    // Tamper check
    const tampered = updated.map((e, i) => (i === 1 ? { ...e, textPreview: "FORGED" } : e));
    expect(verifyTgpscLedgerChain(tampered).valid).toBe(false);

    const frame = buildTgpscSe33Frame(updated, 8801n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const html = buildPortableTgpscHtml(updated);
    expect(html).toContain(TGPSC_SPEC.root);
    expect(html).toContain("SIMULATION_NOT_REAL_OPERATION=TRUE");

    const md = generateMasterExportMarkdown({
      activeMainTab: "tgpsc",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 190,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.96,
      tgpscTimeEcho: {
        root: TGPSC_SPEC.root,
        project: TGPSC_SPEC.project,
        totalEvents: updated.length,
        echoAcceptedCount: 1,
        rippleCount: 1,
        headHash: updated[updated.length - 1].eventHash,
        headTimestampBangkok: updated[updated.length - 1].timestampBangkok,
        valid: true,
        persistenceMode: "USER_CONTROLLED_SAVED",
      },
    });
    expect(md).toContain("[11. TGPSC CELL TIME ECHO (GZIP/BASE64URL/SHA256)]");
    expect(md).toContain("1co-TGPSC-Hold | NEBULA N-001 | Valid=TRUE");
  });

  it("passes all 8 checks in runAllTgpscVerificationChecks()", async () => {
    const report = await runAllTgpscVerificationChecks();
    expect(report.totalChecks).toBe(8);
    expect(report.passedCount).toBe(8);
    expect(report.allPassed).toBe(true);
  });
});
