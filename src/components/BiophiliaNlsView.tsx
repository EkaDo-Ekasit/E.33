import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  PlusCircle,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Waves,
} from "lucide-react";
import { toast } from "sonner";
import {
  analyzeNlsEntropy,
  appendBiophiliaEntry,
  BIOPHILIA_NLS_GOVERNANCE,
  BiophiliaExportSummary,
  BiophiliaLedgerEntry,
  buildSampleWaveformPair,
  dbToPoints,
  loadPersistedBiophiliaBundle,
  NLS_FREQUENCY_BANDS,
  NLS_PRESETS,
  NlsEntropyAnalysis,
  NlsPresetId,
  pointsToDb,
  runAllBiophiliaSelfTests,
  savePersistedBiophiliaBundle,
  summarizeBiophiliaForExport,
  verifyBiophiliaLedger,
} from "../utils/biophiliaNlsProcessor";

interface BiophiliaNlsViewProps {
  onSummaryChange?: (summary: BiophiliaExportSummary) => void;
  onEmitBiophiliaFrame?: (
    analysis: NlsEntropyAnalysis,
    ledger: BiophiliaLedgerEntry[]
  ) => void;
  onTriggerKhandhaIntake?: (
    analysis: NlsEntropyAnalysis,
    ledger: BiophiliaLedgerEntry[],
    label: string
  ) => void;
}

