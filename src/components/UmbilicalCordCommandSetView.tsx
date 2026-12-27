import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Brain,
  CheckCircle2,
  Download,
  GitBranch,
  Lock,
  Play,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import {
  BoundaryScope,
  checkCrossDomainBoundary,
  COMMAND_REGISTRY,
  evaluateStat1Y701Context,
  executeUmbilicalCommand,
  loadUmbilicalCommandLedger,
  MASTER_COMMAND_ACTIONS,
  MASTER_COMMAND_DO_NOT,
  MODULE_40_MANIFEST,
  OBSERVATION_REQUIRED_FIELDS,
  PLATFORM_TARGETS,
  runAllUmbilicalCommandSelfTests,
  saveUmbilicalCommandLedger,
  SEPARATED_DOMAINS,
  STAT1_Y701_MANIFEST,
  Stat1Value,
  UMBILICAL_COMMAND_SPEC,
  UmbilicalCommandExportSummary,
  UmbilicalCommandLedgerEntry,
  UmbilicalCommandName,
  validateEvidenceObservation,
  verifyUmbilicalCommandLedger,
} from "../utils/umbilicalCordCommandSet";

interface UmbilicalCordCommandSetViewProps {
  onSummaryChange?: (summary: UmbilicalCommandExportSummary) => void;
  onEmitCommandFrame?: (ledger: UmbilicalCommandLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: UmbilicalCommandLedgerEntry[],
    systemName: string
  ) => void;
}

type SubTab =
  | "command_domains"
  | "stat1_module_41_12"
  | "boundary_evidence"
  | "governance_platform";

export const UmbilicalCordCommandSetView: React.FC<
  UmbilicalCordCommandSetViewProps
