import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Brain,
  CheckCircle2,
  Download,
  HeartPulse,
  Lock,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sun,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import {
  appendG01AuditRecord,
  DEFAULT_G01_SIMULATION_PARAMS,
  evaluateG01ValidationGate,
  G01_EPISTEMIC_RULES,
  G01_PATHWAY_NODES,
  G01_VALIDATION_PILLARS,
  G01AuditLedgerEntry,
  G01ClaimScope,
  G01ExportSummary,
  G01SelfTestReport,
  G01SimulationParams,
  G01ValidationPillarId,
  G01ValidationStatusMap,
  loadG01Ledger,
  runAllG01SelfTests,
  saveG01Ledger,
  simulateG01NextTrajectory,
  verifyG01LedgerChain,
} from "../utils/g01NextCircadian";

interface G01NextCircadianViewProps {
  onSummaryChange?: (summary: G01ExportSummary) => void;
  onEmitG01Frame?: (
    ledger: G01AuditLedgerEntry[],
    sim: ReturnType<typeof simulateG01NextTrajectory>
  ) => void;
  onTriggerKhandhaIntake?: (
    ledger: G01AuditLedgerEntry[],
    verdict: string
  ) => void;
}

const INITIAL_PILLARS: G01ValidationStatusMap = {
  CLOCK_GENE_EXPRESSION: true,
  LONGITUDINAL_RHYTHM: true,
  LINEAGE_TRACING: false,
  SPATIAL_TRANSCRIPTOMICS: false,
  FUNCTIONAL_PERTURBATION: false,
};

