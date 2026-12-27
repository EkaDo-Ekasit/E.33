import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileWarning,
  FolderGit2,
  GitBranch,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { sha256Hex } from "../utils/arayaTimeCell";
import {
  appendRun097ALedgerEntry,
  auditMemoryHistoryDeduplication,
  CancerBoundaryCommand,
  createInitialCancerBoundaryState,
  evaluatePersonAgentSeparationGuard,
  evaluateRun097AGate,
  loadRun097ALedger,
  RUN097A_CANCER_BOUNDARY,
  RUN097A_CANCER_COMMANDS,
  RUN097A_CANONICAL_MEMORY,
  RUN097A_DUPLICATE_AFFECTED_FILES,
  RUN097A_FUTURE_APPROVAL_STEPS,
  RUN097A_GLOBAL_GAP,
  RUN097A_METADATA,
  RUN097A_METADATA_GAPS,
  RUN097A_OBJECTIVES,
  RUN097A_PERSON_AGENT_SEPARATION,
  RUN097A_REPOSITORIES,
  RUN097A_REQUIRED_CONTRACT_FIELDS,
  RUN097A_ROOM_POLICIES,
  RUN097A_SOURCE_METRICS,
  RUN097A_STATUS,
  RUN097A_VALIDATION_LIMITS,
  Run097AGatedAction,
  Run097ALedgerEntry,
  Run097AExportSummary,
  runAllRun097ASelfTests,
  saveRun097ALedger,
  stepCancerSimulationSandbox,
  summarizeRun097AForExport,
  validateFileMemoryContract,
  verifyRun097ALedger,
} from "../utils/run097MemoryReconciliation";

interface Run097MemoryReconciliationViewProps {
  onSummaryChange?: (summary: Run097AExportSummary) => void;
  onEmitRun097AFrame?: (ledger: Run097ALedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: Run097ALedgerEntry[],
    label: string
  ) => void;
}

const GATED_ACTIONS: Run097AGatedAction[] = [
  "FILE_CREATION",
  "BRANCH_CREATION",
  "COMMIT",
  "PULL_REQUEST",
  "MERGE",
  "DEPLOY",
  "CONNECTOR_ACTIVATION",
  "REWRITE_RUN096_MEMORY",
  "READ_ONLY_AUDIT",
  "LOG_RECONCILIATION_EVENT",
  "EXPORT_REVIEW_ADDENDUM",
];

export const Run097MemoryReconciliationView: React.FC<
  Run097MemoryReconciliationViewProps
