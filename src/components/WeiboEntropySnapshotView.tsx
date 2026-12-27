import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Brain,
  CheckCircle2,
  Clock,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendWeiboSnapshotEntry,
  checkThermodynamicEntropyBoundary,
  computeShannonEntropyBits,
  evaluateCrossProviderPooling,
  loadWeiboSnapshotLedger,
  parseChineseHeatLabel,
  runAllWeiboSnapshotSelfTests,
  saveWeiboSnapshotLedger,
  summarizeWeiboForExport,
  verifyWeiboSnapshotLedger,
  WEIBO_ENTROPY_NOT_LIST,
  WEIBO_OBSERVED_SOURCES,
  WEIBO_SNAPSHOT_SPEC,
  WeiboSnapshotExportSummary,
  WeiboSnapshotLedgerEntry,
  WeiboSourceId,
} from "../utils/weiboEntropySnapshot";

interface WeiboEntropySnapshotViewProps {
  onSummaryChange?: (summary: WeiboSnapshotExportSummary) => void;
  onEmitWeiboFrame?: (ledger: WeiboSnapshotLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: WeiboSnapshotLedgerEntry[],
    recordId: string
  ) => void;
}

export const WeiboEntropySnapshotView: React.FC<
  WeiboEntropySnapshotViewProps
