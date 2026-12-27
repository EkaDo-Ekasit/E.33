import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BatteryCharging,
  Brain,
  CheckCircle2,
  Download,
  Gauge,
  Lock,
  Play,
  PlusCircle,
  Radio,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendAtpReserveRecord,
  ATP_RESERVE_RULE_SPEC,
  AtpReserveExportSummary,
  AtpReserveLedgerEntry,
  buildAtpReserveSe33Frame,
  buildDefaultReserveSequence,
  DEFAULT_ATP_RESERVE_BLOCK,
  loadAtpReserveLedger,
  parseAtpReserveRuleBlock,
  runAllAtpReserveSelfTests,
  saveAtpReserveLedger,
  verifyAtpReserveLedger,
} from "../utils/atpReserveCentralRule";

interface AtpReserveCentralViewProps {
  onSummaryChange?: (summary: AtpReserveExportSummary) => void;
  onEmitAtpReserveFrame?: (ledger: AtpReserveLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: AtpReserveLedgerEntry[],
    ruleId: string
  ) => void;
}

export const AtpReserveCentralView: React.FC<AtpReserveCentralViewProps> = ({
  onSummaryChange,
  onEmitAtpReserveFrame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<AtpReserveLedgerEntry[]>(() =>
    loadAtpReserveLedger()
  );

  // MDEI normalized components (0..1) + ATP Reserve Capacity inputs
  const [sD, setSD] = useState<number>(0.85);
  const [sA, setSA] = useState<number>(0.72);
  const [sC, setSC] = useState<number>(0.8);
  const [sP, setSP] = useState<number>(0.78);
  const [atpPoolMm, setAtpPoolMm] = useState<number>(3.4);
  const [jAtpBasal, setJAtpBasal] = useState<number>(48.0);
  const [jAtpMax, setJAtpMax] = useState<number>(120.0);

  // Append-only record metadata
  const [recordId, setRecordId] = useState<string>("ARC-CENTRAL-0002");
  const [parentRecordId, setParentRecordId] = useState<string>("ARC-CENTRAL-0001");
  const [sourceReference, setSourceReference] = useState<string>(
    "INTERNAL_SIM:NEBULA_N001_ARC_CALIBRATION_DRAFT"
  );
  const [userProvided, setUserProvided] = useState<boolean>(true);
  const [note, setNote] = useState<string>(
    "Simulated load-bearing trajectory separating ATP_POOL (mM), J_ATP_BASAL flux, and ARC reserve capacity."
  );
  const [biologicalLinkClaim, setBiologicalLinkClaim] = useState<string>("");
  const [biologicalLinkEvidenceRef, setBiologicalLinkEvidenceRef] =
    useState<string>("");

  const [ruleBlockText, setRuleBlockText] = useState<string>(
    DEFAULT_ATP_RESERVE_BLOCK
  );

  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllAtpReserveSelfTests
  > | null>(null);

  const phases = useMemo(
    () =>
      buildDefaultReserveSequence({
        sD,
        sA,
        sC,
        sP,
        atpPoolMm,
        jAtpBasal,
        jAtpMax,
      }),
    [sD, sA, sC, sP, atpPoolMm, jAtpBasal, jAtpMax]
  );

  const ledgerCheck = useMemo(() => verifyAtpReserveLedger(ledger), [ledger]);
  const parsedRuleBlock = useMemo(
    () => parseAtpReserveRuleBlock(ruleBlockText),
    [ruleBlockText]
  );

  const exportSummary: AtpReserveExportSummary = useMemo(() => {
    const head = ledger[ledger.length - 1];
    return {
      ruleId: ATP_RESERVE_RULE_SPEC.ruleId,
      researchStatus: ATP_RESERVE_RULE_SPEC.researchStatus,
      mode: ATP_RESERVE_RULE_SPEC.integrationRules.mode,
      totalEntries: ledger.length,
      latestRecordId: head.record.recordId,
      restMdei: head.record.phases[0].mdei,
      restArc: head.record.phases[0].arc,
      workloadArc: head.record.phases[1].arc,
      recoveryArc: head.record.phases[2].arc,
      headHash: head.entryHash,
      valid: ledgerCheck.valid,
    };
  }, [ledger, ledgerCheck.valid]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveAtpReserveLedger(ledger);
  }, [ledger]);

  const handleRunSelfTest = () => {
    const report = runAllAtpReserveSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `MDEI / ATP Reserve Self-Test: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(
        `ATP Reserve Self-Test Failed (${report.passedCount}/${report.totalChecks})`
      );
    }
  };

  const handleCommitRecord = () => {
    if (!parsedRuleBlock.valid) {
      toast.error(parsedRuleBlock.reason ?? "CENTRAL_RULE_HOLD");
      return;
    }
    const res = appendAtpReserveRecord(ledger, {
      recordId: recordId.trim(),
      parentRecordId: parentRecordId.trim(),
      sourceReference: sourceReference.trim(),
      calibrationStatus: "PENDING_CALIBRATION_AND_VALIDATION",
      userProvided,
      note: note.trim(),
      biologicalLinkClaim: biologicalLinkClaim.trim(),
      biologicalLinkEvidenceRef: biologicalLinkEvidenceRef.trim(),
      phases,
    });
    if (!res.ok) {
      toast.error(`CENTRAL RULE HOLD: ${res.holdReasons[0] ?? "FAILED"}`);
      return;
    }
    setLedger(res.nextLedger);
    const head = res.nextLedger[res.nextLedger.length - 1];
    setParentRecordId(head.record.recordId);
    setRecordId(`ARC-CENTRAL-${String(head.seq + 1).padStart(4, "0")}`);
    toast.success(`Appended Central Rule Record ${head.record.recordId}`, {
      description: `REST ARC=${head.record.phases[0].arc} · WORKLOAD ARC=${head.record.phases[1].arc}`,
    });
  };

  const handleDownloadJson = () => {
    try {
      const se33 = buildAtpReserveSe33Frame(ledger, 99501n);
      const payload = {
        spec: ATP_RESERVE_RULE_SPEC,
        activePreviewPhases: phases,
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
      a.download = "nebula_n001_mdei_atp_reserve_central_rule.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Downloaded MDEI / ATP Reserve Central Rule JSON");
    } catch (error) {
      toast.error("Export Failed", {
        description:
          error instanceof Error ? error.message : "Unknown export error",
      });
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header & Central Research Rule Locks */}
      <section className="bg-slate-900/90 border border-cyan-500/35 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300">
                <BatteryCharging className="w-5 h-5" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-cyan-200 tracking-tight">
                {ATP_RESERVE_RULE_SPEC.ruleId}
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                RESEARCH_CORE=MDEI
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-500/40">
                VALIDATION_ENGINE=ATP_RESERVE_CAPACITY
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">
                {ATP_RESERVE_RULE_SPEC.researchStatus}
              </span>
            </div>

            <p className="text-slate-400 text-[11px] max-w-4xl">
              MDEI_ROLE=<strong className="text-slate-200">{ATP_RESERVE_RULE_SPEC.mdeiRole}</strong> ·
              ATP_RESERVE_ROLE=<strong className="text-slate-200">{ATP_RESERVE_RULE_SPEC.atpReserveRole}</strong> ·{" "}
              <span className="text-emerald-300">ARC=J_ATP_MAX-J_ATP_BASAL</span>
            </p>

            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {[
                "ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE",
                "ADD_MORE_NEVER_ERASE",
                "VERIFY_BEFORE_INTEGRATION",
                "UNKNOWN_SOURCE=HOLD",
                "USER_PROVIDED=NOT_VERIFIED",
                "VERSION=NO_VERSION",
                "MODE=SIMULATION_ONLY",
                "LIVE_SYNC=NOT_ENABLED",
                "CLINICAL_VALIDATION=NOT_ESTABLISHED",
                "NO_INVENTED_MEASUREMENTS",
                "NO_UNVERIFIED_BIOLOGICAL_LINKS",
                "NO_AUTOMATIC_MERGE",
                "NO_DEPLOYMENT_CLAIMS",
              ].map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-rose-300 flex items-center gap-1"
                >
                  <Lock className="w-2.5 h-2.5 text-amber-400" />
                  {tag}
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
              onClick={() => onEmitAtpReserveFrame?.(ledger)}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Radio className="w-3.5 h-3.5" />
              Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, ATP_RESERVE_RULE_SPEC.ruleId)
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
              Download Rule JSON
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

      {/* SECTION 1: MDEI Core & ATP Reserve Capacity (3-Way Separation) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
              <Gauge className="w-4 h-4" />
              1. RESEARCH_CORE: MDEI = (S_D × S_A × S_C × S_P)^(1/4)
            </div>
            <span className="text-sm font-bold text-cyan-300">
              REST MDEI = {phases[0].mdei}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
              <span className="text-[10px] text-slate-400">
                S_D (ER_MITOCHONDRIA_CONTACT_DISTANCE)
              </span>
              <input
                type="number"
                min={0}
                max={1}
                step="0.02"
                value={sD}
                onChange={(e) => setSD(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
              <span className="text-[10px] text-slate-400">
                S_A (MAM_CONTACT_AREA)
              </span>
              <input
                type="number"
                min={0}
                max={1}
                step="0.02"
                value={sA}
                onChange={(e) => setSA(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
              <span className="text-[10px] text-slate-400">
                S_C (MITOCHONDRIAL_CALCIUM_FLUX)
              </span>
              <input
                type="number"
                min={0}
                max={1}
                step="0.02"
                value={sC}
                onChange={(e) => setSC(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
            <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
              <span className="text-[10px] text-slate-400">
                S_P (ATP_PRODUCTION_RATE)
              </span>
              <input
                type="number"
                min={0}
                max={1}
                step="0.02"
                value={sP}
                onChange={(e) => setSP(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
          </div>
        </section>

        <section className="bg-slate-900/80 border border-amber-500/35 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <ShieldCheck className="w-4 h-4" />
              2. VALIDATION_ENGINE: ARC = J_ATP_MAX - J_ATP_BASAL
            </div>
            <span className="text-[10px] text-rose-300">
              ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="bg-slate-950 border border-cyan-500/30 rounded-xl p-3 space-y-1">
              <span className="text-[10px] text-cyan-300 font-bold">
                1) ATP_POOL (mM)
              </span>
              <input
                type="number"
                step="0.1"
                value={atpPoolMm}
                onChange={(e) => setAtpPoolMm(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
              />
              <span className="text-[9px] text-slate-500 block">
                Static concentration
              </span>
            </label>
            <label className="bg-slate-950 border border-amber-500/30 rounded-xl p-3 space-y-1">
              <span className="text-[10px] text-amber-300 font-bold">
                2) J_ATP_BASAL (Flux)
              </span>
              <input
                type="number"
                step="1"
                value={jAtpBasal}
                onChange={(e) => setJAtpBasal(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
              />
              <span className="text-[9px] text-slate-500 block">
                Instantaneous rate
              </span>
            </label>
            <label className="bg-slate-950 border border-emerald-500/30 rounded-xl p-3 space-y-1">
              <span className="text-[10px] text-emerald-300 font-bold">
                3) J_ATP_MAX (Cap)
              </span>
              <input
                type="number"
                step="1"
                value={jAtpMax}
                onChange={(e) => setJAtpMax(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-slate-100"
              />
              <span className="text-[9px] text-slate-500 block">
                ARC = {phases[0].arc} ({phases[0].arcPctOfMax}%)
              </span>
            </label>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-wrap justify-between gap-2 text-[11px]">
            <span className="text-slate-300">
              REST Reserve Capacity (ARC):{" "}
              <strong className="text-emerald-300">{phases[0].arc}</strong>
            </span>
            <span
              className={`font-bold ${
                phases[0].loadBearingState === "RESERVE_SUFFICIENT"
                  ? "text-emerald-300"
                  : phases[0].loadBearingState === "LOAD_STRESSED"
                    ? "text-amber-300"
                    : "text-rose-300"
              }`}
            >
              {phases[0].loadBearingState}
            </span>
          </div>
        </section>
      </div>

      {/* SECTION 2: REST -> WORKLOAD -> RECOVERY Validation Sequence */}
      <section className="bg-slate-900/80 border border-indigo-500/35 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BatteryCharging className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-indigo-200">
              3. VALIDATION_SEQUENCE (REST -&gt; WORKLOAD -&gt; RECOVERY) — LOAD-BEARING CAPACITY
            </h3>
          </div>
          <span className="text-[10px] text-amber-300">
            STATUS={ATP_RESERVE_RULE_SPEC.researchStatus} · SIMULATION_ONLY
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase">
              <tr>
                <th className="p-2.5">Phase</th>
                <th className="p-2.5">S_D / S_A / S_C / S_P</th>
                <th className="p-2.5">MDEI</th>
                <th className="p-2.5">ATP_POOL (mM)</th>
                <th className="p-2.5">J_ATP_BASAL</th>
                <th className="p-2.5">J_ATP_MAX</th>
                <th className="p-2.5">ARC (MAX - BASAL)</th>
                <th className="p-2.5">Load-Bearing State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
              {phases.map((ph) => (
                <tr key={ph.phase} className="hover:bg-slate-900/60">
                  <td className="p-2.5 font-bold text-amber-300">{ph.phase}</td>
                  <td className="p-2.5 text-slate-300">
                    {ph.sD} / {ph.sA} / {ph.sC} / {ph.sP}
                  </td>
                  <td className="p-2.5 font-bold text-cyan-300">{ph.mdei}</td>
                  <td className="p-2.5 text-cyan-200">{ph.atpPoolMm} mM</td>
                  <td className="p-2.5 text-amber-200">{ph.jAtpBasal}</td>
                  <td className="p-2.5 text-slate-200">{ph.jAtpMax}</td>
                  <td className="p-2.5 font-bold text-emerald-300">
                    {ph.arc} ({ph.arcPctOfMax}%)
                  </td>
                  <td className="p-2.5">
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        ph.loadBearingState === "RESERVE_SUFFICIENT"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : ph.loadBearingState === "LOAD_STRESSED"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {ph.loadBearingState}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 3: Append Record + Biological Link Guard + Central Rule Parser */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
            <PlusCircle className="w-4 h-4" />
            4. APPEND-ONLY CENTRAL RECORD (VERIFY_BEFORE_INTEGRATION)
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
              <span className="text-[10px] text-slate-400">parentRecordId</span>
              <input
                value={parentRecordId}
                onChange={(e) => setParentRecordId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">
                sourceReference (UNKNOWN = HOLD)
              </span>
              <input
                value={sourceReference}
                onChange={(e) => setSourceReference(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[10px] text-cyan-300 font-bold">
              Research Note (checked for ATP_POOL != ATP_PRODUCTION_FLUX != ATP_RESERVE)
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">
                Optional Biological Link Claim (requires Evidence Ref)
              </span>
              <input
                value={biologicalLinkClaim}
                onChange={(e) => setBiologicalLinkClaim(e.target.value)}
                placeholder="Leave empty or pair with DOI/PMID..."
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">
                Biological Link Evidence Ref
              </span>
              <input
                value={biologicalLinkEvidenceRef}
                onChange={(e) => setBiologicalLinkEvidenceRef(e.target.value)}
                placeholder="DOI / PMID / PMCID"
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-amber-300 cursor-pointer">
            <input
              type="checkbox"
              checked={userProvided}
              onChange={(e) => setUserProvided(e.target.checked)}
            />
            USER_PROVIDED=NOT_VERIFIED (locks calibrationStatus to PENDING_CALIBRATION_AND_VALIDATION)
          </label>

          <button
            type="button"
            onClick={handleCommitRecord}
            className="w-full py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-500/50 font-bold cursor-pointer transition"
          >
            Append Validated Record to Central Rule Ledger
          </button>
        </section>

        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
              <ShieldAlert className="w-4 h-4" />
              RULE PARSER &amp; APPEND-ONLY LEDGER ({ledger.length})
            </div>
            <span
              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                parsedRuleBlock.valid
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-rose-500/20 text-rose-300"
              }`}
            >
              {parsedRuleBlock.valid ? "RULE VALID" : "RULE HOLD"}
            </span>
          </div>

          <textarea
            rows={7}
            value={ruleBlockText}
            onChange={(e) => setRuleBlockText(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-200"
          />
          {!parsedRuleBlock.valid && (
            <div className="text-[11px] text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded-lg p-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{parsedRuleBlock.reason}</span>
            </div>
          )}

          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {[...ledger].reverse().map((entry) => (
              <div
                key={entry.entryId}
                className="bg-slate-950 border border-slate-800 rounded-lg p-2 text-[10px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-cyan-300">
                    #{entry.seq} {entry.record.recordId} (parent:{" "}
                    {entry.record.parentRecordId})
                  </span>
                  <span className="text-slate-500">
                    {entry.entryHash.slice(0, 14)}…
                  </span>
                </div>
                <div className="text-slate-300 mt-0.5">
                  REST ARC={entry.record.phases[0].arc} · WORKLOAD ARC=
                  {entry.record.phases[1].arc} ·{" "}
                  <CheckCircle2 className="w-3 h-3 inline text-emerald-400" />{" "}
                  {entry.record.calibrationStatus}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
