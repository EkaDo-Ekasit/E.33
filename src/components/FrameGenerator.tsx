import React, { useState, useMemo } from "react";
import { PayloadType, HeartRateEntry } from "../types/se33";
import { encodeSE33Frame, decodeSE33Frame } from "../utils/se33Protocol";
import {
  Send,
  Heart,
  Zap,
  Activity,
  AlertTriangle,
  Sliders,
  Check,
  Flame,
  ShieldAlert,
  BarChart2,
  TrendingUp,
  Activity as ActivityIcon,
  Clock,
  Sparkles,
  Trash2,
  Download,
  HeartPulse,
  Radio,
  Play,
  RotateCcw,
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
} from "recharts";

interface FrameGeneratorProps {
  onTransmitFrame: (frame: any) => void;
  nextSeqId: bigint;
  onAddHeartRateEntry?: (entry: HeartRateEntry) => void;
  heartRateHistory?: HeartRateEntry[];
  onClearTelemetry?: () => void;
}

// Defined irregular BPM patterns for Arrhythmia testing:
// Injects sudden bradycardia drops (< 50 BPM) and compensatory tachycardia spikes (> 120 BPM)
const ARRHYTHMIA_PATTERNS = [
  { bpm: 41, type: "BRADYCARDIA_DROP", label: "Sudden Bradycardia Drop", note: "Arrhythmia Sim: Sudden Drop (41 BPM)" },
  { bpm: 156, type: "TACHYCARDIA_SPIKE", label: "Compensatory Tachycardia Spike", note: "Arrhythmia Sim: Compensatory Spike (156 BPM)" },
  { bpm: 38, type: "BRADYCARDIA_DROP", label: "Severe Sinus Arrest Drop", note: "Arrhythmia Sim: Acute Drop (38 BPM)" },
  { bpm: 168, type: "TACHYCARDIA_SPIKE", label: "Paroxysmal Supraventricular Surge", note: "Arrhythmia Sim: Tachycardia Surge (168 BPM)" },
  { bpm: 44, type: "BRADYCARDIA_DROP", label: "Post-Flutter Escape Drop", note: "Arrhythmia Sim: Post-Flutter Drop (44 BPM)" },
  { bpm: 145, type: "TACHYCARDIA_SPIKE", label: "Premature Ventricular Contraction", note: "Arrhythmia Sim: Premature Spike (145 BPM)" },
];

