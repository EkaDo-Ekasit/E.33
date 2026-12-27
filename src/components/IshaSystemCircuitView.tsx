import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  FlaskConical,
  Pause,
  Play,
  PlusCircle,
  Radio,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Waves,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendCircuitEntry,
  buildCircuitSe33Frame,
  buildCircuitStageTraces,
  CIRCUIT_ORGAN_BANDS,
  CircuitLedgerEntry,
  computeCompositeInvertedWave,
  DEFAULT_SIGNAL_N_DB,
  DEFAULT_SIGNAL_S_DB,
  FullCircuitSimulationResult,
  InductorMode,
  ISHA_CIRCUIT_GOVERNANCE,
  IshaCircuitExportSummary,
  loadPersistedCircuitBundle,
  ReprinterCarrier,
  runAllCircuitSelfTests,
  runFullCircuitSimulation,
  savePersistedCircuitBundle,
  summarizeCircuitForExport,
  VALID_REPRINTER_CARRIERS,
  verifyCircuitLedger,
} from "../utils/ishaSystemCircuit";

interface IshaSystemCircuitViewProps {
  onSummaryChange?: (summary: IshaCircuitExportSummary) => void;
  onEmitCircuitFrame?: (
    sim: FullCircuitSimulationResult,
    ledger: CircuitLedgerEntry[]
  ) => void;
  onTriggerKhandhaIntake?: (
    sim: FullCircuitSimulationResult,
    ledger: CircuitLedgerEntry[],
    label: string
  ) => void;
}

