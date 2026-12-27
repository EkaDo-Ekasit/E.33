import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Layers,
  PauseCircle,
  Play,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  Zap,
} from "lucide-react";
import {
  BG_CHANNEL_NODES,
  BG_RUNTIME_GOVERNANCE,
  BgCapabilities,
  BgJobKind,
  BgQueuedJob,
  BgRuntimeLedgerEntry,
  BgRuntimeSnapshot,
  runAllBgRuntimeSelfTests,
  verifyBgRuntimeLedger,
} from "../utils/backgroundRuntimeCircuit";

interface BackgroundRuntimeCircuitViewProps {
  snapshot: BgRuntimeSnapshot;
  capabilities: BgCapabilities;
  jobs: BgQueuedJob[];
  ledger: BgRuntimeLedgerEntry[];
  streamFrameCount: number;
  isStreamOnline: boolean;
  hasGeoFix: boolean;
  onStartWorker: () => void;
  onPauseWorker: () => void;
  onTickNow: () => void;
  onChangeInterval: (ms: number) => void;
  onRegisterSw: () => void;
  onPingSw: () => void;
  onToggleWakeLock: () => void;
  onEnqueueJob: (kind: BgJobKind, label: string, payload: string) => void;
  onFlushQueue: () => void;
  onClearCompletedJobs: () => void;
  onEmitFrame: () => void;
  onTriggerKhandhaIntake: () => void;
  onTriggerMasterExport?: () => void;
}

const NODE_POSITIONS: Record<
  (typeof BG_CHANNEL_NODES)[number]["id"],
  { x: number; y: number }
> = {
  WEB_WORKER: { x: 115, y: 78 },
  SERVICE_WORKER: { x: 315, y: 78 },
  OFFLINE_QUEUE: { x: 515, y: 78 },
  CROSS_TAB_BUS: { x: 715, y: 78 },
  PAGE_LIFECYCLE: { x: 115, y: 214 },
  WAKE_LOCK: { x: 315, y: 214 },
  SE33_MIRROR: { x: 515, y: 214 },
  KHANDHA_EXPORT: { x: 715, y: 214 },
};

const EDGES: Array<{
  from: (typeof BG_CHANNEL_NODES)[number]["id"];
  to: (typeof BG_CHANNEL_NODES)[number]["id"];
  color: string;
}> = [
  { from: "WEB_WORKER", to: "SERVICE_WORKER", color: "#06b6d4" },
  { from: "SERVICE_WORKER", to: "OFFLINE_QUEUE", color: "#10b981" },
  { from: "OFFLINE_QUEUE", to: "CROSS_TAB_BUS", color: "#8b5cf6" },
  { from: "PAGE_LIFECYCLE", to: "WEB_WORKER", color: "#38bdf8" },
  { from: "PAGE_LIFECYCLE", to: "WAKE_LOCK", color: "#f59e0b" },
  { from: "WAKE_LOCK", to: "SE33_MIRROR", color: "#10b981" },
  { from: "OFFLINE_QUEUE", to: "SE33_MIRROR", color: "#06b6d4" },
  { from: "CROSS_TAB_BUS", to: "KHANDHA_EXPORT", color: "#a78bfa" },
  { from: "SE33_MIRROR", to: "KHANDHA_EXPORT", color: "#34d399" },
];

export const BackgroundRuntimeCircuitView: React.FC<
  BackgroundRuntimeCircuitViewProps
