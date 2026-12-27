import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  Cpu,
  Download,
  GitBranch,
  Lock,
  Play,
  PlusCircle,
  Radio,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendMamDeLedgerRecord,
  buildDynamicPhaseTrajectory,
  buildMamDeSe33Frame,
  DEFAULT_MAM_DE_CONTRACT_BLOCK,
  loadMamDeLedger,
  MAM_DE_CORE_SPEC,
  MAM_DE_PRIMARY_VARIABLES,
  MAM_DE_SUPPORTING_VARIABLES,
  MamDeExportSummary,
  MamDeLedgerEntry,
  MamRawMeasurements,
  MamSupportingReadouts,
  parseMamDeContractBlock,
  runAllMamDeSelfTests,
  saveMamDeLedger,
  verifyMamDeLedger,
} from "../utils/mamDeCore";

interface MamDeCoreViewProps {
  onSummaryChange?: (summary: MamDeExportSummary) => void;
  onEmitMamDeFrame?: (ledger: MamDeLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (ledger: MamDeLedgerEntry[], coreId: string) => void;
}

export const MamDeCoreView: React.FC<MamDeCoreViewProps> = ({
  onSummaryChange,
  onEmitMamDeFrame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<MamDeLedgerEntry[]>(() =>
    loadMamDeLedger()
  );

  // Separate RAW biophysical inputs (never overwritten by normalized scores)
  const [rawInput, setRawInput] = useState<MamRawMeasurements>({
    dDistanceNm: 18.0,
    aContactAreaPct: 19.5,
    cCalciumFluxUmPerS: 2.2,
    pAtpProductionRate: 78.0,
  });

  // 6 Supporting Variables
  const [supportingInput, setSupportingInput] = useState<MamSupportingReadouts>({
    rosRfu: 1.0,
    nadhNadRatio: 0.42,
    atpAdpRatio: 6.4,
    atpConsumptionRate: 64.0,
    membranePotentialMv: -158.0,
    cellSurvivalPct: 98.5,
  });

  // Lineage, Source, Observation vs Hypothesis, and Universal Optimum Guard
  const [recordId, setRecordId] = useState<string>("MAM-DE-0002");
  const [lineageParentId, setLineageParentId] = useState<string>("MAM-DE-0001");
  const [sourceReference, setSourceReference] = useState<string>(
    "INTERNAL_SIM:ER_MITO_TETHER_PARAM_SWEEP"
  );
  const [claimUniversalOptimum, setClaimUniversalOptimum] =
    useState<boolean>(false);
  const [optimumValidationRef, setOptimumValidationRef] = useState<string>("");
  const [observation, setObservation] = useState<string>(
    "Simulated D=18nm -> 14.76nm during WORKLOAD increases transient mitochondrial Ca2+ flux and ATP consumption rate."
  );
  const [hypothesis, setHypothesis] = useState<string>(
    "Coordinate changes in ER-Mito contact geometry modulate MDEI trajectories under dynamic workload, requiring experimental validation."
  );

  const [contractText, setContractText] = useState<string>(
    DEFAULT_MAM_DE_CONTRACT_BLOCK
  );

  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllMamDeSelfTests
  > | null>(null);

  const phases = useMemo(
    () => buildDynamicPhaseTrajectory(rawInput, supportingInput),
    [rawInput, supportingInput]
  );

  const ledgerCheck = useMemo(() => verifyMamDeLedger(ledger), [ledger]);
  const parsedContract = useMemo(
    () => parseMamDeContractBlock(contractText),
    [contractText]
  );

  const exportSummary: MamDeExportSummary = useMemo(() => {
    const head = ledger[ledger.length - 1];
    return {
      coreId: MAM_DE_CORE_SPEC.coreId,
      mode: MAM_DE_CORE_SPEC.mode,
      formula: MAM_DE_CORE_SPEC.formula,
      totalEntries: ledger.length,
      latestRecordId: head.record.recordId,
      latestMdeiRest: head.record.phases[0].normalized.mdei,
      latestMdeiWorkload: head.record.phases[1].normalized.mdei,
      latestMdeiRecovery: head.record.phases[2].normalized.mdei,
      holdCount: ledger.filter((e) => !e.record.integrityPass).length,
      headHash: head.entryHash,
      valid: ledgerCheck.valid,
    };
  }, [ledger, ledgerCheck.valid]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveMamDeLedger(ledger);
  }, [ledger]);

  const handleRunSelfTest = () => {
    const report = runAllMamDeSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `N001-MAM-DE-CORE Self-Test: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(
        `MAM-DE-CORE Self-Test Failed (${report.passedCount}/${report.totalChecks})`
      );
    }
  };

  const handleCommitRecord = () => {
    if (!parsedContract.valid) {
      toast.error(parsedContract.reason ?? "CONTRACT_BLOCK_HOLD");
      return;
    }
    const res = appendMamDeLedgerRecord(ledger, {
      recordId: recordId.trim(),
      lineageParentId: lineageParentId.trim(),
      sourceReference: sourceReference.trim(),
      sourceVerifiedStatus: "SIMULATION_ONLY_CITED",
      claimUniversalOptimum,
      optimumValidationRef: optimumValidationRef.trim(),
      observation: observation.trim(),
      hypothesis: hypothesis.trim(),
      phases,
    });
    if (!res.ok) {
      toast.error(`INTEGRITY HOLD: ${res.holdReasons[0] ?? "FAILED"}`);
      return;
    }
    setLedger(res.nextLedger);
    const head = res.nextLedger[res.nextLedger.length - 1];
    setLineageParentId(head.record.recordId);
    setRecordId(`MAM-DE-${String(head.seq + 1).padStart(4, "0")}`);
    toast.success(`Appended Contract Record ${head.record.recordId}`, {
      description: `REST=${head.record.phases[0].normalized.mdei} -> WORKLOAD=${head.record.phases[1].normalized.mdei} -> RECOVERY=${head.record.phases[2].normalized.mdei}`,
    });
  };

  const handleDownloadJson = () => {
    try {
      const se33 = buildMamDeSe33Frame(ledger, 99001n);
      const payload = {
        spec: MAM_DE_CORE_SPEC,
        primaryVariables: MAM_DE_PRIMARY_VARIABLES,
        supportingVariables: MAM_DE_SUPPORTING_VARIABLES,
        activePreviewTrajectory: phases,
        ledgerValid: ledgerCheck.valid,
        se33Checksum: se33.checksum.toString(16),
        ledger,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "n001_mam_de_core_contract.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Downloaded N001-MAM-DE-CORE Contract JSON");
    } catch (error) {
      toast.error("Export Failed", {
        description:
          error instanceof Error ? error.message : "Unknown export error",
      });
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header & Integrity Lock Strip */}
      <section className="bg-slate-900/90 border border-emerald-500/35 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                <Cpu className="w-5 h-5" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-emerald-200 tracking-tight">
                {MAM_DE_CORE_SPEC.coreId}
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">
                MODE={MAM_DE_CORE_SPEC.mode}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/40">
                {MAM_DE_CORE_SPEC.formula}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/15 text-indigo-200 border border-indigo-500/40">
                REST -&gt; WORKLOAD -&gt; RECOVERY
              </span>
            </div>

            <p className="text-slate-400 text-[11px] max-w-4xl">
              PURPOSE=<strong className="text-slate-200">{MAM_DE_CORE_SPEC.purpose}</strong> ·
              D=ER-MITO DISTANCE · A=CONTACT AREA · C=MITOCHONDRIAL CALCIUM FLUX · P=ATP PRODUCTION RATE
            </p>

            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {[
                "RAW_DATA!=NORMALIZED_DATA",
                "OBSERVATION!=HYPOTHESIS",
                "SIMULATION!=EXPERIMENT",
                "ATP_PRODUCTION!=ATP_AVAILABLE",
                "NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION",
                "PRESERVE_ORIGINAL_LINEAGE",
                "APPEND_ONLY",
                "SOURCE_VERIFICATION_REQUIRED",
              ].map((g) => (
                <span
                  key={g}
                  className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300 flex items-center gap-1"
                >
                  <Lock className="w-2.5 h-2.5 text-emerald-400" />
                  {g}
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
              onClick={() => onEmitMamDeFrame?.(ledger)}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Radio className="w-3.5 h-3.5" />
              Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, MAM_DE_CORE_SPEC.coreId)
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
              <Download className="w-3.5 h-3.5 text-emerald-300" />
              Download Contract JSON
            </button>
          </div>
        </div>

        {/* Self-Test Verification */}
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

      {/* SECTION 1: Primary D, A, C, P Inputs (RAW vs NORMALIZED) & 6 Supporting Variables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
              <Activity className="w-4 h-4" />
              1. PRIMARY PARAMETERS (RAW != NORMALIZED) &amp; MDEI
            </div>
            <span className="text-[10px] text-amber-300">
              REST MDEI = {phases[0].normalized.mdei}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-cyan-300 font-bold">
                  D = ER-MITO DISTANCE (nm)
                </span>
                <span className="text-emerald-300">
                  SD={phases[0].normalized.sd}
                </span>
              </div>
              <input
                type="number"
                step="0.5"
                value={rawInput.dDistanceNm}
                onChange={(e) =>
                  setRawInput({
                    ...rawInput,
                    dDistanceNm: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>

            <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-cyan-300 font-bold">
                  A = CONTACT AREA (% OMM)
                </span>
                <span className="text-emerald-300">
                  SA={phases[0].normalized.sa}
                </span>
              </div>
              <input
                type="number"
                step="0.5"
                value={rawInput.aContactAreaPct}
                onChange={(e) =>
                  setRawInput({
                    ...rawInput,
                    aContactAreaPct: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>

            <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-cyan-300 font-bold">
                  C = MITO CALCIUM FLUX (uM/s)
                </span>
                <span className="text-emerald-300">
                  SC={phases[0].normalized.sc}
                </span>
              </div>
              <input
                type="number"
                step="0.1"
                value={rawInput.cCalciumFluxUmPerS}
                onChange={(e) =>
                  setRawInput({
                    ...rawInput,
                    cCalciumFluxUmPerS: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>

            <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-cyan-300 font-bold">
                  P = ATP PRODUCTION RATE
                </span>
                <span className="text-emerald-300">
                  SP={phases[0].normalized.sp}
                </span>
              </div>
              <input
                type="number"
                step="1"
                value={rawInput.pAtpProductionRate}
                onChange={(e) =>
                  setRawInput({
                    ...rawInput,
                    pAtpProductionRate: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
          </div>

          <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div>
              <span className="text-slate-400">Formula:</span>{" "}
              <strong className="text-emerald-300">
                MDEI = ({phases[0].normalized.sd} × {phases[0].normalized.sa} ×{" "}
                {phases[0].normalized.sc} × {phases[0].normalized.sp})^(1/4)
              </strong>
            </div>
            <div className="text-sm font-bold text-amber-300">
              {phases[0].normalized.mdei} (SIM ONLY)
            </div>
          </div>
        </section>

        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <ShieldCheck className="w-4 h-4" />
              2. SIX SUPPORTING VARIABLES (REST BASELINE)
            </div>
            <span className="text-[10px] text-rose-300">
              ATP_PRODUCTION != ATP_AVAILABLE
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
              <span className="text-[10px] text-slate-400">ROS (RFU)</span>
              <input
                type="number"
                step="0.05"
                value={supportingInput.rosRfu}
                onChange={(e) =>
                  setSupportingInput({
                    ...supportingInput,
                    rosRfu: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
              <span className="text-[10px] text-slate-400">NADH/NAD+</span>
              <input
                type="number"
                step="0.02"
                value={supportingInput.nadhNadRatio}
                onChange={(e) =>
                  setSupportingInput({
                    ...supportingInput,
                    nadhNadRatio: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
              <span className="text-[10px] text-slate-400">ATP/ADP</span>
              <input
                type="number"
                step="0.1"
                value={supportingInput.atpAdpRatio}
                onChange={(e) =>
                  setSupportingInput({
                    ...supportingInput,
                    atpAdpRatio: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
              <span className="text-[10px] text-slate-400">ATP CONSUMPTION</span>
              <input
                type="number"
                step="1"
                value={supportingInput.atpConsumptionRate}
                onChange={(e) =>
                  setSupportingInput({
                    ...supportingInput,
                    atpConsumptionRate: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
              <span className="text-[10px] text-slate-400">
                MEMBRANE POTENTIAL (mV)
              </span>
              <input
                type="number"
                step="1"
                value={supportingInput.membranePotentialMv}
                onChange={(e) =>
                  setSupportingInput({
                    ...supportingInput,
                    membranePotentialMv: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
              <span className="text-[10px] text-slate-400">CELL SURVIVAL (%)</span>
              <input
                type="number"
                step="0.5"
                value={supportingInput.cellSurvivalPct}
                onChange={(e) =>
                  setSupportingInput({
                    ...supportingInput,
                    cellSurvivalPct: Number(e.target.value) || 0,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
              />
            </label>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] flex flex-wrap justify-between gap-2">
            <span className="text-slate-400">
              Net Rate Delta (P - ATP CONSUMPTION):{" "}
              <strong className="text-cyan-300">
                {phases[0].netAtpBalanceRate} nmol/min/mg
              </strong>
            </span>
            <span className="text-amber-300">
              {MAM_DE_SUPPORTING_VARIABLES.length}/6 Active · No unvalidated optimum
            </span>
          </div>
        </section>
      </div>

      {/* SECTION 3: Dynamic Validation Trajectory (REST -> WORKLOAD -> RECOVERY) */}
      <section className="bg-slate-900/80 border border-indigo-500/35 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-indigo-200">
              3. DYNAMIC VALIDATION TRAJECTORY (REST -&gt; WORKLOAD -&gt; RECOVERY)
            </h3>
          </div>
          <span className="text-[10px] text-slate-400">
            RAW_DATA != NORMALIZED_DATA · NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase">
              <tr>
                <th className="p-2.5">Phase</th>
                <th className="p-2.5">Raw (D / A / C / P)</th>
                <th className="p-2.5">Normalized (SD / SA / SC / SP)</th>
                <th className="p-2.5">MDEI</th>
                <th className="p-2.5">ROS / NADH / ATP-ADP</th>
                <th className="p-2.5">ATP Consump / Net</th>
                <th className="p-2.5">ΔΨm / Survival</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
              {phases.map((snap) => (
                <tr key={snap.phase} className="hover:bg-slate-900/60">
                  <td className="p-2.5 font-bold text-amber-300">
                    {snap.phase}
                  </td>
                  <td className="p-2.5 text-slate-200">
                    {snap.raw.dDistanceNm}nm / {snap.raw.aContactAreaPct}% /{" "}
                    {snap.raw.cCalciumFluxUmPerS}uM/s / {snap.raw.pAtpProductionRate}
                  </td>
                  <td className="p-2.5 text-cyan-300">
                    {snap.normalized.sd} / {snap.normalized.sa} /{" "}
                    {snap.normalized.sc} / {snap.normalized.sp}
                  </td>
                  <td className="p-2.5 font-bold text-emerald-300">
                    {snap.normalized.mdei}
                  </td>
                  <td className="p-2.5 text-slate-300">
                    {snap.supporting.rosRfu} / {snap.supporting.nadhNadRatio} /{" "}
                    {snap.supporting.atpAdpRatio}
                  </td>
                  <td className="p-2.5 text-rose-300">
                    {snap.supporting.atpConsumptionRate} (net{" "}
                    {snap.netAtpBalanceRate})
                  </td>
                  <td className="p-2.5 text-slate-200">
                    {snap.supporting.membranePotentialMv}mV /{" "}
                    {snap.supporting.cellSurvivalPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 4: Append-Only Contract Commit & Block Parser */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
            <PlusCircle className="w-4 h-4" />
            4. APPEND-ONLY CONTRACT COMMIT (LINEAGE &amp; GUARDED OPTIMUM)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">recordId</span>
              <input
                value={recordId}
                onChange={(e) => setRecordId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">
                lineageParentId (preserved)
              </span>
              <input
                value={lineageParentId}
                onChange={(e) => setLineageParentId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">
                sourceReference (no UNKNOWN)
              </span>
              <input
                value={sourceReference}
                onChange={(e) => setSourceReference(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[10px] text-cyan-300 font-bold">
                Observation (separate from Hypothesis)
              </span>
              <textarea
                rows={3}
                value={observation}
                onChange={(e) => setObservation(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-amber-300 font-bold">
                Hypothesis (testable claim)
              </span>
              <textarea
                rows={3}
                value={hypothesis}
                onChange={(e) => setHypothesis(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
              />
            </label>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
            <label className="flex items-center gap-2 text-[11px] text-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={claimUniversalOptimum}
                onChange={(e) => setClaimUniversalOptimum(e.target.checked)}
              />
              Claim Universal Optimum (triggers NO_UNIVERSAL_OPTIMUM_WITHOUT_VALIDATION if validation ref is blank)
            </label>
            {claimUniversalOptimum && (
              <input
                value={optimumValidationRef}
                onChange={(e) => setOptimumValidationRef(e.target.value)}
                placeholder="Explicit multi-phase wet-lab validation DOI/PMID..."
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            )}
          </div>

          <button
            type="button"
            onClick={handleCommitRecord}
            className="w-full py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-500/50 font-bold cursor-pointer transition"
          >
            Append Validated Record to SHA-256 Contract Ledger
          </button>
        </section>

        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
              <ShieldAlert className="w-4 h-4" />
              CONTRACT BLOCK GUARD &amp; APPEND-ONLY LEDGER ({ledger.length})
            </div>
            <span
              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                parsedContract.valid
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-rose-500/20 text-rose-300"
              }`}
            >
              {parsedContract.valid ? "CONTRACT VALID" : "CONTRACT HOLD"}
            </span>
          </div>

          <textarea
            rows={7}
            value={contractText}
            onChange={(e) => setContractText(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-200"
          />
          {!parsedContract.valid && (
            <div className="text-[11px] text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded-lg p-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{parsedContract.reason}</span>
            </div>
          )}

          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {[...ledger].reverse().map((entry) => (
              <div
                key={entry.entryId}
                className="bg-slate-950 border border-slate-800 rounded-lg p-2 text-[10px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-300">
                    #{entry.seq} {entry.record.recordId} (parent:{" "}
                    {entry.record.lineageParentId})
                  </span>
                  <span className="text-slate-500">
                    {entry.entryHash.slice(0, 14)}…
                  </span>
                </div>
                <div className="text-slate-300 mt-0.5">
                  REST={entry.record.phases[0].normalized.mdei} · WORKLOAD=
                  {entry.record.phases[1].normalized.mdei} · RECOVERY=
                  {entry.record.phases[2].normalized.mdei} ·{" "}
                  <CheckCircle2 className="w-3 h-3 inline text-emerald-400" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
