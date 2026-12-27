import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { scanForSecretDisclosure } from "./masterTimeCellPulsar";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// MASTER_BOARD = NS-TC-000001 — PARTIAL EMAIL ATTACHMENT METADATA MANIFEST
// observed_bkk = "2026-12-11T05:05:33+07:00"
// observed_utc = "2026-12-10T22:05:33Z"
// hash_status  = "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ"
// audit_scope  = "PARTIAL_METADATA_ONLY"
// ============================================================================

export const EMAIL_MANIFEST_STORAGE_KEY =
  "ekadonis_ns_tc_000001_email_manifest_v1";

export const EMAIL_MANIFEST_SPEC = {
  masterBoard: "NS-TC-000001",
  observedAtUtc: "2026-12-10T22:05:33Z",
  observedAtBangkok: "2026-12-11T05:05:33+07:00",
  payloadStatus: "metadata_only" as const,
  hashStatus: "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ" as const,
  auditScope: "PARTIAL_METADATA_ONLY" as const,
  csvFilename: "NS-TC-000001_EMAIL_ATTACHMENT_MANIFEST_PARTIAL.csv",
  disclaimer:
    "Important: this is a partial metadata manifest, not a complete mailbox export.",
  sourceNotes: {
    gmail: "Gmail attachment metadata discovered in the first 50 returned attachment-search threads",
    outlook: "Outlook attachment metadata: exact metadata returned by list_attachments",
  },
} as const;

export type MailboxProvider = "Gmail" | "Outlook";

export interface EmailAttachmentRecord {
  recordKey: string;
  masterBoard: "NS-TC-000001";
  mailbox: MailboxProvider;
  sourceTimestampUtc: string;
  sourceTimestampBangkok: string;
  filename: string;
  mimeType: string;
  sizeBytes: number | null;
  payloadStatus: "metadata_only";
  observedAtUtc: string;
  observedAtBangkok: string;
  hashStatus: "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ";
  auditScope: "PARTIAL_METADATA_ONLY";
}

export interface EmailManifestLedgerEntry {
  seq: number;
  record: EmailAttachmentRecord;
  previousHash: string;
  entryHash: string;
}

export interface EmailManifestExportSummary {
  masterBoard: string;
  observedAtUtc: string;
  observedAtBangkok: string;
  totalRows: number;
  gmailRows: number;
  outlookRows: number;
  hashStatus: string;
  auditScope: string;
  latestFilename: string;
  headHash: string;
  valid: boolean;
}

type SeedTuple = readonly [
  MailboxProvider,
  string,
  string,
  string,
  string,
  number | null,
  "metadata_only",
];

