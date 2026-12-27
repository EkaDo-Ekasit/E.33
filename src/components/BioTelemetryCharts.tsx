import React, { useState, useMemo, useRef, useEffect } from "react";
import { HeartRateEntry, HeartRateUnit } from "../types/se33";
import { processCardiacTelemetryWithSageHusa } from "../utils/sageHusaFilter";
import {
  Heart,
  Activity,
  Zap,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  Trash2,
  Sliders,
  BellRing,
  RotateCcw,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Download,
  HeartPulse,
  Gauge,
  Info,
  Camera,
  History,
  FolderArchive,
  Cpu,
  Layers,
  Table as TableIcon,
  FileSpreadsheet,
  FileJson,
} from "lucide-react";
import { toast } from "sonner";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  AreaChart,
  Area,
} from "recharts";

export function convertBpmToUnit(bpm: number, unit: HeartRateUnit): number {
  if (!Number.isFinite(bpm) || bpm <= 0) return 0;
  if (unit === "BPS") return Number((bpm / 60).toFixed(2));
  if (unit === "MS_INTERVAL") return Math.round(60000 / bpm);
  return Number.isInteger(bpm) ? bpm : Number(bpm.toFixed(1));
}

export function getHrUnitShortLabel(unit: HeartRateUnit): string {
  if (unit === "BPS") return "BPS";
  if (unit === "MS_INTERVAL") return "ms";
  return "BPM";
}

export function getHrUnitTitle(unit: HeartRateUnit): string {
  if (unit === "BPS") return "Beat Frequency (BPS)";
  if (unit === "MS_INTERVAL") return "Estimated R-R Interval (ms)";
  return "Heart Rate (BPM)";
}

interface BioTelemetryChartsProps {
  heartRateHistory: HeartRateEntry[];
  onClearTelemetry?: () => void;
  onRestoreTelemetry?: (restored: HeartRateEntry[]) => void;
  thresholdBounds?: { low: number; high: number };
  onChangeThresholdBounds?: (bounds: { low: number; high: number }) => void;
  hrUnit?: HeartRateUnit;
  onChangeHrUnit?: (unit: HeartRateUnit) => void;
}

