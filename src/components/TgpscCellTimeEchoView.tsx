import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Brain,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCode2,
  GitCommit,
  Layers,
  Lock,
  Package,
  Play,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendAcceptedEchoWithRipple,
  buildPortableTgpscHtml,
  createInitialTgpscLedger,
  encodePortableCapsule,
  formatAsiaBangkokTimestamp,
  loadTgpscLedger,
  loadTgpscPersistenceEnabled,
  NeuralPathwayStageId,
  PortableCapsuleResult,
  ReceiverValidationResult,
  runAllTgpscVerificationChecks,
  saveTgpscLedger,
  setTgpscPersistenceEnabled,
  TGPSC_GOVERNANCE_RULES,
  TGPSC_IMPLEMENTATION_REF,
  TGPSC_NEURAL_PATHWAY,
  TGPSC_SPEC,
  TGPSC_TRANSFER_PROTOCOL,
  TgpscEchoLedgerEvent,
  TgpscExportSummary,
  TgpscSelfTestReport,
  validateAndDecodeReceiverInput,
  verifyTgpscLedgerChain,
} from "../utils/tgpscCellTimeEcho";

interface TgpscCellTimeEchoViewProps {
  onSummaryChange?: (summary: TgpscExportSummary) => void;
  onEmitTgpscFrame?: (ledger: TgpscEchoLedgerEvent[]) => void;
  onTriggerKhandhaIntake?: (ledger: TgpscEchoLedgerEvent[]) => void;
}

const DEFAULT_SOURCE_SAMPLE = [
  "ROOT=1co-TGPSC-Hold | PROJECT=NEBULA N-001",
  "ไทย-จีน BRIDGE :: ระบบเซลล์เวลา TGPSC (Lossless UTF-8 / Asia/Bangkok)",
  "USER_PROVIDED != VERIFIED | SIMULATION_NOT_REAL_OPERATION=TRUE | LAW=LOVE=ANCHOR",
].join("\n");