const INITIAL_SEED_TUPLES: readonly SeedTuple[] = [
  // Gmail attachment metadata discovered in the first 50 returned attachment-search threads
  ["Gmail", "2026-12-09T08:07:40Z", "2026-12-09T15:07:40+07:00", "2026-W49.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-10-04T04:37:28Z", "2026-10-04T11:37:28+07:00", "renal_regeneration_summary.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-12-02T04:41:46Z", "2026-12-02T11:41:46+07:00", "2026-W48.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-11-25T00:42:45Z", "2026-11-25T07:42:45+07:00", "2026-W47.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-07-21T05:42:30Z", "2026-07-21T12:42:30+07:00", "1000019222.jpg", "image/jpeg", null, "metadata_only"],
  ["Gmail", "2026-07-21T08:35:14Z", "2026-07-21T15:35:14+07:00", "3D5A1013@E56A831D.422F5F6A00000000.jpg", "image/jpeg", null, "metadata_only"],
  ["Gmail", "2026-07-21T08:35:14Z", "2026-07-21T15:35:14+07:00", "【Price List】From Poclight Bio(China) - For Premium Distributor.pdf", "application/octet-stream", null, "metadata_only"],
  ["Gmail", "2026-07-21T08:35:14Z", "2026-07-21T15:35:14+07:00", "1_ใบอนุญาต C5000 POCLight_Coppy.pdf", "application/octet-stream", null, "metadata_only"],
  ["Gmail", "2026-07-21T08:35:14Z", "2026-07-21T15:35:14+07:00", "assay specification v4.9.1.pdf", "application/octet-stream", null, "metadata_only"],
  ["Gmail", "2026-09-01T09:27:19Z", "2026-09-01T16:27:19+07:00", "3D5A1013@E56A831D.422F5F6A00000000.jpg", "image/jpeg", null, "metadata_only"],
  ["Gmail", "2026-09-01T09:27:19Z", "2026-09-01T16:27:19+07:00", "3D5A1013@E56A831D.422F5F6A00000000.jpg", "image/jpeg", null, "metadata_only"],
  ["Gmail", "2026-09-01T09:27:19Z", "2026-09-01T16:27:19+07:00", "【Price List】From Poclight Bio(China) - For Premium Distributor.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-09-01T09:27:19Z", "2026-09-01T16:27:19+07:00", "1_ใบอนุญาต C5000 POCLight_Coppy.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-09-01T09:27:19Z", "2026-09-01T16:27:19+07:00", "assay specification v4.9.1.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-10-21T11:54:10Z", "2026-10-21T18:54:10+07:00", "M365_Copilot_EULA_Terms_19Nov2025.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-11-18T05:15:25Z", "2026-11-18T12:15:25+07:00", "2026-W46.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-11-16T15:22:17Z", "2026-11-16T22:22:17+07:00", "T&C_KPLUS_TH.pdf", "application/pdf", null, "metadata_only"],
  ["Gmail", "2026-10-22T05:32:14Z", "2026-10-22T12:32:14+07:00", "ai_studio_code (23).txt", "text/plain", null, "metadata_only"],
  ["Gmail", "2026-10-04T03:40:07Z", "2026-10-04T10:40:07+07:00", "Renal Restoration Blueprint.pdf", "application/pdf", null, "metadata_only"],
  // Outlook attachment metadata: exact metadata returned by list_attachments
  ["Outlook", "2026-10-24T09:43:29Z", "2026-10-24T16:43:29+07:00", "uv_b_adjustment_log_history_1792834575003.json", "text/json", 2052, "metadata_only"],
  ["Outlook", "2026-10-24T04:44:44Z", "2026-10-24T11:44:44+07:00", "ai_studio_code (9).py", "text/x-python", 8655, "metadata_only"],
  ["Outlook", "2026-10-23T09:51:56Z", "2026-10-23T16:51:56+07:00", "COPY-EKAD-v0.2-SPECIFICATION.md", "application/octet-stream", 22553, "metadata_only"],
  ["Outlook", "2026-10-23T09:51:53Z", "2026-10-23T16:51:53+07:00", "COPY-EKAD-v0.2-SPECIFICATION.md", "application/octet-stream", 22443, "metadata_only"],
  ["Outlook", "2026-10-23T09:51:49Z", "2026-10-23T16:51:49+07:00", "COPY-EKAD-v0.2-SPECIFICATION.md", "text/markdown", 22465, "metadata_only"],
  ["Outlook", "2026-10-22T05:32:17Z", "2026-10-22T12:32:17+07:00", "ai_studio_code (23).txt", "text/plain", 3258, "metadata_only"],
  ["Outlook", "2026-10-22T05:32:15Z", "2026-10-22T12:32:15+07:00", "ai_studio_code (23).txt", "text/plain", 3148, "metadata_only"],
  ["Outlook", "2026-10-21T11:54:20Z", "2026-10-21T18:54:20+07:00", "M365_Copilot_EULA_Terms_19Nov2025.pdf", "application/pdf", 93581, "metadata_only"],
  ["Outlook", "2026-10-18T11:38:15Z", "2026-10-18T18:38:15+07:00", "Untitled.md", "application/octet-stream", 843, "metadata_only"],
];

function computeManifestEntryHash(
  seq: number,
  record: EmailAttachmentRecord,
  previousHash: string
): string {
  return sha256Hex(
    JSON.stringify({
      seq,
      record,
      previousHash,
    })
  );
}

