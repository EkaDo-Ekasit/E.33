import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  GitBranch,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import { AutonomicMode, formatSciNumber } from "../utils/bioenergeticsLayers";
import {
  appendIcbLedgerEntry,
  buildIntegratedCircuitSe33Frame,
  CIRCUIT_TRAIT_NAMES,
  CircuitEvolveResult,
  INTEGRATED_CIRCUIT_GOVERNANCE,
  IntegratedCircuitExportSummary,
  IntegratedCircuitLedgerEntry,
  loadPersistedIcbBundle,
  runAllIcbSelfTests,
  runIntegratedCircuitEvolution,
  savePersistedIcbBundle,
  summarizeIcbForExport,
  verifyIcbLedger,
} from "../utils/integratedBioCircuit";

interface IntegratedBioCircuitViewProps {
  onSummaryChange?: (summary: IntegratedCircuitExportSummary) => void;
  onEmitFrame?: (frame: SE33FrameData, result: CircuitEvolveResult) => void;
  onTriggerKhandhaIntake?: (
    ledger: IntegratedCircuitLedgerEntry[],
    result: CircuitEvolveResult,
    label: string
  ) => void;
  onTriggerMasterExport?: () => void;
}

const TRAIT_COLORS: Record<(typeof CIRCUIT_TRAIT_NAMES)[number], string> = {
  ATP_SYNTHASE: "#fbbf24",
  NAK_ATPASE: "#22d3ee",
  NAV_CHANNEL: "#a78bfa",
  MYOSIN: "#fb7185",
};

