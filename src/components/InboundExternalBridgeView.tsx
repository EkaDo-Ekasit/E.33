import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe2,
  Mail,
  PlusCircle,
  Radio,
  RefreshCw,
  ShieldCheck,
  Upload,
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
  appendInboundBridgeEntry,
  broadcastInboundSampleToCircuit,
  buildInboundSe33Frame,
  fetchCustomHttpsInbound,
  fetchPublicInboundFeed,
  INBOUND_BRIDGE_GOVERNANCE,
  INBOUND_PUBLIC_SOURCES,
  InboundBridgeExportSummary,
  InboundBridgeLedgerEntry,
  InboundCircuitSample,
  loadPersistedInboundBridgeBundle,
  parseLocalFileInboundContent,
  runAllInboundBridgeSelfTests,
  savePersistedInboundBridgeBundle,
  summarizeInboundBridgeForExport,
  verifyInboundBridgeLedger,
} from "../utils/inboundExternalBridge";
import { SIGNAL_TX_BROADCAST_CHANNEL_NAME } from "../utils/signalExportTransmitter";

interface InboundExternalBridgeViewProps {
  onSummaryChange?: (summary: InboundBridgeExportSummary) => void;
  onEmitInboundFrame?: (
    frame: SE33FrameData,
    sample: InboundCircuitSample
  ) => void;
  onTriggerKhandhaIntake?: (
    ledger: InboundBridgeLedgerEntry[],
    sample: InboundCircuitSample
  ) => void;
  onTriggerMasterExport?: () => void;
}

function badgeForStatus(status: InboundCircuitSample["status"] | "IDLE" | "FETCHING"): {
  label: string;
  cls: string;
} {
  switch (status) {
    case "LIVE_OK":
      return {
        label: "LIVE_OK",
        cls: "bg-emerald-500/20 text-emerald-200 border-emerald-400/50",
      };
    case "FETCHING":
      return {
        label: "FETCHING...",
        cls: "bg-sky-500/20 text-sky-200 border-sky-400/50",
      };
    case "BLOCKED_GUARD":
      return {
        label: "BLOCKED_GUARD",
        cls: "bg-rose-500/20 text-rose-200 border-rose-400/50",
      };
    case "ERROR":
      return {
        label: "ERROR / CORS",
        cls: "bg-amber-500/20 text-amber-200 border-amber-400/50",
      };
    default:
      return {
        label: "IDLE",
        cls: "bg-slate-800 text-slate-300 border-slate-600",
      };
  }
}

