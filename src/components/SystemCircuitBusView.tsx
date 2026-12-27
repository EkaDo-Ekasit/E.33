import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Dna,
  Network,
  Pause,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import {
  EnergyStressScenarioId,
  SCENARIO_PRESETS,
} from "../utils/cellularEnergyStress";
import {
  CIRCUIT_ORGAN_BANDS,
  InductorMode,
  ReprinterCarrier,
  VALID_REPRINTER_CARRIERS,
} from "../utils/ishaSystemCircuit";
import {
  appendCircuitBusEntry,
  BusNodeTabTarget,
  CircuitBusExportSummary,
  CircuitBusLedgerEntry,
  DEFAULT_CIRCUIT_BUS_PARAMS,
  loadPersistedCircuitBusBundle,
  runAllCircuitBusSelfTests,
  runUnifiedSystemCircuit,
  savePersistedCircuitBusBundle,
  summarizeCircuitBusForExport,
  SYSTEM_CIRCUIT_BUS_GOVERNANCE,
  UnifiedSystemCircuitState,
  verifyCircuitBusLedger,
} from "../utils/systemCircuitBus";

interface SystemCircuitBusViewProps {
  onSummaryChange?: (summary: CircuitBusExportSummary) => void;
  onEmitCircuitBusFrame?: (
    ledger: CircuitBusLedgerEntry[],
    state: UnifiedSystemCircuitState
  ) => void;
  onTriggerKhandhaIntake?: (
    ledger: CircuitBusLedgerEntry[],
    state: UnifiedSystemCircuitState,
    label: string
  ) => void;
  onNavigateTab?: (tab: BusNodeTabTarget) => void;
}