export const BiophiliaNlsView: React.FC<BiophiliaNlsViewProps> = ({
  onSummaryChange,
  onEmitBiophiliaFrame,
  onTriggerKhandhaIntake,
}) => {
  const [activePreset, setActivePreset] = useState<NlsPresetId>("MANUAL_EXAMPLE");
  const [signalS, setSignalS] = useState<number[]>(() => [
    ...NLS_PRESETS.MANUAL_EXAMPLE.signalS,
  ]);
  const [signalN, setSignalN] = useState<number[]>(() => [
    ...NLS_PRESETS.MANUAL_EXAMPLE.signalN,
  ]);
  const [dbInput, setDbInput] = useState<number>(130);
  const [ledger, setLedger] = useState<BiophiliaLedgerEntry[]>(
    () => loadPersistedBiophiliaBundle().ledger
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllBiophiliaSelfTests()
  );

  const analysis = useMemo(
    () => analyzeNlsEntropy(signalS, signalN),
    [signalS, signalN]
  );
  const wavePair = useMemo(
    () => buildSampleWaveformPair(signalS, signalN, 72),
    [signalS, signalN]
  );
  const verify = useMemo(() => verifyBiophiliaLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeBiophiliaForExport(analysis, ledger),
    [analysis, ledger]
  );

  useEffect(() => {
    savePersistedBiophiliaBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  const applyPreset = (presetId: NlsPresetId) => {
    const p = NLS_PRESETS[presetId];
    setActivePreset(presetId);
    setSignalS([...p.signalS]);
    setSignalN([...p.signalN]);
  };

  const updateBandValue = (
    channel: "S" | "N",
    idx: number,
    value: number
  ) => {
    const clamped = Math.max(0, Math.min(6.6, Math.round(value * 100) / 100));
    if (channel === "S") {
      setSignalS((prev) => prev.map((v, i) => (i === idx ? clamped : v)));
    } else {
      setSignalN((prev) => prev.map((v, i) => (i === idx ? clamped : v)));
    }
  };

  const handleRunSelfTests = () => {
    const res = runAllBiophiliaSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(
        `Biophilia NLS Self-Tests Passed (${res.passedCount}/${res.totalChecks})`
      );
    } else {
      toast.error(
        `Biophilia NLS Self-Tests Failed (${res.passedCount}/${res.totalChecks})`
      );
    }
  };

  const handleSnapshotToLedger = () => {
    const summaryText = `Snapshot [${activePreset}]: Isoline S=${analysis.isolineS}, N=${analysis.isolineN}, Interval=${analysis.interval}, ${analysis.processCode}, >6.5=${analysis.bandsAboveLimitCount} bands. SIMULATION_ONLY.`;
    const res = appendBiophiliaEntry(ledger, {
      category: "SPECTRAL_SNAPSHOT",
      compensationCode: analysis.compensationCode,
      processCode: analysis.processCode,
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
    toast.success("บันทึกผลสเปกตรัมจำลอง (Append-Only SHA-256)", {
      description: res.reason,
    });
  };

  // SVG Spectral Plot geometry
  const specW = 720;
  const specH = 290;
  const padL = 50;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = specW - padL - padR;
  const plotH = specH - padT - padB;
  const xForIdx = (idx: number) =>
    padL + (idx / (NLS_FREQUENCY_BANDS.length - 1)) * plotW;
  const yForPt = (pt: number) => padT + (1 - Math.max(0, Math.min(7.0, pt)) / 7.0) * plotH;

  const pathS = signalS
    .map((val, i) => `${i === 0 ? "M" : "L"}${xForIdx(i).toFixed(1)},${yForPt(val).toFixed(1)}`)
    .join(" ");
  const pathN = signalN
    .map((val, i) => `${i === 0 ? "M" : "L"}${xForIdx(i).toFixed(1)},${yForPt(val).toFixed(1)}`)
    .join(" ");

  // SVG Phase-Inversion Waveform geometry
  const waveW = 540;
  const waveH = 190;
  const wPadX = 28;
  const wPadY = 20;
  const wPlotW = waveW - wPadX * 2;
  const wPlotH = waveH - wPadY * 2;
  const maxAmp = Math.max(
    0.5,
    ...wavePair.samples.map((s) => Math.max(Math.abs(s.inputWave), Math.abs(s.invertedWave)))
  );
  const wx = (idx: number) => wPadX + (idx / (wavePair.samples.length - 1)) * wPlotW;
  const wy = (val: number) => wPadY + wPlotH / 2 - (val / (maxAmp * 1.15)) * (wPlotH / 2);
  const waveInputPath = wavePair.samples
    .map((s, i) => `${i === 0 ? "M" : "L"}${wx(i).toFixed(1)},${wy(s.inputWave).toFixed(1)}`)
    .join(" ");
  const waveInvPath = wavePair.samples
    .map((s, i) => `${i === 0 ? "M" : "L"}${wx(i).toFixed(1)},${wy(s.invertedWave).toFixed(1)}`)
    .join(" ");

  const convertedPts = dbToPoints(dbInput);

  const statusTone =
    analysis.compensationCode === "COMPENSATED"
      ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
      : analysis.processCode === "ANABOLIC"
        ? "bg-rose-500/15 border-rose-400/40 text-rose-200"
        : "bg-sky-500/15 border-sky-400/40 text-sky-200";

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-rose-500/35 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40">
                {BIOPHILIA_NLS_GOVERNANCE.moduleId}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                SIMULATION_ONLY=TRUE
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-800 text-slate-300 border border-slate-600">
                CLINICAL_VALIDATION=NOT_ESTABLISHED
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                9 BANDS (1.8–8.2 Hz)
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              ระบบจำลองสัญญาณสเปกตรัม NLS และการกลับเฟสคลื่น 180° (BiophiliaNLSProcessor)
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              จำลองเชิงคณิตศาสตร์จากสคริปต์ BiophiliaNLSProcessor (ไม่ใช่เครื่องมือวินิจฉัยหรือการรักษาทางการแพทย์) · แก้ไขเครื่องหมายอ้างอิง <code className="text-amber-300">[5]/[6]</code> ที่ติดท้ายข้อความในโค้ดต้นฉบับให้สะอาดแล้ว
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              Run {selfTestReport.passedCount}/{selfTestReport.totalChecks} Self-Tests
            </button>
            <button
              onClick={() => applyPreset("MANUAL_EXAMPLE")}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Example
            </button>
            <button
              onClick={() => onEmitBiophiliaFrame?.(analysis, ledger)}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <Radio className="w-4 h-4" />
              Emit S.E.33 Frame
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  analysis,
                  ledger,
                  `${analysis.processCode}_GAP_${analysis.interval}`
                )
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
        <div className="bg-slate-900/80 border border-rose-500/30 rounded-xl p-3">
          <div className="text-slate-400">ISOLINE_S (RED)</div>
          <div className="text-lg font-bold text-rose-400 mt-1">
            {analysis.isolineS.toFixed(3)} pts
          </div>
        </div>
        <div className="bg-slate-900/80 border border-sky-500/30 rounded-xl p-3">
          <div className="text-slate-400">ISOLINE_N (BLUE)</div>
          <div className="text-lg font-bold text-sky-400 mt-1">
            {analysis.isolineN.toFixed(3)} pts
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">INTERVAL |N - S|</div>
          <div className="text-lg font-bold text-amber-300 mt-1">
            {analysis.interval.toFixed(3)} pts
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">THRESHOLD</div>
          <div className="text-lg font-bold text-slate-200 mt-1">
            &lt; {BIOPHILIA_NLS_GOVERNANCE.compensationThresholdPts} pts
          </div>
        </div>
        <div className={`rounded-xl p-3 border ${statusTone}`}>
          <div className="opacity-75">COMPENSATION</div>
          <div className="text-sm font-bold mt-1.5">
            {analysis.compensationCode}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">BANDS &gt; 6.5 PTS</div>
          <div
            className={`text-lg font-bold mt-1 ${
              analysis.bandsAboveLimitCount > 0 ? "text-rose-400" : "text-emerald-300"
            }`}
          >
            {analysis.bandsAboveLimitCount} / 9
          </div>
        </div>
      </div>

      {/* Analysis Result Banner */}
      <div className={`rounded-xl border px-4 py-3 text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${statusTone}`}>
        <div>
          <span className="font-mono text-xs opacity-80 block">
            ผลการวิเคราะห์จำลอง (Entropy Analysis — SIMULATION ONLY)
          </span>
          <span className="font-bold">{analysis.status}</span>
          <span className="mx-2 opacity-60">|</span>
          <span>{analysis.processType}</span>
        </div>
        <button
          onClick={handleSnapshotToLedger}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-950/70 hover:bg-slate-950 text-slate-100 border border-white/20 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          บันทึก Snapshot
        </button>
      </div>

      {/* Spectral Graph + Presets/Converter */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <Activity className="w-4 h-4" /> กราฟสเปกตรัม S (Red) เทียบ N (Blue) ย่าน 1.8 – 8.2 Hz
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(NLS_PRESETS) as NlsPresetId[]).map((pid) => (
                <button
                  key={pid}
                  onClick={() => applyPreset(pid)}
                  className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer transition ${
                    activePreset === pid
                      ? "bg-cyan-500/25 text-cyan-200 border-cyan-400/60"
                      : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {pid}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-2 overflow-x-auto">
            <svg
              viewBox={`0 0 ${specW} ${specH}`}
              className="w-full min-w-[600px] h-auto"
              role="img"
              aria-label="NLS Spectral Graph Signal S Red vs Signal N Blue"
            >
              {/* Horizontal grid lines */}
              {[0, 1, 2, 3, 4, 5, 6, 7].map((tick) => (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={yForPt(tick)}
                    x2={specW - padR}
                    y2={yForPt(tick)}
                    stroke="#1e293b"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 8}
                    y={yForPt(tick) + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fill="#94a3b8"
                    fontFamily="monospace"
                  >
                    {tick.toFixed(1)}
                  </text>
                </g>
              ))}

              {/* Vertical grid lines & Hz ticks */}
              {NLS_FREQUENCY_BANDS.map((band, idx) => (
                <g key={band.freqHz}>
                  <line
                    x1={xForIdx(idx)}
                    y1={padT}
                    x2={xForIdx(idx)}
                    y2={specH - padB}
                    stroke="#1e293b"
                    strokeDasharray="2 4"
                  />
                  <text
                    x={xForIdx(idx)}
                    y={specH - padB + 16}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#cbd5e1"
                    fontFamily="monospace"
                  >
                    {band.freqHz.toFixed(1)} Hz
                  </text>
                </g>
              ))}

              {/* Isoline S & N reference lines */}
              <line
                x1={padL}
                y1={yForPt(analysis.isolineS)}
                x2={specW - padR}
                y2={yForPt(analysis.isolineS)}
                stroke="#f87171"
                strokeOpacity={0.4}
                strokeDasharray="4 4"
              />
              <line
                x1={padL}
                y1={yForPt(analysis.isolineN)}
                x2={specW - padR}
                y2={yForPt(analysis.isolineN)}
                stroke="#60a5fa"
                strokeOpacity={0.4}
                strokeDasharray="4 4"
              />

              {/* Non-functional Limit (6.5 points) */}
              <line
                x1={padL}
                y1={yForPt(6.5)}
                x2={specW - padR}
                y2={yForPt(6.5)}
                stroke="#94a3b8"
                strokeWidth={1.3}
                strokeDasharray="6 4"
              />
              <text
                x={specW - padR - 4}
                y={yForPt(6.5) - 5}
                textAnchor="end"
                fontSize="9.5"
                fill="#cbd5e1"
                fontFamily="monospace"
              >
                Non-functional Limit (6.5 pts)
              </text>

              {/* Signal S (Red) */}
              <path
                d={pathS}
                fill="none"
                stroke="#ef4444"
                strokeWidth={2.4}
                strokeLinejoin="round"
              />
              {signalS.map((val, i) => (
                <circle
                  key={`s-${i}`}
                  cx={xForIdx(i)}
                  cy={yForPt(val)}
                  r={4.2}
                  fill="#ef4444"
                  stroke="#020617"
                  strokeWidth={1.2}
                >
                  <title>{`${NLS_FREQUENCY_BANDS[i].freqHz} Hz — S: ${val.toFixed(2)} pts (${NLS_FREQUENCY_BANDS[i].label})`}</title>
                </circle>
              ))}

              {/* Signal N (Blue) */}
              <path
                d={pathN}
                fill="none"
                stroke="#3b82f6"
                strokeWidth={2.4}
                strokeLinejoin="round"
              />
              {signalN.map((val, i) => (
                <rect
                  key={`n-${i}`}
                  x={xForIdx(i) - 3.8}
                  y={yForPt(val) - 3.8}
                  width={7.6}
                  height={7.6}
                  fill="#3b82f6"
                  stroke="#020617"
                  strokeWidth={1.2}
                >
                  <title>{`${NLS_FREQUENCY_BANDS[i].freqHz} Hz — N: ${val.toFixed(2)} pts (${NLS_FREQUENCY_BANDS[i].label})`}</title>
                </rect>
              ))}

              {/* Axis labels */}
              <text
                x={specW / 2}
                y={specH - 6}
                textAnchor="middle"
                fontSize="10.5"
                fill="#94a3b8"
                fontFamily="monospace"
              >
                Frequency Band (Hz)
              </text>
            </svg>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-full bg-red-500" /> Signal S (Input / Red Line)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 bg-blue-500" /> Signal N (Output / Blue Line)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-5 border-t-2 border-dashed border-slate-400" /> Non-functional Limit (6.5 pts)
            </span>
          </div>
        </div>

        {/* dB <-> Points Converter + 180° Phase Inversion */}
        <div className="space-y-4">
          <div className="bg-slate-900/80 border border-amber-500/30 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-amber-300 flex items-center gap-2">
              <Sliders className="w-4 h-4" /> ตัวแปลง Noise Rate (dB ↔ Points)
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              points = (dB / 260.0) × 6.6
            </p>
            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-300">Noise Rate: {dbInput} dB</span>
                <span className="text-amber-300 font-bold">
                  {convertedPts.toFixed(3)} / 6.6 pts
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={260}
                step={1}
                value={dbInput}
                onChange={(e) => setDbInput(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>0 dB (0.0)</span>
                <span>130 dB (3.3)</span>
                <span>256 dB ({dbToPoints(256).toFixed(2)})</span>
                <span>260 dB (6.6)</span>
              </div>
              <div className="text-[11px] text-slate-400 pt-1">
                Reverse check: {convertedPts.toFixed(3)} pts ≈{" "}
                {pointsToDb(convertedPts).toFixed(1)} dB
              </div>
            </div>
          </div>

          <div className="bg-slate-900/80 border border-cyan-500/30 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <Waves className="w-4 h-4" /> การกลับเฟสคลื่น 180° (Math Inversion)
            </h3>
            <p className="text-[11px] text-slate-400">
              แสดงฟังก์ชัน <code className="text-cyan-300">-1.0 × wave</code> เชิงคณิตศาสตร์เท่านั้น (ไม่ใช่คลื่นบำบัดจริง)
            </p>
            <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2">
              <svg
                viewBox={`0 0 ${waveW} ${waveH}`}
                className="w-full h-auto"
                role="img"
                aria-label="180-degree phase-inverted waveform cancellation preview"
              >
                <line
                  x1={wPadX}
                  y1={waveH / 2}
                  x2={waveW - wPadX}
                  y2={waveH / 2}
                  stroke="#334155"
                  strokeDasharray="4 4"
                />
                <path
                  d={waveInputPath}
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth={2}
                />
                <path
                  d={waveInvPath}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                />
              </svg>
            </div>
            <div className="flex justify-between text-[11px] font-mono text-slate-300">
              <span className="text-rose-300">— Input Wave</span>
              <span className="text-cyan-300">--- Inverted 180°</span>
              <span className="text-emerald-300">
                Sum Max: {wavePair.maxResidual.toFixed(3)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Band Sliders & Audit Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> ปรับค่าจำลองรายย่านความถี่ (1.8 – 8.2 Hz)
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {NLS_PRESETS[activePreset].label}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono">
                  <th className="py-2 pr-2">HZ</th>
                  <th className="py-2 pr-2">เนื้อเยื่อ / ระบบอ้างอิง</th>
                  <th className="py-2 pr-2 w-32 text-rose-300">S (Red)</th>
                  <th className="py-2 pr-2 w-32 text-sky-300">N (Blue)</th>
                  <th className="py-2 text-right">N - S</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {analysis.bandDeltas.map((row, idx) => (
                  <tr
                    key={row.freqHz}
                    className={row.aboveLimit ? "bg-rose-950/20" : undefined}
                  >
                    <td className="py-2 pr-2 font-mono font-bold text-cyan-300 whitespace-nowrap">
                      {row.freqHz.toFixed(1)}
                    </td>
                    <td className="py-2 pr-2 text-slate-200">{row.label}</td>
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-1.5 font-mono">
                        <input
                          type="range"
                          min={0}
                          max={6.6}
                          step={0.1}
                          value={signalS[idx]}
                          onChange={(e) =>
                            updateBandValue("S", idx, Number(e.target.value))
                          }
                          className="w-16 accent-red-500"
                        />
                        <span className="w-8 text-rose-300">
                          {signalS[idx].toFixed(1)}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-1.5 font-mono">
                        <input
                          type="range"
                          min={0}
                          max={6.6}
                          step={0.1}
                          value={signalN[idx]}
                          onChange={(e) =>
                            updateBandValue("N", idx, Number(e.target.value))
                          }
                          className="w-16 accent-blue-500"
                        />
                        <span className="w-8 text-sky-300">
                          {signalN[idx].toFixed(1)}
                        </span>
                      </div>
                    </td>
                    <td
                      className={`py-2 text-right font-mono font-bold whitespace-nowrap ${
                        row.aboveLimit
                          ? "text-rose-400"
                          : row.delta > 0
                            ? "text-amber-300"
                            : "text-emerald-300"
                      }`}
                    >
                      {row.delta >= 0 ? `+${row.delta.toFixed(2)}` : row.delta.toFixed(2)}
                    </td>
                  </tr>
                ))}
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

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {ledger.map((item) => (
              <div
                key={item.seq}
                className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 text-xs font-mono space-y-1"
              >
                <div className="flex items-center justify-between text-amber-300">
                  <span>
                    #{item.seq} [{item.processCode}]
                  </span>
                  <span className="text-slate-500">
                    {item.recordedAtUtc.slice(0, 19)}Z
                  </span>
                </div>
                <div className="text-slate-200 font-sans">{item.summary}</div>
                <div className="text-[10px] text-slate-500 break-all">
                  SHA-256: {item.hash}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