> = ({ onSummaryChange, onEmitCommandFrame, onTriggerKhandhaIntake }) => {
  const [ledger, setLedger] = useState<UmbilicalCommandLedgerEntry[]>(() =>
    loadUmbilicalCommandLedger()
  );
  const [subTab, setSubTab] = useState<SubTab>("command_domains");
  const [lastCommandOutput, setLastCommandOutput] = useState<string>(
    "READY — Select a command from [06_COMMAND_REGISTRY] to execute (APPEND_ONLY)."
  );
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllUmbilicalCommandSelfTests
  > | null>(null);

  // [03] STAT1-Y701 interactive evaluator state
  const [totalStat1Str, setTotalStat1Str] = useState<string>("120");
  const [pY701Str, setPY701Str] = useState<string>("42");
  const [pS727Str, setPS727Str] = useState<string>("18");
  const [nuclearStr, setNuclearStr] = useState<string>("35");
  const [gasStr, setGasStr] = useState<string>("14");
  const [targetGeneStr, setTargetGeneStr] = useState<string>("2.8");
  const [cellType, setCellType] = useState<string>("HUVEC_PRIMARY_REFERENCE");
  const [assayMethod, setAssayMethod] = useState<string>("Phospho-Flow Reference");
  const [normalization, setNormalization] = useState<string>(
    "TOTAL_STAT1_RATIO"
  );
  const [qcStatus, setQcStatus] = useState<"PASS" | "HOLD" | "UNKNOWN">("PASS");

  // [04] & [05] Boundary & Evidence Observation interactive check
  const [srcDomain, setSrcDomain] = useState<BoundaryScope>("MATERNAL_DATA");
  const [dstDomain, setDstDomain] = useState<BoundaryScope>("FETAL_DATA");
  const [autoMergeAttempt, setAutoMergeAttempt] = useState<boolean>(false);
  const [obsSource, setObsSource] = useState<string>("SYNTHETIC_BENCHMARK_01");
  const [obsValue, setObsValue] = useState<string>("42.0");
  const [obsUnit, setObsUnit] = useState<string>("MFI");
  const [obsMethod, setObsMethod] = useState<string>("Phospho-Flow Assay");
  const [syntheticLabeled, setSyntheticLabeled] = useState<boolean>(true);
  const [obsResult, setObsResult] = useState<string | null>(null);

  const parseStat1Val = (s: string): Stat1Value => {
    if (!s.trim() || s.trim().toUpperCase() === "UNKNOWN") return "UNKNOWN";
    const n = Number(s);
    return Number.isFinite(n) ? n : "UNKNOWN";
  };

  const stat1Eval = useMemo(
    () =>
      evaluateStat1Y701Context({
        totalStat1: parseStat1Val(totalStat1Str),
        pStat1Y701: parseStat1Val(pY701Str),
        pStat1S727: parseStat1Val(pS727Str),
        nuclearStat1: parseStat1Val(nuclearStr),
        gasBinding: parseStat1Val(gasStr),
        targetGeneExpression: parseStat1Val(targetGeneStr),
        cellType,
        sampleTimeIso: "2026-12-11T05:51:22-08:00",
        assayMethod,
        normalization,
        qualityControlStatus: qcStatus,
      }),
    [
      totalStat1Str,
      pY701Str,
      pS727Str,
      nuclearStr,
      gasStr,
      targetGeneStr,
      cellType,
      assayMethod,
      normalization,
      qcStatus,
    ]
  );

  const boundaryCheck = useMemo(
    () =>
      checkCrossDomainBoundary({
        sourceDomain: srcDomain,
        targetDomain: dstDomain,
        automaticMergeAttempt: autoMergeAttempt,
      }),
    [srcDomain, dstDomain, autoMergeAttempt]
  );

  const ledgerCheck = useMemo(
    () => verifyUmbilicalCommandLedger(ledger),
    [ledger]
  );

  useEffect(() => {
    saveUmbilicalCommandLedger(ledger);
    const head = ledger[ledger.length - 1];
    if (head && onSummaryChange) {
      onSummaryChange({
        systemName: UMBILICAL_COMMAND_SPEC.systemName,
        masterBoard: UMBILICAL_COMMAND_SPEC.masterBoard,
        commandsCount: COMMAND_REGISTRY.length,
        domainsCount: SEPARATED_DOMAINS.length,
        stat1Module: STAT1_Y701_MANIFEST.module,
        module40Ref: MODULE_40_MANIFEST.module,
        externalConnections: "DISABLED",
        clinicalValidation: "NOT_COMPLETE",
        productionDeployment: "NOT_AUTHORIZED",
        totalEntries: ledger.length,
        latestCommand: head.record.command,
        headHash: head.entryHash,
        valid: ledgerCheck.valid,
      });
    }
  }, [ledger, ledgerCheck.valid, onSummaryChange]);

  const handleExportCapsule = () => {
    const payload = {
      spec: UMBILICAL_COMMAND_SPEC,
      masterActions: MASTER_COMMAND_ACTIONS,
      doNot: MASTER_COMMAND_DO_NOT,
      separatedDomains: SEPARATED_DOMAINS,
      module40Manifest: MODULE_40_MANIFEST,
      stat1Y701Manifest: STAT1_Y701_MANIFEST,
      commandRegistry: COMMAND_REGISTRY,
      platformTargets: PLATFORM_TARGETS,
      ledger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NS_TC_000001_UMBILICAL_CORD_COMMAND_CAPSULE.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Portable Umbilical Cord Command Capsule JSON");
  };

  const handleRunCommand = (cmd: UmbilicalCommandName) => {
    const res = executeUmbilicalCommand(ledger, cmd);
    setLedger(res.nextLedger);
    setLastCommandOutput(`[${res.command}] ${res.output}`);
    if (cmd === "EXPORT_PORTABLE_CAPSULE") {
      handleExportCapsule();
    } else {
      toast.success(`Executed ${cmd}`, {
        description: res.output,
      });
    }
  };

  const handleValidateObs = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const check = validateEvidenceObservation({
      source: obsSource,
      value: obsValue,
      unit: obsUnit,
      observationTime: "2026-12-11T05:51:22-08:00",
      receivedTime: nowIso,
      method: obsMethod,
      qualityStatus: "VERIFIED_SYNTHETIC",
      syntheticDataLabeled: syntheticLabeled,
    });
    if (!check.valid) {
      setObsResult(`BLOCKED: ${check.holdReasons.join(" | ")}`);
      toast.error("Observation Validation Blocked", {
        description: check.holdReasons[0],
      });
      return;
    }
    setObsResult("VALIDATED (7/7 Observation Fields + SYNTHETIC_DATA_LABEL Verified)");
    toast.success("7-Field Evidence Observation Validated");
  };

  const handleRunSelfTests = () => {
    const report = runAllUmbilicalCommandSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `Command Set Self-Tests: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(`Self-Test Partial: ${report.passedCount}/${report.totalChecks}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900/90 border border-indigo-500/30 rounded-xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-400 font-mono text-xs uppercase tracking-wider mb-1">
              <Terminal className="w-4 h-4" />
              <span>
                {UMBILICAL_COMMAND_SPEC.masterBoard} ·{" "}
                {UMBILICAL_COMMAND_SPEC.systemName} · ENGINE=PULSAR
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              Umbilical Cord Command Set & Module 41.12 STAT1-Y701 Reference Architecture
            </h2>
            <p className="text-xs font-mono text-slate-400 mt-1">
              CELL_COUNT=1 | INITIAL={UMBILICAL_COMMAND_SPEC.initialCommand} |
              EXTERNAL_CONNECTIONS=DISABLED | CLINICAL_VALIDATION=NOT_COMPLETE |
              PRODUCTION=NOT_AUTHORIZED
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run Self-Tests (8/8)
            </button>
            <button
              type="button"
              onClick={handleExportCapsule}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" /> Export Portable Capsule
            </button>
            {onEmitCommandFrame && (
              <button
                type="button"
                onClick={() => onEmitCommandFrame(ledger)}
                className="px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" /> Emit S.E.33 Frame
              </button>
            )}
            {onTriggerKhandhaIntake && (
              <button
                type="button"
                onClick={() =>
                  onTriggerKhandhaIntake(ledger, UMBILICAL_COMMAND_SPEC.systemName)
                }
                className="px-3 py-2 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/40 text-violet-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5" /> Khandha Intake
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px]">
          <span className="px-2.5 py-1 rounded bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
            14 COMMANDS | MATERNAL != FETAL | PLACENTAL=SEPARATE_DOMAIN | CORD=SEPARATE_DOMAIN
          </span>
          <span className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">
            PSTAT1_NOT_EQUAL_DIAGNOSIS=TRUE | NO_AUTOMATIC_BIOLOGICAL_CONNECTION=TRUE
          </span>
          <span className="px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            APPEND_ONLY CHAIN ({ledger.length} Entries |{" "}
            {ledgerCheck.valid ? "VERIFIED" : "TAMPER_DETECTED"})
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-800 pt-4">
          {[
            { id: "command_domains" as const, label: "00–02 & 06 Command Registry & 4 Domains", icon: Terminal },
            { id: "stat1_module_41_12" as const, label: "03 Module 41.12 STAT1-Y701 Engine", icon: GitBranch },
            { id: "boundary_evidence" as const, label: "04–05 Data Boundary & 7-Field Evidence", icon: Activity },
            { id: "governance_platform" as const, label: "07–09 Governance & Platform Targets", icon: Lock },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold flex items-center gap-2 cursor-pointer transition ${
                  subTab === tab.id
                    ? "bg-indigo-500/20 text-indigo-200 border border-indigo-500/40"
                    : "bg-slate-950/70 text-slate-400 border border-slate-800 hover:text-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Self-Test Report */}
      {selfTestReport && (
        <div className="bg-slate-900/85 border border-emerald-500/30 rounded-xl p-5">
          <h3 className="text-sm font-mono font-bold text-emerald-300 flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4" />
            UMBILICAL CORD COMMAND SET SELF-TEST ({selfTestReport.passedCount}/
            {selfTestReport.totalChecks} PASS)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {selfTestReport.checks.map((c) => (
              <div
                key={c.id}
                className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono"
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

      {/* SUBTAB 1: Command Console & 4 Separated Domains */}
      {subTab === "command_domains" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-100">
                [06_COMMAND_REGISTRY] 14 Interactive Commands
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {COMMAND_REGISTRY.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => handleRunCommand(cmd)}
                    className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-indigo-500/15 border border-slate-800 hover:border-indigo-500/40 text-left text-xs font-mono text-indigo-300 cursor-pointer transition"
                  >
                    &gt; {cmd}
                  </button>
                ))}
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-indigo-500/30 font-mono text-xs text-emerald-300">
                {lastCommandOutput}
              </div>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-100">
                [01_UMBILICAL_CORD_DOMAIN] Four Strict Separate Domains
              </h3>
              <div className="space-y-2.5">
                {SEPARATED_DOMAINS.map((dom) => (
                  <div
                    key={dom.domainId}
                    className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1.5"
                  >
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-cyan-300 font-bold">{dom.domainId}</span>
                      <span className="text-amber-300">{dom.status}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {dom.entities.map((ent) => (
                        <span
                          key={ent}
                          className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300"
                        >
                          {ent}
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] font-mono text-rose-300">
                      {dom.boundaryRule}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-100 font-mono">
              [02_MODULE_40_BLOOD_CIRCULATION] Linked Sub-Engines & Module 31–36 Binding
            </h3>
            <div className="flex flex-wrap gap-2 text-xs font-mono">
              {MODULE_40_MANIFEST.loadEngines.map((eng) => (
                <span
                  key={eng}
                  className="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-200"
                >
                  {eng}
                </span>
              ))}
              {MODULE_40_MANIFEST.links.map((lnk) => (
                <span
                  key={lnk}
                  className="px-2 py-1 rounded bg-rose-500/10 border border-rose-500/30 text-rose-200"
                >
                  LINK:{lnk}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: [03] Module 41.12 STAT1-Y701 Reference Engine */}
      {subTab === "stat1_module_41_12" && (
        <div className="space-y-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-emerald-400" />
                [03_MODULE_41_12_STAT1_Y701] {STAT1_Y701_MANIFEST.module} (
                {STAT1_Y701_MANIFEST.status})
              </h3>
              <span className="text-[11px] font-mono text-amber-300">
                PSTAT1_NOT_EQUAL_DIAGNOSIS=TRUE | PSTAT1_NOT_EQUAL_PERFUSION=TRUE |
                PSTAT1_NOT_EQUAL_IMMUNE_HEALTH=TRUE
              </span>
            </div>

            <div>
              <div className="text-xs font-mono text-slate-400 mb-1.5">
                9-STEP SIGNALING PATHWAY:
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                {STAT1_Y701_MANIFEST.pathway.map((step, idx) => (
                  <React.Fragment key={step}>
                    <span className="px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                      {step}
                    </span>
                    {idx < STAT1_Y701_MANIFEST.pathway.length - 1 && (
                      <span className="text-slate-500">→</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
              <div className="space-y-3">
                <div className="text-xs font-mono text-cyan-300 font-bold">
                  6 MEASUREMENTS & 5 REQUIRED CONTEXT EVALUATOR (Accepts UNKNOWN)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs">
                  {[
                    { label: "TOTAL_STAT1", val: totalStat1Str, set: setTotalStat1Str },
                    { label: "PSTAT1_Y701", val: pY701Str, set: setPY701Str },
                    { label: "PSTAT1_S727", val: pS727Str, set: setPS727Str },
                    { label: "NUCLEAR_STAT1", val: nuclearStr, set: setNuclearStr },
                    { label: "GAS_BINDING", val: gasStr, set: setGasStr },
                    { label: "TARGET_GENE_EXPR", val: targetGeneStr, set: setTargetGeneStr },
                  ].map((f) => (
                    <label key={f.label} className="text-slate-300">
                      {f.label}
                      <input
                        type="text"
                        value={f.val}
                        onChange={(e) => f.set(e.target.value)}
                        className="mt-1 w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100"
                      />
                    </label>
                  ))}
                  <label className="text-slate-300">
                    CELL_TYPE
                    <input
                      type="text"
                      value={cellType}
                      onChange={(e) => setCellType(e.target.value)}
                      className="mt-1 w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="text-slate-300">
                    ASSAY_METHOD
                    <input
                      type="text"
                      value={assayMethod}
                      onChange={(e) => setAssayMethod(e.target.value)}
                      className="mt-1 w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="text-slate-300">
                    NORMALIZATION
                    <input
                      type="text"
                      value={normalization}
                      onChange={(e) => setNormalization(e.target.value)}
                      className="mt-1 w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="text-slate-300">
                    QUALITY_CONTROL
                    <select
                      value={qcStatus}
                      onChange={(e) =>
                        setQcStatus(e.target.value as "PASS" | "HOLD" | "UNKNOWN")
                      }
                      className="mt-1 w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100"
                    >
                      <option value="PASS">PASS</option>
                      <option value="HOLD">HOLD</option>
                      <option value="UNKNOWN">UNKNOWN</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="space-y-3">
                <div
                  className={`p-4 rounded-lg border font-mono text-xs space-y-1.5 ${
                    stat1Eval.status === "RESEARCH_REFERENCE_EVALUATED"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                      : "bg-amber-500/10 border-amber-500/30 text-amber-200"
                  }`}
                >
                  <div className="font-bold">
                    Status: {stat1Eval.status} | pY701 / Total STAT1 ={" "}
                    {stat1Eval.pY701ToTotalRatio}
                  </div>
                  <div className="text-cyan-300">
                    {stat1Eval.epistemicNotices.join(" | ")}
                  </div>
                  {stat1Eval.holdReasons.map((h, i) => (
                    <div key={i} className="text-rose-300">
                      • {h}
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
                  <div className="text-xs font-mono font-bold text-rose-300">
                    SIGNAL_TERMINATION REGULATORS:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STAT1_Y701_MANIFEST.signalTermination.map((term) => (
                      <span
                        key={term}
                        className="px-2 py-1 rounded bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-200"
                      >
                        {term}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: [04] Data Boundary & [05] 7-Field Observation + Command Audit Trail */}
      {subTab === "boundary_evidence" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-100">
                [04_DATA_BOUNDARY] Cross-Domain Isolation Checker
              </h3>
              <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                <label className="text-slate-300">
                  Source Domain
                  <select
                    value={srcDomain}
                    onChange={(e) => setSrcDomain(e.target.value as BoundaryScope)}
                    className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    {[
                      "MOLECULAR_RESEARCH_DATA",
                      "PATIENT_OBSERVATION_DATA",
                      "MATERNAL_DATA",
                      "FETAL_DATA",
                      "PLACENTAL_DATA",
                    ].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-slate-300">
                  Target Domain
                  <select
                    value={dstDomain}
                    onChange={(e) => setDstDomain(e.target.value as BoundaryScope)}
                    className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    {[
                      "MOLECULAR_RESEARCH_DATA",
                      "PATIENT_OBSERVATION_DATA",
                      "MATERNAL_DATA",
                      "FETAL_DATA",
                      "PLACENTAL_DATA",
                    ].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs font-mono text-slate-300">
                <input
                  type="checkbox"
                  checked={autoMergeAttempt}
                  onChange={(e) => setAutoMergeAttempt(e.target.checked)}
                />
                Simulate Unauthorized Automatic Merge Attempt
              </label>
              <div
                className={`p-3 rounded-lg border text-xs font-mono ${
                  boundaryCheck.allowed
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                    : "bg-rose-500/10 border-rose-500/30 text-rose-200"
                }`}
              >
                <div className="font-bold">Mode: {boundaryCheck.mode}</div>
                <div>{boundaryCheck.reason}</div>
              </div>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-100">
                [05_EVIDENCE_AND_MONITORING] 7-Field Observation Check
              </h3>
              <form onSubmit={handleValidateObs} className="grid grid-cols-2 gap-2 font-mono text-xs">
                <input
                  type="text"
                  value={obsSource}
                  onChange={(e) => setObsSource(e.target.value)}
                  placeholder="SOURCE"
                  className="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
                <input
                  type="text"
                  value={obsValue}
                  onChange={(e) => setObsValue(e.target.value)}
                  placeholder="VALUE"
                  className="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
                <input
                  type="text"
                  value={obsUnit}
                  onChange={(e) => setObsUnit(e.target.value)}
                  placeholder="UNIT"
                  className="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
                <input
                  type="text"
                  value={obsMethod}
                  onChange={(e) => setObsMethod(e.target.value)}
                  placeholder="METHOD"
                  className="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
                <label className="col-span-2 flex items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={syntheticLabeled}
                    onChange={(e) => setSyntheticLabeled(e.target.checked)}
                  />
                  SYNTHETIC_DATA_LABEL=REQUIRED
                </label>
                <button
                  type="submit"
                  className="col-span-2 px-3 py-2 rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-indigo-200 font-semibold cursor-pointer"
                >
                  Validate {OBSERVATION_REQUIRED_FIELDS.length}-Field Observation
                </button>
              </form>
              {obsResult && (
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300">
                  {obsResult}
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-100 font-mono">
              APPEND-ONLY COMMAND AUDIT LOG (SHA-256 · HISTORY=KEEP_ORIGINAL)
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {[...ledger].reverse().map((entry) => (
                <div
                  key={entry.seq}
                  className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono space-y-1"
                >
                  <div className="flex justify-between">
                    <span className="text-indigo-300 font-bold">
                      #{entry.seq} · {entry.record.recordId} · {entry.record.command}
                    </span>
                    <span className="text-amber-300">{entry.record.qualityStatus}</span>
                  </div>
                  <div className="text-slate-300">{entry.record.summary}</div>
                  <div className="text-[10px] text-slate-500 break-all">
                    Scope={entry.record.domainScope} | SHA-256={entry.entryHash}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: [07]..[09] Governance & Platform Targets */}
      {subTab === "governance_platform" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              [07] & [09] Governance & Execution State
            </h3>
            <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono space-y-1.5 text-slate-300">
              <div>ARCHITECTURE = {UMBILICAL_COMMAND_SPEC.architecture}</div>
              <div>IMPLEMENTATION = {UMBILICAL_COMMAND_SPEC.implementation}</div>
              <div>SYNTHETIC_TESTS = {UMBILICAL_COMMAND_SPEC.syntheticTests}</div>
              <div>CLINICAL_VALIDATION = {UMBILICAL_COMMAND_SPEC.clinicalValidation}</div>
              <div>REGULATORY_REVIEW = {UMBILICAL_COMMAND_SPEC.regulatoryReview}</div>
              <div>SECURITY_REVIEW = {UMBILICAL_COMMAND_SPEC.securityReview}</div>
              <div className="text-rose-300 font-bold">
                PRODUCTION = {UMBILICAL_COMMAND_SPEC.productionDeployment}
              </div>
              <div className="text-amber-300">
                NO_AUTOMATIC_DIAGNOSIS=TRUE | NO_AUTOMATIC_TREATMENT=TRUE |
                NO_AUTOMATIC_CYTOKINE_INTERVENTION=TRUE | HUMAN_CLINICIAN_REVIEW=REQUIRED
              </div>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100">
              [08_PLATFORM_COMMANDS] External Connections Disabled
            </h3>
            <div className="space-y-1.5">
              {PLATFORM_TARGETS.map((pt) => (
                <div
                  key={pt.target}
                  className="px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between text-xs font-mono"
                >
                  <span className="text-slate-100 font-bold">{pt.target}</span>
                  <span
                    className={
                      pt.state === "NOT_CONNECTED"
                        ? "text-rose-300"
                        : "text-amber-300"
                    }
                  >
                    {pt.state}
                  </span>
                </div>
              ))}
            </div>
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] font-mono text-rose-300">
              EXTERNAL_CONNECTIONS=DISABLED | REAL_PATIENT_DATA=PROHIBITED_IN_PROTOTYPE | DEVICE_CONNECTIONS=DISABLED
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
