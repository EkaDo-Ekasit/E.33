import { describe, expect, it } from "vitest";
import {
  analyzeCrossMailboxOverlaps,
  appendEmailAttachmentRecord,
  buildEmailManifestSe33Frame,
  createInitialEmailManifestLedger,
  EMAIL_MANIFEST_SPEC,
  generatePartialAttachmentCsv,
  runAllEmailManifestSelfTests,
  verifyEmailManifestLedger,
} from "../utils/emailAttachmentManifest";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 Partial Email Attachment Metadata Manifest", () => {
  it("preserves exact 28 metadata rows (19 Gmail with null size + 9 Outlook with size_bytes) and observed timestamps", () => {
    const ledger = createInitialEmailManifestLedger();
    expect(verifyEmailManifestLedger(ledger).valid).toBe(true);
    expect(ledger).toHaveLength(28);

    const gmail = ledger.filter((e) => e.record.mailbox === "Gmail");
    const outlook = ledger.filter((e) => e.record.mailbox === "Outlook");
    expect(gmail).toHaveLength(19);
    expect(outlook).toHaveLength(9);

    expect(gmail.every((e) => e.record.sizeBytes === null)).toBe(true);
    expect(outlook.every((e) => typeof e.record.sizeBytes === "number" && e.record.sizeBytes > 0)).toBe(
      true
    );

    expect(EMAIL_MANIFEST_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(EMAIL_MANIFEST_SPEC.observedAtBangkok).toBe("2026-12-11T05:05:33+07:00");
    expect(EMAIL_MANIFEST_SPEC.observedAtUtc).toBe("2026-12-10T22:05:33Z");
    expect(EMAIL_MANIFEST_SPEC.hashStatus).toBe("NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ");
    expect(EMAIL_MANIFEST_SPEC.auditScope).toBe("PARTIAL_METADATA_ONLY");
    expect(EMAIL_MANIFEST_SPEC.csvFilename).toBe(
      "NS-TC-000001_EMAIL_ATTACHMENT_MANIFEST_PARTIAL.csv"
    );

    // Spot-check exact filenames, MIME types, and duplicates preserved without alteration
    const poclightOctet = gmail.filter(
      (e) =>
        e.record.filename === "1_ใบอนุญาต C5000 POCLight_Coppy.pdf" &&
        e.record.mimeType === "application/octet-stream"
    );
    const poclightPdf = gmail.filter(
      (e) =>
        e.record.filename === "1_ใบอนุญาต C5000 POCLight_Coppy.pdf" &&
        e.record.mimeType === "application/pdf"
    );
    expect(poclightOctet).toHaveLength(1);
    expect(poclightPdf).toHaveLength(1);

    const uvJson = outlook.find(
      (e) => e.record.filename === "uv_b_adjustment_log_history_1792834575003.json"
    );
    expect(uvJson?.record.mimeType).toBe("text/json");
    expect(uvJson?.record.sizeBytes).toBe(2052);
  });

  it("generates UTF-8 BOM CSV matching exact 12-column pandas schema and detects cross-mailbox filename overlaps without byte claims", () => {
    const ledger = createInitialEmailManifestLedger();
    const csv = generatePartialAttachmentCsv(ledger, true);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.replace(/^\uFEFF/, "").split("\n");
    expect(lines).toHaveLength(29);
    expect(lines[0]).toBe(
      "master_board,mailbox,source_timestamp_utc,source_timestamp_bangkok,filename,mime_type,size_bytes,payload_status,observed_at_utc,observed_at_bangkok,hash_status,audit_scope"
    );
    expect(lines[1]).toContain("NS-TC-000001,Gmail,2026-12-09T08:07:40Z,2026-12-09T15:07:40+07:00,2026-W49.pdf,application/pdf,,metadata_only");
    expect(lines[20]).toContain(
      "NS-TC-000001,Outlook,2026-10-24T09:43:29Z,2026-10-24T16:43:29+07:00,uv_b_adjustment_log_history_1792834575003.json,text/json,2052,metadata_only"
    );

    const overlaps = analyzeCrossMailboxOverlaps(ledger);
    const m365 = overlaps.find((g) => g.filename === "M365_Copilot_EULA_Terms_19Nov2025.pdf");
    const aiCode = overlaps.find((g) => g.filename === "ai_studio_code (23).txt");
    const specMd = overlaps.find((g) => g.filename === "COPY-EKAD-v0.2-SPECIFICATION.md");

    expect(m365?.gmailCount).toBe(1);
    expect(m365?.outlookCount).toBe(1);
    expect(m365?.byteVerificationStatus).toBe("NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ");

    expect(aiCode?.gmailCount).toBe(1);
    expect(aiCode?.outlookCount).toBe(2);

    expect(specMd?.gmailCount).toBe(0);
    expect(specMd?.outlookCount).toBe(3);
  });

  it("enforces fail-closed guards (no fake hash, no secret disclosure, no overwrite, SHA-256 tamper detection)", () => {
    const l0 = createInitialEmailManifestLedger();

    // Reject fake hash status
    expect(
      appendEmailAttachmentRecord(l0, {
        recordKey: "EM-ATT-BAD-1",
        mailbox: "Gmail",
        sourceTimestampUtc: "2026-12-10T00:00:00Z",
        sourceTimestampBangkok: "2026-12-10T07:00:00+07:00",
        filename: "sample.pdf",
        mimeType: "application/pdf",
        sizeBytes: null,
        hashStatus: "VERIFIED_SHA256",
      }).ok
    ).toBe(false);

    // Reject secret disclosure in filename
    expect(
      appendEmailAttachmentRecord(l0, {
        recordKey: "EM-ATT-BAD-2",
        mailbox: "Outlook",
        sourceTimestampUtc: "2026-12-10T00:00:00Z",
        sourceTimestampBangkok: "2026-12-10T07:00:00+07:00",
        filename: "sk-proj-secret1234567890abcdef.json",
        mimeType: "text/json",
        sizeBytes: 50,
      }).ok
    ).toBe(false);

    // Reject duplicate recordKey overwrite
    expect(
      appendEmailAttachmentRecord(l0, {
        recordKey: "EM-ATT-0001",
        mailbox: "Gmail",
        sourceTimestampUtc: "2026-12-10T00:00:00Z",
        sourceTimestampBangkok: "2026-12-10T07:00:00+07:00",
        filename: "overwrite.pdf",
        mimeType: "application/pdf",
        sizeBytes: null,
      }).ok
    ).toBe(false);

    // Valid append + tamper detection
    const next = appendEmailAttachmentRecord(l0, {
      recordKey: "EM-ATT-0029",
      mailbox: "Outlook",
      sourceTimestampUtc: "2026-12-10T22:05:33Z",
      sourceTimestampBangkok: "2026-12-11T05:05:33+07:00",
      filename: "supplemental_manifest_note.md",
      mimeType: "text/markdown",
      sizeBytes: 640,
    });
    expect(next.ok).toBe(true);
    expect(next.nextLedger).toHaveLength(29);
    expect(verifyEmailManifestLedger(next.nextLedger).valid).toBe(true);

    const tampered = next.nextLedger.map((e, i) =>
      i === 4 ? { ...e, record: { ...e.record, filename: "TAMPERED.jpg" } } : e
    );
    expect(verifyEmailManifestLedger(tampered).valid).toBe(false);
    expect(verifyEmailManifestLedger(tampered).failedSeq).toBe(5);
  });

  it("emits valid S.E.33 frame, renders Master Export Section 22, and passes 8/8 self-tests", () => {
    const ledger = createInitialEmailManifestLedger();
    const frame = buildEmailManifestSe33Frame(ledger, 99801n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "email_manifest",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 82,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.99,
      emailAttachmentManifest: {
        masterBoard: EMAIL_MANIFEST_SPEC.masterBoard,
        observedAtUtc: EMAIL_MANIFEST_SPEC.observedAtUtc,
        observedAtBangkok: EMAIL_MANIFEST_SPEC.observedAtBangkok,
        totalRows: ledger.length,
        gmailRows: 19,
        outlookRows: 9,
        hashStatus: EMAIL_MANIFEST_SPEC.hashStatus,
        auditScope: EMAIL_MANIFEST_SPEC.auditScope,
        latestFilename: ledger[ledger.length - 1].record.filename,
        headHash: ledger[ledger.length - 1].entryHash,
        valid: true,
      },
    });

    expect(md).toContain("[22. NS-TC-000001 PARTIAL EMAIL ATTACHMENT MANIFEST (GMAIL / OUTLOOK)]");
    expect(md).toContain("NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ");
    expect(md).toContain("PARTIAL_METADATA_ONLY");
    expect(md).toContain("Important: this is a partial metadata manifest, not a complete mailbox export.");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllEmailManifestSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
    expect(report.totalChecks).toBe(8);
  });
});
