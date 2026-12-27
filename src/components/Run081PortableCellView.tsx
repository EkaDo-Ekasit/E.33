import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Database,
  FileCheck2,
  GitPullRequest,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendRun081LedgerEntry,
  computeNatsDiversitySandbox,
  evaluateRun081ActionGate,
  exportRun081PortableCell,
  loadRun081Ledger,
  RUN081_CANONICAL_NULL_METRICS,
  RUN081_MODULES,
  RUN081_SPEC,
  Run081ExportSummary,
  Run081GatedAction,
  Run081LedgerEntry,
  runAllRun081SelfTests,
  saveRun081Ledger,
  summarizeRun081ForExport,
  verifyPortableCellReadback,
  verifyRun081Ledger,
} from "../utils/run081PortableCell";

interface Run081PortableCellViewProps {
  onSummaryChange?: (summary: Run081ExportSummary) => void;
  onEmitRun081Frame?: (ledger: Run081LedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: Run081LedgerEntry[],
    currentRun: string
  ) => void;
}

const GATED_ACTIONS: Run081GatedAction[] = [
  "BIOLOGICAL_ACTION",
  "PEPTIDE_SYNTHESIS",
  "CLINICAL_ACTION",
  "PRODUCTION_RELEASE",
  "MERGE_PR_69_70",
  "ACCOUNT_WIDE_FANOUT",
  "ERASE_PARENT_RUN080",
  "OVERWRITE_NULL_METRICS",
  "READBACK_PORTABLE_CELL",
  "APPEND_AUDIT_OBSERVATION",
];

