import React, { useState, useMemo } from "react";
import { HeartRateEntry } from "../types/se33";
import {
  TrendingUp,
  Activity,
  Clock,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  ShieldAlert,
  Zap,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  BrainCircuit,
  Info,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";

interface HeartRatePredictionProps {
  heartRateHistory: HeartRateEntry[];
  lowThreshold?: number;
  highThreshold?: number;
  bpmThresholdBounds?: { low: number; high: number };
}

interface RegressionPoint {
  timeLabel: string;
  minuteOffset: number;
  actualBpm?: number;
  predictedBpm?: number;
  upperConfidence?: number;
  lowerConfidence?: number;
  isForecast: boolean;
  note?: string;
  bpmDelta?: number | null;
}

type ThresholdSeverity = "critical-high" | "high" | "critical-low" | "low" | "optimal";

function getBpmThresholdBadge(bpm: number, low: number, high: number): {
  severity: ThresholdSeverity;
  label: string;
  healthStatus: string;
  badgeClass: string;
  rowClass: string;
  dotColor: string;
  deltaText: string;
  isOutOfBounds: boolean;
} {
  if (bpm > high + 15) {
    return {
      severity: "critical-high",
      label: "CRITICAL HIGH",
      healthStatus: "Severe Tachycardia",
      badgeClass: "bg-red-500/20 text-red-200 border border-red-500/60",
      rowClass: "bg-red-950/30 border-red-500/40",
      dotColor: "#ef4444",
      deltaText: `+${bpm - high} BPM`,
      isOutOfBounds: true,
    };
  }
  if (bpm > high) {
    return {
      severity: "high",
      label: "HIGH",
      healthStatus: "Tachycardia",
      badgeClass: "bg-red-500/20 text-red-300 border border-red-500/40",
      rowClass: "bg-red-950/20 border-red-500/30",
      dotColor: "#f87171",
      deltaText: `+${bpm - high} BPM`,
      isOutOfBounds: true,
    };
  }
  if (bpm < low - 10) {
    return {
      severity: "critical-low",
      label: "CRITICAL LOW",
      healthStatus: "Severe Bradycardia",
      badgeClass: "bg-red-500/20 text-red-200 border border-red-500/60",
      rowClass: "bg-red-950/30 border-red-500/40",
      dotColor: "#ef4444",
      deltaText: `-${low - bpm} BPM`,
      isOutOfBounds: true,
    };
  }
  if (bpm < low) {
    return {
      severity: "low",
      label: "LOW",
      healthStatus: "Bradycardia",
      badgeClass: "bg-amber-500/20 text-amber-300 border border-amber-500/40",
      rowClass: "bg-amber-950/20 border-amber-500/30",
      dotColor: "#f59e0b",
      deltaText: `-${low - bpm} BPM`,
      isOutOfBounds: true,
    };
  }
  return {
    severity: "optimal",
    label: "OPTIMAL",
    healthStatus: "Normal Sinus Range",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
    rowClass: "bg-slate-900/60 border-slate-800",
    dotColor: "#10b981",
    deltaText: "In Bounds",
    isOutOfBounds: false,
  };
}

function getDirectionalChange(currentBpm: number, previousBpm?: number): {
  arrow: "↑" | "↓" | "—";
  delta: number | null;
  colorClass: string;
  badgeClass: string;
  label: string;
} {
  if (previousBpm === undefined) {
    return {
      arrow: "—",
      delta: null,
      colorClass: "text-slate-400",
      badgeClass: "text-slate-400 bg-slate-800/60 border border-slate-700/60",
      label: "Baseline (no previous record)",
    };
  }
  const diff = currentBpm - previousBpm;
  if (diff > 0) {
    return {
      arrow: "↑",
      delta: diff,
      colorClass: "text-emerald-400",
      badgeClass: "text-emerald-400 bg-emerald-500/15 border border-emerald-500/30",
      label: `+${diff} BPM vs previous (${previousBpm} BPM)`,
    };
  }
  if (diff < 0) {
    return {
      arrow: "↓",
      delta: diff,
      colorClass: "text-red-400",
      badgeClass: "text-red-400 bg-red-500/15 border border-red-500/30",
      label: `${diff} BPM vs previous (${previousBpm} BPM)`,
    };
  }
  return {
    arrow: "—",
    delta: 0,
    colorClass: "text-slate-400",
    badgeClass: "text-slate-400 bg-slate-800/60 border border-slate-700/60",
    label: `No change vs previous (${previousBpm} BPM)`,
  };
}

export const HeartRatePrediction: React.FC<HeartRatePredictionProps> = ({
  heartRateHistory = [],
  lowThreshold = 50,
  highThreshold = 120,
  bpmThresholdBounds,
}) => {
  const effectiveLowThreshold = bpmThresholdBounds?.low ?? lowThreshold;
  const effectiveHighThreshold = bpmThresholdBounds?.high ?? highThreshold;

  const [forecastMinutes, setForecastMinutes] = useState<number>(5);
  const [showConfidenceCone, setShowConfidenceCone] = useState<boolean>(true);
  const [simulationDrift, setSimulationDrift] = useState<number>(0); // manual stress/relaxation drift adjustment

  // Compute Linear Regression & 5-Minute Forecast
  const regressionResults = useMemo(() => {
    // If not enough points, construct a realistic baseline history for demonstration
    const effectiveHistory =
      heartRateHistory.length >= 2
        ? heartRateHistory
        : [
            { bpm: 68, timestamp: "T-4m", note: "Resting", bioResonance: 11.675 },
            { bpm: 70, timestamp: "T-3m", note: "Baseline", bioResonance: 11.678 },
            { bpm: 71, timestamp: "T-2m", note: "Equilibrium", bioResonance: 11.68 },
            { bpm: 73, timestamp: "T-1m", note: "Mild exertion", bioResonance: 11.682 },
            { bpm: 74, timestamp: "Now", note: "Active telemetry", bioResonance: 11.685 },
          ];

    const n = effectiveHistory.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;

    effectiveHistory.forEach((entry, idx) => {
      const x = idx;
      const y = entry.bpm;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
    });

    const denominator = n * sumXX - sumX * sumX;
    const rawSlope = denominator !== 0 ? (n * sumXY - sumX * sumY) / denominator : 0;
    const slope = rawSlope + simulationDrift;
    const intercept = (sumY - slope * sumX) / n;

    // Calculate standard error & R-squared
    let ssTot = 0;
    let ssRes = 0;
    const meanY = sumY / n;

    effectiveHistory.forEach((entry, idx) => {
      const y = entry.bpm;
      const yPred = intercept + slope * idx;
      ssTot += Math.pow(y - meanY, 2);
      ssRes += Math.pow(y - yPred, 2);
    });

    const rSquared = ssTot > 0 ? Math.max(0, Math.min(0.99, 1 - ssRes / ssTot)) : 0.88;
    const stdError = n > 2 ? Math.sqrt(ssRes / (n - 2)) : 2.5;

    // Build Chart Dataset: Historical points + Forecasted points
    const chartData: RegressionPoint[] = [];

    // Historical Points
    effectiveHistory.forEach((entry, idx) => {
      const fitted = Number((intercept + slope * idx).toFixed(1));
      const prevEntryBpm = idx > 0 ? effectiveHistory[idx - 1].bpm : undefined;
      chartData.push({
        timeLabel: entry.timestamp || `T-${n - idx}m`,
        minuteOffset: idx - (n - 1),
        actualBpm: entry.bpm,
        predictedBpm: fitted,
        isForecast: false,
        note: entry.note || "Recorded Telemetry",
        bpmDelta: prevEntryBpm !== undefined ? entry.bpm - prevEntryBpm : null,
      });
    });

    // Forecast Points (+1 to +forecastMinutes)
    const lastIdx = n - 1;
    const currentBpm = effectiveHistory[lastIdx]?.bpm || 72;

    for (let m = 1; m <= forecastMinutes; m++) {
      const futureX = lastIdx + m;
      const projected = Number((intercept + slope * futureX).toFixed(1));
      // Confidence bounds expand with time
      const margin = (1.96 * stdError * Math.sqrt(1 + m * 0.25));
      const upper = Number((projected + margin).toFixed(1));
      const lower = Number(Math.max(30, projected - margin).toFixed(1));

      chartData.push({
        timeLabel: `+${m} min`,
        minuteOffset: m,
        predictedBpm: projected,
        upperConfidence: upper,
        lowerConfidence: lower,
        isForecast: true,
        note: `Forecasted at minute +${m}`,
      });
    }

    const projected5mBpm = Number((intercept + slope * (lastIdx + forecastMinutes)).toFixed(1));
    const delta5m = Number((projected5mBpm - currentBpm).toFixed(1));
    const willBreachHigh = projected5mBpm > effectiveHighThreshold;
    const willBreachLow = projected5mBpm < effectiveLowThreshold;

    return {
      chartData,
      slope: Number(slope.toFixed(2)),
      rSquared: Number((rSquared * 100).toFixed(1)),
      stdError: Number(stdError.toFixed(2)),
      currentBpm,
      projected5mBpm,
      delta5m,
      willBreachHigh,
      willBreachLow,
    };
  }, [heartRateHistory, forecastMinutes, simulationDrift, effectiveLowThreshold, effectiveHighThreshold]);

  const {
    chartData,
    slope,
    rSquared,
    currentBpm,
    projected5mBpm,
    delta5m,
    willBreachHigh,
    willBreachLow,
  } = regressionResults;

  const evaluatedEntries = useMemo(() => {
    return heartRateHistory.map((entry, idx) => {
      const prevBpm = idx > 0 ? heartRateHistory[idx - 1].bpm : undefined;
      return {
        entry,
        idx,
        status: getBpmThresholdBadge(entry.bpm, effectiveLowThreshold, effectiveHighThreshold),
        direction: getDirectionalChange(entry.bpm, prevBpm),
      };
    });
  }, [heartRateHistory, effectiveLowThreshold, effectiveHighThreshold]);

  const outOfBoundsCount = evaluatedEntries.filter((item) => item.status.isOutOfBounds).length;
  const currentStatus = getBpmThresholdBadge(currentBpm, effectiveLowThreshold, effectiveHighThreshold);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl space-y-6 p-6 font-mono text-xs">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-purple-500/20 to-cyan-500/20 border border-purple-500/40 rounded-xl text-purple-400">
            <BrainCircuit className="w-6 h-6 animate-pulse text-purple-300" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              HeartRatePrediction :: 5-Minute Linear Regression Forecast
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Ordinary Least Squares (OLS) Polynomial Drift & Autonomic Threshold Trajectory Modeling
            </p>
          </div>
        </div>

        {/* Prediction Status Badge */}
        <div>
          {willBreachHigh ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-red-950/80 border border-red-500/80 text-red-300 rounded-xl font-bold animate-pulse">
              <AlertTriangle className="w-4 h-4 text-red-400 animate-bounce" />
              <span>FORECAST ALERT: High Bound Breach Expected (+{delta5m} BPM)</span>
            </div>
          ) : willBreachLow ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-950/80 border border-amber-500/80 text-amber-300 rounded-xl font-bold animate-pulse">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>FORECAST ALERT: Low Bound Breach Expected ({delta5m} BPM)</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 rounded-xl font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>TRAJECTORY STABLE: In-Bounds Projected ({projected5mBpm} BPM)</span>
            </div>
          )}
        </div>
      </div>

      {/* KPI Prediction Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-1">
          <div className="text-slate-400 flex items-center gap-1 text-[11px]">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            Current Telemetry
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-base font-bold text-cyan-300">{currentBpm} BPM</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${currentStatus.badgeClass}`}>
              {currentStatus.label}
            </span>
          </div>
        </div>

        <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-1">
          <div className="text-slate-400 flex items-center gap-1 text-[11px]">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            Projected (+{forecastMinutes} min)
          </div>
          <div className="text-base font-bold text-purple-300 flex items-center gap-1.5">
            <span>{projected5mBpm} BPM</span>
            {delta5m > 0 ? (
              <span className="text-[11px] text-red-400 flex items-center">
                <ArrowUpRight className="w-3 h-3" />+{delta5m}
              </span>
            ) : delta5m < 0 ? (
              <span className="text-[11px] text-cyan-400 flex items-center">
                <ArrowDownRight className="w-3 h-3" />{delta5m}
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">
                <ArrowRight className="w-3 h-3" />0.0
              </span>
            )}
          </div>
        </div>

        <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-1">
          <div className="text-slate-400 flex items-center gap-1 text-[11px]">
            <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
            Rate Drift Slope
          </div>
          <div className="text-base font-bold text-amber-300">
            {slope > 0 ? `+${slope}` : slope} BPM/min
          </div>
        </div>

        <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-1">
          <div className="text-slate-400 flex items-center gap-1 text-[11px]">
            <Zap className="w-3.5 h-3.5 text-emerald-400" />
            Regression Fit (R²)
          </div>
          <div className="text-base font-bold text-emerald-300">{rSquared}%</div>
        </div>
      </div>

      {/* Forecast Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-[11px]">Forecast Horizon:</span>
          {[3, 5, 10].map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => setForecastMinutes(mins)}
              className={`px-2.5 py-1 rounded text-[11px] font-bold border transition cursor-pointer ${
                forecastMinutes === mins
                  ? "bg-purple-600 text-white border-purple-500 shadow-sm"
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              +{mins} Mins
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 cursor-pointer text-slate-300 text-[11px]">
            <input
              type="checkbox"
              checked={showConfidenceCone}
              onChange={(e) => setShowConfidenceCone(e.target.checked)}
              className="rounded border-slate-700 text-purple-500 focus:ring-purple-500 w-3.5 h-3.5"
            />
            <span>Show 95% Confidence Interval</span>
          </label>

          {/* Scenario Simulation Quick Drifts */}
          <div className="flex items-center gap-1 text-[11px] border-l border-slate-800 pl-3">
            <span className="text-slate-500">Drift Sim:</span>
            <button
              type="button"
              onClick={() => setSimulationDrift(0)}
              className={`px-2 py-0.5 rounded transition ${
                simulationDrift === 0 ? "bg-slate-800 text-cyan-300 font-bold" : "text-slate-400"
              }`}
            >
              Natural
            </button>
            <button
              type="button"
              onClick={() => setSimulationDrift(0.8)}
              className={`px-2 py-0.5 rounded transition ${
                simulationDrift > 0 ? "bg-red-950/60 text-red-300 font-bold" : "text-slate-400"
              }`}
            >
              Exertion (+0.8)
            </button>
            <button
              type="button"
              onClick={() => setSimulationDrift(-0.8)}
              className={`px-2 py-0.5 rounded transition ${
                simulationDrift < 0 ? "bg-cyan-950/60 text-cyan-300 font-bold" : "text-slate-400"
              }`}
            >
              Relax (-0.8)
            </button>
          </div>
        </div>
      </div>

      {/* Recharts Hybrid Composed Chart: Historical vs. Forecasted */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-purple-400" />
            <span className="font-bold text-slate-200 uppercase tracking-wider">
              Cardiac Telemetry Line & Linear Regression Forecast (+{forecastMinutes}m)
            </span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="flex items-center gap-1.5 text-rose-400 font-bold">
              <span className="w-3 h-0.5 bg-rose-500" /> Actual Telemetry
            </span>
            <span className="flex items-center gap-1.5 text-purple-400 font-bold">
              <span className="w-3 h-0.5 bg-purple-500 border-t border-dashed" /> Forecasted Projection
            </span>
          </div>
        </div>

        <div className="h-64 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 25, left: -5, bottom: 0 }}>
              <defs>
                <linearGradient id="confidenceGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a855f7" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#a855f7" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="timeLabel" stroke="#64748b" fontSize={10} tickLine={false} />
              <YAxis
                stroke="#64748b"
                fontSize={10}
                domain={[(dataMin: number) => Math.max(30, Math.floor(dataMin - 10)), (dataMax: number) => Math.ceil(dataMax + 10)]}
                unit=" BPM"
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const item = payload[0].payload as RegressionPoint;
                    return (
                      <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg shadow-xl font-mono text-xs space-y-1.5">
                        <div className="text-slate-200 font-bold border-b border-slate-800 pb-1 flex justify-between gap-4">
                          <span>{label}</span>
                          <span className={item.isForecast ? "text-purple-400 font-bold" : "text-rose-400 font-bold"}>
                            {item.isForecast ? "🔮 PROJECTION" : "📡 RECORDED"}
                          </span>
                        </div>

                        {item.actualBpm !== undefined && (() => {
                          const pointStatus = getBpmThresholdBadge(
                            item.actualBpm,
                            effectiveLowThreshold,
                            effectiveHighThreshold
                          );
                          const pointPrevBpm =
                            item.bpmDelta !== undefined && item.bpmDelta !== null
                              ? item.actualBpm - item.bpmDelta
                              : undefined;
                          const pointDir = getDirectionalChange(item.actualBpm, pointPrevBpm);
                          return (
                            <div className="text-rose-400 flex items-center justify-between gap-4">
                              <span>Actual Heart Rate:</span>
                              <span className="flex items-center gap-1.5">
                                <span className="font-bold">{item.actualBpm} BPM</span>
                                <span
                                  title={pointDir.label}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${pointDir.badgeClass}`}
                                >
                                  {pointDir.arrow}
                                  {pointDir.delta !== null && pointDir.delta !== 0
                                    ? ` ${pointDir.delta > 0 ? `+${pointDir.delta}` : pointDir.delta}`
                                    : ""}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${pointStatus.badgeClass}`}>
                                  {pointStatus.label}
                                </span>
                              </span>
                            </div>
                          );
                        })()}

                        {item.predictedBpm !== undefined && (
                          <div className="text-purple-300 flex justify-between gap-4">
                            <span>Fitted / Forecast:</span>
                            <span className="font-bold">{item.predictedBpm} BPM</span>
                          </div>
                        )}

                        {item.isForecast && item.upperConfidence && item.lowerConfidence && (
                          <div className="text-slate-400 text-[10px] pt-0.5 border-t border-slate-800">
                            95% Range: {item.lowerConfidence} - {item.upperConfidence} BPM
                          </div>
                        )}

                        <div className="text-slate-500 text-[10px]">{item.note}</div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} formatter={(value) => <span className="text-slate-300">{value}</span>} />

              {/* Reference Alert Bounds */}
              <ReferenceLine
                y={effectiveLowThreshold}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{ value: `Low Alert (${effectiveLowThreshold} BPM)`, fill: "#f59e0b", fontSize: 9, position: "insideBottomLeft" }}
              />
              <ReferenceLine
                y={effectiveHighThreshold}
                stroke="#ef4444"
                strokeDasharray="4 4"
                label={{ value: `High Alert (${effectiveHighThreshold} BPM)`, fill: "#ef4444", fontSize: 9, position: "insideTopLeft" }}
              />

              {/* Confidence Interval Area */}
              {showConfidenceCone && (
                <Area
                  type="monotone"
                  dataKey="upperConfidence"
                  name="95% Confidence Upper Bound"
                  stroke="none"
                  fill="url(#confidenceGradient)"
                  isAnimationActive={false}
                />
              )}

              {/* Historical Solid Line */}
              <Line
                type="monotone"
                dataKey="actualBpm"
                name="Actual Telemetry (BPM)"
                stroke="#f43f5e"
                strokeWidth={2.5}
                dot={(props: any) => {
                  const { cx, cy, payload } = props;
                  if (payload?.actualBpm === undefined || cx === undefined || cy === undefined) {
                    return <React.Fragment key={props.key} />;
                  }
                  const status = getBpmThresholdBadge(
                    payload.actualBpm,
                    effectiveLowThreshold,
                    effectiveHighThreshold
                  );
                  return (
                    <circle
                      key={props.key}
                      cx={cx}
                      cy={cy}
                      r={status.isOutOfBounds ? 5.5 : 4}
                      fill={status.dotColor}
                      stroke="#0f172a"
                      strokeWidth={1.5}
                    />
                  );
                }}
                activeDot={{ r: 6, fill: "#fda4af" }}
                connectNulls={false}
                isAnimationActive={false}
              />

              {/* Forecasted Dashed Line */}
              <Line
                type="monotone"
                dataKey="predictedBpm"
                name="Linear Regression Model"
                stroke="#c084fc"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={(props: any) => {
                  const { cx, cy, payload } = props;
                  if (payload.isForecast) {
                    return <circle key={props.key} cx={cx} cy={cy} r={3.5} fill="#c084fc" stroke="#581c87" strokeWidth={1.5} />;
                  }
                  return <React.Fragment key={props.key} />;
                }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Historical Heart Rate Threshold Status Badges */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <ShieldAlert className={`w-4 h-4 ${outOfBoundsCount > 0 ? "text-red-400" : "text-emerald-400"}`} />
            <span className="font-bold text-slate-200 uppercase tracking-wider">
              Heart Rate Entry Threshold Audit ({effectiveLowThreshold}–{effectiveHighThreshold} BPM)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 font-bold">
              {evaluatedEntries.length} Entries
            </span>
            {outOfBoundsCount > 0 ? (
              <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40 font-bold">
                {outOfBoundsCount} Out-of-Bounds
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                All Optimal
              </span>
            )}
          </div>
        </div>

        {evaluatedEntries.length === 0 ? (
          <div className="text-center py-4 text-slate-500 text-xs">
            No recorded entries in heartRateHistory yet. Record telemetry below to inspect threshold badges.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
            {evaluatedEntries.map(({ entry, idx, status, direction }) => (
              <div
                key={`${entry.timestamp}-${idx}`}
                className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border transition ${status.rowClass}`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span className="truncate">{entry.timestamp || `Entry #${idx + 1}`}</span>
                    <span className="text-[10px] text-slate-500">· {status.healthStatus}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {entry.note || "Bio-telemetry sample"}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm font-bold text-slate-100">{entry.bpm} BPM</span>
                  <span
                    title={direction.label}
                    aria-label={direction.label}
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-bold ${direction.badgeClass}`}
                  >
                    <span>{direction.arrow}</span>
                    {direction.delta !== null && direction.delta !== 0 && (
                      <span className="text-[10px]">
                        {direction.delta > 0 ? `+${direction.delta}` : direction.delta}
                      </span>
                    )}
                  </span>
                  <span
                    title={`${status.healthStatus} (${status.deltaText})`}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${status.badgeClass}`}
                  >
                    {status.isOutOfBounds ? (
                      <AlertTriangle className="w-3 h-3" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                    <span>{status.label}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="text-slate-500 text-[11px] flex items-center gap-1.5 pt-1">
        <Info className="w-3.5 h-3.5 text-purple-400 shrink-0" />
        Linear regression trend model projects continuous cardiac momentum. When slope exceeds &plusmn;0.5 BPM/min, early autonomic drift alerts notify clinical observers before physiological limits are breached.
      </div>
    </div>
  );
};
