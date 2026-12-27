import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clipboard,
  Download,
  Globe2,
  Mail,
  Pause,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  ShieldCheck,
  Upload,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import { sha256Hex } from "../utils/arayaTimeCell";
import {
  getCachedGmailAccessToken,
  googleSignInForGmail,
  initGmailAuth,
  logoutGmail,
  scanGmailMailboxAttachments,
} from "../services/gmailOAuthService";
import {
  broadcastInboundSampleToCircuit,
  buildInboundSe33Frame,
  fetchCustomHttpsInbound,
  fetchPublicInboundFeed,
  InboundCircuitSample,
  loadPersistedInboundBridgeBundle,
  parseLocalFileInboundContent,
} from "../utils/inboundExternalBridge";
import {
  buildSignalExportPacket,
  serializePacketsToJsonl,
  SIGNAL_TX_BROADCAST_CHANNEL_NAME,
  SignalExportPacket,
  SignalTxRateHz,
} from "../utils/signalExportTransmitter";
import {
  AllPortExportSummary,
  AllPortLedgerEntry,
  appendAllPortEntry,
  buildAllPortSe33Frame,
  buildUnifiedAllPortSnapshot,
  CircuitPortLiveState,
  loadPersistedAllPortBundle,
  runAllPortCircuitSelfTests,
  savePersistedAllPortBundle,
  summarizeAllPortForExport,
  UNIFIED_CIRCUIT_WIRES,
  UnifiedCircuitPort,
  UnifiedTargetTab,
  verifyAllPortLedger,
} from "../utils/unifiedAllPortCircuit";

interface UnifiedAllPortCircuitViewProps {
  frameCount: number;
  onSummaryChange?: (summary: AllPortExportSummary) => void;
  onEmitFrame?: (frame: SE33FrameData, label: string) => void;
  onTriggerKhandhaIntake?: (label: string) => void;
  onTriggerMasterExport?: () => void;
  onNavigateTab?: (tab: UnifiedTargetTab) => void;
}

const RATES: SignalTxRateHz[] = [0.5, 1, 2, 4];

function nodeBoxCoords(port: UnifiedCircuitPort): { x: number; y: number; w: number; h: number } {
  const w = 196;
  const h = 50;
  if (port.column === "RX") {
    return { x: 24, y: 42 + port.row * 66, w, h };
  }
  if (port.column === "CORE") {
    return { x: 322, y: 74 + port.row * 66, w, h };
  }
  return { x: 620, y: 108 + port.row * 66, w, h };
}

function statePalette(state: CircuitPortLiveState): {
  stroke: string;
  fill: string;
  badgeCls: string;
  text: string;
} {
  switch (state) {
    case "LIVE_OK":
    case "TX_ACTIVE":
      return {
        stroke: "#34d399",
        fill: "#062c22",
        badgeCls: "border-emerald-400/60 bg-emerald-500/20 text-emerald-200",
        text: state === "TX_ACTIVE" ? "TX_ON" : "LIVE_OK",
      };
    case "INTERNAL_SYNC":
      return {
        stroke: "#38bdf8",
        fill: "#082438",
        badgeCls: "border-sky-400/60 bg-sky-500/20 text-sky-200",
        text: "SYNC",
      };
    case "FETCHING":
      return {
        stroke: "#22d3ee",
        fill: "#083344",
        badgeCls: "border-cyan-400/60 bg-cyan-500/20 text-cyan-200",
        text: "PULLING",
      };
    case "ERROR":
      return {
        stroke: "#fbbf24",
        fill: "#3a2507",
        badgeCls: "border-amber-400/60 bg-amber-500/20 text-amber-200",
        text: "ERR/CORS",
      };
    case "HOLD_OFFLINE":
      return {
        stroke: "#64748b",
        fill: "#111827",
        badgeCls: "border-slate-600 bg-slate-800 text-slate-300",
        text: "HOLD/OFF",
      };
    default:
      return {
        stroke: "#818cf8",
        fill: "#13172e",
        badgeCls: "border-indigo-400/50 bg-indigo-500/20 text-indigo-200",
        text: "READY",
      };
  }
}

