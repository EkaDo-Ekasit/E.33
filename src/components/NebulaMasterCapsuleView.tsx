import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Database,
  FileCheck2,
  GitBranch,
  GitPullRequest,
  Layers,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendNebulaCapsuleEntry,
  evaluateNebulaMasterGate,
  evaluateVesicleMeasurementGuard,
  exportPortableNebulaEnvelope,
  loadNebulaCapsuleLedger,
  NEBULA_ACCOUNT_SCOPE,
  NEBULA_CANONICAL_VESICLE_METRICS,
  NEBULA_CAPSULE_SPEC,
  NEBULA_CORE_MODULES,
  NEBULA_DATA_SOURCES,
  NEBULA_EV_GROUPS,
  NEBULA_GITHUB_GOVERNANCE,
  NEBULA_RESEARCH_CONTINUITY,
  NEBULA_SAFETY_LOCKS,
  NebulaCapsuleLedgerEntry,
  NebulaEvGroup,
  NebulaGatedAction,
  NebulaMasterExportSummary,
  runAllNebulaCapsuleSelfTests,
  saveNebulaCapsuleLedger,
  summarizeNebulaForExport,
  verifyNebulaCapsuleLedger,
} from "../utils/nebulaMasterCapsule";

interface NebulaMasterCapsuleViewProps {
  onSummaryChange?: (summary: NebulaMasterExportSummary) => void;
  onEmitNebulaFrame?: (ledger: NebulaCapsuleLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: NebulaCapsuleLedgerEntry[],
    label: string
  ) => void;
}

const GATED_ACTIONS: NebulaGatedAction[] = [
  "PRIVATE_DATA_EXPORT",
  "CREDENTIAL_EXPORT",
  "WET_LAB_OPERATION",
  "BIOLOGICAL_RELEASE",
  "BIOLOGICAL_ACTION",
  "NETWORK_INTERFERENCE",
  "EXTERNAL_LOAD_ATTACK",
  "UNBOUNDED_STRESS_TEST",
  "MERGE_VESICLE_PR_33",
  "DIRECT_PRODUCTION_DEPLOY",
  "CROSS_MODULE_SYNTHESIS",
  "PORTABLE_CAPSULE_EXPORT",
];

export const NebulaMasterCapsuleView: React.FC<
  NebulaMasterCapsuleViewProps