function buildLinePoints(
  vals: number[],
  yMin: number,
  yMax: number,
  width = 560,
  height = 180,
  pad = 24
): string {
  if (vals.length === 0) return "";
  const spanY = Math.max(1e-6, yMax - yMin);
  const denom = Math.max(1, vals.length - 1);
  return vals
    .map((v, i) => {
      const x = pad + (i / denom) * (width - pad * 2);
      const y = height - pad - ((v - yMin) / spanY) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export const IntegratedBioCircuitView: React.FC<IntegratedBioCircuitViewProps> = ({
  onSummaryChange,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
}) => {
  const initialBundle = useMemo(() => loadPersistedIcbBundle(), []);
  const [ledger, setLedger] = useState<IntegratedCircuitLedgerEntry[]>(initialBundle.ledger);
  const [seed, setSeed] = useState<number>(7);
  const [epochs, setEpochs] = useState<number>(30);
  const [damage, setDamage] = useState<number>(0.06);
  const [mutationRate, setMutationRate] = useState<number>(0.01);
  const [mode, setMode] = useState<AutonomicMode>("sympathetic");
  const [runKey, setRunKey] = useState<number>(0);
  const seqRef = useRef<bigint>(100000n);

  const result = useMemo(
    () =>
      runIntegratedCircuitEvolution({
        seed,
        epochs,
        damage,
        mutationRate,
        mode,
        glucosePerS: 8e7,
        atpPool: 3e8,
        durationMs: 200,
      }),
    [seed, epochs, damage, mutationRate, mode, runKey]
  );

  const selfTests = useMemo(() => runAllIcbSelfTests(), []);
  const ledgerVerify = useMemo(() => verifyIcbLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeIcbForExport(result, ledger),
    [result, ledger]
  );

  useEffect(() => {
    savePersistedIcbBundle({
      lastResult: result,
      ledger,
      summary: exportSummary,
    });
    onSummaryChange?.(exportSummary);
  }, [result, ledger, exportSummary, onSummaryChange]);

  const handleRerunWithLog = (nextSeed?: number) => {
    const usedSeed = nextSeed ?? seed;
    if (nextSeed !== undefined) setSeed(nextSeed);
    setRunKey((k) => k + 1);
    setLedger((prev) => {
      const res = appendIcbLedgerEntry(prev, {
        category: "ICB_EVOLVE",
        targetRef: `SEED_${usedSeed}`,
        dedupKey: `ICB:EVOLVE:${usedSeed}:${epochs}:${damage}:${mutationRate}:${Date.now()}`,
        summary: `Evolved ${epochs} epochs (seed=${usedSeed}, dmg=${damage}) | force ${result.baseline.meanForce.toFixed(3)} -> ${result.finalMeanForce.toFixed(3)}`,
      });
      return res.ledger;
    });
    toast.success("จำลองวงจรปิดครบทุก Epoch แล้ว", {
      description: `Force ${result.baseline.meanForce.toFixed(3)} → ${result.finalMeanForce.toFixed(3)}`,
    });
  };

  const handleEmitFrameClick = () => {
    seqRef.current += 1n;
    const { frame } = buildIntegratedCircuitSe33Frame(result, seqRef.current);
    onEmitFrame?.(frame, result);
  };

  const forceSeries = [
    result.baseline.meanForce,
    ...result.history.map((h) => h.meanForce),
  ];
  const maxForce = Math.max(0.2, ...forceSeries) * 1.15;
  const forcePoints = buildLinePoints(forceSeries, 0, maxForce);

  const poolSeries = result.history.map((h) => h.pool);
  const maxPool = Math.max(1, ...poolSeries) * 1.1;
  const poolPoints = buildLinePoints(poolSeries, 0, maxPool);

  const daughterEvents = result.history.filter((h) => h.kept === "daughter");
  const deltaForce = result.finalMeanForce - result.baseline.meanForce;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-violet-950/40 border border-violet-500/30 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-violet-500/20 text-violet-200 border border-violet-400/40">
                MODULE 60 • INTEGRATED CLOSED-LOOP CIRCUIT
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-950/80 text-cyan-300 border border-slate-700">
                Abstract Traits → Energy → Control → Movement → ATP Feedback
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-emerald-950/50 text-emerald-300 border border-emerald-500/40">
                {result.eventCount} events
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <GitBranch className="w-6 h-6 text-violet-400" />
              วงจรรวมแบบปิด (Closed-Loop Optimization Circuit)
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">
              เชื่อมโยงตัวแปรประสิทธิภาพเชิงนามธรรม 4 ตัว (<code className="text-amber-300 font-mono">ATP_SYNTHASE</code>,{" "}
              <code className="text-cyan-300 font-mono">NAK_ATPASE</code>,{" "}
              <code className="text-violet-300 font-mono">NAV_CHANNEL</code>,{" "}
              <code className="text-rose-300 font-mono">MYOSIN</code>)
              เข้าสู่วงจร Energy → Control → Movement และคัดเลือกตามแรงหดตัวเฉลี่ยพร้อมต้นทุน ATP ย้อนกลับ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleRerunWithLog()}
              className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-violet-500/25 hover:bg-violet-500/35 text-violet-100 border border-violet-400/60 flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> รันวิวัฒน์ &amp; บันทึก
            </button>
            <button
              type="button"
              onClick={() => handleRerunWithLog(seed + 1)}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> สุ่ม Seed ใหม่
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
                onTriggerKhandhaIntake?.(ledger, result, `EP${result.epochs}_F${result.finalMeanForce.toFixed(2)}`)
              }
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> เข้า Khandha
            </button>
            <button
              type="button"
              onClick={onTriggerMasterExport}
              disabled={!onTriggerMasterExport}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-200 border border-emerald-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>

        {/* Parameter Controls */}
        <div className="mt-5 grid grid-cols-2 md:grid-cols-5 gap-3 bg-slate-950/75 border border-slate-800 rounded-xl p-4 text-xs font-mono">
          <label className="space-y-1">
            <span className="text-slate-400 block">Seed: {seed}</span>
            <input
              type="number"
              min={1}
              max={99999}
              value={seed}
              onChange={(e) => setSeed(Math.max(1, Number(e.target.value) || 7))}
              className="w-full px-2 py-1 rounded bg-slate-900 text-white border border-slate-700"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Epochs: {epochs}</span>
            <input
              type="range"
              min={6}
              max={50}
              step={2}
              value={epochs}
              onChange={(e) => setEpochs(Number(e.target.value))}
              className="w-full accent-violet-400 cursor-pointer"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Initial Damage: {(damage * 100).toFixed(0)}%</span>
            <input
              type="range"
              min={0}
              max={0.35}
              step={0.01}
              value={damage}
              onChange={(e) => setDamage(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Mutation Rate: {(mutationRate * 100).toFixed(1)}%</span>
            <input
              type="range"
              min={0.002}
              max={0.08}
              step={0.002}
              value={mutationRate}
              onChange={(e) => setMutationRate(Number(e.target.value))}
              className="w-full accent-rose-400 cursor-pointer"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Mode</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as AutonomicMode)}
              className="w-full px-2 py-1 rounded bg-slate-900 text-white border border-slate-700"
            >
              <option value="sympathetic">sympathetic (1.5x)</option>
              <option value="parasympathetic">parasympathetic (0.4x)</option>
              <option value="rest">rest (0.0x)</option>
            </select>
          </label>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="text-slate-400 text-[10px]">Baseline Mean Force</div>
          <div className="text-white font-bold text-xl mt-1">
            {result.baseline.meanForce.toFixed(3)}
          </div>
          <div className="text-[10px] text-slate-500">{result.baseline.nSpikes} spikes</div>
        </div>
        <div className="bg-slate-900/80 border border-emerald-500/40 rounded-xl p-4">
          <div className="text-emerald-300 text-[10px]">Final Mean Force</div>
          <div className="text-emerald-200 font-bold text-xl mt-1">
            {result.finalMeanForce.toFixed(3)}
          </div>
          <div className="text-[10px] text-emerald-400">
            {deltaForce >= 0 ? `+${deltaForce.toFixed(3)}` : deltaForce.toFixed(3)}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="text-slate-400 text-[10px]">Accepted Mutations</div>
          <div className="text-violet-300 font-bold text-xl mt-1">
            {daughterEvents.length} / {result.epochs}
          </div>
          <div className="text-[10px] text-slate-500">epochs kept daughter</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="text-slate-400 text-[10px]">Final ATP Pool</div>
          <div className="text-cyan-300 font-bold text-xl mt-1">
            {formatSciNumber(result.history[result.history.length - 1]?.pool ?? 0)}
          </div>
          <div className="text-[10px] text-slate-500">after expression cost</div>
        </div>
      </div>

      {/* Charts: Mean Force / ATP Pool & 4 Trait Factor Trajectories */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Force Fitness &amp; ATP Pool (Epochs)
            </h3>
            <span className="text-[10px] font-mono text-slate-400">
              เขียว = Mean Force • ฟ้าประ = ATP Pool
            </span>
          </div>
          <svg
            viewBox="0 0 560 180"
            className="w-full h-44 bg-slate-950/90 border border-slate-800 rounded-xl"
            role="img"
            aria-label="Evolutionary mean force and ATP pool trajectory"
          >
            <polyline
              fill="none"
              stroke="#22d3ee"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              points={poolPoints}
            />
            <polyline
              fill="none"
              stroke="#34d399"
              strokeWidth="2.5"
              points={forcePoints}
            />
          </svg>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-xs font-mono font-bold text-violet-300 uppercase tracking-wider">
            4 Functional Trait Efficiency Factors
          </h3>
          <svg
            viewBox="0 0 560 180"
            className="w-full h-44 bg-slate-950/90 border border-slate-800 rounded-xl"
            role="img"
            aria-label="Four trait factor trajectories across epochs"
          >
            {CIRCUIT_TRAIT_NAMES.map((trait) => {
              const pts = buildLinePoints(
                result.history.map((h) => h.factors[trait]),
                0,
                1.05
              );
              return (
                <polyline
                  key={trait}
                  fill="none"
                  stroke={TRAIT_COLORS[trait]}
                  strokeWidth="2"
                  points={pts}
                />
              );
            })}
          </svg>
          <div className="flex flex-wrap gap-3 text-[10px] font-mono">
            {CIRCUIT_TRAIT_NAMES.map((trait) => (
              <span key={trait} className="flex items-center gap-1.5 text-slate-300">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: TRAIT_COLORS[trait] }}
                />
                {trait}: <strong>{result.finalFactors[trait].toFixed(3)}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Accepted Daughter Epochs Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
        <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
          บันทึกการคัดเลือกที่เก็บสายลูก (Accepted Daughter Epochs: {daughterEvents.length})
        </h3>
        {daughterEvents.length === 0 ? (
          <div className="text-xs font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded-xl p-4 text-center">
            ไม่มีรอบที่สายลูกชนะสายแม่ในพารามิเตอร์นี้ (ลองเพิ่ม Initial Damage หรือ Mutation Rate)
          </div>
        ) : (
          <div className="overflow-x-auto max-h-56 overflow-y-auto">
            <table className="w-full text-[11px] font-mono text-left">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="py-1.5 pr-2">Epoch</th>
                  <th className="py-1.5 px-2">Mut</th>
                  <th className="py-1.5 px-2">Mean Force</th>
                  <th className="py-1.5 px-2">Spikes</th>
                  <th className="py-1.5 px-2">ATP Pool</th>
                  <th className="py-1.5 pl-2">Factors [ATP_S, NAK, NAV, MYO]</th>
                </tr>
              </thead>
              <tbody>
                {daughterEvents.map((h) => (
                  <tr key={h.epoch} className="border-b border-slate-800/60 text-slate-200">
                    <td className="py-1.5 pr-2 font-bold text-violet-300">#{h.epoch}</td>
                    <td className="py-1.5 px-2">{h.mutations}</td>
                    <td className="py-1.5 px-2 text-emerald-300 font-bold">{h.meanForce.toFixed(3)}</td>
                    <td className="py-1.5 px-2">{h.spikes}</td>
                    <td className="py-1.5 px-2 text-cyan-300">{formatSciNumber(h.pool)}</td>
                    <td className="py-1.5 pl-2 text-slate-400">
                      [{CIRCUIT_TRAIT_NAMES.map((t) => h.factors[t].toFixed(2)).join(", ")}]
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Scope Notice */}
      <div className="text-[11px] font-mono text-slate-400 bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-start gap-2">
        <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
        <span>
          โมดูลนี้จำลองตัวแปรประสิทธิภาพเชิงตัวเลขแบบนามธรรม (Abstract Numeric Efficiency Traits)
          เพื่อการศึกษาการทำงานของวงจรป้อนกลับเท่านั้น ไม่ใช้ลำดับนิวคลีโอไทด์/DNA จริง และไม่มีฟังก์ชันสังเคราะห์หรือส่งออกลำดับชีวภาพ
        </span>
      </div>

      {/* Bottom Row: Self-Tests & SHA-256 Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Closed-Loop Self-Tests (ICB_01..ICB_06)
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
                  <span className="text-violet-300 font-bold">{r.id}</span>{" "}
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
              SHA-256 Closed-Loop Audit Ledger
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {INTEGRATED_CIRCUIT_GOVERNANCE.storage} • {ledgerVerify.headHash.slice(0, 10)}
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