export function createInitialEmailManifestLedger(): EmailManifestLedgerEntry[] {
  const ledger: EmailManifestLedgerEntry[] = [];
  let prev = "GENESIS";

  INITIAL_SEED_TUPLES.forEach((row, index) => {
    const seq = index + 1;
    const record: EmailAttachmentRecord = {
      recordKey: `EM-ATT-${String(seq).padStart(4, "0")}`,
      masterBoard: "NS-TC-000001",
      mailbox: row[0],
      sourceTimestampUtc: row[1],
      sourceTimestampBangkok: row[2],
      filename: row[3],
      mimeType: row[4],
      sizeBytes: row[5],
      payloadStatus: row[6],
      observedAtUtc: EMAIL_MANIFEST_SPEC.observedAtUtc,
      observedAtBangkok: EMAIL_MANIFEST_SPEC.observedAtBangkok,
      hashStatus: EMAIL_MANIFEST_SPEC.hashStatus,
      auditScope: EMAIL_MANIFEST_SPEC.auditScope,
    };
    const entryHash = computeManifestEntryHash(seq, record, prev);
    ledger.push({
      seq,
      record,
      previousHash: prev,
      entryHash,
    });
    prev = entryHash;
  });

  return ledger;
}

export function validateEmailAttachmentRecord(
  rec: EmailAttachmentRecord,
  existingLedger: EmailManifestLedgerEntry[]
): { valid: boolean; holdReasons: string[] } {
  const holdReasons: string[] = [];

  if (rec.masterBoard !== "NS-TC-000001") {
    holdReasons.push("NO_DUPLICATE_CELL: masterBoard must be NS-TC-000001.");
  }
  if (!rec.recordKey.trim()) {
    holdReasons.push("Missing recordKey.");
  } else if (existingLedger.some((e) => e.record.recordKey === rec.recordKey.trim())) {
    holdReasons.push(
      `ADD_MORE_NEVER_ERASE: recordKey "${rec.recordKey}" already exists; overwrite forbidden.`
    );
  }
  if (rec.mailbox !== "Gmail" && rec.mailbox !== "Outlook") {
    holdReasons.push("Mailbox must be Gmail or Outlook.");
  }
  if (!rec.filename.trim() || !rec.mimeType.trim()) {
    holdReasons.push("Filename and mimeType are required.");
  }
  if (!Number.isFinite(Date.parse(rec.sourceTimestampUtc)) || !Number.isFinite(Date.parse(rec.sourceTimestampBangkok))) {
    holdReasons.push("Valid ISO-8601 sourceTimestampUtc and sourceTimestampBangkok are required.");
  }
  if (rec.sizeBytes !== null && (!Number.isInteger(rec.sizeBytes) || rec.sizeBytes < 0)) {
    holdReasons.push("sizeBytes must be null (unfetched) or a non-negative integer.");
  }
  if (
    rec.payloadStatus !== "metadata_only" ||
    rec.hashStatus !== "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ" ||
    rec.auditScope !== "PARTIAL_METADATA_ONLY"
  ) {
    holdReasons.push(
      "NO_FAKE_HASH / PARTIAL_METADATA_ONLY: Cannot claim attachment bytes or complete export without reading bytes."
    );
  }

  const secretFindings = scanForSecretDisclosure(
    `${rec.filename}\n${rec.mimeType}\n${rec.recordKey}`
  );
  holdReasons.push(...secretFindings);

  return { valid: holdReasons.length === 0, holdReasons };
}

