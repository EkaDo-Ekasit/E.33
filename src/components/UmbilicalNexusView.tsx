import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  Clock,
  Download,
  GitBranch,
  HeartPulse,
  Lock,
  LogOut,
  Mail,
  Network,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  getCachedGmailAccessToken,
  GmailMailboxScanResult,
  googleSignInForGmail,
  initGmailAuth,
  logoutGmail,
  scanGmailMailboxAttachments,
} from "../services/gmailOAuthService";
import {
  appendEmailAttachmentRecord,
  loadEmailManifestLedger,
  saveEmailManifestLedger,
} from "../utils/emailAttachmentManifest";
import {
  appendNexusEntry,
  auditGithubActionsPinning,
  loadNexusLedger,
  MAYO_HEART_TIME_METRICS,
  NEXUS_CONNECTOR_REGISTRY,
  projectMayoMetricsToTzm,
  runAllNexusSelfTests,
  saveNexusLedger,
  UMBILICAL_NEXUS_SPEC,
  UmbilicalNexusEntryPayload,
  UmbilicalNexusExportSummary,
  UmbilicalNexusLedgerEntry,
  verifyNexusLedger,
} from "../utils/umbilicalNexusControlPlane";

interface UmbilicalNexusViewProps {
  onSummaryChange?: (summary: UmbilicalNexusExportSummary) => void;
  onEmitNexusFrame?: (ledger: UmbilicalNexusLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: UmbilicalNexusLedgerEntry[],
    controlPlaneId: string
  ) => void;
}

const DEFAULT_ACTIONS_SAMPLE = `jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683
      - uses: actions/setup-node@v4`;

