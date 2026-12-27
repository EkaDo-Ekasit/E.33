import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Brain,
  CheckCircle2,
  ClipboardList,
  Download,
  GitBranch,
  GitPullRequest,
  Lock,
  Network,
  Play,
  PlusCircle,
  Radio,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  advanceNextAction,
  appendSupplementarySource,
  buildSymphonySe33Frame,
  DEFAULT_SYMPHONY_CAPSULE_BLOCK,
  DirectedBiologicalEdge,
  evaluateRestrictedOperation,
  loadSymphonyState,
  parseSymphonyCapsuleBlock,
  RestrictedOperation,
  runAllSymphonySelfTests,
  saveSymphonyState,
  SupplementaryResearchSource,
  SYMPHONY_CAPSULE_SPEC,
  SYMPHONY_SYSTEMS,
  SymphonyExportSummary,
  SymphonyNextAction,
  SymphonyState,
  updateDirectedEdgeReview,
  verifySymphonyLedger,
} from "../utils/accountWideSymphonyEcho";
import { OrganSystemId } from "../utils/crossSystemBreeding";

interface AccountWideSymphonyEchoViewProps {
  onSummaryChange?: (summary: SymphonyExportSummary) => void;
  onEmitSymphonyFrame?: (state: SymphonyState) => void;
  onTriggerKhandhaIntake?: (state: SymphonyState, capsuleId: string) => void;
}

export const AccountWideSymphonyEchoView: React.FC<
  AccountWideSymphonyEchoViewProps
