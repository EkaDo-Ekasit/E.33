import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clipboard,
  Download,
  Pause,
  Play,
  PlusCircle,
  Radio,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import {
  appendSignalTxEntry,
  buildSignalExportPacket,
  loadPersistedSignalTxBundle,
  runAllSignalTxSelfTests,
  savePersistedSignalTxBundle,
  serializePacketsToJsonl,
  SIGNAL_TX_BROADCAST_CHANNEL_NAME,
  SIGNAL_TX_GOVERNANCE,
  SignalExportPacket,
  SignalTxExportSummary,
  SignalTxLedgerEntry,
  SignalTxRateHz,
  summarizeSignalTxForExport,
  verifySignalTxLedger,
} from "../utils/signalExportTransmitter";

interface SignalExportTransmitterViewProps {
  onSummaryChange?: (summary: SignalTxExportSummary) => void;
  onEmitSignalFrame?: (frame: SE33FrameData, packet: SignalExportPacket) => void;
  onTriggerKhandhaIntake?: (
    ledger: SignalTxLedgerEntry[],
    packetSeq: number,
    label: string
  ) => void;
  onTriggerMasterExport?: () => void;
}

const RATES: SignalTxRateHz[] = [0.5, 1, 2, 4];

function buildWavePath(
  values: number[],
  width: number,
  height: number
): string {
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

export const SignalExportTransmitterView: React.FC<
  SignalExportTransmitterViewProps
> = ({
  onSummaryChange,
  onEmitSignalFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
}) => {
  // Deterministic initial packet for SSR & instant first paint
  const initialTx = useMemo(
    () =>
      buildSignalExportPacket({
        packetSeq: 1,
        seqId: 50001n,
        rateHz: 1,
        phase: 0,
        timestampIso: "2026-12-20T08:31:00.000Z",
      }),
    []
  );

  // Immediately starts transmitting on mount per user request ("สตาร์ทส่งออกสัญญาณ")
  const [txRunning, setTxRunning] = useState<boolean>(true);
  const [rateHz, setRateHz] = useState<SignalTxRateHz>(1);
  const [emitToAppRing, setEmitToAppRing] = useState<boolean>(true);
  const [packets, setPackets] = useState<SignalExportPacket[]>([
    initialTx.packet,
  ]);
  const [broadcastStatus, setBroadcastStatus] = useState<
    "CHECKING" | "ACTIVE" | "UNAVAILABLE"
  >("CHECKING");
  const [crossTabRxCount, setCrossTabRxCount] = useState<number>(0);
  const [noteInput, setNoteInput] = useState<string>("");

  const [ledger, setLedger] = useState<SignalTxLedgerEntry[]>(
    () => loadPersistedSignalTxBundle().ledger
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllSignalTxSelfTests()
  );

  const seqRef = useRef<number>(2);
  const frameSeqRef = useRef<bigint>(50002n);
  const channelRef = useRef<BroadcastChannel | null>(null);

  // Initialize real BroadcastChannel for cross-tab local signal broadcast
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof BroadcastChannel === "undefined"
    ) {
      setBroadcastStatus("UNAVAILABLE");
      return;
    }
    try {
      const ch = new BroadcastChannel(SIGNAL_TX_BROADCAST_CHANNEL_NAME);
      channelRef.current = ch;
      setBroadcastStatus("ACTIVE");
      ch.onmessage = (ev) => {
        if (ev.data && typeof ev.data === "object" && "packetSeq" in ev.data) {
          setCrossTabRxCount((c) => c + 1);
        }
      };
      return () => {
        ch.close();
        channelRef.current = null;
      };
    } catch {
      setBroadcastStatus("UNAVAILABLE");
      return;
    }
  }, []);

  const transmitOne = (pushToApp: boolean) => {
    const pSeq = seqRef.current++;
    const fSeq = frameSeqRef.current++;
    const phase = (pSeq % 24) / 24;
    const { packet, frame } = buildSignalExportPacket({
      packetSeq: pSeq,
      seqId: fSeq,
      rateHz,
      phase,
    });

    if (packet.secretGuardClean && channelRef.current) {
      try {
        channelRef.current.postMessage(packet);
      } catch {
        // Channel closed or restricted
      }
    }

    if (pushToApp && packet.secretGuardClean) {
      onEmitSignalFrame?.(frame, packet);
    }

    setPackets((prev) => [packet, ...prev.slice(0, 49)]);
    return packet;
  };

  // Continuous live transmit loop
  useEffect(() => {
    if (!txRunning) return;
    const intervalMs = Math.max(250, Math.round(1000 / rateHz));
    const timer = window.setInterval(() => {
      transmitOne(emitToAppRing);
    }, intervalMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [txRunning, rateHz, emitToAppRing]);

  const latestPacket = packets[0] ?? initialTx.packet;
  const verify = useMemo(() => verifySignalTxLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () =>
      summarizeSignalTxForExport(ledger, {
        txRunning,
        rateHz,
        packetsSent: latestPacket.packetSeq,
        lastPacketHash: latestPacket.packetHashSha256,
      }),
    [ledger, txRunning, rateHz, latestPacket]
  );

  useEffect(() => {
    savePersistedSignalTxBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  const handleToggleTx = () => {
    const next = !txRunning;
    setTxRunning(next);
    const res = appendSignalTxEntry(ledger, {
      category: next ? "TX_START" : "TX_PAUSE",
      targetRef: SIGNAL_TX_BROADCAST_CHANNEL_NAME,
      dedupKey: `TX_STATE:${next ? "START" : "PAUSE"}:${latestPacket.packetSeq}`,
      summary: `${next ? "Started" : "Paused"} live signal export @ ${rateHz} Hz (seq #${latestPacket.packetSeq})`,
    });
    if (res.appended) setLedger(res.ledger);
    toast.success(
      next
        ? `สตาร์ทส่งออกสัญญาณแล้ว (${rateHz} Hz)`
        : "หยุดส่งออกสัญญาณชั่วคราว"
    );
  };

  const handleBurstFive = () => {
    let last = latestPacket;
    for (let i = 0; i < 5; i++) {
      last = transmitOne(emitToAppRing);
    }
    toast.success(`ส่งออกสัญญาณชุดเร่งด่วน +5 Packets (ถึง #${last.packetSeq})`);
  };

  const handleCopyHex = async () => {
    try {
      await navigator.clipboard.writeText(latestPacket.se33HexPreview);
      toast.success("คัดลอก S.E.33 Frame Hex แล้ว");
    } catch {
      toast.error("ไม่สามารถคัดลอกลงคลิปบอร์ดได้");
    }
  };

  const handleDownloadJsonl = () => {
    const text = serializePacketsToJsonl(packets);
    const blob = new Blob([text], { type: "application/x-ndjson;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ekadonis_signal_tx_${packets.length}pkts.jsonl`;
    a.click();
    URL.revokeObjectURL(url);

    const res = appendSignalTxEntry(ledger, {
      category: "TX_EXPORT",
      targetRef: `JSONL:${packets.length}pkts`,
      dedupKey: `TX_EXPORT:JSONL:${latestPacket.packetSeq}:${packets.length}`,
      summary: `Downloaded ${packets.length} signal packets as JSONL (latest #${latestPacket.packetSeq})`,
    });
    if (res.appended) setLedger(res.ledger);
    toast.success(`ดาวน์โหลดสัญญาณ ${packets.length} Packets (.jsonl) แล้ว`);
  };

  const handleDownloadSnapshot = () => {
    const text = JSON.stringify(latestPacket, null, 2);
    const blob = new Blob([text], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ekadonis_signal_pkt_${latestPacket.packetSeq}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`ดาวน์โหลด Snapshot Packet #${latestPacket.packetSeq} แล้ว`);
  };

  const handleRunSelfTests = () => {
    const res = runAllSignalTxSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(`ชุดทดสอบผ่าน ${res.passedCount}/${res.totalChecks}`);
    } else {
      toast.error(`ชุดทดสอบไม่ผ่านบางรายการ (${res.passedCount}/${res.totalChecks})`);
    }
  };

  const handleCommitNote = () => {
    const label = noteInput.trim();
    if (!label) {
      toast.warning("กรุณากรอกข้อความบันทึก");
      return;
    }
    const res = appendSignalTxEntry(ledger, {
      category: "NOTE",
      targetRef: SIGNAL_TX_BROADCAST_CHANNEL_NAME,
      dedupKey: `TX_NOTE:${latestPacket.packetSeq}:${label.toLowerCase().slice(0, 48)}`,
      summary: `${label} [seq #${latestPacket.packetSeq}]`,
    });
    if (res.duplicateBlocked) {
      toast.warning("ป้องกันรายการซ้ำ: บันทึกนี้มีอยู่แล้ว");
      return;
    }
    setLedger(res.ledger);
    setNoteInput("");
    toast.success("บันทึกหมายเหตุลงบัญชีส่งออก SHA-256 แล้ว");
  };

  // Build chronological waveform traces (oldest -> newest)
  const chrono = useMemo(() => [...packets].reverse(), [packets]);
  const srcPath = useMemo(
    () =>
      buildWavePath(
        chrono.map((p) => p.sampleValue),
        640,
        120
      ),
    [chrono]
  );
  const invPath = useMemo(
    () =>
      buildWavePath(
        chrono.map((p) => p.invertedSampleValue),
        640,
        120
      ),
    [chrono]
  );

  return (
    <div className="space-y-6">
      {/* Header & Live On-Air Status */}
      <section className="rounded-2xl border border-rose-500/40 bg-gradient-to-br from-slate-900 via-slate-950 to-rose-950/40 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-400/40">
                MODULE 49 · LIVE SIGNAL EXPORT TRANSMITTER
              </span>
              <span
                className={`px-2 py-0.5 rounded border font-bold flex items-center gap-1.5 ${
                  txRunning
                    ? "bg-emerald-500/25 text-emerald-200 border-emerald-400/60"
                    : "bg-slate-800 text-slate-300 border-slate-600"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    txRunning ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                  }`}
                />
                {txRunning ? `TX ON AIR @ ${rateHz} Hz` : "TX PAUSED"}
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/40">
                {SIGNAL_TX_GOVERNANCE.mode}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-600">
                HARDWARE_RF_TX=FALSE
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Radio className="w-6 h-6 text-rose-400" />
              เครื่องส่งออกสัญญาณสด (S.E.33 &amp; BroadcastChannel Stream)
            </h2>
            <p className="text-sm text-slate-300 max-w-4xl">
              กำลังเข้ารหัสและส่งออกเฟรม <strong className="text-cyan-300">S.E.33 (magic 0x33)</strong> แบบสดจากวงจร M45–M48 ผ่านช่อง{" "}
              <strong className="text-emerald-300 font-mono">{SIGNAL_TX_BROADCAST_CHANNEL_NAME}</strong>{" "}
              พร้อมระบบคัดกรองข้อมูลลับอัตโนมัติ (Secret Guard) และการส่งออกไฟล์ .jsonl / .json / Master Export (ไม่ส่งคลื่น RF หรือฮาร์ดแวร์จริง)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleToggleTx}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer ${
                txRunning
                  ? "bg-rose-500/25 text-rose-100 border-rose-400/60 hover:bg-rose-500/35"
                  : "bg-emerald-500/25 text-emerald-100 border-emerald-400/60 hover:bg-emerald-500/35"
              }`}
            >
              {txRunning ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              {txRunning ? "หยุดส่งออกชั่วคราว" : "สตาร์ทส่งออกสัญญาณ"}
            </button>
            <button
              onClick={handleBurstFive}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-amber-500/20 text-amber-200 border border-amber-400/50 hover:bg-amber-500/30 transition cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" /> ส่ง +5 Packets
            </button>
            <button
              onClick={() => onTriggerMasterExport?.()}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-indigo-500/20 text-indigo-200 border border-indigo-400/50 hover:bg-indigo-500/30 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Master Export
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">PACKETS SENT</div>
            <div className="mt-1 text-lg font-bold text-emerald-300 font-mono">
              #{latestPacket.packetSeq}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">TX RATE</div>
            <div className="mt-1 text-lg font-bold text-rose-300 font-mono">
              {rateHz} Hz
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">BROADCAST CH</div>
            <div className="mt-1 text-sm font-bold text-sky-300 font-mono">
              {broadcastStatus}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">CROSS-TAB RX</div>
            <div className="mt-1 text-lg font-bold text-cyan-300 font-mono">
              {crossTabRxCount}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">FRAME SIZE</div>
            <div className="mt-1 text-lg font-bold text-slate-100 font-mono">
              {latestPacket.se33ByteLength} B
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">SECRET GUARD</div>
            <div className="mt-1 text-sm font-bold text-emerald-300 font-mono">
              {latestPacket.secretGuardClean ? "CLEAN OK" : "BLOCKED"}
            </div>
          </div>
        </div>
      </section>

      {/* Self-Test & Controls Bar */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span
            className={`px-2 py-0.5 rounded font-bold ${
              selfTestReport.allPassed
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                : "bg-rose-500/20 text-rose-300 border border-rose-400/40"
            }`}
          >
            SELFTEST: {selfTestReport.passedCount}/{selfTestReport.totalChecks}
          </span>
          {selfTestReport.checks.map((c) => (
            <span
              key={c.id}
              title={c.detail}
              className="px-2 py-0.5 rounded border bg-slate-950 text-emerald-300 border-emerald-500/30 flex items-center gap-1"
            >
              <CheckCircle2 className="w-3 h-3" />
              {c.id}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg overflow-hidden border border-slate-700 text-xs font-mono">
            {RATES.map((r) => (
              <button
                key={r}
                onClick={() => setRateHz(r)}
                className={`px-2.5 py-1 cursor-pointer ${
                  rateHz === r
                    ? "bg-rose-500/30 text-rose-100"
                    : "bg-slate-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                {r}Hz
              </button>
            ))}
          </div>
          <button
            onClick={() => setEmitToAppRing((v) => !v)}
            className={`px-2.5 py-1 rounded text-xs font-mono border cursor-pointer ${
              emitToAppRing
                ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/40"
                : "bg-slate-950 text-slate-400 border-slate-700"
            }`}
          >
            S.E.33 Ring: {emitToAppRing ? "ON" : "OFF"}
          </button>
          <button
            onClick={handleRunSelfTests}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-mono cursor-pointer"
          >
            Re-run
          </button>
          <button
            onClick={() =>
              onTriggerKhandhaIntake?.(
                ledger,
                latestPacket.packetSeq,
                `TX_${rateHz}HZ`
              )
            }
            className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 text-xs font-mono flex items-center gap-1 cursor-pointer"
          >
            <ShieldCheck className="w-3 h-3" /> Khandha
          </button>
        </div>
      </section>

      {/* Live Dual-Trace Oscilloscope */}
      <section className="rounded-2xl border border-slate-800 bg-slate-950/90 p-5 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-rose-400" />
            ออสซิลโลสโคปสัญญาณส่งออกสด (Source Wave + 180° Phase-Inverted)
          </h3>
          <div className="flex items-center gap-3 text-[11px] font-mono">
            <span className="text-rose-300">● SRC: {latestPacket.sampleValue}</span>
            <span className="text-sky-300">● INV 180°: {latestPacket.invertedSampleValue}</span>
            <span className="text-slate-400">PHASE: {latestPacket.phase}</span>
          </div>
        </div>

        <svg viewBox="0 0 640 120" className="w-full h-36 rounded-xl bg-slate-900/60 border border-slate-800">
          <line x1="0" y1="60" x2="640" y2="60" stroke="#334155" strokeDasharray="4 4" />
          <polyline fill="none" stroke="#fb7185" strokeWidth="2.2" points={srcPath} />
          <polyline fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 3" points={invPath} />
        </svg>

        {/* Export Buttons & Latest Hex */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-[11px] font-mono text-emerald-300 truncate max-w-2xl">
            <span className="text-slate-400">S.E.33 HEX (24B preview):</span>{" "}
            {latestPacket.se33HexPreview}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleCopyHex}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Clipboard className="w-3.5 h-3.5" /> Copy Hex
            </button>
            <button
              onClick={handleDownloadSnapshot}
              className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-mono text-sky-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Snapshot .json
            </button>
            <button
              onClick={handleDownloadJsonl}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-mono text-emerald-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Stream .jsonl ({packets.length})
            </button>
          </div>
        </div>
      </section>

      {/* Live Multiplexed Packet Table */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">
            รายการแพ็กเก็ตที่ส่งออกล่าสุด (Ring Buffer 50 รายการ)
          </h3>
          <span className="text-xs font-mono text-slate-400">
            M45 GAP={latestPacket.busA.intervalPts} · M46 FIT={latestPacket.m46Fitness} · M47={latestPacket.m47Modules}M/{latestPacket.m47Missing}MISS · BUS_B={latestPacket.busB.stellaVerifiedCount}V/{latestPacket.busB.stellaPendingCount}P
          </span>
        </div>
        <div className="overflow-x-auto max-h-60 overflow-y-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-[11px] font-mono">
            <thead className="bg-slate-950 text-slate-400 sticky top-0">
              <tr>
                <th className="px-3 py-2">Seq</th>
                <th className="px-3 py-2">Timestamp</th>
                <th className="px-3 py-2">Sample / Inv</th>
                <th className="px-3 py-2">M45 Gap</th>
                <th className="px-3 py-2">M46 Fit</th>
                <th className="px-3 py-2">Size</th>
                <th className="px-3 py-2">SHA-256</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-slate-300 bg-slate-950/60">
              {packets.slice(0, 15).map((p) => (
                <tr key={`${p.packetSeq}-${p.packetHashSha256}`}>
                  <td className="px-3 py-1.5 text-emerald-300 font-bold">#{p.packetSeq}</td>
                  <td className="px-3 py-1.5 text-slate-400">{p.timestampIso.slice(11, 23)}</td>
                  <td className="px-3 py-1.5">
                    <span className="text-rose-300">{p.sampleValue}</span> /{" "}
                    <span className="text-sky-300">{p.invertedSampleValue}</span>
                  </td>
                  <td className="px-3 py-1.5">{p.busA.intervalPts}</td>
                  <td className="px-3 py-1.5 text-violet-300">{p.m46Fitness}</td>
                  <td className="px-3 py-1.5">{p.se33ByteLength}B</td>
                  <td className="px-3 py-1.5 text-emerald-400">
                    {p.packetHashSha256.slice(0, 12)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Append-Only SHA-256 TX Audit Ledger */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              บัญชีตรวจสอบการส่งออกสัญญาณ SHA-256 (Append-Only)
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              ENTRIES={ledger.length} · CHAIN_VALID={String(verify.valid).toUpperCase()} · HEAD={verify.headHash.slice(0, 16)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="เพิ่มบันทึกการส่งออก..."
              className="w-60 sm:w-72 rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <button
              onClick={handleCommitNote}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" /> บันทึก
            </button>
          </div>
        </div>

        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
          {[...ledger].reverse().map((entry) => (
            <div
              key={entry.hash}
              className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono flex flex-wrap items-center justify-between gap-2"
            >
              <div className="space-y-0.5">
                <div className="text-slate-200">
                  <span className="text-rose-400">#{entry.index}</span>{" "}
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                    {entry.category}
                  </span>{" "}
                  <span>{entry.summary}</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  {entry.timestampIso} · KEY={entry.dedupKey}
                </div>
              </div>
              <div className="text-[10px] text-emerald-300">
                SHA256:{entry.hash.slice(0, 12)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