export const UmbilicalNexusView: React.FC<UmbilicalNexusViewProps> = ({
  onSummaryChange,
  onEmitNexusFrame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<UmbilicalNexusLedgerEntry[]>(() =>
    loadNexusLedger()
  );

  // Deterministic initial timestamp for SSR; live ticking starts after hydration
  const [liveEpochMs, setLiveEpochMs] = useState<number>(() =>
    Date.parse("2026-12-10T22:11:06Z")
  );
  const [liveClockActive, setLiveClockActive] = useState<boolean>(true);

  // Gmail OAuth & read-only mailbox scanner state (in-memory token only)
  const [gmailUserEmail, setGmailUserEmail] = useState<string | null>(null);
  const [gmailNeedsAuth, setGmailNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isScanningGmail, setIsScanningGmail] = useState<boolean>(false);
  const [gmailQuery, setGmailQuery] = useState<string>("has:attachment");
  const [gmailMaxMessages, setGmailMaxMessages] = useState<number>(20);
  const [computeRealBytesSha, setComputeRealBytesSha] = useState<boolean>(false);
  const [gmailScanResult, setGmailScanResult] =
    useState<GmailMailboxScanResult | null>(null);
  const [gmailError, setGmailError] = useState<string | null>(null);

  // GitHub Actions Pin Check local auditor
  const [workflowSnippet, setWorkflowSnippet] = useState<string>(
    DEFAULT_ACTIONS_SAMPLE
  );

  // Append-only ledger form
  const [recordId, setRecordId] = useState<string>(
    () => `UMC-${String(loadNexusLedger().length + 1).padStart(4, "0")}`
  );
  const [sourceDomain, setSourceDomain] = useState<string>("mayoclinic.org");
  const [eventKind, setEventKind] =
    useState<UmbilicalNexusEntryPayload["eventKind"]>("MAYO_TZM_SNAPSHOT");
  const [bangkokInput, setBangkokInput] = useState<string>(
    "2026-12-11T05:11:06+07:00"
  );
  const [summaryText, setSummaryText] = useState<string>("");
  const [entryStatus, setEntryStatus] =
    useState<UmbilicalNexusEntryPayload["status"]>("VERIFIED_LOCAL");
  const [holdReasons, setHoldReasons] = useState<string[]>([]);
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllNexusSelfTests
  > | null>(null);

  useEffect(() => {
    const unsubscribe = initGmailAuth(
      (user) => {
        setGmailUserEmail(user.email ?? null);
        setGmailNeedsAuth(false);
      },
      (user) => {
        setGmailUserEmail(user?.email ?? null);
        setGmailNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!liveClockActive) return;
    setLiveEpochMs(Date.now());
    const id = window.setInterval(() => {
      setLiveEpochMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [liveClockActive]);

  const ledgerCheck = useMemo(() => verifyNexusLedger(ledger), [ledger]);
  const mayoTzm = useMemo(
    () => projectMayoMetricsToTzm(liveEpochMs),
    [liveEpochMs]
  );
  const pinAudit = useMemo(
    () => auditGithubActionsPinning(workflowSnippet),
    [workflowSnippet]
  );

  useEffect(() => {
    saveNexusLedger(ledger);
    const head = ledger[ledger.length - 1];
    if (head && onSummaryChange) {
      onSummaryChange({
        controlPlaneId: UMBILICAL_NEXUS_SPEC.controlPlaneId,
        masterBoard: UMBILICAL_NEXUS_SPEC.masterBoard,
        engine: UMBILICAL_NEXUS_SPEC.engine,
        tzm: UMBILICAL_NEXUS_SPEC.tzm,
        totalEntries: ledger.length,
        mayoMetricsCount: MAYO_HEART_TIME_METRICS.length,
        holdConnectorsCount: NEXUS_CONNECTOR_REGISTRY.filter(
          (c) => c.status === "HOLD_NO_EXTERNAL_CONNECTOR"
        ).length,
        gmailConnectedReady: true,
        latestEventId: head.payload.recordId,
        latestBangkokIso: head.payload.timestampBangkok,
        latestUtcIso: head.payload.timestampUtc,
        headHash: head.entryHash,
        valid: ledgerCheck.valid,
      });
    }
  }, [ledger, ledgerCheck.valid, onSummaryChange]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setGmailError(null);
    try {
      const res = await googleSignInForGmail();
      if (res) {
        setGmailUserEmail(res.user.email ?? null);
        setGmailNeedsAuth(false);
        toast.success("Connected Gmail (Read-Only)", {
          description: res.user.email ?? "Signed in with Google",
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google Sign-In failed.";
      setGmailError(msg);
      toast.error("Gmail Sign-In Failed", { description: msg });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logoutGmail();
    setGmailUserEmail(null);
    setGmailNeedsAuth(true);
    setGmailScanResult(null);
    toast.info("Signed out of Gmail (in-memory token cleared)");
  };

  const handleScanGmail = async () => {
    setGmailError(null);
    const token = await getCachedGmailAccessToken();
    if (!token) {
      setGmailNeedsAuth(true);
      setGmailError("Session token unavailable in memory. Please sign in with Google.");
      return;
    }
    setIsScanningGmail(true);
    try {
      const result = await scanGmailMailboxAttachments(token, {
        maxMessages: gmailMaxMessages,
        query: gmailQuery,
        computeRealAttachmentSha256: computeRealBytesSha,
      });
      setGmailScanResult(result);

      const nextId = `UMC-${String(ledger.length + 1).padStart(4, "0")}`;
      const appended = appendNexusEntry(ledger, {
        recordId: nextId,
        sourceDomain: "Gmail (users/me)",
        eventKind: "GMAIL_SCAN_ANCHOR",
        bangkokOrIsoInput: result.scannedAtBangkok,
        summary: `Live Gmail read-only scan: messages=${result.scannedMessagesCount}, attachments=${result.attachments.length}, mode=${computeRealBytesSha ? "WEBCRYPTO_SHA256" : "METADATA_ONLY"}`,
        status: "VERIFIED_LOCAL",
      });
      if (appended.ok) {
        setLedger(appended.nextLedger);
        setRecordId(`UMC-${String(appended.nextLedger.length + 1).padStart(4, "0")}`);
      }

      toast.success("Gmail Mailbox Scan Complete", {
        description: `Scanned ${result.scannedMessagesCount} messages, found ${result.attachments.length} attachment entries`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gmail scan failed.";
      setGmailError(msg);
      toast.error("Gmail Scan Error", { description: msg });
    } finally {
      setIsScanningGmail(false);
    }
  };

  const handleAppendScannedToManifest = () => {
    if (!gmailScanResult || gmailScanResult.attachments.length === 0) {
      toast.warning("No scanned Gmail attachments to append.");
      return;
    }
    let current = loadEmailManifestLedger();
    let added = 0;
    let skipped = 0;

    for (const att of gmailScanResult.attachments) {
      const res = appendEmailAttachmentRecord(current, {
        recordKey: att.recordKey,
        mailbox: "Gmail",
        sourceTimestampUtc: att.sourceTimestampUtc,
        sourceTimestampBangkok: att.sourceTimestampBangkok,
        filename: att.filename,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        payloadStatus: "metadata_only",
        hashStatus: "NOT_COMPUTED_NO_ATTACHMENT_BYTES_READ",
        auditScope: "PARTIAL_METADATA_ONLY",
      });
      if (res.ok) {
        current = res.nextLedger;
        added++;
      } else {
        skipped++;
      }
    }

    if (added > 0) {
      saveEmailManifestLedger(current);
      toast.success(`Appended ${added} Gmail rows to NS-TC-000001 Manifest`, {
        description: `Total manifest rows=${current.length} (skipped ${skipped} existing/guarded)`,
      });
    } else {
      toast.info("All scanned attachment recordKeys are already present (ADD_MORE_NEVER_ERASE).");
    }
  };

  const handleSnapshotMayoToLedger = () => {
    const nextId = `UMC-${String(ledger.length + 1).padStart(4, "0")}`;
    const res = appendNexusEntry(ledger, {
      recordId: nextId,
      sourceDomain: "mayoclinic.org (TZM Live)",
      eventKind: "MAYO_TZM_SNAPSHOT",
      bangkokOrIsoInput: mayoTzm.bangkokIso,
      summary: `Live Mayo Heart x TZM snapshot: phase=${mayoTzm.pulsarPhaseDeg}deg | HR_cycle=${mayoTzm.rows[0]?.cycleProgressPct}% | Holter48h=${mayoTzm.rows[2]?.cycleProgressPct}% (SIM=TRUE | PHYS=NOT_CLAIM)`,
      status: "VERIFIED_LOCAL",
    });
    if (res.ok) {
      setLedger(res.nextLedger);
      setRecordId(`UMC-${String(res.nextLedger.length + 1).padStart(4, "0")}`);
      toast.success("Mayo Heart TZM Snapshot Appended", {
        description: `${nextId} anchored at ${mayoTzm.utcIso}`,
      });
    }
  };

  const handleManualAppend = (e: React.FormEvent) => {
    e.preventDefault();
    const res = appendNexusEntry(ledger, {
      recordId,
      sourceDomain,
      eventKind,
      bangkokOrIsoInput: bangkokInput,
      summary: summaryText,
      status: entryStatus,
    });
    if (!res.ok) {
      setHoldReasons(res.holdReasons);
      toast.error("Control Plane Guard Blocked Append", {
        description: res.holdReasons[0] ?? "Verification required",
      });
      return;
    }
    setHoldReasons([]);
    setLedger(res.nextLedger);
    setRecordId(`UMC-${String(res.nextLedger.length + 1).padStart(4, "0")}`);
    setSummaryText("");
    toast.success(`Appended ${recordId} to Umbilical Nexus SHA-256 Chain`);
  };

  const handleRunSelfTests = () => {
    const report = runAllNexusSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(`Umbilical Nexus Self-Test: ${report.passedCount}/${report.totalChecks} PASS`);
    } else {
      toast.error(`Self-Test Partial: ${report.passedCount}/${report.totalChecks}`);
    }
  };

  const handleExportJson = () => {
    const payload = {
      spec: UMBILICAL_NEXUS_SPEC,
      mayoHeartBaselines: MAYO_HEART_TIME_METRICS,
      connectorRegistry: NEXUS_CONNECTOR_REGISTRY,
      ledger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NS-TC-000001_UMBILICAL_NEXUS_CONTROL_PLANE.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Umbilical Nexus Control Plane JSON");
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-cyan-500/30 rounded-xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider mb-1">
              <Network className="w-4 h-4" />
              <span>UMBILICAL NEXUS CONTROL PLANE · {UMBILICAL_NEXUS_SPEC.masterBoard}</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              Live Gmail Metadata Scanner, Mayo Heart × TZM Clock & Cross-Domain Hold Plane
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              ENGINE=PULSAR | STORAGE=APPEND-ONLY | TZM=ASIA_BANGKOK_TO_UTC | NO_SECRET_DISCLOSURE=TRUE | SIM=TRUE | PHYS=NOT_CLAIM
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run Self-Tests (8/8)
            </button>
            <button
              onClick={handleExportJson}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" /> Export JSON
            </button>
            {onEmitNexusFrame && (
              <button
                onClick={() => onEmitNexusFrame(ledger)}
                className="px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" /> Emit S.E.33 Frame
              </button>
            )}
            {onTriggerKhandhaIntake && (
              <button
                onClick={() =>
                  onTriggerKhandhaIntake(ledger, UMBILICAL_NEXUS_SPEC.controlPlaneId)
                }
                className="px-3 py-2 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/40 text-violet-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5" /> Khandha Intake
              </button>
            )}
          </div>
        </div>

        {/* Strict Invariants Strip */}
        <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px]">
          <span className="px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            CELL_ID=NS-TC-000001 (NO_DUPLICATE_CELL=TRUE)
          </span>
          <span className="px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
            SHA-256 Chain: {ledgerCheck.valid ? "VERIFIED" : "TAMPER_DETECTED"} ({ledger.length} entries)
          </span>
          <span className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">
            NO_FAKE_HASH=TRUE · NO_SECRET_DISCLOSURE=TRUE
          </span>
          <span className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300">
            SIM=TRUE | PHYS=NOT_CLAIM
          </span>
        </div>
      </div>

      {/* Self-Test Report */}
      {selfTestReport && (
        <div className="bg-slate-900/85 border border-emerald-500/30 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-mono font-bold text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              UMBILICAL NEXUS SELF-TEST SUITE ({selfTestReport.passedCount}/{selfTestReport.totalChecks} PASS)
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {selfTestReport.checks.map((c) => (
              <div
                key={c.id}
                className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono"
              >
                <CheckCircle2
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    c.status === "PASS" ? "text-emerald-400" : "text-rose-400"
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-slate-200 font-semibold">{c.name}</div>
                  <div className="text-slate-400 break-all">{c.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 1. Live Gmail Read-Only Mailbox & Attachment Scanner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <Mail className="w-5 h-5 text-cyan-400" />
              Live Gmail Mailbox & Attachment Metadata Scanner (Read-Only)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Reads Gmail messages & attachment metadata with permission. Access tokens stay strictly in memory (never written to storage), and secret patterns are redacted.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {gmailNeedsAuth ? (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoggingIn}
                className="inline-flex items-center gap-3 px-4 py-2 rounded-md bg-white hover:bg-slate-100 text-[#1f1f1f] font-medium text-sm border border-[#747775] shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                <svg className="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>{isLoggingIn ? "Signing in..." : "Sign in with Google"}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono text-xs">
                  Connected: {gmailUserEmail ?? "Google User"}
                </span>
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>

        {gmailError && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{gmailError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1">
              Gmail Search Query
            </label>
            <input
              type="text"
              value={gmailQuery}
              onChange={(e) => setGmailQuery(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-xs font-mono"
              placeholder="has:attachment"
            />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1">
              Max Messages (1–50)
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={gmailMaxMessages}
              onChange={(e) => setGmailMaxMessages(Number(e.target.value) || 20)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-xs font-mono"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300 font-mono py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={computeRealBytesSha}
              onChange={(e) => setComputeRealBytesSha(e.target.checked)}
              className="rounded border-slate-600 bg-slate-950"
            />
            <span>Fetch attachment bytes for real WebCrypto SHA-256</span>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleScanGmail}
              disabled={isScanningGmail || gmailNeedsAuth}
              className="w-full px-4 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs font-mono font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isScanningGmail ? "animate-spin" : ""}`}
              />
              {isScanningGmail ? "Scanning Gmail..." : "Scan Gmail Attachments"}
            </button>
          </div>
        </div>

        {gmailScanResult && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono bg-slate-950/70 p-3 rounded-lg border border-slate-800">
              <div className="text-slate-300">
                Profile: <span className="text-cyan-300">{gmailScanResult.profileEmail}</span> · Messages Scanned:{" "}
                <span className="text-emerald-300">{gmailScanResult.scannedMessagesCount}</span> · Attachments:{" "}
                <span className="text-amber-300">{gmailScanResult.attachments.length}</span> · BKK:{" "}
                <span>{gmailScanResult.scannedAtBangkok}</span>
              </div>
              <button
                type="button"
                onClick={handleAppendScannedToManifest}
                className="px-3 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-semibold cursor-pointer"
              >
                + Append to NS-TC-000001 Manifest (Keep Originals)
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-950 text-slate-400">
                  <tr>
                    <th className="p-2.5">Source UTC / BKK (TZM)</th>
                    <th className="p-2.5">Filename</th>
                    <th className="p-2.5">MIME / Size</th>
                    <th className="p-2.5">Hash Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {gmailScanResult.attachments.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-slate-500">
                        No attachments found in matching messages.
                      </td>
                    </tr>
                  ) : (
                    gmailScanResult.attachments.map((att) => (
                      <tr key={att.recordKey} className="hover:bg-slate-800/30">
                        <td className="p-2.5 text-slate-300 whitespace-nowrap">
                          <div>{att.sourceTimestampUtc}</div>
                          <div className="text-cyan-400">{att.sourceTimestampBangkok}</div>
                        </td>
                        <td className="p-2.5 text-slate-200">
                          <div className="font-semibold">{att.filename}</div>
                          <div className="text-slate-500 text-[11px]">
                            from @{att.fromDomain} · {att.subjectSummary}
                          </div>
                        </td>
                        <td className="p-2.5 text-slate-300">
                          <div>{att.mimeType}</div>
                          <div className="text-slate-400">
                            {att.sizeBytes !== null ? `${att.sizeBytes.toLocaleString()} bytes` : "null"}
                          </div>
                        </td>
                        <td className="p-2.5">
                          <div className="text-amber-300">{att.hashStatus}</div>
                          {att.sha256Hex && (
                            <div className="text-emerald-400 break-all text-[10px]">
                              {att.sha256Hex}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 2. Real-Time Mayo Clinic Heart Domain × TZM Live Projection */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <HeartPulse className="w-5 h-5 text-rose-400" />
              Mayo Clinic Heart Domain (`mayoclinic.org`) × Real-Time TZM Projection
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Published cardiac timing benchmarks projected onto PULSAR (`ASIA_BANGKOK_TO_UTC`). Strictly simulation (`SIM=TRUE | PHYS=NOT_CLAIM`).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLiveClockActive((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-mono text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              {liveClockActive ? "Pause Live TZM" : "Resume Live TZM"}
            </button>
            <button
              type="button"
              onClick={handleSnapshotMayoToLedger}
              className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs font-mono font-semibold cursor-pointer"
            >
              + Snapshot Mayo TZM to Ledger
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
            <div className="text-slate-400">Asia/Bangkok (+07:00)</div>
            <div className="text-cyan-300 font-bold text-sm mt-1">
              {mayoTzm.bangkokIso}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
            <div className="text-slate-400">Converted UTC (TZM)</div>
            <div className="text-emerald-300 font-bold text-sm mt-1">
              {mayoTzm.utcIso}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
            <div className="text-slate-400">PULSAR Phase Angle</div>
            <div className="text-amber-300 font-bold text-sm mt-1">
              {mayoTzm.pulsarPhaseDeg.toFixed(3)}° / 360°
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {MAYO_HEART_TIME_METRICS.map((metric, idx) => {
            const row = mayoTzm.rows[idx];
            return (
              <div
                key={metric.id}
                className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-rose-300 font-bold">{metric.id}</span>
                  <span className="text-slate-400">{metric.domain}</span>
                </div>
                <div className="text-sm font-semibold text-slate-100">
                  {metric.label}
                </div>
                <div className="text-xs font-mono text-cyan-300">
                  Published: {metric.publishedRangeLabel}
                </div>
                <div className="text-xs text-slate-400">{metric.clinicalContext}</div>
                {row && (
                  <div className="pt-1 space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-slate-300">
                      <span>TZM Modulo Phase</span>
                      <span>
                        {row.cycleProgressPct}% ({row.projectedElapsedInWindowSec}s)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-400"
                        style={{ width: `${Math.min(100, row.cycleProgressPct)}%` }}
                      />
                    </div>
                  </div>
                )}
                <div className="text-[10px] font-mono text-slate-500">
                  {metric.sourceNote}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Connector Boundary Matrix & Offline GitHub Actions Pin Check */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400" />
            Umbilical Nexus Connector & Organization Boundaries
          </h3>
          <p className="text-xs text-slate-400">
            Explicit epistemic status across requested platforms. External domains lacking active API credentials stay strictly in <span className="text-amber-300 font-mono">HOLD</span> without fabricated metrics.
          </p>
          <div className="space-y-2.5">
            {NEXUS_CONNECTOR_REGISTRY.map((conn) => {
              const badgeColor =
                conn.status === "OAUTH_CLIENT_READY"
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  : conn.status === "WEB_SEARCH_VERIFIED_PUBLIC_METRICS"
                    ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/40"
                    : "bg-amber-500/15 text-amber-300 border-amber-500/40";
              return (
                <div
                  key={conn.id}
                  className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100">
                      {conn.domainName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${badgeColor}`}
                    >
                      {conn.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    Scope: {conn.requestedScopeLabel}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {conn.truthBoundary}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* GitHub Actions Pin Check Deterministic Local Auditor */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-cyan-400" />
            GitHub Actions Pin Check (Local Deterministic SHA Auditor)
          </h3>
          <p className="text-xs text-slate-400">
            Paste workflow YAML from any repository (e.g. Hagfish Org / EkaDo-Ekasit) to verify whether every <code className="text-cyan-300">uses:</code> step is pinned to an immutable 40-char commit SHA.
          </p>
          <textarea
            rows={6}
            value={workflowSnippet}
            onChange={(e) => setWorkflowSnippet(e.target.value)}
            className="w-full p-3 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-xs font-mono"
          />
          <div className="flex flex-wrap gap-3 font-mono text-xs">
            <span className="text-slate-300">
              Total <code className="text-cyan-300">uses:</code> {pinAudit.totalUsesLines}
            </span>
            <span className="text-emerald-300">Pinned (40-hex SHA): {pinAudit.pinnedCount}</span>
            <span className="text-amber-300">Unpinned Mutable Refs: {pinAudit.unpinnedCount}</span>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {pinAudit.findings.map((f) => (
              <div
                key={`${f.lineNumber}-${f.usesValue}`}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono"
              >
                <span className="text-slate-300 truncate">
                  L{f.lineNumber}: {f.usesValue}
                </span>
                <span
                  className={
                    f.pinnedTo40HexSha ? "text-emerald-400 shrink-0" : "text-amber-400 shrink-0"
                  }
                >
                  {f.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Append-Only SHA-256 Chain & Custom Entry Form */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-400" />
          NS-TC-000001 Append-Only Control Plane Ledger (SHA-256 Chain)
        </h3>

        {holdReasons.length > 0 && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-300 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" /> GUARD HOLD TRIGGERED:
            </div>
            {holdReasons.map((r, i) => (
              <div key={i}>• {r}</div>
            ))}
          </div>
        )}

        <form onSubmit={handleManualAppend} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={recordId}
            onChange={(e) => setRecordId(e.target.value)}
            placeholder="UMC-0004"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
          />
          <input
            type="text"
            value={sourceDomain}
            onChange={(e) => setSourceDomain(e.target.value)}
            placeholder="Source domain (e.g. mayoclinic.org / Gmail)"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
          />
          <input
            type="text"
            value={bangkokInput}
            onChange={(e) => setBangkokInput(e.target.value)}
            placeholder="Asia/Bangkok ISO timestamp"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
          />
          <select
            value={eventKind}
            onChange={(e) =>
              setEventKind(e.target.value as UmbilicalNexusEntryPayload["eventKind"])
            }
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
          >
            <option value="MAYO_TZM_SNAPSHOT">MAYO_TZM_SNAPSHOT</option>
            <option value="GMAIL_SCAN_ANCHOR">GMAIL_SCAN_ANCHOR</option>
            <option value="ACTIONS_PIN_AUDIT">ACTIONS_PIN_AUDIT</option>
            <option value="CROSS_DOMAIN_NOTE">CROSS_DOMAIN_NOTE</option>
          </select>
          <select
            value={entryStatus}
            onChange={(e) =>
              setEntryStatus(e.target.value as UmbilicalNexusEntryPayload["status"])
            }
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
          >
            <option value="VERIFIED_LOCAL">VERIFIED_LOCAL</option>
            <option value="HOLD_EXTERNAL_CONNECTOR">HOLD_EXTERNAL_CONNECTOR</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Add Without Erase
          </button>
          <input
            type="text"
            value={summaryText}
            onChange={(e) => setSummaryText(e.target.value)}
            placeholder="Append-only observation or verified cross-domain anchor summary..."
            className="md:col-span-3 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
          />
        </form>

        <div className="space-y-2 max-h-80 overflow-y-auto">
          {[...ledger].reverse().map((entry) => (
            <div
              key={entry.seq}
              className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-cyan-300 font-bold">
                  #{entry.seq} · {entry.payload.recordId} · {entry.payload.eventKind}
                </span>
                <span className="text-slate-400">
                  {entry.payload.timestampBangkok} → {entry.payload.timestampUtc} (Phase{" "}
                  {entry.payload.pulsarPhaseDeg}°)
                </span>
              </div>
              <div className="text-slate-200">{entry.payload.summary}</div>
              <div className="text-[10px] text-slate-500 break-all">
                Source={entry.payload.sourceDomain} | Status={entry.payload.status} | SHA-256={entry.entryHash}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
