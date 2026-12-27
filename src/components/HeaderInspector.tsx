import React, { useState, useMemo } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { SE33FrameData, SE33_MAGIC_BYTE } from "../types/se33";
import {
  bytesToHex,
  byteToBinaryString,
  calculateFNV1a64,
  calculateCRC32,
} from "../utils/se33Protocol";
import {
  buildQrMatrix,
  parseSE33QrPayload,
  QrErrorCorrection,
  QrSerializationFormat,
  serializeSE33FrameForQr,
} from "../utils/se33QrSerializer";
import {
  Binary,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Layers,
  Cpu,
  Info,
  Key,
  Database,
  ArrowRight,
  Sparkles,
  Activity,
  Gauge,
  Clock,
  TrendingUp,
  QrCode,
  Copy,
  Check,
  Download,
  Smartphone,
} from "lucide-react";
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

interface HeaderInspectorProps {
  frame: SE33FrameData | null;
  frames?: SE33FrameData[];
  onAnalyzeWithAi?: (frame: SE33FrameData) => void;
}

export const HeaderInspector: React.FC<HeaderInspectorProps> = ({
  frame,
  frames = [],
  onAnalyzeWithAi,
}) => {
  const [selectedByteIndex, setSelectedByteIndex] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<
    "exploded" | "bitwise" | "raw_hex" | "payload" | "latency" | "qr"
  >("exploded");
  const [isLittleEndianView, setIsLittleEndianView] = useState<boolean>(false);
  const [latencyUnit, setLatencyUnit] = useState<"ns" | "us">("ns");
  const [qrFormat, setQrFormat] = useState<QrSerializationFormat>("binary_uri");
  const [qrEcc, setQrEcc] = useState<QrErrorCorrection>("M");
  const [qrCopied, setQrCopied] = useState<boolean>(false);

  // Prepare data points for last 100 frames latency analysis
  const latencyChartData = useMemo(() => {
    const frameList = frames.length > 0 ? frames : (frame ? [frame] : []);
    // Take up to 100 recent frames and reverse to chronological order (oldest to newest)
    const recentFrames = frameList.slice(0, 100).reverse();

    let cumulativeSum = 0;
    return recentFrames.map((f, idx) => {
      const latNs = f.latencyNs || 0;
      cumulativeSum += latNs;
      const rollingAvgNs = Math.round(cumulativeSum / (idx + 1));
      
      // Calculate jitter delta compared to previous frame
      const prevLatNs = idx > 0 ? (recentFrames[idx - 1].latencyNs || 0) : latNs;
      const jitterNs = Math.abs(latNs - prevLatNs);

      const seqStr = `#${f.header.sequenceId.toString()}`;
      
      return {
        seq: seqStr,
        frameIndex: idx + 1,
        latencyNs: latNs,
        rollingAvgNs: rollingAvgNs,
        jitterNs: jitterNs,
        latencyUs: Number((latNs / 1000).toFixed(2)),
        rollingAvgUs: Number((rollingAvgNs / 1000).toFixed(2)),
        jitterUs: Number((jitterNs / 1000).toFixed(2)),
        time: f.formattedTime,
        node: f.sourceNode,
        payloadTypeLabel: f.header.payloadType === 1 ? "HEARTBEAT" : f.header.payloadType === 2 ? "STATE_SYNC" : f.header.payloadType === 4 ? "BIO_TELEMETRY" : "SIGNAL",
      };
    });
  }, [frames, frame]);

  // Overall analytics metrics over last 100 frames
  const totalAnalyzed = latencyChartData.length;
  const avgLatency = useMemo(() => {
    if (totalAnalyzed === 0) return 0;
    return Math.round(latencyChartData.reduce((acc, d) => acc + d.latencyNs, 0) / totalAnalyzed);
  }, [latencyChartData, totalAnalyzed]);

  const maxLatency = useMemo(() => {
    if (totalAnalyzed === 0) return 0;
    return Math.max(...latencyChartData.map((d) => d.latencyNs));
  }, [latencyChartData, totalAnalyzed]);

  const avgJitter = useMemo(() => {
    if (totalAnalyzed === 0) return 0;
    return Math.round(latencyChartData.reduce((acc, d) => acc + d.jitterNs, 0) / totalAnalyzed);
  }, [latencyChartData, totalAnalyzed]);

  const isHighJitter = avgJitter > 1500 || maxLatency > 8000;

  const qrBundle = useMemo(() => {
    if (!frame) return null;
    try {
      const serialized = serializeSE33FrameForQr(frame, qrFormat);
      const matrix = buildQrMatrix(serialized.content, qrEcc);
      const decoded = parseSE33QrPayload(serialized.content);
      const roundTripMatches =
        decoded.header.sequenceId === frame.header.sequenceId &&
        decoded.checksum === frame.checksum &&
        decoded.isValid === frame.isValid;
      return {
        serialized,
        matrix,
        roundTripMatches,
        error: null as string | null,
      };
    } catch (err) {
      return {
        serialized: null,
        matrix: null,
        roundTripMatches: false,
        error: err instanceof Error ? err.message : "Failed to encode frame as QR code.",
      };
    }
  }, [frame, qrFormat, qrEcc]);

  if (!frame) {
    return (
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-8 text-center text-slate-400">
        <Layers className="w-12 h-12 mx-auto mb-3 text-slate-600 animate-pulse" />
        <h3 className="text-lg font-medium text-slate-200">No Frame Selected</h3>
        <p className="text-sm text-slate-500 mt-1">
          Select an S.E.33 binary frame from the live stream log or generate a new frame to inspect header offset structures.
        </p>
      </div>
    );
  }

  const {
    rawBuffer,
    header,
    flagsParsed,
    payload,
    payloadText,
    checksum,
    expectedChecksum,
    isValid,
    statusMessage,
    corruptionType,
  } = frame;

  // Determine section for each byte index
  const getSectionForIndex = (index: number) => {
    if (index === 0) return { name: "MAGIC_BYTE", color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/50" };
    if (index === 1) return { name: "VERSION", color: "bg-cyan-500/20 text-cyan-300 border-cyan-500/50" };
    if (index >= 2 && index <= 9) return { name: "SEQUENCE_ID", color: "bg-indigo-500/20 text-indigo-300 border-indigo-500/50" };
    if (index === 10) return { name: "PAYLOAD_TYPE", color: "bg-purple-500/20 text-purple-300 border-purple-500/50" };
    if (index === 11) return { name: "FLAGS", color: "bg-amber-500/20 text-amber-300 border-amber-500/50" };
    if (index >= 12 && index <= 15) return { name: "PAYLOAD_LENGTH", color: "bg-rose-500/20 text-rose-300 border-rose-500/50" };

    const payloadEnd = 16 + payload.length;
    if (index >= 16 && index < payloadEnd) {
      return { name: "PAYLOAD_DATA", color: "bg-sky-500/20 text-sky-300 border-sky-500/50" };
    }
    return { name: "CHECKSUM_64BIT", color: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/50" };
  };

  const selectedSection =
    selectedByteIndex !== null ? getSectionForIndex(selectedByteIndex) : null;

  const handleCopyQrPayload = async () => {
    if (!qrBundle?.serialized) return;
    try {
      await navigator.clipboard.writeText(qrBundle.serialized.content);
      setQrCopied(true);
      toast.success("Serialized S.E.33 QR Payload Copied", {
        description: `${qrBundle.serialized.byteLength} bytes copied for device handoff.`,
      });
      setTimeout(() => setQrCopied(false), 1800);
    } catch {
      toast.error("Clipboard copy unavailable in this browser context.");
    }
  };

  const handleDownloadQrSvg = async () => {
    if (!qrBundle?.serialized) return;
    try {
      const svgText = await QRCode.toString(qrBundle.serialized.content, {
        type: "svg",
        errorCorrectionLevel: qrEcc,
        margin: 4,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
      const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const fileName = `se33_frame_${header.sequenceId.toString()}_handoff.svg`;
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success("QR SVG Downloaded", { description: fileName });
    } catch (err) {
      toast.error("QR SVG export failed", {
        description: err instanceof Error ? err.message : "Unable to render SVG.",
      });
    }
  };

  const handleDownloadQrPng = async () => {
    if (!qrBundle?.serialized) return;
    try {
      const dataUrl = await QRCode.toDataURL(qrBundle.serialized.content, {
        type: "image/png",
        errorCorrectionLevel: qrEcc,
        margin: 4,
        width: 512,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
      const fileName = `se33_frame_${header.sequenceId.toString()}_handoff.png`;
      const anchor = document.createElement("a");
      anchor.href = dataUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      toast.success("QR PNG Downloaded", { description: fileName });
    } catch (err) {
      toast.error("QR PNG export failed", {
        description: err instanceof Error ? err.message : "Unable to render PNG.",
      });
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Top Banner Header */}
      <div className="bg-slate-950/90 border-b border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-cyan-400">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-base font-semibold text-slate-100">
                S.E.33 Frame Inspector
              </h2>
              <span
                className={`px-2 py-0.5 rounded text-xs font-mono font-medium border ${
                  isValid
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    : "bg-red-500/10 text-red-400 border-red-500/30"
                }`}
              >
                {isValid ? "VALIDATED" : `CORRUPTED (${corruptionType})`}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Sequence ID: <span className="text-cyan-300">#{header.sequenceId.toString()}</span> | Size: {rawBuffer.length} Bytes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onAnalyzeWithAi && (
            <button
              type="button"
              onClick={() => onAnalyzeWithAi(frame)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-lg text-xs font-medium transition shadow-lg shadow-purple-500/20 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Frame Diagnosis
            </button>
          )}

          <div className="flex flex-wrap bg-slate-950 border border-slate-800 rounded-lg p-1 text-xs font-mono gap-1">
            <button
              type="button"
              onClick={() => setActiveTab("exploded")}
              className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === "exploded" ? "bg-slate-800 text-cyan-400 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Exploded Header
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("bitwise")}
              className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === "bitwise" ? "bg-slate-800 text-cyan-400 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Bitwise Exploder
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("raw_hex")}
              className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === "raw_hex" ? "bg-slate-800 text-cyan-400 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Hex Dump
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("payload")}
              className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === "payload" ? "bg-slate-800 text-cyan-400 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Payload JSON
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("latency")}
              className={`px-2.5 py-1 rounded-md transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === "latency" ? "bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              Latency &amp; Jitter (100 Frames)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("qr")}
              className={`px-2.5 py-1 rounded-md transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === "qr" ? "bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <QrCode className="w-3.5 h-3.5 text-cyan-400" />
              QR Handoff
            </button>
          </div>
        </div>
      </div>

      {/* Validation Status Message */}
      <div
        className={`px-4 py-2 text-xs font-mono border-b flex items-center justify-between ${
          isValid
            ? "bg-emerald-950/30 text-emerald-300 border-emerald-900/40"
            : "bg-red-950/40 text-red-300 border-red-900/50"
        }`}
      >
        <div className="flex items-center gap-2">
          {isValid ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 animate-bounce" />
          )}
          <span>{statusMessage}</span>
        </div>
        <span className="text-slate-400">Node: {frame.sourceNode}</span>
      </div>

      <div className="p-5 space-y-6">
        {/* Interactive Binary Byte Map Grid */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Binary className="w-4 h-4 text-cyan-400" />
              S.E.33 Binary Stream Byte Map (Hover / Click to Highlight Offset)
            </h3>
            <div className="flex items-center gap-2 text-xs font-mono">
              <label className="text-slate-400 flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isLittleEndianView}
                  onChange={(e) => setIsLittleEndianView(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-950 text-cyan-500 focus:ring-cyan-500"
                />
                Show Little-Endian Byte Order
              </label>
            </div>
          </div>

          <div className="grid grid-cols-8 sm:grid-cols-16 gap-1.5 p-3 bg-slate-950 border border-slate-800 rounded-lg font-mono text-xs">
            {Array.from(rawBuffer).map((byte, idx) => {
              const sec = getSectionForIndex(idx);
              const isSelected = selectedByteIndex === idx;

              return (
                <button
                  key={idx}
                  onClick={() => setSelectedByteIndex(isSelected ? null : idx)}
                  onMouseEnter={() => setSelectedByteIndex(idx)}
                  className={`group relative flex flex-col items-center justify-center p-1.5 rounded border transition cursor-pointer ${
                    sec.color
                  } ${isSelected ? "ring-2 ring-cyan-400 scale-105 z-10 font-bold" : "opacity-85 hover:opacity-100"}`}
                >
                  <span className="text-[10px] text-slate-500 font-mono">0x{idx.toString(16).padStart(2, "0").toUpperCase()}</span>
                  <span className="text-xs font-bold font-mono">
                    {byte.toString(16).padStart(2, "0").toUpperCase()}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Section Color Legend */}
          <div className="flex flex-wrap gap-2 mt-2 text-[11px] font-mono">
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">Magic Byte (0x00)</span>
            <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">Version (0x01)</span>
            <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">Seq ID [0x02..0x09]</span>
            <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40">Payload Type (0x0A)</span>
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">Flags (0x0B)</span>
            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">Length [0x0C..0x0F]</span>
            <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40">Payload [16..N]</span>
            <span className="px-2 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40">Checksum 64-bit</span>
          </div>
        </div>

        {/* TAB 1: Exploded Header Structure Breakdown */}
        {activeTab === "exploded" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
              {/* Magic Byte */}
              <div
                className={`p-3 rounded-lg border transition ${
                  selectedByteIndex === 0
                    ? "bg-emerald-950/60 border-emerald-400 ring-1 ring-emerald-400"
                    : "bg-slate-950/80 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span>Offset 0x00 (1 Byte)</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px]">
                    MAGIC_BYTE
                  </span>
                </div>
                <div className="text-lg font-bold text-slate-100 flex items-center justify-between">
                  <span>0x{header.magic.toString(16).padStart(2, "0").toUpperCase()}</span>
                  <span className="text-xs text-slate-400">Decimal: {header.magic}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Protocol Identifier. Expected: <code className="text-emerald-300">0x33</code> (S.E.33 signature)
                </p>
              </div>

              {/* Protocol Version */}
              <div
                className={`p-3 rounded-lg border transition ${
                  selectedByteIndex === 1
                    ? "bg-cyan-950/60 border-cyan-400 ring-1 ring-cyan-400"
                    : "bg-slate-950/80 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span>Offset 0x01 (1 Byte)</span>
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 text-[10px]">
                    VERSION
                  </span>
                </div>
                <div className="text-lg font-bold text-slate-100 flex items-center justify-between">
                  <span>0x{header.version.toString(16).padStart(2, "0").toUpperCase()}</span>
                  <span className="text-xs text-slate-400">v{header.version}.0</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Specification Version. Expected: <code className="text-cyan-300">0x01</code>
                </p>
              </div>

              {/* Sequence ID */}
              <div
                className={`p-3 rounded-lg border transition ${
                  selectedByteIndex !== null && selectedByteIndex >= 2 && selectedByteIndex <= 9
                    ? "bg-indigo-950/60 border-indigo-400 ring-1 ring-indigo-400"
                    : "bg-slate-950/80 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span>Offsets 0x02..0x09 (8 Bytes)</span>
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 text-[10px]">
                    SEQUENCE_ID (uint64)
                  </span>
                </div>
                <div className="text-lg font-bold text-indigo-300 truncate">
                  #{header.sequenceId.toString()}
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Monotonic Big-Endian uint64 frame timestamp / counter.
                </p>
              </div>

              {/* Payload Type */}
              <div
                className={`p-3 rounded-lg border transition ${
                  selectedByteIndex === 10
                    ? "bg-purple-950/60 border-purple-400 ring-1 ring-purple-400"
                    : "bg-slate-950/80 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span>Offset 0x0A (1 Byte)</span>
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 text-[10px]">
                    PAYLOAD_TYPE
                  </span>
                </div>
                <div className="text-base font-bold text-purple-300 flex items-center justify-between">
                  <span>0x{header.payloadType.toString(16).padStart(2, "0").toUpperCase()}</span>
                  <span className="text-xs font-semibold">
                    {header.payloadType === 1
                      ? "HEARTBEAT"
                      : header.payloadType === 2
                      ? "STATE_SYNC"
                      : header.payloadType === 3
                      ? "COMMAND"
                      : header.payloadType === 4
                      ? "BIO_TELEMETRY"
                      : header.payloadType === 5
                      ? "PINE_V6_SIGNAL"
                      : "UNKNOWN"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Routes frame decoding to specific engine parser.
                </p>
              </div>

              {/* Flags */}
              <div
                className={`p-3 rounded-lg border transition ${
                  selectedByteIndex === 11
                    ? "bg-amber-950/60 border-amber-400 ring-1 ring-amber-400"
                    : "bg-slate-950/80 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span>Offset 0x0B (1 Byte)</span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 text-[10px]">
                    STATE_FLAGS
                  </span>
                </div>
                <div className="text-base font-bold text-amber-300 flex items-center justify-between">
                  <span>0x{header.flags.toString(16).padStart(2, "0").toUpperCase()}</span>
                  <span className="text-xs font-mono">{byteToBinaryString(header.flags)}</span>
                </div>
                <div className="flex flex-wrap gap-1 mt-2 text-[10px]">
                  {flagsParsed.active && <span className="bg-emerald-500/20 text-emerald-300 px-1 rounded">ACTIVE</span>}
                  {flagsParsed.encrypted && <span className="bg-purple-500/20 text-purple-300 px-1 rounded">ENCRYPTED</span>}
                  {flagsParsed.resonant && <span className="bg-cyan-500/20 text-cyan-300 px-1 rounded">RESONANT</span>}
                  {flagsParsed.holdState && <span className="bg-rose-500/20 text-rose-300 px-1 rounded">HOLD</span>}
                  {flagsParsed.emergency && <span className="bg-red-500/20 text-red-300 px-1 font-bold rounded animate-pulse">EMERGENCY</span>}
                </div>
              </div>

              {/* Payload Length */}
              <div
                className={`p-3 rounded-lg border transition ${
                  selectedByteIndex !== null && selectedByteIndex >= 12 && selectedByteIndex <= 15
                    ? "bg-rose-950/60 border-rose-400 ring-1 ring-rose-400"
                    : "bg-slate-950/80 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span>Offsets 0x0C..0x0F (4 Bytes)</span>
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 text-[10px]">
                    PAYLOAD_LENGTH (uint32)
                  </span>
                </div>
                <div className="text-lg font-bold text-rose-300">
                  {header.payloadLength} Bytes
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Big-Endian uint32 declaring dynamic payload byte size.
                </p>
              </div>
            </div>

            {/* Checksum Verification Section */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs">
              <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
                <span className="text-slate-300 font-semibold flex items-center gap-2">
                  <Key className="w-4 h-4 text-fuchsia-400" />
                  S.E.33 Checksum Verification (64-Bit FNV-1a Hash)
                </span>
                <span className="text-slate-500 text-[11px]">Offset: 16 + Payload Length (8 Bytes)</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3 bg-slate-900 rounded-lg border border-slate-800">
                  <div className="text-slate-400 text-[11px] mb-1">Frame Stored Checksum:</div>
                  <div className="text-sm font-bold text-fuchsia-300 truncate">
                    0x{checksum.toString(16).padStart(16, "0").toUpperCase()}
                  </div>
                </div>

                <div className="p-3 bg-slate-900 rounded-lg border border-slate-800">
                  <div className="text-slate-400 text-[11px] mb-1">Calculated Header+Payload Hash:</div>
                  <div className={`text-sm font-bold truncate ${checksum === expectedChecksum ? "text-emerald-400" : "text-red-400"}`}>
                    0x{expectedChecksum.toString(16).padStart(16, "0").toUpperCase()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Bitwise Flags Exploder */}
        {activeTab === "bitwise" && (
          <div className="space-y-4">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono">
              <h3 className="text-xs uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <Binary className="w-4 h-4 text-amber-400" />
                State Flags Byte (Offset 0x0B) Bit Breakdown: <span className="text-amber-300 font-bold">0x{header.flags.toString(16).padStart(2, "0").toUpperCase()}</span> ({byteToBinaryString(header.flags)})
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                {[
                  { bit: 7, label: "Res2 (0x80)", val: flagsParsed.reserved2, color: "text-slate-500" },
                  { bit: 6, label: "Res1 (0x40)", val: flagsParsed.reserved1, color: "text-slate-500" },
                  { bit: 5, label: "Compressed (0x20)", val: flagsParsed.compressed, color: "text-sky-400" },
                  { bit: 4, label: "Emergency (0x10)", val: flagsParsed.emergency, color: "text-red-400 animate-pulse" },
                  { bit: 3, label: "Hold (0x08)", val: flagsParsed.holdState, color: "text-rose-400" },
                  { bit: 2, label: "Resonant (0x04)", val: flagsParsed.resonant, color: "text-cyan-400" },
                  { bit: 1, label: "Encrypted (0x02)", val: flagsParsed.encrypted, color: "text-purple-400" },
                  { bit: 0, label: "Active (0x01)", val: flagsParsed.active, color: "text-emerald-400" },
                ].map((b) => (
                  <div
                    key={b.bit}
                    className={`p-3 rounded-lg border text-center transition ${
                      b.val
                        ? "bg-slate-900 border-amber-500/50 shadow-lg shadow-amber-500/10"
                        : "bg-slate-950 border-slate-800 opacity-60"
                    }`}
                  >
                    <div className="text-[10px] text-slate-500">Bit {b.bit}</div>
                    <div className={`text-xl font-bold my-1 ${b.val ? b.color : "text-slate-600"}`}>
                      {b.val ? "1" : "0"}
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">{b.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Magic Byte Bitwise */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs">
              <h3 className="text-xs uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-400" />
                Magic Byte S.E.33 Identifier: <span className="text-emerald-300 font-bold">0x33</span> (Decimal: 51)
              </h3>
              <div className="flex items-center gap-2 font-mono text-base font-bold text-emerald-400 bg-slate-900 p-3 rounded-lg border border-slate-800">
                <span className="text-slate-500 text-xs">Binary Representation:</span>
                <span>0011 0011</span>
                <span className="text-xs font-normal text-slate-400 ml-auto">
                  High Nibble: 0x3 (0011) | Low Nibble: 0x3 (0011)
                </span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Hex Dump View */}
        {activeTab === "raw_hex" && (
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs overflow-x-auto">
            <div className="text-slate-400 mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
              <span>RAW BINARY HEX DUMP (16 Bytes/Row)</span>
              <span>Total Length: {rawBuffer.length} Bytes</span>
            </div>

            <div className="space-y-1">
              {Array.from({ length: Math.ceil(rawBuffer.length / 16) }).map((_, rowIdx) => {
                const offset = rowIdx * 16;
                const slice = rawBuffer.subarray(offset, offset + 16);
                const hexPart = bytesToHex(slice, 1);
                const asciiPart = Array.from(slice)
                  .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : "."))
                  .join("");

                return (
                  <div key={rowIdx} className="flex items-center gap-4 hover:bg-slate-900/80 px-2 py-1 rounded">
                    <span className="text-slate-500 w-16 select-none">
                      0x{offset.toString(16).padStart(4, "0").toUpperCase()}:
                    </span>
                    <span className="text-cyan-300 font-medium tracking-wide flex-1">
                      {hexPart.padEnd(47, " ")}
                    </span>
                    <span className="text-slate-400 font-mono w-24 border-l border-slate-800 pl-3">
                      {asciiPart}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: Payload Content View */}
        {activeTab === "payload" && (
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs space-y-3">
            <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-2">
              <span className="flex items-center gap-2 text-slate-200 font-semibold">
                <Database className="w-4 h-4 text-sky-400" />
                Decoded Dynamic Payload ({payload.length} Bytes)
              </span>
              <span className="text-sky-300">Format: UTF-8 / JSON</span>
            </div>

            <pre className="bg-slate-900 p-4 rounded-lg border border-slate-800 text-sky-200 overflow-x-auto whitespace-pre-wrap">
              {frame.payloadParsed
                ? JSON.stringify(frame.payloadParsed, null, 2)
                : payloadText || "[Empty Payload]"}
            </pre>
          </div>
        )}

        {/* TAB 5: Processing Latency & Stream Jitter Recharts Line Chart */}
        {activeTab === "latency" && (
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2 uppercase tracking-wider">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  Real-Time Processing Latency & Jitter Monitor (Last {totalAnalyzed} Frames)
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Delta between frame timestamp and stream receipt | Identifies processing spikes and stream bottlenecks
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-[11px]">
                  <button
                    onClick={() => setLatencyUnit("ns")}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer transition ${
                      latencyUnit === "ns" ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Nanoseconds (ns)
                  </button>
                  <button
                    onClick={() => setLatencyUnit("us")}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer transition ${
                      latencyUnit === "us" ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Microseconds (&mu;s)
                  </button>
                </div>
              </div>
            </div>

            {/* KPI Analytics Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                <div className="text-slate-400 flex items-center gap-1 text-[11px]">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" />
                  Avg Processing Latency
                </div>
                <div className="text-base font-bold text-cyan-300">
                  {latencyUnit === "ns" ? `${avgLatency} ns` : `${(avgLatency / 1000).toFixed(2)} \u03BCs`}
                </div>
              </div>

              <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                <div className="text-slate-400 flex items-center gap-1 text-[11px]">
                  <TrendingUp className="w-3.5 h-3.5 text-purple-400" />
                  Peak Latency Spike
                </div>
                <div className="text-base font-bold text-purple-300">
                  {latencyUnit === "ns" ? `${maxLatency} ns` : `${(maxLatency / 1000).toFixed(2)} \u03BCs`}
                </div>
              </div>

              <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                <div className="text-slate-400 flex items-center gap-1 text-[11px]">
                  <Activity className="w-3.5 h-3.5 text-indigo-400" />
                  Avg Jitter (&Delta; Frame)
                </div>
                <div className="text-base font-bold text-indigo-300">
                  {latencyUnit === "ns" ? `${avgJitter} ns` : `${(avgJitter / 1000).toFixed(2)} \u03BCs`}
                </div>
              </div>

              <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                <div className="text-slate-400 flex items-center gap-1 text-[11px]">
                  <Gauge className="w-3.5 h-3.5 text-emerald-400" />
                  Stream Performance
                </div>
                <div className="text-xs font-bold">
                  {isHighJitter ? (
                    <span className="text-amber-400 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> JITTER / HIGH LATENCY
                    </span>
                  ) : (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> OPTIMAL THROUGHPUT
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Recharts Latency & Jitter Line Chart Container */}
            <div className="h-64 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={latencyChartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="seq"
                    stroke="#64748b"
                    fontSize={10}
                    tickLine={false}
                    interval={Math.max(1, Math.floor(latencyChartData.length / 10))}
                  />
                  <YAxis
                    stroke="#64748b"
                    fontSize={10}
                    unit={latencyUnit}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        const dataItem = payload[0].payload;
                        return (
                          <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg shadow-xl font-mono text-xs space-y-1.5">
                            <div className="flex items-center justify-between border-b border-slate-800 pb-1 gap-4">
                              <span className="text-cyan-300 font-bold">{label}</span>
                              <span className="text-slate-400 text-[10px]">{dataItem.time}</span>
                            </div>
                            <div className="text-slate-300 flex justify-between gap-4">
                              <span>Raw Latency:</span>
                              <span className="text-cyan-300 font-bold">
                                {latencyUnit === "ns" ? `${dataItem.latencyNs} ns` : `${dataItem.latencyUs} \u03BCs`}
                              </span>
                            </div>
                            <div className="text-slate-300 flex justify-between gap-4">
                              <span>Rolling Avg (100f):</span>
                              <span className="text-indigo-300 font-bold">
                                {latencyUnit === "ns" ? `${dataItem.rollingAvgNs} ns` : `${dataItem.rollingAvgUs} \u03BCs`}
                              </span>
                            </div>
                            <div className="text-slate-300 flex justify-between gap-4">
                              <span>Frame Jitter (&Delta;):</span>
                              <span className="text-purple-300 font-bold">
                                {latencyUnit === "ns" ? `${dataItem.jitterNs} ns` : `${dataItem.jitterUs} \u03BCs`}
                              </span>
                            </div>
                            <div className="text-slate-500 text-[10px] pt-1 border-t border-slate-800/80">
                              Payload: {dataItem.payloadTypeLabel} | Node: {dataItem.node}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                    formatter={(value) => <span className="text-slate-300">{value}</span>}
                  />
                  {/* Reference line for average latency benchmark */}
                  <ReferenceLine
                    y={latencyUnit === "ns" ? avgLatency : Number((avgLatency / 1000).toFixed(2))}
                    label={{
                      value: `Avg (${latencyUnit === "ns" ? avgLatency + "ns" : (avgLatency / 1000).toFixed(2) + "\u03BCs"})`,
                      fill: "#38bdf8",
                      fontSize: 10,
                      position: "top",
                    }}
                    stroke="#38bdf8"
                    strokeDasharray="3 3"
                  />
                  <Line
                    type="monotone"
                    dataKey={latencyUnit === "ns" ? "latencyNs" : "latencyUs"}
                    name={`Frame Processing Latency (${latencyUnit})`}
                    stroke="#06b6d4"
                    strokeWidth={2}
                    dot={{ r: 2, fill: "#06b6d4" }}
                    activeDot={{ r: 5, fill: "#38bdf8", stroke: "#0284c7" }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey={latencyUnit === "ns" ? "rollingAvgNs" : "rollingAvgUs"}
                    name={`Rolling Average Latency (${latencyUnit})`}
                    stroke="#818cf8"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey={latencyUnit === "ns" ? "jitterNs" : "jitterUs"}
                    name={`Stream Jitter Delta (${latencyUnit})`}
                    stroke="#c084fc"
                    strokeWidth={1.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
        {/* TAB 6: Physical Device QR Code Handoff */}
        {activeTab === "qr" && (
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-5 font-mono text-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-cyan-400" />
                  Optical QR Frame Handoff
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Serialized S.E.33 binary frame encoded per ISO/IEC 18004 for camera capture &amp; offline device transfer
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="QR Serialization Format"
                  className="inline-flex bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => setQrFormat("binary_uri")}
                    className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition whitespace-nowrap shrink-0 ${
                      qrFormat === "binary_uri"
                        ? "bg-cyan-500/20 text-cyan-300"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Binary URI
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrFormat("json_envelope")}
                    className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition whitespace-nowrap shrink-0 ${
                      qrFormat === "json_envelope"
                        ? "bg-cyan-500/20 text-cyan-300"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    JSON Envelope
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="QR Error Correction Level"
                  className="inline-flex bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-[11px]"
                >
                  {(["L", "M", "Q", "H"] as const).map((ecc) => (
                    <button
                      key={ecc}
                      type="button"
                      onClick={() => setQrEcc(ecc)}
                      title={`Error Correction Level ${ecc}`}
                      className={`px-2 py-1 rounded font-semibold cursor-pointer transition whitespace-nowrap shrink-0 ${
                        qrEcc === ecc
                          ? "bg-slate-800 text-cyan-300"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      EC:{ecc}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {qrBundle?.error || !qrBundle?.matrix || !qrBundle.serialized ? (
              <div className="p-4 rounded-lg border border-red-500/40 bg-red-950/30 text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{qrBundle?.error ?? "Unable to serialize selected S.E.33 frame into a QR matrix."}</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* High-contrast ISO Quiet-Zone QR Plate */}
                <div className="lg:col-span-5 flex flex-col items-center space-y-3">
                  <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-lg w-full max-w-[280px] aspect-square flex items-center justify-center">
                    <svg
                      role="img"
                      aria-label={`QR Code for S.E.33 Frame #${header.sequenceId.toString()}`}
                      viewBox={`-4 -4 ${qrBundle.matrix.size + 8} ${qrBundle.matrix.size + 8}`}
                      className="w-full h-full"
                      shapeRendering="crispEdges"
                    >
                      <rect
                        x={-4}
                        y={-4}
                        width={qrBundle.matrix.size + 8}
                        height={qrBundle.matrix.size + 8}
                        fill="#ffffff"
                      />
                      {qrBundle.matrix.rows.map((row, rIdx) =>
                        row.map((isDark, cIdx) =>
                          isDark ? (
                            <rect
                              key={`${rIdx}-${cIdx}`}
                              x={cIdx}
                              y={rIdx}
                              width={1}
                              height={1}
                              fill="#0f172a"
                            />
                          ) : null
                        )
                      )}
                    </svg>
                  </div>

                  <div className="text-[11px] text-slate-400 text-center tabular-nums">
                    QR v{qrBundle.matrix.version} · {qrBundle.matrix.size}×{qrBundle.matrix.size} modules · EC Level {qrEcc}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                    <button
                      type="button"
                      onClick={handleCopyQrPayload}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {qrCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-cyan-400" />
                      )}
                      <span>{qrCopied ? "Copied" : "Copy Payload"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadQrSvg}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Download SVG</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadQrPng}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Download PNG</span>
                    </button>
                  </div>
                </div>

                {/* Handoff Telemetry & Round-Trip Verification Panel */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                      <div className="text-[11px] text-slate-400">Sequence ID</div>
                      <div className="text-sm font-bold text-cyan-300 truncate">
                        #{header.sequenceId.toString()}
                      </div>
                    </div>

                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                      <div className="text-[11px] text-slate-400">QR Payload Size</div>
                      <div className="text-sm font-bold text-slate-100">
                        {qrBundle.serialized.byteLength} B
                      </div>
                    </div>

                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                      <div className="text-[11px] text-slate-400">Raw Binary Frame</div>
                      <div className="text-sm font-bold text-slate-100">
                        {rawBuffer.length} B
                      </div>
                    </div>

                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                      <div className="text-[11px] text-slate-400">Round-Trip Parity</div>
                      <div
                        className={`text-xs font-bold flex items-center gap-1 ${
                          qrBundle.roundTripMatches ? "text-emerald-400" : "text-amber-400"
                        }`}
                      >
                        {qrBundle.roundTripMatches ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>VERIFIED</span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>CHECK</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {qrBundle.serialized.truncated && (
                    <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-950/30 text-amber-200 text-[11px] flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        Large frame payload trimmed parsed JSON preview to stay within QR scan density; full rawHex binary stream remains intact.
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        Serialized Stream ({qrFormat === "binary_uri" ? "se33://v1/hex" : "JSON Envelope"})
                      </span>
                      <span className="tabular-nums">
                        FNV-1a-64: 0x{checksum.toString(16).padStart(16, "0").toUpperCase()}
                      </span>
                    </div>
                    <pre className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-cyan-200 overflow-x-auto max-h-48 whitespace-pre-wrap break-all select-all">
                      {qrBundle.serialized.content}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