> = ({ onSummaryChange, onEmitRun097AFrame, onTriggerKhandhaIntake }) => {
  const [ledger, setLedger] = useState<Run097ALedgerEntry[]>(() =>
    loadRun097ALedger()
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllRun097ASelfTests()
  );
  const [contractMode, setContractMode] = useState<"VALID" | "PLACEHOLDER">(
    "VALID"
  );
  const [sepClaimEndorsement, setSepClaimEndorsement] = useState(false);
  const [sepPrivateData, setSepPrivateData] = useState(false);
  const [sepCopyFullPersonal, setSepCopyFullPersonal] = useState(false);
  const [cancerState, setCancerState] = useState(() =>
    createInitialCancerBoundaryState()
  );
  const [selectedAction, setSelectedAction] =
    useState<Run097AGatedAction>("FILE_CREATION");
  const [customSummary, setCustomSummary] = useState("");
  const [customDedupKey, setCustomDedupKey] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<Run097ALedgerEntry["category"]>("REVIEW_NOTE");

  const verify = useMemo(() => verifyRun097ALedger(ledger), [ledger]);
  const summary = useMemo(() => summarizeRun097AForExport(ledger), [ledger]);

  const contractCheck = useMemo(() => {
    const sampleBytes = '{"memory":"NS-TC-000001-MEMORY-RUN096"}';
    if (contractMode === "VALID") {
      return validateFileMemoryContract(
        {
          MASTER_BOARD: "NS-TC-000001",
          CELL_ID: "NS-TC-000001",
          CURRENT_RUN: "RUN097",
          EVENT_ID: "EVT-RUN097-AUDIT-001",
          SEQUENCE: 1,
          TIMESTAMP_UTC: "2026-12-13T04:11:39.000Z",
          REPOSITORY: "EkaDo-Ekasit/ekadonis-api",
          FILE_PATH: "NEBULA/MEMORY/NS-TC-000001_CONTINUITY_MEMORY_RUN096.json",
          MEMORY_ID: "NS-TC-000001-MEMORY-RUN096",
          MEMORY_ROLE: "CANONICAL",
          SOURCE_PROVENANCE: "RUN096_CONTINUITY_ARTIFACT",
          CONTENT_HASH: sha256Hex(sampleBytes),
          STORAGE: "APPEND_ONLY",
          NO_FABRICATED_DATA: true,
          BIO_SIMULATION_ONLY: true,
        },
        sampleBytes
      );
    }
    return validateFileMemoryContract({
      MASTER_BOARD: "NS-TC-000001",
      MEMORY_ID: "PLACEHOLDER",
      NO_FABRICATED_DATA: false,
      BIO_SIMULATION_ONLY: true,
    });
  }, [contractMode]);

  const dedupAudit = useMemo(
    () =>
      auditMemoryHistoryDeduplication([
        {
          memoryId: "NS-TC-000001-MEMORY-RUN096",
          eventId: "RUN096-HIST-01",
          contentHash: sha256Hex("RUN096_INTEGRATION_MAP"),
          sourceFile: RUN097A_DUPLICATE_AFFECTED_FILES[0],
          summary: "Original history entry",
        },
        {
          memoryId: "NS-TC-000001-MEMORY-RUN096",
          eventId: "RUN096-HIST-01",
          contentHash: sha256Hex("RUN096_INTEGRATION_MAP"),
          sourceFile: `${RUN097A_DUPLICATE_AFFECTED_FILES[0]} [dup]`,
          summary: "Duplicate MEMORY_ID+EVENT_ID entry preserved",
        },
        {
          memoryId: "NS-TC-000001-MEMORY-RUN096",
          eventId: "RUN096-HIST-02",
          contentHash: sha256Hex("CANCER_PUBLIC_REF"),
          sourceFile: RUN097A_DUPLICATE_AFFECTED_FILES[2],
          summary: "Distinct event sharing canonical MEMORY_ID",
        },
      ]),
    []
  );

  const separationGuard = useMemo(
    () =>
      evaluatePersonAgentSeparationGuard({
        claimsRealPersonOperatesOrEndorses: sepClaimEndorsement,
        includesPrivatePersonalData: sepPrivateData,
        copiesFullPersonalMemoryToSatelliteRepo: sepCopyFullPersonal,
      }),
    [sepClaimEndorsement, sepPrivateData, sepCopyFullPersonal]
  );

  const gateDecision = useMemo(
    () => evaluateRun097AGate(selectedAction),
    [selectedAction]
  );

  useEffect(() => {
    saveRun097ALedger(ledger);
    onSummaryChange?.(summary);
  }, [ledger, summary, onSummaryChange]);

  const handleRunSelfTests = () => {
    const res = runAllRun097ASelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(
        `RUN097-A Self-Tests Passed (${res.passedCount}/${res.totalChecks})`
      );
    } else {
      toast.error(
        `RUN097-A Self-Tests Failed (${res.passedCount}/${res.totalChecks})`
      );
    }
  };

  const handleCancerCommand = (cmd: CancerBoundaryCommand) => {
    const next = stepCancerSimulationSandbox(cancerState, cmd);
    setCancerState(next);
    toast.info(`Cancer Boundary Sandbox: ${cmd}`, {
      description: next.note,
    });
  };

  const handleAppendLedger = (e: React.FormEvent) => {
    e.preventDefault();
    const res = appendRun097ALedgerEntry(ledger, {
      category: selectedCategory,
      summary: customSummary,
      dedupKey: customDedupKey || undefined,
    });
    if (!res.appended) {
      toast.error(
        res.duplicateBlocked
          ? "Duplicate Blocked (DUPLICATE_CHECK=ENABLED)"
          : "Append Rejected",
        { description: res.reason }
      );
      return;
    }
    setLedger(res.ledger);
    setCustomSummary("");
    setCustomDedupKey("");
    toast.success("Appended RUN097-A Review Note", {
      description: res.reason,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-sky-500/40 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-sky-500/20 text-sky-300 border border-sky-400/40">
                {RUN097A_METADATA.documentId}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                STATUS={RUN097A_METADATA.status}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40">
                EXECUTION_MODE={RUN097A_METADATA.executionMode}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                NO_FABRICATED_DATA=TRUE · BIO_SIMULATION_ONLY=TRUE
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              NS-TC-000001 / RUN097-A — Memory Reconciliation Addendum
            </h2>
            <p className="text-sm text-slate-400 mt-1 font-mono">
              MASTER_BOARD={RUN097A_METADATA.masterBoard} · ENGINE=
              {RUN097A_METADATA.engine} · SOURCE={RUN097A_METADATA.sourceRun} →
              PARENT={RUN097A_METADATA.parentRun} → CURRENT=
              {RUN097A_METADATA.currentRun} · STORAGE=
              {RUN097A_METADATA.storage}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              Run {selfTestReport.passedCount}/{selfTestReport.totalChecks}{" "}
              Self-Tests
            </button>
            <button
              onClick={() => onEmitRun097AFrame?.(ledger)}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <Radio className="w-4 h-4" />
              Emit S.E.33 Frame
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, RUN097A_METADATA.documentId)
              }
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Khandha Intake
            </button>
          </div>
        </div>

        {/* Self-Test Strip */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {selfTestReport.checks.map((c) => (
            <div
              key={c.id}
              className={`px-3 py-2 rounded-lg border text-xs font-mono ${
                c.passed
                  ? "bg-emerald-950/30 border-emerald-500/30 text-emerald-200"
                  : "bg-rose-950/30 border-rose-500/40 text-rose-200"
              }`}
            >
              <div className="font-bold">
                [{c.passed ? "PASS" : "FAIL"}] {c.id}
              </div>
              <div className="text-[11px] opacity-80">{c.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 1, 2 & 3: Canonical Memory + Objectives + Reconciliation Scope */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300 flex items-center gap-2">
              <Database className="w-4 h-4" /> 2. Canonical Memory &amp; Policy
            </h3>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              IMMUTABLE_HISTORY=TRUE
            </span>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 font-mono text-xs space-y-1.5">
            <div>
              <span className="text-slate-400">MEMORY_ID:</span>{" "}
              <span className="text-sky-300 font-bold">
                {RUN097A_CANONICAL_MEMORY.memoryId}
              </span>
            </div>
            <div>
              <span className="text-slate-400">REPOSITORY:</span>{" "}
              <span className="text-slate-200">
                {RUN097A_CANONICAL_MEMORY.repository}
              </span>
            </div>
            <div className="break-all">
              <span className="text-slate-400">PATH:</span>{" "}
              <span className="text-cyan-300">
                {RUN097A_CANONICAL_MEMORY.path}
              </span>
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <span className="text-amber-300">
                STATUS={RUN097A_CANONICAL_MEMORY.status}
              </span>
              <span className="text-rose-300">
                REWRITE_EXISTING_MEMORY=FALSE
              </span>
              <span className="text-emerald-300">CELL_COUNT=1</span>
            </div>
            <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
              {RUN097A_CANONICAL_MEMORY.cellCountNote}
            </p>
          </div>

          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            1. Eight Reconciliation Objectives
          </h4>
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-300">
            {RUN097A_OBJECTIVES.map((obj, idx) => (
              <li
                key={obj}
                className="bg-slate-950/60 border border-slate-800/80 rounded px-2.5 py-1.5"
              >
                <span className="font-mono text-sky-400 mr-1.5">
                  {idx + 1}.
                </span>
                {obj}
              </li>
            ))}
          </ol>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <FolderGit2 className="w-4 h-4" /> 3. Reconciliation Scope (4
              Repositories)
            </h3>
            <span className="text-xs font-mono text-slate-400">
              RUN096: {RUN097A_SOURCE_METRICS.run096.filesRead} files /{" "}
              {RUN097A_SOURCE_METRICS.run096.jsonFilesParsed} JSON parsed
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">RUN087 SOURCE</div>
              <div className="text-slate-100 font-bold mt-0.5">
                {RUN097A_SOURCE_METRICS.run087.repository}
              </div>
              <div className="text-cyan-300">
                FILES_READ={RUN097A_SOURCE_METRICS.run087.filesRead}
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">RUN096 SCOPE</div>
              <div className="text-slate-100 font-bold mt-0.5">
                REPOSITORIES={RUN097A_SOURCE_METRICS.run096.repositories}
              </div>
              <div className="text-emerald-300">
                JSON_PARSE={RUN097A_VALIDATION_LIMITS.JSON_PARSE}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {RUN097A_REPOSITORIES.map((r, i) => (
              <div
                key={r.repository}
                className="flex items-center justify-between bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono"
              >
                <span className="text-slate-200">
                  {i + 1}. {r.repository}
                </span>
                <span className="text-sky-300">{r.role}</span>
              </div>
            ))}
          </div>

          <div className="bg-amber-950/20 border border-amber-500/30 rounded-lg p-3 text-xs font-mono space-y-1">
            <div className="font-bold text-amber-300">VALIDATION_LIMITS</div>
            <div className="flex flex-wrap gap-3 text-slate-300">
              <span>UNIT_TESTS={RUN097A_VALIDATION_LIMITS.UNIT_TESTS}</span>
              <span>CI_COMPLETE={RUN097A_VALIDATION_LIMITS.CI_COMPLETE}</span>
              <span>
                ALL_ACCOUNT_FILES={RUN097A_VALIDATION_LIMITS.ALL_ACCOUNT_FILES}
              </span>
              <span>
                ALL_CONNECTORS={RUN097A_VALIDATION_LIMITS.ALL_CONNECTORS}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: Findings (6 Duplicate Files + 2 Metadata Gaps + Global Gap) */}
      <div className="bg-slate-900/80 border border-amber-500/30 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-amber-300 flex items-center gap-2">
            <FileWarning className="w-4 h-4" /> 4. Findings — Duplicate Memory
            IDs &amp; Metadata Gaps
          </h3>
          <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
            FILES_WITH_DUPLICATE_MEMORY_ID_ENTRIES=
            {RUN097A_DUPLICATE_AFFECTED_FILES.length}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-mono text-slate-400">
              AFFECTED FILES (Same Memory ID twice in history array — do NOT
              delete or rewrite original RUN096 entries):
            </div>
            {RUN097A_DUPLICATE_AFFECTED_FILES.map((path, idx) => (
              <div
                key={path}
                className="bg-slate-950/80 border border-slate-800 rounded px-3 py-1.5 text-xs font-mono text-amber-200 break-all"
              >
                {idx + 1}. {path}
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono text-slate-400">
              METADATA_FINDINGS &amp; GLOBAL_GAP:
            </div>
            {RUN097A_METADATA_GAPS.map((item) => (
              <div
                key={item.file}
                className="bg-slate-950/80 border border-rose-500/30 rounded-lg p-3 text-xs font-mono space-y-1"
              >
                <div className="text-rose-300 font-bold break-all">
                  {item.file}
                </div>
                {item.gaps.map((g) => (
                  <div key={g} className="text-slate-300">
                    • GAP: {g}
                  </div>
                ))}
              </div>
            ))}
            <div className="bg-slate-950/80 border border-amber-500/30 rounded-lg p-3 text-xs font-mono text-amber-200">
              <span className="font-bold">GLOBAL_GAP:</span> {RUN097A_GLOBAL_GAP}
            </div>
          </div>
        </div>
      </div>

      {/* Section 5 & 6: File-Level Memory Contract (15 Fields) + Deduplication Auditor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300">
              5. File-Level Memory Contract (15 Required Fields)
            </h3>
            <div className="flex gap-1.5">
              <button
                onClick={() => setContractMode("VALID")}
                className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer border ${
                  contractMode === "VALID"
                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
                    : "bg-slate-950 text-slate-400 border-slate-700"
                }`}
              >
                Valid Artifact
              </button>
              <button
                onClick={() => setContractMode("PLACEHOLDER")}
                className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer border ${
                  contractMode === "PLACEHOLDER"
                    ? "bg-rose-500/20 text-rose-200 border-rose-400/50"
                    : "bg-slate-950 text-slate-400 border-slate-700"
                }`}
              >
                Test Placeholder Reject
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {RUN097A_REQUIRED_CONTRACT_FIELDS.map((field) => (
              <span
                key={field}
                className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-950 border border-slate-700 text-slate-300"
              >
                {field}
              </span>
            ))}
          </div>

          <div
            className={`rounded-lg p-3 border text-xs font-mono ${
              contractCheck.valid
                ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                : "bg-rose-950/30 border-rose-500/40 text-rose-200"
            }`}
          >
            <div className="font-bold">
              {contractCheck.valid ? "CONTRACT PASS" : "CONTRACT REJECTED"}
            </div>
            <div className="mt-1 break-all">{contractCheck.reason}</div>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-purple-300">
            6. Memory History Deduplication Contract
          </h3>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs font-mono space-y-2">
            <div className="text-purple-300 font-bold">
              DEDUPLICATION_KEY = MEMORY_ID + EVENT_ID
            </div>
            <div className="text-slate-300">{dedupAudit.auditSummary}</div>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
                RUN096_DUPLICATES={dedupAudit.reconciliationStatus.RUN096_DUPLICATES}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
                ORIGINAL_RECORDS={dedupAudit.reconciliationStatus.ORIGINAL_RECORDS}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                RUN097_CORRECTION={dedupAudit.reconciliationStatus.RUN097_CORRECTION}
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-400">
            Rules: Never silently remove historical entries and never merge two
            different events solely because they share the same{" "}
            <span className="font-mono text-slate-200">MEMORY_ID</span>.
          </p>
        </div>
      </div>

      {/* Section 7 & 8: 7 Room Policies & Woranuch Agent/Person Separation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
            <GitBranch className="w-4 h-4" /> 7. Repository-to-Room Memory
            Policy ({RUN097A_ROOM_POLICIES.length} Rooms)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3">ROOM</th>
                  <th className="py-2 pr-3">REPOSITORY</th>
                  <th className="py-2 pr-3">MEMORY_ROLE</th>
                  <th className="py-2">POLICY</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {RUN097A_ROOM_POLICIES.map((room) => (
                  <tr key={room.room} className="text-slate-200">
                    <td className="py-2 pr-3 text-cyan-300 font-semibold">
                      {room.room}
                    </td>
                    <td className="py-2 pr-3 break-all">{room.repository}</td>
                    <td className="py-2 pr-3 text-amber-200">
                      {room.memoryRole}
                    </td>
                    <td className="py-2 text-emerald-300">{room.policy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
            <UserCheck className="w-4 h-4" /> 8. Woranuch Agent &amp; Public
            Person Separation
          </h3>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs font-mono space-y-1">
            <div>
              <span className="text-slate-400">AGENT_ID:</span>{" "}
              <span className="text-sky-300">
                {RUN097A_PERSON_AGENT_SEPARATION.agentId}
              </span>
            </div>
            <div>
              <span className="text-slate-400">AGENT_STATUS:</span>{" "}
              <span className="text-amber-300">
                {RUN097A_PERSON_AGENT_SEPARATION.agentStatus}
              </span>
            </div>
            <div>
              <span className="text-slate-400">PERSON_REF_ID:</span>{" "}
              <span className="text-emerald-300">
                {RUN097A_PERSON_AGENT_SEPARATION.publicPersonReferenceId}
              </span>
            </div>
            <div className="text-slate-400 pt-1">
              ENDORSEMENT_CLAIM=DISABLED · PRIVATE_DATA_COLLECTION=DISABLED
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={sepClaimEndorsement}
                onChange={(e) => setSepClaimEndorsement(e.target.checked)}
              />
              Simulate endorsement / operator claim
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={sepPrivateData}
                onChange={(e) => setSepPrivateData(e.target.checked)}
              />
              Simulate private personal data intake
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={sepCopyFullPersonal}
                onChange={(e) => setSepCopyFullPersonal(e.target.checked)}
              />
              Simulate copying full memory to satellite repo
            </label>
          </div>

          <div
            className={`rounded-lg p-2.5 border text-xs font-mono ${
              separationGuard.compliant
                ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                : "bg-rose-950/30 border-rose-500/40 text-rose-200"
            }`}
          >
            {separationGuard.reason}
          </div>
        </div>
      </div>

      {/* Section 9: Cancer Simulation Memory Boundary Sandbox */}
      <div className="bg-slate-900/80 border border-rose-500/30 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> 9. Cancer Simulation Memory
            Boundary ({RUN097A_CANCER_BOUNDARY.extractId})
          </h3>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-500/40">
              MODE={RUN097A_CANCER_BOUNDARY.mode}
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-500/40">
              MASTER_TIME_CELL.CELL_COUNT={cancerState.masterTimeCellCount}{" "}
              (INVARIANT)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">SYNTHETIC_POPULATION</div>
            <div className="text-xl font-bold text-rose-300">
              {cancerState.syntheticPopulation} /{" "}
              {RUN097A_CANCER_BOUNDARY.maxCells}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">GENERATION</div>
            <div className="text-xl font-bold text-amber-300">
              {cancerState.generation} / {RUN097A_CANCER_BOUNDARY.generations}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">MASTER CELL_COUNT</div>
            <div className="text-xl font-bold text-emerald-300">
              {cancerState.masterTimeCellCount}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">CONTAINMENT / STOP</div>
            <div className="text-sm font-bold text-cyan-300 mt-1">
              {cancerState.contained ? "CONTAINED" : "FREE"} ·{" "}
              {cancerState.stopped ? "STOPPED" : "RUNNING"}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {RUN097A_CANCER_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              onClick={() => handleCancerCommand(cmd)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer transition"
            >
              {cmd}
            </button>
          ))}
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs font-mono text-slate-300 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>{cancerState.note}</span>
          <span className="text-rose-300 shrink-0">
            BIOLOGICAL_ACTION=DISABLED · WET_LAB=DISABLED · NETWORK=DISABLED
          </span>
        </div>
      </div>

      {/* Section 10 & 11: Read-Only Approval Gate + Append-Only SHA-256 Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-amber-300 flex items-center gap-2">
            <Lock className="w-4 h-4" /> 10 &amp; 11. Read-Only Gate &amp;
            Future Approval Plan
          </h3>

          <div className="flex flex-wrap gap-1.5">
            {GATED_ACTIONS.map((act) => (
              <button
                key={act}
                onClick={() => setSelectedAction(act)}
                className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                  selectedAction === act
                    ? "bg-sky-500/25 border-sky-400 text-sky-200"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {act}
              </button>
            ))}
          </div>

          <div
            className={`rounded-lg p-3 border text-xs font-mono ${
              gateDecision.allowed
                ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                : "bg-rose-950/30 border-rose-500/40 text-rose-200"
            }`}
          >
            <div className="font-bold">
              [{gateDecision.allowed ? "ALLOWED" : "BLOCKED"}]{" "}
              {gateDecision.policyFlag}
            </div>
            <div className="mt-1">{gateDecision.reason}</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-mono">
            {RUN097A_FUTURE_APPROVAL_STEPS.map((step) => (
              <div
                key={step}
                className="bg-slate-950/70 border border-slate-800 rounded px-2.5 py-1.5 text-slate-300"
              >
                {step}
              </div>
            ))}
          </div>

          <div className="text-xs font-mono text-slate-400 border-t border-slate-800 pt-2 flex flex-wrap gap-3">
            <span>
              RUN097_A_FILE_CREATED={String(RUN097A_STATUS.RUN097_A_FILE_CREATED).toUpperCase()}
            </span>
            <span>
              RUN097_A_GITHUB_WRITE={String(RUN097A_STATUS.RUN097_A_GITHUB_WRITE).toUpperCase()}
            </span>
            <span>
              RUN097_A_PULL_REQUEST={String(RUN097A_STATUS.RUN097_A_PULL_REQUEST).toUpperCase()}
            </span>
          </div>
        </div>

        {/* Append-Only SHA-256 Ledger */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Append-Only Review Ledger (
              {verify.totalEntries} entries)
            </h3>
            <span className="text-xs font-mono text-emerald-300">
              CHAIN={verify.valid ? "VALID" : "INVALID"}
            </span>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {ledger.map((item) => (
              <div
                key={item.seq}
                className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 text-xs font-mono space-y-1"
              >
                <div className="flex items-center justify-between text-sky-300">
                  <span>
                    #{item.seq} [{item.category}] {item.dedupKey}
                  </span>
                  <span className="text-slate-500">
                    {item.recordedAtUtc.slice(0, 19)}Z
                  </span>
                </div>
                <div className="text-slate-200">{item.summary}</div>
                <div className="text-[10px] text-slate-500 break-all">
                  SHA-256: {item.hash}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAppendLedger} className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(
                    e.target.value as Run097ALedgerEntry["category"]
                  )
                }
                className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono text-slate-200"
              >
                <option value="REVIEW_NOTE">REVIEW_NOTE</option>
                <option value="CANONICAL">CANONICAL</option>
                <option value="DUPLICATE_FINDING">DUPLICATE_FINDING</option>
                <option value="METADATA_GAP">METADATA_GAP</option>
                <option value="ROOM_POLICY">ROOM_POLICY</option>
                <option value="CANCER_BOUNDARY">CANCER_BOUNDARY</option>
              </select>
              <input
                type="text"
                value={customDedupKey}
                onChange={(e) => setCustomDedupKey(e.target.value)}
                placeholder="Optional dedupKey (e.g. RUN097A:REVIEW_01)"
                className="flex-1 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono text-slate-200"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customSummary}
                onChange={(e) => setCustomSummary(e.target.value)}
                placeholder="Append read-only reconciliation note (DUPLICATE_CHECK=ENABLED)..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono text-slate-200"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 cursor-pointer"
              >
                Append
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
