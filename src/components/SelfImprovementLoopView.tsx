import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Cpu,
  FlaskConical,
  Network,
  Pause,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { BusNodeTabTarget } from "../utils/systemCircuitBus";
import {
  appendEvolutionEntry,
  buildRegressionProbeCandidate,
  createInitialEvolutionLedger,
  decideCandidateOutcome,
  DEFAULT_EVOLUTION_PARAMS,
  evaluateEvolutionParams,
  EvolutionCandidate,
  EvolutionExportSummary,
  EvolutionHistoryPoint,
  EvolutionLedgerEntry,
  EvolutionParams,
  loadPersistedEvolutionBundle,
  proposeCandidateMutation,
  runAllEvolutionSelfTests,
  savePersistedEvolutionBundle,
  SELF_IMPROVEMENT_GOVERNANCE,
  summarizeEvolutionForExport,
  verifyEvolutionLedger,
} from "../utils/selfImprovementLoop";

type NavTarget = BusNodeTabTarget | "system_circuit_bus";

interface SelfImprovementLoopViewProps {
  onSummaryChange?: (summary: EvolutionExportSummary) => void;
  onEmitEvolutionFrame?: (
    ledger: EvolutionLedgerEntry[],
    params: EvolutionParams,
    generation: number
  ) => void;
  onTriggerKhandhaIntake?: (
    ledger: EvolutionLedgerEntry[],
    generation: number,
    fitness: number,
    label: string
  ) => void;
  onNavigateTab?: (tab: NavTarget) => void;
}

const STAGE_ORDER = [
  { id: "OBSERVE", label: "1. OBSERVE", sub: "ตรวจวัด M45" },
  { id: "DIAGNOSE", label: "2. DIAGNOSE", sub: "ประเมิน Fitness" },
  { id: "HYPOTHESIZE", label: "3. HYPOTHESIZE", sub: "สร้างข้อเสนอ" },
  { id: "EVALUATE_GATE", label: "4. EVALUATE/GATE", sub: "กันถดถอย + ล็อก" },
  { id: "COMMIT", label: "5. COMMIT ↺", sub: "บันทึก SHA-256" },
] as const;

