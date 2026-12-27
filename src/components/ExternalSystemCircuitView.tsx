import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  Download,
  Globe2,
  Mail,
  Network,
  PlusCircle,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  googleSignInForGmail,
  initGmailAuth,
  logoutGmail,
} from "../services/gmailOAuthService";
import {
  appendExternalCircuitEntry,
  buildOutboundDryRunEnvelope,
  checkOutboundPayloadGuard,
  EXTERNAL_CIRCUIT_CONNECTORS,
  EXTERNAL_CIRCUIT_GOVERNANCE,
  ExternalCircuitExportSummary,
  ExternalCircuitLedgerEntry,
  ExternalCircuitTabLink,
  ExternalConnectorState,
  loadPersistedExternalCircuitBundle,
  runAllExternalCircuitSelfTests,
  runOfflineWorkflowAudit,
  SAMPLE_WORKFLOW_YAML,
  savePersistedExternalCircuitBundle,
  summarizeExternalCircuitForExport,
  verifyExternalCircuitLedger,
} from "../utils/externalSystemCircuit";

interface ExternalSystemCircuitViewProps {
  onSummaryChange?: (summary: ExternalCircuitExportSummary) => void;
  onEmitExternalFrame?: (ledger: ExternalCircuitLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: ExternalCircuitLedgerEntry[],
    label: string
  ) => void;
  onNavigateTab?: (tab: ExternalCircuitTabLink) => void;
}

function getStateBadge(state: ExternalConnectorState): {
  label: string;
  cls: string;
  stroke: string;
} {
  switch (state) {
    case "OAUTH_CLIENT_READY":
      return {
        label: "OAUTH_READY",
        cls: "bg-emerald-500/20 text-emerald-200 border-emerald-400/50",
        stroke: "#34d399",
      };
    case "PUBLIC_REF_ONLY":
      return {
        label: "PUBLIC_REF",
        cls: "bg-sky-500/20 text-sky-200 border-sky-400/50",
        stroke: "#38bdf8",
      };
    case "HOLD_NO_TOKEN":
    case "HOLD_NO_CONNECTOR":
      return {
        label: "HOLD_NO_TOKEN",
        cls: "bg-amber-500/20 text-amber-200 border-amber-400/50",
        stroke: "#fbbf24",
      };
    case "HARDWARE_DISCONNECTED":
      return {
        label: "HW_OFFLINE",
        cls: "bg-slate-800 text-slate-300 border-slate-600",
        stroke: "#64748b",
      };
  }
}