export const FrameGenerator: React.FC<FrameGeneratorProps> = ({
  onTransmitFrame,
  nextSeqId,
  onAddHeartRateEntry,
  heartRateHistory = [],
  onClearTelemetry,
}) => {
  const [activeMode, setActiveMode] = useState<"standard" | "bio_form" | "bia_cole" | "corruption">(
    "standard"
  );

  // Arrhythmia Simulation State (Injects irregular drop / spike BPM patterns for threshold testing)
  const [arrhythmiaSimulation, setArrhythmiaSimulation] = useState<boolean>(false);
  const [arrhythmiaPatternIndex, setArrhythmiaPatternIndex] = useState<number>(0);

  // Standard Frame State
  const [payloadType, setPayloadType] = useState<PayloadType>(PayloadType.STATE_SYNC);
  const [flags, setFlags] = useState<number>(0x05); // Active + Resonant
  const [customPayloadText, setCustomPayloadText] = useState<string>(
    JSON.stringify(
      {
        symbol: "EKAD.THZ",
        signal_state: "RESONANT_LONG",
        entry_price: 11.675,
        target_harmonic: 33.0,
      },
      null,
      2
    )
  );
  const [sourceNode, setSourceNode] = useState<string>("PRIMARY_TRANSMITTER_01");

  // Corruption Injection State
  const [corruptMagic, setCorruptMagic] = useState<boolean>(false);
  const [corruptChecksum, setCorruptChecksum] = useState<boolean>(false);
  const [overrideLength, setOverrideLength] = useState<string>("");

  // Bio-Telemetry Form State (Numeric Validation 30 to 250 BPM)
  const [bpmInput, setBpmInput] = useState<string>("72");
  const [bpmError, setBpmError] = useState<string | null>(null);
  const [impedanceOhms, setImpedanceOhms] = useState<string>("540.2");
  const [resonanceMetric, setResonanceMetric] = useState<string>("11.675");
  const [bioNote, setBioNote] = useState<string>("5-chamber cardiac resonance check");
  const [bioSuccessMsg, setBioSuccessMsg] = useState<string | null>(null);

  // Compute HRV & Bio-Resonance time series for Recharts
  const hrvChartData = useMemo(() => {
    return heartRateHistory.map((h, idx) => {
      const bpm = h.bpm || 70;
      // RR interval in ms = 60000 / BPM
      const rrMs = Math.round(60000 / bpm);
      const prevBpm = idx > 0 ? (heartRateHistory[idx - 1].bpm || bpm) : bpm;
      const prevRrMs = Math.round(60000 / prevBpm);
      const rrDiffMs = Math.abs(rrMs - prevRrMs);

      return {
        timestamp: h.timestamp || `Entry #${idx + 1}`,
        bpm: bpm,
        rrIntervalMs: rrMs,
        rrDiffMs: rrDiffMs,
        bioResonance: Number((h.bioResonance || 11.675).toFixed(3)),
        note: h.note || "Cardiac telemetry",
      };
    });
  }, [heartRateHistory]);

  // Overall HRV analytics
  const avgBpm = useMemo(() => {
    if (heartRateHistory.length === 0) return 0;
    return Math.round(heartRateHistory.reduce((acc, h) => acc + h.bpm, 0) / heartRateHistory.length);
  }, [heartRateHistory]);

  const avgRrMs = useMemo(() => {
    if (avgBpm === 0) return 0;
    return Math.round(60000 / avgBpm);
  }, [avgBpm]);

  const approxRmssd = useMemo(() => {
    if (hrvChartData.length < 2) return 42; // default RMSSD baseline ms
    const sumSquaredDiffs = hrvChartData.reduce((acc, d) => acc + Math.pow(d.rrDiffMs, 2), 0);
    return Math.round(Math.sqrt(sumSquaredDiffs / hrvChartData.length));
  }, [hrvChartData]);

  // Toggle Arrhythmia Simulation
  const handleToggleArrhythmia = (checked: boolean) => {
    setArrhythmiaSimulation(checked);
    if (checked) {
      // Auto-switch to HEARTBEAT payload type to provide immediate simulation readiness
      setPayloadType(PayloadType.HEARTBEAT);
      const nextPattern = ARRHYTHMIA_PATTERNS[arrhythmiaPatternIndex % ARRHYTHMIA_PATTERNS.length];
      setCustomPayloadText(
        JSON.stringify(
          {
            node: sourceNode,
            heart_rate_bpm: nextPattern.bpm,
            arrhythmia_simulation: true,
            pattern_type: nextPattern.type,
            status: "ALERT_THRESHOLD_TEST",
            timestamp: new Date().toISOString(),
          },
          null,
          2
        )
      );
      toast.info("Arrhythmia Simulation Activated", {
        description:
          "HEARTBEAT frames will now inject irregular drop (< 50 BPM) and spike (> 120 BPM) patterns to test threshold alert bounds.",
      });
    } else {
      toast.info("Arrhythmia Simulation Deactivated", {
        description: "Reverted to standard HEARTBEAT & telemetry generation.",
      });
    }
  };

  // Handle Standard Frame Transmit with Arrhythmia Injection
  const handleTransmitStandard = () => {
    try {
      let payloadToEncode: Uint8Array;
      let injectedBpm: number | null = null;
      let injectedNote = "";

      // Check if Arrhythmia Simulation is active for HEARTBEAT frame generation
      if (payloadType === PayloadType.HEARTBEAT && arrhythmiaSimulation) {
        const pattern = ARRHYTHMIA_PATTERNS[arrhythmiaPatternIndex % ARRHYTHMIA_PATTERNS.length];
        setArrhythmiaPatternIndex((prev) => prev + 1);
        injectedBpm = pattern.bpm;
        injectedNote = pattern.note;

        const hbPayload = {
          node: sourceNode,
          heart_rate_bpm: pattern.bpm,
          arrhythmia_simulated: true,
          pattern_type: pattern.type,
          pattern_description: pattern.label,
          threshold_status:
            pattern.bpm < 50
              ? "LOW_BRADYCARDIA_BREACH"
              : pattern.bpm > 120
              ? "HIGH_TACHYCARDIA_BREACH"
              : "NORMAL_SINUS",
          impedance_ohms: 540.2,
          resonance_metric: 11.675,
          timestamp: new Date().toISOString(),
        };

        payloadToEncode = new TextEncoder().encode(JSON.stringify(hbPayload, null, 2));
      } else {
        payloadToEncode = new TextEncoder().encode(customPayloadText);
        // Attempt parsing heart rate from custom payload text if it contains heart_rate_bpm
        try {
          const parsed = JSON.parse(customPayloadText);
          if (typeof parsed.heart_rate_bpm === "number") {
            injectedBpm = parsed.heart_rate_bpm;
            injectedNote = parsed.note || "Transmitted Heartbeat Telemetry";
          }
        } catch {
          // non-JSON payload
        }
      }

      const rawBuffer = encodeSE33Frame({
        sequenceId: nextSeqId,
        payloadType,
        flags,
        payload: payloadToEncode,
        corruptMagic,
        corruptChecksum,
        overridePayloadLen: overrideLength ? parseInt(overrideLength, 10) : undefined,
      });

      const decoded = decodeSE33Frame(rawBuffer, sourceNode);
      onTransmitFrame(decoded);

      // If a heart rate was injected or transmitted, record into BioTelemetry history
      if (injectedBpm !== null && onAddHeartRateEntry) {
        onAddHeartRateEntry({
          bpm: injectedBpm,
          timestamp: new Date().toLocaleTimeString(),
          note: injectedNote,
          bioResonance: 11.675,
        });
      }

      if (arrhythmiaSimulation && payloadType === PayloadType.HEARTBEAT && injectedBpm !== null) {
        toast.warning(`Arrhythmia Pulse Transmitted: ${injectedBpm} BPM`, {
          description: `Injected S.E.33 Frame #${nextSeqId} with ${injectedNote}. Alert threshold checked.`,
        });
      }
    } catch (e: any) {
      alert(`Frame Encoding Error: ${e.message}`);
    }
  };

  // Rapid Arrhythmia Burst Test: injects 4 sequential irregular beats
  const handleTransmitArrhythmiaBurst = () => {
    toast.info("Firing Arrhythmia Telemetry Burst (4 frames)...");
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        const pattern = ARRHYTHMIA_PATTERNS[(arrhythmiaPatternIndex + i) % ARRHYTHMIA_PATTERNS.length];
        const hbPayload = {
          node: sourceNode,
          heart_rate_bpm: pattern.bpm,
          arrhythmia_simulated: true,
          pattern_type: pattern.type,
          pattern_description: pattern.label,
          threshold_status:
            pattern.bpm < 50
              ? "LOW_BRADYCARDIA_BREACH"
              : pattern.bpm > 120
              ? "HIGH_TACHYCARDIA_BREACH"
              : "NORMAL_SINUS",
          impedance_ohms: 540.2,
          resonance_metric: 11.675,
          timestamp: new Date().toISOString(),
        };

        const payloadBytes = new TextEncoder().encode(JSON.stringify(hbPayload, null, 2));
        const rawBuffer = encodeSE33Frame({
          sequenceId: nextSeqId + BigInt(i),
          payloadType: PayloadType.HEARTBEAT,
          flags: 0x05,
          payload: payloadBytes,
        });

        const decoded = decodeSE33Frame(rawBuffer, `${sourceNode}_BURST_${i + 1}`);
        onTransmitFrame(decoded);

        if (onAddHeartRateEntry) {
          onAddHeartRateEntry({
            bpm: pattern.bpm,
            timestamp: new Date().toLocaleTimeString(),
            note: `${pattern.note} (Burst #${i + 1})`,
            bioResonance: 11.675,
          });
        }
      }, i * 350);
    }
    setArrhythmiaPatternIndex((prev) => prev + 4);
  };

  // Handle Bio-Telemetry Input Validation & Submit
  const handleBioTelemetrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBpmError(null);
    setBioSuccessMsg(null);

    const bpmVal = Number(bpmInput);

    // Strictly validate: numeric values between 30 and 250
    if (isNaN(bpmVal) || bpmInput.trim() === "") {
      setBpmError("Heart rate must be a valid numeric number.");
      return;
    }
    if (bpmVal < 30 || bpmVal > 250) {
      setBpmError("Input validation failed: Heart rate must be between 30 and 250 BPM.");
      return;
    }

    // Save to local state
    const entry: HeartRateEntry = {
      bpm: bpmVal,
      timestamp: new Date().toLocaleTimeString(),
      note: bioNote || undefined,
      bioResonance: parseFloat(resonanceMetric) || 11.675,
    };

    if (onAddHeartRateEntry) {
      onAddHeartRateEntry(entry);
    }

    // Encapsulate into S.E.33 Bio-Telemetry Frame
    const bioPayloadJson = JSON.stringify({
      heart_rate_bpm: bpmVal,
      impedance_ohms: parseFloat(impedanceOhms) || 540.2,
      resonance_metric: parseFloat(resonanceMetric) || 11.675,
      note: bioNote,
      timestamp: new Date().toISOString(),
    });

    const bioBytes = new TextEncoder().encode(bioPayloadJson);
    const rawBuffer = encodeSE33Frame({
      sequenceId: nextSeqId,
      payloadType: PayloadType.BIO_TELEMETRY,
      flags: 0x05, // Active + Resonant
      payload: bioBytes,
    });

    const decoded = decodeSE33Frame(rawBuffer, "BIO_ELECTRICAL_CALIBRATOR");
    onTransmitFrame(decoded);

    setBioSuccessMsg(`Recorded ${bpmVal} BPM into S.E.33 state & transmitted Frame #${nextSeqId}`);
    setTimeout(() => setBioSuccessMsg(null), 4000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Tab Navigation Banner */}
      <div className="bg-slate-950 border-b border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-amber-400" />
          <h2 className="font-mono text-base font-semibold text-slate-100">
            S.E.33 Binary Frame Builder
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Arrhythmia Simulation Toggle Switch in Navigation Bar */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
            <HeartPulse className={`w-4 h-4 ${arrhythmiaSimulation ? "text-rose-400 animate-pulse" : "text-slate-500"}`} />
            <span className="text-xs font-mono font-medium text-slate-300">
              Arrhythmia Simulation:
            </span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={arrhythmiaSimulation}
                onChange={(e) => handleToggleArrhythmia(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600"></div>
            </label>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                arrhythmiaSimulation
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse"
                  : "bg-slate-800 text-slate-400"
              }`}
            >
              {arrhythmiaSimulation ? "ACTIVE" : "OFF"}
            </span>
          </div>

          <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-1 text-xs font-mono">
            <button
              onClick={() => setActiveMode("standard")}
              className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
                activeMode === "standard"
                  ? "bg-cyan-600 text-white font-bold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Send className="w-3.5 h-3.5" /> Payload Builder
            </button>

            <button
              onClick={() => setActiveMode("bio_form")}
              className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
                activeMode === "bio_form"
                  ? "bg-rose-600 text-white font-bold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Heart className="w-3.5 h-3.5 text-rose-300" /> Bio-Telemetry Form
            </button>

            <button
              onClick={() => setActiveMode("bia_cole")}
              className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
                activeMode === "bia_cole"
                  ? "bg-purple-600 text-white font-bold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-purple-300" /> Cole-Cole BIA Engine
            </button>

            <button
              onClick={() => setActiveMode("corruption")}
              className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
                activeMode === "corruption"
                  ? "bg-red-600 text-white font-bold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-red-300" /> Corruption Tester
            </button>
          </div>
        </div>
      </div>

      {/* Arrhythmia Simulation Banner when Active */}
      {arrhythmiaSimulation && (
        <div className="bg-rose-950/40 border-b border-rose-900/60 p-3.5 px-5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-rose-600/20 border border-rose-500/50 rounded-lg text-rose-300 animate-pulse">
              <HeartPulse className="w-4 h-4" />
            </div>
            <div>
              <div className="text-rose-200 font-bold flex items-center gap-2">
                <span>ARRHYTHMIA SIMULATION ENGAGED</span>
                <span className="px-1.5 py-0.2 rounded text-[10px] bg-rose-600 text-white font-bold">
                  TESTING ALERT THRESHOLDS
                </span>
              </div>
              <p className="text-[11px] text-rose-300/80 mt-0.5">
                HEARTBEAT frames inject alternating sudden drops (&lt;50 BPM) and tachycardia spikes (&gt;120 BPM) into telemetry.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-slate-900/90 border border-rose-500/40 px-3 py-1.5 rounded-lg text-slate-300 text-[11px]">
              Next Beat: <strong className="text-rose-300">{ARRHYTHMIA_PATTERNS[arrhythmiaPatternIndex % ARRHYTHMIA_PATTERNS.length].bpm} BPM</strong>{" "}
              <span className="text-slate-400">({ARRHYTHMIA_PATTERNS[arrhythmiaPatternIndex % ARRHYTHMIA_PATTERNS.length].label})</span>
            </div>

            <button
              type="button"
              onClick={handleTransmitArrhythmiaBurst}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white rounded-lg font-bold shadow-md shadow-rose-950 transition cursor-pointer"
              title="Transmit 4 alternating irregular drop/spike frames in rapid sequence"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Fire 4-Beat Burst</span>
            </button>
          </div>
        </div>
      )}

      <div className="p-5 font-mono text-xs">
        {/* MODE 1: Standard Payload Builder */}
        {activeMode === "standard" && (
          <div className="space-y-4">
            {/* Arrhythmia Quick Control inside Standard Tab */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-rose-400" />
                <span className="text-slate-300 font-semibold">Arrhythmia Simulation Mode:</span>
                <span className="text-slate-400 text-[11px]">
                  {arrhythmiaSimulation
                    ? "Injects alternating bradycardia drops & tachycardia spikes into HEARTBEAT frames."
                    : "Standard HEARTBEAT frames are transmitted with steady parameters."}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleArrhythmia(!arrhythmiaSimulation)}
                  className={`px-3 py-1.5 rounded-lg border font-bold transition cursor-pointer text-xs flex items-center gap-1.5 ${
                    arrhythmiaSimulation
                      ? "bg-rose-600/30 border-rose-500 text-rose-200"
                      : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <HeartPulse className="w-3.5 h-3.5 text-rose-400" />
                  <span>{arrhythmiaSimulation ? "Disable Simulation" : "Enable Arrhythmia Simulation"}</span>
                </button>

                {arrhythmiaSimulation && (
                  <button
                    type="button"
                    onClick={handleTransmitArrhythmiaBurst}
                    className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold transition text-xs flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 fill-white" />
                    <span>Run Burst</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Payload Type (1 Byte):</label>
                <select
                  value={payloadType}
                  onChange={(e) => {
                    const nextType = Number(e.target.value) as PayloadType;
                    setPayloadType(nextType);
                    if (nextType === PayloadType.HEARTBEAT) {
                      const nextPattern = ARRHYTHMIA_PATTERNS[arrhythmiaPatternIndex % ARRHYTHMIA_PATTERNS.length];
                      setCustomPayloadText(
                        JSON.stringify(
                          {
                            node: sourceNode,
                            heart_rate_bpm: arrhythmiaSimulation ? nextPattern.bpm : 72,
                            arrhythmia_simulated: arrhythmiaSimulation,
                            pattern: arrhythmiaSimulation ? nextPattern.type : "NORMAL_SINUS",
                            status: "CARDIAC_HEARTBEAT_PULSE",
                            timestamp: new Date().toISOString(),
                          },
                          null,
                          2
                        )
                      );
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg p-2 focus:ring-cyan-500"
                >
                  <option value={PayloadType.HEARTBEAT}>0x01 HEARTBEAT</option>
                  <option value={PayloadType.STATE_SYNC}>0x02 STATE_SYNC</option>
                  <option value={PayloadType.COMMAND}>0x03 COMMAND</option>
                  <option value={PayloadType.BIO_TELEMETRY}>0x04 BIO_TELEMETRY</option>
                  <option value={PayloadType.PINE_SCRIPT_SIGNAL}>0x05 PINE_V6_SIGNAL</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">State Flags (1 Byte Hex):</label>
                <input
                  type="text"
                  value={`0x${flags.toString(16).padStart(2, "0").toUpperCase()}`}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value.replace("0x", ""), 16);
                    if (!isNaN(parsed)) setFlags(parsed & 0xff);
                  }}
                  className="w-full bg-slate-950 border border-slate-800 text-amber-300 font-bold rounded-lg p-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Source Node Identifier:</label>
                <input
                  type="text"
                  value={sourceNode}
                  onChange={(e) => setSourceNode(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg p-2 focus:ring-cyan-500"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-400 block mb-1 flex items-center justify-between">
                <span>Dynamic Payload Data (JSON / Text):</span>
                {payloadType === PayloadType.HEARTBEAT && arrhythmiaSimulation && (
                  <span className="text-rose-400 text-[10px] font-bold">
                    Arrhythmia Pattern Injection: Next will inject {ARRHYTHMIA_PATTERNS[arrhythmiaPatternIndex % ARRHYTHMIA_PATTERNS.length].bpm} BPM ({ARRHYTHMIA_PATTERNS[arrhythmiaPatternIndex % ARRHYTHMIA_PATTERNS.length].label})
                  </span>
                )}
              </label>
              <textarea
                rows={5}
                value={customPayloadText}
                onChange={(e) => setCustomPayloadText(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-sky-300 font-mono text-xs rounded-lg p-3 focus:ring-cyan-500"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleTransmitStandard}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-lg font-bold text-sm shadow-lg shadow-cyan-600/20 transition cursor-pointer"
              >
                <Send className="w-4 h-4" /> Transmit S.E.33 Frame #{nextSeqId.toString()}
              </button>

              {payloadType === PayloadType.HEARTBEAT && arrhythmiaSimulation && (
                <button
                  type="button"
                  onClick={handleTransmitArrhythmiaBurst}
                  className="px-4 py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white rounded-lg font-bold text-sm shadow-lg shadow-rose-600/20 transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-white" /> Fire 4-Beat Burst
                </button>
              )}
            </div>
          </div>
        )}

        {/* MODE 2: Heart Rate & Bio-Telemetry Form (Numeric Validation 30 to 250 BPM) */}
        {activeMode === "bio_form" && (
          <form onSubmit={handleBioTelemetrySubmit} className="space-y-4">
            <div className="bg-rose-950/20 border border-rose-900/40 p-3 rounded-lg text-rose-300 flex items-center gap-2">
              <Heart className="w-4 h-4 shrink-0 text-rose-400" />
              <span>
                Input manual heart rate data for bio-resonance calculations. Values must be between <strong>30</strong> and <strong>250 BPM</strong>.
              </span>
            </div>

            {bpmError && (
              <div className="p-3 bg-red-950/60 border border-red-500/50 text-red-200 rounded-lg flex items-center gap-2 text-xs">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{bpmError}</span>
              </div>
            )}

            {bioSuccessMsg && (
              <div className="p-3 bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 rounded-lg flex items-center gap-2 text-xs">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{bioSuccessMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">
                  Heart Rate (BPM) <span className="text-rose-400">*</span>:
                </label>
                <input
                  type="number"
                  min="30"
                  max="250"
                  placeholder="30 - 250"
                  value={bpmInput}
                  onChange={(e) => setBpmInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-rose-300 font-bold text-sm rounded-lg p-2.5 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">BIA Impedance (Ohms):</label>
                <input
                  type="text"
                  value={impedanceOhms}
                  onChange={(e) => setImpedanceOhms(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-cyan-300 rounded-lg p-2.5 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Resonance Metric (E = h · f):</label>
                <input
                  type="text"
                  value={resonanceMetric}
                  onChange={(e) => setResonanceMetric(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-purple-300 rounded-lg p-2.5 focus:ring-purple-500"
                />
              </div>
            </div>

            {/* Arrhythmia Simulation Quick Fill Presets */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
              <span className="text-slate-400 text-[11px] flex items-center gap-1">
                <HeartPulse className="w-3 h-3 text-rose-400" /> Arrhythmia Test Presets:
              </span>
              <button
                type="button"
                onClick={() => {
                  setBpmInput("41");
                  setBioNote("Arrhythmia Sim: Sudden Bradycardia Drop (41 BPM)");
                }}
                className="px-2.5 py-1 rounded text-[11px] bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition cursor-pointer font-bold"
              >
                Drop (41 BPM &lt; 50)
              </button>
              <button
                type="button"
                onClick={() => {
                  setBpmInput("156");
                  setBioNote("Arrhythmia Sim: Compensatory Tachycardia Spike (156 BPM)");
                }}
                className="px-2.5 py-1 rounded text-[11px] bg-red-500/10 text-red-300 border border-red-500/30 hover:bg-red-500/20 transition cursor-pointer font-bold"
              >
                Spike (156 BPM &gt; 120)
              </button>
              <button
                type="button"
                onClick={() => {
                  setBpmInput("38");
                  setBioNote("Arrhythmia Sim: Severe Sinus Arrest (38 BPM)");
                }}
                className="px-2.5 py-1 rounded text-[11px] bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition cursor-pointer"
              >
                Acute Arrest (38 BPM)
              </button>
              <button
                type="button"
                onClick={() => {
                  setBpmInput("168");
                  setBioNote("Arrhythmia Sim: Paroxysmal Supraventricular Surge (168 BPM)");
                }}
                className="px-2.5 py-1 rounded text-[11px] bg-rose-500/10 text-rose-300 border border-rose-500/30 hover:bg-rose-500/20 transition cursor-pointer"
              >
                Surge Spike (168 BPM)
              </button>
              <button
                type="button"
                onClick={() => {
                  setBpmInput("72");
                  setBioNote("5-chamber cardiac resonance check");
                }}
                className="px-2.5 py-1 rounded text-[11px] bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 transition cursor-pointer"
              >
                Normal Sinus (72 BPM)
              </button>
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Bio-State Note / Chamber Context:</label>
              <input
                type="text"
                placeholder="e.g. 5 chambers of the heart, resting state"
                value={bioNote}
                onChange={(e) => setBioNote(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg p-2.5 focus:ring-cyan-500"
              />
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-rose-600 to-purple-600 hover:from-rose-500 hover:to-purple-500 text-white rounded-lg font-bold text-sm shadow-lg shadow-rose-600/20 transition cursor-pointer"
            >
              <Heart className="w-4 h-4 fill-white" /> Record Bio-Telemetry & Transmit Frame
            </button>

            {/* Recharts Heart Rate Variability (HRV) & Bio-Resonance Analytics Chart */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-4 font-mono mt-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-400" />
                  <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                    Heart Rate Variability (HRV) & Bio-Resonance Dynamics
                  </h3>
                  <span className="px-2 py-0.5 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[10px] rounded font-bold">
                    RECHARTS BIO-TELEMETRY
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg flex items-center gap-1.5">
                    <span className="text-slate-400">Avg Heart Rate:</span>
                    <span className="text-rose-400 font-bold">{avgBpm} BPM</span>
                  </div>
                  <div className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg flex items-center gap-1.5">
                    <span className="text-slate-400">Avg RR Interval:</span>
                    <span className="text-cyan-300 font-bold">{avgRrMs} ms</span>
                  </div>
                  <div className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg flex items-center gap-1.5">
                    <span className="text-slate-400">Approx RMSSD (HRV):</span>
                    <span className="text-purple-300 font-bold">{approxRmssd} ms</span>
                  </div>
                </div>
              </div>

              <div className="h-60 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hrvChartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="timestamp" stroke="#64748b" fontSize={10} tickLine={false} />
                    <YAxis yAxisId="left" stroke="#64748b" fontSize={10} domain={[20, 260]} unit="BPM/ms" tickLine={false} />
                    <YAxis yAxisId="right" orientation="right" stroke="#64748b" fontSize={10} domain={[0, 40]} unit="E" tickLine={false} />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                          const item = payload[0].payload;
                          return (
                            <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg shadow-xl font-mono text-xs space-y-1.5">
                              <div className="text-slate-300 font-bold border-b border-slate-800 pb-1 flex justify-between gap-4">
                                <span>{label}</span>
                                <span className="text-slate-500 text-[10px]">{item.note}</span>
                              </div>
                              <div className="text-rose-400 flex justify-between gap-4">
                                <span>Heart Rate (BPM):</span>
                                <span className="font-bold">{item.bpm} BPM</span>
                              </div>
                              <div className="text-cyan-300 flex justify-between gap-4">
                                <span>Inter-Beat RR Interval:</span>
                                <span className="font-bold">{item.rrIntervalMs} ms</span>
                              </div>
                              <div className="text-purple-300 flex justify-between gap-4">
                                <span>Bio-Resonance Metric:</span>
                                <span className="font-bold">{item.bioResonance} E_ekad</span>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} formatter={(value) => <span className="text-slate-300">{value}</span>} />
                    <ReferenceLine yAxisId="left" y={72} label={{ value: "Resting Equilibrium (72 BPM)", fill: "#f43f5e", fontSize: 10, position: "top" }} stroke="#f43f5e" strokeDasharray="3 3" />
                    <Line yAxisId="left" type="monotone" dataKey="bpm" name="Heart Rate (BPM)" stroke="#f43f5e" strokeWidth={2.5} dot={{ r: 4, fill: "#f43f5e" }} activeDot={{ r: 6, fill: "#fda4af" }} isAnimationActive={false} />
                    <Line yAxisId="left" type="monotone" dataKey="rrIntervalMs" name="Inter-Beat RR Interval (ms)" stroke="#06b6d4" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3, fill: "#06b6d4" }} isAnimationActive={false} />
                    <Line yAxisId="right" type="monotone" dataKey="bioResonance" name="Bio-Resonance Metric (E_ekad)" stroke="#a855f7" strokeWidth={2} dot={{ r: 3, fill: "#a855f7" }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Local History Table */}
            {heartRateHistory.length > 0 && (
              <div className="mt-4 border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs text-slate-400">Saved Local State Bio Log:</h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (heartRateHistory.length === 0) return;
                        const header = "BPM, Timestamp, Note, BioResonance";
                        const rows = heartRateHistory.map((h) => {
                          const bpm = h.bpm;
                          const timestamp = `"${(h.timestamp || "").replace(/"/g, '""')}"`;
                          const note = `"${(h.note || "").replace(/"/g, '""')}"`;
                          const bioRes = h.bioResonance !== undefined ? h.bioResonance : 11.675;
                          return `${bpm}, ${timestamp}, ${note}, ${bioRes}`;
                        });
                        const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "telemetry_export.csv";
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        URL.revokeObjectURL(url);
                      }}
                      className="flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 bg-cyan-950/40 hover:bg-cyan-950/70 border border-cyan-500/40 px-2 py-0.5 rounded transition cursor-pointer"
                      title="Download CSV log"
                    >
                      <Download className="w-3 h-3 text-cyan-400" /> Export CSV
                    </button>
                    {onClearTelemetry && (
                      <button
                        type="button"
                        onClick={onClearTelemetry}
                        className="flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300 bg-red-950/30 hover:bg-red-950/60 border border-red-500/30 px-2 py-0.5 rounded transition cursor-pointer"
                        title="Clear telemetry history"
                      >
                        <Trash2 className="w-3 h-3" /> Clear Telemetry
                      </button>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {heartRateHistory.map((h, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 bg-slate-950 border border-slate-800 rounded-lg text-xs"
                    >
                      <span className="text-rose-400 font-bold">{h.bpm} BPM</span>
                      <span className="text-slate-400">{h.note || "No note"}</span>
                      <span className="text-purple-300">Metric: {h.bioResonance}</span>
                      <span className="text-slate-500 text-[10px]">{h.timestamp}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}

        {/* MODE 3: BIA Cole-Cole Multi-Frequency Current Injection */}
        {activeMode === "bia_cole" && (
          <div className="space-y-4">
            <div className="bg-purple-950/30 border border-purple-900/50 p-4 rounded-lg text-purple-200 space-y-2">
              <h4 className="font-bold flex items-center gap-2 text-sm text-purple-300">
                <Activity className="w-4 h-4 text-purple-400" />
                Tetra-Polar BIA Cole-Cole Equivalent Tissue Circuit Model
              </h4>
              <p className="text-slate-400 text-xs">
                Multi-frequency AC excitation (1 kHz - 1 MHz) measuring Extracellular Fluid ($R_e$), Intracellular Fluid ($R_i$), and Membrane Capacitance ($C_m$).
              </p>
              <pre className="p-3 bg-slate-950 rounded border border-slate-800 text-[11px] text-cyan-300 overflow-x-auto font-mono">
{`                      +--- [ R_i (ICF) ] --- [ C_m ] ---+
                      |                                 |
--- [ Current In ] ---+                                 +--- [ Current Out ] ---
                      |                                 |
                      +----------- [ R_e (ECF) ] -------+`}
              </pre>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-3">
                <h5 className="font-bold text-slate-300 text-xs uppercase tracking-wider">Excitation Signal Parameters</h5>
                <div>
                  <label className="text-slate-400 block mb-1">AC Excitation Frequency:</label>
                  <select className="w-full bg-slate-900 border border-slate-800 text-cyan-300 rounded p-2">
                    <option value="5">5 kHz (Low Freq - ECF Dominant)</option>
                    <option value="50">50 kHz (Standard Clinical Baseline)</option>
                    <option value="100">100 kHz (Intermediate Cross-Path)</option>
                    <option value="500">500 kHz (High Freq - ICF Capacitive Path)</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Tetra-Polar Electrode Impedance (Z):</label>
                  <input type="text" readOnly value="540.20 Ω @ -12.4° Phase" className="w-full bg-slate-900 border border-slate-800 text-amber-300 font-bold p-2 rounded" />
                </div>
              </div>

              <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-3">
                <h5 className="font-bold text-slate-300 text-xs uppercase tracking-wider">Quadrature Demodulation Output</h5>
                <div className="flex justify-between items-center p-2 bg-slate-900 rounded border border-slate-800">
                  <span className="text-slate-400">Resistance (R):</span>
                  <span className="text-emerald-400 font-bold">527.4 Ω</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-slate-900 rounded border border-slate-800">
                  <span className="text-slate-400">Reactance (Xc):</span>
                  <span className="text-purple-400 font-bold">116.1 Ω</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-slate-900 rounded border border-slate-800">
                  <span className="text-slate-400">Characteristic Freq (f_c):</span>
                  <span className="text-cyan-400 font-bold">64.5 kHz</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                const biaJson = JSON.stringify({
                  excitation_freq_khz: 50,
                  resistance_r_ohms: 527.4,
                  reactance_xc_ohms: 116.1,
                  characteristic_fc_khz: 64.5,
                  ecf_re_ohms: 610.2,
                  icf_ri_ohms: 840.5,
                  resonance_factor: 11.675,
                });
                const bytes = new TextEncoder().encode(biaJson);
                const rawBuf = encodeSE33Frame({
                  sequenceId: nextSeqId,
                  payloadType: PayloadType.BIO_TELEMETRY,
                  flags: 0x05,
                  payload: bytes,
                });
                onTransmitFrame(decodeSE33Frame(rawBuf, "COLE_COLE_DEMODULATOR"));
              }}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-lg font-bold text-sm shadow-lg shadow-purple-600/20 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4" /> Dispatch Cole-Cole BIA Matrix into S.E.33 Telemetry Frame
            </button>
          </div>
        )}

        {/* MODE 4: Corruption & Anomaly Injection Testing */}
        {activeMode === "corruption" && (
          <div className="space-y-4">
            <div className="bg-red-950/30 border border-red-900/50 p-3 rounded-lg text-red-200">
              <h4 className="font-bold flex items-center gap-2 mb-1">
                <Flame className="w-4 h-4 text-red-400" />
                S.E.33 Protocol Resilience & Anomaly Testing
              </h4>
              <p className="text-slate-400 text-[11px]">
                Inject intentional bitwise corruption to test the Inspector's CRC32 / FNV-1a checksum validator and header length bound checks.
              </p>
            </div>

            <div className="space-y-3 bg-slate-950 p-4 border border-slate-800 rounded-lg">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={corruptMagic}
                  onChange={(e) => setCorruptMagic(e.target.checked)}
                  className="rounded border-slate-700 text-red-500 focus:ring-red-500 w-4 h-4"
                />
                <div>
                  <span className="text-red-300 font-bold">Corrupt Magic Byte (Set to 0x00)</span>
                  <p className="text-slate-500 text-[10px]">
                    Replaces expected 0x33 signature with 0x00 to test frame header validation.
                  </p>
                </div>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={corruptChecksum}
                  onChange={(e) => setCorruptChecksum(e.target.checked)}
                  className="rounded border-slate-700 text-red-500 focus:ring-red-500 w-4 h-4"
                />
                <div>
                  <span className="text-red-300 font-bold">Inject Checksum Mismatch (Bitflip)</span>
                  <p className="text-slate-500 text-[10px]">
                    Flips 64-bit FNV-1a checksum hash to simulate network payload tampering or corruption.
                  </p>
                </div>
              </label>

              <div>
                <label className="text-slate-400 block mb-1">Override Payload Length Field (uint32):</label>
                <input
                  type="number"
                  placeholder="Leave empty for auto or set invalid length"
                  value={overrideLength}
                  onChange={(e) => setOverrideLength(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-red-300 rounded-lg p-2 focus:ring-red-500"
                />
              </div>
            </div>

            <button
              onClick={handleTransmitStandard}
              className="w-full flex items-center justify-center gap-2 py-3 bg-red-600 hover:bg-red-500 text-white rounded-lg font-bold text-sm shadow-lg shadow-red-600/20 transition cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4" /> Inject Corrupted S.E.33 Frame
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