export function appendEmailAttachmentRecord(
  ledger: EmailManifestLedgerEntry[],
  draft: {
    recordKey: string;
    mailbox: MailboxProvider;
    sourceTimestampUtc: string;
    sourceTimestampBangkok: string;
    filename: string;
    mimeType: string;
    sizeBytes: number | null;
    payloadStatus?: string;
    hashStatus?: string;
    auditScope?: string;
  }
): {
  ok: boolean;
  holdReasons: string[];
  nextLedger: EmailManifestLedgerEntry[];
} {
  const candidate = {
    recordKey: draft.recordKey.trim(),
    masterBoard: "NS-TC-000001" as const,
    mailbox: draft.mailbox,
    sourceTimestampUtc: draft.sourceTimestampUtc.trim(),
    sourceTimestampBangkok: draft.sourceTimestampBangkok.trim(),
    filename: draft.filename.trim(),
    mimeType: draft.mimeType.trim(),
    sizeBytes: draft.sizeBytes,
    payloadStatus: (draft.payloadStatus ?? "metadata_only") as "metadata_only",
    observedAtUtc: EMAIL_MANIFEST_SPEC.observedAtUtc,
    observedAtBangkok: EMAIL_MANIFEST_SPEC.observedAtBangkok,
    hashStatus: (draft.hashStatus ??
      "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ") as "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ",
    auditScope: (draft.auditScope ??
      "PARTIAL_METADATA_ONLY") as "PARTIAL_METADATA_ONLY",
  };

  const check = validateEmailAttachmentRecord(candidate, ledger);
  if (!check.valid) {
    return { ok: false, holdReasons: check.holdReasons, nextLedger: ledger };
  }

  const head = ledger[ledger.length - 1];
  const nextSeq = (head?.seq ?? 0) + 1;
  const prev = head?.entryHash ?? "GENESIS";
  const entryHash = computeManifestEntryHash(nextSeq, candidate, prev);

  return {
    ok: true,
    holdReasons: [],
    nextLedger: [
      ...ledger,
      {
        seq: nextSeq,
        record: candidate,
        previousHash: prev,
        entryHash,
      },
    ],
  };
}

export function verifyEmailManifestLedger(ledger: EmailManifestLedgerEntry[]): {
  valid: boolean;
  failedSeq: number | null;
} {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, failedSeq: 0 };
  }
  let expectedPrev = "GENESIS";
  for (let i = 0; i < ledger.length; i++) {
    const entry = ledger[i];
    if (entry.seq !== i + 1 || entry.previousHash !== expectedPrev) {
      return { valid: false, failedSeq: entry.seq };
    }
    const recomputed = computeManifestEntryHash(
      entry.seq,
      entry.record,
      entry.previousHash
    );
    if (recomputed !== entry.entryHash) {
      return { valid: false, failedSeq: entry.seq };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, failedSeq: null };
}

export interface CrossMailboxFilenameGroup {
  filename: string;
  gmailCount: number;
  outlookCount: number;
  mimeTypes: string[];
  sizesBytes: Array<number | null>;
  byteVerificationStatus: "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ";
}

/**
 * Summarizes filenames present across both Gmail & Outlook (or with multiple entries)
 * strictly from metadata, without asserting byte-level equivalence.
 */