> = ({ onSummaryChange, onEmitNebulaFrame, onTriggerKhandhaIntake }) => {
  const [ledger, setLedger] = useState<NebulaCapsuleLedgerEntry[]>(() =>
    loadNebulaCapsuleLedger()
  );
  const [selectedEvClass, setSelectedEvClass] = useState<
    NebulaEvGroup | "MDV" | "MITO_EV"
  >("EXOSOME");
  const [selectedAction, setSelectedAction] = useState<NebulaGatedAction>(
    "MERGE_VESICLE_PR_33"
  );
  const [dedupKeyInput, setDedupKeyInput] = useState<string>(
    "NEBULA:CAPSULE_AUDIT_01"
  );
  const [auditNoteInput, setAuditNoteInput] = useState<string>(
    "Verified 11 core modules, RUN080..RUN091 continuity, EV/MDV separation & PR #33 DRAFT_NOT_MERGED."
  );
  const [envelopeDigestText, setEnvelopeDigestText] = useState<string | null>(
    null
  );
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllNebulaCapsuleSelfTests
  > | null>(null);

  const ledgerVerify = useMemo(
    () => verifyNebulaCapsuleLedger(ledger),
    [ledger]
  );

  useEffect(() => {
    saveNebulaCapsuleLedger(ledger);
    onSummaryChange?.(summarizeNebulaForExport(ledger));
  }, [ledger, onSummaryChange]);

  const vesicleGuard = useMemo(
    () =>
      evaluateVesicleMeasurementGuard({
        vesicleCount: NEBULA_CANONICAL_VESICLE_METRICS.VESICLE_COUNT,
        sizeDistribution: NEBULA_CANONICAL_VESICLE_METRICS.SIZE_DISTRIBUTION,
        cargoVerified: false,
        classification: selectedEvClass,
      }),
    [selectedEvClass]
  );

  const gateDecision = useMemo(
    () => evaluateNebulaMasterGate(selectedAction),
    [selectedAction]
  );

  const handleVerifyCapsule = () => {
    const env = exportPortableNebulaEnvelope(ledger);
    setEnvelopeDigestText(
      `PORTABLE_CAPSULE=ENABLED | ${env.schema} | SHA-256=${env.envelopeSha256}`
    );
    toast.success("Portable Nebula Capsule Generated", {
      description: `SHA-256: ${env.envelopeSha256.slice(0, 20)}...`,
    });
  };

  const handleAppendAudit = () => {
    const res = appendNebulaCapsuleEntry(ledger, {
      category: "CAPSULE_SYNC",
      dedupKey: dedupKeyInput,
      summary: auditNoteInput,
    });
    if (!res.appended) {
      toast.error(
        res.duplicateBlocked ? "DUPLICATE_CHECK=ENABLED" : "Append Failed",
        { description: res.reason }
      );
      return;
    }
    setLedger(res.ledger);
    toast.success("Nebula Master Record Appended", {
      description: res.reason,
    });
  };

  const handleRunSelfTests = () => {
    const res = runAllNebulaCapsuleSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(
        `All ${res.passedCount}/${res.totalChecks} Nebula Master checks passed`
      );
    } else {
      toast.error(`${res.passedCount}/${res.totalChecks} checks passed`);
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-indigo-500/40 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-500/40 font-bold">
                PROJECT={NEBULA_CAPSULE_SPEC.project} · CONTROL_PLANE=
                {NEBULA_CAPSULE_SPEC.controlPlane}
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 font-bold">
                {NEBULA_CAPSULE_SPEC.mode}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40 font-bold">
                PR #{NEBULA_CAPSULE_SPEC.latestVesiclePr} (
                {NEBULA_CAPSULE_SPEC.latestVesiclePrStatus})
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-500/40 font-bold">
                REAL_BIOLOGICAL_OPERATION=DISABLED
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-100">
              NEBULA ACCOUNT-WIDE MASTER CAPSULE — 11 Core Modules &amp; RUN080..RUN091 Continuity
            </h2>
            <p className="text-slate-400">
              MASTER_BOARD={NEBULA_CAPSULE_SPEC.masterBoard} · CELL_COUNT=
              {NEBULA_CAPSULE_SPEC.cellCount} · ENGINE={NEBULA_CAPSULE_SPEC.engine}{" "}
              · REPO={NEBULA_CAPSULE_SPEC.repository} · APPEND_ONLY · NO_FABRICATED_DATA=TRUE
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
              onClick={handleVerifyCapsule}
              className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" /> Verify Portable Capsule
            </button>
            <button
              type="button"
              onClick={() => onEmitNebulaFrame?.(ledger)}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-4 h-4" /> Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() => onTriggerKhandhaIntake?.(ledger, "RUN091")}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-4 h-4" /> Khandha Intake
            </button>
          </div>
        </div>

        {envelopeDigestText && (
          <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-lg px-3 py-2 text-emerald-200 break-all">
            {envelopeDigestText}
          </div>
        )}
      </div>

      {/* Core Modules & Research Continuity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-cyan-300 flex items-center gap-2">
            <Layers className="w-4 h-4" />
            11 NEBULA CORE MODULES (MODULE_POLICY=ALL_INSIDE_ONE_CELL)
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {NEBULA_CORE_MODULES.map((mod, idx) => (
              <span
                key={mod}
                className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-200 text-[11px]"
              >
                {String(idx + 1).padStart(2, "0")}. {mod}
              </span>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-800">
            <div className="text-slate-400 mb-1.5 font-bold flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-indigo-400" />
              RESEARCH CONTINUITY (RESEARCH_CONTINUITY=PARTIAL)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {NEBULA_RESEARCH_CONTINUITY.map((item) => (
                <div
                  key={item.key}
                  className="bg-slate-950 border border-slate-800 rounded p-2"
                >
                  <div className="text-[10px] text-slate-400">{item.key}</div>
                  <div className="font-bold text-indigo-300">{item.run}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Vesicle Classification & Unmeasured Guard */}
        <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-amber-300 flex items-center gap-2">
            <Lock className="w-4 h-4" />
            VESICLE CLASSIFICATION &amp; STRICT NULL GUARD (NO_FABRICATED_DATA=TRUE)
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {NEBULA_EV_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedEvClass(g)}
                className={`px-2 py-1 rounded border cursor-pointer ${
                  selectedEvClass === g
                    ? "bg-amber-500/20 text-amber-200 border-amber-400"
                    : "bg-slate-950 text-slate-300 border-slate-800"
                }`}
              >
                {g}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelectedEvClass("MDV")}
              className={`px-2 py-1 rounded border cursor-pointer ${
                selectedEvClass === "MDV"
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-400"
                  : "bg-slate-950 text-cyan-300 border-slate-800"
              }`}
            >
              MDV_PATHWAY=SEPARATE
            </button>
            <button
              type="button"
              onClick={() => setSelectedEvClass("MITO_EV")}
              className={`px-2 py-1 rounded border cursor-pointer ${
                selectedEvClass === "MITO_EV"
                  ? "bg-rose-500/20 text-rose-200 border-rose-400"
                  : "bg-slate-950 text-rose-300 border-slate-800"
              }`}
            >
              MITO_EV=CARGO_VERIFICATION_REQUIRED
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="bg-slate-950 border border-slate-800 rounded p-2">
              <div className="text-[10px] text-slate-400">VESICLE_COUNT</div>
              <div className="font-bold text-amber-300">NULL</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded p-2">
              <div className="text-[10px] text-slate-400">SIZE_DISTRIBUTION</div>
              <div className="font-bold text-amber-300">NULL</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded p-2">
              <div className="text-[10px] text-slate-400">CARGO_MEASUREMENTS</div>
              <div className="font-bold text-amber-300">NULL</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded p-2">
              <div className="text-[10px] text-slate-400">CARDIAC_CORRELATION</div>
              <div className="font-bold text-rose-300">NOT_MEASURED</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded p-2 sm:col-span-2">
              <div className="text-[10px] text-slate-400">ENTROPY</div>
              <div className="font-bold text-rose-300">NOT_COMPUTABLE</div>
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded p-2.5 text-[11px] text-amber-200">
            {vesicleGuard.reason}
          </div>
        </div>
      </div>

      {/* Data Sources, Account Scope & GitHub Governance + Safety Gates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-emerald-300 flex items-center gap-2">
            <Database className="w-4 h-4" />
            DATA SOURCES, ACCOUNT-WIDE SCOPE &amp; MASTER STATUS
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {NEBULA_DATA_SOURCES.map((ds) => (
              <div
                key={ds.source}
                className="bg-slate-950 border border-slate-800 rounded p-2"
              >
                <div className="text-[10px] text-slate-400">{ds.source}</div>
                <div className="font-bold text-cyan-300">{ds.status}</div>
              </div>
            ))}
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded p-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-300">
            {Object.entries(NEBULA_ACCOUNT_SCOPE).map(([k, v]) => (
              <span key={k}>
                <strong className="text-slate-400">{k}=</strong>
                <span className={v === "NOT_COMPLETED" ? "text-amber-300 font-bold" : "text-emerald-300"}>
                  {v}
                </span>
              </span>
            ))}
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded p-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-300">
            <span>ARCHITECTURE={NEBULA_CAPSULE_SPEC.masterStatus.architecture}</span>
            <span>ACCOUNT_INVENTORY={NEBULA_CAPSULE_SPEC.masterStatus.accountInventory}</span>
            <span>ACCOUNT_WIDE_DEPLOYMENT={NEBULA_CAPSULE_SPEC.masterStatus.accountWideDeployment}</span>
          </div>
        </div>

        {/* Safety Locks & GitHub Governance Gate */}
        <div className="bg-slate-900 border border-rose-500/30 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            GITHUB GOVERNANCE (PR #33) &amp; 8 SAFETY LOCKS
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(NEBULA_SAFETY_LOCKS).map(([k, v]) => (
              <span
                key={k}
                className="px-2 py-0.5 rounded bg-rose-950/50 border border-rose-500/40 text-rose-200 text-[10px]"
              >
                {k}={v}
              </span>
            ))}
          </div>
          <div className="bg-indigo-950/30 border border-indigo-500/30 rounded p-2 text-[10px] text-indigo-200 flex flex-wrap gap-x-3 gap-y-1">
            <span className="flex items-center gap-1 font-bold">
              <GitPullRequest className="w-3.5 h-3.5" /> PR #{NEBULA_CAPSULE_SPEC.latestVesiclePr} ({NEBULA_CAPSULE_SPEC.latestVesiclePrStatus})
            </span>
            {Object.entries(NEBULA_GITHUB_GOVERNANCE).map(([k, v]) => (
              <span key={k}>
                {k}={String(v).toUpperCase()}
              </span>
            ))}
          </div>

          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value as NebulaGatedAction)}
            className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
          >
            {GATED_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <div
            className={`p-2.5 rounded-lg border ${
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

      {/* Append-Only Ledger & Self-Test Output */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-200">
            NEBULA APPEND_ONLY SHA-256 LEDGER (DUPLICATE_CHECK=ENABLED | ORIGINAL_PRESERVATION=ENABLED)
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
            className="px-3 py-1.5 rounded bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 font-bold cursor-pointer"
          >
            + Append (Duplicate-Checked)
          </button>
        </div>

        <div className="space-y-1.5 max-h-44 overflow-y-auto">
          {ledger.map((item) => (
            <div
              key={item.seq}
              className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-indigo-300">
                  #{item.seq} [{item.category}] · {item.dedupKey}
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