export const ExternalSystemCircuitView: React.FC<ExternalSystemCircuitViewProps> = ({
  onSummaryChange,
  onEmitExternalFrame,
  onTriggerKhandhaIntake,
  onNavigateTab,
}) => {
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);
  const [gmailConnected, setGmailConnected] = useState<boolean>(false);
  const [gmailBusy, setGmailBusy] = useState<boolean>(false);

  const [workflowYaml, setWorkflowYaml] = useState<string>(SAMPLE_WORKFLOW_YAML);
  const [guardProbeText, setGuardProbeText] = useState<string>("");
  const [noteInput, setNoteInput] = useState<string>("");

  const [ledger, setLedger] = useState<ExternalCircuitLedgerEntry[]>(
    () => loadPersistedExternalCircuitBundle().ledger
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllExternalCircuitSelfTests()
  );

  useEffect(() => {
    const unsub = initGmailAuth(
      (user) => {
        setGmailConnected(true);
        setGmailEmail(user.email ?? "Google User");
      },
      () => {
        setGmailConnected(false);
        setGmailEmail(null);
      }
    );
    return () => unsub();
  }, []);

  const envelopePack = useMemo(
    () => buildOutboundDryRunEnvelope("2026-12-20T08:25:00.000Z"),
    []
  );
  const workflowAudit = useMemo(
    () => runOfflineWorkflowAudit(workflowYaml),
    [workflowYaml]
  );
  const guardCheck = useMemo(
    () => checkOutboundPayloadGuard(guardProbeText || envelopePack.jsonText),
    [guardProbeText, envelopePack.jsonText]
  );
  const verify = useMemo(() => verifyExternalCircuitLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeExternalCircuitForExport(ledger),
    [ledger]
  );

  useEffect(() => {
    savePersistedExternalCircuitBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  const handleConnectGmail = async () => {
    setGmailBusy(true);
    try {
      const res = await googleSignInForGmail();
      if (res?.user) {
        setGmailConnected(true);
        setGmailEmail(res.user.email ?? "Google User");
        const appended = appendExternalCircuitEntry(ledger, {
          category: "OAUTH_EVENT",
          targetRef: "EXT-GMAIL",
          dedupKey: `EXT_GMAIL:SIGNIN:${new Date().toISOString().slice(0, 16)}`,
          summary: `Gmail read-only OAuth connected for ${res.user.email ?? "user"} (in-memory token only)`,
        });
        if (appended.appended) setLedger(appended.ledger);
        toast.success("เชื่อมต่อ Gmail (Read-Only) สำเร็จแล้ว");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "OAuth sign-in cancelled or failed";
      toast.error("ไม่สามารถเชื่อมต่อ Gmail ได้", { description: msg });
    } finally {
      setGmailBusy(false);
    }
  };

  const handleDisconnectGmail = async () => {
    setGmailBusy(true);
    try {
      await logoutGmail();
      setGmailConnected(false);
      setGmailEmail(null);
      toast.info("ยกเลิกเซสชัน Gmail ชั่วคราวในหน่วยความจำแล้ว");
    } finally {
      setGmailBusy(false);
    }
  };

  const handleCopyEnvelope = async () => {
    if (!envelopePack.safeToExport) {
      toast.error("Secret Guard บล็อกการคัดลอกเนื่องจากตรวจพบรูปแบบข้อมูลลับ");
      return;
    }
    try {
      await navigator.clipboard.writeText(envelopePack.jsonText);
      toast.success("คัดลอก Dry-Run Envelope (JSON) เรียบร้อยแล้ว");
    } catch {
      toast.error("ไม่สามารถคัดลอกลงคลิปบอร์ดได้");
    }
  };

  const handleDownloadEnvelope = () => {
    if (!envelopePack.safeToExport) {
      toast.error("Secret Guard บล็อกการดาวน์โหลด");
      return;
    }
    const blob = new Blob([envelopePack.jsonText], {
      type: "application/json;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ekadonis_external_dryrun_${envelopePack.envelope.envelopeId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    const res = appendExternalCircuitEntry(ledger, {
      category: "ENVELOPE_EXPORT",
      targetRef: envelopePack.envelope.envelopeId,
      dedupKey: `EXT_ENV:${envelopePack.envelope.envelopeId}`,
      summary: `Exported dry-run outbound envelope ${envelopePack.envelope.envelopeId} (DRY_RUN_ONLY=TRUE)`,
    });
    if (res.appended) setLedger(res.ledger);
    toast.success("ดาวน์โหลด Dry-Run Envelope สำเร็จ");
  };

  const handleRunSelfTests = () => {
    const res = runAllExternalCircuitSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(`ชุดทดสอบผ่าน ${res.passedCount}/${res.totalChecks}`);
    } else {
      toast.error(`ชุดทดสอบไม่ผ่านบางรายการ (${res.passedCount}/${res.totalChecks})`);
    }
  };

  const handleCommitNote = () => {
    const label = noteInput.trim();
    if (!label) {
      const res = appendExternalCircuitEntry(ledger, {
        category: "PIN_AUDIT",
        targetRef: "EXT-GITHUB",
        dedupKey: `PIN_AUDIT:${workflowAudit.totalUsesLines}:${workflowAudit.pinnedCount}:${workflowAudit.unpinnedCount}`,
        summary: `Offline Actions Pin Check: ${workflowAudit.pinnedCount}/${workflowAudit.totalUsesLines} pinned to 40-hex SHA`,
      });
      if (res.duplicateBlocked) {
        toast.warning("ป้องกันรายการซ้ำ: ผลตรวจ Actions Pin Check นี้บันทึกไว้แล้ว");
        return;
      }
      setLedger(res.ledger);
      toast.success("บันทึกผลตรวจ GitHub Actions Pin Check ลงบัญชี SHA-256 แล้ว");
      return;
    }
    const check = checkOutboundPayloadGuard(label);
    if (!check.safe) {
      toast.error("Secret Guard บล็อกข้อความนี้เนื่องจากพบรูปแบบข้อมูลลับ");
      return;
    }
    const res = appendExternalCircuitEntry(ledger, {
      category: "NOTE",
      targetRef: "EXT-GATEWAY-AIRLOCK",
      dedupKey: `EXT_NOTE:${label.toLowerCase().slice(0, 48)}`,
      summary: label,
    });
    if (res.duplicateBlocked) {
      toast.warning("ป้องกันรายการซ้ำ: บันทึกนี้มีอยู่แล้ว");
      return;
    }
    setLedger(res.ledger);
    setNoteInput("");
    toast.success("บันทึกหมายเหตุลงบัญชี SHA-256 แล้ว");
  };

  return (
    <div className="space-y-6">
      {/* Header & Truth-Boundary Governance */}
      <section className="rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/40 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                MODULE 48 · EXTERNAL SYSTEM CIRCUIT GATEWAY
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                READ_ONLY_FIRST · OWNER_APPROVAL=REQUIRED
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/40">
                DRY_RUN_ENVELOPE_ONLY=TRUE
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-600">
                NO_FAKE_CONNECTIONS=TRUE
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Globe2 className="w-6 h-6 text-emerald-400" />
              ประตูเชื่อมต่อวงจรระบบภายนอก (External Airlock Gateway)
            </h2>
            <p className="text-sm text-slate-300 max-w-4xl">
              เชื่อมต่อวงจรภายใน (<strong className="text-cyan-300">M45 · M46 · M47</strong>) เข้ากับจุดเชื่อมภายนอก 7 ช่องทางอย่างซื่อสัตย์:
              รองรับ <strong className="text-emerald-300">Gmail OAuth แบบอ่านอย่างเดียวจริง</strong>, ตัวตรวจ <strong className="text-amber-300">GitHub Actions SHA-Pinning แบบออฟไลน์</strong>,
              ด่านกันข้อมูลลับรั่วไหล (<strong className="text-rose-300">Secret Guard</strong>) และซองข้อมูล Dry-Run JSON โดยไม่ปลอมสถานะการเชื่อมต่อที่ยังไม่มี Token
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onEmitExternalFrame?.(ledger)}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-indigo-500/20 text-indigo-200 border border-indigo-400/50 hover:bg-indigo-500/30 transition cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" /> Emit S.E.33
            </button>
            <button
              onClick={() => onTriggerKhandhaIntake?.(ledger, "EXT_GATEWAY_CHECK")}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-amber-500/20 text-amber-200 border border-amber-400/50 hover:bg-amber-500/30 transition cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Khandha Intake
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">CONNECTOR SLOTS</div>
            <div className="mt-1 text-lg font-bold text-slate-100 font-mono">
              {exportSummary.totalConnectors}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">OAUTH READY</div>
            <div className="mt-1 text-lg font-bold text-emerald-300 font-mono">
              {exportSummary.oauthReadyCount}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">PUBLIC REF</div>
            <div className="mt-1 text-lg font-bold text-sky-300 font-mono">
              {exportSummary.publicRefCount}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">HOLD / OFFLINE</div>
            <div className="mt-1 text-lg font-bold text-amber-300 font-mono">
              {exportSummary.holdOrDisconnectedCount}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">HARDWARE</div>
            <div className="mt-1 text-sm font-bold text-slate-300 font-mono">
              {EXTERNAL_CIRCUIT_GOVERNANCE.hardwareConnected ? "ONLINE" : "DISCONNECTED"}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">SECRET GUARD</div>
            <div
              className={`mt-1 text-sm font-bold font-mono ${
                guardCheck.safe ? "text-emerald-300" : "text-rose-400"
              }`}
            >
              {guardCheck.safe ? "CLEAN (0)" : `BLOCK (${guardCheck.findings.length})`}
            </div>
          </div>
        </div>
      </section>

      {/* Self-Test Strip */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span
            className={`px-2 py-0.5 rounded font-bold ${
              selfTestReport.allPassed
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                : "bg-rose-500/20 text-rose-300 border border-rose-400/40"
            }`}
          >
            SELFTEST: {selfTestReport.passedCount}/{selfTestReport.totalChecks}
          </span>
          {selfTestReport.checks.map((c) => (
            <span
              key={c.id}
              title={c.detail}
              className="px-2 py-0.5 rounded border bg-slate-950 text-emerald-300 border-emerald-500/30 flex items-center gap-1"
            >
              <CheckCircle2 className="w-3 h-3" />
              {c.id}
            </span>
          ))}
        </div>
        <button
          onClick={handleRunSelfTests}
          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-mono cursor-pointer"
        >
          Re-run Self-Tests
        </button>
      </section>

      {/* External Airlock Boundary SVG */}
      <section className="rounded-2xl border border-slate-800 bg-slate-950/90 p-5 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Network className="w-4 h-4 text-emerald-400" />
            ผังการเชื่อมวงจรภายใน → Airlock Security Gate → ระบบภายนอก 7 ช่องทาง
          </h3>
          <span className="text-[11px] font-mono text-slate-400">
            ENVELOPE: {envelopePack.envelope.envelopeId}
          </span>
        </div>

        <div className="overflow-x-auto">
          <svg viewBox="0 0 980 310" className="w-full min-w-[760px] h-auto">
            {/* Internal Core Column */}
            <g className="cursor-pointer" onClick={() => onNavigateTab?.("system_circuit_bus")}>
              <rect x="20" y="34" width="210" height="68" rx="12" fill="#0f172a" stroke="#22d3ee" strokeWidth="2" />
              <text x="125" y="61" textAnchor="middle" fill="#67e8f9" fontSize="11" fontFamily="monospace" fontWeight="bold">M45 · SYSTEM CIRCUIT BUS</text>
              <text x="125" y="81" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="monospace">6 Nodes · BUS_A ≠ BUS_B</text>
            </g>
            <g className="cursor-pointer" onClick={() => onNavigateTab?.("self_improvement_loop")}>
              <rect x="20" y="122" width="210" height="68" rx="12" fill="#0f172a" stroke="#a78bfa" strokeWidth="2" />
              <text x="125" y="149" textAnchor="middle" fill="#c4b5fd" fontSize="11" fontFamily="monospace" fontWeight="bold">M46 · SELF-IMPROVEMENT</text>
              <text x="125" y="169" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="monospace">BUS_A Only · BUS_B Locked</text>
            </g>
            <g className="cursor-pointer" onClick={() => onNavigateTab?.("stella_self_discovery")}>
              <rect x="20" y="210" width="210" height="68" rx="12" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
              <text x="125" y="237" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontFamily="monospace" fontWeight="bold">M47 · STELLA DISCOVERY</text>
              <text x="125" y="257" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="monospace">7 Mods · 13 Edges · 0 Miss</text>
            </g>

            {/* Lines Internal -> Airlock */}
            <line x1="230" y1="68" x2="340" y2="155" stroke="#22d3ee" strokeWidth="2" />
            <line x1="230" y1="156" x2="340" y2="156" stroke="#a78bfa" strokeWidth="2" />
            <line x1="230" y1="244" x2="340" y2="157" stroke="#38bdf8" strokeWidth="2" />

            {/* Airlock Gate */}
            <rect x="340" y="88" width="220" height="136" rx="16" fill="rgba(16, 185, 129, 0.08)" stroke="#34d399" strokeWidth="2.5" />
            <text x="450" y="122" textAnchor="middle" fill="#6ee7b7" fontSize="12" fontFamily="monospace" fontWeight="bold">
              EXTERNAL AIRLOCK
            </text>
            <text x="450" y="144" textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontFamily="monospace">
              SECRET GUARD: ACTIVE
            </text>
            <text x="450" y="164" textAnchor="middle" fill="#fde68a" fontSize="10.5" fontFamily="monospace">
              OWNER_APPROVAL=REQUIRED
            </text>
            <text x="450" y="184" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
              DRY_RUN_ONLY · NO_AUTO_MERGE
            </text>
            <text x="450" y="204" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
              NO_AUTO_DEPLOY
            </text>

            {/* Lines Airlock -> 7 External Connectors */}
            {EXTERNAL_CIRCUIT_CONNECTORS.map((conn, idx) => {
              const y = 24 + idx * 40;
              const badge = getStateBadge(conn.state);
              return (
                <g
                  key={conn.id}
                  className="cursor-pointer"
                  onClick={() => conn.targetTab && onNavigateTab?.(conn.targetTab)}
                >
                  <line
                    x1="560"
                    y1="156"
                    x2="660"
                    y2={y + 15}
                    stroke={badge.stroke}
                    strokeWidth="1.8"
                    strokeDasharray={conn.state === "OAUTH_CLIENT_READY" ? undefined : "4 3"}
                  />
                  <rect
                    x="660"
                    y={y}
                    width="300"
                    height="30"
                    rx="8"
                    fill="#0f172a"
                    stroke={badge.stroke}
                    strokeWidth="1.5"
                  />
                  <text x="674" y={y + 19} fill="#e2e8f0" fontSize="10" fontFamily="monospace">
                    {conn.label}
                  </text>
                  <text x="950" y={y + 19} textAnchor="end" fill={badge.stroke} fontSize="9" fontFamily="monospace" fontWeight="bold">
                    {badge.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Real Gmail OAuth Card + Offline GitHub Actions Pin Check */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Real Gmail OAuth Read-Only Card */}
        <section className="rounded-2xl border border-emerald-500/30 bg-slate-900/75 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-emerald-200 flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-400" />
              Gmail API (OAuth Client จริง · gmail.readonly)
            </h3>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                gmailConnected
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
                  : "bg-slate-800 text-slate-300 border-slate-600"
              }`}
            >
              {gmailConnected ? "SIGNED_IN" : "READY_NOT_SIGNED_IN"}
            </span>
          </div>
          <p className="text-xs text-slate-300">
            เชื่อมต่อผ่าน Firebase Google Sign-In ฝั่งไคลเอนต์จริง เก็บ Access Token ในหน่วยความจำชั่วคราวเท่านั้น (ไม่เก็บลง localStorage และไม่อนุญาตแก้ไขอีเมล)
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {!gmailConnected ? (
              <button
                onClick={handleConnectGmail}
                disabled={gmailBusy}
                className="px-3 py-2 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-100 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {gmailBusy ? "กำลังเชื่อมต่อ..." : "เชื่อมต่อ Google / Gmail (Read-Only)"}
              </button>
            ) : (
              <>
                <span className="text-xs font-mono text-emerald-300">
                  {gmailEmail}
                </span>
                <button
                  onClick={handleDisconnectGmail}
                  disabled={gmailBusy}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs cursor-pointer"
                >
                  ออกจากระบบ
                </button>
              </>
            )}
            <button
              onClick={() => onNavigateTab?.("umbilical_nexus")}
              className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-cyan-200 text-xs cursor-pointer"
            >
              เปิดหน้าสแกนไฟล์แนบ (Umbilical Nexus) →
            </button>
          </div>

          {/* Connector Truth Table */}
          <div className="space-y-1.5 pt-2 border-t border-slate-800">
            {EXTERNAL_CIRCUIT_CONNECTORS.map((c) => {
              const badge = getStateBadge(c.state);
              return (
                <div
                  key={c.id}
                  className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-slate-200">{c.id} · {c.label}</div>
                    <div className="text-slate-400 text-[10px]">{c.truthBoundaryTh}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded border font-mono text-[10px] shrink-0 ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Offline GitHub Actions Pin Check + Secret Guard */}
        <section className="rounded-2xl border border-amber-500/30 bg-slate-900/75 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-amber-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              GitHub Actions SHA-Pinning Auditor (Offline)
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
              {workflowAudit.pinnedCount}/{workflowAudit.totalUsesLines} PINNED
            </span>
          </div>

          <textarea
            value={workflowYaml}
            onChange={(e) => setWorkflowYaml(e.target.value)}
            rows={5}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 p-2.5 text-[11px] font-mono text-slate-200"
          />

          <div className="space-y-1 text-[11px] font-mono">
            {workflowAudit.findings.map((f, i) => (
              <div
                key={i}
                className={`px-2.5 py-1 rounded border flex items-center justify-between ${
                  f.pinnedTo40HexSha
                    ? "bg-emerald-950/30 border-emerald-500/30 text-emerald-200"
                    : "bg-amber-950/30 border-amber-500/30 text-amber-200"
                }`}
              >
                <span className="truncate">L{f.lineNumber}: {f.usesValue}</span>
                <span>{f.status}</span>
              </div>
            ))}
          </div>

          {/* Outbound Dry-Run Envelope + Secret Leak Test */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-sky-300">
                DRY-RUN OUTBOUND ENVELOPE ({envelopePack.envelope.envelopeId})
              </span>
              <div className="flex gap-2">
                <button
                  onClick={handleCopyEnvelope}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-mono text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <Clipboard className="w-3 h-3" /> Copy
                </button>
                <button
                  onClick={handleDownloadEnvelope}
                  className="px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[11px] font-mono text-sky-200 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" /> Download JSON
                </button>
              </div>
            </div>
            <pre className="rounded-lg bg-slate-950 border border-slate-800 p-2.5 text-[10px] font-mono text-slate-300 max-h-40 overflow-auto">
              {envelopePack.jsonText}
            </pre>

            <input
              type="text"
              value={guardProbeText}
              onChange={(e) => setGuardProbeText(e.target.value)}
              placeholder="ทดสอบ Secret Guard (เช่นพิมพ์ API_KEY=test เพื่อดูการบล็อก)..."
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            {!guardCheck.safe && (
              <div className="rounded-lg bg-rose-950/40 border border-rose-500/40 p-2 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{guardCheck.findings.join(" | ")}</span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Append-Only SHA-256 Gateway Audit Ledger */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              บัญชีตรวจสอบ External Gateway SHA-256 (Append-Only)
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              ENTRIES={ledger.length} · CHAIN_VALID={String(verify.valid).toUpperCase()} · HEAD={verify.headHash.slice(0, 16)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="เพิ่มบันทึก (หรือเว้นว่างเพื่อบันทึกผล Pin Check)..."
              className="w-64 sm:w-80 rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <button
              onClick={handleCommitNote}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" /> บันทึก SHA-256
            </button>
          </div>
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {[...ledger].reverse().map((entry) => (
            <div
              key={entry.hash}
              className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono flex flex-wrap items-center justify-between gap-2"
            >
              <div className="space-y-0.5">
                <div className="text-slate-200">
                  <span className="text-emerald-400">#{entry.index}</span>{" "}
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                    {entry.category}
                  </span>{" "}
                  <span>{entry.summary}</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  {entry.timestampIso} · KEY={entry.dedupKey}
                </div>
              </div>
              <div className="text-[10px] text-emerald-300">
                SHA256:{entry.hash.slice(0, 12)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