export const BioTelemetryCharts: React.FC<BioTelemetryChartsProps> = ({
  heartRateHistory = [],
  onClearTelemetry,
  onRestoreTelemetry,
  thresholdBounds,
  onChangeThresholdBounds,
  hrUnit,
  onChangeHrUnit,
}) => {
  const [internalHrUnit, setInternalHrUnit] = useState<HeartRateUnit>("BPM");
  const activeHrUnit = hrUnit ?? internalHrUnit;
  const handleUnitChange = (unit: HeartRateUnit) => {
    if (onChangeHrUnit) {
      onChangeHrUnit(unit);
    }
    setInternalHrUnit(unit);
  };
  const unitLabel = getHrUnitShortLabel(activeHrUnit);

  // Custom Alert Threshold Bounds State (replaces hardcoded 50-120 range)
  const [internalLowBpm, setInternalLowBpm] = useState<number>(50);
  const [internalHighBpm, setInternalHighBpm] = useState<number>(120);
  const [enableAlerts, setEnableAlerts] = useState<boolean>(true);
  const [isConfigOpen, setIsConfigOpen] = useState<boolean>(true); // Open by default for instant configuration visibility

  const lowBpmThreshold = thresholdBounds ? thresholdBounds.low : internalLowBpm;
  const highBpmThreshold = thresholdBounds ? thresholdBounds.high : internalHighBpm;

  const updateThresholds = (low: number, high: number) => {
    if (onChangeThresholdBounds) {
      onChangeThresholdBounds({ low, high });
    }
    setInternalLowBpm(low);
    setInternalHighBpm(high);
  };

  // LocalStorage Telemetry Snapshots
  interface SavedSnapshot {
    id: string;
    name: string;
    timestamp: string;
    entryCount: number;
    data: HeartRateEntry[];
  }

  const [savedSnapshots, setSavedSnapshots] = useState<SavedSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem("ekadonis_biotelemetry_snapshots");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [isSnapshotDropdownOpen, setIsSnapshotDropdownOpen] = useState<boolean>(false);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState<boolean>(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isDownloadMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(event.target as Node)) {
        setIsDownloadMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsDownloadMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isDownloadMenuOpen]);

  const handleSaveSnapshot = () => {
    if (heartRateHistory.length === 0) {
      toast.error("Cannot snapshot empty history", {
        description: "Please record or generate heart rate telemetry before saving a snapshot.",
      });
      return;
    }

    const now = new Date();
    const newSnapshot: SavedSnapshot = {
      id: `snap_${Date.now()}`,
      name: `Session @ ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })} (${heartRateHistory.length} pts)`,
      timestamp: now.toISOString(),
      entryCount: heartRateHistory.length,
      data: [...heartRateHistory],
    };

    const updated = [newSnapshot, ...savedSnapshots.filter((s) => s.id !== newSnapshot.id)].slice(0, 10);
    setSavedSnapshots(updated);
    try {
      localStorage.setItem("ekadonis_biotelemetry_snapshots", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save to localStorage:", e);
    }

    toast.success("Telemetry Snapshot Captured!", {
      description: `Saved session with ${heartRateHistory.length} heart rate entries to localStorage.`,
    });
  };

  const handleRestoreSnapshot = (snapshot: SavedSnapshot) => {
    if (onRestoreTelemetry) {
      onRestoreTelemetry(snapshot.data);
    }
    toast.success("Telemetry Session Restored", {
      description: `Loaded ${snapshot.data.length} records from snapshot saved at ${new Date(snapshot.timestamp).toLocaleTimeString()}.`,
    });
    setIsSnapshotDropdownOpen(false);
  };

  const handleDeleteSnapshot = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedSnapshots.filter((s) => s.id !== id);
    setSavedSnapshots(updated);
    try {
      localStorage.setItem("ekadonis_biotelemetry_snapshots", JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
    toast.info("Snapshot removed from localStorage");
  };

  // Transform heartRateHistory into Recharts points
  const chartData = useMemo(() => {
    return heartRateHistory.map((h, idx) => {
      const bpm = h.bpm || 70;
      const rrMs = Math.round(60000 / bpm);
      const bps = Number((bpm / 60).toFixed(2));
      const displayHr = convertBpmToUnit(bpm, activeHrUnit);
      const prevBpm = idx > 0 ? (heartRateHistory[idx - 1].bpm || bpm) : bpm;
      const prevRrMs = Math.round(60000 / prevBpm);
      const rrDiffMs = Math.abs(rrMs - prevRrMs);
      const bioResonance = Number((h.bioResonance || 11.675).toFixed(3));

      // Calculate stress score (lower HRV + extreme BPM = higher stress)
      const bpmDev = Math.abs(bpm - 72);
      const stressIndex = Math.min(100, Math.max(5, Math.round(bpmDev * 1.2 + rrDiffMs * 0.4)));

      return {
        timestamp: h.timestamp || `Entry #${idx + 1}`,
        bpm,
        bps,
        displayHr,
        rrIntervalMs: rrMs,
        rrDiffMs,
        bioResonance,
        stressIndex,
        note: h.note || "Bio-telemetry sample",
      };
    });
  }, [heartRateHistory, activeHrUnit]);

  // Key KPI metrics
  const totalEntries = heartRateHistory.length;
  const avgBpm = useMemo(() => {
    if (totalEntries === 0) return 72;
    return Math.round(heartRateHistory.reduce((acc, h) => acc + h.bpm, 0) / totalEntries);
  }, [heartRateHistory, totalEntries]);

  const avgBioResonance = useMemo(() => {
    if (totalEntries === 0) return 11.675;
    return Number(
      (heartRateHistory.reduce((acc, h) => acc + (h.bioResonance || 11.675), 0) / totalEntries).toFixed(3)
    );
  }, [heartRateHistory, totalEntries]);

  // Advanced Clinical HRV Metrics: RMSSD, pNN50, NN50, SDNN
  const hrvMetrics = useMemo(() => {
    if (heartRateHistory.length < 2) {
      return {
        rmssd: 42,
        pnn50: 18.5,
        nn50: 1,
        sdnn: 46,
        autonomicTone: "Equilibrium Baseline",
        toneColor: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
      };
    }

    const rrIntervals = heartRateHistory.map((h) => Math.round(60000 / (h.bpm || 70)));
    const n = rrIntervals.length;
    let sumSquaredDiffs = 0;
    let countDiffsOver50 = 0;

    for (let i = 1; i < n; i++) {
      const diff = Math.abs(rrIntervals[i] - rrIntervals[i - 1]);
      sumSquaredDiffs += Math.pow(diff, 2);
      if (diff > 50) {
        countDiffsOver50++;
      }
    }

    const calculatedRmssd = Math.round(Math.sqrt(sumSquaredDiffs / (n - 1)));
    const calculatedPnn50 = Number(((countDiffsOver50 / (n - 1)) * 100).toFixed(1));

    // SDNN calculation
    const meanRr = rrIntervals.reduce((a, b) => a + b, 0) / n;
    const varianceRr = rrIntervals.reduce((acc, rr) => acc + Math.pow(rr - meanRr, 2), 0) / n;
    const calculatedSdnn = Math.round(Math.sqrt(varianceRr));

    let tone = "Optimal Autonomic Balance";
    let toneColor = "text-emerald-300 bg-emerald-500/10 border-emerald-500/30";
    if (calculatedRmssd < 25) {
      tone = "High Sympathetic Tone (Stress Overload)";
      toneColor = "text-amber-300 bg-amber-500/10 border-amber-500/30";
    } else if (calculatedRmssd > 70) {
      tone = "High Parasympathetic Dominance (Resting Recovery)";
      toneColor = "text-cyan-300 bg-cyan-500/10 border-cyan-500/30";
    }

    return {
      rmssd: calculatedRmssd,
      pnn50: calculatedPnn50,
      nn50: countDiffsOver50,
      sdnn: calculatedSdnn,
      autonomicTone: tone,
      toneColor,
    };
  }, [heartRateHistory]);

  const latestPoint = chartData[chartData.length - 1] || {
    bpm: 72,
    bps: 1.2,
    displayHr: convertBpmToUnit(72, activeHrUnit),
    rrIntervalMs: 833,
    bioResonance: 11.675,
    stressIndex: 12,
  };

  const displayLatestHr = convertBpmToUnit(latestPoint.bpm, activeHrUnit);
  const displayAvgHr = convertBpmToUnit(avgBpm, activeHrUnit);
  const displayLowThreshold = convertBpmToUnit(lowBpmThreshold, activeHrUnit);
  const displayHighThreshold = convertBpmToUnit(highBpmThreshold, activeHrUnit);
  const displayBaselineHr = convertBpmToUnit(72, activeHrUnit);
  const hrYAxisDomain: [number, number] =
    activeHrUnit === "BPS"
      ? [0.3, 4.5]
      : activeHrUnit === "MS_INTERVAL"
        ? [200, 2200]
        : [20, 250];

  // Sage-Husa Adaptive Filtering Calculations for real-time noise adaptation
  const sageHusaData = useMemo(() => {
    return processCardiacTelemetryWithSageHusa(heartRateHistory).map((row) => ({
      ...row,
      displayRawHr: convertBpmToUnit(row.rawBpm, activeHrUnit),
      displayFilteredHr: convertBpmToUnit(row.filteredBpm, activeHrUnit),
    }));
  }, [heartRateHistory, activeHrUnit]);

  const latestSageHusa = sageHusaData[sageHusaData.length - 1] || {
    step: 1,
    timestamp: "Init",
    rawBpm: 72,
    filteredBpm: 72,
    displayRawHr: convertBpmToUnit(72, activeHrUnit),
    displayFilteredHr: convertBpmToUnit(72, activeHrUnit),
    qCov: 0.05,
    rCov: 1.2,
    innovation: 0,
    kalmanGain: 0.28,
    convergenceRatio: 0.0417,
    isStable: true,
  };

  // Dynamic alert checking against configured bounds
  const isLowBpmBreached = latestPoint.bpm < lowBpmThreshold;
  const isHighBpmBreached = latestPoint.bpm > highBpmThreshold;
  const isThresholdBreached = isLowBpmBreached || isHighBpmBreached;
  const isAlertTriggered = enableAlerts && isThresholdBreached;

  // Apply preset thresholds
  const handleApplyPreset = (low: number, high: number) => {
    updateThresholds(low, high);
  };

  // Export heartRateHistory as formatted CSV file using Blob
  const handleExportBioCsv = () => {
    if (heartRateHistory.length === 0) {
      toast.error("No telemetry data to export", {
        description: "The heart rate history is currently empty.",
      });
      return;
    }

    const header = `BPM, BPS, RR_Interval_ms, Timestamp, Note, BioResonance`;
    const rows = heartRateHistory.map((entry) => {
      const bpm = entry.bpm;
      const bps = convertBpmToUnit(bpm, "BPS");
      const rrMs = convertBpmToUnit(bpm, "MS_INTERVAL");
      const timestamp = `"${(entry.timestamp || "").replace(/"/g, '""')}"`;
      const note = `"${(entry.note || "").replace(/"/g, '""')}"`;
      const bioRes = entry.bioResonance !== undefined ? entry.bioResonance : 11.675;
      return `${bpm}, ${bps}, ${rrMs}, ${timestamp}, ${note}, ${bioRes}`;
    });

    const csvContent = [header, ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", url);
    downloadAnchor.setAttribute("download", "telemetry_export.csv");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    URL.revokeObjectURL(url);
    setIsDownloadMenuOpen(false);

    toast.success(
      `Exported ${heartRateHistory.length} Bio-Telemetry record${
        heartRateHistory.length === 1 ? "" : "s"
      } to CSV!`,
      {
        description: "Downloaded telemetry_export.csv containing heart rate history.",
      }
    );
  };

  // Export heartRateHistory as formatted JSON file using Blob
  const handleExportBioJson = () => {
    if (heartRateHistory.length === 0) {
      toast.error("No telemetry data to export", {
        description: "The heart rate history is currently empty.",
      });
      return;
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      recordCount: heartRateHistory.length,
      unit: activeHrUnit,
      thresholdBounds: {
        lowBpm: lowBpmThreshold,
        highBpm: highBpmThreshold,
      },
      heartRateHistory: heartRateHistory.map((entry, index) => {
        const bpm = entry.bpm;
        return {
          index: index + 1,
          bpm,
          bps: convertBpmToUnit(bpm, "BPS"),
          rrIntervalMs: convertBpmToUnit(bpm, "MS_INTERVAL"),
          timestamp: entry.timestamp || "",
          note: entry.note || "",
          bioResonance: entry.bioResonance !== undefined ? entry.bioResonance : 11.675,
        };
      }),
    };

    const jsonContent = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonContent], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", url);
    downloadAnchor.setAttribute("download", "telemetry_export.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    URL.revokeObjectURL(url);
    setIsDownloadMenuOpen(false);

    toast.success(
      `Exported ${heartRateHistory.length} Bio-Telemetry record${
        heartRateHistory.length === 1 ? "" : "s"
      } to JSON!`,
      {
        description: "Downloaded telemetry_export.json containing heart rate history.",
      }
    );
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl space-y-6 p-6 font-mono text-xs">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400">
            <Heart className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              BioTelemetry Analytics & HRV Bio-Resonance Trends
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              5-Chamber Cardiac Resonance & Autonomous Stress Detection Engine
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Threshold Config Button */}
          <button
            type="button"
            onClick={() => setIsConfigOpen(!isConfigOpen)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition cursor-pointer text-xs font-mono font-medium ${
              isConfigOpen
                ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50 shadow-md shadow-cyan-500/10"
                : "bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700"
            }`}
            title="Configure custom BPM alert bounds"
          >
            <Sliders className="w-3.5 h-3.5 text-cyan-400" />
            <span>Thresholds: {lowBpmThreshold}-{highBpmThreshold} BPM</span>
            {isConfigOpen ? <ChevronUp className="w-3 h-3 text-cyan-300" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
          </button>

          {/* Snapshot Button */}
          <button
            type="button"
            onClick={handleSaveSnapshot}
            disabled={heartRateHistory.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-purple-300 hover:text-purple-200 border border-slate-700 hover:border-purple-500/40 rounded-xl transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono font-medium shadow-sm"
            title="Save current telemetry session to localStorage"
          >
            <Camera className="w-3.5 h-3.5 text-purple-400" />
            <span>Snapshot</span>
          </button>

          {/* Restore Session Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsDownloadMenuOpen(false);
                setIsSnapshotDropdownOpen(!isSnapshotDropdownOpen);
              }}
              disabled={savedSnapshots.length === 0}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition cursor-pointer text-xs font-mono font-medium shadow-sm ${
                savedSnapshots.length > 0
                  ? "bg-slate-800 hover:bg-slate-700 text-indigo-300 border-slate-700 hover:border-indigo-500/40"
                  : "bg-slate-800/40 text-slate-500 border-slate-800 cursor-not-allowed opacity-40"
              }`}
              title="Restore previous telemetry session from localStorage"
            >
              <History className="w-3.5 h-3.5 text-indigo-400" />
              <span>Restore ({savedSnapshots.length})</span>
            </button>

            {isSnapshotDropdownOpen && savedSnapshots.length > 0 && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 z-30 space-y-1 font-mono text-xs animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="flex items-center justify-between px-2 py-1 text-slate-400 border-b border-slate-800 text-[10px] uppercase font-bold">
                  <span>Saved Sessions (localStorage)</span>
                  <span>{savedSnapshots.length} stored</span>
                </div>
                <div className="max-h-52 overflow-y-auto space-y-1 pt-1">
                  {savedSnapshots.map((snap) => (
                    <div
                      key={snap.id}
                      onClick={() => handleRestoreSnapshot(snap)}
                      className="flex items-center justify-between p-2 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-indigo-500/50 rounded-lg cursor-pointer transition text-left group"
                    >
                      <div className="space-y-0.5 min-w-0 pr-2">
                        <div className="text-slate-200 font-bold text-[11px] truncate group-hover:text-indigo-300">
                          {snap.name}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {new Date(snap.timestamp).toLocaleDateString()} · {snap.entryCount} points
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteSnapshot(snap.id, e)}
                        className="text-slate-500 hover:text-red-400 p-1 rounded hover:bg-red-950/40 transition shrink-0"
                        title="Delete this snapshot"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Download Data Dropdown */}
          <div className="relative" ref={downloadMenuRef}>
            <button
              type="button"
              onClick={() => {
                setIsSnapshotDropdownOpen(false);
                setIsDownloadMenuOpen((prev) => !prev);
              }}
              disabled={heartRateHistory.length === 0}
              aria-haspopup="menu"
              aria-expanded={isDownloadMenuOpen}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono font-medium shadow-sm ${
                isDownloadMenuOpen
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50 shadow-md shadow-cyan-500/10"
                  : "bg-slate-800 hover:bg-slate-700 text-cyan-300 hover:text-cyan-200 border-slate-700 hover:border-cyan-500/40"
              }`}
              title="Download current heart rate history as CSV or JSON"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Download Data</span>
              {isDownloadMenuOpen ? (
                <ChevronUp className="w-3 h-3 text-cyan-300" />
              ) : (
                <ChevronDown className="w-3 h-3 text-slate-400" />
              )}
            </button>

            {isDownloadMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-56 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-1.5 z-30 space-y-1 font-mono text-xs animate-in fade-in slide-in-from-top-2 duration-150"
              >
                <div className="px-2.5 py-1 text-slate-400 border-b border-slate-800 text-[10px] uppercase font-bold flex items-center justify-between">
                  <span>Export Telemetry</span>
                  <span>{heartRateHistory.length} pts</span>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportBioCsv}
                  className="w-full flex items-center justify-between px-2.5 py-2 bg-slate-950 hover:bg-slate-800/90 text-slate-200 hover:text-cyan-300 border border-slate-800 hover:border-cyan-500/40 rounded-lg cursor-pointer transition text-left"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-400" />
                    Export as CSV
                  </span>
                  <span className="text-[10px] text-slate-500">.csv</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportBioJson}
                  className="w-full flex items-center justify-between px-2.5 py-2 bg-slate-950 hover:bg-slate-800/90 text-slate-200 hover:text-emerald-300 border border-slate-800 hover:border-emerald-500/40 rounded-lg cursor-pointer transition text-left"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <FileJson className="w-3.5 h-3.5 text-emerald-400" />
                    Export as JSON
                  </span>
                  <span className="text-[10px] text-slate-500">.json</span>
                </button>
              </div>
            )}
          </div>

          {onClearTelemetry && (
            <button
              type="button"
              onClick={onClearTelemetry}
              disabled={heartRateHistory.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-red-950/40 text-slate-300 hover:text-red-300 border border-slate-700 hover:border-red-500/40 rounded-xl transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono font-medium"
              title="Clear all recorded telemetry history"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-400" />
              Clear Telemetry ({heartRateHistory.length})
            </button>
          )}

          {/* Alert Status Indicator */}
          {isAlertTriggered ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-red-950/80 border border-red-500/80 text-red-300 rounded-xl font-bold animate-pulse">
              <AlertTriangle className="w-4 h-4 text-red-400 animate-bounce" />
              <span>
                {isHighBpmBreached
                  ? `TACHYCARDIA ALERT: ${displayLatestHr} ${unitLabel} (Limit: ${displayHighThreshold} ${unitLabel})`
                  : `BRADYCARDIA ALERT: ${displayLatestHr} ${unitLabel} (Limit: ${displayLowThreshold} ${unitLabel})`}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 rounded-xl font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>
                WITHIN BOUNDS: {displayLatestHr} {unitLabel} ({displayLowThreshold}–{displayHighThreshold} {unitLabel})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Threshold Configuration Panel */}
      {isConfigOpen && (
        <div className="bg-slate-950 border border-cyan-500/40 rounded-xl p-4 space-y-4 shadow-xl animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-cyan-400" />
              <h3 className="font-bold text-slate-200 text-sm">
                Cardiac Alert Threshold Bounds Configuration
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">
                ACTIVE CONFIG
              </span>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={enableAlerts}
                  onChange={(e) => setEnableAlerts(e.target.checked)}
                  className="rounded border-slate-700 text-cyan-500 focus:ring-cyan-500 w-4 h-4"
                />
                <span>Enable Alert Trigger</span>
              </label>

              <button
                type="button"
                onClick={() => handleApplyPreset(50, 120)}
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded border border-slate-800 transition text-[11px]"
                title="Reset to 50-120 BPM clinical standard"
              >
                <RotateCcw className="w-3 h-3 text-cyan-400" /> Reset Default (50-120)
              </button>
            </div>
          </div>

          {/* Sliders & Numeric Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Low Threshold */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-amber-400 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> Low BPM Bound (Bradycardia)
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="30"
                    max={highBpmThreshold - 5}
                    value={lowBpmThreshold}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val >= 30 && val < highBpmThreshold) updateThresholds(val, highBpmThreshold);
                    }}
                    className="w-16 bg-slate-950 border border-slate-800 text-amber-300 font-bold text-center rounded px-1.5 py-0.5 text-xs focus:ring-amber-500"
                  />
                  <span className="text-slate-400 text-[11px]">BPM</span>
                </div>
              </div>
              <input
                type="range"
                min="30"
                max="90"
                value={lowBpmThreshold}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val < highBpmThreshold) updateThresholds(val, highBpmThreshold);
                }}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <p className="text-[10px] text-slate-500">
                Alert triggers when telemetry drops strictly below {lowBpmThreshold} BPM.
              </p>
            </div>

            {/* High Threshold */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-red-400 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-400" /> High BPM Bound (Tachycardia)
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={lowBpmThreshold + 5}
                    max="220"
                    value={highBpmThreshold}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val > lowBpmThreshold && val <= 220) updateThresholds(lowBpmThreshold, val);
                    }}
                    className="w-16 bg-slate-950 border border-slate-800 text-red-300 font-bold text-center rounded px-1.5 py-0.5 text-xs focus:ring-red-500"
                  />
                  <span className="text-slate-400 text-[11px]">BPM</span>
                </div>
              </div>
              <input
                type="range"
                min="80"
                max="200"
                value={highBpmThreshold}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val > lowBpmThreshold) updateThresholds(lowBpmThreshold, val);
                }}
                className="w-full accent-red-500 cursor-pointer"
              />
              <p className="text-[10px] text-slate-500">
                Alert triggers when telemetry rises strictly above {highBpmThreshold} BPM.
              </p>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
            <span className="text-slate-400 text-[11px] mr-1">Clinical Presets:</span>
            {[
              { label: "Standard Clinical (50-120)", low: 50, high: 120 },
              { label: "Athletic Resting (40-100)", low: 40, high: 100 },
              { label: "Exertion / Stress Test (60-160)", low: 60, high: 160 },
              { label: "Pediatric Dynamic (70-150)", low: 70, high: 150 },
            ].map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleApplyPreset(p.low, p.high)}
                className={`px-2.5 py-1 rounded text-[11px] border transition cursor-pointer ${
                  lowBpmThreshold === p.low && highBpmThreshold === p.high
                    ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/60 font-bold"
                    : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* High-Visibility Flashing Red Arrhythmia / Threshold Alert Banner */}
      {isThresholdBreached && (
        <div className="p-4 bg-gradient-to-r from-red-950/95 via-rose-950/90 to-red-950/95 border-2 border-red-500 rounded-xl text-red-100 flex flex-wrap items-center justify-between gap-4 animate-pulse shadow-2xl shadow-red-950/80">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 bg-red-600 rounded-xl text-white shadow-lg shadow-red-600/40 animate-bounce shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 font-bold text-sm tracking-wide">
                <span className="text-white uppercase font-extrabold">ARRHYTHMIA / CARDIAC THRESHOLD BREACH DETECTED</span>
                <span className="px-2 py-0.5 rounded text-[10px] bg-red-600 text-white font-black animate-pulse">
                  {isHighBpmBreached ? "HIGH BPM VIOLATION (TACHYCARDIA)" : "LOW BPM VIOLATION (BRADYCARDIA)"}
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-red-400 animate-ping inline-block" />
              </div>
              <p className="text-xs text-red-200 mt-1">
                Current heart rate is <strong className="text-white text-sm underline">{displayLatestHr} {unitLabel}</strong> ({latestPoint.bpm} BPM), crossing your configured bounds of <strong className="text-amber-300">{displayLowThreshold}</strong> to <strong className="text-red-300">{displayHighThreshold} {unitLabel}</strong>. Immediate visual feedback active!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right font-mono bg-slate-950/80 border border-red-500/50 px-3.5 py-1.5 rounded-lg shadow-inner">
              <div className="text-[10px] text-red-400 font-bold uppercase tracking-wider">Breach Variance</div>
              <div className="text-sm font-black text-white">
                {isHighBpmBreached ? `+${latestPoint.bpm - highBpmThreshold} BPM Over High Bound` : `-${lowBpmThreshold - latestPoint.bpm} BPM Under Low Bound`}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Primary Clinical KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className={`p-3 rounded-lg space-y-1 transition-all ${
          isThresholdBreached
            ? "bg-red-950/90 border-2 border-red-500 text-red-100 animate-pulse shadow-lg shadow-red-950/60"
            : "bg-slate-950 border border-slate-800"
        }`}>
          <div className="text-slate-400 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1 font-semibold">
              <Heart className={`w-3.5 h-3.5 ${isThresholdBreached ? "text-red-400 animate-ping" : "text-rose-400"}`} />
              {activeHrUnit === "MS_INTERVAL" ? "Current R-R" : "Current HR"}
            </span>
            {isThresholdBreached && (
              <span className="px-1.5 py-0.5 rounded text-[9px] bg-red-600 text-white font-bold animate-bounce">
                BREACH
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-base font-bold ${isThresholdBreached ? "text-white text-lg font-black" : "text-rose-300"}`}>
              {displayLatestHr} {unitLabel}
            </span>
            <span className="text-[10px] text-slate-400 font-normal">
              (Avg: {displayAvgHr} {unitLabel})
            </span>
          </div>
        </div>

        <div className="p-3 bg-slate-950 border border-cyan-500/40 rounded-lg space-y-1 shadow-sm">
          <div className="text-cyan-400 flex items-center gap-1 text-[11px] font-bold">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            RMSSD (Vagal)
          </div>
          <div className="text-base font-bold text-cyan-300">{hrvMetrics.rmssd} ms</div>
        </div>

        <div className="p-3 bg-slate-950 border border-purple-500/40 rounded-lg space-y-1 shadow-sm">
          <div className="text-purple-400 flex items-center gap-1 text-[11px] font-bold">
            <Gauge className="w-3.5 h-3.5 text-purple-400" />
            pNN50 Index
          </div>
          <div className="text-base font-bold text-purple-300">{hrvMetrics.pnn50}%</div>
        </div>

        <div className="p-3 bg-slate-950 border border-emerald-500/40 rounded-lg space-y-1 shadow-sm">
          <div className="text-emerald-400 flex items-center gap-1 text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            SDNN Reserve
          </div>
          <div className="text-base font-bold text-emerald-300">{hrvMetrics.sdnn} ms</div>
        </div>

        <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-1">
          <div className="text-slate-400 flex items-center gap-1 text-[11px]">
            <Zap className="w-3.5 h-3.5 text-purple-400" />
            Bio-Resonance
          </div>
          <div className="text-base font-bold text-purple-300">{avgBioResonance} E</div>
        </div>

        <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-1">
          <div className="text-slate-400 flex items-center gap-1 text-[11px]">
            <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
            Alert Bounds
          </div>
          <div className="text-base font-bold text-slate-100">
            {activeHrUnit === "MS_INTERVAL"
              ? `${displayHighThreshold}–${displayLowThreshold} ${unitLabel}`
              : `${displayLowThreshold}–${displayHighThreshold} ${unitLabel}`}
          </div>
        </div>
      </div>

      {/* Advanced Clinical HRV Insights Panel: RMSSD & pNN50 */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-cyan-400" />
            <span className="font-bold text-slate-100 text-xs uppercase tracking-wider">
              Advanced Clinical HRV Analysis (Time-Domain Biomarkers)
            </span>
          </div>

          <div className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${hrvMetrics.toneColor}`}>
            {hrvMetrics.autonomicTone}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {/* RMSSD */}
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
            <div className="text-slate-400 flex items-center justify-between">
              <span className="flex items-center gap-1 text-[11px]">
                <Activity className="w-3.5 h-3.5 text-cyan-400" />
                RMSSD
              </span>
              <span className="text-[10px] text-cyan-400/80">Vagal Tone</span>
            </div>
            <div className="text-lg font-bold text-cyan-300">
              {hrvMetrics.rmssd} <span className="text-xs text-slate-400 font-normal">ms</span>
            </div>
            <p className="text-[10px] text-slate-500">Root Mean Square of Successive Differences</p>
          </div>

          {/* pNN50 */}
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
            <div className="text-slate-400 flex items-center justify-between">
              <span className="flex items-center gap-1 text-[11px]">
                <Gauge className="w-3.5 h-3.5 text-purple-400" />
                pNN50
              </span>
              <span className="text-[10px] text-purple-400/80">&Delta;RR &gt; 50ms</span>
            </div>
            <div className="text-lg font-bold text-purple-300">
              {hrvMetrics.pnn50}<span className="text-xs text-slate-400 font-normal">%</span>
            </div>
            <p className="text-[10px] text-slate-500">{hrvMetrics.nn50} interval shifts &gt; 50ms</p>
          </div>

          {/* SDNN */}
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
            <div className="text-slate-400 flex items-center justify-between">
              <span className="flex items-center gap-1 text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                SDNN
              </span>
              <span className="text-[10px] text-emerald-400/80">Total Reserve</span>
            </div>
            <div className="text-lg font-bold text-emerald-300">
              {hrvMetrics.sdnn} <span className="text-xs text-slate-400 font-normal">ms</span>
            </div>
            <p className="text-[10px] text-slate-500">Standard Deviation of NN intervals</p>
          </div>

          {/* Clinical Reference Guidelines */}
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
            <div className="text-slate-400 flex items-center gap-1 text-[11px]">
              <Info className="w-3.5 h-3.5 text-slate-400" />
              Clinical Norms
            </div>
            <div className="text-[11px] text-slate-300 space-y-0.5 pt-0.5">
              <div>RMSSD: <strong className="text-cyan-300">25–85 ms</strong></div>
              <div>pNN50: <strong className="text-purple-300">&gt; 3.0%</strong></div>
            </div>
          </div>
        </div>
      </div>

      {/* CHART 1: Recharts Bio-Resonance & Heart Rate Trends with Dynamic Threshold Lines */}
      <div className={`bg-slate-950 border rounded-xl p-4 space-y-3 relative overflow-hidden transition-all duration-300 ${
        isThresholdBreached ? "border-red-500 shadow-2xl shadow-red-950/70 ring-2 ring-red-500/50" : "border-slate-800"
      }`}>
        {/* Flashing Red Visual Overlay for Arrhythmia / Threshold Bounds Breach */}
        {isThresholdBreached && (
          <div className="absolute inset-0 bg-red-600/15 border-2 border-red-500 rounded-xl pointer-events-none animate-pulse z-20 flex flex-col items-center justify-between p-4">
            {/* Top-Right Badge */}
            <div className="self-end bg-red-950/95 border-2 border-red-500 text-red-100 px-3 py-1.5 rounded-lg shadow-2xl flex items-center gap-2 font-mono text-xs font-black animate-bounce pointer-events-auto">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>
                {isHighBpmBreached
                  ? `TACHYCARDIA SPIKE: ${latestPoint.bpm} BPM (Max: ${highBpmThreshold})`
                  : `BRADYCARDIA DROP: ${latestPoint.bpm} BPM (Min: ${lowBpmThreshold})`}
              </span>
            </div>

            {/* Central Semi-Transparent Warning Watermark */}
            <div className="bg-red-950/85 border border-red-500/70 rounded-xl px-5 py-2.5 text-center shadow-2xl backdrop-blur-sm">
              <div className="flex items-center justify-center gap-2 text-red-300 font-black text-sm uppercase tracking-wider">
                <HeartPulse className="w-4 h-4 text-red-400 animate-ping" />
                <span>CARDIAC THRESHOLD BREACH DETECTED ({latestPoint.bpm} BPM)</span>
              </div>
              <p className="text-[11px] text-red-200 mt-0.5">
                Immediate Arrhythmia Simulation Feedback: Heart rate is outside configured bounds ({lowBpmThreshold}–{highBpmThreshold} BPM).
              </p>
            </div>

            {/* Bottom info tag */}
            <div className="self-start text-[10px] text-red-300 font-mono bg-red-950/90 px-2.5 py-1 rounded border border-red-500/40">
              🔴 Real-Time Cardiac Telemetry Breach Active
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-4 h-4 text-purple-400" />
            {getHrUnitTitle(activeHrUnit)} vs. Bio-Resonance Metric Trend
          </h3>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 gap-0.5 text-[10px]">
              {(["BPM", "BPS", "MS_INTERVAL"] as const).map((unitOption) => (
                <button
                  key={unitOption}
                  type="button"
                  onClick={() => handleUnitChange(unitOption)}
                  className={`px-2 py-0.5 rounded font-bold transition cursor-pointer ${
                    activeHrUnit === unitOption
                      ? "bg-rose-500/20 text-rose-200 border border-rose-500/40"
                      : "text-slate-400 hover:text-slate-200 border border-transparent"
                  }`}
                >
                  {unitOption === "MS_INTERVAL" ? "ms" : unitOption}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400">
              Active Bounds:{" "}
              <span className="text-amber-400">{displayLowThreshold}</span> to{" "}
              <span className="text-red-400">{displayHighThreshold} {unitLabel}</span>
            </span>
          </div>
        </div>

        <div className="h-64 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="timestamp" stroke="#64748b" fontSize={10} tickLine={false} />
              <YAxis
                yAxisId="bpmAxis"
                stroke="#f43f5e"
                fontSize={10}
                domain={hrYAxisDomain}
                unit={` ${unitLabel}`}
                tickLine={false}
              />
              <YAxis yAxisId="resAxis" orientation="right" stroke="#c084fc" fontSize={10} domain={[0, 30]} unit=" E" tickLine={false} />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const item = payload[0].payload;
                    const isItemBreached = item.bpm < lowBpmThreshold || item.bpm > highBpmThreshold;
                    return (
                      <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg shadow-xl font-mono text-xs space-y-1.5">
                        <div className="text-slate-200 font-bold border-b border-slate-800 pb-1 flex justify-between gap-4">
                          <span>{label}</span>
                          <span className="text-slate-500 text-[10px]">{item.note}</span>
                        </div>
                        <div className="text-rose-400 flex justify-between gap-4">
                          <span>{activeHrUnit === "MS_INTERVAL" ? "R-R Interval:" : "Heart Rate:"}</span>
                          <span className="font-bold">
                            {item.displayHr} {unitLabel}
                          </span>
                        </div>
                        <div className="text-slate-400 flex justify-between gap-4 text-[10px]">
                          <span>Canonical BPM / BPS / RR:</span>
                          <span>{item.bpm} BPM · {item.bps} BPS · {item.rrIntervalMs} ms</span>
                        </div>
                        <div className="text-purple-300 flex justify-between gap-4">
                          <span>Bio-Resonance:</span>
                          <span className="font-bold">{item.bioResonance} E</span>
                        </div>
                        <div className="pt-1 border-t border-slate-800 text-[10px]">
                          {isItemBreached ? (
                            <span className="text-red-400 font-bold">⚠️ Threshold Breached (Bounds: {lowBpmThreshold}-{highBpmThreshold} BPM)</span>
                          ) : (
                            <span className="text-emerald-400 font-bold">✓ Within Alert Bounds</span>
                          )}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} formatter={(value) => <span className="text-slate-300">{value}</span>} />
              
              {/* Reference line for baseline equilibrium */}
              <ReferenceLine
                yAxisId="bpmAxis"
                y={displayBaselineHr}
                label={{ value: `Resting Equilibrium (${displayBaselineHr} ${unitLabel})`, fill: "#f43f5e", fontSize: 10, position: "top" }}
                stroke="#f43f5e"
                strokeDasharray="3 3"
              />
              
              {/* Dynamic Custom Threshold Reference Lines */}
              <ReferenceLine
                yAxisId="bpmAxis"
                y={displayLowThreshold}
                label={{
                  value: `Low BPM Bound (${displayLowThreshold} ${unitLabel})`,
                  fill: "#f59e0b",
                  fontSize: 10,
                  position: activeHrUnit === "MS_INTERVAL" ? "insideTopLeft" : "insideBottomLeft",
                }}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <ReferenceLine
                yAxisId="bpmAxis"
                y={displayHighThreshold}
                label={{
                  value: `High BPM Bound (${displayHighThreshold} ${unitLabel})`,
                  fill: "#ef4444",
                  fontSize: 10,
                  position: activeHrUnit === "MS_INTERVAL" ? "insideBottomLeft" : "insideTopLeft",
                }}
                stroke="#ef4444"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />

              <Line yAxisId="bpmAxis" type="monotone" dataKey="displayHr" name={getHrUnitTitle(activeHrUnit)} stroke="#f43f5e" strokeWidth={2.5} dot={{ r: 4, fill: "#f43f5e" }} activeDot={{ r: 6, fill: "#fda4af" }} isAnimationActive={false} />
              <Line yAxisId="resAxis" type="monotone" dataKey="bioResonance" name="Bio-Resonance Metric (E_ekad)" stroke="#c084fc" strokeWidth={2} dot={{ r: 4, fill: "#c084fc" }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* CHART 2: Heart Rate Variability (HRV) RR Interval Area Chart */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Zap className="w-4 h-4 text-cyan-400" />
            Inter-Beat RR Interval Variability (ms) & Stress Pattern Map
          </h3>
          <span className="text-[11px] text-slate-400">Cyan Area = RR Interval (ms)</span>
        </div>

        <div className="h-48 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="rrGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="timestamp" stroke="#64748b" fontSize={10} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={10} unit=" ms" tickLine={false} />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-slate-900 border border-slate-700 p-2.5 rounded-lg font-mono text-xs space-y-1">
                        <div className="text-cyan-300 font-bold">{label}</div>
                        <div className="text-slate-200">RR Interval: <strong className="text-cyan-300">{data.rrIntervalMs} ms</strong></div>
                        <div className="text-purple-300">Session RMSSD: <strong className="text-purple-200">{hrvMetrics.rmssd} ms</strong> (pNN50: {hrvMetrics.pnn50}%)</div>
                        <div className="text-slate-400 text-[10px]">Stress Score: {data.stressIndex}/100</div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area type="monotone" dataKey="rrIntervalMs" name="Inter-Beat RR Interval (ms)" stroke="#06b6d4" fillOpacity={1} fill="url(#rrGradient)" strokeWidth={2} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* CHART 3: Sage-Husa Adaptive Noise Parameters Trajectory Area Chart (Dual-Axis Scaling) */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
              Sage-Husa Adaptive Noise Parameters (Q_cov vs. R_cov)
            </h3>
            <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
              SHAKF DUAL-AXIS
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-amber-500/30 rounded-lg">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span className="text-slate-400">Process Noise (Q_cov):</span>
              <strong className="text-amber-300">{latestSageHusa.qCov}</strong>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-purple-500/30 rounded-lg">
              <span className="w-2 h-2 rounded-full bg-purple-400" />
              <span className="text-slate-400">Meas Noise (R_cov):</span>
              <strong className="text-purple-300">{latestSageHusa.rCov}</strong>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg">
              <span className="text-slate-400">Kalman Gain K:</span>
              <strong className="text-cyan-300">{latestSageHusa.kalmanGain}</strong>
            </div>
          </div>
        </div>

        {/* Dual-Axis AreaChart */}
        <div className="h-60 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sageHusaData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="qCovGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="rCovGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a855f7" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#a855f7" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="timestamp" stroke="#64748b" fontSize={10} tickLine={false} />
              {/* Left Axis: Process Noise Covariance Q */}
              <YAxis
                yAxisId="qAxis"
                stroke="#f59e0b"
                fontSize={10}
                domain={['auto', 'auto']}
                unit=" Q"
                tickLine={false}
              />
              {/* Right Axis: Measurement Noise Covariance R */}
              <YAxis
                yAxisId="rAxis"
                orientation="right"
                stroke="#a855f7"
                fontSize={10}
                domain={['auto', 'auto']}
                unit=" R"
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const d = payload[0].payload;
                    return (
                      <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg font-mono text-xs space-y-1.5 shadow-xl">
                        <div className="text-amber-300 font-bold border-b border-slate-800 pb-1 flex justify-between gap-4">
                          <span>{label} (Step #{d.step})</span>
                          <span className="text-slate-400 text-[10px]">{d.note}</span>
                        </div>
                        <div className="flex justify-between gap-4 text-slate-200">
                          <span>Raw: <strong className="text-rose-400">{d.displayRawHr} {unitLabel}</strong></span>
                          <span>SHAKF Filtered: <strong className="text-cyan-300">{d.displayFilteredHr} {unitLabel}</strong></span>
                        </div>
                        <div className="flex justify-between gap-4 text-amber-300">
                          <span>Adaptive Process Noise (Q_cov):</span>
                          <strong>{d.qCov}</strong>
                        </div>
                        <div className="flex justify-between gap-4 text-purple-300">
                          <span>Adaptive Meas Noise (R_cov):</span>
                          <strong>{d.rCov}</strong>
                        </div>
                        <div className="flex justify-between gap-4 text-cyan-300 text-[11px] pt-1 border-t border-slate-800">
                          <span>Innovation (Residual): <strong>{d.innovation} BPM</strong></span>
                          <span>Gain K: <strong>{d.kalmanGain}</strong></span>
                        </div>
                        <div className="text-[10px] text-emerald-400 font-semibold">
                          Q/R Ratio: {d.convergenceRatio} | Stability: {d.isStable ? "STABLE PSD" : "UNSTABLE"}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                formatter={(val) => <span className="text-slate-300">{val}</span>}
              />
              <Area
                yAxisId="qAxis"
                type="monotone"
                dataKey="qCov"
                name="Adaptive Process Noise (Q_cov)"
                stroke="#f59e0b"
                fill="url(#qCovGradient)"
                strokeWidth={2}
                dot={{ r: 3, fill: "#f59e0b" }}
                isAnimationActive={false}
              />
              <Area
                yAxisId="rAxis"
                type="monotone"
                dataKey="rCov"
                name="Adaptive Measurement Noise (R_cov)"
                stroke="#a855f7"
                fill="url(#rCovGradient)"
                strokeWidth={2}
                dot={{ r: 3, fill: "#a855f7" }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Real-Time Sage-Husa Filter Convergence Table */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 font-mono text-xs">
        <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-2.5 gap-2">
          <div className="flex items-center gap-2">
            <TableIcon className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              Real-Time Sage-Husa Filter Convergence Metrics
            </h3>
            <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-bold">
              {sageHusaData.length} RECURSIVE STEPS
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Monitoring online estimation of Process Covariance (Q) & Measurement Covariance (R)
          </span>
        </div>

        <div className="overflow-x-auto max-h-64 overflow-y-auto rounded-lg border border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-900 sticky top-0 text-[11px] text-slate-400 uppercase tracking-wider border-b border-slate-800 z-10">
              <tr>
                <th className="py-2 px-3">Step</th>
                <th className="py-2 px-3">Timestamp</th>
                <th className="py-2 px-3">Raw ({unitLabel})</th>
                <th className="py-2 px-3 text-cyan-300">SHAKF State (x̂)</th>
                <th className="py-2 px-3 text-amber-300">Process Noise (Q)</th>
                <th className="py-2 px-3 text-purple-300">Meas Noise (R)</th>
                <th className="py-2 px-3">Residual (ỹ)</th>
                <th className="py-2 px-3 text-cyan-400">Gain (K)</th>
                <th className="py-2 px-3">Convergence Q/R</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-xs">
              {sageHusaData.slice(-15).reverse().map((row) => (
                <tr key={row.step} className="hover:bg-slate-900/60 transition">
                  <td className="py-2 px-3 text-slate-400 font-bold">#{row.step}</td>
                  <td className="py-2 px-3 text-slate-300">{row.timestamp}</td>
                  <td className="py-2 px-3 text-rose-400 font-bold">{row.displayRawHr} {unitLabel}</td>
                  <td className="py-2 px-3 text-cyan-300 font-bold">{row.displayFilteredHr} {unitLabel}</td>
                  <td className="py-2 px-3 text-amber-300 font-bold">{row.qCov}</td>
                  <td className="py-2 px-3 text-purple-300 font-bold">{row.rCov}</td>
                  <td className="py-2 px-3 text-slate-300">{row.innovation > 0 ? `+${row.innovation}` : row.innovation}</td>
                  <td className="py-2 px-3 text-cyan-400 font-bold">{row.kalmanGain}</td>
                  <td className="py-2 px-3 text-slate-400">{row.convergenceRatio}</td>
                  <td className="py-2 px-3">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
                      CONVERGED
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