> = ({ onSummaryChange, onEmitWeiboFrame, onTriggerKhandhaIntake }) => {
  const [ledger, setLedger] = useState<WeiboSnapshotLedgerEntry[]>(() =>
    loadWeiboSnapshotLedger()
  );
  const [selectedPoolIds, setSelectedPoolIds] = useState<WeiboSourceId[]>([
    "RANKING_IS",
  ]);
  const [customLabelsStr, setCustomLabelsStr] = useState<string>(
    "116.3万, 83.9万, 64万"
  );
  const [boundaryClaimText, setBoundaryClaimText] = useState<string>(
    "Weibo Top-3 diversity H=1.542126 BIT (non-thermodynamic information measure)."
  );
  const [auditNote, setAuditNote] = useState<string>(
    "Verified 2026-12-12 4-source Weibo late snapshot with strict BIT vs J_MOL-1_K-1 separation."
  );
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllWeiboSnapshotSelfTests
  > | null>(null);

  const ledgerVerify = useMemo(
    () => verifyWeiboSnapshotLedger(ledger),
    [ledger]
  );

  useEffect(() => {
    saveWeiboSnapshotLedger(ledger);
    onSummaryChange?.(summarizeWeiboForExport(ledger));
  }, [ledger, onSummaryChange]);

  const poolingResult = useMemo(
    () => evaluateCrossProviderPooling(selectedPoolIds),
    [selectedPoolIds]
  );

  const customEntropy = useMemo(() => {
    const tokens = customLabelsStr
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const parsed = tokens.map((t) => parseChineseHeatLabel(t));
    if (parsed.some((x) => x === null)) {
      return computeShannonEntropyBits([]);
    }
    return computeShannonEntropyBits(parsed as number[]);
  }, [customLabelsStr]);

  const boundaryEval = useMemo(
    () => checkThermodynamicEntropyBoundary(boundaryClaimText),
    [boundaryClaimText]
  );

  const togglePoolSource = (id: WeiboSourceId) => {
    setSelectedPoolIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAppendAudit = () => {
    if (!boundaryEval.allowed) {
      toast.error("Blocked by ENTROPY_BOUNDARY", {
        description: boundaryEval.reason,
      });
      return;
    }
    const next = appendWeiboSnapshotEntry(ledger, {
      sourceId: "BOUNDARY_AUDIT",
      summary: `${auditNote} | BoundaryClaim=${boundaryClaimText}`,
    });
    setLedger(next);
    toast.success("Snapshot observation appended", {
      description: `Entry #${next.length} committed to SHA-256 chain.`,
    });
  };

  const handleRunSelfTests = () => {
    const res = runAllWeiboSnapshotSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(`All ${res.passedCount}/${res.totalChecks} Weibo Snapshot tests passed`);
    } else {
      toast.error(`${res.passedCount}/${res.totalChecks} checks passed`);
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-amber-500/40 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                {WEIBO_SNAPSHOT_SPEC.recordId}
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">
                NO_CROSS_PROVIDER_POOLING=TRUE
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                SHANNON_ENTROPY_UNIT=BIT
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold">
                THERMODYNAMIC_UNIT=J_MOL-1_K-1
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-100">
              Weibo Late Snapshot (2026-12-12) — 4-Provider Shannon Entropy &amp; Boundary Guard
            </h2>
            <p className="text-slate-400">
              MASTER_BOARD={WEIBO_SNAPSHOT_SPEC.masterBoard} · ENGINE={WEIBO_SNAPSHOT_SPEC.engine} ·
              MODE={WEIBO_SNAPSHOT_SPEC.mode} · NO_FABRICATED_DATA=TRUE · ORIGINAL_PRESERVATION=ENABLED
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
              onClick={() => onEmitWeiboFrame?.(ledger)}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-4 h-4" /> Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, WEIBO_SNAPSHOT_SPEC.recordId)
              }
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-4 h-4" /> Khandha Intake
            </button>
          </div>
        </div>
      </div>

      {/* 4 Observed Provider Cards (Strictly Separated) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {WEIBO_OBSERVED_SOURCES.map((src) => (
          <div
            key={src.sourceId}
            className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-400" />
                <span className="font-bold text-slate-100 text-sm">
                  {src.sourceId}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300 text-[10px]">
                  CONFIDENCE={src.confidence}
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 text-[10px] font-bold">
                  {src.limitationOrReason}
                </span>
              </div>
            </div>

            <div className="text-[11px] text-cyan-300 break-all">
              URL: {src.url}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="bg-slate-950 border border-slate-800 rounded p-2">
                <div className="text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Timestamp / Cutoff
                </div>
                <div className="text-slate-200 font-semibold mt-0.5">
                  {src.timestampRaw}
                </div>
                <div className="text-amber-300 text-[10px]">
                  TZ: {src.timezone}
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded p-2">
                <div className="text-slate-400">Shannon Entropy (BITS)</div>
                <div className="text-emerald-300 font-bold mt-0.5">
                  {src.entropy.shannonHBits === "NOT_CALCULATED"
                    ? "NOT_CALCULATED"
                    : `H = ${src.entropy.shannonHBits} bits (N=${src.entropy.n})`}
                </div>
                <div className="text-slate-400 text-[10px]">
                  H_MAX={String(src.entropy.hMaxBits)} | H_NORM=
                  {String(src.entropy.hNormalized)}
                </div>
              </div>
            </div>

            {src.rawLabels.length > 0 && (
              <div className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1">
                <div className="text-slate-400 text-[10px]">
                  RAW_LABELS &amp; NORMALIZED ({src.unit} · SUM={src.entropy.sum.toLocaleString()})
                </div>
                <div className="flex flex-wrap gap-2">
                  {src.rawLabels.map((lbl, idx) => (
                    <span
                      key={`${src.sourceId}-${lbl}`}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200"
                    >
                      {lbl} → <strong>{src.normalizedValues[idx]?.toLocaleString()}</strong> (p=
                      {src.entropy.probabilities[idx]})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-slate-950 border border-slate-800 rounded p-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-300">
              {Object.entries(src.scopeOrStats).map(([k, v]) => (
                <span key={k}>
                  <strong className="text-slate-400">{k}=</strong>
                  {Array.isArray(v) ? v.join(", ") : String(v)}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Guards: No Cross-Provider Pooling + Single-Provider Calculator + Thermodynamic Boundary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Cross-Provider Pooling Guard & Single-Provider Calculator */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-cyan-300 flex items-center gap-2">
            <Lock className="w-4 h-4" />
            NO_CROSS_PROVIDER_POOLING=TRUE &amp; Single-Provider Entropy Calculator
          </h3>
          <div className="flex flex-wrap gap-2">
            {WEIBO_OBSERVED_SOURCES.map((s) => {
              const active = selectedPoolIds.includes(s.sourceId);
              return (
                <button
                  key={s.sourceId}
                  type="button"
                  onClick={() => togglePoolSource(s.sourceId)}
                  className={`px-2.5 py-1.5 rounded border font-bold cursor-pointer ${
                    active
                      ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/60"
                      : "bg-slate-950 text-slate-400 border-slate-800"
                  }`}
                >
                  {active ? "✓ " : ""}
                  {s.sourceId}
                </button>
              );
            })}
          </div>
          <div
            className={`p-3 rounded-lg border ${
              poolingResult.allowed
                ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                : "bg-rose-950/40 border-rose-500/40 text-rose-200"
            }`}
          >
            <div className="font-bold">{poolingResult.reason}</div>
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <label className="block space-y-1">
              <span className="text-slate-400">
                Single-Provider Raw Labels (comma-separated, supports 万)
              </span>
              <input
                type="text"
                value={customLabelsStr}
                onChange={(e) => setCustomLabelsStr(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
              />
            </label>
            <div className="text-[11px] text-slate-300 bg-slate-950 border border-slate-800 rounded p-2">
              {customEntropy.valid ? (
                <span>
                  N={customEntropy.n} · SUM={customEntropy.sum.toLocaleString()} · H=
                  <strong className="text-emerald-300"> {customEntropy.shannonHBits} bits</strong> · H_MAX=
                  {customEntropy.hMaxBits} bits · H_NORM={String(customEntropy.hNormalized)}
                </span>
              ) : (
                <span className="text-rose-300">
                  NOT_CALCULATED ({customEntropy.reason})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Thermodynamic & Biological Boundary Checker */}
        <div className="bg-slate-900 border border-rose-500/30 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            ENTROPY_BOUNDARY GUARD (BIT vs J_MOL-1_K-1)
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {WEIBO_ENTROPY_NOT_LIST.map((disallowed) => (
              <span
                key={disallowed}
                className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[10px]"
              >
                WEIBO_ENTROPY_IS_NOT: {disallowed}
              </span>
            ))}
          </div>

          <label className="block space-y-1">
            <span className="text-slate-400">
              Test Semantic Claim Against Entropy Boundary
            </span>
            <input
              type="text"
              value={boundaryClaimText}
              onChange={(e) => setBoundaryClaimText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
            />
          </label>

          <div
            className={`p-3 rounded-lg border ${
              boundaryEval.allowed
                ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                : "bg-rose-950/40 border-rose-500/40 text-rose-200"
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold">
              {boundaryEval.allowed ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
              {boundaryEval.reason}
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={auditNote}
              onChange={(e) => setAuditNote(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
            />
            <button
              type="button"
              onClick={handleAppendAudit}
              className="px-3 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-bold cursor-pointer shrink-0"
            >
              + Append Record
            </button>
          </div>
        </div>
      </div>

      {/* Append-Only Ledger & Self-Test Output */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-200">
            APPEND_ONLY SHA-256 SNAPSHOT LEDGER (ORIGINAL_PRESERVATION=ENABLED)
          </h3>
          <span className="text-emerald-300 text-[11px]">
            Chain Valid: {String(ledgerVerify.valid).toUpperCase()} · Entries: {ledgerVerify.totalEntries} · Head:{" "}
            {ledgerVerify.headHash.slice(0, 18)}…
          </span>
        </div>

        <div className="space-y-1.5 max-h-44 overflow-y-auto">
          {ledger.map((item) => (
            <div
              key={item.seq}
              className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-amber-300">
                  #{item.seq} [{item.sourceId}] · {item.recordId}
                </span>
                <span className="text-[10px] text-slate-400">
                  UTC: {item.recordedAtUtc}
                </span>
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