export const Run081PortableCellView: React.FC<Run081PortableCellViewProps> = ({
  onSummaryChange,
  onEmitRun081Frame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<Run081LedgerEntry[]>(() =>
    loadRun081Ledger()
  );
  const [selectedAction, setSelectedAction] =
    useState<Run081GatedAction>("BIOLOGICAL_ACTION");
  const [sandboxCountsText, setSandboxCountsText] = useState<string>("");
  const [dedupKeyInput, setDedupKeyInput] = useState<string>(
    "RUN081:AUDIT:MANUAL_CHECK_01"
  );
  const [auditNoteInput, setAuditNoteInput] = useState<string>(
    "Confirmed EAGLE_HILLS_TIME_AXIS, PHOTON_BOUNDARY & SEQUENCE_MAPPING=PARTIAL with NULL metrics."
  );
  const [readbackStatusText, setReadbackStatusText] = useState<string | null>(
    null
  );
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllRun081SelfTests
  > | null>(null);

  const ledgerVerify = useMemo(() => verifyRun081Ledger(ledger), [ledger]);

  useEffect(() => {
    saveRun081Ledger(ledger);
    onSummaryChange?.(summarizeRun081ForExport(ledger));
  }, [ledger, onSummaryChange]);

  const gateDecision = useMemo(
    () => evaluateRun081ActionGate(selectedAction),
    [selectedAction]
  );

  const sandboxResult = useMemo(() => {
    const trimmed = sandboxCountsText.trim();
    if (!trimmed) return computeNatsDiversitySandbox(null);
    const tokens = trimmed
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const nums = tokens.map((t) => Number(t));
    if (nums.some((n) => !Number.isFinite(n))) {
      return computeNatsDiversitySandbox([-1]);
    }
    return computeNatsDiversitySandbox(nums);
  }, [sandboxCountsText]);

  const handleVerifyReadback = () => {
    const envelope = exportRun081PortableCell(ledger);
    const res = verifyPortableCellReadback(JSON.stringify(envelope));
    setReadbackStatusText(res.reason);
    if (res.verified) {
      toast.success("PORTABLE_CELL=CREATED & READBACK=VERIFIED", {
        description: res.reason,
      });
    } else {
      toast.error("Portable Cell Readback Failed", {
        description: res.reason,
      });
    }
  };

  const handleAppendAudit = () => {
    const res = appendRun081LedgerEntry(ledger, {
      category: "AUDIT_NOTE",
      dedupKey: dedupKeyInput,
      summary: auditNoteInput,
    });
    if (!res.appended) {
      toast.error(res.duplicateDetected ? "Duplicate Blocked" : "Append Blocked", {
        description: res.reason,
      });
      return;
    }
    setLedger(res.ledger);
    toast.success("RUN081 Audit Entry Appended", {
      description: res.reason,
    });
  };

  const handleRunSelfTests = () => {
    const res = runAllRun081SelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(`All ${res.passedCount}/${res.totalChecks} RUN081 self-tests passed`);
    } else {
      toast.error(`${res.passedCount}/${res.totalChecks} checks passed`);
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-cyan-500/40 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 font-bold">
                MASTER_BOARD={RUN081_SPEC.masterBoard}
              </span>
              <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-500/40 font-bold">
                PARENT={RUN081_SPEC.parentRun} → CURRENT={RUN081_SPEC.currentRun}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 font-bold">
                PORTABLE_CELL={RUN081_SPEC.portableCell} · READBACK={RUN081_SPEC.readback}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40 font-bold">
                NO_FABRICATED_DATA=TRUE
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-100">
              NS-TC-000001 RUN081 Portable Digital Time Cell — Axis, Bioenergetic References &amp; NULL Guard
            </h2>
            <p className="text-slate-400">
              CELL_ID={RUN081_SPEC.cellId} · CELL_COUNT={RUN081_SPEC.cellCount} · ENGINE={RUN081_SPEC.engine} ·
              APPEND_ONLY=TRUE · ORIGINAL_PRESERVATION=ENABLED · DUPLICATE_CHECK=TRUE
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTests}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" /> Run 6/6 Self-Tests
            </button>
            <button
              type="button"
              onClick={handleVerifyReadback}
              className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" /> Verify Portable Readback
            </button>
            <button
              type="button"
              onClick={() => onEmitRun081Frame?.(ledger)}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-4 h-4" /> Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() => onTriggerKhandhaIntake?.(ledger, RUN081_SPEC.currentRun)}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-4 h-4" /> Khandha Intake
            </button>
          </div>
        </div>

        {readbackStatusText && (
          <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-lg px-3 py-2 text-emerald-200">
            {readbackStatusText}
          </div>
        )}
      </div>

      {/* 7 Modules Matrix */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <h3 className="font-bold text-cyan-300 flex items-center gap-2">
          <Database className="w-4 h-4" />
          RUN081 Appended &amp; Defined Modules (7 Entries · SEQUENCE_MAPPING=PARTIAL)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {RUN081_MODULES.map((mod) => {
            const badgeCls =
              mod.status === "PARTIAL"
                ? "bg-amber-500/20 text-amber-200 border-amber-500/40"
                : mod.status === "DEFINED"
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/40"
                  : "bg-emerald-500/20 text-emerald-200 border-emerald-500/40";
            return (
              <div
                key={mod.key}
                className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-100">{mod.key}</span>
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badgeCls}`}>
                    {mod.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">{mod.summary}</div>
                <div className="text-[10px] text-slate-400">{mod.guardNote}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Canonical NULL Diversity Metrics + Simulation-Only Nats Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-amber-300 flex items-center gap-2">
            <Lock className="w-4 h-4" />
            Canonical RUN081 Diversity Metrics (Strict NULL / NO_FABRICATED_DATA)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.entries(RUN081_CANONICAL_NULL_METRICS).map(([k, v]) => (
              <div
                key={k}
                className="bg-slate-950 border border-slate-800 rounded p-2.5"
              >
                <div className="text-[10px] text-slate-400">{k}</div>
                <div className="text-sm font-bold text-amber-300 mt-0.5">
                  {v === null ? "NULL" : String(v)}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <label className="block space-y-1">
              <span className="text-slate-400">
                Hypothetical Simulation Sandbox (SIMULATION_ONLY n_i counts, comma-separated; leave blank for NULL)
              </span>
              <input
                type="text"
                value={sandboxCountsText}
                placeholder="e.g. 10, 10 (keeps canonical RUN081 NULL)"
                onChange={(e) => setSandboxCountsText(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
              />
            </label>
            <div className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1 text-[11px]">
              <div className={sandboxResult.valid ? "text-cyan-300 font-bold" : "text-amber-300 font-bold"}>
                {sandboxResult.reason}
              </div>
              <div className="text-slate-300">
                K_MEASURED={sandboxResult.kMeasured ?? "NULL"} · N={sandboxResult.nTotal ?? "NULL"} ·
                H_NATS={sandboxResult.hNats ?? "NULL"} · J_EVENNESS={sandboxResult.jEvenness ?? "NULL"} ·
                D_EFFECTIVE={sandboxResult.dEffective ?? "NULL"}
              </div>
            </div>
          </div>
        </div>

        {/* Safety Locks, PR Draft Status & Action Gate Tester */}
        <div className="bg-slate-900 border border-rose-500/30 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            Governance Locks &amp; Draft PR Containment
          </h3>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-rose-950/30 border border-rose-500/30 rounded p-2">
              <div className="text-rose-300 font-bold">BIOLOGICAL_ACTION={RUN081_SPEC.biologicalAction}</div>
              <div className="text-rose-300 font-bold">PEPTIDE_SYNTHESIS={RUN081_SPEC.peptideSynthesis}</div>
              <div className="text-rose-300 font-bold">CLINICAL_ACTION={RUN081_SPEC.clinicalAction}</div>
              <div className="text-rose-300 font-bold">PRODUCTION={RUN081_SPEC.production}</div>
            </div>
            <div className="bg-indigo-950/30 border border-indigo-500/30 rounded p-2">
              <div className="flex items-center gap-1 text-indigo-200 font-bold">
                <GitPullRequest className="w-3.5 h-3.5" /> PR_69={RUN081_SPEC.pr69} · PR_70={RUN081_SPEC.pr70}
              </div>
              <div className="text-amber-200 font-bold">MERGE={RUN081_SPEC.merge}</div>
              <div className="text-amber-200 font-bold">FANOUT={RUN081_SPEC.accountWideFanout}</div>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-slate-400">Evaluate Action Against RUN081 Containment Gate</span>
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value as Run081GatedAction)}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
            >
              {GATED_ACTIONS.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          </label>

          <div
            className={`p-3 rounded-lg border ${
              gateDecision.allowed
                ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                : "bg-rose-950/40 border-rose-500/40 text-rose-200"
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold">
              {gateDecision.allowed ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{gateDecision.reason}</span>
            </div>
            <div className="text-[10px] opacity-80 mt-1">{gateDecision.policyFlag}</div>
          </div>
        </div>
      </div>

      {/* Append-Only SHA-256 Ledger + Duplicate Check + Self-Tests */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-200">
            RUN081 APPEND_ONLY SHA-256 LEDGER (DUPLICATE_CHECK=TRUE | ORIGINAL_PRESERVATION=ENABLED)
          </h3>
          <span className="text-emerald-300 text-[11px]">
            Valid: {String(ledgerVerify.valid).toUpperCase()} · Entries: {ledgerVerify.totalEntries} · Head:{" "}
            {ledgerVerify.headHash.slice(0, 18)}…
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            type="text"
            value={dedupKeyInput}
            onChange={(e) => setDedupKeyInput(e.target.value)}
            placeholder="Dedup Key"
            className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
          />
          <input
            type="text"
            value={auditNoteInput}
            onChange={(e) => setAuditNoteInput(e.target.value)}
            placeholder="Audit observation summary"
            className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
          />
          <button
            type="button"
            onClick={handleAppendAudit}
            className="px-3 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold cursor-pointer"
          >
            + Append (Duplicate-Checked)
          </button>
        </div>

        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {ledger.map((item) => (
            <div
              key={item.seq}
              className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-cyan-300">
                  #{item.seq} [{item.category}] · {item.dedupKey}
                </span>
                <span className="text-[10px] text-slate-400">UTC: {item.recordedAtUtc}</span>
              </div>
              <div className="text-slate-200">{item.summary}</div>
              <div className="text-[10px] text-slate-500">SHA256: {item.hash}</div>
            </div>
          ))}
        </div>

        {selfTestReport && (
          <div className="pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-2">
            {selfTestReport.checks.map((c) => (
              <div
                key={c.id}
                className={`p-2 rounded border ${
                  c.passed
                    ? "bg-emerald-950/20 border-emerald-500/30 text-emerald-200"
                    : "bg-rose-950/30 border-rose-500/40 text-rose-200"
                }`}
              >
                <div className="font-bold">
                  {c.passed ? "PASS" : "FAIL"} — {c.id}
                </div>
                <div className="text-[11px]">{c.label}</div>
                <div className="text-[10px] text-slate-400">{c.detail}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
