import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import {
  appendHazardLedgerEntry,
  assessHazardPayload,
  buildHazardSentinelSe33Frame,
  HAZARD_PRESET_SCENARIOS,
  HAZARD_SENTINEL_GOVERNANCE,
  HazardAssessment,
  HazardAssessmentRun,
  HazardExportSummary,
  HazardLedgerEntry,
  HazardState,
  loadPersistedHazardBundle,
  runAllHazardSelfTests,
  savePersistedHazardBundle,
  summarizeHazardForExport,
  verifyHazardLedger,
} from "../utils/hazardSentinel";

interface HazardSentinelViewProps {
  onSummaryChange?: (summary: HazardExportSummary) => void;
  onEmitFrame?: (frame: SE33FrameData, assessment: HazardAssessment) => void;
  onTriggerKhandhaIntake?: (
    ledger: HazardLedgerEntry[],
    assessment: HazardAssessment,
    label: string
  ) => void;
  onTriggerMasterExport?: () => void;
}

const STATE_STYLES: Record<
  HazardState,
  { badge: string; border: string; bg: string; text: string; label: string }
> = {
  [HazardState.NORMAL]: {
    badge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/50",
    border: "border-emerald-500/40",
    bg: "bg-emerald-950/25",
    text: "text-emerald-300",
    label: "NORMAL (ปกติ)",
  },
  [HazardState.WATCH]: {
    badge: "bg-amber-500/20 text-amber-200 border-amber-400/50",
    border: "border-amber-500/40",
    bg: "bg-amber-950/25",
    text: "text-amber-300",
    label: "WATCH (เฝ้าระวัง)",
  },
  [HazardState.ALERT_REVIEW]: {
    badge: "bg-rose-500/25 text-rose-100 border-rose-400/60",
    border: "border-rose-500/50",
    bg: "bg-rose-950/30",
    text: "text-rose-300",
    label: "ALERT_REVIEW (ตรวจด่วน)",
  },
  [HazardState.UNKNOWN]: {
    badge: "bg-slate-600/30 text-slate-200 border-slate-400/50",
    border: "border-slate-500/40",
    bg: "bg-slate-900/60",
    text: "text-slate-200",
    label: "UNKNOWN (Fail-Closed)",
  },
};

