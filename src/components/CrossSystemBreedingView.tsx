import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  ClipboardCopy,
  Database,
  Download,
  GitBranch,
  Link2,
  Lock,
  Play,
  PlusCircle,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendSourceTimeRecord,
  BIOLOGICAL_GUARDRAILS,
  breedCrossSystemLink,
  buildReturnFormatBox,
  CapsulePhase,
  computePairDeltaSeconds,
  CROSS_SYSTEM_CAPSULE_SPEC,
  CROSS_SYSTEM_PAIRS,
  CrossSystemChainState,
  CrossSystemExportSummary,
  CrossSystemTimeRecord,
  discoverBoardRecords,
  FOUR_SYSTEMS,
  isValidCrossSystemPair,
  loadCrossSystemState,
  OrganSystemId,
  RECIPROCAL_REVIEW_MAP,
  RelationTier,
  ReviewStatus,
  runAllCrossSystemSelfTests,
  saveCrossSystemState,
  TIME_RECORD_FIELDS,
  updateReciprocalReviewStatus,
  verifyCrossSystemChainState,
} from "../utils/crossSystemBreeding";

interface CrossSystemBreedingViewProps {
  onSummaryChange?: (summary: CrossSystemExportSummary) => void;
  onEmitCrossSystemFrame?: (state: CrossSystemChainState) => void;
  onTriggerKhandhaIntake?: (
    state: CrossSystemChainState,
    capsuleId: string
  ) => void;
}

const PHASES: CapsulePhase[] = [
  "BASELINE",
  "PERTURBATION",
  "RESPONSE",
  "WASHOUT_STOP",
  "RECOVERY",
];

const TIERS: RelationTier[] = [
  "temporal",
  "anatomical",
  "physiological",
  "molecular",
  "causal",
];