> = ({ onSummaryChange, onEmitSymphonyFrame, onTriggerKhandhaIntake }) => {
  const [symphonyState, setSymphonyState] = useState<SymphonyState>(() =>
    loadSymphonyState()
  );
  const [systemFilter, setSystemFilter] = useState<OrganSystemId | "ALL">("ALL");
  const [edgeNotes, setEdgeNotes] = useState<Record<string, string>>({});
  const [actionNotes, setActionNotes] = useState<Record<string, string>>({});
  const [capsuleBlockText, setCapsuleBlockText] = useState<string>(
    DEFAULT_SYMPHONY_CAPSULE_BLOCK
  );

  // Append supplementary source form
  const [sourceDraftTitle, setSourceDraftTitle] = useState<string>("");
  const [sourceDraftAxes, setSourceDraftAxes] = useState<string>("HEART <-> BRAIN");
  const [sourceDraftType, setSourceDraftType] = useState<
    SupplementaryResearchSource["identifierType"]
  >("PMID");
  const [sourceDraftValue, setSourceDraftValue] = useState<string>("");

  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllSymphonySelfTests
  > | null>(null);

  const ledgerCheck = useMemo(
    () => verifySymphonyLedger(symphonyState.events),
    [symphonyState.events]
  );

  const parsedCapsule = useMemo(
    () => parseSymphonyCapsuleBlock(capsuleBlockText),
    [capsuleBlockText]
  );

  const filteredEdges = useMemo(
    () =>
      systemFilter === "ALL"
        ? symphonyState.edges
        : symphonyState.edges.filter(
            (e) => e.source === systemFilter || e.target === systemFilter
          ),
    [symphonyState.edges, systemFilter]
  );

  const pendingEdgeCount = useMemo(
    () => symphonyState.edges.filter((e) => e.reviewStatus === "PENDING").length,
    [symphonyState.edges]
  );

  const exportSummary: SymphonyExportSummary = useMemo(() => {
    const head = symphonyState.events[symphonyState.events.length - 1];
    return {
      capsuleId: SYMPHONY_CAPSULE_SPEC.capsuleId,
      project: SYMPHONY_CAPSULE_SPEC.project,
      date: SYMPHONY_CAPSULE_SPEC.date,
      discoveredRepos: SYMPHONY_CAPSULE_SPEC.inventory.discovered,
      livePublic: SYMPHONY_CAPSULE_SPEC.inventory.livePublic,
      livePrivate: SYMPHONY_CAPSULE_SPEC.inventory.livePrivate,
      directedEdges: symphonyState.edges.length,
      pendingReviews: pendingEdgeCount,
      supplementarySourcesCount: symphonyState.supplementarySources.length,
      prNumber: SYMPHONY_CAPSULE_SPEC.controlPlane.pr,
      prStatus: SYMPHONY_CAPSULE_SPEC.controlPlane.status,
      blockedAttemptsCount: symphonyState.blockedAttemptsCount,
      headHash: head?.eventHash ?? "GENESIS",
      valid: ledgerCheck.valid,
    };
  }, [symphonyState, pendingEdgeCount, ledgerCheck.valid]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveSymphonyState(symphonyState);
  }, [symphonyState]);

  const handleRunSelfTest = () => {
    const report = runAllSymphonySelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `Symphony Echo Self-Test: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(
        `Symphony Echo Self-Test Failed (${report.passedCount}/${report.totalChecks})`
      );
    }
  };

  const handleTestRestrictedGuard = (op: RestrictedOperation) => {
    const res = evaluateRestrictedOperation(
      symphonyState,
      op,
      op === "DEFAULT_BRANCH_WRITE" ? "main" : "n001-bridge-live"
    );
    setSymphonyState(res.nextState);
    toast.warning(`FAIL-CLOSED GUARD TRIGGERED: ${op}`, {
      description: res.reason,
    });
  };

  const handleEdgeReview = (
    edgeId: string,
    status: DirectedBiologicalEdge["reviewStatus"]
  ) => {
    const note = edgeNotes[edgeId] ?? "";
    const res = updateDirectedEdgeReview(symphonyState, edgeId, status, note);
    if (!res.ok) {
      toast.error(res.reason ?? "VERIFY_BEFORE_INTEGRATION");
      return;
    }
    setSymphonyState(res.nextState);
    toast.success(`${edgeId} Review Updated -> ${status}`);
  };

  const handleNextActionUpdate = (
    stepCode: string,
    status: SymphonyNextAction["status"]
  ) => {
    const note = actionNotes[stepCode] ?? "";
    const res = advanceNextAction(symphonyState, stepCode, status, note);
    if (!res.ok) {
      toast.error(res.reason ?? "VERIFY_BEFORE_INTEGRATION");
      return;
    }
    setSymphonyState(res.nextState);
    toast.success(`NEXT_ACTION ${stepCode} -> ${status}`);
  };

  const handleAddSource = () => {
    const res = appendSupplementarySource(symphonyState, {
      sourceId: `SUP-${String(symphonyState.supplementarySources.length + 1).padStart(2, "0")}`,
      title: sourceDraftTitle,
      targetAxes: sourceDraftAxes,
      identifierType: sourceDraftType,
      identifierValue: sourceDraftValue,
    });
    if (!res.ok) {
      toast.error(res.reason ?? "UNKNOWN_SOURCE_HOLD");
      return;
    }
    setSymphonyState(res.nextState);
    setSourceDraftTitle("");
    setSourceDraftValue("");
    toast.success("Appended Supplementary Research Source");
  };

  const handleDownloadJson = () => {
    try {
      const se33Preview = buildSymphonySe33Frame(symphonyState, 98001n);
      const payload = {
        spec: SYMPHONY_CAPSULE_SPEC,
        ledgerValid: ledgerCheck.valid,
        se33Magic: se33Preview.header.magic,
        se33Checksum: se33Preview.checksum.toString(16),
        symphonyState,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "n001_account_wide_symphony_echo.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Downloaded N001-ACCOUNT-WIDE-SYMPHONY-ECHO Capsule JSON");
    } catch (error) {
      toast.error("Capsule Export Failed", {
        description:
          error instanceof Error ? error.message : "Unknown export error",
      });
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header & Strict Governance Guardrails */}
      <section className="bg-slate-900/90 border border-cyan-500/35 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300">
                <Network className="w-5 h-5" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-cyan-200 tracking-tight">
                {SYMPHONY_CAPSULE_SPEC.capsuleId}
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-500/40">
                {SYMPHONY_CAPSULE_SPEC.project} · {SYMPHONY_CAPSULE_SPEC.date}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                {SYMPHONY_CAPSULE_SPEC.version}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">
                PR #{SYMPHONY_CAPSULE_SPEC.controlPlane.pr} ·{" "}
                {SYMPHONY_CAPSULE_SPEC.controlPlane.status}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[10px] pt-1">
              {[
                "NO_BULK_MERGE",
                "NO_BULK_DEPLOYMENT",
                "NO_DEFAULT_BRANCH_WRITES",
                "NO_AUTOMATIC_FANOUT",
                "UNKNOWN_SOURCE_HOLD",
                "ADD_MORE_NEVER_ERASE",
                "VERIFY_BEFORE_INTEGRATION",
                "SIMULATION_ONLY",
              ].map((flag) => (
                <span
                  key={flag}
                  className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-rose-300 flex items-center gap-1"
                >
                  <Lock className="w-2.5 h-2.5 text-emerald-400" />
                  {flag}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTest}
              className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/50 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Play className="w-3.5 h-3.5" />
              Run Self-Test (8/8)
            </button>
            <button
              type="button"
              onClick={() => onEmitSymphonyFrame?.(symphonyState)}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Radio className="w-3.5 h-3.5" />
              Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  symphonyState,
                  SYMPHONY_CAPSULE_SPEC.capsuleId
                )
              }
              className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Brain className="w-3.5 h-3.5" />
              Log Khandha Intake
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5 text-cyan-300" />
              Download Capsule JSON
            </button>
          </div>
        </div>

        {/* Self-Test Report */}
        {selfTestReport && (
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300">
                SELF-TEST VERIFICATION: {selfTestReport.passedCount}/
                {selfTestReport.totalChecks} PASSED
              </span>
              <span className="text-[10px] text-slate-400">
                SHA256_CHAIN={ledgerCheck.valid ? "VALID" : "TAMPER_HOLD"}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
              {selfTestReport.checks.map((c) => (
                <div
                  key={c.id}
                  className={`p-2 rounded-lg border ${
                    c.status === "PASS"
                      ? "bg-emerald-950/25 border-emerald-500/30 text-emerald-200"
                      : "bg-rose-950/30 border-rose-500/40 text-rose-200"
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-[11px]">
                    <span>
                      #{c.id} {c.name}
                    </span>
                    <span>{c.status}</span>
                  </div>
                  <div className="text-[10px] opacity-80 mt-0.5 truncate">
                    {c.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* SECTION 1: Inventory, Audit & Canonical / Control Plane Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
            <GitBranch className="w-4 h-4" />
            INVENTORY (176 DISCOVERED)
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[10px]">DISCOVERED</div>
              <div className="text-lg font-bold text-slate-100">
                {SYMPHONY_CAPSULE_SPEC.inventory.discovered}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[10px]">LIVE_PUBLIC / PRIVATE</div>
              <div className="text-lg font-bold text-cyan-300">
                {SYMPHONY_CAPSULE_SPEC.inventory.livePublic} /{" "}
                {SYMPHONY_CAPSULE_SPEC.inventory.livePrivate}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[10px]">ARCHIVED</div>
              <div className="text-base font-bold text-slate-300">
                {SYMPHONY_CAPSULE_SPEC.inventory.archived}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400 text-[10px]">INVENTORY_SET_DELTA</div>
              <div className="text-xs font-bold text-amber-300 mt-1">
                {symphonyState.inventorySetDeltaStatus}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <ClipboardList className="w-4 h-4" />
            ACCOUNT AUDIT PROGRESS
          </div>
          <div className="space-y-2 text-[11px]">
            <div className="flex justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
              <span className="text-slate-400">ROOT_TREE_SAMPLE_CURRENT</span>
              <span className="font-bold text-slate-100">
                {SYMPHONY_CAPSULE_SPEC.audit.rootTreeSampleCurrent}
              </span>
            </div>
            <div className="flex justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
              <span className="text-slate-400">EXISTING_L2_L3_BATCH_ENTRIES</span>
              <span className="font-bold text-slate-100">
                {SYMPHONY_CAPSULE_SPEC.audit.existingL2L3BatchEntries}
              </span>
            </div>
            <div className="flex justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
              <span className="text-slate-400">COVERAGE_CROSSWALK</span>
              <span className="font-bold text-amber-300">
                {symphonyState.coverageCrosswalkStatus}
              </span>
            </div>
            <div className="flex justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
              <span className="text-slate-400">FULL_ACCOUNT_AUDIT</span>
              <span className="font-bold text-rose-300">
                {symphonyState.fullAccountAuditStatus}
              </span>
            </div>
          </div>
        </section>

        <section className="bg-slate-900/80 border border-rose-500/30 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm">
              <GitPullRequest className="w-4 h-4" />
              CANONICAL &amp; CONTROL PLANE
            </div>
            <span className="text-[10px] text-rose-300 font-bold">
              Blocks: {symphonyState.blockedAttemptsCount}
            </span>
          </div>
          <div className="space-y-1.5 text-[11px] bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div>
              <span className="text-slate-400">CANONICAL:</span>{" "}
              <span className="text-cyan-300 font-bold">
                {SYMPHONY_CAPSULE_SPEC.canonical.repo}
              </span>{" "}
              <span className="text-slate-400">
                ({SYMPHONY_CAPSULE_SPEC.canonical.branch})
              </span>
            </div>
            <div>
              <span className="text-slate-400">CONTROL_PLANE:</span>{" "}
              <span className="text-indigo-300 font-bold">
                {SYMPHONY_CAPSULE_SPEC.controlPlane.repo}
              </span>
            </div>
            <div className="text-[10px] text-amber-300">
              BRANCH: {SYMPHONY_CAPSULE_SPEC.controlPlane.branch} | PR #
              {SYMPHONY_CAPSULE_SPEC.controlPlane.pr} (
              {SYMPHONY_CAPSULE_SPEC.controlPlane.status})
            </div>
          </div>
          <div className="text-[10px] text-slate-400">
            Verify Fail-Closed Policy Guardrails:
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                "BULK_MERGE",
                "BULK_DEPLOYMENT",
                "DEFAULT_BRANCH_WRITE",
                "AUTOMATIC_FANOUT",
              ] as const
            ).map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => handleTestRestrictedGuard(op)}
                className="px-2 py-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/40 text-rose-200 text-[10px] font-bold cursor-pointer transition"
              >
                Test {op}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* SECTION 2: 12 Directed Biological Edges & 12 Reciprocal Reviews */}
      <section className="bg-slate-900/80 border border-indigo-500/35 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-indigo-200">
              2. SYMPHONY — 12 DIRECTED BIOLOGICAL EDGES &amp; {pendingEdgeCount}/12 RECIPROCAL REVIEWS PENDING
            </h3>
          </div>
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-1">
            {(["ALL", ...SYMPHONY_SYSTEMS] as const).map((sys) => (
              <button
                key={sys}
                type="button"
                onClick={() => setSystemFilter(sys)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  systemFilter === sys
                    ? "bg-indigo-500/25 text-indigo-200"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {sys}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredEdges.map((edge) => (
            <div
              key={edge.edgeId}
              className="bg-slate-950/85 border border-slate-800 rounded-xl p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-cyan-300">{edge.edgeId}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-amber-300 font-bold text-[10px]">
                    {edge.source} -&gt; {edge.target}
                  </span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                    edge.reviewStatus === "ACCEPTED_WITH_EVIDENCE"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : edge.reviewStatus === "PENDING"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {edge.reviewStatus}
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                {edge.pathwayLabel}{" "}
                <span className="text-[10px] text-slate-500">
                  [{edge.evidenceStatus}]
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Verification evidence / PMID / assay note..."
                  value={edgeNotes[edge.edgeId] ?? ""}
                  onChange={(e) =>
                    setEdgeNotes((prev) => ({
                      ...prev,
                      [edge.edgeId]: e.target.value,
                    }))
                  }
                  className="flex-1 min-w-[160px] bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-100"
                />
                {(
                  [
                    "ACCEPTED_WITH_EVIDENCE",
                    "DISPUTED",
                    "HOLD_UNKNOWN_SOURCE",
                  ] as const
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleEdgeReview(edge.edgeId, st)}
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
                  >
                    {st === "ACCEPTED_WITH_EVIDENCE" ? "ACCEPT" : st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: 6 Supplementary Research Sources + Capsule Block Guard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100">
                3. SIX_NEW_SUPPLEMENTARY_SOURCES ({symphonyState.supplementarySources.length})
              </h3>
            </div>
            <span className="text-[10px] text-amber-300">
              UNKNOWN_SOURCE_HOLD
            </span>
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {symphonyState.supplementarySources.map((src) => (
              <div
                key={src.sourceId}
                className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex items-start justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-emerald-300">
                    {src.sourceId} · {src.title}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Axis: {src.targetAxes} · {src.identifierType}:{" "}
                    {src.identifierValue}
                  </div>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 text-[10px] shrink-0">
                  {src.status}
                </span>
              </div>
            ))}
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="text-[10px] font-bold text-cyan-300 flex items-center gap-1">
              <PlusCircle className="w-3.5 h-3.5" /> APPEND SUPPLEMENTARY SOURCE
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={sourceDraftTitle}
                onChange={(e) => setSourceDraftTitle(e.target.value)}
                placeholder="Source title..."
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
              />
              <input
                value={sourceDraftAxes}
                onChange={(e) => setSourceDraftAxes(e.target.value)}
                placeholder="Target axes (e.g. HEART <-> BRAIN)"
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
              />
              <select
                value={sourceDraftType}
                onChange={(e) =>
                  setSourceDraftType(
                    e.target.value as SupplementaryResearchSource["identifierType"]
                  )
                }
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
              >
                <option value="PMID">PMID</option>
                <option value="DOI">DOI</option>
                <option value="PMCID">PMCID</option>
                <option value="PROVISIONAL_SLOT">PROVISIONAL_SLOT</option>
              </select>
              <input
                value={sourceDraftValue}
                onChange={(e) => setSourceDraftValue(e.target.value)}
                placeholder="Identifier (enter UNKNOWN to test hold)"
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={handleAddSource}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 font-bold cursor-pointer"
            >
              Append Source (Fail-Closed Check)
            </button>
          </div>
        </section>

        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-cyan-200">
                FAIL-CLOSED CAPSULE PARSER &amp; LEDGER CHAIN
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                parsedCapsule.valid
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-rose-500/20 text-rose-300"
              }`}
            >
              {parsedCapsule.valid ? "CAPSULE VALID" : "CAPSULE HOLD"}
            </span>
          </div>
          <textarea
            rows={7}
            value={capsuleBlockText}
            onChange={(e) => setCapsuleBlockText(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-200"
          />
          {!parsedCapsule.valid && (
            <div className="text-[11px] text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded-lg p-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{parsedCapsule.reason}</span>
            </div>
          )}
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {[...symphonyState.events].reverse().slice(0, 8).map((ev) => (
              <div
                key={ev.eventId}
                className="bg-slate-950 border border-slate-800 rounded-lg p-2 text-[10px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-cyan-300">
                    #{ev.seq} {ev.eventId} [{ev.actionType}]
                  </span>
                  <span className="text-slate-500">
                    {ev.eventHash.slice(0, 14)}…
                  </span>
                </div>
                <div className="text-slate-300 mt-0.5">{ev.summary}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* SECTION 4: 8 NEXT_ACTIONS Checklist */}
      <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-100">
              4. NEXT_ACTIONS ROADMAP (01–08 — VERIFY_BEFORE_INTEGRATION)
            </h3>
          </div>
          <span className="text-[10px] text-slate-400">
            Requires explicit verification note before marking COMPLETED_WITH_EVIDENCE
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {symphonyState.nextActions.map((act) => (
            <div
              key={act.code}
              className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-300">
                  {act.step} {act.code}
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                    act.status === "COMPLETED_WITH_EVIDENCE"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : act.status === "IN_REVIEW"
                        ? "bg-cyan-500/20 text-cyan-300"
                        : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {act.status}
                </span>
              </div>
              <div className="text-[11px] text-slate-300">{act.description}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Verification evidence note..."
                  value={actionNotes[act.code] ?? act.evidenceNote}
                  onChange={(e) =>
                    setActionNotes((prev) => ({
                      ...prev,
                      [act.code]: e.target.value,
                    }))
                  }
                  className="flex-1 min-w-[160px] bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => handleNextActionUpdate(act.code, "IN_REVIEW")}
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-cyan-300 cursor-pointer"
                >
                  IN_REVIEW
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleNextActionUpdate(act.code, "COMPLETED_WITH_EVIDENCE")
                  }
                  className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-[10px] font-bold text-emerald-200 cursor-pointer"
                >
                  COMPLETE
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
