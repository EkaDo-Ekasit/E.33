import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  Flame,
  HeartPulse,
  Lock,
  Play,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import {
  appendBioenergeticsLedgerEntry,
  AutonomicMode,
  BIOENERGETICS_GOVERNANCE,
  BioenergeticsExportSummary,
  BioenergeticsLedgerEntry,
  BioenergeticsPlugin,
  BioenergeticsRunResult,
  buildBioenergeticsSe33Frame,
  EnergyLayer,
  formatSciNumber,
  loadPersistedBioenergeticsBundle,
  MUSCLE_CROSS_BRIDGE_STAGES,
  runAllBioenergeticsSelfTests,
  runAutonomicModeSweep,
  savePersistedBioenergeticsBundle,
  summarizeBioenergeticsForExport,
  verifyBioenergeticsLedger,
} from "../utils/bioenergeticsLayers";

interface BioenergeticsLayersViewProps {
  onSummaryChange?: (summary: BioenergeticsExportSummary) => void;
  onEmitFrame?: (frame: SE33FrameData, run: BioenergeticsRunResult) => void;
  onTriggerKhandhaIntake?: (
    ledger: BioenergeticsLedgerEntry[],
    run: BioenergeticsRunResult,
    label: string
  ) => void;
  onTriggerMasterExport?: () => void;
}

const MODE_LABELS: Record<AutonomicMode, { th: string; tone: string }> = {
  rest: { th: "พัก (Rest • 0.0x)", tone: "bg-slate-800 text-slate-200 border-slate-700" },
  parasympathetic: {
    th: "พาราซิมพาเทติก (0.4x)",
    tone: "bg-cyan-500/20 text-cyan-200 border-cyan-400/50",
  },
  sympathetic: {
    th: "ซิมพาเทติก (1.5x)",
    tone: "bg-rose-500/20 text-rose-200 border-rose-400/50",
  },
};