export function analyzeCrossMailboxOverlaps(
  ledger: EmailManifestLedgerEntry[]
): CrossMailboxFilenameGroup[] {
  const map = new Map<string, EmailAttachmentRecord[]>();
  for (const entry of ledger) {
    const list = map.get(entry.record.filename) ?? [];
    list.push(entry.record);
    map.set(entry.record.filename, list);
  }

  const groups: CrossMailboxFilenameGroup[] = [];
  for (const [filename, rows] of map.entries()) {
    const gmailCount = rows.filter((r) => r.mailbox === "Gmail").length;
    const outlookCount = rows.filter((r) => r.mailbox === "Outlook").length;
    if ((gmailCount > 0 && outlookCount > 0) || rows.length > 1) {
      groups.push({
        filename,
        gmailCount,
        outlookCount,
        mimeTypes: Array.from(new Set(rows.map((r) => r.mimeType))),
        sizesBytes: rows.map((r) => r.sizeBytes),
        byteVerificationStatus: "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ",
      });
    }
  }
  return groups.sort((a, b) => a.filename.localeCompare(b.filename));
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports exact UTF-8 BOM CSV matching the python pandas manifest schema.
 */
export function generatePartialAttachmentCsv(
  ledger: EmailManifestLedgerEntry[],
  withBom: boolean = true
): string {
  const headers = [
    "master_board",
    "mailbox",
    "source_timestamp_utc",
    "source_timestamp_bangkok",
    "filename",
    "mime_type",
    "size_bytes",
    "payload_status",
    "observed_at_utc",
    "observed_at_bangkok",
    "hash_status",
    "audit_scope",
  ];
  const lines = [headers.join(",")];
  for (const entry of ledger) {
    const r = entry.record;
    lines.push(
      [
        r.masterBoard,
        r.mailbox,
        r.sourceTimestampUtc,
        r.sourceTimestampBangkok,
        r.filename,
        r.mimeType,
        r.sizeBytes,
        r.payloadStatus,
        r.observedAtUtc,
        r.observedAtBangkok,
        r.hashStatus,
        r.auditScope,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  const body = lines.join("\n");
  return withBom ? `\uFEFF${body}` : body;
}

export function loadEmailManifestLedger(): EmailManifestLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") {
      return createInitialEmailManifestLedger();
    }
    const raw = localStorage.getItem(EMAIL_MANIFEST_STORAGE_KEY);
    if (!raw) return createInitialEmailManifestLedger();
    const parsed = JSON.parse(raw) as EmailManifestLedgerEntry[];
    return verifyEmailManifestLedger(parsed).valid
      ? parsed
      : createInitialEmailManifestLedger();
  } catch {
    return createInitialEmailManifestLedger();
  }
}

export function saveEmailManifestLedger(
  ledger: EmailManifestLedgerEntry[]
): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyEmailManifestLedger(ledger).valid) return false;
    localStorage.setItem(EMAIL_MANIFEST_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildEmailManifestSe33Frame(
  ledger: EmailManifestLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const gmailRows = ledger.filter((e) => e.record.mailbox === "Gmail").length;
  const outlookRows = ledger.filter((e) => e.record.mailbox === "Outlook").length;
  const payloadObj = {
    masterBoard: EMAIL_MANIFEST_SPEC.masterBoard,
    observedAtUtc: EMAIL_MANIFEST_SPEC.observedAtUtc,
    observedAtBangkok: EMAIL_MANIFEST_SPEC.observedAtBangkok,
    totalRows: ledger.length,
    gmailRows,
    outlookRows,
    hashStatus: EMAIL_MANIFEST_SPEC.hashStatus,
    auditScope: EMAIL_MANIFEST_SPEC.auditScope,
    headHashPrefix: head?.entryHash.slice(0, 16) ?? "GENESIS",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "NS_TC_EMAIL_MANIFEST");
}

export function readPersistedEmailManifestExportSummary(): EmailManifestExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(EMAIL_MANIFEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EmailManifestLedgerEntry[];
    if (!verifyEmailManifestLedger(parsed).valid) return null;
    const head = parsed[parsed.length - 1];
    return {
      masterBoard: EMAIL_MANIFEST_SPEC.masterBoard,
      observedAtUtc: EMAIL_MANIFEST_SPEC.observedAtUtc,
      observedAtBangkok: EMAIL_MANIFEST_SPEC.observedAtBangkok,
      totalRows: parsed.length,
      gmailRows: parsed.filter((e) => e.record.mailbox === "Gmail").length,
      outlookRows: parsed.filter((e) => e.record.mailbox === "Outlook").length,
      hashStatus: EMAIL_MANIFEST_SPEC.hashStatus,
      auditScope: EMAIL_MANIFEST_SPEC.auditScope,
      latestFilename: head.record.filename,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (8 Checks) ----------
export function runAllEmailManifestSelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  const l0 = createInitialEmailManifestLedger();
  const gmailCount = l0.filter((e) => e.record.mailbox === "Gmail").length;
  const outlookCount = l0.filter((e) => e.record.mailbox === "Outlook").length;
  checks.push({
    id: 1,
    name: "Exact 28 Seeded Metadata Rows (19 Gmail + 9 Outlook)",
    status: l0.length === 28 && gmailCount === 19 && outlookCount === 9 ? "PASS" : "FAIL",
    detail: `total=${l0.length}, gmail=${gmailCount}, outlook=${outlookCount}`,
  });

  checks.push({
    id: 2,
    name: "Honest Hash & Partial Scope Enforcement",
    status: l0.every(
      (e) =>
        e.record.payloadStatus === "metadata_only" &&
        e.record.hashStatus === "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ" &&
        e.record.auditScope === "PARTIAL_METADATA_ONLY"
    )
      ? "PASS"
      : "FAIL",
    detail: `${EMAIL_MANIFEST_SPEC.hashStatus} | ${EMAIL_MANIFEST_SPEC.auditScope}`,
  });

  const csv = generatePartialAttachmentCsv(l0, true);
  const csvLines = csv.replace(/^\uFEFF/, "").split("\n");
  checks.push({
    id: 3,
    name: "UTF-8 BOM CSV Generator Schema Parity (12 cols, 29 lines)",
    status:
      csv.startsWith("\uFEFF") &&
      csvLines.length === 29 &&
      csvLines[0].startsWith("master_board,mailbox,source_timestamp_utc")
        ? "PASS"
        : "FAIL",
    detail: `lines=${csvLines.length}`,
  });

  const overlaps = analyzeCrossMailboxOverlaps(l0);
  const hasSharedM365 = overlaps.some(
    (g) => g.filename === "M365_Copilot_EULA_Terms_19Nov2025.pdf" && g.gmailCount === 1 && g.outlookCount === 1
  );
  const hasSharedAiCode = overlaps.some(
    (g) => g.filename === "ai_studio_code (23).txt" && g.gmailCount === 1 && g.outlookCount === 2
  );
  checks.push({
    id: 4,
    name: "Cross-Mailbox Metadata Overlap Detection Without Byte Claims",
    status: hasSharedM365 && hasSharedAiCode ? "PASS" : "FAIL",
    detail: `shared_groups=${overlaps.length}`,
  });

  const fakeHashAttempt = appendEmailAttachmentRecord(l0, {
    recordKey: "EM-ATT-BAD-HASH",
    mailbox: "Gmail",
    sourceTimestampUtc: "2026-12-10T00:00:00Z",
    sourceTimestampBangkok: "2026-12-10T07:00:00+07:00",
    filename: "test.pdf",
    mimeType: "application/pdf",
    sizeBytes: null,
    hashStatus: "COMPUTED_FAKE_SHA256",
  });
  checks.push({
    id: 5,
    name: "Fail-Closed Rejection of Unverified Hash Status",
    status: !fakeHashAttempt.ok ? "PASS" : "FAIL",
    detail: fakeHashAttempt.holdReasons[0] ?? "blocked",
  });

  const secretAttempt = appendEmailAttachmentRecord(l0, {
    recordKey: "EM-ATT-BAD-SEC",
    mailbox: "Outlook",
    sourceTimestampUtc: "2026-12-10T00:00:00Z",
    sourceTimestampBangkok: "2026-12-10T07:00:00+07:00",
    filename: "AIzaSyLeakedApiKey1234567890123456.txt",
    mimeType: "text/plain",
    sizeBytes: 128,
  });
  checks.push({
    id: 6,
    name: "NO_SECRET_DISCLOSURE Guard on Attachment Filenames",
    status: !secretAttempt.ok ? "PASS" : "FAIL",
    detail: secretAttempt.holdReasons[0] ?? "blocked",
  });

  const validNext = appendEmailAttachmentRecord(l0, {
    recordKey: "EM-ATT-0029",
    mailbox: "Outlook",
    sourceTimestampUtc: "2026-12-10T10:00:00Z",
    sourceTimestampBangkok: "2026-12-10T17:00:00+07:00",
    filename: "followup_note_metadata.md",
    mimeType: "text/markdown",
    sizeBytes: 512,
  });
  const tampered = validNext.nextLedger.map((e, i) =>
    i === 0 ? { ...e, record: { ...e.record, filename: "TAMPERED.pdf" } } : e
  );
  checks.push({
    id: 7,
    name: "Append-Only Metadata Chain & SHA-256 Tamper Detection",
    status:
      validNext.ok &&
      verifyEmailManifestLedger(validNext.nextLedger).valid &&
      !verifyEmailManifestLedger(tampered).valid
        ? "PASS"
        : "FAIL",
    detail: `rows=${validNext.nextLedger.length}`,
  });

  const frame = buildEmailManifestSe33Frame(validNext.nextLedger, 99801n);
  checks.push({
    id: 8,
    name: "S.E.33 Telemetry Frame Generation for NS-TC-000001 Manifest",
    status: frame.isValid && frame.header.magic === 0x33 ? "PASS" : "FAIL",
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