> = ({
  snapshot,
  capabilities,
  jobs,
  ledger,
  streamFrameCount,
  isStreamOnline,
  hasGeoFix,
  onStartWorker,
  onPauseWorker,
  onTickNow,
  onChangeInterval,
  onRegisterSw,
  onPingSw,
  onToggleWakeLock,
  onEnqueueJob,
  onFlushQueue,
  onClearCompletedJobs,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
}) => {
  const [selectedJobKind, setSelectedJobKind] =
    useState<BgJobKind>("CHECKSUM_VERIFY");
  const [jobPayload, setJobPayload] = useState<string>(
    "NS-TC-000001::BG_HEARTBEAT_VERIFY"
  );

  const ledgerVerify = useMemo(() => verifyBgRuntimeLedger(ledger), [ledger]);
  const selfTests = useMemo(() => runAllBgRuntimeSelfTests(), []);

  const isWorkerActive =
    snapshot.workerStatus === "RUNNING" ||
    snapshot.workerStatus === "FALLBACK_TIMER";

  const getNodeActive = (
    id: (typeof BG_CHANNEL_NODES)[number]["id"]
  ): { ok: boolean; statusText: string } => {
    switch (id) {
      case "WEB_WORKER":
        return {
          ok: isWorkerActive,
          statusText: `${snapshot.workerStatus} (${snapshot.workerTicks})`,
        };
      case "SERVICE_WORKER":
        return {
          ok: snapshot.swStatus === "ACTIVE",
          statusText: `${snapshot.swStatus}`,
        };
      case "OFFLINE_QUEUE":
        return {
          ok: snapshot.isOnline || snapshot.jobsQueued > 0,
          statusText: `Q:${snapshot.jobsQueued} | OK:${snapshot.jobsCompleted}`,
        };
      case "CROSS_TAB_BUS":
        return {
          ok: capabilities.broadcastChannel,
          statusText: `Tabs:${snapshot.peerTabsSeen + 1} | Msg:${snapshot.crossTabMessages}`,
        };
      case "PAGE_LIFECYCLE":
        return {
          ok: snapshot.isOnline,
          statusText: `${snapshot.visibilityState.toUpperCase()} | ${snapshot.isOnline ? "ONLINE" : "OFFLINE"}`,
        };
      case "WAKE_LOCK":
        return {
          ok: snapshot.wakeLockActive,
          statusText: snapshot.wakeLockActive ? "LOCKED" : "RELEASED",
        };
      case "SE33_MIRROR":
        return {
          ok: isStreamOnline,
          statusText: `F:${streamFrameCount} | GPS:${hasGeoFix ? "FIX" : "WAIT"}`,
        };
      case "KHANDHA_EXPORT":
        return {
          ok: ledgerVerify.valid,
          statusText: `Log:${ledger.length} | §[51]`,
        };
    }
  };

  const handleDispatchCustomJob = () => {
    const labelMap: Record<BgJobKind, string> = {
      CHECKSUM_VERIFY: "FNV-1a Checksum",
      INTEGRITY_AUDIT: "PEANYA Parity Audit",
      TELEMETRY_SYNC: "Telemetry Sync Prep",
      LEDGER_COMPACT_CHECK: "Ledger Integrity Check",
    };
    onEnqueueJob(
      selectedJobKind,
      labelMap[selectedJobKind],
      jobPayload.trim() || `BG_${Date.now()}`
    );
  };

  const capRows = [
    { label: "Dedicated Web Worker", ok: capabilities.webWorker },
    { label: "Service Worker (/sw-bg-circuit.js)", ok: capabilities.serviceWorker },
    { label: "Background Sync API", ok: capabilities.backgroundSync },
    { label: "Periodic Background Sync", ok: capabilities.periodicSync },
    { label: "BroadcastChannel Cross-Tab", ok: capabilities.broadcastChannel },
    { label: "Screen Wake Lock API", ok: capabilities.wakeLock },
    { label: "CacheStorage Offline Shell", ok: capabilities.cacheStorage },
    { label: "Network Connectivity", ok: snapshot.isOnline },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-cyan-950/40 border border-cyan-500/30 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
                MODULE 55 • BACKGROUND RUNTIME CIRCUIT
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                  isWorkerActive
                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
                    : "bg-amber-500/20 text-amber-200 border-amber-400/50"
                }`}
              >
                WORKER: {snapshot.workerStatus}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                  snapshot.swStatus === "ACTIVE"
                    ? "bg-indigo-500/20 text-indigo-200 border-indigo-400/50"
                    : "bg-slate-800 text-slate-300 border-slate-700"
                }`}
              >
                SW: {snapshot.swStatus}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-950/80 text-slate-300 border border-slate-700 flex items-center gap-1">
                {snapshot.isOnline ? (
                  <>
                    <Wifi className="w-3 h-3 text-emerald-400" /> ONLINE
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3 text-rose-400" /> OFFLINE
                  </>
                )}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <Cpu className="w-6 h-6 text-cyan-400" />
              วงจรระบบทำงานเบื้องหลังของแอพพลิเคชัน
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">
              เชื่อมต่อการทำงานเบื้องหลังครบทั้ง 8 ช่องทางในเบราว์เซอร์จริง: Web Worker
              แยกเธรดจากหน้าจอ, Service Worker แคชออฟไลน์ &amp; Background Sync, คิวงานออฟไลน์พร้อมส่งต่ออัตโนมัติเมื่อต่อเน็ต,
              BroadcastChannel ข้ามแท็บ, Page Lifecycle และ Screen Wake Lock
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isWorkerActive ? (
              <button
                type="button"
                onClick={onPauseWorker}
                className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 border border-amber-400/50 transition flex items-center gap-1.5 cursor-pointer"
              >
                <PauseCircle className="w-3.5 h-3.5" /> พัก Worker
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartWorker}
                className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-400/50 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> เริ่ม Worker
              </button>
            )}
            <button
              type="button"
              onClick={onTickNow}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 transition flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Tick Now
            </button>
            <button
              type="button"
              onClick={onToggleWakeLock}
              className={`px-3 py-2 rounded-xl text-xs font-mono font-semibold border transition flex items-center gap-1.5 cursor-pointer ${
                snapshot.wakeLockActive
                  ? "bg-violet-500/25 text-violet-100 border-violet-400/60"
                  : "bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />{" "}
              {snapshot.wakeLockActive ? "Wake Lock ON" : "Wake Lock OFF"}
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>WORKER HEARTBEAT</span>
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-white">
              {snapshot.workerTicks} ticks
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400">
              Drift: {snapshot.workerDriftMs} ms • Every {snapshot.workerIntervalMs / 1000}s
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>SERVICE WORKER / SYNC</span>
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-indigo-200">
              {snapshot.swStatus}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400">
              Sync: {snapshot.swSyncEvents} • Fetch: {snapshot.swFetchHandled}
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>BACKGROUND JOB QUEUE</span>
              <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-cyan-200">
              {snapshot.jobsCompleted} done / {snapshot.jobsQueued} queued
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400">
              Avg: {snapshot.avgJobMs.toFixed(2)} ms • Reconnects: {snapshot.reconnectCount}
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>CROSS-TAB &amp; LIFECYCLE</span>
              <Radio className="w-3.5 h-3.5 text-violet-400" />
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-violet-200">
              {snapshot.peerTabsSeen + 1} tab(s)
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400">
              Msg: {snapshot.crossTabMessages} • Hidden×{snapshot.hiddenCount}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive 8-Channel SVG Background Circuit */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-mono font-bold text-cyan-200 uppercase tracking-wider flex items-center gap-2">
            <Radio className="w-4 h-4 text-cyan-400" />
            ผังวงจรทำงานเบื้องหลังแบบเชื่อมรวม (8 Runtime Channels)
          </h3>
          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
            <span>Last Digest:</span>
            <span className="text-emerald-300 font-bold">
              {snapshot.workerLastDigest}
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto bg-slate-950/90 border border-slate-800 rounded-xl p-2">
          <svg
            viewBox="0 0 830 290"
            className="w-full min-w-[680px] h-auto"
            role="img"
            aria-label="8-channel background runtime circuit diagram"
          >
            {EDGES.map((edge, idx) => {
              const p1 = NODE_POSITIONS[edge.from];
              const p2 = NODE_POSITIONS[edge.to];
              return (
                <line
                  key={`${edge.from}-${edge.to}-${idx}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={edge.color}
                  strokeOpacity={isWorkerActive ? 0.65 : 0.25}
                  strokeWidth={2}
                  strokeDasharray={isWorkerActive ? "6 4" : "3 5"}
                />
              );
            })}

            {BG_CHANNEL_NODES.map((node) => {
              const pos = NODE_POSITIONS[node.id];
              const info = getNodeActive(node.id);
              const stroke = info.ok ? "#10b981" : "#475569";
              const dot = info.ok ? "#34d399" : "#94a3b8";
              return (
                <g key={node.id} transform={`translate(${pos.x - 86}, ${pos.y - 38})`}>
                  <rect
                    width="172"
                    height="76"
                    rx="12"
                    fill="#0f172a"
                    stroke={stroke}
                    strokeWidth={info.ok ? 2 : 1.2}
                  />
                  <circle cx="16" cy="20" r="4.5" fill={dot} />
                  <text
                    x="28"
                    y="24"
                    fill="#f8fafc"
                    fontSize="11.5"
                    fontFamily="ui-monospace, monospace"
                    fontWeight="700"
                  >
                    {node.label.length > 18
                      ? node.label.slice(0, 18) + "…"
                      : node.label}
                  </text>
                  <text
                    x="14"
                    y="43"
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="ui-monospace, monospace"
                  >
                    {node.subtitle.slice(0, 26)}
                  </text>
                  <text
                    x="14"
                    y="62"
                    fill={info.ok ? "#6ee7b7" : "#cbd5e1"}
                    fontSize="10"
                    fontFamily="ui-monospace, monospace"
                    fontWeight="600"
                  >
                    {info.statusText}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="bg-amber-950/35 border border-amber-500/30 rounded-xl px-3.5 py-2.5 text-[11px] font-mono text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            ขอบเขตความจริงของเบราว์เซอร์ (OS_DAEMON_WHEN_BROWSER_CLOSED=FALSE):
            Web Worker และ Wake Lock ทำงานต่อเนื่องตราบใดที่แท็บยังเปิดอยู่ (แม้สลับไปแท็บอื่น);
            Service Worker คอยจัดการแคชออฟไลน์และรับเหตุการณ์ Sync เมื่อเบราว์เซอร์รองรับและเครือข่ายกลับมาเชื่อมต่อ
          </span>
        </div>
      </div>

      {/* Controls Grid: Worker/SW + Job Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Left: Worker Interval, Service Worker, Capabilities & Bridge */}
        <div className="space-y-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              ควบคุม Worker, Service Worker และวงจรโปรโตคอล
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-slate-400">
                Heartbeat Interval:
              </span>
              {[1000, 2000, 5000, 10000].map((ms) => (
                <button
                  key={ms}
                  type="button"
                  onClick={() => onChangeInterval(ms)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition ${
                    snapshot.workerIntervalMs === ms
                      ? "bg-cyan-500/25 text-cyan-100 border-cyan-400/60"
                      : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {ms / 1000}s
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onRegisterSw}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-100 border border-indigo-400/40 cursor-pointer"
              >
                ลงทะเบียน SW
              </button>
              <button
                type="button"
                onClick={onPingSw}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
              >
                Ping SW
              </button>
              <button
                type="button"
                onClick={onFlushQueue}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 cursor-pointer"
              >
                Flush Queue
              </button>
              <button
                type="button"
                onClick={onEmitFrame}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" /> ส่ง S.E.33
              </button>
              <button
                type="button"
                onClick={onTriggerKhandhaIntake}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border border-violet-400/40 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> เข้า Khandha
              </button>
              <button
                type="button"
                onClick={onTriggerMasterExport}
                disabled={!onTriggerMasterExport}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-200 border border-emerald-400/40 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export
              </button>
            </div>

            {snapshot.swError && (
              <div className="text-[11px] font-mono text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded-lg px-3 py-2">
                SW Error: {snapshot.swError}
              </div>
            )}
            {snapshot.swScope && (
              <div className="text-[11px] font-mono text-indigo-300">
                SW Scope: {snapshot.swScope}
              </div>
            )}
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2.5">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
              Browser Background Capability Matrix
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {capRows.map((c) => (
                <div
                  key={c.label}
                  className="flex items-center justify-between bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-1.5 text-[11px] font-mono"
                >
                  <span className="text-slate-300">{c.label}</span>
                  <span
                    className={
                      c.ok
                        ? "text-emerald-400 font-bold"
                        : "text-amber-400 font-bold"
                    }
                  >
                    {c.ok ? "YES" : "NO"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Durable Background Job Dispatcher & Queue */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3 flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              คิวงานเบื้องหลัง (Off-Thread Job Queue)
            </h3>
            <button
              type="button"
              onClick={onClearCompletedJobs}
              className="px-2 py-1 rounded-lg text-[10px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> ล้างงานที่เสร็จ
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={selectedJobKind}
              onChange={(e) => setSelectedJobKind(e.target.value as BgJobKind)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs font-mono text-slate-200"
            >
              <option value="CHECKSUM_VERIFY">CHECKSUM_VERIFY</option>
              <option value="INTEGRITY_AUDIT">INTEGRITY_AUDIT</option>
              <option value="TELEMETRY_SYNC">TELEMETRY_SYNC</option>
              <option value="LEDGER_COMPACT_CHECK">LEDGER_COMPACT_CHECK</option>
            </select>
            <input
              type="text"
              value={jobPayload}
              onChange={(e) => setJobPayload(e.target.value)}
              placeholder="Payload สำหรับประมวลผลเบื้องหลัง"
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-100"
            />
            <button
              type="button"
              onClick={handleDispatchCustomJob}
              className="px-3 py-2 rounded-xl text-xs font-mono font-bold bg-cyan-500/25 hover:bg-cyan-500/35 text-cyan-100 border border-cyan-400/50 cursor-pointer"
            >
              ส่งเข้า Worker
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-2 pr-1 flex-1">
            {jobs.length === 0 ? (
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-6 text-center text-xs font-mono text-slate-500">
                ยังไม่มีงานในคิว — กด &quot;ส่งเข้า Worker&quot; เพื่อสั่งรันแบบแยกเธรด
              </div>
            ) : (
              jobs.slice(0, 20).map((job) => (
                <div
                  key={job.id}
                  className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5 text-[11px] font-mono space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-cyan-300 font-bold">
                      {job.id} • {job.kind}
                    </span>
                    <span
                      className={`font-bold ${
                        job.state === "COMPLETED"
                          ? "text-emerald-400"
                          : job.state === "QUEUED"
                            ? "text-amber-300"
                            : "text-cyan-300"
                      }`}
                    >
                      {job.state}
                    </span>
                  </div>
                  <div className="text-slate-300 truncate">{job.payload}</div>
                  {job.detail && (
                    <div className="text-[10px] text-emerald-300/90 flex items-center justify-between">
                      <span>{job.detail}</span>
                      {job.durationMs !== null && (
                        <span className="text-slate-500">{job.durationMs} ms</span>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Self-Tests & SHA-256 Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Background Circuit Self-Tests (BG_01..BG_06)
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
                  <span className="text-cyan-300 font-bold">{r.id}</span>{" "}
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
              SHA-256 Background Audit Ledger
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {BG_RUNTIME_GOVERNANCE.storage} • {ledgerVerify.headHash.slice(0, 10)}
            </span>
          </div>
          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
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
