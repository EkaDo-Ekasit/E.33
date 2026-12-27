import React, { useState } from "react";
import { SE33FrameData, PayloadType, PAYLOAD_TYPE_LABELS } from "../types/se33";
import {
  Activity,
  Play,
  Pause,
  RotateCcw,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Download,
  Zap,
  Sliders,
  Database,
  ArrowUpRight,
} from "lucide-react";

interface FrameLogTableProps {
  frames: SE33FrameData[];
  selectedFrameId: string | null;
  onSelectFrame: (frame: SE33FrameData) => void;
  isStreaming: boolean;
  onToggleStreaming: () => void;
  streamRateHz: number;
  onChangeStreamRate: (hz: number) => void;
  onClearLogs: () => void;
  onLoadSamples: () => void;
  onExportCsvSuccess?: (count: number) => void;
}

export const FrameLogTable: React.FC<FrameLogTableProps> = ({
  frames,
  selectedFrameId,
  onSelectFrame,
  isStreaming,
  onToggleStreaming,
  streamRateHz,
  onChangeStreamRate,
  onClearLogs,
  onLoadSamples,
  onExportCsvSuccess,
}) => {
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("ALL");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [toastMessage, setToastMessage] = useState<{ text: string; count: number } | null>(null);

  const filteredFrames = frames.filter((frame) => {
    // Search matching
    const matchesSearch =
      searchTerm === "" ||
      frame.header.sequenceId.toString().includes(searchTerm) ||
      frame.sourceNode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      frame.payloadText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      frame.id.includes(searchTerm);

    // Type matching
    const matchesType =
      filterType === "ALL" || frame.header.payloadType.toString() === filterType;

    // Status matching
    const matchesStatus =
      filterStatus === "ALL" ||
      (filterStatus === "VALID" && frame.isValid) ||
      (filterStatus === "CORRUPTED" && !frame.isValid);

    return matchesSearch && matchesType && matchesStatus;
  });

  const exportToJson = () => {
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(
        JSON.stringify(
          filteredFrames.map((f) => ({
            sequenceId: f.header.sequenceId.toString(),
            payloadType: f.header.payloadType,
            isValid: f.isValid,
            payloadText: f.payloadText,
            checksum: f.checksum.toString(16),
            time: f.formattedTime,
            latencyNs: f.latencyNs,
            sourceNode: f.sourceNode,
          })),
          null,
          2
        )
      );
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `se33_telemetry_stream_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const exportToCsv = () => {
    const headers = [
      "SequenceID",
      "Timestamp",
      "PayloadType",
      "Status",
      "SourceNode",
      "LatencyNs",
      "Checksum",
      "PayloadText",
    ];

    const rows = filteredFrames.map((f) => {
      const typeStr =
        f.header.payloadType === 1
          ? "HEARTBEAT"
          : f.header.payloadType === 2
          ? "STATE_SYNC"
          : f.header.payloadType === 3
          ? "COMMAND"
          : f.header.payloadType === 4
          ? "BIO_TELEMETRY"
          : f.header.payloadType === 5
          ? "PINE_SIGNAL"
          : `0x${f.header.payloadType.toString(16)}`;

      const cleanPayload = `"${(f.payloadText || "").replace(/"/g, '""')}"`;
      return [
        f.header.sequenceId.toString(),
        f.formattedTime,
        typeStr,
        f.isValid ? "OK" : f.corruptionType || "CORRUPTED",
        f.sourceNode,
        (f.latencyNs || 0).toString(),
        `0x${f.checksum.toString(16)}`,
        cleanPayload,
      ].join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent([headers.join(","), ...rows].join("\n"));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", csvContent);
    downloadAnchor.setAttribute("download", `se33_telemetry_filtered_${Date.now()}.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    // Trigger toast notification
    const count = filteredFrames.length;
    if (onExportCsvSuccess) {
      onExportCsvSuccess(count);
    }

    setToastMessage({
      text: `Exported ${count} frame${count === 1 ? "" : "s"} to CSV file successfully!`,
      count,
    });

    // Auto dismiss toast after 4 seconds
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const avgLatencyNs =
    frames.length > 0
      ? Math.round(frames.reduce((acc, f) => acc + (f.latencyNs || 0), 0) / frames.length)
      : 0;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl relative">
      {/* Toast Notification for CSV Export */}
      {toastMessage && (
        <div className="bg-emerald-950/95 border-b border-emerald-500/60 px-4 py-3 font-mono text-xs text-emerald-200 flex items-center justify-between shadow-2xl transition-all animate-in fade-in slide-in-from-top duration-300 z-30">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-emerald-500/20 border border-emerald-500/40 rounded-lg text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-slate-100">CSV Export Complete:</span>{" "}
              <span className="text-emerald-300">{toastMessage.text}</span>
            </div>
            <span className="ml-2 px-2 py-0.5 rounded font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px]">
              {toastMessage.count} FRAMES
            </span>
          </div>

          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-slate-200 text-xs font-bold px-2 py-1 rounded bg-slate-900/60 border border-slate-800 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Stream Control Bar */}
      <div className="bg-slate-950 p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-400">
            <Activity className={`w-5 h-5 ${isStreaming ? "animate-spin text-emerald-400" : ""}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-sm font-semibold text-slate-100">
                S.E.33 Real-Time Telemetry Stream
              </h2>
              <span
                className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium ${
                  isStreaming
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isStreaming ? "bg-emerald-400 animate-ping" : "bg-amber-400"}`} />
                {isStreaming ? "STREAMING LIVE" : "PAUSED"}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Total Logged: <span className="text-cyan-300 font-bold">{frames.length}</span> frames | Avg Latency: <span className="text-emerald-400 font-bold">{avgLatencyNs}ns</span> ({(avgLatencyNs / 1000).toFixed(2)}µs) | Buffer: {(frames.length * 28 / 1024).toFixed(1)} KB
            </p>
          </div>
        </div>

        {/* Streaming Rate & Controls */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg">
            <Sliders className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-400">Freq:</span>
            <input
              type="range"
              min="1"
              max="20"
              value={streamRateHz}
              onChange={(e) => onChangeStreamRate(Number(e.target.value))}
              className="w-20 accent-cyan-500 cursor-pointer"
            />
            <span className="text-cyan-300 font-bold w-10">{streamRateHz} Hz</span>
          </div>

          <button
            onClick={onToggleStreaming}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition shadow-lg ${
              isStreaming
                ? "bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/20"
                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20"
            }`}
          >
            {isStreaming ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause Stream
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Start Telemetry
              </>
            )}
          </button>

          <button
            onClick={onLoadSamples}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition border border-slate-700"
          >
            <Database className="w-3.5 h-3.5 text-cyan-400" /> Reset Samples
          </button>

          <button
            onClick={onClearLogs}
            className="p-1.5 bg-slate-800 hover:bg-red-950/50 hover:text-red-300 text-slate-400 rounded-lg transition border border-slate-700"
            title="Clear All Logs"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={exportToJson}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition border border-slate-700 flex items-center gap-1"
            title="Export Frames JSON"
          >
            <Download className="w-4 h-4" /> JSON
          </button>

          <button
            onClick={exportToCsv}
            className="px-2.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold rounded-lg transition border border-cyan-500 flex items-center gap-1.5 shadow-md shadow-cyan-600/20"
            title="Export Currently Filtered Frames as CSV"
          >
            <Download className="w-4 h-4" /> Download CSV ({filteredFrames.length})
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-slate-900/90 p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex items-center gap-2 flex-1 min-w-[240px] bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg">
          <Search className="w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Filter Seq ID, Node, or Payload text..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none w-full text-xs"
          />
        </div>

        <div className="flex items-center gap-3">
          {/* Payload Type Dropdown Selector */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:ring-cyan-500 font-mono"
            >
              <option value="ALL">All Payload Types</option>
              <option value="1">0x01 HEARTBEAT</option>
              <option value="2">0x02 STATE_SYNC</option>
              <option value="3">0x03 COMMAND</option>
              <option value="4">0x04 BIO_TELEMETRY</option>
              <option value="5">0x05 PINE_V6_SIGNAL</option>
            </select>
          </div>

          {/* Validation Status Filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-950 border border-slate-800 text-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:ring-cyan-500 font-mono"
          >
            <option value="ALL">All Status</option>
            <option value="VALID">Valid Frames Only</option>
            <option value="CORRUPTED">Corrupted / Anomaly Only</option>
          </select>
        </div>
      </div>

      {/* PayloadType Quick Filter Pills */}
      <div className="bg-slate-950/60 px-3 py-2 border-b border-slate-800 flex flex-wrap items-center gap-1.5 text-xs font-mono">
        <span className="text-slate-500 mr-1 flex items-center gap-1 text-[11px]">
          <Filter className="w-3 h-3 text-slate-400" /> Payload Type:
        </span>

        {[
          { id: "ALL", label: "ALL TYPES", typeVal: null },
          { id: "1", label: "0x01 HEARTBEAT", typeVal: 1, color: "hover:border-purple-500/50" },
          { id: "2", label: "0x02 STATE_SYNC", typeVal: 2, color: "hover:border-cyan-500/50" },
          { id: "3", label: "0x03 COMMAND", typeVal: 3, color: "hover:border-amber-500/50" },
          { id: "4", label: "0x04 BIO_TELEMETRY", typeVal: 4, color: "hover:border-rose-500/50" },
          { id: "5", label: "0x05 PINE_SIGNAL", typeVal: 5, color: "hover:border-indigo-500/50" },
        ].map((pill) => {
          const isSelected = filterType === pill.id;
          const count =
            pill.id === "ALL"
              ? frames.length
              : frames.filter((f) => f.header.payloadType === pill.typeVal).length;

          return (
            <button
              key={pill.id}
              onClick={() => setFilterType(pill.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                isSelected
                  ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-sm shadow-cyan-500/20"
                  : "bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                  isSelected ? "bg-cyan-500/30 text-cyan-200" : "bg-slate-800 text-slate-500"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Table List View */}
      <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
        <table className="w-full text-left font-mono text-xs border-collapse">
          <thead className="bg-slate-950/90 text-slate-400 uppercase tracking-wider sticky top-0 border-b border-slate-800 z-10 select-none">
            <tr>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Sequence ID</th>
              <th className="py-2.5 px-3">Payload Type</th>
              <th className="py-2.5 px-3">Flags</th>
              <th className="py-2.5 px-3">Payload Preview</th>
              <th className="py-2.5 px-3">Node / Latency</th>
              <th className="py-2.5 px-3 text-right">Checksum</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-800/60 bg-slate-900/50">
            {filteredFrames.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500 font-sans">
                  No frames match the current search or filter criteria.
                </td>
              </tr>
            ) : (
              filteredFrames.map((frame) => {
                const isSelected = frame.id === selectedFrameId;

                return (
                  <tr
                    key={frame.id}
                    onClick={() => onSelectFrame(frame)}
                    className={`cursor-pointer transition hover:bg-slate-800/80 ${
                      isSelected
                        ? "bg-cyan-950/40 text-cyan-200 border-l-4 border-l-cyan-400"
                        : "text-slate-300"
                    }`}
                  >
                    {/* Status */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      {frame.isValid ? (
                        <span className="flex items-center gap-1 text-emerald-400 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> OK
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-red-400 text-[11px] font-semibold animate-pulse">
                          <AlertTriangle className="w-3.5 h-3.5" /> {frame.corruptionType}
                        </span>
                      )}
                    </td>

                    {/* Seq ID */}
                    <td className="py-2 px-3 font-bold text-slate-100 whitespace-nowrap">
                      #{frame.header.sequenceId.toString()}
                    </td>

                    {/* Payload Type */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-500/10 text-purple-300 border border-purple-500/30">
                        {frame.header.payloadType === 1
                          ? "HEARTBEAT"
                          : frame.header.payloadType === 2
                          ? "STATE_SYNC"
                          : frame.header.payloadType === 3
                          ? "COMMAND"
                          : frame.header.payloadType === 4
                          ? "BIO_TELEMETRY"
                          : frame.header.payloadType === 5
                          ? "PINE_SIGNAL"
                          : `0x${frame.header.payloadType.toString(16)}`}
                      </span>
                    </td>

                    {/* Flags */}
                    <td className="py-2 px-3 whitespace-nowrap text-amber-300 font-mono">
                      0x{frame.header.flags.toString(16).padStart(2, "0").toUpperCase()}
                    </td>

                    {/* Payload Preview */}
                    <td className="py-2 px-3 max-w-[220px] truncate text-slate-400 text-[11px]">
                      {frame.payloadText}
                    </td>

                    {/* Node / Latency */}
                    <td className="py-2 px-3 whitespace-nowrap text-slate-400 text-[11px]">
                      {frame.sourceNode}{" "}
                      <span className="text-cyan-400">({frame.latencyNs}ns)</span>
                    </td>

                    {/* Checksum */}
                    <td className="py-2 px-3 text-right whitespace-nowrap font-mono text-fuchsia-300 text-[11px]">
                      0x{frame.checksum.toString(16).substring(0, 8)}...
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