export const IshaSystemCircuitView: React.FC<IshaSystemCircuitViewProps> = ({
  onSummaryChange,
  onEmitCircuitFrame,
  onTriggerKhandhaIntake,
}) => {
  const [inductorMode, setInductorMode] = useState<InductorMode>("ALPHA_RHYTHM");
  const [targetFreqHz, setTargetFreqHz] = useState<number>(8.2);
  const [analogGain, setAnalogGain] = useState<number>(1.2);
  const [carrier, setCarrier] = useState<ReprinterCarrier>("Sugar");
  const [maxFreqs, setMaxFreqs] = useState<number>(5);
  const [selectedQueueFreqs, setSelectedQueueFreqs] = useState<number[]>([
    2.6, 5.8, 8.2,
  ]);
  const [signalSDb, setSignalSDb] = useState<number[]>([...DEFAULT_SIGNAL_S_DB]);
  const [signalNDb, setSignalNDb] = useState<number[]>([...DEFAULT_SIGNAL_N_DB]);
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [continuousLoop, setContinuousLoop] = useState<boolean>(true);
  const [autoLogRun, setAutoLogRun] = useState<boolean>(false);
  const [runCount, setRunCount] = useState<number>(0);

  const [ledger, setLedger] = useState<CircuitLedgerEntry[]>(
    () => loadPersistedCircuitBundle().ledger
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllCircuitSelfTests()
  );

  const sim = useMemo(
    () =>
      runFullCircuitSimulation({
        inductorMode,
        targetFreqHz,
        analogGain,
        signalSDb,
        signalNDb,
        carrier,
        maxFreqs,
      }),
    [inductorMode, targetFreqHz, analogGain, signalSDb, signalNDb, carrier, maxFreqs]
  );

  const effectiveQueue = useMemo(
    () => selectedQueueFreqs.slice(0, maxFreqs),
    [selectedQueueFreqs, maxFreqs]
  );

  const stageTraces = useMemo(
    () => buildCircuitStageTraces(sim, effectiveQueue),
    [sim, effectiveQueue]
  );

  const compositeWave = useMemo(
    () => computeCompositeInvertedWave(effectiveQueue, maxFreqs, 96),
    [effectiveQueue, maxFreqs]
  );

  const verify = useMemo(() => verifyCircuitLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeCircuitForExport(sim, ledger),
    [sim, ledger]
  );

  // Latest ref for auto-logging & continuous loop without stale closure
  const latestRef = useRef({
    sim,
    ledger,
    inductorMode,
    targetFreqHz,
    carrier,
    effectiveQueue,
    autoLogRun,
    continuousLoop,
  });
  latestRef.current = {
    sim,
    ledger,
    inductorMode,
    targetFreqHz,
    carrier,
    effectiveQueue,
    autoLogRun,
    continuousLoop,
  };

  useEffect(() => {
    savePersistedCircuitBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  // Live 5-stage continuous feedback-loop sequencer
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setActiveStage((prev) => {
        if (prev < 5) {
          return (prev + 1) as 1 | 2 | 3 | 4 | 5;
        }
        const cur = latestRef.current;
        setRunCount((c) => c + 1);
        if (cur.autoLogRun) {
          const summaryText = `Cycle [${cur.inductorMode}, ${cur.targetFreqHz}Hz, ${cur.carrier}, Q=${cur.effectiveQueue.length}]: S=${cur.sim.cybernetic.isolineSPoints}, N=${cur.sim.cybernetic.isolineNPoints}, gap=${cur.sim.cybernetic.intervalPoints} (${cur.sim.cybernetic.processCode}). SIMULATION_ONLY.`;
          const res = appendCircuitEntry(cur.ledger, {
            category: "PIPELINE_RUN",
            inductorMode: cur.inductorMode,
            carrier: cur.carrier,
            processCode: cur.sim.cybernetic.processCode,
            summary: summaryText,
          });
          if (res.appended) {
            setLedger(res.ledger);
          }
        }
        if (cur.continuousLoop) {
          // Closed feedback loop: Stage 5 returns directly to Stage 1
          return 1;
        }
        setIsRunning(false);
        toast.success("Pipeline 5 ขั้นตอนทำงานครบวงจรแล้ว (SIMULATION ONLY)", {
          description: `Stage 1 → 5 · ${cur.sim.cybernetic.compensationCode} / ${cur.sim.cybernetic.processCode} · Carrier=${cur.carrier}`,
        });
        return 5;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const handleStartPipeline = () => {
    if (isRunning) {
      setIsRunning(false);
      return;
    }
    setActiveStage(1);
    setIsRunning(true);
  };

  const handleStepStage = () => {
    setIsRunning(false);
    setActiveStage((prev) => (prev < 5 ? ((prev + 1) as 1 | 2 | 3 | 4 | 5) : 1));
  };

  const handleToggleQueueFreq = (freqHz: number) => {
    setSelectedQueueFreqs((prev) => {
      if (prev.includes(freqHz)) {
        return prev.filter((f) => f !== freqHz);
      }
      if (prev.length >= maxFreqs) {
        toast.warning(`ขวด Reprinter เต็มแล้ว (สูงสุด ${maxFreqs} ความถี่/ขวด)`, {
          description: "กรุณาเอาความถี่เดิมออกก่อนเพิ่มความถี่ใหม่",
        });
        return prev;
      }
      return [...prev, freqHz].sort((a, b) => a - b);
    });
  };

  const handleChangeMaxFreqs = (nextMax: number) => {
    setMaxFreqs(nextMax);
    setSelectedQueueFreqs((prev) => prev.slice(0, nextMax));
  };

  const handleReset = () => {
    setActiveStage(1);
    setInductorMode("ALPHA_RHYTHM");
    setTargetFreqHz(8.2);
    setAnalogGain(1.2);
    setCarrier("Sugar");
    setMaxFreqs(5);
    setSelectedQueueFreqs([2.6, 5.8, 8.2]);
    setSignalSDb([...DEFAULT_SIGNAL_S_DB]);
    setSignalNDb([...DEFAULT_SIGNAL_N_DB]);
    setContinuousLoop(true);
    setIsRunning(true);
  };

  const handleUpdateDb = (channel: "S" | "N", idx: number, val: number) => {
    const clamped = Math.max(0, Math.min(260, val));
    if (channel === "S") {
      setSignalSDb((prev) => prev.map((v, i) => (i === idx ? clamped : v)));
    } else {
      setSignalNDb((prev) => prev.map((v, i) => (i === idx ? clamped : v)));
    }
  };

  const handleRunSelfTests = () => {
    const res = runAllCircuitSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(
        `ISHA System Circuit Self-Tests Passed (${res.passedCount}/${res.totalChecks})`
      );
    } else {
      toast.error(
        `ISHA System Circuit Self-Tests Failed (${res.passedCount}/${res.totalChecks})`
      );
    }
  };

  const handleLogRun = () => {
    const summaryText = `Pipeline [${inductorMode}, ${targetFreqHz} Hz, gain=${analogGain.toFixed(2)}, ${carrier}, Q=[${effectiveQueue.join(",")}]]: S=${sim.cybernetic.isolineSPoints}, N=${sim.cybernetic.isolineNPoints}, gap=${sim.cybernetic.intervalPoints} (${sim.cybernetic.processCode}), functional=${sim.cybernetic.systemFunctional}. SIMULATION_ONLY.`;
    const res = appendCircuitEntry(ledger, {
      category: "PIPELINE_RUN",
      inductorMode,
      carrier,
      processCode: sim.cybernetic.processCode,
      summary: summaryText,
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
    toast.success("บันทึกผลการจำลองวงจร (Append-Only SHA-256)", {
      description: res.reason,
    });
  };

  // Trigger & Analog Waveform SVG geometry
  const tw = 640;
  const th = 205;
  const txPad = 36;
  const tyPad = 20;
  const yScale = Math.max(1.35, analogGain * 1.15);
  const tx = (idx: number) =>
    txPad + (idx / (sim.digitalPulse.length - 1)) * (tw - txPad * 2);
  const ty = (val: number) => th / 2 - (val / yScale) * ((th - tyPad * 2) / 2);
  const digitalPath = sim.digitalPulse
    .map((v, i) => `${i === 0 ? "M" : "L"}${tx(i).toFixed(1)},${ty(v).toFixed(1)}`)
    .join(" ");
  const analogPath = sim.amplifiedSignal
    .map((v, i) => `${i === 0 ? "M" : "L"}${tx(i).toFixed(1)},${ty(v).toFixed(1)}`)
    .join(" ");

  // Cybernetic S/N Points SVG geometry
  const cw = 640;
  const ch = 205;
  const cpL = 44;
  const cpR = 20;
  const cpT = 18;
  const cpB = 34;
  const cx = (idx: number) =>
    cpL + (idx / (CIRCUIT_ORGAN_BANDS.length - 1)) * (cw - cpL - cpR);
  const cy = (pt: number) =>
    cpT + (1 - Math.max(0, Math.min(7.0, pt)) / 7.0) * (ch - cpT - cpB);
  const cPathS = sim.cybernetic.pointsS
    .map((v, i) => `${i === 0 ? "M" : "L"}${cx(i).toFixed(1)},${cy(v).toFixed(1)}`)
    .join(" ");
  const cPathN = sim.cybernetic.pointsN
    .map((v, i) => `${i === 0 ? "M" : "L"}${cx(i).toFixed(1)},${cy(v).toFixed(1)}`)
    .join(" ");

  // Composite Reprinter Inverted Waveform SVG geometry
  const rw = 640;
  const rh = 135;
  const rxPad = 24;
  const ryPad = 14;
  const rx = (idx: number) =>
    rxPad + (idx / Math.max(1, compositeWave.sourceWave.length - 1)) * (rw - rxPad * 2);
  const ry = (val: number) => rh / 2 - val * ((rh - ryPad * 2) / 2.2);
  const repSrcPath = compositeWave.sourceWave
    .map((v, i) => `${i === 0 ? "M" : "L"}${rx(i).toFixed(1)},${ry(v).toFixed(1)}`)
    .join(" ");
  const repInvPath = compositeWave.invertedWave
    .map((v, i) => `${i === 0 ? "M" : "L"}${rx(i).toFixed(1)},${ry(v).toFixed(1)}`)
    .join(" ");

  const activeTrace = stageTraces[activeStage - 1];
  const _previewFrameValid = useMemo(
    () => buildCircuitSe33Frame(sim, ledger, 1n).isValid,
    [sim, ledger]
  );

  const stageBlocks = [
    { num: 1 as const, x: 10, step: "STAGE 1", title: "Digital Trigger", sub: `sin(2π·${targetFreqHz}Hz·t)`, stat: `100 pts · ±${sim.digitalPeak.toFixed(2)}`, stroke: "#22d3ee" },
    { num: 2 as const, x: 205, step: "STAGE 2", title: "Analog Trigger", sub: `tanh×${analogGain.toFixed(2)}`, stat: `Peak ±${sim.analogPeak.toFixed(3)}`, stroke: "#fbbf24" },
    { num: 3 as const, x: 400, step: "STAGE 3", title: "dB → Points", sub: "clip(dB/260×6.6)", stat: "0..260 dB → 0..6.6", stroke: "#34d399" },
    { num: 4 as const, x: 595, step: "STAGE 4", title: "Cybernetic Box", sub: sim.cybernetic.processCode, stat: `Gap=${sim.cybernetic.intervalPoints} pts`, stroke: "#fb7185" },
    { num: 5 as const, x: 790, step: "STAGE 5", title: "Reprinter Unit", sub: "Inverted -1.0×wave", stat: `${carrier} (${effectiveQueue.length}/${maxFreqs})`, stroke: "#c084fc" },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-indigo-500/40 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/40">
                {ISHA_CIRCUIT_GOVERNANCE.moduleId}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                SIMULATION_ONLY=TRUE
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-800 text-slate-300 border border-slate-600">
                HARDWARE_CONNECTED=FALSE
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${
                  isRunning && continuousLoop
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/50"
                    : "bg-slate-800 text-slate-300 border-slate-600"
                }`}
              >
                {isRunning && continuousLoop ? "AUTO_LOOP=ALWAYS_ON" : isRunning ? "RUNNING_ONCE" : "PAUSED"} · CYCLES={runCount}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              ระบบปฏิบัติการวงจรจำลอง 5 ขั้นตอน (ISHABiophiliaSystemCircuit)
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              รันลำดับการทำงานครบทั้ง 5 บล็อกสัญญาณแบบทีละขั้นหรืออัตโนมัติ: Digital Trigger → Analog pn-junction → dB→Points → Cybernetic White Box → Reprinter 180° (ไม่มีการเชื่อมต่อฮาร์ดแวร์จริงและไม่ใช่เครื่องมือทางการแพทย์)
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleStartPipeline}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                isRunning
                  ? "bg-amber-500/25 hover:bg-amber-500/35 text-amber-200 border-amber-400/60"
                  : "bg-indigo-500/30 hover:bg-indigo-500/40 text-indigo-100 border-indigo-400/60"
              }`}
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isRunning ? "Pause Pipeline" : "Run Full Pipeline"}
            </button>
            <button
              onClick={handleStepStage}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition cursor-pointer flex items-center gap-1.5"
            >
              <SkipForward className="w-4 h-4" />
              Step Stage ({activeStage}/5)
            </button>
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              {selfTestReport.passedCount}/{selfTestReport.totalChecks} Self-Tests
            </button>
            <button
              onClick={handleReset}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
            <button
              onClick={() => onEmitCircuitFrame?.(sim, ledger)}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 transition cursor-pointer flex items-center gap-1.5"
              title={`SE33 ready=${String(_previewFrameValid)}`}
            >
              <Radio className="w-4 h-4" />
              Emit S.E.33
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  sim,
                  ledger,
                  `${inductorMode}_${targetFreqHz}HZ_${carrier}`
                )
              }
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Khandha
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

      {/* 5-Stage Interactive Block Diagram + Active Stage Inspector */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-2">
            <Cpu className="w-4 h-4" /> แผนภาพวงจรโต้ตอบ 5 ขั้นตอน (คลิกบล็อกเพื่อตรวจสัญญาณจริง)
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <button
              onClick={() => setContinuousLoop((v) => !v)}
              className={`px-2.5 py-1 rounded border cursor-pointer transition ${
                continuousLoop
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/60"
                  : "bg-slate-950 text-slate-400 border-slate-700 hover:text-slate-200"
              }`}
            >
              {continuousLoop ? "Loop: ON (5→1)" : "Loop: OFF"}
            </button>
            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer mr-1">
              <input
                type="checkbox"
                checked={autoLogRun}
                onChange={(e) => setAutoLogRun(e.target.checked)}
                className="accent-indigo-400"
              />
              Auto-Log
            </label>
            {(["ALPHA_RHYTHM", "THETA_RHYTHM"] as InductorMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setInductorMode(m)}
                className={`px-2.5 py-1 rounded border cursor-pointer transition ${
                  inductorMode === m
                    ? "bg-indigo-500/25 text-indigo-200 border-indigo-400/60"
                    : "bg-slate-950 text-slate-400 border-slate-700 hover:text-slate-200"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto bg-slate-950/90 border border-slate-800 rounded-xl p-3">
          <svg
            viewBox="0 0 980 156"
            className="w-full min-w-[760px] h-auto"
            role="img"
            aria-label="Interactive 5-stage ISHA Biophilia continuous feedback-loop circuit"
          >
            <defs>
              <marker id="cir-arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <path d="M0,0 L8,3 L0,6 Z" fill="#818cf8" />
              </marker>
              <marker id="cir-arrow-active" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <path d="M0,0 L8,3 L0,6 Z" fill="#22d3ee" />
              </marker>
              <marker id="cir-arrow-loop" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <path d="M0,0 L8,3 L0,6 Z" fill="#34d399" />
              </marker>
            </defs>
            {stageBlocks.map((b, i) => {
              const isSelected = activeStage === b.num;
              const isPassed = b.num < activeStage;
              return (
                <g
                  key={b.step}
                  onClick={() => {
                    setIsRunning(false);
                    setActiveStage(b.num);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <title>{`คลิกเพื่อดูข้อมูล ${b.step}: ${b.title}`}</title>
                  <rect
                    x={b.x}
                    y={14}
                    width={175}
                    height={96}
                    rx={10}
                    fill={isSelected ? "#1e1b4b" : isPassed ? "#0c1f2e" : "#0f172a"}
                    stroke={isSelected ? "#38bdf8" : b.stroke}
                    strokeWidth={isSelected ? 2.6 : 1.4}
                  />
                  {isSelected && (
                    <circle cx={b.x + 159} cy={30} r={5} fill="#22d3ee" />
                  )}
                  {isPassed && (
                    <circle cx={b.x + 159} cy={30} r={4} fill="#34d399" />
                  )}
                  <text x={b.x + 12} y={35} fontSize="10" fill={b.stroke} fontWeight="bold" fontFamily="monospace">
                    {b.step}
                  </text>
                  <text x={b.x + 12} y={56} fontSize="13" fill="#f8fafc" fontWeight="bold" fontFamily="sans-serif">
                    {b.title}
                  </text>
                  <text x={b.x + 12} y={76} fontSize="10.5" fill="#cbd5e1" fontFamily="monospace">
                    {b.sub}
                  </text>
                  <text x={b.x + 12} y={96} fontSize="10" fill="#94a3b8" fontFamily="monospace">
                    {b.stat}
                  </text>
                  {i < 4 && (
                    <>
                      <line
                        x1={b.x + 175}
                        y1={62}
                        x2={b.x + 193}
                        y2={62}
                        stroke={i + 1 < activeStage ? "#22d3ee" : "#818cf8"}
                        strokeWidth={i + 1 < activeStage ? 2.6 : 1.8}
                        markerEnd={
                          i + 1 < activeStage
                            ? "url(#cir-arrow-active)"
                            : "url(#cir-arrow)"
                        }
                      />
                      {isSelected && isRunning && (
                        <circle cx={b.x + 184} cy={62} r={4} fill="#fde047" />
                      )}
                    </>
                  )}
                </g>
              );
            })}
            {/* Closed Feedback Loop Return Rail: STAGE 5 -> STAGE 1 */}
            <path
              d="M 878 110 L 878 136 L 97 136 L 97 113"
              fill="none"
              stroke={continuousLoop ? (isRunning ? "#34d399" : "#10b981") : "#475569"}
              strokeWidth={continuousLoop && isRunning ? 2.4 : 1.5}
              strokeDasharray={continuousLoop ? undefined : "6 5"}
              markerEnd={continuousLoop ? "url(#cir-arrow-loop)" : "url(#cir-arrow)"}
            />
            {continuousLoop && isRunning && activeStage === 5 && (
              <circle cx="488" cy="136" r="4.5" fill="#fde047" />
            )}
            <rect x="370" y="126" width="236" height="20" rx="6" fill="#020617" stroke={continuousLoop ? "#10b981" : "#475569"} strokeWidth="1" />
            <text
              x="488"
              y="139.5"
              textAnchor="middle"
              fontSize="10"
              fill={continuousLoop ? "#6ee7b7" : "#94a3b8"}
              fontFamily="monospace"
            >
              {continuousLoop
                ? isRunning
                  ? "FEEDBACK LOOP: STAGE 5 → 1 (ALWAYS ON)"
                  : "FEEDBACK LOOP: ARMED (PAUSED)"
                : "FEEDBACK LOOP: OFF (SINGLE SHOT)"}
            </text>
          </svg>
        </div>

        {/* Active Stage Live Inspector Panel */}
        <div className="bg-slate-950/85 border border-cyan-500/35 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
          <div className="space-y-1">
            <div className="text-cyan-300 font-bold">
              STAGE {activeTrace.stage}: {activeTrace.title}
            </div>
            <div className="text-slate-300">{activeTrace.formula}</div>
            <span className="inline-block px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-400/40 text-[10px]">
              {activeTrace.statusTag}
            </span>
          </div>
          <div className="space-y-1">
            <div className="text-slate-400">INPUT</div>
            <div className="text-slate-200">{activeTrace.inputSummary}</div>
          </div>
          <div className="space-y-1">
            <div className="text-slate-400">OUTPUT</div>
            <div className="text-emerald-300">{activeTrace.outputSummary}</div>
          </div>
          <div className="space-y-1">
            <div className="text-slate-400">VECTOR PREVIEW</div>
            <div className="text-amber-200 break-words">{activeTrace.samplePreview}</div>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
          <div className="bg-slate-950/70 border border-rose-500/30 rounded-xl p-3">
            <div className="text-slate-400">ISOLINE_S (RED)</div>
            <div className="text-lg font-bold text-rose-400 mt-1">
              {sim.cybernetic.isolineSPoints.toFixed(3)}
            </div>
          </div>
          <div className="bg-slate-950/70 border border-sky-500/30 rounded-xl p-3">
            <div className="text-slate-400">ISOLINE_N (BLUE)</div>
            <div className="text-lg font-bold text-sky-400 mt-1">
              {sim.cybernetic.isolineNPoints.toFixed(3)}
            </div>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">INTERVAL |N - S|</div>
            <div className="text-lg font-bold text-amber-300 mt-1">
              {sim.cybernetic.intervalPoints.toFixed(3)}
            </div>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">COMPENSATION</div>
            <div className="text-sm font-bold text-slate-200 mt-1.5">
              {sim.cybernetic.compensationCode}
            </div>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">PROCESS_TYPE</div>
            <div className="text-sm font-bold text-cyan-300 mt-1.5">
              {sim.cybernetic.processCode}
            </div>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">FUNCTIONAL (≤6.5)</div>
            <div
              className={`text-sm font-bold mt-1.5 ${
                sim.cybernetic.systemFunctional ? "text-emerald-300" : "text-rose-400"
              }`}
            >
              {sim.cybernetic.systemFunctional ? "FUNCTIONAL" : "OVER_LIMIT"}
            </div>
          </div>
        </div>
      </div>

      {/* Waveforms: Stage 1-2 Trigger + Stage 3-4 Cybernetic S/N */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <Waves className="w-4 h-4" /> Stage 1–2: Digital Pulse & Analog Gain
            </h3>
            <select
              value={targetFreqHz}
              onChange={(e) => setTargetFreqHz(Number(e.target.value))}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200"
            >
              {CIRCUIT_ORGAN_BANDS.map((b) => (
                <option key={b.freqHz} value={b.freqHz}>
                  {b.freqHz.toFixed(1)} Hz — {b.label.slice(0, 26)}
                </option>
              ))}
            </select>
          </div>
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-2 overflow-x-auto">
            <svg viewBox={`0 0 ${tw} ${th}`} className="w-full min-w-[480px] h-auto">
              <line x1={txPad} y1={th / 2} x2={tw - txPad} y2={th / 2} stroke="#334155" strokeDasharray="4 4" />
              <path d={digitalPath} fill="none" stroke="#22d3ee" strokeWidth={1.8} />
              <path d={analogPath} fill="none" stroke="#fbbf24" strokeWidth={2.1} strokeDasharray="6 3" />
            </svg>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-300">
            <span className="text-cyan-300">— Digital sin(2π·{targetFreqHz}·t)</span>
            <label className="flex items-center gap-2 text-amber-300">
              <span>pn-junction Gain: {analogGain.toFixed(2)}×</span>
              <input
                type="range"
                min={0.4}
                max={2.4}
                step={0.1}
                value={analogGain}
                onChange={(e) => setAnalogGain(Number(e.target.value))}
                className="w-24 accent-amber-400"
              />
            </label>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-rose-300">
              Stage 3–4: Cybernetic S/N Spectrum (0–260 dB → Points)
            </h3>
            <button
              onClick={handleLogRun}
              className="px-2.5 py-1 rounded text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 cursor-pointer flex items-center gap-1"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Log Run
            </button>
          </div>
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-2 overflow-x-auto">
            <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full min-w-[480px] h-auto">
              {[0, 2, 4, 6].map((t) => (
                <g key={t}>
                  <line x1={cpL} y1={cy(t)} x2={cw - cpR} y2={cy(t)} stroke="#1e293b" strokeDasharray="3 3" />
                  <text x={cpL - 6} y={cy(t) + 3.5} textAnchor="end" fontSize="9.5" fill="#94a3b8" fontFamily="monospace">
                    {t}
                  </text>
                </g>
              ))}
              <line x1={cpL} y1={cy(6.5)} x2={cw - cpR} y2={cy(6.5)} stroke="#94a3b8" strokeDasharray="5 4" />
              <path d={cPathS} fill="none" stroke="#ef4444" strokeWidth={2.2} />
              <path d={cPathN} fill="none" stroke="#3b82f6" strokeWidth={2.2} />
              {CIRCUIT_ORGAN_BANDS.map((b, i) => (
                <text key={b.freqHz} x={cx(i)} y={ch - 10} textAnchor="middle" fontSize="9.5" fill="#cbd5e1" fontFamily="monospace">
                  {b.freqHz.toFixed(1)}
                </text>
              ))}
            </svg>
          </div>
          <div className="text-[11px] font-mono text-slate-300">
            {sim.cybernetic.compensation} · {sim.cybernetic.processType}
          </div>
        </div>
      </div>

      {/* Stage 5 Reprinter Matrix + Per-Band dB Sliders + Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-purple-300 flex items-center gap-2">
              <FlaskConical className="w-4 h-4" /> Stage 5: Reprinter Matrix & Frequency Queue
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <select
                value={carrier}
                onChange={(e) => setCarrier(e.target.value as ReprinterCarrier)}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
              >
                {VALID_REPRINTER_CARRIERS.map((c) => (
                  <option key={c} value={c}>
                    Carrier: {c}
                  </option>
                ))}
              </select>
              <select
                value={maxFreqs}
                onChange={(e) => handleChangeMaxFreqs(Number(e.target.value))}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    Max {n} freqs/bottle
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Interactive Reprinter Queue Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300">
                เลือกความถี่ใส่ขวดสื่อกลางจำลอง ({effectiveQueue.length}/{maxFreqs} freqs):
              </span>
              <span className="text-emerald-300">
                Residual Max: {compositeWave.maxResidual.toFixed(4)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CIRCUIT_ORGAN_BANDS.map((band) => {
                const active = effectiveQueue.includes(band.freqHz);
                return (
                  <button
                    key={band.freqHz}
                    onClick={() => handleToggleQueueFreq(band.freqHz)}
                    className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer transition ${
                      active
                        ? "bg-purple-500/30 text-purple-100 border-purple-400/70"
                        : "bg-slate-950 text-slate-400 border-slate-700 hover:text-slate-200"
                    }`}
                    title={band.label}
                  >
                    {active ? "✓ " : "+ "}
                    {band.freqHz.toFixed(1)} Hz
                  </button>
                );
              })}
            </div>
            <div className="bg-slate-950/90 border border-purple-500/30 rounded-lg p-2">
              <svg viewBox={`0 0 ${rw} ${rh}`} className="w-full h-auto" role="img" aria-label="Composite 180-degree inverted waveform preview">
                <line x1={rxPad} y1={rh / 2} x2={rw - rxPad} y2={rh / 2} stroke="#334155" strokeDasharray="4 4" />
                <path d={repSrcPath} fill="none" stroke="#f43f5e" strokeWidth={1.7} />
                <path d={repInvPath} fill="none" stroke="#c084fc" strokeWidth={2.0} strokeDasharray="6 3" />
              </svg>
            </div>
            <div className="text-[11px] font-mono text-slate-300 flex flex-wrap justify-between gap-2">
              <span className="text-rose-300">— Composite Source ({effectiveQueue.join(", ") || "none"} Hz)</span>
              <span className="text-purple-300">--- Inverted 180° (-1.0×wave)</span>
              <span className="text-slate-400">
                dB[0..4]: [{sim.reprinter.invertedWaveformPreview.join(", ")}]
              </span>
            </div>
          </div>

          <div className="overflow-x-auto pt-2 border-t border-slate-800">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono">
                  <th className="py-2 pr-2">HZ</th>
                  <th className="py-2 pr-2">ระบบเนื้อเยื่อ</th>
                  <th className="py-2 pr-2 text-rose-300">S (dB)</th>
                  <th className="py-2 pr-2 text-sky-300">N (dB)</th>
                  <th className="py-2 text-right">N (pts)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {CIRCUIT_ORGAN_BANDS.map((band, idx) => {
                  const nPts = sim.cybernetic.pointsN[idx];
                  const over = nPts > 6.5;
                  return (
                    <tr key={band.freqHz} className={over ? "bg-rose-950/25" : undefined}>
                      <td className="py-1.5 pr-2 font-mono font-bold text-cyan-300">{band.freqHz.toFixed(1)}</td>
                      <td className="py-1.5 pr-2 text-slate-200">{band.label}</td>
                      <td className="py-1.5 pr-2 font-mono">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="range"
                            min={0}
                            max={260}
                            step={5}
                            value={signalSDb[idx]}
                            onChange={(e) => handleUpdateDb("S", idx, Number(e.target.value))}
                            className="w-16 accent-red-500"
                          />
                          <span className="w-8 text-rose-300">{signalSDb[idx]}</span>
                        </div>
                      </td>
                      <td className="py-1.5 pr-2 font-mono">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="range"
                            min={0}
                            max={260}
                            step={5}
                            value={signalNDb[idx]}
                            onChange={(e) => handleUpdateDb("N", idx, Number(e.target.value))}
                            className="w-16 accent-blue-500"
                          />
                          <span className="w-8 text-sky-300">{signalNDb[idx]}</span>
                        </div>
                      </td>
                      <td className={`py-1.5 text-right font-mono font-bold ${over ? "text-rose-400" : "text-emerald-300"}`}>
                        {nPts.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Append-Only SHA-256 Ledger */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300">
              Audit Ledger ({verify.totalEntries})
            </h3>
            <span className="text-xs font-mono text-emerald-300">
              {verify.valid ? "VALID" : "INVALID"}
            </span>
          </div>
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {ledger.map((item) => (
              <div key={item.seq} className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 text-xs font-mono space-y-1">
                <div className="flex items-center justify-between text-amber-300">
                  <span>#{item.seq} [{item.carrier}]</span>
                  <span className="text-slate-500">{item.recordedAtUtc.slice(0, 19)}Z</span>
                </div>
                <div className="text-slate-200 font-sans">{item.summary}</div>
                <div className="text-[10px] text-slate-500 break-all">SHA-256: {item.hash}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