export const HazardSentinelView: React.FC<HazardSentinelViewProps> = ({
  onSummaryChange,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
}) => {
  const initialBundle = useRef(loadPersistedHazardBundle());
  const defaultPayloadText = useMemo(() => {
    const preset = HAZARD_PRESET_SCENARIOS[0];
    return JSON.stringify(preset.buildPayload(new Date().toISOString()), null, 2);
  }, []);

  const [payloadText, setPayloadText] = useState<string>(defaultPayloadText);
  const [activePresetId, setActivePresetId] = useState<string>("normal");
  const [usePinnedNow, setUsePinnedNow] = useState<boolean>(false);
  const [pinnedNowIso, setPinnedNowIso] = useState<string>(() =>
    new Date().toISOString()
  );

  const [lastAssessment, setLastAssessment] = useState<HazardAssessment>(
    () =>
      initialBundle.current.lastAssessment ??
      assessHazardPayload(HAZARD_PRESET_SCENARIOS[0].buildPayload(new Date().toISOString()))
  );
  const [history, setHistory] = useState<HazardAssessmentRun[]>(
    () => initialBundle.current.history
  );
  const [ledger, setLedger] = useState<HazardLedgerEntry[]>(
    () => initialBundle.current.ledger
  );
  const [totalAssessments, setTotalAssessments] = useState<number>(
    () => initialBundle.current.totalAssessments
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllHazardSelfTests()
  );

  const ledgerCheck = useMemo(() => verifyHazardLedger(ledger), [ledger]);
  const currentMaxAge = useMemo(() => {
    try {
      const parsed = JSON.parse(payloadText) as { max_age_seconds?: unknown };
      return typeof parsed?.max_age_seconds === "number"
        ? parsed.max_age_seconds
        : HAZARD_SENTINEL_GOVERNANCE.defaultMaxAgeSeconds;
    } catch {
      return HAZARD_SENTINEL_GOVERNANCE.defaultMaxAgeSeconds;
    }
  }, [payloadText]);

  useEffect(() => {
    const summary = summarizeHazardForExport(
      lastAssessment,
      ledger,
      totalAssessments
    );
    savePersistedHazardBundle({
      lastAssessment,
      history,
      ledger,
      totalAssessments,
      summary,
    });
    onSummaryChange?.(summary);
  }, [lastAssessment, history, ledger, totalAssessments, onSummaryChange]);

  const recordRun = (
    assessment: HazardAssessment,
    label: string,
    category: HazardLedgerEntry["category"],
    obsCount: number,
    maxAge: number
  ) => {
    const ts = new Date().toISOString();
    const run: HazardAssessmentRun = {
      id: `HS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestampIso: ts,
      label,
      maxAgeSeconds: maxAge,
      observationsCount: obsCount,
      assessment,
    };
    setLastAssessment(assessment);
    setHistory((prev) => [run, ...prev].slice(0, 30));
    setTotalAssessments((prev) => prev + 1);
    setLedger((prev) => {
      const next = appendHazardLedgerEntry(prev, {
        category,
        targetRef: assessment.hazard,
        dedupKey: `HS:${category}:${run.id}`,
        summary: `${label} -> ${assessment.state} (${assessment.reason})`,
        timestampIso: ts,
      });
      return next.ledger;
    });
  };

  const handleEvaluatePayload = () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(payloadText);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const failAssessment: HazardAssessment = {
        state: HazardState.UNKNOWN,
        hazard: "unspecified",
        reason: `invalid payload: JSON syntax error (${msg})`,
        evidence: [],
        mode: "SIM_ONLY",
        requires_human_review: true,
      };
      recordRun(failAssessment, "JSON_ERROR", "HS_PAYLOAD", 0, currentMaxAge);
      toast.warning("Fail-Closed → UNKNOWN", {
        description: "รูปแบบ JSON ไม่ถูกต้อง ระบบไม่ดำเนินการใดๆ ภายนอก",
      });
      return;
    }

    const obsCount =
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      Array.isArray((parsed as { observations?: unknown }).observations)
        ? (parsed as { observations: unknown[] }).observations.length
        : 0;

    const result = assessHazardPayload(parsed, {
      now: usePinnedNow ? pinnedNowIso : undefined,
    });
    recordRun(result, "PAYLOAD_EVAL", "HS_PAYLOAD", obsCount, currentMaxAge);
    if (result.state === HazardState.ALERT_REVIEW) {
      toast.error("ALERT_REVIEW — ต้องให้มนุษย์ตรวจสอบด่วน", {
        description: result.reason,
      });
    } else if (result.state === HazardState.UNKNOWN) {
      toast.warning("UNKNOWN (Fail-Closed)", { description: result.reason });
    } else {
      toast.success(`ประเมินสำเร็จ: ${result.state}`, {
        description: result.reason,
      });
    }
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = HAZARD_PRESET_SCENARIOS.find((p) => p.id === presetId);
    if (!preset) return;
    const nowIso = new Date().toISOString();
    const payload = preset.buildPayload(nowIso);
    setActivePresetId(preset.id);
    setPinnedNowIso(nowIso);
    setUsePinnedNow(false);
    setPayloadText(JSON.stringify(payload, null, 2));
    const result = assessHazardPayload(payload, { now: nowIso });
    recordRun(
      result,
      `PRESET:${preset.id.toUpperCase()}`,
      "HS_PRESET",
      payload.observations.length,
      payload.max_age_seconds
    );
  };

  const handleEmitFrame = () => {
    const seqId = BigInt(Math.floor(Date.now() % 1000000));
    const { frame } = buildHazardSentinelSe33Frame(lastAssessment, seqId);
    onEmitFrame?.(frame, lastAssessment);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(lastAssessment, null, 2)], {
      type: "application/json;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hazard_sentinel_${lastAssessment.state.toLowerCase()}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("ดาวน์โหลดผลการประเมิน JSON แล้ว");
  };

  const handleRunSelfTests = () => {
    const report = runAllHazardSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(`Self-Tests ผ่านทั้งหมด ${report.passedCount}/${report.totalCount}`);
    } else {
      toast.error(`Self-Tests ผ่าน ${report.passedCount}/${report.totalCount}`);
    }
  };

  const st = STATE_STYLES[lastAssessment.state];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-rose-500/30 bg-gradient-to-br from-slate-900/90 via-slate-900/80 to-rose-950/30 p-5 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-400/40">
                MODULE 61 • FAIL-CLOSED HAZARD SENTINEL
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200 border border-cyan-400/40">
                MODE: SIM_ONLY
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/40 flex items-center gap-1">
                <Lock className="w-3 h-3" /> HUMAN REVIEW REQUIRED
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-300" />
              ระบบประเมินสัญญาณภัยพิบัติแบบอนุรักษ์นิยม (Fail-Closed)
            </h2>
            <p className="text-xs text-slate-400 max-w-3xl">
              ตรวจสอบความครบถ้วน ความสดใหม่ (max_age_seconds), เขตเวลา UTC, ค่าจำกัดแบบ finite,
              ลำดับเกณฑ์ watch &lt; alert และความสอดคล้องของเซนเซอร์ทั้งหมด — หากข้อมูลขัดแย้งหรือไม่สมบูรณ์จะตัดเข้าสู่{" "}
              <span className="text-slate-200 font-semibold">UNKNOWN</span> ทันที และไม่สั่งการระบบภายนอกอัตโนมัติ
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleEvaluatePayload}
              className="px-3.5 py-2 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Play className="w-3.5 h-3.5" /> ประเมิน Payload
            </button>
            <button
              onClick={handleEmitFrame}
              className="px-3 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Terminal className="w-3.5 h-3.5" /> Emit S.E.33
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  ledger,
                  lastAssessment,
                  `PRESET_${activePresetId.toUpperCase()}`
                )
              }
              className="px-3 py-2 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-violet-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <ClipboardCheck className="w-3.5 h-3.5" /> Khandha Intake
            </button>
            <button
              onClick={handleDownloadJson}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" /> JSON
            </button>
            {onTriggerMasterExport && (
              <button
                onClick={onTriggerMasterExport}
                className="px-3 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Download className="w-3.5 h-3.5" /> Master Export
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-xl border ${st.border} ${st.bg} p-4`}>
          <div className="text-[11px] font-mono text-slate-400">ASSESSMENT STATE</div>
          <div className={`mt-1 text-lg font-bold ${st.text}`}>{st.label}</div>
          <div className="mt-1 text-[11px] text-slate-400 truncate">
            {lastAssessment.mode} • Review={String(lastAssessment.requires_human_review)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-4">
          <div className="text-[11px] font-mono text-slate-400">HAZARD STREAM</div>
          <div className="mt-1 text-lg font-bold text-slate-100 font-mono truncate">
            {lastAssessment.hazard}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Evidence rows: {lastAssessment.evidence.length}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-4">
          <div className="text-[11px] font-mono text-slate-400">FRESHNESS POLICY</div>
          <div className="mt-1 text-lg font-bold text-cyan-300 font-mono">
            {currentMaxAge}s max
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Future skew limit: +{HAZARD_SENTINEL_GOVERNANCE.maxFutureSkewSeconds}s
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-4">
          <div className="text-[11px] font-mono text-slate-400">SHA-256 LEDGER</div>
          <div className="mt-1 text-lg font-bold flex items-center gap-1.5">
            {ledgerCheck.valid ? (
              <span className="text-emerald-300 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" /> VALID
              </span>
            ) : (
              <span className="text-rose-300 flex items-center gap-1">
                <XCircle className="w-4 h-4" /> BROKEN
              </span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono">
            {ledger.length} entries • {totalAssessments} runs
          </div>
        </div>
      </div>

      {/* Preset Scenario Selector */}
      <div className="rounded-xl border border-slate-700/70 bg-slate-900/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="text-xs font-mono font-semibold text-slate-300">
            SCENARIO PRESETS (ทดสอบสถานการณ์ตัวอย่าง)
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            No external triggers • Strict single-hazard validation
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {HAZARD_PRESET_SCENARIOS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => handleSelectPreset(preset.id)}
              title={preset.description}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                activePresetId === preset.id
                  ? "bg-rose-500/25 border-rose-400/60 text-rose-100"
                  : "bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Workspace: Payload Editor & Assessment Output */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-mono font-semibold text-slate-200">
              JSON PAYLOAD EDITOR (`assessHazardPayload`)
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={usePinnedNow}
                onChange={(e) => {
                  setUsePinnedNow(e.target.checked);
                  if (e.target.checked) setPinnedNowIso(new Date().toISOString());
                }}
                className="accent-rose-400"
              />
              ตรึงเวลาอ้างอิง (UTC):{" "}
              <span className="font-mono text-cyan-300">
                {usePinnedNow ? pinnedNowIso : "LIVE NOW"}
              </span>
            </label>
          </div>
          <textarea
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            rows={15}
            spellCheck={false}
            className="w-full rounded-lg bg-slate-950/90 border border-slate-700/80 p-3 text-xs font-mono text-emerald-200 focus:outline-none focus:border-rose-400/70 resize-y"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>
              ฟิลด์บังคับ: sensor_id, hazard, value, unit, observed_at (ต้องมี TZ),
              threshold_watch, threshold_alert
            </span>
            <button
              onClick={handleEvaluatePayload}
              className="px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 font-semibold cursor-pointer"
            >
              ตรวจสอบและประเมิน
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-mono font-semibold text-slate-200">
              ASSESSMENT OUTPUT &amp; EVIDENCE
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono border ${st.badge}`}
            >
              {lastAssessment.state}
            </span>
          </div>

          <div className={`rounded-lg border ${st.border} ${st.bg} p-3 space-y-1`}>
            <div className="text-[11px] font-mono text-slate-400">REASON</div>
            <div className="text-sm font-semibold text-slate-100">
              {lastAssessment.reason}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-mono text-slate-400">
              EVIDENCE ({lastAssessment.evidence.length})
            </div>
            {lastAssessment.evidence.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-700 p-3 text-xs text-slate-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                ไม่มีหลักฐานที่ผ่านเกณฑ์ความถูกต้อง (Fail-Closed)
              </div>
            ) : (
              <ul className="space-y-1.5">
                {lastAssessment.evidence.map((line, idx) => (
                  <li
                    key={`${idx}-${line}`}
                    className="rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-xs font-mono text-slate-200"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-1.5 mt-auto">
            <div className="text-[11px] font-mono text-slate-400">
              SERIALIZED JSON (`to_dict()`)
            </div>
            <pre className="rounded-lg border border-slate-700/70 bg-slate-950/90 p-3 text-[11px] font-mono text-cyan-200 overflow-x-auto max-h-48">
              {JSON.stringify(lastAssessment, null, 2)}
            </pre>
          </div>
        </div>
      </div>

      {/* Self-Tests & Recent History */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-mono font-semibold text-slate-200">
              FAIL-CLOSED SELF-TESTS ({selfTestReport.passedCount}/
              {selfTestReport.totalCount})
            </div>
            <button
              onClick={handleRunSelfTests}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> รันซ้ำ
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {selfTestReport.results.map((t) => (
              <div
                key={t.id}
                className={`rounded-lg border p-2.5 text-xs ${
                  t.passed
                    ? "border-emerald-500/30 bg-emerald-950/20"
                    : "border-rose-500/40 bg-rose-950/25"
                }`}
              >
                <div className="flex items-center justify-between font-mono font-semibold">
                  <span className="text-slate-100">{t.id}</span>
                  {t.passed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-400" />
                  )}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">{t.name}</div>
                <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                  {t.detail}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-mono font-semibold text-slate-200">
              AUDIT LEDGER (APPEND-ONLY SHA-256)
            </div>
            <span className="text-[10px] font-mono text-slate-400">
              HEAD: {ledgerCheck.headHash.slice(0, 14)}…
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {[...ledger].reverse().slice(0, 12).map((entry) => (
              <div
                key={entry.entryHash}
                className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px]"
              >
                <div className="flex items-center justify-between font-mono">
                  <span className="text-cyan-300">
                    #{entry.index} • {entry.category}
                  </span>
                  <span className="text-slate-500">
                    {entry.entryHash.slice(0, 12)}…
                  </span>
                </div>
                <div className="text-slate-300 mt-0.5 truncate">{entry.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