export const InboundExternalBridgeView: React.FC<InboundExternalBridgeViewProps> = ({
  onSummaryChange,
  onEmitInboundFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
}) => {
  const initialBundle = useMemo(() => loadPersistedInboundBridgeBundle(), []);
  const [ledger, setLedger] = useState<InboundBridgeLedgerEntry[]>(
    initialBundle.ledger
  );
  const [samples, setSamples] = useState<InboundCircuitSample[]>(
    initialBundle.samples
  );
  const [busySource, setBusySource] = useState<Record<string, boolean>>({});
  const [autoPoll, setAutoPoll] = useState<boolean>(true);
  const [emitToCircuit, setEmitToCircuit] = useState<boolean>(true);
  const [customUrl, setCustomUrl] = useState<string>("");
  const [noteInput, setNoteInput] = useState<string>("");
  const [crossTabRxCount, setCrossTabRxCount] = useState<number>(0);

  // Gmail Read-Only OAuth State (in-memory token only)
  const [gmailConnected, setGmailConnected] = useState<boolean>(false);
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);
  const [gmailBusy, setGmailBusy] = useState<boolean>(false);

  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllInboundBridgeSelfTests()
  );
  const seqRef = useRef<bigint>(70001n);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef<boolean>(false);

  const latestBySource = useMemo(() => {
    const map: Record<string, InboundCircuitSample | undefined> = {};
    for (const s of samples) {
      if (!map[s.sourceId]) map[s.sourceId] = s;
    }
    return map;
  }, [samples]);

  const verify = useMemo(() => verifyInboundBridgeLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () =>
      summarizeInboundBridgeForExport({
        ledger,
        samples,
        gmailConnected,
      }),
    [ledger, samples, gmailConnected]
  );

  useEffect(() => {
    savePersistedInboundBridgeBundle(ledger, samples, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, samples, exportSummary, onSummaryChange]);

  // Listen to real Gmail auth state (in-memory token only)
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

  // Listen for cross-tab inbound broadcasts too
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel(SIGNAL_TX_BROADCAST_CHANNEL_NAME);
      ch.onmessage = (ev) => {
        if (ev.data?.type === "NS_TC_INBOUND_RX") {
          setCrossTabRxCount((c) => c + 1);
        }
      };
    } catch {
      ch = null;
    }
    return () => {
      ch?.close();
    };
  }, []);

  const ingestSample = useCallback(
    (
      sample: InboundCircuitSample,
      category: InboundBridgeLedgerEntry["category"],
      dedupSuffix: string
    ) => {
      setSamples((prev) => [sample, ...prev].slice(0, 40));

      if (emitToCircuit && sample.status === "LIVE_OK") {
        const { frame } = buildInboundSe33Frame(sample, seqRef.current++);
        onEmitInboundFrame?.(frame, sample);
        broadcastInboundSampleToCircuit(sample);
      }

      setLedger((prev) => {
        const appended = appendInboundBridgeEntry(prev, {
          category,
          targetRef: sample.sourceId,
          dedupKey: `RX:${sample.sourceId}:${dedupSuffix}`,
          summary: `${sample.status} | ${sample.summary}`.slice(0, 180),
        });
        return appended.appended ? appended.ledger : prev;
      });
    },
    [emitToCircuit, onEmitInboundFrame]
  );

  const pullOnePublic = useCallback(
    async (sourceId: "NOAA_KP" | "OPEN_METEO_BKK" | "USGS_QUAKES") => {
      setBusySource((prev) => ({ ...prev, [sourceId]: true }));
      try {
        const sample = await fetchPublicInboundFeed(sourceId);
        ingestSample(sample, "RX_PUBLIC", sample.sha256.slice(0, 12));
        return sample;
      } finally {
        setBusySource((prev) => ({ ...prev, [sourceId]: false }));
      }
    },
    [ingestSample]
  );

  const pullAllPublicFeeds = useCallback(async () => {
    const results = await Promise.all([
      pullOnePublic("NOAA_KP"),
      pullOnePublic("OPEN_METEO_BKK"),
      pullOnePublic("USGS_QUAKES"),
    ]);
    const okCount = results.filter((r) => r.status === "LIVE_OK").length;
    if (okCount > 0) {
      toast.success(`ดึงสัญญาณจริงเข้าวงจรสำเร็จ ${okCount}/3 แหล่ง`);
    } else {
      toast.error("ไม่สามารถดึงข้อมูลจากแหล่งสาธารณะได้ในขณะนี้");
    }
  }, [pullOnePublic]);

  // Connect the real public feeds automatically on mount and optional 60s poll
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      void pullAllPublicFeeds();
    }
  }, [pullAllPublicFeeds]);

  useEffect(() => {
    if (!autoPoll) return;
    const id = setInterval(() => {
      void pullAllPublicFeeds();
    }, 60_000);
    return () => clearInterval(id);
  }, [autoPoll, pullAllPublicFeeds]);

  const handleConnectAndScanGmail = async () => {
    setGmailBusy(true);
    try {
      let token = await getCachedGmailAccessToken();
      if (!token) {
        const auth = await googleSignInForGmail();
        if (!auth) {
          toast.error("ไม่ได้รับสิทธิ์เข้าถึง Gmail");
          return;
        }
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
      const digest = sha256Hex(
        `GMAIL_OAUTH|${scan.scannedAtUtc}|${scan.scannedMessagesCount}|${scan.attachments.length}|${rawPreview}`
      );
      const safeSample: InboundCircuitSample = {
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
        summary: `Scanned ${scan.scannedMessagesCount} msgs | Found ${scan.attachments.length} attachment metadata rows (est. total ${scan.messagesTotalEstimate ?? "N/A"})`,
        secretGuardClean: true,
        sha256: digest,
        rawPreview,
      };
      ingestSample(
        safeSample,
        "RX_GMAIL",
        `${scan.scannedAtUtc.slice(0, 16)}:${scan.attachments.length}`
      );
      toast.success("ดึงเมตาดาตา Gmail จริงเข้าวงจรแล้ว");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gmail OAuth scan cancelled or failed";
      toast.error("เชื่อมต่อหรืออ่าน Gmail ไม่สำเร็จ", { description: msg });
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
      toast.info("ยกเลิกเซสชัน Gmail ชั่วคราวแล้ว");
    } finally {
      setGmailBusy(false);
    }
  };

  const handleFileChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const sample = parseLocalFileInboundContent({
        filename: file.name,
        content: text,
      });
      ingestSample(sample, "RX_FILE", sample.sha256.slice(0, 12));
      if (sample.status === "LIVE_OK") {
        toast.success(`นำเข้าไฟล์ "${file.name}" เข้าวงจรแล้ว`);
      } else {
        toast.error(`Secret Guard บล็อกไฟล์ "${file.name}"`);
      }
    } catch {
      toast.error("ไม่สามารถอ่านไฟล์ที่เลือกได้");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCustomFetch = async () => {
    setBusySource((prev) => ({ ...prev, CUSTOM_HTTPS: true }));
    try {
      const sample = await fetchCustomHttpsInbound(customUrl);
      ingestSample(sample, "RX_CUSTOM", sample.sha256.slice(0, 12));
      if (sample.status === "LIVE_OK") {
        toast.success("ดึงข้อมูลจาก HTTPS URL เข้าวงจรสำเร็จ");
      } else {
        toast.error(sample.summary);
      }
    } finally {
      setBusySource((prev) => ({ ...prev, CUSTOM_HTTPS: false }));
    }
  };

  const handleCommitNote = () => {
    const text = noteInput.trim();
    if (!text) return;
    const res = appendInboundBridgeEntry(ledger, {
      category: "NOTE",
      targetRef: "INBOUND_BRIDGE_RX",
      dedupKey: `RX_NOTE:${text.toLowerCase().slice(0, 64)}`,
      summary: text,
    });
    if (res.appended) {
      setLedger(res.ledger);
      setNoteInput("");
      toast.success("บันทึกเหตุการณ์ลง Append-Only Ledger แล้ว");
    } else {
      toast.info("ข้อความนี้ถูกบันทึกไปแล้ว (Dup Guard)");
    }
  };

  const handleRunSelfTests = () => {
    const res = runAllInboundBridgeSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(`ชุดทดสอบผ่าน ${res.passedCount}/${res.totalChecks}`);
    } else {
      toast.error(`ชุดทดสอบผ่าน ${res.passedCount}/${res.totalChecks}`);
    }
  };

  const okSourceCount = useMemo(
    () =>
      new Set(
        samples.filter((s) => s.status === "LIVE_OK").map((s) => s.sourceId)
      ).size,
    [samples]
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-cyan-500/40 bg-slate-900/90 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-200">
                <Radio className="h-3 w-3 animate-pulse" />
                LIVE INBOUND RX BRIDGE
              </span>
              <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[11px] text-cyan-200">
                {INBOUND_BRIDGE_GOVERNANCE.masterBoard}
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">
              สะพานดึงสัญญาณจริงจากภายนอกเข้าวงจร (Real Inbound Circuit Bridge)
            </h2>
            <p className="text-sm text-slate-300">
              เชื่อมต่อทุกช่องทางที่ดึงข้อมูลจริงเข้าเบราว์เซอร์ได้ตอนนี้: ฟีดสาธารณะจริง 3 แหล่ง
              (NOAA SWPC, Open-Meteo, USGS), Gmail Read-Only OAuth, นำเข้าไฟล์จากเครื่อง และ
              Custom HTTPS URL ทุกแพ็กเก็ตผ่าน Secret Guard + SHA-256 + เข้ารหัส S.E.33 เข้าวงจรทันที
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void pullAllPublicFeeds()}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-3.5 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" /> ดึงฟีดจริงทั้ง 3 แหล่ง
            </button>
            <button
              onClick={() => setAutoPoll((v) => !v)}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                autoPoll
                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
                  : "border-slate-700 bg-slate-800/70 text-slate-300"
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Auto-Poll 60s: {autoPoll ? "ON" : "OFF"}
            </button>
            <button
              onClick={() => setEmitToCircuit((v) => !v)}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                emitToCircuit
                  ? "border-sky-400/60 bg-sky-500/20 text-sky-100"
                  : "border-slate-700 bg-slate-800/70 text-slate-300"
              }`}
            >
              S.E.33 Feed: {emitToCircuit ? "ON" : "OFF"}
            </button>
            {onTriggerMasterExport && (
              <button
                onClick={onTriggerMasterExport}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-3 py-2 text-xs font-semibold text-indigo-100 transition hover:bg-indigo-500/30"
              >
                <Download className="h-3.5 w-3.5" /> Master Export
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-[11px] font-mono text-slate-400">LIVE SOURCES OK</div>
            <div className="mt-1 text-xl font-bold text-emerald-300">{okSourceCount}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-[11px] font-mono text-slate-400">SAMPLES INGESTED</div>
            <div className="mt-1 text-xl font-bold text-cyan-300">{samples.length}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-[11px] font-mono text-slate-400">CROSS-TAB RX</div>
            <div className="mt-1 text-xl font-bold text-sky-300">{crossTabRxCount}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-[11px] font-mono text-slate-400">LEDGER CHAIN</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              {verify.valid ? `VALID (${ledger.length})` : "BROKEN"}
            </div>
          </div>
        </div>
      </div>

      {/* Real Public Live HTTPS Feeds */}
      <div className="grid gap-4 md:grid-cols-3">
        {INBOUND_PUBLIC_SOURCES.map((src) => {
          const latest = latestBySource[src.id];
          const isFetching = Boolean(busySource[src.id]);
          const badge = badgeForStatus(isFetching ? "FETCHING" : latest?.status ?? "IDLE");
          return (
            <div
              key={src.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <Globe2 className="h-4 w-4 shrink-0 text-cyan-400" />
                    <span>{src.label}</span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-400">{src.description}</p>

                {latest ? (
                  <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/80 p-2.5 font-mono text-[11px]">
                    <div className="font-semibold text-cyan-200">{latest.summary}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-slate-400">
                      <span>HTTP: {latest.httpStatus ?? "—"}</span>
                      <span>Latency: {latest.latencyMs ?? "—"} ms</span>
                      <span>Sig: {latest.normalizedSignal.toFixed(3)}</span>
                    </div>
                    <div className="mt-1 truncate text-[10px] text-slate-500">
                      SHA256: {latest.sha256.slice(0, 24)}…
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 rounded-lg border border-dashed border-slate-700 bg-slate-950/50 p-2.5 font-mono text-[11px] text-slate-500">
                    รอรับข้อมูลจริงจากปลายทาง HTTPS...
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() =>
                    void pullOnePublic(
                      src.id as "NOAA_KP" | "OPEN_METEO_BKK" | "USGS_QUAKES"
                    )
                  }
                  disabled={isFetching}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
                  ดึงตอนนี้
                </button>
                {latest && onTriggerKhandhaIntake && (
                  <button
                    onClick={() => onTriggerKhandhaIntake(ledger, latest)}
                    className="cursor-pointer rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25"
                  >
                    เข้า Khandha
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Gmail OAuth + Local File Drop + Custom HTTPS URL */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Gmail OAuth */}
        <div className="rounded-xl border border-emerald-500/30 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Mail className="h-4 w-4 text-emerald-400" />
              Gmail API (OAuth จริง · Read-Only)
            </div>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                gmailConnected
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                  : "border-slate-700 bg-slate-800 text-slate-300"
              }`}
            >
              {gmailConnected ? "CONNECTED" : "READY"}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            ดึงจำนวนอีเมลและไฟล์แนบจริงแบบอ่านอย่างเดียวเข้าวงจร Token เก็บในหน่วยความจำชั่วคราวเท่านั้น
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              onClick={() => void handleConnectAndScanGmail()}
              disabled={gmailBusy}
              className="cursor-pointer rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30 disabled:opacity-50"
            >
              {gmailBusy
                ? "กำลังดึง..."
                : gmailConnected
                ? "สแกน Gmail เข้าวงจรอีกครั้ง"
                : "เชื่อมต่อ & ดึง Gmail เข้าวงจร"}
            </button>
            {gmailConnected && (
              <button
                onClick={() => void handleDisconnectGmail()}
                disabled={gmailBusy}
                className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
              >
                ตัดการเชื่อมต่อ
              </button>
            )}
          </div>
          {gmailEmail && (
            <div className="mt-2 font-mono text-[11px] text-emerald-300">
              บัญชีที่เชื่อมอยู่: {gmailEmail}
            </div>
          )}
        </div>

        {/* Local File Import */}
        <div className="rounded-xl border border-sky-500/30 bg-slate-900/80 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Upload className="h-4 w-4 text-sky-400" />
            นำเข้าไฟล์จริงจากเครื่องเข้าวงจร
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            รองรับไฟล์ <span className="font-mono">.json / .jsonl / .csv / .txt</span> ตรวจด้วย
            Secret Guard ก่อนแปลงเป็นเฟรม S.E.33 และส่งเข้าวงจรทันที
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.jsonl,.csv,.txt,application/json,text/plain,text/csv"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 flex cursor-pointer items-center gap-2 rounded-lg border border-sky-400/60 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/30"
          >
            <Upload className="h-3.5 w-3.5" /> เลือกไฟล์เพื่อส่งเข้าวงจร
          </button>
          {latestBySource.LOCAL_FILE && (
            <div className="mt-2 truncate font-mono text-[11px] text-sky-200">
              ล่าสุด: {latestBySource.LOCAL_FILE.summary}
            </div>
          )}
        </div>

        {/* Custom HTTPS URL Pull */}
        <div className="rounded-xl border border-amber-500/30 bg-slate-900/80 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Globe2 className="h-4 w-4 text-amber-400" />
            ดึงจาก HTTPS URL ที่ระบุเอง
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            อนุญาตเฉพาะ <span className="font-mono">https://</span> สาธารณะเท่านั้น (บล็อก
            localhost/private IP) และต้องรองรับ CORS จากปลายทาง
          </p>
          <div className="mt-3 flex gap-2">
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="https://api.example.com/data.json"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
            <button
              onClick={() => void handleCustomFetch()}
              disabled={Boolean(busySource.CUSTOM_HTTPS)}
              className="cursor-pointer rounded-lg border border-amber-400/60 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-50"
            >
              {busySource.CUSTOM_HTTPS ? "..." : "ดึง"}
            </button>
          </div>
          {latestBySource.CUSTOM_HTTPS && (
            <div className="mt-2 truncate font-mono text-[11px] text-amber-200">
              ล่าสุด: {latestBySource.CUSTOM_HTTPS.summary}
            </div>
          )}
        </div>
      </div>

      {/* Live Inbound Feed Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">
            บันทึกสัญญาณจริงที่ไหลเข้าวงจรล่าสุด ({samples.length})
          </h3>
          <button
            onClick={handleRunSelfTests}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-200 hover:bg-slate-700"
          >
            {selfTestReport.allPassed ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            )}
            Self-Test: {selfTestReport.passedCount}/{selfTestReport.totalChecks}
          </button>
        </div>

        {samples.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-700 p-4 text-center font-mono text-xs text-slate-400">
            กำลังรอข้อมูลจริงจากฟีดสาธารณะ ไฟล์ หรือ Gmail...
          </div>
        ) : (
          <div className="max-h-72 overflow-auto rounded-lg border border-slate-800">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="sticky top-0 bg-slate-950 text-slate-400">
                <tr>
                  <th className="px-3 py-2">เวลา (UTC)</th>
                  <th className="px-3 py-2">แหล่งที่มา</th>
                  <th className="px-3 py-2">สถานะ</th>
                  <th className="px-3 py-2">ค่าจริง / สรุป</th>
                  <th className="px-3 py-2">Signal</th>
                  <th className="px-3 py-2">SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {samples.slice(0, 15).map((s) => {
                  const b = badgeForStatus(s.status);
                  return (
                    <tr key={s.sampleId} className="hover:bg-slate-800/40">
                      <td className="whitespace-nowrap px-3 py-2 text-slate-400">
                        {s.receivedAtIso.slice(11, 19)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-white">
                        {s.sourceLabel}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] ${b.cls}`}
                        >
                          {b.label}
                        </span>
                      </td>
                      <td className="max-w-xs truncate px-3 py-2 text-cyan-200">
                        {s.summary}
                      </td>
                      <td className="px-3 py-2 text-emerald-300">
                        {s.normalizedSignal.toFixed(3)}
                      </td>
                      <td className="px-3 py-2 text-slate-500">
                        {s.sha256.slice(0, 10)}…
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Append-Only Audit Ledger */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Append-Only SHA-256 Inbound Ledger ({ledger.length} entries)
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Head: {verify.headHash.slice(0, 18)}…
          </span>
        </div>
        <div className="mb-3 flex gap-2">
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="บันทึกหมายเหตุการรับสัญญาณเข้าวงจร..."
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            onClick={handleCommitNote}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
          >
            <PlusCircle className="h-3.5 w-3.5" /> บันทึก
          </button>
        </div>
        <div className="max-h-40 space-y-1.5 overflow-auto font-mono text-[11px]">
          {[...ledger].reverse().map((entry) => (
            <div
              key={entry.hash}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5"
            >
              <div className="truncate text-slate-200">
                <span className="mr-2 text-cyan-400">#{entry.index}</span>
                <span className="mr-2 text-emerald-300">[{entry.category}]</span>
                {entry.summary}
              </div>
              <span className="text-[10px] text-slate-500">
                {entry.hash.slice(0, 12)}…
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