function buildWavePath(values: number[], width: number, height: number): string {
  if (values.length === 0) return "";
  if (values.length === 1) {
    const y = height / 2 - values[0] * (height * 0.4);
    return `0,${y.toFixed(1)} ${width},${y.toFixed(1)}`;
  }
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height / 2 - Math.max(-1, Math.min(1, v)) * (height * 0.4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export const UnifiedAllPortCircuitView: React.FC<UnifiedAllPortCircuitViewProps> = ({
  frameCount,
  onSummaryChange,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
  onNavigateTab,
}) => {
  // Deterministic initial TX packet for SSR parity
  const initialPacket = useMemo(
    () =>
      buildSignalExportPacket({
        packetSeq: 1,
        seqId: 80001n,
        rateHz: 1,
        phase: 0.125,
        timestampIso: "2026-12-20T08:40:00.000Z",
      }).packet,
    []
  );

  const [ledger, setLedger] = useState<AllPortLedgerEntry[]>(
    () => loadPersistedAllPortBundle().ledger
  );
  const [samples, setSamples] = useState<InboundCircuitSample[]>(
    () => loadPersistedInboundBridgeBundle().samples
  );
  const [busySource, setBusySource] = useState<Record<string, boolean>>({});
  const [autoPoll, setAutoPoll] = useState<boolean>(true);
  const [customUrl, setCustomUrl] = useState<string>("");
  const [noteInput, setNoteInput] = useState<string>("");
  const [selectedPortId, setSelectedPortId] = useState<string>("PORT-CORE");

  // Gmail Read-Only OAuth (in-memory only)
  const [gmailConnected, setGmailConnected] = useState<boolean>(false);
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);
  const [gmailBusy, setGmailBusy] = useState<boolean>(false);

  // Live TX Engine (auto-starts ON AIR)
  const [txRunning, setTxRunning] = useState<boolean>(true);
  const [txRateHz, setTxRateHz] = useState<SignalTxRateHz>(1);
  const [packets, setPackets] = useState<SignalExportPacket[]>([initialPacket]);
  const [waveA, setWaveA] = useState<number[]>([initialPacket.sampleValue]);
  const [waveB, setWaveB] = useState<number[]>([initialPacket.invertedSampleValue]);
  const [crossTabRxCount, setCrossTabRxCount] = useState<number>(0);

  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllPortCircuitSelfTests()
  );

  const seqRef = useRef<bigint>(81000n);
  const pktSeqRef = useRef<number>(1);
  const phaseRef = useRef<number>(0.125);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef<boolean>(false);

  const rxBySource = useMemo(() => {
    const map: Record<string, InboundCircuitSample | undefined> = {};
    for (const s of samples) {
      if (!map[s.sourceId]) map[s.sourceId] = s;
    }
    return map;
  }, [samples]);

  // Keep latest Kp normalized value handy to modulate TX wave visually
  const kpModRef = useRef<number>(0);
  useEffect(() => {
    kpModRef.current = rxBySource.NOAA_KP?.normalizedSignal ?? 0;
  }, [rxBySource.NOAA_KP]);

  const snapshot = useMemo(
    () =>
      buildUnifiedAllPortSnapshot({
        rxBySource,
        busySource,
        gmailConnected,
        gmailEmail,
        txRunning,
        txRateHz,
        txPacketsSent: packets[0]?.packetSeq ?? 0,
        crossTabRxCount,
        frameCount,
        feedbackPhase: phaseRef.current,
      }),
    [
      rxBySource,
      busySource,
      gmailConnected,
      gmailEmail,
      txRunning,
      txRateHz,
      packets,
      crossTabRxCount,
      frameCount,
    ]
  );

  const portMap = useMemo(
    () => Object.fromEntries(snapshot.ports.map((p) => [p.id, p])),
    [snapshot.ports]
  );
  const selectedPort = portMap[selectedPortId] ?? snapshot.ports[0];

  const verify = useMemo(() => verifyAllPortLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeAllPortForExport(ledger, snapshot),
    [ledger, snapshot]
  );

  useEffect(() => {
    savePersistedAllPortBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  // Real BroadcastChannel setup (both TX and RX listener)
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    try {
      const ch = new BroadcastChannel(SIGNAL_TX_BROADCAST_CHANNEL_NAME);
      ch.onmessage = () => setCrossTabRxCount((c) => c + 1);
      channelRef.current = ch;
    } catch {
      channelRef.current = null;
    }
    return () => {
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, []);

  // Gmail auth listener
  useEffect(() => {
    const unsub = initGmailAuth(
      (user) => {
        setGmailConnected(true);
        setGmailEmail(user.email ?? "Google User");
      },
      () => {
        setGmailConnected(false);
        setGmailEmail(null);
      }
    );
    return () => unsub();
  }, []);

  const emitTxPacket = useCallback(
    (pushToRing: boolean) => {
      const nextPktSeq = ++pktSeqRef.current;
      phaseRef.current = (phaseRef.current + 0.08 + kpModRef.current * 0.015 + 1) % 1;
      const { packet, frame } = buildSignalExportPacket({
        packetSeq: nextPktSeq,
        seqId: seqRef.current++,
        rateHz: txRateHz,
        phase: phaseRef.current,
      });
      setPackets((prev) => [packet, ...prev].slice(0, 40));
      setWaveA((prev) => [...prev.slice(-47), packet.sampleValue]);
      setWaveB((prev) => [...prev.slice(-47), packet.invertedSampleValue]);
      try {
        channelRef.current?.postMessage({
          type: "NS_TC_ALL_PORT_TX",
          channel: SIGNAL_TX_BROADCAST_CHANNEL_NAME,
          packet,
        });
      } catch {
        // Ignore broadcast error
      }
      if (pushToRing) {
        onEmitFrame?.(frame, `TX#${nextPktSeq}`);
      }
    },
    [txRateHz, onEmitFrame]
  );

  // Auto-running live TX oscillator
  useEffect(() => {
    if (!txRunning) return;
    const ms = Math.round(1000 / txRateHz);
    const id = setInterval(() => emitTxPacket(false), ms);
    return () => clearInterval(id);
  }, [txRunning, txRateHz, emitTxPacket]);

  const logLedger = useCallback(
    (
      category: AllPortLedgerEntry["category"],
      targetRef: string,
      dedupKey: string,
      summary: string
    ) => {
      setLedger((prev) => {
        const res = appendAllPortEntry(prev, { category, targetRef, dedupKey, summary });
        return res.appended ? res.ledger : prev;
      });
    },
    []
  );

  const ingestRxSample = useCallback(
    (sample: InboundCircuitSample) => {
      setSamples((prev) => [sample, ...prev].slice(0, 40));
      if (sample.status === "LIVE_OK") {
        const { frame } = buildInboundSe33Frame(sample, seqRef.current++);
        onEmitFrame?.(frame, sample.sourceId);
        broadcastInboundSampleToCircuit(sample);
      }
      logLedger(
        "RX_EVENT",
        sample.sourceId,
        `AP_RX:${sample.sourceId}:${sample.sha256.slice(0, 12)}`,
        `${sample.status} | ${sample.summary}`.slice(0, 170)
      );
    },
    [onEmitFrame, logLedger]
  );

  const pullOnePublic = useCallback(
    async (sourceId: "NOAA_KP" | "OPEN_METEO_BKK" | "USGS_QUAKES") => {
      setBusySource((prev) => ({ ...prev, [sourceId]: true }));
      try {
        const s = await fetchPublicInboundFeed(sourceId);
        ingestRxSample(s);
        return s;
      } finally {
        setBusySource((prev) => ({ ...prev, [sourceId]: false }));
      }
    },
    [ingestRxSample]
  );

  const pullAllPublic = useCallback(async () => {
    const res = await Promise.all([
      pullOnePublic("NOAA_KP"),
      pullOnePublic("OPEN_METEO_BKK"),
      pullOnePublic("USGS_QUAKES"),
    ]);
    const ok = res.filter((r) => r.status === "LIVE_OK").length;
    if (ok > 0) toast.success(`ซิงก์ฟีดจริงเข้าแผงวงจรสำเร็จ ${ok}/3 พอร์ต`);
    else toast.error("ไม่สามารถเชื่อมต่อฟีดสาธารณะได้ชั่วคราว");
  }, [pullOnePublic]);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      void pullAllPublic();
    }
  }, [pullAllPublic]);

  useEffect(() => {
    if (!autoPoll) return;
    const id = setInterval(() => void pullAllPublic(), 60_000);
    return () => clearInterval(id);
  }, [autoPoll, pullAllPublic]);

  const handleConnectGmail = async () => {
    setGmailBusy(true);
    try {
      let token = await getCachedGmailAccessToken();
      if (!token) {
        const auth = await googleSignInForGmail();
        if (!auth) return;
        token = auth.accessToken;
        setGmailConnected(true);
        setGmailEmail(auth.user.email ?? "Google User");
      }
      const scan = await scanGmailMailboxAttachments(token, {
        maxMessages: 10,
        computeRealAttachmentSha256: false,
      });
      const rawPreview = JSON.stringify({
        email: scan.profileEmail,
        messagesScanned: scan.scannedMessagesCount,
        attachments: scan.attachments.length,
      });
      const digest = sha256Hex(`GMAIL|${scan.scannedAtUtc}|${rawPreview}`);
      ingestRxSample({
        sampleId: `GMAIL_OAUTH-${digest.slice(0, 8)}`,
        sourceId: "GMAIL_OAUTH",
        sourceLabel: `Gmail (${scan.profileEmail ?? "connected"})`,
        receivedAtIso: scan.scannedAtUtc,
        status: "LIVE_OK",
        httpStatus: 200,
        latencyMs: null,
        primaryMetricName: "attachments_found",
        primaryMetricValue: scan.attachments.length,
        primaryMetricUnit: "files",
        normalizedSignal: Math.min(1, scan.attachments.length / 20) * 2 - 1,
        summary: `Scanned ${scan.scannedMessagesCount} msgs | ${scan.attachments.length} attachment rows`,
        secretGuardClean: true,
        sha256: digest,
        rawPreview,
      });
      toast.success("เชื่อมพอร์ต Gmail Read-Only เข้าวงจรแล้ว");
    } catch (err) {
      toast.error("เชื่อม Gmail ไม่สำเร็จ", {
        description: err instanceof Error ? err.message : "OAuth cancelled",
      });
    } finally {
      setGmailBusy(false);
    }
  };

  const handleDisconnectGmail = async () => {
    setGmailBusy(true);
    try {
      await logoutGmail();
      setGmailConnected(false);
      setGmailEmail(null);
      toast.info("ตัดการเชื่อมต่อ Gmail ชั่วคราวแล้ว");
    } finally {
      setGmailBusy(false);
    }
  };

  const handleFileChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const s = parseLocalFileInboundContent({ filename: file.name, content: text });
      ingestRxSample(s);
      if (s.status === "LIVE_OK") toast.success(`นำเข้าไฟล์ "${file.name}" เข้าวงจรแล้ว`);
      else toast.error(`Secret Guard บล็อกไฟล์ "${file.name}"`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCustomFetch = async () => {
    setBusySource((prev) => ({ ...prev, CUSTOM_HTTPS: true }));
    try {
      const s = await fetchCustomHttpsInbound(customUrl);
      ingestRxSample(s);
      if (s.status === "LIVE_OK") toast.success("ดึง HTTPS URL เข้าวงจรแล้ว");
      else toast.error(s.summary);
    } finally {
      setBusySource((prev) => ({ ...prev, CUSTOM_HTTPS: false }));
    }
  };

  const handleEmitPatchbaySyncFrame = () => {
    const { frame } = buildAllPortSe33Frame(snapshot, seqRef.current++);
    onEmitFrame?.(frame, "ALL_PORT_PATCHBAY");
    logLedger(
      "PORT_SYNC",
      "ALL_PORT_PATCHBAY",
      `AP_SYNC:${snapshot.snapshotHashSha256.slice(0, 16)}`,
      `Synced ${snapshot.ports.length} ports (live=${snapshot.liveActiveCount}, internal=${snapshot.internalCount}, hold=${snapshot.holdOfflineCount})`
    );
    toast.success("ส่งเฟรมซิงก์ S.E.33 รวมทุกพอร์ตแล้ว");
  };

  const handleDownloadJsonl = () => {
    const blob = new Blob([serializePacketsToJsonl(packets)], {
      type: "application/x-ndjson;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ns_tc_000001_all_port_stream_${Date.now()}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
    logLedger(
      "TX_EVENT",
      "PORT-TX-EXP",
      `AP_JSONL:${packets[0]?.packetSeq ?? 0}:${packets.length}`,
      `Downloaded JSONL stream (${packets.length} packets)`
    );
    toast.success(`ดาวน์โหลดสตรีม JSONL (${packets.length} แพ็กเก็ต)`);
  };

  const handleCopyHex = async () => {
    const hex = packets[0]?.se33HexPreview ?? "";
    try {
      await navigator.clipboard.writeText(hex);
      toast.success("คัดลอกเฟรม S.E.33 Hex ล่าสุดแล้ว");
    } catch {
      toast.error("ไม่สามารถคัดลอกลงคลิปบอร์ดได้");
    }
  };

  const handleCommitNote = () => {
    const text = noteInput.trim();
    if (!text) return;
    const res = appendAllPortEntry(ledger, {
      category: "NOTE",
      targetRef: selectedPort.id,
      dedupKey: `AP_NOTE:${selectedPort.id}:${text.toLowerCase().slice(0, 56)}`,
      summary: text,
    });
    if (res.appended) {
      setLedger(res.ledger);
      setNoteInput("");
      toast.success("บันทึกลง Append-Only Ledger แล้ว");
    } else {
      toast.info("ข้อความนี้ถูกบันทึกไปแล้ว (Dup Guard)");
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Control Bar */}
      <div className="rounded-2xl border border-emerald-500/40 bg-slate-900/90 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-200">
                <Radio className="h-3 w-3 animate-pulse" />
                ALL-PORT UNIFIED PATCHBAY ({snapshot.ports.length} PORTS)
              </span>
              <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[11px] text-cyan-200">
                BUS_A ≠ BUS_B
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                NO_FAKE_DATA=TRUE
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">
              แผงวงจรรวมทุกพอร์ตของระบบ (Unified All-Port Circuit Board)
            </h2>
            <p className="text-sm text-slate-300">
              เชื่อมต่อครบทุกพอร์ตในหน้าเดียว: ขารับจริง 6 พอร์ต (RX) → แกนประมวลผลและบัสภายใน 5 พอร์ต
              (BUS A, M46, S.E.33 Core, BUS B, M47) → ขาส่งออกและ Airlock 4 พอร์ต (TX & HOLD)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void pullAllPublic()}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" /> ดึง RX จริงทั้งหมด
            </button>
            <button
              onClick={() => setTxRunning((v) => !v)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                txRunning
                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
                  : "border-slate-700 bg-slate-800 text-slate-300"
              }`}
            >
              {txRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {txRunning ? `TX ON (${txRateHz} Hz)` : "TX PAUSED"}
            </button>
            <button
              onClick={handleEmitPatchbaySyncFrame}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/60 bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/30"
            >
              <Zap className="h-3.5 w-3.5" /> Sync S.E.33
            </button>
            {onTriggerMasterExport && (
              <button
                onClick={onTriggerMasterExport}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-400/60 bg-indigo-500/20 px-3 py-2 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/30"
              >
                <Download className="h-3.5 w-3.5" /> Master Export
              </button>
            )}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">TOTAL PORTS</div>
            <div className="text-lg font-bold text-white">{snapshot.ports.length}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">LIVE / TX ACTIVE</div>
            <div className="text-lg font-bold text-emerald-300">{snapshot.liveActiveCount}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">INTERNAL BUS/CORE</div>
            <div className="text-lg font-bold text-sky-300">{snapshot.internalCount}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">HOLD / HW OFFLINE</div>
            <div className="text-lg font-bold text-amber-300">{snapshot.holdOfflineCount}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">LEDGER / SELF-TEST</div>
            <div className="text-sm font-bold text-emerald-300">
              {verify.valid ? "CHAIN OK" : "ERR"} · {selfTestReport.passedCount}/{selfTestReport.totalChecks}
            </div>
          </div>
        </div>
      </div>

      {/* Main Interactive SVG Patchbay + Selected Port Inspector */}
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/90 p-3 xl:col-span-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="font-mono text-xs font-bold text-slate-200">
              แผนผังวงจรรวม (คลิกที่พอร์ตเพื่อตรวจข้อมูลจริงและกดเปิดหน้าโมดูล)
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-slate-400">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" /> LIVE / TX</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-400" /> INTERNAL</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-indigo-400" /> READY</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-500" /> HOLD/OFF</span>
            </div>
          </div>

          <svg viewBox="0 0 840 450" className="w-full min-w-[720px] select-none">
            <defs>
              <style>{`
                .wire-flow { stroke-dasharray: 6 6; animation: dashFlow 1.4s linear infinite; }
                @keyframes dashFlow { from { stroke-dashoffset: 24; } to { stroke-dashoffset: 0; } }
              `}</style>
            </defs>

            {/* Column Headers */}
            <text x="122" y="24" textAnchor="middle" fill="#22d3ee" fontSize="11" fontWeight="700" fontFamily="monospace">
              INBOUND PORTS (RX · 6)
            </text>
            <text x="420" y="24" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="700" fontFamily="monospace">
              INTERNAL BUS &amp; CORE (5)
            </text>
            <text x="718" y="24" textAnchor="middle" fill="#34d399" fontSize="11" fontWeight="700" fontFamily="monospace">
              OUTBOUND TX &amp; AIRLOCK (4)
            </text>

            {/* Wires */}
            {UNIFIED_CIRCUIT_WIRES.map((w) => {
              const fromPort = portMap[w.from];
              const toPort = portMap[w.to];
              if (!fromPort || !toPort) return null;
              const a = nodeBoxCoords(fromPort);
              const b = nodeBoxCoords(toPort);
              const x1 = fromPort.column === toPort.column ? a.x + a.w / 2 : a.x + a.w;
              const y1 = fromPort.column === toPort.column ? a.y + a.h : a.y + a.h / 2;
              const x2 = fromPort.column === toPort.column ? b.x + b.w / 2 : b.x;
              const y2 = fromPort.column === toPort.column ? b.y : b.y + b.h / 2;
              const stroke =
                w.kind === "HOLD"
                  ? "#475569"
                  : w.kind === "LIVE_TX"
                  ? "#34d399"
                  : w.kind === "LIVE_RX"
                  ? "#22d3ee"
                  : w.kind === "INTERNAL_B"
                  ? "#a78bfa"
                  : "#38bdf8";
              const isDashed = w.kind === "HOLD";
              const pathD =
                fromPort.column === toPort.column
                  ? `M ${x1} ${y1} L ${x2} ${y2}`
                  : `M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;
              return (
                <path
                  key={w.id}
                  d={pathD}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isDashed ? 1.5 : 2}
                  strokeDasharray={isDashed ? "4 4" : undefined}
                  opacity={isDashed ? 0.6 : 0.85}
                  className={!isDashed && (txRunning || w.kind === "LIVE_RX") ? "wire-flow" : undefined}
                />
              );
            })}

            {/* Port Nodes */}
            {snapshot.ports.map((port) => {
              const box = nodeBoxCoords(port);
              const pal = statePalette(port.state);
              const isSel = port.id === selectedPort.id;
              return (
                <g
                  key={port.id}
                  onClick={() => setSelectedPortId(port.id)}
                  className="cursor-pointer"
                >
                  <rect
                    x={box.x}
                    y={box.y}
                    width={box.w}
                    height={box.h}
                    rx="10"
                    fill={pal.fill}
                    stroke={isSel ? "#ffffff" : pal.stroke}
                    strokeWidth={isSel ? 2.5 : 1.5}
                  />
                  <text
                    x={box.x + 10}
                    y={box.y + 18}
                    fill="#f8fafc"
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="sans-serif"
                  >
                    {port.code} · {port.shortLabel}
                  </text>
                  <text
                    x={box.x + 10}
                    y={box.y + 36}
                    fill="#cbd5e1"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {port.metric}
                  </text>
                  <text
                    x={box.x + box.w - 10}
                    y={box.y + 18}
                    textAnchor="end"
                    fill={pal.stroke}
                    fontSize="9"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {pal.text}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Port Live Inspector */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[11px] text-cyan-400">
                  {selectedPort.code} · {selectedPort.busGroup}
                </div>
                <h3 className="text-base font-bold text-white">{selectedPort.label}</h3>
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${statePalette(selectedPort.state).badgeCls}`}
              >
                {statePalette(selectedPort.state).text}
              </span>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3 font-mono text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Protocol</span>
                <span className="text-right text-slate-200">{selectedPort.protocol}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Live Value</span>
                <span className="font-bold text-emerald-300">{selectedPort.metric}</span>
              </div>
              <div className="border-t border-slate-800 pt-2 text-[11px] text-slate-300">
                {selectedPort.detail}
              </div>
            </div>

            {/* Live Dual-Trace Oscilloscope */}
            <div className="rounded-xl border border-emerald-500/30 bg-slate-950/90 p-3">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10px]">
                <span className="text-emerald-300">
                  TX LIVE WAVE (Source + 180° Inv)
                </span>
                <span className="text-slate-400">
                  PKT #{packets[0]?.packetSeq ?? 0} · RX Tabs: {crossTabRxCount}
                </span>
              </div>
              <svg viewBox="0 0 280 76" className="h-20 w-full">
                <line x1="0" y1="38" x2="280" y2="38" stroke="#1e293b" strokeDasharray="3 3" />
                <polyline
                  points={buildWavePath(waveA, 280, 76)}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2"
                />
                <polyline
                  points={buildWavePath(waveB, 280, 76)}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
              </svg>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {RATES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setTxRateHz(r)}
                    className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[10px] ${
                      txRateHz === r
                        ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                        : "border-slate-700 bg-slate-900 text-slate-400"
                    }`}
                  >
                    {r} Hz
                  </button>
                ))}
                <button
                  onClick={() => {
                    for (let i = 0; i < 5; i++) emitTxPacket(true);
                    toast.success("ส่งชุด Burst +5 แพ็กเก็ตเข้าวงจรแล้ว");
                  }}
                  className="ml-auto cursor-pointer rounded border border-cyan-500/40 bg-cyan-500/20 px-2 py-0.5 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/30"
                >
                  +5 Burst
                </button>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {onNavigateTab && (
              <button
                onClick={() => onNavigateTab(selectedPort.targetTab)}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
              >
                เปิดหน้าเต็มพอร์ตนี้ <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            {onTriggerKhandhaIntake && (
              <button
                onClick={() => onTriggerKhandhaIntake(`${selectedPort.code}:${selectedPort.metric}`)}
                className="cursor-pointer rounded-lg border border-violet-400/50 bg-violet-500/20 px-3 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/30"
              >
                เข้า Khandha
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline I/O Controls Strip (Every Live Port Controllable Here) */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* Public Feeds Auto-Poll */}
        <div className="rounded-xl border border-cyan-500/30 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-bold text-white">
            <span className="flex items-center gap-1.5"><Globe2 className="h-3.5 w-3.5 text-cyan-400" /> RX-01..03 ฟีดจริง</span>
            <button
              onClick={() => setAutoPoll((v) => !v)}
              className={`cursor-pointer rounded px-2 py-0.5 font-mono text-[10px] ${
                autoPoll ? "bg-emerald-500/25 text-emerald-200" : "bg-slate-800 text-slate-400"
              }`}
            >
              60s: {autoPoll ? "ON" : "OFF"}
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              onClick={() => void pullOnePublic("NOAA_KP")}
              className="cursor-pointer rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-cyan-200 hover:border-cyan-400"
            >
              NOAA
            </button>
            <button
              onClick={() => void pullOnePublic("OPEN_METEO_BKK")}
              className="cursor-pointer rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-cyan-200 hover:border-cyan-400"
            >
              Meteo
            </button>
            <button
              onClick={() => void pullOnePublic("USGS_QUAKES")}
              className="cursor-pointer rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-cyan-200 hover:border-cyan-400"
            >
              USGS
            </button>
          </div>
        </div>

        {/* Gmail OAuth */}
        <div className="rounded-xl border border-emerald-500/30 bg-slate-900/80 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <Mail className="h-3.5 w-3.5 text-emerald-400" /> RX-04 Gmail (Read-Only)
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              onClick={() => void handleConnectGmail()}
              disabled={gmailBusy}
              className="cursor-pointer rounded border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50"
            >
              {gmailBusy ? "..." : gmailConnected ? "สแกนซ้ำ" : "เชื่อมต่อ & สแกน"}
            </button>
            {gmailConnected && (
              <button
                onClick={() => void handleDisconnectGmail()}
                className="cursor-pointer rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-300"
              >
                ตัด
              </button>
            )}
          </div>
          {gmailEmail && (
            <div className="mt-1.5 truncate font-mono text-[10px] text-emerald-300">{gmailEmail}</div>
          )}
        </div>

        {/* Local File + Custom HTTPS */}
        <div className="rounded-xl border border-sky-500/30 bg-slate-900/80 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <Upload className="h-3.5 w-3.5 text-sky-400" /> RX-05/06 ไฟล์ &amp; HTTPS
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.jsonl,.csv,.txt"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <div className="mt-2 flex gap-1.5">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 cursor-pointer rounded border border-sky-400/60 bg-sky-500/20 px-2 py-1 text-[11px] font-semibold text-sky-100"
            >
              ไฟล์
            </button>
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="https://..."
              className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-white"
            />
            <button
              onClick={() => void handleCustomFetch()}
              className="shrink-0 cursor-pointer rounded border border-amber-400/60 bg-amber-500/20 px-2 py-1 text-[11px] font-semibold text-amber-100"
            >
              ดึง
            </button>
          </div>
        </div>

        {/* Outbound Quick Exports */}
        <div className="rounded-xl border border-indigo-500/30 bg-slate-900/80 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <Activity className="h-3.5 w-3.5 text-indigo-400" /> TX-02 ส่งออกไฟล์
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              onClick={handleDownloadJsonl}
              className="flex cursor-pointer items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100"
            >
              <Download className="h-3 w-3" /> JSONL
            </button>
            <button
              onClick={() => void handleCopyHex()}
              className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200"
            >
              <Clipboard className="h-3 w-3" /> Hex
            </button>
            <button
              onClick={() => {
                const res = runAllPortCircuitSelfTests();
                setSelfTestReport(res);
                toast.success(`Self-Test: ${res.passedCount}/${res.totalChecks}`);
              }}
              className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
            >
              {selfTestReport.allPassed ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-3 w-3 text-amber-400" />
              )}
              {selfTestReport.passedCount}/{selfTestReport.totalChecks}
            </button>
          </div>
        </div>
      </div>

      {/* Unified Append-Only Audit Ledger */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            All-Port Append-Only SHA-256 Ledger ({ledger.length} entries)
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Snap: {snapshot.snapshotHashSha256.slice(0, 14)}… · Head: {verify.headHash.slice(0, 14)}…
          </span>
        </div>
        <div className="mb-2.5 flex gap-2">
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={`บันทึกหมายเหตุพอร์ต ${selectedPort.code}...`}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            onClick={handleCommitNote}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
          >
            <PlusCircle className="h-3.5 w-3.5" /> บันทึก
          </button>
        </div>
        <div className="max-h-36 space-y-1.5 overflow-auto font-mono text-[11px]">
          {[...ledger].reverse().map((e) => (
            <div
              key={e.hash}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5"
            >
              <div className="truncate text-slate-200">
                <span className="mr-2 text-cyan-400">#{e.index}</span>
                <span className="mr-2 text-emerald-300">[{e.category}]</span>
                <span className="mr-2 text-sky-300">{e.targetRef}</span>
                {e.summary}
              </div>
              <span className="text-[10px] text-slate-500">{e.hash.slice(0, 12)}…</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