export const G01NextCircadianView: React.FC<G01NextCircadianViewProps> = ({
  onSummaryChange,
  onEmitG01Frame,
  onTriggerKhandhaIntake,
}) => {
  const [params, setParams] = useState<G01SimulationParams>(DEFAULT_G01_SIMULATION_PARAMS);
  const [pillars, setPillars] = useState<G01ValidationStatusMap>(INITIAL_PILLARS);
  const [claimScope, setClaimScope] = useState<G01ClaimScope>("CORRELATIVE_OBSERVATION");
  const [auditTag, setAuditTag] = useState<string>("G01_NEXT_CIRCADIAN_EPDC_STUDY");
  const [ledger, setLedger] = useState<G01AuditLedgerEntry[]>(() => loadG01Ledger());
  const [selfTestReport, setSelfTestReport] = useState<G01SelfTestReport | null>(null);

  const simResult = useMemo(() => simulateG01NextTrajectory(params), [params]);
  const evaluation = useMemo(
    () => evaluateG01ValidationGate(pillars, claimScope, simResult),
    [pillars, claimScope, simResult]
  );
  const ledgerCheck = useMemo(() => verifyG01LedgerChain(ledger), [ledger]);

  const exportSummary: G01ExportSummary = useMemo(() => {
    const head = ledger[ledger.length - 1];
    return {
      totalEntries: ledger.length,
      latestVerdict: head?.verdict ?? evaluation.verdict,
      latestClaimScope: head?.claimScope ?? claimScope,
      passedPillarsCount: head?.passedPillarsCount ?? evaluation.passedPillarsCount,
      phaseCoherenceIndex: simResult.phaseCoherenceIndex,
      freeRunningOscillatorDetected: simResult.freeRunningOscillatorDetected,
      headHash: head?.entryHash ?? "GENESIS",
      valid: ledgerCheck.valid,
    };
  }, [ledger, ledgerCheck.valid, evaluation.verdict, evaluation.passedPillarsCount, claimScope, simResult]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveG01Ledger(ledger);
  }, [ledger]);

  const epdcChartData = useMemo(
    () => [
      { lineage: "Cardiac Fibroblast", pct: simResult.epdcFate.cardiacFibroblastPct },
      { lineage: "Vascular SMC", pct: simResult.epdcFate.vascularSmoothMusclePct },
      { lineage: "Coronary Pericyte", pct: simResult.epdcFate.coronaryPericytePct },
      { lineage: "Quiescent Epicardium", pct: simResult.epdcFate.quiescentEpicardialPct },
    ],
    [simResult.epdcFate]
  );

  const togglePillar = (id: G01ValidationPillarId) => {
    setPillars((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const applyEpistemicPreset = (
    mode: "EXPR_ONLY_HOLD" | "CORR_NO_PERTURB_HOLD" | "FULL_5_PILLAR_PASS"
  ) => {
    if (mode === "EXPR_ONLY_HOLD") {
      setPillars({
        CLOCK_GENE_EXPRESSION: true,
        LONGITUDINAL_RHYTHM: false,
        LINEAGE_TRACING: false,
        SPATIAL_TRANSCRIPTOMICS: false,
        FUNCTIONAL_PERTURBATION: false,
      });
      setClaimScope("AUTONOMOUS_RHYTHM");
      toast.warning("Loaded Expression-Only Claim", {
        description: "Tests CLOCK_GENE_EXPRESSION!=FUNCTIONAL_RHYTHM & ZEITGEBER!=OSCILLATOR.",
      });
    } else if (mode === "CORR_NO_PERTURB_HOLD") {
      setPillars({
        CLOCK_GENE_EXPRESSION: true,
        LONGITUDINAL_RHYTHM: true,
        LINEAGE_TRACING: true,
        SPATIAL_TRANSCRIPTOMICS: true,
        FUNCTIONAL_PERTURBATION: false,
      });
      setClaimScope("CAUSAL_EPDC_FATE");
      toast.warning("Loaded Correlative-Only Claim", {
        description: "Tests CORRELATION!=CAUSALITY without FUNCTIONAL_PERTURBATION.",
      });
    } else {
      setPillars({
        CLOCK_GENE_EXPRESSION: true,
        LONGITUDINAL_RHYTHM: true,
        LINEAGE_TRACING: true,
        SPATIAL_TRANSCRIPTOMICS: true,
        FUNCTIONAL_PERTURBATION: true,
      });
      setParams((p) => ({ ...p, gestationalMaturation: Math.max(p.gestationalMaturation, 0.72) }));
      setClaimScope("CAUSAL_EPDC_FATE");
      toast.success("Loaded 5-Pillar Mechanistic Simulation Gate");
    }
  };

  const handleCommitAudit = () => {
    const next = appendG01AuditRecord(ledger, auditTag, evaluation, simResult);
    setLedger(next);
    toast.success(`Appended G01_NEXT Audit #${next.length}`, {
      description: `Verdict: ${evaluation.verdict} · Coh=${simResult.phaseCoherenceIndex.toFixed(3)}`,
    });
  };

  const handleRunSelfTest = () => {
    const rep = runAllG01SelfTests();
    setSelfTestReport(rep);
    if (rep.allPassed) {
      toast.success(`G01_NEXT Self-Test: ${rep.passedCount}/${rep.totalChecks} PASS`, {
        description: "All 6 nodes, DD free-run, 4 epistemic rule guards & SHA-256 chain verified.",
      });
    } else {
      toast.error(`G01_NEXT Self-Test: ${rep.passedCount}/${rep.totalChecks} PASS`);
    }
  };

  const handleExportJson = () => {
    const payload = {
      module: "G01_NEXT_CIRCADIAN_EPDC_PATHWAY",
      scope: "SIMULATION_ONLY_NON_CLINICAL (CLIN_VAL=0)",
      pathway: G01_PATHWAY_NODES,
      validationPillars: G01_VALIDATION_PILLARS,
      epistemicRules: G01_EPISTEMIC_RULES,
      simulationParams: params,
      simulationMetrics: {
        meanSolarAmplitude: simResult.meanSolarAmplitude,
        meanMaternalAmplitude: simResult.meanMaternalAmplitude,
        fetalIntrinsicAmplitude: simResult.fetalIntrinsicAmplitude,
        cardiacPhaseLagHours: simResult.cardiacPhaseLagHours,
        phaseCoherenceIndex: simResult.phaseCoherenceIndex,
        freeRunningOscillatorDetected: simResult.freeRunningOscillatorDetected,
        epdcFate: simResult.epdcFate,
      },
      latestEvaluation: evaluation,
      auditLedger: ledger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `g01-next-circadian-epdc-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported G01_NEXT Simulation & Audit JSON");
  };

  const verdictStyle =
    evaluation.verdict === "VERIFIED_SIMULATION_GATE"
      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50"
      : evaluation.verdict === "CORRELATIVE_ONLY_HOLD"
        ? "bg-amber-500/20 text-amber-300 border-amber-500/50"
        : "bg-rose-500/20 text-rose-300 border-rose-500/50";

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header Banner */}
      <section className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold tracking-wider">
                G01_NEXT :: CIRCADIAN → CARDIAC EPDC FATE
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                CLIN_VAL=0 (RESEARCH MODEL)
              </span>
              <span className={`px-2 py-0.5 rounded border font-bold ${verdictStyle}`}>
                {evaluation.verdict}
              </span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              SOLAR_CYCLE &gt; MATERNAL_CIRCADIAN_SIGNAL &gt; FETAL_CLOCK_DEVELOPMENT &gt; CARDIAC_PERIPHERAL_CLOCK &gt; EMT_SIGNAL_HISTORY &gt; EPDC_FATE
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTest}
              className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/50 font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run Self-Test (8/8)
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>

            {onEmitG01Frame && (
              <button
                type="button"
                onClick={() => onEmitG01Frame(ledger, simResult)}
                className="px-3 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" /> Emit S.E.33 Frame
              </button>
            )}

            {onTriggerKhandhaIntake && (
              <button
                type="button"
                onClick={() => onTriggerKhandhaIntake(ledger, evaluation.verdict)}
                className="px-3 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/40 font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5" /> Log Khandha Intake
              </button>
            )}
          </div>
        </div>

        {/* 4 Strict Epistemic Rule Guards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-800/80">
          {G01_EPISTEMIC_RULES.map((rule) => {
            const violated = evaluation.violatedRules.includes(rule.id);
            return (
              <div
                key={rule.id}
                className={`rounded-xl border p-2.5 ${
                  violated
                    ? "bg-rose-950/40 border-rose-500/60 text-rose-200"
                    : "bg-slate-950/70 border-slate-800 text-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-bold text-[11px]">
                  <span className={violated ? "text-rose-300" : "text-amber-300"}>{rule.id}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] ${
                      violated ? "bg-rose-500/30 text-rose-100" : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {violated ? "TRIGGERED_HOLD" : "GUARD_OK"}
                  </span>
                </div>
                <p className="text-[10px] opacity-80 mt-1 leading-snug">{rule.guardDescription}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6-Node Signal Cascade */}
      <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
        <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
          <Sun className="w-4 h-4 text-amber-400" /> [G01_NEXT CASCADE] 6-Stage Developmental Signal Chain
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {G01_PATHWAY_NODES.map((node) => {
            let liveValue = "";
            if (node.id === "SOLAR_CYCLE") {
              liveValue = params.constantDarknessDD
                ? "0.000 (DD Free-Run)"
                : `Mean ${simResult.meanSolarAmplitude.toFixed(3)}`;
            } else if (node.id === "MATERNAL_CIRCADIAN_SIGNAL") {
              liveValue = `Mean ${simResult.meanMaternalAmplitude.toFixed(3)} (Δ${params.maternalPhaseShiftHours >= 0 ? "+" : ""}${params.maternalPhaseShiftHours}h)`;
            } else if (node.id === "FETAL_CLOCK_DEVELOPMENT") {
              liveValue = `Intrinsic ${simResult.fetalIntrinsicAmplitude.toFixed(3)}`;
            } else if (node.id === "CARDIAC_PERIPHERAL_CLOCK") {
              liveValue = `Lag ${simResult.cardiacPhaseLagHours}h · Coh ${simResult.phaseCoherenceIndex.toFixed(3)}`;
            } else if (node.id === "EMT_SIGNAL_HISTORY") {
              liveValue = `ΣEMT ${simResult.finalCumulativeEmt.toFixed(3)}`;
            } else {
              liveValue = `Fib ${simResult.epdcFate.cardiacFibroblastPct}% · VSMC ${simResult.epdcFate.vascularSmoothMusclePct}%`;
            }

            return (
              <div
                key={node.id}
                className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex flex-col justify-between space-y-2"
              >
                <div>
                  <div className="text-[10px] text-cyan-400 font-bold">STAGE 0{node.order}</div>
                  <div className="text-[11px] font-bold text-slate-100 break-words mt-0.5">{node.id}</div>
                  <div className="text-[10px] text-amber-300 mt-0.5">{node.role}</div>
                  <p className="text-[10px] text-slate-400 mt-1 leading-snug">{node.mechanismNote}</p>
                </div>
                <div className="pt-2 border-t border-slate-800/80 text-[10px] text-emerald-300 font-bold">
                  {liveValue}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Simulator Controls + 72h Waveform & EPDC Fate */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
              <Sliders className="w-4 h-4" /> Entrainment &amp; Free-Run Controls
            </h2>
            <button
              type="button"
              onClick={() => setParams(DEFAULT_G01_SIMULATION_PARAMS)}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800 cursor-pointer">
            <div>
              <div className="font-bold text-amber-300">Constant Darkness (DD Free-Run)</div>
              <div className="text-[10px] text-slate-400">
                Removes solar zeitgeber to test ZEITGEBER!=OSCILLATOR
              </div>
            </div>
            <input
              type="checkbox"
              checked={params.constantDarknessDD}
              onChange={(e) => setParams((p) => ({ ...p, constantDarknessDD: e.target.checked }))}
              className="w-4 h-4 accent-amber-400"
            />
          </label>

          <div className="space-y-3 text-[11px]">
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Photoperiod (Light h / 24h)</span>
                <span className="text-cyan-300 font-bold">{params.photoperiodHours}h</span>
              </div>
              <input
                type="range"
                min={4}
                max={20}
                step={1}
                value={params.photoperiodHours}
                onChange={(e) => setParams((p) => ({ ...p, photoperiodHours: Number(e.target.value) }))}
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Gestational TTFL Maturation</span>
                <span className="text-emerald-300 font-bold">{(params.gestationalMaturation * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={params.gestationalMaturation}
                onChange={(e) => setParams((p) => ({ ...p, gestationalMaturation: Number(e.target.value) }))}
                className="w-full accent-emerald-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Maternal Phase Shift (Jet-Lag Δh)</span>
                <span className="text-amber-300 font-bold">
                  {params.maternalPhaseShiftHours >= 0 ? "+" : ""}
                  {params.maternalPhaseShiftHours}h
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={6}
                step={0.5}
                value={params.maternalPhaseShiftHours}
                onChange={(e) => setParams((p) => ({ ...p, maternalPhaseShiftHours: Number(e.target.value) }))}
                className="w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Cardiac Peripheral Coupling</span>
                <span className="text-indigo-300 font-bold">{(params.cardiacCoupling * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.02}
                value={params.cardiacCoupling}
                onChange={(e) => setParams((p) => ({ ...p, cardiacCoupling: Number(e.target.value) }))}
                className="w-full accent-indigo-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>EMT Signal Sensitivity</span>
                <span className="text-rose-300 font-bold">{params.emtSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.5}
                step={0.05}
                value={params.emtSensitivity}
                onChange={(e) => setParams((p) => ({ ...p, emtSensitivity: Number(e.target.value) }))}
                className="w-full accent-rose-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
            <div className="bg-slate-950/70 rounded-xl p-2.5 border border-slate-800">
              <div className="text-[10px] text-slate-400">Free-Run Oscillator</div>
              <div className={`font-bold mt-0.5 ${simResult.freeRunningOscillatorDetected ? "text-emerald-300" : "text-amber-300"}`}>
                {simResult.freeRunningOscillatorDetected ? "DETECTED" : "MATERNAL_DRIVEN"}
              </div>
            </div>
            <div className="bg-slate-950/70 rounded-xl p-2.5 border border-slate-800">
              <div className="text-[10px] text-slate-400">Phase Coherence</div>
              <div className="font-bold text-cyan-300 mt-0.5">{simResult.phaseCoherenceIndex.toFixed(4)}</div>
            </div>
          </div>
        </div>

        <div className="xl:col-span-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-cyan-400" /> 72-Hour Circadian &amp; Cardiac Peripheral Trajectory
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={simResult.series72h} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="hour" stroke="#64748b" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 1.2]} stroke="#64748b" tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#020617",
                      borderColor: "#334155",
                      borderRadius: "8px",
                      fontSize: "11px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "10px" }} />
                  <Line type="monotone" dataKey="solarCycle" name="SOLAR_CYCLE" stroke="#fbbf24" dot={false} strokeWidth={1.6} />
                  <Line type="monotone" dataKey="maternalSignal" name="MATERNAL_SIGNAL" stroke="#38bdf8" dot={false} strokeWidth={1.8} />
                  <Line type="monotone" dataKey="fetalClock" name="FETAL_CLOCK" stroke="#34d399" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="cardiacClock" name="CARDIAC_PERIPHERAL" stroke="#a78bfa" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="emtSignal" name="EMT_SIGNAL" stroke="#fb7185" dot={false} strokeWidth={1.6} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2 mb-2">
              <HeartPulse className="w-4 h-4 text-rose-400" /> Simulated EPDC Lineage Fate Distribution (100% Sum)
            </h3>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={epdcChartData} margin={{ top: 6, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="lineage" stroke="#64748b" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 60]} stroke="#64748b" tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#020617",
                      borderColor: "#334155",
                      borderRadius: "8px",
                      fontSize: "11px",
                    }}
                  />
                  <Bar dataKey="pct" name="Simulated Lineage Share (%)" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* 5-Pillar Validation Gate + Append-Only Research Audit Ledger */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> [VALIDATION] 5-Pillar Empirical Gate
            </h2>
            <span className="text-[11px] text-slate-300 font-bold">
              {evaluation.passedPillarsCount}/5 Active
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyEpistemicPreset("EXPR_ONLY_HOLD")}
              className="px-2 py-1 rounded bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 text-[10px] cursor-pointer"
            >
              Expression Only (HOLD)
            </button>
            <button
              type="button"
              onClick={() => applyEpistemicPreset("CORR_NO_PERTURB_HOLD")}
              className="px-2 py-1 rounded bg-amber-950/60 hover:bg-amber-900/60 text-amber-300 border border-amber-500/30 text-[10px] cursor-pointer"
            >
              Correlation Only (HOLD)
            </button>
            <button
              type="button"
              onClick={() => applyEpistemicPreset("FULL_5_PILLAR_PASS")}
              className="px-2 py-1 rounded bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-500/30 text-[10px] cursor-pointer"
            >
              Full 5-Pillar Causal Gate (PASS)
            </button>
          </div>

          <div className="space-y-2">
            {G01_VALIDATION_PILLARS.map((pillar) => {
              const checked = pillars[pillar.id];
              return (
                <label
                  key={pillar.id}
                  className={`flex items-start gap-3 p-2.5 rounded-xl border cursor-pointer transition ${
                    checked
                      ? "bg-emerald-950/25 border-emerald-500/40"
                      : "bg-slate-950/70 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePillar(pillar.id)}
                    className="mt-0.5 w-4 h-4 accent-emerald-400"
                  />
                  <div>
                    <div className="font-bold text-slate-100">{pillar.id}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{pillar.requirement}</div>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[11px] text-slate-300 font-bold">Claim Scope Under Audit:</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: "CORRELATIVE_OBSERVATION", label: "Correlative Only" },
                  { id: "AUTONOMOUS_RHYTHM", label: "Autonomous Rhythm" },
                  { id: "CAUSAL_EPDC_FATE", label: "Causal EPDC Fate" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setClaimScope(opt.id)}
                  className={`py-2 px-2 rounded-lg border font-semibold cursor-pointer ${
                    claimScope === opt.id
                      ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50"
                      : "bg-slate-950 text-slate-400 border-slate-800"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className={`p-3 rounded-xl border ${verdictStyle}`}>
            <div className="flex items-center gap-1.5 font-bold">
              {evaluation.verdict === "VERIFIED_SIMULATION_GATE" ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
              <span>{evaluation.summary}</span>
            </div>
          </div>
        </div>

        {/* Append-Only SHA-256 Research Audit Ledger */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Lock className="w-4 h-4 text-cyan-400" /> Append-Only Epistemic Audit Ledger
              </h2>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Chain Valid: <strong className="text-emerald-300">{String(ledgerCheck.valid).toUpperCase()}</strong> ·{" "}
                {ledger.length} entries (ADD_MORE_NEVER_ERASE)
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={auditTag}
              onChange={(e) => setAuditTag(e.target.value)}
              placeholder="Audit checkpoint label..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100"
            />
            <button
              type="button"
              onClick={handleCommitAudit}
              className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/50 font-bold cursor-pointer shrink-0"
            >
              Commit Audit
            </button>
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {[...ledger].reverse().map((item) => (
              <div
                key={item.recordId}
                className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-cyan-300">
                    #{item.seq} · {item.recordId}
                  </span>
                  <span className="text-[10px] text-slate-400">{item.recordedAtUtc}</span>
                </div>
                <div className="text-slate-200">{item.tag}</div>
                <div className="text-[10px] text-slate-400 flex flex-wrap gap-x-3">
                  <span>Verdict: {item.verdict}</span>
                  <span>Pillars: {item.passedPillarsCount}/5</span>
                  <span>Coh: {item.phaseCoherenceIndex.toFixed(3)}</span>
                  <span>Hash: {item.entryHash.slice(0, 16)}...</span>
                </div>
              </div>
            ))}
          </div>

          {selfTestReport && (
            <div className="border-t border-slate-800 pt-3 space-y-2">
              <div className="text-xs font-bold text-emerald-300">
                Self-Test Matrix: {selfTestReport.passedCount}/{selfTestReport.totalChecks} PASS
              </div>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {selfTestReport.checks.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 text-[10px] px-2 py-1 rounded bg-slate-950 border border-slate-800"
                  >
                    <span className="text-slate-200 truncate">
                      #{c.id} {c.name}
                    </span>
                    <span className={c.status === "PASS" ? "text-emerald-300 font-bold" : "text-rose-400 font-bold"}>
                      {c.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