function buildFitnessPolyline(
  points: EvolutionHistoryPoint[],
  width: number,
  height: number
): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const y = height - (points[0].fitness / 100) * (height - 16) - 8;
    return `0,${y.toFixed(1)} ${width},${y.toFixed(1)}`;
  }
  return points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * width;
      const y = height - (Math.max(0, Math.min(100, p.fitness)) / 100) * (height - 16) - 8;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export const SelfImprovementLoopView: React.FC<SelfImprovementLoopViewProps> = ({
  onSummaryChange,
  onEmitEvolutionFrame,
  onTriggerKhandhaIntake,
  onNavigateTab,
}) => {
  const initialBundle = useMemo(() => loadPersistedEvolutionBundle(), []);

  const [params, setParams] = useState<EvolutionParams>(initialBundle.params);
  const [generation, setGeneration] = useState<number>(initialBundle.generation);
  const [history, setHistory] = useState<EvolutionHistoryPoint[]>(initialBundle.history);
  const [ledger, setLedger] = useState<EvolutionLedgerEntry[]>(initialBundle.ledger);

  const [autoEvolve, setAutoEvolve] = useState<boolean>(false);
  const [manualGateMode, setManualGateMode] = useState<boolean>(true);
  const [stageTick, setStageTick] = useState<number>(0);
  const [pendingCandidate, setPendingCandidate] = useState<EvolutionCandidate | null>(null);
  const [noteInput, setNoteInput] = useState<string>("");

  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllEvolutionSelfTests()
  );

  const currentEval = useMemo(() => evaluateEvolutionParams(params), [params]);
  const verify = useMemo(() => verifyEvolutionLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeEvolutionForExport(ledger, params, generation),
    [ledger, params, generation]
  );

  useEffect(() => {
    savePersistedEvolutionBundle({
      ledger,
      params,
      generation,
      history,
      summary: exportSummary,
    });
    onSummaryChange?.(exportSummary);
  }, [ledger, params, generation, history, exportSummary, onSummaryChange]);

  const applyCandidate = (
    cand: EvolutionCandidate,
    forceDecision?: "ACCEPTED" | "REJECTED_REGRESSION",
    sourceTag: "AUTO" | "MANUAL" = "AUTO"
  ) => {
    const autoOutcome = decideCandidateOutcome(cand, params);
    const decision = forceDecision ?? autoOutcome.decision;
    const nextParams =
      decision === "ACCEPTED" && cand.passesGovernanceLock ? cand.params : params;
    const nextGen = cand.generation;
    const resultingFitness =
      decision === "ACCEPTED" ? cand.candidateFitness : cand.baselineFitness;

    const category: EvolutionLedgerEntry["category"] =
      sourceTag === "MANUAL"
        ? "EVO_MANUAL"
        : decision === "ACCEPTED"
        ? "EVO_ACCEPT"
        : "EVO_REJECT";

    const dedupKey = `EVO:G${nextGen}:${cand.strategy}:${decision}:${cand.params.feedbackBiasDb}:${cand.params.analogGain}`;
    const res = appendEvolutionEntry(ledger, {
      generation: nextGen,
      category,
      decision,
      fitnessScore: resultingFitness.totalScore,
      deltaScore: decision === "ACCEPTED" ? cand.deltaScore : 0,
      intervalPts: resultingFitness.effectiveIntervalPts,
      dedupKey,
      summary: `${cand.strategy} -> ${decision} | FIT=${resultingFitness.totalScore} (Δcand=${cand.deltaScore >= 0 ? "+" : ""}${cand.deltaScore}) | bias=${cand.params.feedbackBiasDb} dB | BUS_B=0V/6P`,
    });

    setParams(nextParams);
    setGeneration(nextGen);
    if (res.appended) {
      setLedger(res.ledger);
    }
    setHistory((prev) => [
      ...prev.slice(-29),
      {
        generation: nextGen,
        fitness: resultingFitness.totalScore,
        intervalPts: resultingFitness.effectiveIntervalPts,
        decision,
        strategy: cand.strategy,
      },
    ]);
    setPendingCandidate(null);
    setStageTick((t) => (t + 1) % 5);

    if (decision === "ACCEPTED") {
      toast.success(`Gen ${nextGen}: ยอมรับการพัฒนาวงจร BUS A`, {
        description: `Fitness ${cand.baselineFitness.totalScore} → ${cand.candidateFitness.totalScore} (Δ=+${cand.deltaScore})`,
      });
    } else {
      toast.warning(`Gen ${nextGen}: ปฏิเสธข้อเสนอ (Non-Regression Gate)`, {
        description: `Δ=${cand.deltaScore >= 0 ? "+" : ""}${cand.deltaScore} · คงค่าปลอดภัยเดิมไว้`,
      });
    }
  };

  const handleStepEvolution = () => {
    const nextGen = generation + 1;
    const cand = proposeCandidateMutation(params, nextGen);
    if (manualGateMode) {
      setPendingCandidate(cand);
      setStageTick(3); // Highlight EVALUATE_GATE
      toast.info(`สร้างข้อเสนอ Gen ${nextGen} (${cand.strategy}) รอการอนุมัติ`, {
        description: `คาดการณ์ Fitness ${cand.baselineFitness.totalScore} → ${cand.candidateFitness.totalScore} (Δ=${cand.deltaScore >= 0 ? "+" : ""}${cand.deltaScore})`,
      });
    } else {
      applyCandidate(cand, undefined, "AUTO");
    }
  };

  const handleBurstFive = () => {
    let curParams = params;
    let curGen = generation;
    let curLedger = ledger;
    const newHist: EvolutionHistoryPoint[] = [];
    let accepted = 0;
    let rejected = 0;

    for (let i = 0; i < 5; i++) {
      curGen += 1;
      const cand = proposeCandidateMutation(curParams, curGen);
      const outcome = decideCandidateOutcome(cand, curParams);
      const resultingFitness =
        outcome.decision === "ACCEPTED" ? cand.candidateFitness : cand.baselineFitness;
      curParams = outcome.nextParams;
      if (outcome.decision === "ACCEPTED") accepted += 1;
      else rejected += 1;

      const res = appendEvolutionEntry(curLedger, {
        generation: curGen,
        category: outcome.decision === "ACCEPTED" ? "EVO_ACCEPT" : "EVO_REJECT",
        decision: outcome.decision,
        fitnessScore: resultingFitness.totalScore,
        deltaScore: outcome.decision === "ACCEPTED" ? cand.deltaScore : 0,
        intervalPts: resultingFitness.effectiveIntervalPts,
        dedupKey: `EVO:G${curGen}:${cand.strategy}:${outcome.decision}:${cand.params.feedbackBiasDb}:${cand.params.analogGain}:B`,
        summary: `Burst ${cand.strategy} -> ${outcome.decision} | FIT=${resultingFitness.totalScore} | bias=${curParams.feedbackBiasDb} dB`,
      });
      if (res.appended) curLedger = res.ledger;
      newHist.push({
        generation: curGen,
        fitness: resultingFitness.totalScore,
        intervalPts: resultingFitness.effectiveIntervalPts,
        decision: outcome.decision,
        strategy: cand.strategy,
      });
    }

    setParams(curParams);
    setGeneration(curGen);
    setLedger(curLedger);
    setHistory((prev) => [...prev, ...newHist].slice(-30));
    setPendingCandidate(null);
    setStageTick(4);
    toast.success(`เร่งรอบพัฒนาตัวเอง +5 Generations (ถึง Gen ${curGen})`, {
      description: `ยอมรับ ${accepted} รอบ · ปฏิเสธการถดถอย ${rejected} รอบ · BUS B ไม่ถูกแตะต้อง`,
    });
  };

  const handleRunRegressionProbe = () => {
    const nextGen = generation + 1;
    const probe = buildRegressionProbeCandidate(params, nextGen);
    applyCandidate(probe, undefined, "AUTO");
  };

  const handleResetBaseline = () => {
    setAutoEvolve(false);
    setPendingCandidate(null);
    const freshLedger = createInitialEvolutionLedger();
    const baseEval = evaluateEvolutionParams(DEFAULT_EVOLUTION_PARAMS);
    setParams(DEFAULT_EVOLUTION_PARAMS);
    setGeneration(0);
    setLedger(freshLedger);
    setHistory([
      {
        generation: 0,
        fitness: baseEval.fitness.totalScore,
        intervalPts: baseEval.fitness.effectiveIntervalPts,
        decision: "BASELINE",
        strategy: "BASELINE",
      },
    ]);
    setStageTick(0);
    toast.info("รีเซ็ตพารามิเตอร์วงจรพัฒนาตัวเองกลับสู่ Baseline Gen 0 แล้ว");
  };

  const handleCommitNote = () => {
    const txt = noteInput.trim();
    if (!txt) {
      toast.warning("กรุณากรอกข้อความบันทึกก่อนกดบันทึก");
      return;
    }
    const res = appendEvolutionEntry(ledger, {
      generation,
      category: "NOTE",
      decision: "BASELINE",
      fitnessScore: currentEval.fitness.totalScore,
      deltaScore: 0,
      intervalPts: currentEval.fitness.effectiveIntervalPts,
      dedupKey: `EVO_NOTE:G${generation}:${txt.toLowerCase().slice(0, 48)}`,
      summary: txt,
    });
    if (res.duplicateBlocked) {
      toast.warning("ป้องกันรายการซ้ำ: บันทึกนี้มีอยู่แล้วใน Gen ปัจจุบัน");
      return;
    }
    setLedger(res.ledger);
    setNoteInput("");
    toast.success("บันทึกหมายเหตุลงบัญชีวิวัฒนาการ SHA-256 แล้ว");
  };

  const handleRunSelfTests = () => {
    const res = runAllEvolutionSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(`ชุดทดสอบวงจรพัฒนาตัวเองผ่าน ${res.passedCount}/${res.totalChecks}`);
    } else {
      toast.error(`ชุดทดสอบไม่ผ่านบางรายการ (${res.passedCount}/${res.totalChecks})`);
    }
  };

  // Optional auto-evolve timer (strictly BUS A simulation parameters only!)
  useEffect(() => {
    if (!autoEvolve) return;
    const timer = window.setInterval(() => {
      setStageTick((t) => {
        const nextT = (t + 1) % 5;
        return nextT;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [autoEvolve]);

  // Run one safe auto-step whenever auto-evolve completes stage cycle back to 4
  useEffect(() => {
    if (!autoEvolve || stageTick !== 4) return;
    const nextGen = generation + 1;
    const cand = proposeCandidateMutation(params, nextGen);
    applyCandidate(cand, undefined, "AUTO");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageTick, autoEvolve]);

  const fitnessPoly = useMemo(() => buildFitnessPolyline(history, 420, 110), [history]);
  const activeStageIndex = stageTick % 5;

  return (
    <div className="space-y-6">
      {/* Header & Hard Safety Locks */}
      <section className="rounded-2xl border border-violet-500/40 bg-gradient-to-br from-slate-900 via-slate-950 to-violet-950/50 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-200 border border-violet-400/40">
                MODULE 46 · SELF-IMPROVEMENT CLOSED-LOOP
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                SCOPE: {SELF_IMPROVEMENT_GOVERNANCE.mutationScope}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                BUS_B_IMMUTABLE=TRUE (0V/6P)
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-600">
                AUTO_MERGE=FALSE · AUTO_DEPLOY=FALSE
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Sparkles className="w-6 h-6 text-violet-400" />
              วงจรระบบพัฒนาตัวเองแบบปิด (Closed-Loop Self-Improvement Circuit)
            </h2>
            <p className="text-sm text-slate-300 max-w-4xl">
              เชื่อมต่อวงจรเรียนรู้และปรับจูนพารามิเตอร์เข้ากับ <strong className="text-cyan-300">M45 System Circuit Bus</strong> แบบ 5 ขั้นตอน
              (<strong className="text-violet-300">OBSERVE → DIAGNOSE → HYPOTHESIZE → EVALUATE/GATE → COMMIT ↺</strong>)
              พร้อมด่านคัดกรองป้องกันการถดถอย (Non-Regression Gate) และล็อกห้ามแก้ไขข้อมูลหลักฐานบริษัท <strong className="text-amber-300">BUS B</strong> โดยเด็ดขาด
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setAutoEvolve((v) => !v)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer ${
                autoEvolve
                  ? "bg-violet-500/25 text-violet-100 border-violet-400/60"
                  : "bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700"
              }`}
            >
              {autoEvolve ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {autoEvolve ? "หยุด Auto-Evolve" : "เปิด Auto-Evolve"}
            </button>
            <button
              onClick={handleStepEvolution}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 hover:bg-emerald-500/30 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              พัฒนา 1 รอบ
            </button>
            <button
              onClick={handleBurstFive}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 hover:bg-cyan-500/30 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              เร่ง +5 Gens
            </button>
            <button
              onClick={handleRunRegressionProbe}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-rose-500/20 text-rose-200 border border-rose-400/50 hover:bg-rose-500/30 transition cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              ทดสอบกันถดถอย
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">GENERATION</div>
            <div className="mt-1 text-lg font-bold text-violet-300 font-mono">
              GEN #{generation}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">FITNESS SCORE</div>
            <div className="mt-1 text-lg font-bold text-emerald-300 font-mono">
              {currentEval.fitness.totalScore} / 100
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">TOTAL GAIN (Δ)</div>
            <div className="mt-1 text-lg font-bold text-cyan-300 font-mono">
              {exportSummary.totalGain >= 0 ? "+" : ""}
              {exportSummary.totalGain}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">BUS A GAP (S/N)</div>
            <div className="mt-1 text-lg font-bold text-rose-300 font-mono">
              {currentEval.fitness.effectiveIntervalPts} pts
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">BUS B LOCK</div>
            <div className="mt-1 text-sm font-bold text-amber-300 font-mono">
              {exportSummary.stellaVerifiedCount} VER / {exportSummary.stellaPendingCount} PEND
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">ACCEPT / REJECT</div>
            <div className="mt-1 text-lg font-bold text-slate-100 font-mono">
              {exportSummary.acceptedCount} / {exportSummary.rejectedCount}
            </div>
          </div>
        </div>
      </section>

      {/* Self-Test & Mode Strip */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span
            className={`px-2 py-0.5 rounded font-bold ${
              selfTestReport.allPassed
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                : "bg-rose-500/20 text-rose-300 border border-rose-400/40"
            }`}
          >
            SELFTEST: {selfTestReport.passedCount}/{selfTestReport.totalChecks}
          </span>
          {selfTestReport.checks.map((c) => (
            <span
              key={c.id}
              title={c.detail}
              className="px-2 py-0.5 rounded border bg-slate-950 text-emerald-300 border-emerald-500/30 flex items-center gap-1"
            >
              <CheckCircle2 className="w-3 h-3" />
              {c.id}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setManualGateMode((v) => !v)}
            className={`px-2.5 py-1 rounded text-xs font-mono border cursor-pointer ${
              manualGateMode
                ? "bg-amber-500/20 text-amber-200 border-amber-400/40"
                : "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
            }`}
          >
            Gate: {manualGateMode ? "MANUAL_APPROVAL" : "AUTO_ADOPT_SIM"}
          </button>
          <button
            onClick={handleRunSelfTests}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-mono cursor-pointer"
          >
            Re-run
          </button>
          <button
            onClick={handleResetBaseline}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 text-xs font-mono cursor-pointer"
          >
            Reset Gen 0
          </button>
          <button
            onClick={() => onEmitEvolutionFrame?.(ledger, params, generation)}
            className="px-2.5 py-1 rounded bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 text-xs font-mono flex items-center gap-1 cursor-pointer"
          >
            <Radio className="w-3 h-3" /> S.E.33
          </button>
          <button
            onClick={() =>
              onTriggerKhandhaIntake?.(
                ledger,
                generation,
                currentEval.fitness.totalScore,
                `GEN${generation}`
              )
            }
            className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 text-xs font-mono flex items-center gap-1 cursor-pointer"
          >
            <ShieldCheck className="w-3 h-3" /> Khandha
          </button>
        </div>
      </section>

      {/* 5-Stage Closed-Loop SVG */}
      <section className="rounded-2xl border border-slate-800 bg-slate-950/90 p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-violet-400" />
            ผังวงจรพัฒนาตัวเอง 5 ขั้นตอน (Closed-Loop Evolution Feedback)
          </h3>
          <button
            onClick={() => onNavigateTab?.("system_circuit_bus")}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-200 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Network className="w-3.5 h-3.5" /> กลับไป M45 System Circuit Bus
          </button>
        </div>

        <div className="overflow-x-auto">
          <svg viewBox="0 0 960 155" className="w-full min-w-[740px] h-auto">
            {STAGE_ORDER.map((stage, idx) => {
              const x = 18 + idx * 188;
              const isActive = idx === activeStageIndex;
              return (
                <g key={stage.id}>
                  <rect
                    x={x}
                    y={24}
                    width="162"
                    height="78"
                    rx="14"
                    fill={isActive ? "rgba(139, 92, 246, 0.22)" : "#0f172a"}
                    stroke={isActive ? "#a78bfa" : "#334155"}
                    strokeWidth={isActive ? "2.5" : "1.5"}
                  />
                  <text
                    x={x + 81}
                    y={56}
                    textAnchor="middle"
                    fill={isActive ? "#ede9fe" : "#cbd5e1"}
                    fontSize="11.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {stage.label}
                  </text>
                  <text
                    x={x + 81}
                    y={78}
                    textAnchor="middle"
                    fill={isActive ? "#c4b5fd" : "#94a3b8"}
                    fontSize="10.5"
                  >
                    {stage.sub}
                  </text>
                  {idx < STAGE_ORDER.length - 1 && (
                    <>
                      <line
                        x1={x + 162}
                        y1={63}
                        x2={x + 188}
                        y2={63}
                        stroke={idx === activeStageIndex ? "#a78bfa" : "#475569"}
                        strokeWidth="2.5"
                      />
                      <polygon
                        points={`${x + 188},63 ${x + 180},58 ${x + 180},68`}
                        fill={idx === activeStageIndex ? "#a78bfa" : "#64748b"}
                      />
                    </>
                  )}
                </g>
              );
            })}
            {/* Return Feedback Rail (COMMIT -> OBSERVE) */}
            <path
              d="M 852 102 L 852 132 L 99 132 L 99 102"
              fill="none"
              stroke="rgba(52, 211, 153, 0.65)"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            <polygon points="99,102 94,110 104,110" fill="#34d399" />
            <text x="475" y="148" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontFamily="monospace">
              FEEDBACK LOOP BACK TO M45 (BUS_A bias={params.feedbackBiasDb} dB · gain={params.analogGain}x · {params.carrier})
            </text>
          </svg>
        </div>
      </section>

      {/* Pending Candidate Approval Card (Manual Gate) */}
      {pendingCandidate && (
        <section className="rounded-2xl border border-amber-400/50 bg-amber-950/20 p-5 space-y-3 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono text-amber-300">
                PENDING HUMAN APPROVAL · {pendingCandidate.id}
              </div>
              <h3 className="text-base font-bold text-white">
                ข้อเสนอการปรับจูน Gen {pendingCandidate.generation} ({pendingCandidate.strategy})
              </h3>
              <p className="text-xs text-slate-300">{pendingCandidate.rationaleTh}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => applyCandidate(pendingCandidate, "ACCEPTED", "MANUAL")}
                disabled={!pendingCandidate.passesGovernanceLock}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> อนุมัติใช้ค่า
              </button>
              <button
                onClick={() =>
                  applyCandidate(pendingCandidate, "REJECTED_REGRESSION", "MANUAL")
                }
                className="px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" /> ปฏิเสธ
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
              <div className="text-slate-400">FITNESS</div>
              <div className="text-emerald-300 font-bold">
                {pendingCandidate.baselineFitness.totalScore} → {pendingCandidate.candidateFitness.totalScore} (Δ=
                {pendingCandidate.deltaScore >= 0 ? "+" : ""}
                {pendingCandidate.deltaScore})
              </div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
              <div className="text-slate-400">GAP (S/N)</div>
              <div className="text-cyan-300 font-bold">
                {pendingCandidate.baselineFitness.effectiveIntervalPts} →{" "}
                {pendingCandidate.candidateFitness.effectiveIntervalPts} pts
              </div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
              <div className="text-slate-400">bias / gain</div>
              <div className="text-slate-100">
                {params.feedbackBiasDb}→{pendingCandidate.params.feedbackBiasDb} dB ·{" "}
                {pendingCandidate.params.analogGain}x
              </div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
              <div className="text-slate-400">BUS B GUARD</div>
              <div className="text-amber-300 font-bold">
                {pendingCandidate.passesGovernanceLock ? "IMMUTABLE OK" : "BLOCKED"}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Fitness Progression + Diagnostics & Hard Locks */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Fitness Chart */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              กราฟความก้าวหน้า Fitness Score (Gen 0 → Gen {generation})
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {currentEval.fitness.compensationCode}
            </span>
          </div>

          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
            <svg viewBox="0 0 420 110" className="w-full h-32">
              <line x1="0" y1="20" x2="420" y2="20" stroke="#1e293b" strokeDasharray="3 3" />
              <line x1="0" y1="55" x2="420" y2="55" stroke="#1e293b" strokeDasharray="3 3" />
              <line x1="0" y1="90" x2="420" y2="90" stroke="#1e293b" strokeDasharray="3 3" />
              <polyline
                fill="none"
                stroke="#34d399"
                strokeWidth="2.5"
                points={fitnessPoly}
              />
              {history.map((pt, i) => {
                const x = history.length === 1 ? 210 : (i / (history.length - 1)) * 420;
                const y = 110 - (Math.max(0, Math.min(100, pt.fitness)) / 100) * 94 - 8;
                return (
                  <circle
                    key={`${pt.generation}-${i}`}
                    cx={x}
                    cy={y}
                    r="3.2"
                    fill={
                      pt.decision === "ACCEPTED"
                        ? "#34d399"
                        : pt.decision === "REJECTED_REGRESSION"
                        ? "#fb7185"
                        : "#a78bfa"
                    }
                  />
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
              <div className="text-slate-400">Balance (55%)</div>
              <div className="text-emerald-300 font-bold">{currentEval.fitness.signalBalanceScore}</div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
              <div className="text-slate-400">Cancel (20%)</div>
              <div className="text-cyan-300 font-bold">{currentEval.fitness.waveCancelScore}</div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
              <div className="text-slate-400">Isolation (15%)</div>
              <div className="text-amber-300 font-bold">{currentEval.fitness.domainIsolationScore}</div>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
              <div className="text-slate-400">Coverage (10%)</div>
              <div className="text-violet-300 font-bold">{currentEval.fitness.governanceCoverageScore}</div>
            </div>
          </div>
        </section>

        {/* Diagnostics & Hard Governance Locks */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            ผลวินิจฉัยสด &amp; ล็อกความปลอดภัย (Hard Safety Locks)
          </h3>

          <div className="space-y-2">
            {currentEval.fitness.diagnosticsTh.map((msg, i) => (
              <div
                key={i}
                className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-200"
              >
                • {msg}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
            <div className="rounded-lg bg-slate-950 border border-amber-500/25 p-2.5 text-amber-200">
              AUTO_MERGE: FALSE (Locked)
            </div>
            <div className="rounded-lg bg-slate-950 border border-amber-500/25 p-2.5 text-amber-200">
              AUTO_DEPLOY: FALSE (Locked)
            </div>
            <div className="rounded-lg bg-slate-950 border border-amber-500/25 p-2.5 text-amber-200">
              BUS_B_VERIFY: HUMAN_ONLY (0/6)
            </div>
            <div className="rounded-lg bg-slate-950 border border-emerald-500/25 p-2.5 text-emerald-200">
              NON_REGRESSION_GATE: ACTIVE
            </div>
          </div>
        </section>
      </div>

      {/* Append-Only SHA-256 Evolution Ledger */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              บัญชีวิวัฒนาการ SHA-256 (Append-Only Evolution Ledger)
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              ENTRIES={ledger.length} · CHAIN_VALID={String(verify.valid).toUpperCase()} · HEAD={verify.headHash.slice(0, 16)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="เพิ่มบันทึกการพัฒนา..."
              className="w-60 sm:w-72 rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <button
              onClick={handleCommitNote}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" /> บันทึก
            </button>
          </div>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {[...ledger].reverse().map((entry) => (
            <div
              key={entry.hash}
              className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono flex flex-wrap items-center justify-between gap-2"
            >
              <div className="space-y-0.5">
                <div className="text-slate-200">
                  <span className="text-violet-400">#{entry.index}</span>{" "}
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                    {entry.decision}
                  </span>{" "}
                  <span>{entry.summary}</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  {entry.timestampIso} · GEN={entry.generation} · KEY={entry.dedupKey}
                </div>
              </div>
              <div className="text-[10px] text-emerald-300">
                SHA256:{entry.hash.slice(0, 12)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