export const TgpscCellTimeEchoView: React.FC<TgpscCellTimeEchoViewProps> = ({
  onSummaryChange,
  onEmitTgpscFrame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<TgpscEchoLedgerEvent[]>(() => loadTgpscLedger());
  const [persistenceEnabled, setPersistenceEnabled] = useState<boolean>(() =>
    loadTgpscPersistenceEnabled()
  );

  // Encoder state
  const [encodeText, setEncodeText] = useState<string>(DEFAULT_SOURCE_SAMPLE);
  const [chunkSize, setChunkSize] = useState<number>(TGPSC_SPEC.chunkSize);
  const [encodedCapsule, setEncodedCapsule] = useState<PortableCapsuleResult | null>(null);
  const [isEncoding, setIsEncoding] = useState<boolean>(false);

  // Receiver state
  const [sourceLabel, setSourceLabel] = useState<string>("NEBULA_N001_OPERATOR");
  const [receiverPaste, setReceiverPaste] = useState<string>("");
  const [validation, setValidation] = useState<ReceiverValidationResult | null>(null);
  const [isValidating, setIsValidating] = useState<boolean>(false);

  // Self-test state
  const [selfTestReport, setSelfTestReport] = useState<TgpscSelfTestReport | null>(null);
  const [isRunningSelfTest, setIsRunningSelfTest] = useState<boolean>(false);

  // Live Asia/Bangkok clock tick (only display formatting, no background network)
  const [bangkokNow, setBangkokNow] = useState<string>(() => formatAsiaBangkokTimestamp());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBangkokNow(formatAsiaBangkokTimestamp());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const ledgerVerification = useMemo(() => verifyTgpscLedgerChain(ledger), [ledger]);

  const activeSummary: TgpscExportSummary = useMemo(() => {
    const head = ledger[ledger.length - 1];
    return {
      root: TGPSC_SPEC.root,
      project: TGPSC_SPEC.project,
      totalEvents: ledger.length,
      echoAcceptedCount: ledger.filter((e) => e.eventType === "ECHO_ACCEPTED").length,
      rippleCount: ledger.filter((e) => e.eventType === "RIPPLE_EMITTED").length,
      headHash: head?.eventHash ?? "GENESIS",
      headTimestampBangkok: head?.timestampBangkok ?? "—",
      valid: ledgerVerification.valid,
      persistenceMode: persistenceEnabled ? "USER_CONTROLLED_SAVED" : "SESSION_MEMORY_ONLY",
    };
  }, [ledger, ledgerVerification.valid, persistenceEnabled]);

  useEffect(() => {
    onSummaryChange?.(activeSummary);
  }, [activeSummary, onSummaryChange]);

  // Persist only if user explicitly enabled PERSISTENCE=USER_CONTROLLED
  useEffect(() => {
    if (persistenceEnabled) {
      saveTgpscLedger(ledger);
    }
  }, [ledger, persistenceEnabled]);

  const handleTogglePersistence = () => {
    const next = !persistenceEnabled;
    setTgpscPersistenceEnabled(next);
    setPersistenceEnabled(next);
    if (next) {
      saveTgpscLedger(ledger);
      toast.success("User-Controlled Local Persistence Enabled", {
        description: "TGPSC Echo Ledger saved to browser localStorage.",
      });
    } else {
      toast.info("Switched to Session Memory Mode", {
        description: "Automatic localStorage writes disabled (PERMISSION_BEFORE_SIDE_EFFECT=TRUE).",
      });
    }
  };

  const handleEncode = async (customChunkSize?: number) => {
    const targetSize = customChunkSize ?? chunkSize;
    if (!encodeText.trim()) {
      toast.warning("INCOMPLETE_INPUT", { description: "Enter UTF-8 text before encoding." });
      return;
    }
    setIsEncoding(true);
    try {
      const cap = await encodePortableCapsule(encodeText, targetSize);
      setEncodedCapsule(cap);
      toast.success(`Encoded (${cap.copyMode})`, {
        description: `${cap.utf8ByteLength}B UTF-8 -> ${cap.gzipByteLength}B GZIP · ${cap.totalChunks} chunk(s) · SHA-256 ${cap.sha256.slice(0, 12)}...`,
      });
    } catch (err) {
      toast.error("Encode Failed", {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setIsEncoding(false);
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${label}`, { description: `${text.length} chars ready to paste.` });
    } catch {
      toast.error("Clipboard Unavailable", { description: "Select text manually to copy." });
    }
  };

  const handleValidateReceiver = async (overrideInput?: string, overrideSource?: string) => {
    const raw = overrideInput ?? receiverPaste;
    const src = overrideSource ?? sourceLabel;
    setIsValidating(true);
    try {
      const result = await validateAndDecodeReceiverInput(raw, src);
      setValidation(result);
      if (result.verdict === "ACCEPT") {
        toast.success("VALIDATE=ACCEPT", {
          description: `SHA-256 verified (${result.utf8ByteLength}B). Ready for Echo & Ripple.`,
        });
      } else if (result.verdict === "WAIT") {
        toast.info("RECEIVER=WAIT", { description: result.message });
      } else {
        toast.warning(`RECEIVER=HOLD (${result.reason})`, { description: result.message });
      }
      return result;
    } finally {
      setIsValidating(false);
    }
  };

  const handleAcceptAndCommitEcho = async () => {
    const result = await handleValidateReceiver();
    if (!result || result.verdict !== "ACCEPT") {
      return;
    }
    try {
      const nextLedger = appendAcceptedEchoWithRipple(ledger, result, sourceLabel);
      setLedger(nextLedger);
      const echoEvt = nextLedger[nextLedger.length - 2];
      const rippleEvt = nextLedger[nextLedger.length - 1];
      toast.success("ECHO_ACCEPTED + IMMEDIATE RIPPLE", {
        description: `${echoEvt.eventId} -> ${rippleEvt.eventId} (${nextLedger.length} entries)`,
      });
    } catch (err) {
      toast.error("KLOTHO Governance Hold", {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleLoadGuardPreset = async (
    mode: "REORDER_3" | "MISSING_CHUNK" | "DUPLICATE_CHUNK" | "MIXED_CAPSULE" | "BAD_CHECKSUM"
  ) => {
    const longSample = Array.from({ length: 16 }, (_, idx) =>
      `[${idx + 1}] TGPSC-HOLD NEBULA N-001 ไทย-中文 segment=${idx * 11} :: SHA256_GUARD`
    ).join("\n");
    const cap = await encodePortableCapsule(longSample, 240);

    let payload = "";
    if (mode === "REORDER_3") {
      payload = [...cap.chunks].reverse().join("\n");
    } else if (mode === "MISSING_CHUNK") {
      payload = cap.chunks.slice(0, cap.chunks.length - 1).join("\n");
    } else if (mode === "DUPLICATE_CHUNK") {
      payload = [...cap.chunks, cap.chunks[0]].join("\n");
    } else if (mode === "MIXED_CAPSULE") {
      const other = await encodePortableCapsule("Different capsule origin B", 240);
      payload = `${cap.chunks[0]}\n${other.chunks[0]}`;
    } else {
      const single = await encodePortableCapsule("Tamper checksum test", 1800);
      const parts = single.singleCopyString.split("|");
      parts[3] = "0".repeat(64);
      payload = parts.join("|");
    }

    setReceiverPaste(payload);
    await handleValidateReceiver(payload, sourceLabel);
  };

  const handleRunSelfTest = async () => {
    setIsRunningSelfTest(true);
    try {
      const report = await runAllTgpscVerificationChecks();
      setSelfTestReport(report);
      if (report.allPassed) {
        toast.success(`TGPSC Self-Test: ${report.passedCount}/${report.totalChecks} PASS`, {
          description: "GZIP, Base64URL, UTF-8, Chunk Reorder & all Fail-Closed Guards verified.",
        });
      } else {
        toast.error(`TGPSC Self-Test: ${report.passedCount}/${report.totalChecks} PASS`);
      }
    } finally {
      setIsRunningSelfTest(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      spec: TGPSC_SPEC,
      implementation_ref: TGPSC_IMPLEMENTATION_REF,
      exported_at_utc: new Date().toISOString(),
      exported_at_bangkok: bangkokNow,
      chain_valid: ledgerVerification.valid,
      events: ledger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tgpsc-cell-time-echo-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported TGPSC Echo Ledger (JSON)");
  };

  const handleDownloadPortableHtml = () => {
    const html = buildPortableTgpscHtml(ledger);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tgpsc-cell-time-echo.html";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Downloaded Portable HTML Snapshot", {
      description: "Offline-first snapshot tgpsc-cell-time-echo.html saved.",
    });
  };

  const verdictBadge = useMemo(() => {
    if (!validation) {
      return {
        label: "READY / IDLE",
        cls: "bg-slate-800 text-slate-300 border-slate-700",
      };
    }
    if (validation.verdict === "ACCEPT") {
      return {
        label: "ACCEPT · SHA-256 VERIFIED",
        cls: "bg-emerald-500/20 text-emerald-300 border-emerald-500/50",
      };
    }
    if (validation.verdict === "WAIT") {
      return {
        label: "WAIT · INCOMPLETE_INPUT",
        cls: "bg-amber-500/15 text-amber-300 border-amber-500/40",
      };
    }
    return {
      label: `HOLD · ${validation.reason}`,
      cls: "bg-rose-500/20 text-rose-300 border-rose-500/50",
    };
  }, [validation]);

  const stageTone = (stageId: NeuralPathwayStageId) => {
    const status = validation?.pathwayTrace?.[stageId] ?? "IDLE";
    if (status === "PASS") {
      return "border-emerald-500/50 bg-emerald-950/30 text-emerald-200";
    }
    if (status === "HOLD") {
      return "border-rose-500/50 bg-rose-950/30 text-rose-200";
    }
    if (status === "WAIT") {
      return "border-amber-500/50 bg-amber-950/30 text-amber-200";
    }
    return "border-slate-800 bg-slate-950/60 text-slate-300";
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Top Canonical Banner & Action Controls */}
      <section className="bg-slate-900/90 border border-cyan-500/30 rounded-2xl p-5 shadow-xl shadow-cyan-500/5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-bold tracking-wider">
                TGPSC CELL TIME ECHO
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                ROOT={TGPSC_SPEC.root}
              </span>
              <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/40">
                PROJECT={TGPSC_SPEC.project}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                MODE={TGPSC_SPEC.mode}
              </span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Mobile-first, offline-first GZIP + Base64URL + SHA-256 portable capsule codec &amp; fail-closed paste receiver.{" "}
              <span className="text-amber-300">USER_PROVIDED != VERIFIED</span> ·{" "}
              <span className="text-cyan-300">SIMULATION_NOT_REAL_OPERATION=TRUE</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTest}
              disabled={isRunningSelfTest}
              className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/50 font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {isRunningSelfTest ? "Verifying..." : "Run Self-Test (8/8)"}
            </button>

            <button
              type="button"
              onClick={handleTogglePersistence}
              className={`px-3 py-2 rounded-xl border font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                persistenceEnabled
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50"
                  : "bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-600"
              }`}
              title="PERSISTENCE=USER_CONTROLLED & PERMISSION_BEFORE_SIDE_EFFECT=TRUE"
            >
              {persistenceEnabled ? (
                <Unlock className="w-3.5 h-3.5 text-cyan-300" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span>{persistenceEnabled ? "LocalStorage: ON" : "Session-Only (Ask)"}</span>
            </button>

            {onEmitTgpscFrame && (
              <button
                type="button"
                onClick={() => onEmitTgpscFrame(ledger)}
                className="px-3 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-indigo-300" /> Emit S.E.33 Frame
              </button>
            )}

            {onTriggerKhandhaIntake && (
              <button
                type="button"
                onClick={() => onTriggerKhandhaIntake(ledger)}
                className="px-3 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/40 font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5 text-purple-300" /> Log Khandha Intake
              </button>
            )}
          </div>
        </div>

        {/* Status Metrics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80">
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" /> Asia/Bangkok (+07:00)
            </div>
            <div className="text-slate-100 font-bold mt-1 truncate">{bangkokNow}</div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-emerald-400" /> Portable Codec
            </div>
            <div className="text-emerald-300 font-bold mt-1">
              {TGPSC_SPEC.compress} + {TGPSC_SPEC.encode} · {chunkSize}ch
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" /> Echo Ledger Chain
            </div>
            <div className="text-slate-100 font-bold mt-1">
              {ledger.length} Events · {ledgerVerification.valid ? "SHA-256 VALID" : "HOLD"}
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
              <GitCommit className="w-3.5 h-3.5 text-amber-400" /> Reference Status (Unconfirmed)
            </div>
            <div className="text-amber-300 font-bold mt-1 truncate" title={TGPSC_IMPLEMENTATION_REF.commit}>
              ESP32: {TGPSC_IMPLEMENTATION_REF.status.esp32Build}
            </div>
          </div>
        </div>
      </section>

      {/* Neural Pathway & Transfer Protocol */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" /> [NEURAL_PATHWAY] Live Routing Pipeline
            </h2>
            <span className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${verdictBadge.cls}`}>
              {verdictBadge.label}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {TGPSC_NEURAL_PATHWAY.map((stage) => {
              const st = validation?.pathwayTrace?.[stage.id] ?? "IDLE";
              return (
                <div key={stage.id} className={`rounded-xl border p-3 transition ${stageTone(stage.id)}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs">{stage.id}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950/70 border border-current/30">
                      {st}
                    </span>
                  </div>
                  <div className="text-[10px] text-cyan-300 mt-0.5">{stage.role}</div>
                  <div className="text-[11px] opacity-80 mt-1 leading-snug">{stage.description}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" /> [TRANSFER_PROTOCOL] 1 → 7
          </h2>
          <ol className="space-y-1.5 text-[11px]">
            {TGPSC_TRANSFER_PROTOCOL.map((step) => {
              const active =
                (step.step <= 2 && Boolean(receiverPaste.trim())) ||
                (step.step === 3 && Boolean(validation)) ||
                (step.step >= 4 && step.step <= 6 && validation?.verdict === "ACCEPT") ||
                (step.step === 7 && ledger.length > 1);
              return (
                <li
                  key={step.step}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border ${
                    active
                      ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                      : "bg-slate-950/60 border-slate-800 text-slate-400"
                  }`}
                >
                  <span>
                    <strong className="text-slate-200">{step.step}.</strong> {step.code}
                  </span>
                  {active && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Main Workspace: Portable Codec Encoder (Left) + Fail-Closed Paste Receiver (Right) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Encoder Panel */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4" /> [PORTABLE_CODEC] GZIP + BASE64URL Encoder
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Lossless UTF-8 · 1_COPY_IF_FITS (≤{chunkSize} chars) · SAFE_CHUNKS on overflow
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-400">CHUNK_SIZE:</label>
              <input
                type="number"
                min={120}
                max={4000}
                step={60}
                value={chunkSize}
                onChange={(e) => setChunkSize(Math.max(120, Math.min(4000, Number(e.target.value) || 1800)))}
                className="w-20 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 text-right"
              />
            </div>
          </div>

          <textarea
            value={encodeText}
            onChange={(e) => setEncodeText(e.target.value)}
            rows={5}
            placeholder="Paste exact UTF-8 text (Thai, Chinese, English, JSON) to compress into a TGPSC1 capsule..."
            className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-cyan-500/60 focus:outline-none text-slate-100 text-xs leading-relaxed"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleEncode()}
              disabled={isEncoding}
              className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/50 font-bold cursor-pointer disabled:opacity-50"
            >
              {isEncoding ? "Compressing..." : "Encode Portable Capsule"}
            </button>

            <button
              type="button"
              onClick={() => handleEncode(220)}
              disabled={isEncoding}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
              title="Force 220-char slice demo to test SAFE_CHUNKS overflow splitting"
            >
              Demo Chunk Split (220ch)
            </button>

            {encodedCapsule && (
              <button
                type="button"
                onClick={() => {
                  setReceiverPaste(encodedCapsule.combinedOutput);
                  void handleValidateReceiver(encodedCapsule.combinedOutput, sourceLabel);
                }}
                className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 font-semibold cursor-pointer"
              >
                Send to Receiver →
              </button>
            )}
          </div>

          {encodedCapsule && (
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-emerald-300 font-bold">
                  ID={encodedCapsule.capsuleId} · {encodedCapsule.copyMode} ({encodedCapsule.totalChunks} chunk
                  {encodedCapsule.totalChunks > 1 ? "s" : ""})
                </span>
                <span className="text-slate-400">
                  {encodedCapsule.utf8ByteLength}B UTF-8 → {encodedCapsule.gzipByteLength}B GZIP
                </span>
              </div>
              <div className="text-[10px] text-slate-400 break-all">
                SHA-256: <span className="text-cyan-300">{encodedCapsule.sha256}</span>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {encodedCapsule.chunks.map((chunk, i) => (
                  <div
                    key={i}
                    className="bg-slate-900 border border-slate-800 rounded-lg p-2 flex items-start justify-between gap-2"
                  >
                    <div className="text-[10px] text-slate-300 break-all">
                      <span className="text-cyan-400 font-bold mr-1.5">
                        #{i + 1}/{encodedCapsule.totalChunks} ({chunk.length}c):
                      </span>
                      {chunk}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyText(chunk, `Chunk #${i + 1}`)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0 cursor-pointer"
                      title="Copy chunk"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleCopyText(encodedCapsule.combinedOutput, "Full Capsule")}
                className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Combined Output ({encodedCapsule.combinedOutput.length} chars)
              </button>
            </div>
          )}
        </div>

        {/* Receiver Panel */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-emerald-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" /> [RECEIVER] Fail-Closed Paste Validator
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                VALIDATE=BEFORE_ACCEPT · REORDER_CHUNKS=TRUE · HOLD on missing/duplicate/mixed/corrupt
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label className="text-[11px] text-slate-400 shrink-0">SOURCE_ID (UNKNOWN=HOLD):</label>
            <input
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="Required explicit source identifier..."
              className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 focus:border-emerald-500/60 focus:outline-none text-slate-100"
            />
          </div>

          <textarea
            value={receiverPaste}
            onChange={(e) => setReceiverPaste(e.target.value)}
            rows={5}
            placeholder="Paste single capsule, multi-chunk capsule (any order), or raw UTF-8 text..."
            className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500/60 focus:outline-none text-slate-100 text-xs leading-relaxed"
          />

          {/* Quick Test Guard Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-slate-400 mr-1">Test Vectors:</span>
            <button
              type="button"
              onClick={() => void handleLoadGuardPreset("REORDER_3")}
              className="px-2 py-1 rounded bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-500/30 text-[10px] cursor-pointer"
            >
              Out-of-Order Chunks (ACCEPT)
            </button>
            <button
              type="button"
              onClick={() => void handleLoadGuardPreset("MISSING_CHUNK")}
              className="px-2 py-1 rounded bg-rose-950/50 hover:bg-rose-900/50 text-rose-300 border border-rose-500/30 text-[10px] cursor-pointer"
            >
              Missing Chunk (HOLD)
            </button>
            <button
              type="button"
              onClick={() => void handleLoadGuardPreset("DUPLICATE_CHUNK")}
              className="px-2 py-1 rounded bg-rose-950/50 hover:bg-rose-900/50 text-rose-300 border border-rose-500/30 text-[10px] cursor-pointer"
            >
              Duplicate Chunk (HOLD)
            </button>
            <button
              type="button"
              onClick={() => void handleLoadGuardPreset("MIXED_CAPSULE")}
              className="px-2 py-1 rounded bg-rose-950/50 hover:bg-rose-900/50 text-rose-300 border border-rose-500/30 text-[10px] cursor-pointer"
            >
              Mixed Capsule (HOLD)
            </button>
            <button
              type="button"
              onClick={() => void handleLoadGuardPreset("BAD_CHECKSUM")}
              className="px-2 py-1 rounded bg-rose-950/50 hover:bg-rose-900/50 text-rose-300 border border-rose-500/30 text-[10px] cursor-pointer"
            >
              Invalid Checksum (HOLD)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleValidateReceiver()}
              disabled={isValidating}
              className="px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/50 font-bold cursor-pointer"
            >
              {isValidating ? "Validating..." : "Validate Before Accept"}
            </button>

            <button
              type="button"
              onClick={() => void handleAcceptAndCommitEcho()}
              disabled={isValidating}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-100 border border-emerald-400/60 font-bold cursor-pointer"
            >
              Accept &amp; Emit Echo + Ripple →
            </button>
          </div>

          {validation && (
            <div
              className={`rounded-xl border p-3.5 space-y-2 ${
                validation.verdict === "ACCEPT"
                  ? "bg-emerald-950/25 border-emerald-500/40"
                  : validation.verdict === "WAIT"
                    ? "bg-amber-950/25 border-amber-500/40"
                    : "bg-rose-950/25 border-rose-500/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold flex items-center gap-1.5">
                  {validation.verdict === "ACCEPT" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                  )}
                  {validation.message}
                </span>
              </div>

              {validation.computedSha256 && (
                <div className="text-[10px] text-slate-400 break-all">
                  SHA-256 Verified: <span className="text-emerald-300">{validation.computedSha256}</span>
                </div>
              )}

              {validation.rebuiltText !== null && (
                <div className="space-y-1">
                  <div className="text-[10px] text-slate-400 uppercase">REBUILD=EXACT_TEXT ({validation.utf8ByteLength}B UTF-8):</div>
                  <pre className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100 text-[11px] whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                    {validation.rebuiltText}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Self-Test Verification Report */}
      {selfTestReport && (
        <section className="bg-slate-900/90 border border-emerald-500/40 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-emerald-300">
              Self-Test Verification Matrix — {selfTestReport.passedCount}/{selfTestReport.totalChecks} PASSED
            </h3>
            <span className="text-[10px] text-slate-400">{selfTestReport.executedAt}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {selfTestReport.checks.map((chk) => (
              <div
                key={chk.id}
                className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${
                  chk.status === "PASS"
                    ? "bg-emerald-950/20 border-emerald-500/30"
                    : "bg-rose-950/30 border-rose-500/40"
                }`}
              >
                <div>
                  <div className="font-bold text-slate-100">
                    #{chk.id} {chk.name}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{chk.detail}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    chk.status === "PASS"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {chk.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Append-Only Echo Ledger & Reference Provenance */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Lock className="w-4 h-4 text-cyan-400" /> [ECHO_LEDGER] Append-Only Memory (HIPPOCAMPUS)
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                ADD_MORE_NEVER_ERASE=TRUE · NO_OVERWRITE · Chain Valid:{" "}
                <strong className={ledgerVerification.valid ? "text-emerald-300" : "text-rose-400"}>
                  {String(ledgerVerification.valid).toUpperCase()}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export JSON
              </button>
              <button
                type="button"
                onClick={handleDownloadPortableHtml}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5" /> Portable HTML
              </button>
            </div>
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {[...ledger].reverse().map((evt) => (
              <div
                key={evt.eventId}
                className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
                      SEQ #{evt.seq}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        evt.eventType === "ECHO_ACCEPTED"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : evt.eventType === "RIPPLE_EMITTED"
                            ? "bg-cyan-500/20 text-cyan-300"
                            : "bg-indigo-500/20 text-indigo-300"
                      }`}
                    >
                      {evt.eventType}
                    </span>
                    <span className="text-slate-300">{evt.eventId}</span>
                  </div>
                  <span className="text-[10px] text-slate-400">{evt.timestampBangkok}</span>
                </div>
                <div className="text-[11px] text-slate-200">{evt.textPreview}</div>
                <div className="text-[10px] text-slate-500 flex flex-wrap gap-x-4 gap-y-0.5">
                  <span>Source: {evt.sourceLabel}</span>
                  <span>Kind: {evt.inputKind}</span>
                  <span>Hash: {evt.eventHash.slice(0, 20)}...</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Governance & Implementation Reference Card */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-amber-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> [GOVERNANCE] &amp; [IMPLEMENTATION]
          </h2>

          <div className="space-y-1.5 text-[10px]">
            {TGPSC_GOVERNANCE_RULES.map((rule) => (
              <div
                key={rule}
                className="px-2.5 py-1 rounded-lg bg-slate-950/70 border border-slate-800 text-slate-300"
              >
                {rule}
              </div>
            ))}
          </div>

          <div className="border-t border-slate-800 pt-3 space-y-1 text-[10px] text-slate-400">
            <div className="text-slate-200 font-bold">Upstream Reference Metadata (USER_PROVIDED):</div>
            <div>Repo: {TGPSC_IMPLEMENTATION_REF.github} ({TGPSC_IMPLEMENTATION_REF.branch})</div>
            <div className="truncate">Commit: {TGPSC_IMPLEMENTATION_REF.commit}</div>
            <div>HTML: {TGPSC_IMPLEMENTATION_REF.html}</div>
            <div>Python: {TGPSC_IMPLEMENTATION_REF.python}</div>
            <div>Schema: {TGPSC_IMPLEMENTATION_REF.schema}</div>
            <div>Tests: {TGPSC_IMPLEMENTATION_REF.tests}</div>
            <div className="text-amber-300 pt-1">
              FULL_CI: {TGPSC_IMPLEMENTATION_REF.status.fullCi} · ESP32: {TGPSC_IMPLEMENTATION_REF.status.esp32Build} · EXTERNAL_SYNC: {TGPSC_IMPLEMENTATION_REF.status.externalSync}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