export const CrossSystemBreedingView: React.FC<CrossSystemBreedingViewProps> = ({
  onSummaryChange,
  onEmitCrossSystemFrame,
  onTriggerKhandhaIntake,
}) => {
  const [chainState, setChainState] = useState<CrossSystemChainState>(() =>
    loadCrossSystemState()
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [systemFilter, setSystemFilter] = useState<OrganSystemId | "ALL">("ALL");
  const [showAddRecordForm, setShowAddRecordForm] = useState<boolean>(false);

  // Append Source Record draft (13 TIME RECORD fields)
  const [newRec, setNewRec] = useState<CrossSystemTimeRecord>(() => ({
    event_id: "EVT-HRT-002",
    source_system: "HEART",
    source_board: "BOARD_HEART_G01_BIOTELEMETRY",
    source_record_id: "G01_NEXT-CARDIAC-0002",
    source_timestamp: "2026-12-09T03:24:10+07:00",
    timestamp_timezone: "Asia/Bangkok",
    phase: "RESPONSE",
    observation: "Simulated peripheral rhythm recovery curve (non-clinical)",
    measurement_unit: "BPM / coherence index",
    method: "G01_NEXT ODE Simulation",
    evidence_source: "INTERNAL_STUDIO:SIM_RUN_LOCAL",
    confidence_status: "SIMULATION_ONLY",
    parent_record_id: "EVT-HRT-001",
  }));

  // 10-Step Breeding Builder state
  const [recordAId, setRecordAId] = useState<string>("EVT-HRT-001");
  const [recordBId, setRecordBId] = useState<string>("EVT-BRN-001");
  const [breedObservation, setBreedObservation] = useState<string>(
    "Heart baseline rhythm precedes Brain Khandha perturbation across separate studio boards."
  );
  const [breedHypothesis, setBreedHypothesis] = useState<string>(
    "Temporal alignment reflects sequenced simulation intake rather than proven physiological transfer."
  );
  const [breedInterpretation, setBreedInterpretation] = useState<string>(
    "Both timestamps are preserved verbatim without forcing alignment; reciprocal review required."
  );
  const [proposedTier, setProposedTier] = useState<RelationTier>("temporal");
  const [causalEvidenceRef, setCausalEvidenceRef] = useState<string>(
    "SIM_CHRONO_LOG_ONLY"
  );

  // Reciprocal Review state
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewEvidenceFlags, setReviewEvidenceFlags] = useState<
    Record<string, boolean>
  >({});

  // Target board labels for RETURN FORMAT
  const [targetBoard, setTargetBoard] = useState<string>("NEBULA_N001_STUDIO_TARGET");
  const [nextBoard, setNextBoard] = useState<string>(
    "BRAIN_KIDNEY_LYMPHATIC_RECIPROCAL_QUEUE"
  );

  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllCrossSystemSelfTests
  > | null>(null);

  const chainValid = useMemo(
    () => verifyCrossSystemChainState(chainState),
    [chainState]
  );

  const discoveredRecords = useMemo(
    () => discoverBoardRecords(chainState.records, searchQuery, systemFilter),
    [chainState.records, searchQuery, systemFilter]
  );

  const selectedRecA = useMemo(
    () => chainState.records.find((r) => r.event_id === recordAId),
    [chainState.records, recordAId]
  );
  const selectedRecB = useMemo(
    () => chainState.records.find((r) => r.event_id === recordBId),
    [chainState.records, recordBId]
  );

  const pairDelta = useMemo(() => {
    if (!selectedRecA || !selectedRecB) return null;
    return computePairDeltaSeconds(
      selectedRecA.source_timestamp,
      selectedRecB.source_timestamp
    );
  }, [selectedRecA, selectedRecB]);

  const pairIsDistinct = useMemo(() => {
    if (!selectedRecA || !selectedRecB) return false;
    return isValidCrossSystemPair(
      selectedRecA.source_system,
      selectedRecB.source_system
    );
  }, [selectedRecA, selectedRecB]);

  const returnFormatBox = useMemo(
    () => buildReturnFormatBox(chainState, targetBoard, nextBoard),
    [chainState, targetBoard, nextBoard]
  );

  const exportSummary: CrossSystemExportSummary = useMemo(
    () => ({
      capsuleId: CROSS_SYSTEM_CAPSULE_SPEC.capsuleId,
      concept: CROSS_SYSTEM_CAPSULE_SPEC.concept,
      recordCount: chainState.records.length,
      linkCount: chainState.links.length,
      conflictCount: chainState.conflicts.length,
      pendingReviewCount: chainState.reviews.filter((r) => r.status === "PENDING")
        .length,
      ledgerHash: chainState.ledgerHash,
      valid: chainValid,
    }),
    [chainState, chainValid]
  );

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveCrossSystemState(chainState);
  }, [chainState]);

  const handleRunSelfTest = () => {
    const report = runAllCrossSystemSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `Cross-System Breeding Self-Test: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(
        `Cross-System Self-Test Failed (${report.passedCount}/${report.totalChecks})`
      );
    }
  };

  const handleAppendRecord = () => {
    const res = appendSourceTimeRecord(chainState, {
      ...newRec,
      event_id: newRec.event_id.trim(),
    });
    if (!res.ok) {
      toast.error(`RECORD HOLD: ${res.errors[0] ?? "INVALID_TIME_RECORD"}`);
      return;
    }
    setChainState(res.nextState);
    toast.success(`Appended Source Time Record ${newRec.event_id}`, {
      description: `System=${newRec.source_system} · Preserved timestamp=${newRec.source_timestamp}`,
    });
  };

  const handleBreedLink = () => {
    try {
      const result = breedCrossSystemLink(chainState, {
        recordAId,
        recordBId,
        observation: breedObservation,
        hypothesis: breedHypothesis,
        interpretation: breedInterpretation,
        proposedTier,
        causalEvidenceRef,
      });
      setChainState(result.nextState);
      if (result.addedConflicts.length > 0) {
        toast.warning(
          `Bred ${result.link.linkId} with ${result.addedConflicts.length} Guardrail/Causal Conflict(s)`,
          {
            description: `Highest supported tier: ${result.link.highestSupportedTier} · Status: ${result.link.reviewStatus}`,
          }
        );
      } else {
        toast.success(`Bred Cross-System Link ${result.link.linkId}`, {
          description: `${result.link.systemPair} · Dual timestamps kept verbatim · Review=${result.link.reviewStatus}`,
        });
      }
    } catch (error) {
      toast.error("BREEDING HOLD", {
        description:
          error instanceof Error ? error.message : "Failed to breed cross-link.",
      });
    }
  };

  const handleReviewAction = (reviewId: string, nextStatus: ReviewStatus) => {
    const note = reviewNotes[reviewId] ?? "";
    const hasEvidence = Boolean(reviewEvidenceFlags[reviewId]);
    const res = updateReciprocalReviewStatus(
      chainState,
      reviewId,
      nextStatus,
      note,
      hasEvidence
    );
    if (!res.ok) {
      toast.error(res.reason ?? "NO_AUTOMATIC_APPROVAL");
      return;
    }
    setChainState(res.nextState);
    toast.success(`Updated Review ${reviewId} -> ${nextStatus}`);
  };

  const handleCopyReturnFormat = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(returnFormatBox);
      }
      toast.success("Copied 10-Key RETURN FORMAT Capsule Box");
    } catch {
      toast.info("Clipboard blocked — select text inside the RETURN FORMAT panel.");
    }
  };

  const handleDownloadCapsuleJson = () => {
    try {
      const payload = {
        spec: CROSS_SYSTEM_CAPSULE_SPEC,
        fourSystems: FOUR_SYSTEMS,
        crossSystemPairs: CROSS_SYSTEM_PAIRS,
        reciprocalReviewMap: RECIPROCAL_REVIEW_MAP,
        biologicalGuardrails: BIOLOGICAL_GUARDRAILS.map((g) => ({
          id: g.id,
          rule: g.rule,
        })),
        chainValid,
        chainState,
        returnFormat: returnFormatBox,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "n001_cross_system_time_echo_capsule.json";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success("Downloaded Portable Cross-System Breeding Capsule JSON");
    } catch (error) {
      toast.error("Capsule Export Failed", {
        description:
          error instanceof Error ? error.message : "Unable to export JSON",
      });
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header & Capsule Governance Strip */}
      <section className="bg-slate-900/90 border border-amber-500/35 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300">
                <Sparkles className="w-5 h-5" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-amber-200 tracking-tight">
                {CROSS_SYSTEM_CAPSULE_SPEC.capsuleId}
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-500/40">
                CONCEPT={CROSS_SYSTEM_CAPSULE_SPEC.concept}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/40">
                ROOT={CROSS_SYSTEM_CAPSULE_SPEC.root}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/40">
                STATUS={CROSS_SYSTEM_CAPSULE_SPEC.status}
              </span>
            </div>

            <p className="text-slate-400 text-[11px] max-w-4xl">
              PROJECT=<strong className="text-slate-200">{CROSS_SYSTEM_CAPSULE_SPEC.project}</strong> · MODE=
              <span className="text-cyan-300">{CROSS_SYSTEM_CAPSULE_SPEC.mode}</span> · TIME_AXIS=
              <span className="text-amber-300">{CROSS_SYSTEM_CAPSULE_SPEC.timeAxis}</span> ·{" "}
              {CROSS_SYSTEM_CAPSULE_SPEC.versionPolicy} · SIMULATION_ONLY · {CROSS_SYSTEM_CAPSULE_SPEC.encoding}
            </p>

            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-emerald-300">
                SHA256_CHAIN={chainValid ? "VALID" : "TAMPER_HOLD"} (seq={chainState.seq})
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-cyan-300">
                RECORDS={chainState.records.length} · CROSS_LINKS={chainState.links.length}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300">
                CONFLICTS={chainState.conflicts.length} · PENDING_REVIEWS=
                {chainState.reviews.filter((r) => r.status === "PENDING").length}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-rose-300">
                NO_AUTOMATIC_APPROVAL · USER_PROVIDED != VERIFIED · KEEP_BOTH_TIMESTAMPS
              </span>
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
              onClick={() => onEmitCrossSystemFrame?.(chainState)}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Radio className="w-3.5 h-3.5" />
              Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  chainState,
                  CROSS_SYSTEM_CAPSULE_SPEC.capsuleId
                )
              }
              className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Brain className="w-3.5 h-3.5" />
              Log Khandha Intake
            </button>
            <button
              type="button"
              onClick={handleCopyReturnFormat}
              className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              Copy RETURN FORMAT
            </button>
            <button
              type="button"
              onClick={handleDownloadCapsuleJson}
              className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5 text-amber-300" />
              Download Portable Capsule JSON
            </button>
          </div>
        </div>

        {/* Self-Test Output */}
        {selfTestReport && (
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300">
                SELF-TEST VERIFICATION: {selfTestReport.passedCount}/
                {selfTestReport.totalChecks} PASSED
              </span>
              <span className="text-[10px] text-slate-400">
                PORTABLE / APPEND-ONLY · NO_AUTOMATIC_APPROVAL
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

      {/* SECTION 1: 4 Systems & Internal Studio Board Discovery */}
      <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              1. FOUR SYSTEMS &amp; SOURCE TIME RECORDS (PRESERVED ORIGINALS — 13 FIELDS)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowAddRecordForm((prev) => !prev)}
            className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            {showAddRecordForm ? "Hide Record Draft" : "Append 13-Field Time Record"}
          </button>
        </div>

        {/* 4 System Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {FOUR_SYSTEMS.map((sys) => {
            const count = chainState.records.filter(
              (r) => r.source_system === sys.id
            ).length;
            const isSelected = systemFilter === sys.id;
            return (
              <button
                key={sys.id}
                type="button"
                onClick={() =>
                  setSystemFilter((prev) => (prev === sys.id ? "ALL" : sys.id))
                }
                className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                  isSelected
                    ? "bg-amber-500/15 border-amber-400/60 text-amber-100"
                    : "bg-slate-950/80 border-slate-800 hover:border-slate-700 text-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300">
                    {sys.code} {sys.label}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 text-cyan-300 text-[10px]">
                    {count} rec
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-1 truncate">
                  {sys.studioBoard}
                </div>
                <div className="text-[10px] text-slate-500 mt-1">
                  Reciprocal peers: {RECIPROCAL_REVIEW_MAP[sys.id].join(", ")}
                </div>
              </button>
            );
          })}
        </div>

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Discover original board records (event_id, board, method, timestamp, observation)..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
            />
          </div>
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-1">
            {(["ALL", "HEART", "BRAIN", "KIDNEY", "LYMPHATIC"] as const).map(
              (sys) => (
                <button
                  key={sys}
                  type="button"
                  onClick={() => setSystemFilter(sys)}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    systemFilter === sys
                      ? "bg-cyan-500/25 text-cyan-200"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {sys}
                </button>
              )
            )}
          </div>
        </div>

        {/* Optional Append Form */}
        {showAddRecordForm && (
          <div className="bg-slate-950/90 border border-cyan-500/30 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-cyan-300">
                APPEND NEW 13-FIELD TIME RECORD (ADD MORE, NEVER ERASE)
              </span>
              <span className="text-[10px] text-slate-400">
                Required Fields: {TIME_RECORD_FIELDS.length}/13 · UNKNOWN SOURCE = HOLD
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">event_id</span>
                <input
                  value={newRec.event_id}
                  onChange={(e) =>
                    setNewRec({ ...newRec, event_id: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">source_system</span>
                <select
                  value={newRec.source_system}
                  onChange={(e) =>
                    setNewRec({
                      ...newRec,
                      source_system: e.target.value as OrganSystemId,
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                >
                  {FOUR_SYSTEMS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">source_board</span>
                <input
                  value={newRec.source_board}
                  onChange={(e) =>
                    setNewRec({ ...newRec, source_board: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">
                  source_timestamp (verbatim)
                </span>
                <input
                  value={newRec.source_timestamp}
                  onChange={(e) =>
                    setNewRec({ ...newRec, source_timestamp: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">phase</span>
                <select
                  value={newRec.phase}
                  onChange={(e) =>
                    setNewRec({
                      ...newRec,
                      phase: e.target.value as CapsulePhase,
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                >
                  {PHASES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">measurement_unit</span>
                <input
                  value={newRec.measurement_unit}
                  onChange={(e) =>
                    setNewRec({ ...newRec, measurement_unit: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">method</span>
                <input
                  value={newRec.method}
                  onChange={(e) =>
                    setNewRec({ ...newRec, method: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">evidence_source</span>
                <input
                  value={newRec.evidence_source}
                  onChange={(e) =>
                    setNewRec({ ...newRec, evidence_source: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                />
              </label>
              <label className="space-y-1 sm:col-span-2 lg:col-span-3">
                <span className="text-[10px] text-slate-400">observation</span>
                <input
                  value={newRec.observation}
                  onChange={(e) =>
                    setNewRec({ ...newRec, observation: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">parent_record_id</span>
                <input
                  value={newRec.parent_record_id}
                  onChange={(e) =>
                    setNewRec({ ...newRec, parent_record_id: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
                />
              </label>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAppendRecord}
                className="px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/50 font-bold cursor-pointer"
              >
                Commit Append-Only Time Record
              </button>
            </div>
          </div>
        )}

        {/* Discovered Records Table */}
        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase">
              <tr>
                <th className="p-2.5">event_id / parent</th>
                <th className="p-2.5">system / board</th>
                <th className="p-2.5">source_timestamp (verbatim)</th>
                <th className="p-2.5">phase</th>
                <th className="p-2.5">observation</th>
                <th className="p-2.5">evidence_source / status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
              {discoveredRecords.map((rec) => (
                <tr key={rec.event_id} className="hover:bg-slate-900/60">
                  <td className="p-2.5 align-top">
                    <div className="font-bold text-cyan-300">{rec.event_id}</div>
                    <div className="text-[10px] text-slate-500">
                      parent: {rec.parent_record_id}
                    </div>
                  </td>
                  <td className="p-2.5 align-top">
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold text-[10px]">
                      {rec.source_system}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {rec.source_board}
                    </div>
                  </td>
                  <td className="p-2.5 align-top text-slate-200 whitespace-nowrap">
                    <div>{rec.source_timestamp}</div>
                    <div className="text-[10px] text-slate-500">
                      {rec.timestamp_timezone}
                    </div>
                  </td>
                  <td className="p-2.5 align-top">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-[10px]">
                      {rec.phase}
                    </span>
                  </td>
                  <td className="p-2.5 align-top max-w-xs text-slate-300">
                    <div>{rec.observation}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {rec.method} [{rec.measurement_unit}]
                    </div>
                  </td>
                  <td className="p-2.5 align-top text-[10px]">
                    <div className="text-slate-300">{rec.evidence_source}</div>
                    <div className="text-amber-300 font-bold mt-0.5">
                      {rec.confidence_status}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 2: 10-Step Cross-System Breeding Builder */}
      <section className="bg-slate-900/80 border border-indigo-500/35 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-indigo-200">
              2. 10-STEP CROSS-SYSTEM BREEDING BUILDER (DUAL-TIMESTAMP NON-MUTATION)
            </h3>
          </div>
          <span className="text-[10px] text-slate-400">
            6 Valid Pairs: HEART&lt;-&gt;BRAIN, HEART&lt;-&gt;KIDNEY, HEART&lt;-&gt;LYMPHATIC, BRAIN&lt;-&gt;KIDNEY, BRAIN&lt;-&gt;LYMPHATIC, KIDNEY&lt;-&gt;LYMPHATIC
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2">
            <label className="block space-y-1">
              <span className="text-[10px] text-slate-400">
                Record A (Parent Origin 1)
              </span>
              <select
                value={recordAId}
                onChange={(e) => setRecordAId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-slate-100"
              >
                {chainState.records.map((r) => (
                  <option key={r.event_id} value={r.event_id}>
                    {r.event_id} [{r.source_system}] — {r.source_timestamp}
                  </option>
                ))}
              </select>
            </label>
            {selectedRecA && (
              <div className="text-[10px] text-cyan-300 bg-slate-900/70 rounded p-2">
                Preserved Timestamp A:{" "}
                <strong>{selectedRecA.source_timestamp}</strong> (
                {selectedRecA.source_system})
              </div>
            )}
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2">
            <label className="block space-y-1">
              <span className="text-[10px] text-slate-400">
                Record B (Parent Origin 2 — Must be distinct system)
              </span>
              <select
                value={recordBId}
                onChange={(e) => setRecordBId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-2 text-slate-100"
              >
                {chainState.records.map((r) => (
                  <option key={r.event_id} value={r.event_id}>
                    {r.event_id} [{r.source_system}] — {r.source_timestamp}
                  </option>
                ))}
              </select>
            </label>
            {selectedRecB && (
              <div className="text-[10px] text-amber-300 bg-slate-900/70 rounded p-2">
                Preserved Timestamp B:{" "}
                <strong>{selectedRecB.source_timestamp}</strong> (
                {selectedRecB.source_system})
              </div>
            )}
          </div>
        </div>

        {/* Non-mutating timestamp comparison preview */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            {pairIsDistinct ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            )}
            <span>
              Pair Status:{" "}
              <strong
                className={pairIsDistinct ? "text-emerald-300" : "text-rose-300"}
              >
                {pairIsDistinct
                  ? `${selectedRecA?.source_system} <-> ${selectedRecB?.source_system} VALID CROSS-SYSTEM PAIR`
                  : "INVALID PAIR (Select two distinct systems)"}
              </strong>
            </span>
          </div>
          {pairDelta && (
            <div className="text-slate-300">
              Time Delta:{" "}
              <strong className="text-amber-300">
                {pairDelta.deltaSeconds !== null
                  ? `${pairDelta.deltaSeconds}s`
                  : "UNPARSABLE"}
              </strong>{" "}
              |{" "}
              <span className="text-cyan-300">
                {pairDelta.aligned
                  ? "Timestamps Equal"
                  : "MISMATCHED -> BOTH TIMESTAMPS KEPT VERBATIM (NEVER ALIGNED)"}
              </span>
            </div>
          )}
        </div>

        {/* Epistemic Separation Fields (Step 6, 7, 8) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="text-[10px] text-cyan-300 font-bold">
              Step 6a: Observation (Observed data only)
            </span>
            <textarea
              rows={2}
              value={breedObservation}
              onChange={(e) => setBreedObservation(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-amber-300 font-bold">
              Step 6b: Hypothesis (Tentative model)
            </span>
            <textarea
              rows={2}
              value={breedHypothesis}
              onChange={(e) => setBreedHypothesis(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-purple-300 font-bold">
              Step 6c: Interpretation (Bounded meaning)
            </span>
            <textarea
              rows={2}
              value={breedInterpretation}
              onChange={(e) => setBreedInterpretation(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">
              Step 7 Validation Ladder (Proposed Tier)
            </span>
            <select
              value={proposedTier}
              onChange={(e) => setProposedTier(e.target.value as RelationTier)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-100"
            >
              {TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {tier.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">
              Causal / Primary Evidence Reference (Leave blank to test Step 8 block)
            </span>
            <input
              value={causalEvidenceRef}
              onChange={(e) => setCausalEvidenceRef(e.target.value)}
              placeholder="e.g. PMID:12345678 or leave empty to trigger DISPUTED"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-100"
            />
          </label>
          <button
            type="button"
            onClick={handleBreedLink}
            className="px-4 py-2 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 text-indigo-100 border border-indigo-400/50 font-bold cursor-pointer transition"
          >
            Execute 10-Step Breed &amp; Enqueue Review
          </button>
        </div>

        {/* Bred Cross-Links List */}
        {chainState.links.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-300">
              APPEND-ONLY CROSS-SYSTEM LINKS ({chainState.links.length})
            </div>
            <div className="grid grid-cols-1 gap-2">
              {chainState.links.map((lk) => (
                <div
                  key={lk.linkId}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-indigo-300">{lk.linkId}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-amber-300 font-bold text-[10px]">
                        {lk.systemPair}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[10px]">
                        Tier={lk.highestSupportedTier} (proposed={lk.proposedTier})
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        lk.reviewStatus === "ACCEPTED_WITH_EVIDENCE"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : lk.reviewStatus === "PENDING"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {lk.reviewStatus}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Parents: {lk.parentRecordIds.join(" + ")} · Timestamp A:{" "}
                    <span className="text-slate-200">{lk.timestampA}</span> · Timestamp B:{" "}
                    <span className="text-slate-200">{lk.timestampB}</span> (delta=
                    {lk.timestampDeltaSeconds ?? "N/A"}s)
                  </div>
                  <div className="text-[11px] text-slate-300">
                    <strong>Obs:</strong> {lk.observation} | <strong>Hyp:</strong>{" "}
                    {lk.hypothesis}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* SECTION 3: Reciprocal Review Queue & 7 Biological Guardrails */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100">
                3. RECIPROCAL REVIEW MATRIX (NO_AUTOMATIC_APPROVAL)
              </h3>
            </div>
            <span className="text-[10px] text-amber-300">
              {chainState.reviews.length} Peer Tasks
            </span>
          </div>

          {chainState.reviews.length === 0 ? (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-slate-400 text-[11px]">
              No reciprocal review tasks yet. Breed a cross-system link above to dispatch peer tasks across the non-author boards (HEART / BRAIN / KIDNEY / LYMPHATIC).
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {chainState.reviews.map((rev) => (
                <div
                  key={rev.reviewId}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300">
                      {rev.reviewId} · Reviewer: {rev.reviewerSystem}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-amber-300 font-bold text-[10px]">
                      {rev.status}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Inspecting {rev.linkId} ({rev.targetSystemA} &lt;-&gt;{" "}
                    {rev.targetSystemB}) · {rev.note}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Explicit evidence note (required to accept)..."
                      value={reviewNotes[rev.reviewId] ?? ""}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({
                          ...prev,
                          [rev.reviewId]: e.target.value,
                        }))
                      }
                      className="flex-1 min-w-[180px] bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                    />
                    <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(reviewEvidenceFlags[rev.reviewId])}
                        onChange={(e) =>
                          setReviewEvidenceFlags((prev) => ({
                            ...prev,
                            [rev.reviewId]: e.target.checked,
                          }))
                        }
                      />
                      Has Evidence
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        "ACCEPTED_WITH_EVIDENCE",
                        "DISPUTED",
                        "REJECTED",
                        "HOLD_UNKNOWN_SOURCE",
                      ] as const
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleReviewAction(rev.reviewId, st)}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-slate-900/80 border border-rose-500/30 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <h3 className="text-sm font-bold text-rose-200">
              7 BIOLOGICAL GUARDRAILS &amp; CONFLICT REGISTER
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {BIOLOGICAL_GUARDRAILS.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px]"
              >
                <span className="font-bold text-amber-300">{g.id}</span>
                <span className="text-slate-200 flex-1 ml-2">{g.rule}</span>
                <Lock className="w-3 h-3 text-emerald-400" />
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-1.5">
            <div className="text-[11px] font-bold text-rose-300">
              CONFLICT REGISTER ({chainState.conflicts.length})
            </div>
            {chainState.conflicts.length === 0 ? (
              <div className="text-[10px] text-slate-500">
                No conflicts flagged yet. Guardrail violations or unverified causal attempts appear here automatically.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {chainState.conflicts.map((cnf) => (
                  <div
                    key={cnf.conflictId}
                    className="bg-rose-950/30 border border-rose-500/35 rounded-lg p-2 text-[10px]"
                  >
                    <div className="font-bold text-rose-200">
                      {cnf.conflictId} [{cnf.severity}] · {cnf.ruleViolated}
                    </div>
                    <div className="text-rose-300/80 mt-0.5">{cnf.detail}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* SECTION 4: Lineage + Live 10-Key RETURN FORMAT Capsule Box */}
      <section className="bg-slate-900/80 border border-cyan-500/35 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-cyan-200">
              4. PORTABLE RETURN FORMAT CAPSULE OUTPUT (10 CANONICAL KEYS)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={targetBoard}
              onChange={(e) => setTargetBoard(e.target.value)}
              placeholder="BOARD_ID"
              className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-200"
            />
            <input
              value={nextBoard}
              onChange={(e) => setNextBoard(e.target.value)}
              placeholder="NEXT_BOARD"
              className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-200"
            />
          </div>
        </div>

        <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-[11px] text-emerald-300 overflow-x-auto leading-relaxed">
          {returnFormatBox}
        </pre>
      </section>
    </div>
  );
};