function buildPolylinePoints(
  values: Array<{ x: number; y: number }>,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  width: number,
  height: number,
  pad = 24
): string {
  if (values.length === 0) return "";
  const xSpan = Math.max(1e-6, xMax - xMin);
  const ySpan = Math.max(1e-6, yMax - yMin);
  return values
    .map((pt) => {
      const sx = pad + ((pt.x - xMin) / xSpan) * (width - pad * 2);
      const sy = height - pad - ((pt.y - yMin) / ySpan) * (height - pad * 2);
      return `${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(" ");
}

export const BioenergeticsLayersView: React.FC<BioenergeticsLayersViewProps> = ({
  onSummaryChange,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
}) => {
  const initialBundle = useMemo(() => loadPersistedBioenergeticsBundle(), []);
  const [ledger, setLedger] = useState<BioenergeticsLedgerEntry[]>(initialBundle.ledger);
  const [mode, setMode] = useState<AutonomicMode>("sympathetic");
  const [durationMs, setDurationMs] = useState<number>(300);
  const [iStim, setIStim] = useState<number>(10.0);
  const [glucoseCount, setGlucoseCount] = useState<number>(1);
  const [o2LimitedMode, setO2LimitedMode] = useState<boolean>(false);
  const [o2Input, setO2Input] = useState<number>(3);
  const [runCounter, setRunCounter] = useState<number>(1);
  const [pluginLog, setPluginLog] = useState<string[]>([]);
  const seqRef = useRef<bigint>(99000n);

  const energyResult = useMemo(() => {
    const layer = new EnergyLayer();
    return layer.glucose(glucoseCount, o2LimitedMode ? o2Input : Infinity);
  }, [glucoseCount, o2LimitedMode, o2Input]);

  const activeRun = useMemo(() => {
    const plugin = new BioenergeticsPlugin();
    return plugin.run({
      mode,
      durationMs,
      iStim,
      o2PerS: o2LimitedMode ? Math.max(0, o2Input * 2e8) : Infinity,
    });
  }, [mode, durationMs, iStim, o2LimitedMode, o2Input]);

  const modeSweep = useMemo(
    () => runAutonomicModeSweep({ durationMs, iStim }),
    [durationMs, iStim]
  );

  const selfTests = useMemo(() => runAllBioenergeticsSelfTests(), []);
  const ledgerVerify = useMemo(() => verifyBioenergeticsLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeBioenergeticsForExport(activeRun, ledger, runCounter),
    [activeRun, ledger, runCounter]
  );

  useEffect(() => {
    savePersistedBioenergeticsBundle({
      lastRun: activeRun,
      ledger,
      summary: exportSummary,
    });
    onSummaryChange?.(exportSummary);
  }, [activeRun, ledger, exportSummary, onSummaryChange]);

  const appendLog = (
    category: BioenergeticsLedgerEntry["category"],
    targetRef: string,
    dedupKey: string,
    summary: string
  ) => {
    setLedger((prev) => {
      const res = appendBioenergeticsLedgerEntry(prev, {
        category,
        targetRef,
        dedupKey,
        summary,
      });
      return res.ledger;
    });
  };

  const handleRunPluginCommand = (command: "energy" | "neuron" | "muscle_cycle" | "run") => {
    const events: string[] = [];
    const plugin = new BioenergeticsPlugin();
    plugin.connect({
      emit: (ev) => {
        events.push(`[event] ${ev} @ ${new Date().toISOString().slice(11, 19)}`);
      },
    });
    const res = plugin.invoke(
      command,
      command === "energy"
        ? { glucose: glucoseCount, o2: o2LimitedMode ? o2Input : Infinity }
        : command === "neuron"
          ? { mode, durationMs, iStim }
          : command === "run"
            ? { mode, durationMs, iStim }
            : {}
    );
    setPluginLog((prev) => [...events, ...prev].slice(0, 12));
    setRunCounter((c) => c + 1);
    appendLog(
      "BIO_PLUGIN",
      command,
      `BIOENERGETICS:CMD:${command}:${Date.now()}`,
      `invoke("${command}") -> ok=${String(res.ok)} | mode=${mode} | spikes=${activeRun.nSpikes}`
    );
    toast.success(`รันคำสั่งปลั๊กอิน "${command}" แล้ว`, {
      description: `โหมด ${mode} • ${activeRun.nSpikes} spikes • peakForce ${activeRun.peakForce.toFixed(2)}`,
    });
  };

  const handleEmitFrameClick = () => {
    seqRef.current += 1n;
    const { frame } = buildBioenergeticsSe33Frame(activeRun, seqRef.current);
    onEmitFrame?.(frame, activeRun);
  };

  const voltagePoints = useMemo(
    () =>
      buildPolylinePoints(
        activeRun.voltageTrace.map((p) => ({ x: p.tMs, y: p.vMv })),
        0,
        activeRun.durationMs,
        -90,
        55,
        560,
        180
      ),
    [activeRun]
  );

  const forcePoints = useMemo(
    () =>
      buildPolylinePoints(
        activeRun.forceTrace.map((p) => ({ x: p.tMs, y: p.force })),
        0,
        activeRun.durationMs,
        0,
        1.05,
        560,
        180
      ),
    [activeRun]
  );

  const caPoints = useMemo(() => {
    const maxCa = Math.max(1, ...activeRun.forceTrace.map((p) => p.ca));
    return buildPolylinePoints(
      activeRun.forceTrace.map((p) => ({ x: p.tMs, y: p.ca })),
      0,
      activeRun.durationMs,
      0,
      maxCa * 1.1,
      560,
      180
    );
  }, [activeRun]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-emerald-950/40 border border-emerald-500/30 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                MODULE 59 • BIOENERGETICS 3-LAYER
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-950/80 text-cyan-300 border border-slate-700">
                ETC → Hodgkin-Huxley → Cross-Bridge
              </span>
              {energyResult.o2Limited && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40">
                  O₂ LIMITED
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <HeartPulse className="w-6 h-6 text-emerald-400" />
              ระบบจำลองพลังงานชีวภาพ 3 ชั้น (Energy → Control → Movement)
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">
              แบบจำลองเพื่อการศึกษาทางสรีรวิทยา: ชั้น <code className="text-amber-300 font-mono">01 ENERGY</code> (ETC → H⁺ → ATP),
              ชั้น <code className="text-cyan-300 font-mono">02 CONTROL</code> (สมการ Hodgkin-Huxley และต้นทุน ATP ของ Na⁺/K⁺-ATPase),
              และชั้น <code className="text-rose-300 font-mono">03 MOVEMENT</code> (การหดตัวกล้ามเนื้อแบบ Hill Cross-Bridge)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleRunPluginCommand("run")}
              className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-100 border border-emerald-400/60 flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> รันวงเต็ม (invoke)
            </button>
            <button
              type="button"
              onClick={handleEmitFrameClick}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" /> ส่ง S.E.33
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, activeRun, `${mode.toUpperCase()}_${activeRun.nSpikes}SPK`)
              }
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> เข้า Khandha
            </button>
            <button
              type="button"
              onClick={onTriggerMasterExport}
              disabled={!onTriggerMasterExport}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>

        {/* Mode & Parameter Controls */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-950/75 border border-slate-800 rounded-xl p-4 text-xs font-mono">
          <div className="space-y-2">
            <div className="text-slate-400">โหมดประสาทอัตโนมัติ (Autonomic Mode)</div>
            <div className="flex flex-wrap gap-1.5">
              {(["rest", "parasympathetic", "sympathetic"] as AutonomicMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                    mode === m
                      ? MODE_LABELS[m].tone
                      : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {MODE_LABELS[m].th}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-slate-300">
              <span>ระยะเวลา (duration_ms)</span>
              <span className="text-cyan-300 font-bold">{durationMs} ms</span>
            </div>
            <input
              type="range"
              min={100}
              max={500}
              step={20}
              value={durationMs}
              onChange={(e) => setDurationMs(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-slate-300">
              <span>กระแสกระตุ้น (i_stim)</span>
              <span className="text-rose-300 font-bold">{iStim.toFixed(1)} µA/cm²</span>
            </div>
            <input
              type="range"
              min={0}
              max={25}
              step={0.5}
              value={iStim}
              onChange={(e) => setIStim(Number(e.target.value))}
              className="w-full accent-rose-400 cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-slate-300">
              <span>กลูโคส (Layer 01)</span>
              <span className="text-amber-300 font-bold">{glucoseCount} mol</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={glucoseCount}
              onChange={(e) => setGlucoseCount(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={o2LimitedMode}
                  onChange={(e) => setO2LimitedMode(e.target.checked)}
                  className="accent-amber-400"
                />
                จำกัด O₂:
              </label>
              <input
                type="number"
                min={0}
                max={60}
                step={0.5}
                disabled={!o2LimitedMode}
                value={o2Input}
                onChange={(e) => setO2Input(Math.max(0, Number(e.target.value) || 0))}
                className="w-20 px-2 py-1 rounded bg-slate-900 text-white border border-slate-700 disabled:opacity-40"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Layer 01: ENERGY KPIs */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider flex items-center gap-2">
            <Flame className="w-4 h-4" />
            01 Energy Layer — Electron Transport Chain &amp; ATP Yield
          </h3>
          <button
            type="button"
            onClick={() => handleRunPluginCommand("energy")}
            className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/40 cursor-pointer"
          >
            invoke(&quot;energy&quot;)
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-[11px] font-mono">
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400 text-[10px]">Complex I H⁺</div>
            <div className="text-white font-bold text-lg">{energyResult.complexIProtons.toFixed(0)}</div>
          </div>
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400 text-[10px]">Complex III H⁺</div>
            <div className="text-white font-bold text-lg">{energyResult.complexIIIProtons.toFixed(0)}</div>
          </div>
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400 text-[10px]">Complex IV H⁺</div>
            <div className="text-white font-bold text-lg">{energyResult.complexIVProtons.toFixed(0)}</div>
          </div>
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400 text-[10px]">O₂ ใช้ / H₂O</div>
            <div className="text-cyan-300 font-bold text-lg">
              {energyResult.o2Used.toFixed(1)} / {energyResult.h2o.toFixed(1)}
            </div>
          </div>
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400 text-[10px]">H⁺ รวม</div>
            <div className="text-amber-300 font-bold text-lg">{energyResult.hPumped.toFixed(0)}</div>
          </div>
          <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-3">
            <div className="text-emerald-300 text-[10px]">ATP สุทธิ</div>
            <div className="text-emerald-200 font-bold text-lg">{energyResult.atp.toFixed(1)}</div>
          </div>
        </div>
      </div>

      {/* Layer 02 & Layer 03 Live Traces */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Layer 02: Hodgkin-Huxley Voltage Trace */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4" />
              02 Control Layer — Hodgkin-Huxley Action Potentials
            </h3>
            <span className="text-[11px] font-mono text-slate-300">
              {activeRun.nSpikes} spikes • {activeRun.rateHz.toFixed(1)} Hz • vPeak {activeRun.vPeak} mV
            </span>
          </div>
          <svg
            viewBox="0 0 560 180"
            className="w-full h-44 bg-slate-950/90 border border-slate-800 rounded-xl"
            role="img"
            aria-label="Hodgkin-Huxley membrane voltage trace"
          >
            <line x1="24" y1="74" x2="536" y2="74" stroke="#334155" strokeDasharray="4 4" strokeWidth="1" />
            <text x="28" y="69" fill="#64748b" fontSize="9" fontFamily="ui-monospace, monospace">0 mV (threshold)</text>
            <polyline
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2"
              points={voltagePoints}
            />
          </svg>
          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2">
              <div className="text-slate-400 text-[10px]">ATP ผลิตได้</div>
              <div className="text-emerald-300 font-bold">{formatSciNumber(activeRun.atpProduced)}</div>
            </div>
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2">
              <div className="text-slate-400 text-[10px]">ATP ปั๊มประสาท</div>
              <div className="text-cyan-300 font-bold">{formatSciNumber(activeRun.atpNeuron)}</div>
            </div>
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg p-2">
              <div className="text-slate-400 text-[10px]">ATP คงเหลือ</div>
              <div className="text-white font-bold">{formatSciNumber(activeRun.atpPoolEnd)}</div>
            </div>
          </div>
        </div>

        {/* Layer 03: Muscle Cross-Bridge Force & Ca2+ */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold text-rose-300 uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4" />
              03 Movement Layer — Muscle Force &amp; Ca²⁺ Transient
            </h3>
            <span className="text-[11px] font-mono text-slate-300">
              Peak Force: {activeRun.peakForce.toFixed(3)} • ATP กล้ามเนื้อ: {formatSciNumber(activeRun.atpMuscle)}
            </span>
          </div>
          <svg
            viewBox="0 0 560 180"
            className="w-full h-44 bg-slate-950/90 border border-slate-800 rounded-xl"
            role="img"
            aria-label="Muscle contraction force and calcium transient trace"
          >
            <line x1="24" y1="28" x2="536" y2="28" stroke="#334155" strokeDasharray="4 4" strokeWidth="1" />
            <text x="28" y="23" fill="#64748b" fontSize="9" fontFamily="ui-monospace, monospace">Max Normalized Force (1.0)</text>
            <polyline
              fill="none"
              stroke="#f59e0b"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              points={caPoints}
            />
            <polyline
              fill="none"
              stroke="#fb7185"
              strokeWidth="2.5"
              points={forcePoints}
            />
          </svg>
          <div className="flex flex-wrap items-center gap-4 text-[10px] font-mono text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-rose-400 inline-block" /> แรงหดตัว (Force)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-amber-400 inline-block border-t border-dashed" /> ความเข้มข้น Ca²⁺
            </span>
          </div>
        </div>
      </div>

      {/* Mode Comparison Table & 6 Cross-Bridge Stages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
            เปรียบเทียบ 3 โหมดประสาทอัตโนมัติ (Autonomic Sweep)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] font-mono text-left">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="py-2 pr-2">Mode</th>
                  <th className="py-2 px-2">Spikes</th>
                  <th className="py-2 px-2">Hz</th>
                  <th className="py-2 px-2">Peak Force</th>
                  <th className="py-2 pl-2">ATP End</th>
                </tr>
              </thead>
              <tbody>
                {modeSweep.map((row) => (
                  <tr
                    key={row.mode}
                    onClick={() => setMode(row.mode)}
                    className={`border-b border-slate-800/60 cursor-pointer transition ${
                      row.mode === mode ? "bg-emerald-500/10 text-emerald-100" : "text-slate-300 hover:bg-slate-800/40"
                    }`}
                  >
                    <td className="py-2 pr-2 font-bold">{row.mode}</td>
                    <td className="py-2 px-2">{row.nSpikes}</td>
                    <td className="py-2 px-2">{row.rateHz.toFixed(1)}</td>
                    <td className="py-2 px-2">{row.peakForce.toFixed(2)}</td>
                    <td className="py-2 pl-2">{formatSciNumber(row.atpPoolEnd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
            6 ขั้นตอนวงจร Cross-Bridge ของกล้ามเนื้อ
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {MUSCLE_CROSS_BRIDGE_STAGES.map((stage, idx) => (
              <div
                key={stage}
                className="bg-slate-950/75 border border-slate-800 rounded-lg px-3 py-2 text-[11px] font-mono flex items-center gap-2"
              >
                <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/40 flex items-center justify-center text-[10px] font-bold shrink-0">
                  {idx + 1}
                </span>
                <span className="text-slate-200">{stage}</span>
              </div>
            ))}
          </div>
          {pluginLog.length > 0 && (
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2 text-[10px] font-mono text-cyan-300 space-y-0.5 max-h-20 overflow-y-auto">
              {pluginLog.map((line, i) => (
                <div key={`${line}-${i}`}>{line}</div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Educational Scope Notice */}
      <div className="text-[11px] font-mono text-slate-400 bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-start gap-2">
        <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
        <span>
          แบบจำลองนี้เป็นสื่อการเรียนรู้ด้านชีวฟิสิกส์/สรีรวิทยา (Non-Clinical Educational Simulation)
          ใช้ปลั๊กอินอินเทอร์เฟซกลางแบบแยกอิสระ โดยไม่ได้เชื่อมต่อหรือรวมสคริปต์สังเคราะห์ DNA จากข้อความก่อนหน้า
        </span>
      </div>

      {/* Bottom Row: Self-Tests & SHA-256 Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Bioenergetics Self-Tests (BIO_01..BIO_06)
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
              {selfTests.passedCount}/{selfTests.totalCount} PASS
            </span>
          </div>
          <div className="space-y-1.5">
            {selfTests.results.map((r) => (
              <div
                key={r.id}
                className="flex items-start justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 text-[11px] font-mono"
              >
                <div>
                  <span className="text-emerald-300 font-bold">{r.id}</span>{" "}
                  <span className="text-slate-200">{r.name}</span>
                  <div className="text-[10px] text-slate-500">{r.detail}</div>
                </div>
                <span
                  className={
                    r.passed ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"
                  }
                >
                  {r.passed ? "PASS" : "FAIL"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-violet-400" />
              SHA-256 Bioenergetics Audit Ledger
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {BIOENERGETICS_GOVERNANCE.storage} • {ledgerVerify.headHash.slice(0, 10)}
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
            {[...ledger].reverse().slice(0, 20).map((row) => (
              <div
                key={`${row.index}-${row.entryHash}`}
                className="bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 text-[11px] font-mono space-y-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-violet-300 font-bold">
                    #{row.index} {row.category}
                  </span>
                  <span className="text-slate-500">
                    {row.entryHash.slice(0, 10)}
                  </span>
                </div>
                <div className="text-slate-200">{row.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
