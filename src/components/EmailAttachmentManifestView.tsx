import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GitCompare,
  Lock,
  Mail,
  Play,
  PlusCircle,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  analyzeCrossMailboxOverlaps,
  appendEmailAttachmentRecord,
  EMAIL_MANIFEST_SPEC,
  EmailManifestExportSummary,
  EmailManifestLedgerEntry,
  generatePartialAttachmentCsv,
  loadEmailManifestLedger,
  MailboxProvider,
  runAllEmailManifestSelfTests,
  saveEmailManifestLedger,
  verifyEmailManifestLedger,
} from "../utils/emailAttachmentManifest";

interface EmailAttachmentManifestViewProps {
  onSummaryChange?: (summary: EmailManifestExportSummary) => void;
  onEmitManifestFrame?: (ledger: EmailManifestLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: EmailManifestLedgerEntry[],
    masterBoard: string
  ) => void;
}

export const EmailAttachmentManifestView: React.FC<
  EmailAttachmentManifestViewProps
> = ({ onSummaryChange, onEmitManifestFrame, onTriggerKhandhaIntake }) => {
  const [ledger, setLedger] = useState<EmailManifestLedgerEntry[]>(() =>
    loadEmailManifestLedger()
  );
  const [mailboxFilter, setMailboxFilter] = useState<"ALL" | MailboxProvider>(
    "ALL"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Append-only form state
  const [recordKey, setRecordKey] = useState<string>(
    () => `EM-ATT-${String(loadEmailManifestLedger().length + 1).padStart(4, "0")}`
  );
  const [mailbox, setMailbox] = useState<MailboxProvider>("Outlook");
  const [sourceTimestampUtc, setSourceTimestampUtc] = useState<string>(
    "2026-12-10T22:05:33Z"
  );
  const [sourceTimestampBangkok, setSourceTimestampBangkok] = useState<string>(
    "2026-12-11T05:05:33+07:00"
  );
  const [filename, setFilename] = useState<string>("");
  const [mimeType, setMimeType] = useState<string>("application/pdf");
  const [sizeBytesStr, setSizeBytesStr] = useState<string>("");
  const [lastHoldReasons, setLastHoldReasons] = useState<string[]>([]);

  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllEmailManifestSelfTests
  > | null>(null);

  const ledgerCheck = useMemo(
    () => verifyEmailManifestLedger(ledger),
    [ledger]
  );

  const counts = useMemo(() => {
    const gmail = ledger.filter((e) => e.record.mailbox === "Gmail").length;
    const outlook = ledger.filter((e) => e.record.mailbox === "Outlook").length;
    return { total: ledger.length, gmail, outlook };
  }, [ledger]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledger.filter((entry) => {
      if (mailboxFilter !== "ALL" && entry.record.mailbox !== mailboxFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.record.filename.toLowerCase().includes(q) ||
        entry.record.mimeType.toLowerCase().includes(q) ||
        entry.record.mailbox.toLowerCase().includes(q) ||
        entry.record.sourceTimestampUtc.toLowerCase().includes(q)
      );
    });
  }, [ledger, mailboxFilter, searchQuery]);

  const overlaps = useMemo(
    () => analyzeCrossMailboxOverlaps(ledger),
    [ledger]
  );

  const exportSummary: EmailManifestExportSummary = useMemo(() => {
    const head = ledger[ledger.length - 1];
    return {
      masterBoard: EMAIL_MANIFEST_SPEC.masterBoard,
      observedAtUtc: EMAIL_MANIFEST_SPEC.observedAtUtc,
      observedAtBangkok: EMAIL_MANIFEST_SPEC.observedAtBangkok,
      totalRows: counts.total,
      gmailRows: counts.gmail,
      outlookRows: counts.outlook,
      hashStatus: EMAIL_MANIFEST_SPEC.hashStatus,
      auditScope: EMAIL_MANIFEST_SPEC.auditScope,
      latestFilename: head.record.filename,
      headHash: head.entryHash,
      valid: ledgerCheck.valid,
    };
  }, [counts, ledger, ledgerCheck.valid]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveEmailManifestLedger(ledger);
  }, [ledger]);

  const handleRunSelfTest = () => {
    const report = runAllEmailManifestSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `Email Attachment Manifest Self-Test: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(
        `Email Manifest Self-Test Failed (${report.passedCount}/${report.totalChecks})`
      );
    }
  };

  const handleDownloadCsv = () => {
    const csv = generatePartialAttachmentCsv(ledger, true);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = EMAIL_MANIFEST_SPEC.csvFilename;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${EMAIL_MANIFEST_SPEC.csvFilename}`, {
      description: `Rows: ${counts.total} (Gmail: ${counts.gmail}, Outlook: ${counts.outlook}) · PARTIAL_METADATA_ONLY`,
    });
  };

  const handleDownloadJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            spec: EMAIL_MANIFEST_SPEC,
            summary: exportSummary,
            overlaps,
            ledger,
          },
          null,
          2
        ),
      ],
      { type: "application/json;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `NS-TC-000001_EMAIL_ATTACHMENT_MANIFEST_PARTIAL.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported Partial Email Manifest JSON");
  };

  const handleAppendRow = () => {
    const parsedSize =
      sizeBytesStr.trim() === "" ? null : Number(sizeBytesStr.trim());
    if (parsedSize !== null && (!Number.isInteger(parsedSize) || parsedSize < 0)) {
      const reason = "size_bytes must be blank (unknown) or a non-negative integer.";
      setLastHoldReasons([reason]);
      toast.error(reason);
      return;
    }

    const res = appendEmailAttachmentRecord(ledger, {
      recordKey,
      mailbox,
      sourceTimestampUtc,
      sourceTimestampBangkok,
      filename,
      mimeType,
      sizeBytes: parsedSize,
    });

    if (!res.ok) {
      setLastHoldReasons(res.holdReasons);
      toast.error(`MANIFEST HOLD: ${res.holdReasons[0] ?? "BLOCKED"}`);
      return;
    }

    setLastHoldReasons([]);
    setLedger(res.nextLedger);
    setFilename("");
    setSizeBytesStr("");
    setRecordKey(
      `EM-ATT-${String(res.nextLedger.length + 1).padStart(4, "0")}`
    );
    toast.success(`Appended Metadata Row #${res.nextLedger.length}`, {
      description: "PARTIAL_METADATA_ONLY · NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ",
    });
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header & Honest Scope Banner */}
      <div className="bg-slate-900/90 border border-emerald-500/40 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Mail className="w-5 h-5 text-emerald-400" />
              <h2 className="text-base font-bold text-white tracking-wide">
                NS-TC-000001 — EMAIL ATTACHMENT MANIFEST (PARTIAL_METADATA_ONLY)
              </h2>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold text-[11px]">
                {EMAIL_MANIFEST_SPEC.hashStatus}
              </span>
            </div>
            <p className="text-amber-200/90 text-xs font-semibold">
              {EMAIL_MANIFEST_SPEC.disclaimer}
            </p>
            <p className="text-slate-400 text-[11px]">
              Observed UTC: <span className="text-slate-200">{EMAIL_MANIFEST_SPEC.observedAtUtc}</span> ·
              Observed Bangkok: <span className="text-slate-200">{EMAIL_MANIFEST_SPEC.observedAtBangkok}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTest}
              className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run Self-Test (8/8)
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Download CSV
            </button>
            <button
              type="button"
              onClick={() => onEmitManifestFrame?.(ledger)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-cyan-500/30 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5 text-cyan-400" /> Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, EMAIL_MANIFEST_SPEC.masterBoard)
              }
              className="px-3 py-1.5 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-3.5 h-3.5" /> Log Khandha Intake
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase">Total Manifest Rows</div>
            <div className="mt-1 text-lg font-bold text-white">{counts.total}</div>
            <div className="text-[10px] text-slate-500">metadata_only</div>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase">Gmail Rows</div>
            <div className="mt-1 text-lg font-bold text-rose-300">{counts.gmail}</div>
            <div className="text-[10px] text-slate-500">First 50 search threads</div>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase">Outlook Rows</div>
            <div className="mt-1 text-lg font-bold text-cyan-300">{counts.outlook}</div>
            <div className="text-[10px] text-slate-500">list_attachments exact</div>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase">Metadata Ledger SHA-256</div>
            <div className="mt-1 flex items-center gap-1.5 font-bold text-sm">
              {ledgerCheck.valid ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">VALID CHAIN</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  <span className="text-rose-300">BROKEN</span>
                </>
              )}
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {ledger[ledger.length - 1]?.entryHash}
            </div>
          </div>
        </div>
      </div>

      {/* Self-Test Report */}
      {selfTestReport && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Manifest Self-Test ({selfTestReport.passedCount}/
              {selfTestReport.totalChecks} Passed)
            </span>
            <span
              className={`px-2 py-0.5 rounded font-bold ${
                selfTestReport.allPassed
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
              }`}
            >
              {selfTestReport.allPassed ? "ALL PASS" : "FAIL"}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {selfTestReport.checks.map((c) => (
              <div
                key={c.id}
                className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex items-start justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-slate-200">
                    #{c.id} {c.name}
                  </div>
                  <div className="text-[11px] text-slate-400 break-all">{c.detail}</div>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    c.status === "PASS"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cross-Mailbox & Multi-Revision Overlaps */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-cyan-400" />
            Cross-Mailbox & Multi-Entry Filename Groups ({overlaps.length})
          </h3>
          <span className="text-[11px] text-amber-300">
            Metadata match only · File bytes not read (cannot assert identical content)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {overlaps.map((g) => (
            <div
              key={g.filename}
              className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1"
            >
              <div className="font-bold text-slate-100 truncate" title={g.filename}>
                {g.filename}
              </div>
              <div className="text-[11px] text-slate-300">
                Gmail: <span className="text-rose-300 font-bold">{g.gmailCount}</span> ·
                Outlook: <span className="text-cyan-300 font-bold">{g.outlookCount}</span>
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                MIME: {g.mimeTypes.join(", ")}
              </div>
              <div className="text-[10px] text-amber-300/80">
                Bytes: {g.sizesBytes.map((s) => (s === null ? "null" : `${s}B`)).join(" / ")}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filter & Manifest Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(["ALL", "Gmail", "Outlook"] as const).map((mb) => (
              <button
                key={mb}
                type="button"
                onClick={() => setMailboxFilter(mb)}
                className={`px-3 py-1 rounded-lg font-bold border cursor-pointer ${
                  mailboxFilter === mb
                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-500/40"
                    : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                }`}
              >
                {mb === "ALL"
                  ? `ALL (${counts.total})`
                  : mb === "Gmail"
                    ? `Gmail (${counts.gmail})`
                    : `Outlook (${counts.outlook})`}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Filter filename, MIME, timestamp..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <th className="py-2 px-3">#</th>
                <th className="py-2 px-3">Mailbox</th>
                <th className="py-2 px-3">Source UTC</th>
                <th className="py-2 px-3">Source Bangkok (+07:00)</th>
                <th className="py-2 px-3">Filename</th>
                <th className="py-2 px-3">MIME Type</th>
                <th className="py-2 px-3 text-right">Size (B)</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredEntries.map((entry) => {
                const r = entry.record;
                return (
                  <tr key={r.recordKey} className="hover:bg-slate-950/60">
                    <td className="py-2 px-3 text-slate-500">{entry.seq}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          r.mailbox === "Gmail"
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-cyan-500/15 text-cyan-300"
                        }`}
                      >
                        {r.mailbox}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-300 whitespace-nowrap">
                      {r.sourceTimestampUtc}
                    </td>
                    <td className="py-2 px-3 text-slate-300 whitespace-nowrap">
                      {r.sourceTimestampBangkok}
                    </td>
                    <td className="py-2 px-3 text-white font-semibold">
                      {r.filename}
                    </td>
                    <td className="py-2 px-3 text-slate-400">{r.mimeType}</td>
                    <td className="py-2 px-3 text-right text-slate-300">
                      {r.sizeBytes === null ? "—" : r.sizeBytes.toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-amber-300 text-[10px] whitespace-nowrap">
                      {r.payloadStatus}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Append-Only Metadata Row Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-emerald-400" />
            Append Metadata Record (ADD MORE, NEVER ERASE)
          </h3>
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Lock className="w-3 h-3 text-emerald-400" />
            Locked to PARTIAL_METADATA_ONLY & NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Record Key</span>
            <input
              type="text"
              value={recordKey}
              onChange={(e) => setRecordKey(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Mailbox</span>
            <select
              value={mailbox}
              onChange={(e) => setMailbox(e.target.value as MailboxProvider)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200"
            >
              <option value="Gmail">Gmail</option>
              <option value="Outlook">Outlook</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Source UTC</span>
            <input
              type="text"
              value={sourceTimestampUtc}
              onChange={(e) => setSourceTimestampUtc(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Source Bangkok</span>
            <input
              type="text"
              value={sourceTimestampBangkok}
              onChange={(e) => setSourceTimestampBangkok(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Filename</span>
            <input
              type="text"
              placeholder="document.pdf"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">MIME / Size (opt.)</span>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={mimeType}
                onChange={(e) => setMimeType(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-slate-200"
              />
              <input
                type="text"
                placeholder="bytes"
                value={sizeBytesStr}
                onChange={(e) => setSizeBytesStr(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-slate-200"
              />
            </div>
          </label>
        </div>

        {lastHoldReasons.length > 0 && (
          <div className="bg-rose-950/60 border border-rose-500/40 rounded-xl p-3 space-y-1 text-rose-200">
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              FAIL-CLOSED MANIFEST HOLD
            </div>
            {lastHoldReasons.map((r, i) => (
              <div key={i} className="text-[11px]">
                • {r}
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleAppendRow}
            className="px-4 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-400/50 rounded-xl font-bold flex items-center gap-2 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4 text-emerald-300" />
            Append Metadata Row (SHA-256)
          </button>
        </div>
      </div>
    </div>
  );
};