function buildPolyline(
  values: number[],
  width: number,
  height: number,
  minVal: number,
  maxVal: number
): string {
  if (values.length < 2) return "";
  const span = Math.max(0.0001, maxVal - minVal);
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((v - minVal) / span) * (height - 12) - 6;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export const SystemCircuitBusView: React.FC<SystemCircuitBusViewProps> = ({
  onSummaryChange,
  onEmitCircuitBusFrame,
  onTriggerKhandhaIntake,
  onNavigateTab,
}) => {
  const [scenarioId, setScenarioId] = useState<EnergyStressScenarioId>(
    DEFAULT_CIRCUIT_BUS_PARAMS.scenarioId
  );
  const [inductorMode, setInductorMode] = useState<InductorMode>(
    DEFAULT_CIRCUIT_BUS_PARAMS.inductorMode
  );
  const [targetFreqHz, setTargetFreqHz] = useState<number>(
    DEFAULT_CIRCUIT_BUS_PARAMS.targetFreqHz
  );
  const [analogGain, setAnalogGain] = useState<number>(
    DEFAULT_CIRCUIT_BUS_PARAMS.analogGain
  );
  const [carrier, setCarrier] = useState<ReprinterCarrier>(
    DEFAULT_CIRCUIT_BUS_PARAMS.carrier
  );

  // Continuous closed-loop runner (ALWAYS_ON by default, toggleable)
  const [loopRunning, setLoopRunning] = useState<boolean>(true);
  const [loopTick, setLoopTick] = useState<number>(0);
  const [noteInput, setNoteInput] = useState<string>("");

  const [ledger, setLedger] = useState<CircuitBusLedgerEntry[]>(
    () => loadPersistedCircuitBusBundle().ledger
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllCircuitBusSelfTests()
  );

  useEffect(() => {
    if (!loopRunning) return;
    const timer = window.setInterval(() => {
      setLoopTick((prev) => prev + 1);
    }, 1100);
    return () => window.clearInterval(timer);
  }, [loopRunning]);

  const feedbackPhase = (loopTick % 12) / 12;

  const circuitState = useMemo(
    () =>
      runUnifiedSystemCircuit({
        scenarioId,
        inductorMode,
        targetFreqHz,
        analogGain,
        carrier,
        feedbackPhase,
      }),
    [scenarioId, inductorMode, targetFreqHz, analogGain, carrier, feedbackPhase]
  );

  const verify = useMemo(() => verifyCircuitBusLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeCircuitBusForExport(ledger, circuitState),
    [ledger, circuitState]
  );

  useEffect(() => {
    savePersistedCircuitBusBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  const handleRunSyncPulse = () => {
    setLoopTick((prev) => prev + 1);
    toast.success("ซิงก์วงจรระบบทั้ง 6 โหนดเรียบร้อยแล้ว", {
      description: `BUS_A=${circuitState.busA.energyEval.outcome.state} · BUS_B=${circuitState.busB.matchedBridges.length} สะพานข้อมูล · ยืนยันแล้ว 0/6`,
    });
  };

  const handleRunSelfTests = () => {
    const res = runAllCircuitBusSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(`ชุดทดสอบวงจรระบบผ่าน ${res.passedCount}/${res.totalChecks}`);
    } else {
      toast.error(`ชุดทดสอบไม่ผ่านบางรายการ (${res.passedCount}/${res.totalChecks})`);
    }
  };

  const handleCommitSyncLedger = () => {
    const label = noteInput.trim();
    const dedupKey = label
      ? `BUS_NOTE:${scenarioId}:${label.toLowerCase().slice(0, 48)}`
      : `BUS_SYNC:${scenarioId}:${inductorMode}:${carrier}:${circuitState.busA.nlsAnalysis.interval}`;
    const summary = label
      ? `${label} [BUS_A=${circuitState.busA.energyEval.outcome.state}, GAP=${circuitState.busA.nlsAnalysis.interval}, BUS_B=3/0V/6P]`
      : `Sync M40(${scenarioId})->M42(GAP=${circuitState.busA.nlsAnalysis.interval})->M43(${carrier}) | M41<->M44(3 matched, 0 verified, 6 pending)`;

    const res = appendCircuitBusEntry(ledger, {
      category: label ? "NOTE" : "BUS_SYNC",
      targetRef: "M40..M44+CORE",
      dedupKey,
      summary,
    });
    if (res.duplicateBlocked) {
      toast.warning("ป้องกันรายการซ้ำ: ค่าซิงก์หรือบันทึกนี้ถูกบันทึกไว้แล้ว");
      return;
    }
    setLedger(res.ledger);
    setNoteInput("");
    toast.success("บันทึกสถานะวงจรระบบลงบัญชี SHA-256 แล้ว");
  };

  const activePulseStep = loopTick % 4; // 0: M40->M42, 1: M42->M43, 2: M43->CORE, 3: M41<->M44->CORE

  const sourcePoly = useMemo(
    () => buildPolyline(circuitState.busA.compositeWave.sourceWave, 320, 76, -5, 5),
    [circuitState.busA.compositeWave.sourceWave]
  );
  const invertedPoly = useMemo(
    () => buildPolyline(circuitState.busA.compositeWave.invertedWave, 320, 76, -5, 5),
    [circuitState.busA.compositeWave.invertedWave]
  );

  const scenarioKeys = Object.keys(SCENARIO_PRESETS) as EnergyStressScenarioId[];

  return (
    <div className="space-y-6">
      {/* Governance Header */}
      <section className="rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950/50 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
                MODULE 45 · UNIFIED SYSTEM CIRCUIT BUS
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                {loopRunning ? "LOOP: ALWAYS_ON" : "LOOP: PAUSED"}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                BUS_A ≠ BUS_B (DOMAIN ISOLATED)
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-600">
                SIMULATION_ONLY / RESEARCH_ONLY
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-600">
                NO_FABRICATED_DATA=TRUE
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Network className="w-6 h-6 text-cyan-400" />
              ระบบเชื่อมต่อวงจรรวม (M40 – M44 &amp; S.E.33 Core Bus)
            </h2>
            <p className="text-sm text-slate-300 max-w-4xl">
              เชื่อมวงจรสัญญาณชีวภาพจำลอง (<strong className="text-emerald-300">BUS A:</strong> M40 → M42 → M43 วนกลับต่อเนื่อง)
              และสะพานตรวจสอบนิติบุคคล (<strong className="text-amber-300">BUS B:</strong> M41 ↔ M44)
              เข้ากับโครงสร้างพื้นฐาน S.E.33 / Khandha / Master Export โดยแยกขอบเขตข้อมูลชัดเจน ไม่ผสมผลจำลองกับหลักฐานบริษัท
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setLoopRunning((v) => !v)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer ${
                loopRunning
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50 hover:bg-emerald-500/30"
                  : "bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700"
              }`}
            >
              {loopRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {loopRunning ? "หยุดชั่วคราว" : "สตาร์ทวงจร"}
            </button>
            <button
              onClick={handleRunSyncPulse}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 hover:bg-cyan-500/30 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              ซิงก์วงจร
            </button>
            <button
              onClick={() => onEmitCircuitBusFrame?.(ledger, circuitState)}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-indigo-500/20 text-indigo-200 border border-indigo-400/50 hover:bg-indigo-500/30 transition cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              Emit S.E.33
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, circuitState, `BUS_SYNC:${scenarioId}`)
              }
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-amber-500/20 text-amber-200 border border-amber-400/50 hover:bg-amber-500/30 transition cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Khandha Intake
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">CONNECTED NODES</div>
            <div className="mt-1 text-lg font-bold text-cyan-300 font-mono">
              {circuitState.connectedNodeCount} / 6
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">BUS A OUTCOME (M40)</div>
            <div className="mt-1 text-sm font-bold text-emerald-300 font-mono truncate">
              {circuitState.busA.energyEval.outcome.state}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">NLS GAP (M42 → M43)</div>
            <div className="mt-1 text-lg font-bold text-rose-300 font-mono">
              {circuitState.busA.nlsAnalysis.interval} pts
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">BUS B BRIDGES</div>
            <div className="mt-1 text-lg font-bold text-amber-300 font-mono">
              {circuitState.busB.matchedBridges.length} MATCHED
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">M44 VERIFIED / PEND</div>
            <div className="mt-1 text-lg font-bold text-slate-100 font-mono">
              {circuitState.busB.stellaVerifiedCount} / {circuitState.busB.stellaPendingCount}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">LOOP TICK / ISOLATION</div>
            <div className="mt-1 text-sm font-bold text-indigo-300 font-mono">
              #{loopTick} · {circuitState.domainIsolationOk ? "ISOLATED OK" : "CHECK"}
            </div>
          </div>
        </div>
      </section>

      {/* Self-test Strip */}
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
              className={`px-2 py-0.5 rounded border flex items-center gap-1 ${
                c.passed
                  ? "bg-slate-950 text-emerald-300 border-emerald-500/30"
                  : "bg-rose-950 text-rose-300 border-rose-500/40"
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              {c.id}
            </span>
          ))}
        </div>
        <button
          onClick={handleRunSelfTests}
          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-mono cursor-pointer"
        >
          Re-run Self-Tests
        </button>
      </section>

      {/* Live Unified Circuit Schematic SVG */}
      <section className="rounded-2xl border border-slate-800 bg-slate-950/90 p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              แผนผังการเชื่อมต่อวงจรระบบแบบโต้ตอบ (คลิกที่โหนดเพื่อสลับไปโมดูลจริง)
            </h3>
            <p className="text-xs text-slate-400">
              แสดงเส้นทางสัญญาณ BUS A (ด้านบน · สีฟ้า/เขียว), สะพานข้อมูล BUS B (ด้านล่าง · สีอำพัน/ม่วง) และการรวมศูนย์เข้า S.E.33 / Khandha Core
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            DIGEST: {circuitState.busDigestSha256.slice(0, 16)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 980 340"
            className="w-full min-w-[740px] h-auto select-none"
            role="img"
            aria-label="Unified System Circuit Topology"
          >
            {/* Background lane boxes for strict domain isolation */}
            <rect
              x="16"
              y="18"
              width="720"
              height="136"
              rx="16"
              fill="rgba(16, 185, 129, 0.05)"
              stroke="rgba(52, 211, 153, 0.35)"
              strokeDasharray="6 4"
            />
            <text x="32" y="40" fill="#6ee7b7" fontSize="11" fontFamily="monospace" fontWeight="bold">
              BUS A · BIO-SIGNAL &amp; ENERGY LOOP (SIMULATION_ONLY · NON-CLINICAL)
            </text>

            <rect
              x="16"
              y="186"
              width="720"
              height="136"
              rx="16"
              fill="rgba(245, 158, 11, 0.05)"
              stroke="rgba(251, 191, 36, 0.35)"
              strokeDasharray="6 4"
            />
            <text x="32" y="208" fill="#fcd34d" fontSize="11" fontFamily="monospace" fontWeight="bold">
              BUS B · ENTITY &amp; VERIFICATION BRIDGE (RESEARCH_ONLY · NO_FABRICATED_DATA)
            </text>

            {/* BUS A Wires */}
            <line
              x1="230"
              y1="96"
              x2="275"
              y2="96"
              stroke={activePulseStep === 0 && loopRunning ? "#34d399" : "#334155"}
              strokeWidth={activePulseStep === 0 && loopRunning ? "4" : "2.5"}
            />
            <polygon points="275,96 266,91 266,101" fill="#34d399" />

            <line
              x1="470"
              y1="96"
              x2="515"
              y2="96"
              stroke={activePulseStep === 1 && loopRunning ? "#818cf8" : "#334155"}
              strokeWidth={activePulseStep === 1 && loopRunning ? "4" : "2.5"}
            />
            <polygon points="515,96 506,91 506,101" fill="#818cf8" />

            {/* Feedback Loop Rail inside BUS A (M43 -> M40) */}
            <path
              d="M 615 130 L 615 148 L 130 148 L 130 130"
              fill="none"
              stroke={loopRunning ? "rgba(56, 189, 248, 0.65)" : "#334155"}
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <polygon points="130,130 125,138 135,138" fill="#38bdf8" />
            <text x="315" y="144" fill="#7dd3fc" fontSize="9.5" fontFamily="monospace">
              CLOSED-LOOP FEEDBACK (Δ={circuitState.busA.feedbackDeltaDb >= 0 ? "+" : ""}{circuitState.busA.feedbackDeltaDb} dB)
            </text>

            {/* BUS B Wire (Bidirectional Bridge M41 <-> M44) */}
            <line
              x1="295"
              y1="264"
              x2="455"
              y2="264"
              stroke={activePulseStep === 3 && loopRunning ? "#fbbf24" : "#64748b"}
              strokeWidth={activePulseStep === 3 && loopRunning ? "4" : "2.5"}
              strokeDasharray="6 3"
            />
            <polygon points="295,264 304,259 304,269" fill="#fbbf24" />
            <polygon points="455,264 446,259 446,269" fill="#fbbf24" />
            <rect x="330" y="246" width="90" height="20" rx="6" fill="#0f172a" stroke="#f59e0b" strokeOpacity="0.6" />
            <text x="375" y="260" textAnchor="middle" fill="#fde68a" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
              3 MATCHED · 0 VER
            </text>

            {/* Domain Isolation Divider */}
            <line x1="16" y1="170" x2="736" y2="170" stroke="#475569" strokeWidth="1" strokeDasharray="3 3" />
            <rect x="275" y="160" width="200" height="20" rx="10" fill="#0f172a" stroke="#475569" />
            <text x="375" y="173" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
              ISOLATION BARRIER: BUS_A ≠ BUS_B
            </text>

            {/* Core Bus Connectors (BUS A & BUS B -> CORE S.E.33) */}
            <path
              d="M 710 96 L 775 96 L 775 152 L 800 152"
              fill="none"
              stroke={activePulseStep === 2 && loopRunning ? "#38bdf8" : "#334155"}
              strokeWidth={activePulseStep === 2 && loopRunning ? "3.5" : "2"}
            />
            <path
              d="M 670 264 L 775 264 L 775 188 L 800 188"
              fill="none"
              stroke={activePulseStep === 3 && loopRunning ? "#fbbf24" : "#334155"}
              strokeWidth={activePulseStep === 3 && loopRunning ? "3.5" : "2"}
            />
            <polygon points="800,152 791,147 791,157" fill="#38bdf8" />
            <polygon points="800,188 791,183 791,193" fill="#fbbf24" />

            {/* Node: M40 Cellular Energy */}
            <g
              className="cursor-pointer"
              onClick={() => onNavigateTab?.("cellular_energy_stress")}
            >
              <rect
                x="34"
                y="62"
                width="196"
                height="68"
                rx="12"
                fill="#0f172a"
                stroke="#10b981"
                strokeWidth="2"
              />
              <text x="48" y="84" fill="#6ee7b7" fontSize="11" fontFamily="monospace" fontWeight="bold">
                M40 · CELLULAR ENERGY
              </text>
              <text x="48" y="102" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                ATP {circuitState.busA.energyEval.input.atpLevel}% · ROS {circuitState.busA.energyEval.input.rosLoad}%
              </text>
              <text x="48" y="119" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                {circuitState.busA.energyEval.outcome.state}
              </text>
            </g>

            {/* Node: M42 Biophilia NLS */}
            <g
              className="cursor-pointer"
              onClick={() => onNavigateTab?.("biophilia_nls_sim")}
            >
              <rect
                x="275"
                y="62"
                width="195"
                height="68"
                rx="12"
                fill="#0f172a"
                stroke="#fb7185"
                strokeWidth="2"
              />
              <text x="289" y="84" fill="#fda4af" fontSize="11" fontFamily="monospace" fontWeight="bold">
                M42 · BIOPHILIA NLS
              </text>
              <text x="289" y="102" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                S={circuitState.busA.nlsAnalysis.isolineS} · N={circuitState.busA.nlsAnalysis.isolineN}
              </text>
              <text x="289" y="119" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                GAP={circuitState.busA.nlsAnalysis.interval} · {circuitState.busA.nlsAnalysis.processCode}
              </text>
            </g>

            {/* Node: M43 ISHA 5-Stage Circuit */}
            <g
              className="cursor-pointer"
              onClick={() => onNavigateTab?.("isha_system_circuit")}
            >
              <rect
                x="515"
                y="62"
                width="195"
                height="68"
                rx="12"
                fill="#0f172a"
                stroke="#818cf8"
                strokeWidth="2"
              />
              <text x="529" y="84" fill="#a5b4fc" fontSize="11" fontFamily="monospace" fontWeight="bold">
                M43 · ISHA 5-STAGE
              </text>
              <text x="529" y="102" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                {inductorMode === "ALPHA_RHYTHM" ? "ALPHA" : "THETA"} · {targetFreqHz} Hz
              </text>
              <text x="529" y="119" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                {carrier} · {circuitState.busA.circuitSim.cybernetic.compensationCode}
              </text>
            </g>

            {/* Node: M41 Entity Graph V2 */}
            <g
              className="cursor-pointer"
              onClick={() => onNavigateTab?.("entity_graph_ewbg")}
            >
              <rect
                x="60"
                y="228"
                width="235"
                height="72"
                rx="12"
                fill="#0f172a"
                stroke="#f59e0b"
                strokeWidth="2"
              />
              <text x="76" y="251" fill="#fcd34d" fontSize="11" fontFamily="monospace" fontWeight="bold">
                M41 · ENTITY GRAPH (REV=V2)
              </text>
              <text x="76" y="270" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                {circuitState.busB.graphNodesCount} Nodes (A..K) · {circuitState.busB.graphEdgesCount} Edges
              </text>
              <text x="76" y="288" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                G=Panacee · H=STELLA X · I=WMA
              </text>
            </g>

            {/* Node: M44 STELLA AArch64 */}
            <g
              className="cursor-pointer"
              onClick={() => onNavigateTab?.("stella_aarch64_engine")}
            >
              <rect
                x="455"
                y="228"
                width="235"
                height="72"
                rx="12"
                fill="#0f172a"
                stroke="#22d3ee"
                strokeWidth="2"
              />
              <text x="471" y="251" fill="#67e8f9" fontSize="11" fontFamily="monospace" fontWeight="bold">
                M44 · STELLA AArch64 CORE
              </text>
              <text x="471" y="270" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                {circuitState.busB.stellaEntitiesCount} Entities · {circuitState.busB.stellaRelationsCount} Relations
              </text>
              <text x="471" y="288" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                Verified={circuitState.busB.stellaVerifiedCount} · Pending={circuitState.busB.stellaPendingCount}
              </text>
            </g>

            {/* Node: CORE S.E.33 / Khandha / Export */}
            <g
              className="cursor-pointer"
              onClick={() => onNavigateTab?.("inspector")}
            >
              <rect
                x="800"
                y="110"
                width="164"
                height="120"
                rx="14"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="2.5"
              />
              <text x="882" y="138" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontFamily="monospace" fontWeight="bold">
                CORE BUS C
              </text>
              <text x="882" y="158" textAnchor="middle" fill="#ffffff" fontSize="11" fontFamily="monospace" fontWeight="bold">
                S.E.33 (0x33)
              </text>
              <text x="882" y="177" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
                Khandha 5-Stage
              </text>
              <text x="882" y="196" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
                Export Sec [41]
              </text>
              <text x="882" y="216" textAnchor="middle" fill="#6ee7b7" fontSize="9.5" fontFamily="monospace">
                {verify.valid ? "SHA-256 VALID" : "CHECK CHAIN"}
              </text>
            </g>
          </svg>
        </div>

        {/* Quick-Jump Module Strip */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => onNavigateTab?.("cellular_energy_stress")}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <BatteryCharging className="w-3.5 h-3.5" /> M40 Cellular Energy
          </button>
          <button
            onClick={() => onNavigateTab?.("biophilia_nls_sim")}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5" /> M42 Biophilia NLS
          </button>
          <button
            onClick={() => onNavigateTab?.("isha_system_circuit")}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-indigo-500/30 text-indigo-200 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Cpu className="w-3.5 h-3.5" /> M43 ISHA Circuit
          </button>
          <button
            onClick={() => onNavigateTab?.("entity_graph_ewbg")}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Dna className="w-3.5 h-3.5" /> M41 Entity Graph V2
          </button>
          <button
            onClick={() => onNavigateTab?.("stella_aarch64_engine")}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-200 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5" /> M44 STELLA AArch64
          </button>
        </div>
      </section>

      {/* Dual Detail Grid: BUS A Live Coupling + BUS B Entity Bridge */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* BUS A Panel */}
        <section className="rounded-2xl border border-emerald-500/30 bg-slate-900/75 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-emerald-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              BUS A · วงจรสัญญาณชีวภาพจำลอง (M40 → M42 → M43)
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              {SYSTEM_CIRCUIT_BUS_GOVERNANCE.busAMode}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-slate-300 space-y-1">
              <span className="font-mono text-[11px] text-slate-400">
                ต้นทาง M40 Scenario Preset
              </span>
              <select
                value={scenarioId}
                onChange={(e) => setScenarioId(e.target.value as EnergyStressScenarioId)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-slate-100"
              >
                {scenarioKeys.map((k) => (
                  <option key={k} value={k}>
                    {SCENARIO_PRESETS[k].labelTh}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span className="font-mono text-[11px] text-slate-400">
                M43 Inductor &amp; Carrier
              </span>
              <div className="flex gap-2">
                <select
                  value={inductorMode}
                  onChange={(e) => setInductorMode(e.target.value as InductorMode)}
                  className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2 py-2 text-xs text-slate-100"
                >
                  <option value="ALPHA_RHYTHM">ALPHA</option>
                  <option value="THETA_RHYTHM">THETA</option>
                </select>
                <select
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value as ReprinterCarrier)}
                  className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2 py-2 text-xs text-slate-100"
                >
                  {VALID_REPRINTER_CARRIERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span className="font-mono text-[11px] text-slate-400">
                M43 Trigger Frequency ({targetFreqHz.toFixed(1)} Hz)
              </span>
              <select
                value={targetFreqHz}
                onChange={(e) => setTargetFreqHz(Number(e.target.value))}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-slate-100"
              >
                {CIRCUIT_ORGAN_BANDS.map((b) => (
                  <option key={b.freqHz} value={b.freqHz}>
                    {b.freqHz} Hz — {b.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span className="font-mono text-[11px] text-slate-400">
                M43 Analog Gain ({analogGain.toFixed(2)}x)
              </span>
              <input
                type="range"
                min={0.5}
                max={2.4}
                step={0.1}
                value={analogGain}
                onChange={(e) => setAnalogGain(Number(e.target.value))}
                className="w-full accent-indigo-400 mt-2"
              />
            </label>
          </div>

          {/* 3-Stage Coupling Readout */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
            <div className="rounded-xl bg-slate-950 border border-emerald-500/25 p-3 space-y-1">
              <div className="text-emerald-300 font-bold flex items-center gap-1">
                M40 <ArrowRight className="w-3 h-3" />
              </div>
              <div className="text-slate-200">
                ATP: {circuitState.busA.energyEval.input.atpLevel}%
              </div>
              <div className="text-slate-400">
                AMPK: {circuitState.busA.energyEval.sensors.ampkActivity}%
              </div>
              <div className="text-slate-400">
                ROS: {circuitState.busA.energyEval.input.rosLoad}%
              </div>
            </div>

            <div className="rounded-xl bg-slate-950 border border-rose-500/25 p-3 space-y-1">
              <div className="text-rose-300 font-bold flex items-center gap-1">
                M42 <ArrowRight className="w-3 h-3" />
              </div>
              <div className="text-slate-200">
                S={circuitState.busA.nlsAnalysis.isolineS} pts
              </div>
              <div className="text-slate-200">
                N={circuitState.busA.nlsAnalysis.isolineN} pts
              </div>
              <div className="text-slate-400">
                {circuitState.busA.nlsAnalysis.compensationCode}
              </div>
            </div>

            <div className="rounded-xl bg-slate-950 border border-indigo-500/25 p-3 space-y-1">
              <div className="text-indigo-300 font-bold">M43 Reprinter</div>
              <div className="text-slate-200">
                {circuitState.busA.circuitSim.cybernetic.processCode}
              </div>
              <div className="text-slate-400">
                Carrier: {circuitState.busA.circuitSim.reprinter.carrier}
              </div>
              <div className="text-slate-400">
                Residual: {circuitState.busA.compositeWave.maxResidual}
              </div>
            </div>
          </div>

          {/* Mini Reprinter 180° Waveform */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
              <span>M43 COMPOSITE INVERTED WAVE (180° PHASE)</span>
              <span>
                ACTIVE: {circuitState.busA.compositeWave.activeFreqs.join(", ")} Hz
              </span>
            </div>
            <svg viewBox="0 0 320 76" className="w-full h-20">
              <line x1="0" y1="38" x2="320" y2="38" stroke="#334155" strokeDasharray="3 3" />
              <polyline
                fill="none"
                stroke="#f43f5e"
                strokeWidth="1.8"
                points={sourcePoly}
              />
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.8"
                strokeDasharray="4 2"
                points={invertedPoly}
              />
            </svg>
            <div className="mt-1 text-[10px] font-mono text-slate-500">
              {circuitState.busA.couplingFormulaNote}
            </div>
          </div>
        </section>

        {/* BUS B Panel */}
        <section className="rounded-2xl border border-amber-500/30 bg-slate-900/75 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-amber-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              BUS B · สะพานตรวจสอบนิติบุคคล (M41 REV=V2 ↔ M44 AArch64)
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
              {SYSTEM_CIRCUIT_BUS_GOVERNANCE.busBMode}
            </span>
          </div>

          {/* Matched Entity Bridges */}
          <div className="space-y-2">
            <div className="text-xs font-mono text-slate-400">
              โหนดที่จับคู่ตรงกัน ({circuitState.busB.matchedBridges.length} สะพาน)
            </div>
            {circuitState.busB.matchedBridges.map((br) => (
              <div
                key={br.bridgeId}
                className="rounded-xl bg-slate-950 border border-amber-500/25 p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-100 font-mono">
                    {br.bridgeId}: M41:{br.graphNodeId} ({br.graphTitle}) ↔ M44:{br.stellaCode} ({br.stellaAddressHex})
                  </div>
                  <div className="text-xs text-slate-400">{br.noteTh}</div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                  {br.verificationStatus}
                </span>
              </div>
            ))}
          </div>

          {/* Separated Domains Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-1.5">
              <div className="font-mono font-bold text-cyan-300">
                เฉพาะใน M44 (Circuit 2 · {circuitState.busB.stellaOnlyEntities.length})
              </div>
              <div className="space-y-1 text-[11px] font-mono text-slate-300">
                {circuitState.busB.stellaOnlyEntities.map((e) => (
                  <div key={e.code}>
                    {e.code} {e.name} ({e.addressHex})
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-1.5">
              <div className="font-mono font-bold text-amber-300">
                เฉพาะใน M41 ({circuitState.busB.graphOnlyNodeIds.length} โหนด)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {circuitState.busB.graphOnlyNodeIds.map((id) => (
                  <span
                    key={id}
                    className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-slate-300"
                  >
                    Node {id}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 pt-1">
                แยกขอบเขตออกจาก M44 ชัดเจน · ข้อเสนอ J-.→K ยุติ 31 มี.ค. 2025 ({circuitState.busB.graphTerminatedProposalCount} รายการ)
              </p>
            </div>
          </div>

          {/* Relation Cross-Check Integrity Table */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-[11px] font-mono">
              <thead className="bg-slate-900/90 text-slate-400">
                <tr>
                  <th className="px-3 py-2">M44 Relation</th>
                  <th className="px-3 py-2">M44 State</th>
                  <th className="px-3 py-2">M41 Link</th>
                  <th className="px-3 py-2">Guard</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300">
                {circuitState.busB.edgeCrossChecks.map((row) => (
                  <tr key={row.stellaRelationIndex}>
                    <td className="px-3 py-2">{row.stellaPairLabel}</td>
                    <td className="px-3 py-2 text-amber-300">{row.stellaEvidenceState}</td>
                    <td className="px-3 py-2 text-slate-400">
                      {row.graphEdgeId ? `${row.graphEdgeId} (${row.graphOperator})` : "—"}
                    </td>
                    <td className="px-3 py-2 text-emerald-300">
                      {row.consistentNonVerified ? "NON_VERIFIED OK" : "REVIEW"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Append-Only SHA-256 Circuit Bus Ledger */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              บัญชีซิงก์วงจรระบบ SHA-256 (Append-Only Ledger)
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
              placeholder="เพิ่มบันทึกการซิงก์ (เว้นว่างเพื่อบันทึก snapshot)..."
              className="w-64 sm:w-72 rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <button
              onClick={handleCommitSyncLedger}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              บันทึก SHA-256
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
                  <span className="text-cyan-400">#{entry.index}</span>{" "}
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                    {entry.category}
                  </span>{" "}
                  <span>{entry.summary}</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  {entry.timestampIso} · KEY={entry.dedupKey}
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
