import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendMasterTimeCellEntry,
  convertAsiaBangkokToUtc,
  DEFAULT_MASTER_TIME_CELL_BLOCK,
  formatBangkokIsoFromMs,
  loadMasterTimeCellLedger,
  MASTER_TIME_CELL_SPEC,
  MasterTimeCellEventType,
  MasterTimeCellExportSummary,
  MasterTimeCellLedgerEntry,
  parseMasterTimeCellBlock,
  runAllMasterTimeCellSelfTests,
  saveMasterTimeCellLedger,
  verifyMasterTimeCellLedger,
  verifyRealSha256Parity,
} from "../utils/masterTimeCellPulsar";

interface MasterTimeCellPulsarViewProps {
  onSummaryChange?: (summary: MasterTimeCellExportSummary) => void;
  onEmitMasterFrame?: (ledger: MasterTimeCellLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: MasterTimeCellLedgerEntry[],
    cellId: string
  ) => void;
}

export const MasterTimeCellPulsarView: React.FC<MasterTimeCellPulsarViewProps> = ({
  onSummaryChange,
  onEmitMasterFrame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<MasterTimeCellLedgerEntry[]>(() =>
    loadMasterTimeCellLedger()
  );

  // TZM & Append-only event form state
  const [masterBoardInput, setMasterBoardInput] = useState<string>(
    MASTER_TIME_CELL_SPEC.masterBoard
  );
  const [cellIdInput, setCellIdInput] = useState<string>(
    MASTER_TIME_CELL_SPEC.cellId
  );
  const [eventIdInput, setEventIdInput] = useState<string>(
    () => `PULSAR-NS-TC-000001-${String(loadMasterTimeCellLedger().length + 1).padStart(4, "0")}`
  );
  const [eventType, setEventType] =
    useState<MasterTimeCellEventType>("PULSAR_PULSE");
  const [supersedesEventId, setSupersedesEventId] = useState<string>("");
  const [sourceLabel, setSourceLabel] = useState<string>("PULSAR_LOCAL_TIME_ENGINE");
  const [bangkokTimestampInput, setBangkokTimestampInput] = useState<string>(
    "2026-12-10T20:22:52.000+07:00"
  );
  const [note, setNote] = useState<string>(
    "PULSAR simulated tick synchronized via Asia/Bangkok -> UTC mirror (HISTORY=KEEP-ORIGINAL)."
  );
  const [payloadSummary, setPayloadSummary] = useState<string>(
    "MODE=ONE_DIGITAL_TIME_CELL | SIM=TRUE | PHYS=NOT_CLAIM"
  );
  const [lastHoldReasons, setLastHoldReasons] = useState<string[]>([]);

  // Master block verifier state
  const [blockText, setBlockText] = useState<string>(
    DEFAULT_MASTER_TIME_CELL_BLOCK
  );

  // Verification / self-test state
  const [parityResult, setParityResult] = useState<{
    matches: boolean;
    webCryptoHex: string;
  } | null>(null);
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllMasterTimeCellSelfTests
  > | null>(null);

  const ledgerCheck = useMemo(() => verifyMasterTimeCellLedger(ledger), [ledger]);
  const liveTzmPreview = useMemo(
    () => convertAsiaBangkokToUtc(bangkokTimestampInput),
    [bangkokTimestampInput]
  );
  const parsedBlock = useMemo(
    () => parseMasterTimeCellBlock(blockText),
    [blockText]
  );

  const exportSummary: MasterTimeCellExportSummary = useMemo(() => {
    const head = ledger[ledger.length - 1];
    return {
      masterBoard: MASTER_TIME_CELL_SPEC.masterBoard,
      cellId: MASTER_TIME_CELL_SPEC.cellId,
      mode: MASTER_TIME_CELL_SPEC.mode,
      engine: MASTER_TIME_CELL_SPEC.engine,
      storage: MASTER_TIME_CELL_SPEC.storage,
      history: MASTER_TIME_CELL_SPEC.history,
      updatePolicy: MASTER_TIME_CELL_SPEC.updatePolicy,
      tzmMode: MASTER_TIME_CELL_SPEC.tzm,
      totalEntries: ledger.length,
      latestEventId: head.payload.eventId,
      latestBangkokIso: head.payload.tzm.bangkokIso,
      latestUtcIso: head.payload.tzm.utcIso,
      pulsarPhaseDeg: head.payload.tzm.pulsarPhaseDeg,
      headHash: head.entryHash,
      valid: ledgerCheck.valid,
      sim: true,
      phys: "NOT_CLAIM",
    };
  }, [ledger, ledgerCheck.valid]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveMasterTimeCellLedger(ledger);
  }, [ledger]);

  const handleSetNowBangkok = () => {
    setBangkokTimestampInput(formatBangkokIsoFromMs(Date.now()));
  };

  const handleVerifyWebCryptoParity = async () => {
    const head = ledger[ledger.length - 1];
    try {
      const res = await verifyRealSha256Parity(head);
      setParityResult(res);
      if (res.matches) {
        toast.success("Real SHA-256 Parity Verified (WebCrypto 1:1)", {
          description: `Head SHA-256: ${res.webCryptoHex.slice(0, 24)}...`,
        });
      } else {
        toast.error("SHA-256 Parity Mismatch");
      }
    } catch (err) {
      toast.error("Parity check failed", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    }
  };

  const handleRunSelfTest = () => {
    const report = runAllMasterTimeCellSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `NS-TC-000001 PULSAR Self-Test: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(
        `NS-TC-000001 Self-Test Failed (${report.passedCount}/${report.totalChecks})`
      );
    }
  };

  const handleAppendEntry = () => {
    if (!parsedBlock.valid) {
      const reason = parsedBlock.reason ?? "MASTER_BLOCK_HOLD";
      setLastHoldReasons([reason]);
      toast.error(reason);
      return;
    }

    const res = appendMasterTimeCellEntry(ledger, {
      masterBoard: masterBoardInput,
      cellId: cellIdInput,
      eventId: eventIdInput,
      eventType,
      supersedesEventId: supersedesEventId.trim() || null,
      sourceLabel,
      note,
      payloadSummary,
      bangkokTimestampInput,
    });

    if (!res.ok) {
      setLastHoldReasons(res.holdReasons);
      toast.error(`FAIL-CLOSED HOLD: ${res.holdReasons[0] ?? "BLOCKED"}`);
      return;
    }

    setLastHoldReasons([]);
    setLedger(res.nextLedger);
    setParityResult(null);
    const nextNum = res.nextLedger.length + 1;
    setEventIdInput(`PULSAR-NS-TC-000001-${String(nextNum).padStart(4, "0")}`);
    toast.success(`Appended SEQ=${res.nextLedger.length} (${eventIdInput})`, {
      description: "STORAGE=APPEND-ONLY · HISTORY=KEEP-ORIGINAL · SHA-256 verified",
    });
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            spec: MASTER_TIME_CELL_SPEC,
            summary: exportSummary,
            ledger,
          },
          null,
          2
        ),
      ],
      { type: "application/json;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ns-tc-000001-pulsar-master-${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported NS-TC-000001 PULSAR JSON Ledger");
  };

  const headEntry = ledger[ledger.length - 1];

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header & Invariant Locks */}
      <div className="bg-slate-900/90 border border-cyan-500/40 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Clock className="w-5 h-5 text-cyan-400" />
              <h2 className="text-base font-bold text-white tracking-wide">
                MASTER_BOARD={MASTER_TIME_CELL_SPEC.masterBoard} · ENGINE={MASTER_TIME_CELL_SPEC.engine}
              </h2>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 font-bold text-[11px]">
                {MASTER_TIME_CELL_SPEC.mode}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold text-[11px]">
                SIM=TRUE | PHYS=NOT_CLAIM
              </span>
            </div>
            <p className="text-slate-300 text-xs max-w-4xl">
              Canonical single Digital Time Cell (<span className="text-cyan-300 font-semibold">CELL_ID=NS-TC-000001</span>) driven by{" "}
              <span className="text-emerald-300 font-semibold">ENGINE=PULSAR</span> with immutable{" "}
              <span className="text-slate-100">STORAGE=APPEND-ONLY</span>, <span className="text-slate-100">HISTORY=KEEP-ORIGINAL</span>,{" "}
              <span className="text-slate-100">UPDATE=ADD-WITHOUT-ERASE</span>, and <span className="text-cyan-300">TZM=ASIA_BANGKOK_TO_UTC</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTest}
              className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run Self-Test (8/8)
            </button>
            <button
              type="button"
              onClick={handleVerifyWebCryptoParity}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-cyan-500/30 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" /> Verify SHA-256 Parity
            </button>
            <button
              type="button"
              onClick={() => onEmitMasterFrame?.(ledger)}
              className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" /> Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() => onTriggerKhandhaIntake?.(ledger, MASTER_TIME_CELL_SPEC.cellId)}
              className="px-3 py-1.5 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-3.5 h-3.5" /> Log Khandha Intake
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>
        </div>

        {/* 13 Strict Invariant Pills */}
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {[
            "MASTER_BOARD=NS-TC-000001",
            "CELL_ID=NS-TC-000001",
            "MODE=ONE_DIGITAL_TIME_CELL",
            "ENGINE=PULSAR",
            "STORAGE=APPEND-ONLY",
            "HISTORY=KEEP-ORIGINAL",
            "UPDATE=ADD-WITHOUT-ERASE",
            "TZM=ASIA_BANGKOK_TO_UTC",
            "NO_DUPLICATE_CELL=TRUE",
            "NO_FAKE_HASH=TRUE",
            "NO_SECRET_DISCLOSURE=TRUE",
            "SIM=TRUE",
            "PHYS=NOT_CLAIM",
          ].map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 rounded bg-slate-950/80 border border-slate-800 text-slate-300 flex items-center gap-1"
            >
              <Lock className="w-2.5 h-2.5 text-cyan-400" />
              {tag}
            </span>
          ))}
        </div>

        {/* Head Status Bar */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase">Chain Verification</div>
            <div className="mt-1 flex items-center gap-1.5 font-bold text-sm">
              {ledgerCheck.valid ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">REAL SHA-256 VALID ({ledger.length})</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  <span className="text-rose-300">BROKEN AT SEQ {ledgerCheck.failedSeq}</span>
                </>
              )}
            </div>
            {parityResult && (
              <div className="mt-1 text-[10px] text-emerald-300">
                WebCrypto Parity: {parityResult.matches ? "100% EXACT" : "MISMATCH"}
              </div>
            )}
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase">Latest Asia/Bangkok (+07:00)</div>
            <div className="mt-1 text-cyan-200 font-bold text-xs break-all">
              {headEntry.payload.tzm.bangkokIso}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500">
              Raw: {headEntry.payload.tzm.inputRaw}
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase">Mirrored UTC (TZM)</div>
            <div className="mt-1 text-emerald-200 font-bold text-xs break-all">
              {headEntry.payload.tzm.utcIso}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500">
              B24={headEntry.payload.tzm.b24Stamp}
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400 uppercase">PULSAR Phase (SIM=TRUE)</div>
            <div className="mt-1 text-amber-200 font-bold text-sm flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-amber-400" />
              {headEntry.payload.tzm.pulsarPhaseDeg.toFixed(3)}°
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500 truncate">
              SHA256: {headEntry.entryHash}
            </div>
          </div>
        </div>
      </div>

      {/* Self-Test Report Panel */}
      {selfTestReport && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Self-Test Verification ({selfTestReport.passedCount}/{selfTestReport.totalChecks} Passed)
            </span>
            <span
              className={`px-2 py-0.5 rounded font-bold ${
                selfTestReport.allPassed
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
              }`}
            >
              {selfTestReport.allPassed ? "ALL PASS" : "FAIL"}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {selfTestReport.checks.map((c) => (
              <div
                key={c.id}
                className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex items-start justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-slate-200">
                    #{c.id} {c.name}
                  </div>
                  <div className="text-[11px] text-slate-400 break-all">{c.detail}</div>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    c.status === "PASS"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Grid: Left = TZM + Append-Only Commit | Right = Canonical Block Verifier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-cyan-400" />
              ADD-WITHOUT-ERASE Commit & TZM=ASIA_BANGKOK_TO_UTC
            </h3>
            <button
              type="button"
              onClick={handleSetNowBangkok}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-slate-700 flex items-center gap-1 cursor-pointer text-[11px]"
            >
              <RefreshCw className="w-3 h-3" /> Use Now (+07:00)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">MASTER_BOARD (Locked)</span>
              <input
                type="text"
                value={masterBoardInput}
                onChange={(e) => setMasterBoardInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">
                CELL_ID (NO_DUPLICATE_CELL=TRUE)
              </span>
              <input
                type="text"
                value={cellIdInput}
                onChange={(e) => setCellIdInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Event ID (Unique, No Overwrite)</span>
              <input
                type="text"
                value={eventIdInput}
                onChange={(e) => setEventIdInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Event Type</span>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as MasterTimeCellEventType)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="PULSAR_PULSE">PULSAR_PULSE</option>
                <option value="ADD_WITHOUT_ERASE_UPDATE">ADD_WITHOUT_ERASE_UPDATE</option>
                <option value="TZM_CONVERSION_SYNC">TZM_CONVERSION_SYNC</option>
                <option value="CAPSULE_IMPORT">CAPSULE_IMPORT</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">
                Asia/Bangkok Timestamp Input (Default +07:00)
              </span>
              <input
                type="text"
                value={bangkokTimestampInput}
                onChange={(e) => setBangkokTimestampInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-cyan-200 focus:outline-none focus:border-cyan-500"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">
                Supersedes Event ID (Optional ADD-WITHOUT-ERASE Link)
              </span>
              <select
                value={supersedesEventId}
                onChange={(e) => setSupersedesEventId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="">(None — New Sequential Append)</option>
                {ledger.map((e) => (
                  <option key={e.payload.eventId} value={e.payload.eventId}>
                    SEQ {e.seq}: {e.payload.eventId}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Live TZM Dual-Clock Mirror Preview */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
            <div className="text-[10px] text-slate-400 uppercase font-bold">
              TZM Live Preview (ASIA_BANGKOK_TO_UTC)
            </div>
            {liveTzmPreview.ok && liveTzmPreview.tzm ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400">Bangkok:</span>{" "}
                  <span className="text-cyan-300 font-semibold">
                    {liveTzmPreview.tzm.bangkokIso}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">UTC:</span>{" "}
                  <span className="text-emerald-300 font-semibold">
                    {liveTzmPreview.tzm.utcIso}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">PULSAR Phase:</span>{" "}
                  <span className="text-amber-300 font-semibold">
                    {liveTzmPreview.tzm.pulsarPhaseDeg.toFixed(3)}° · B24={liveTzmPreview.tzm.b24Stamp}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-rose-300 text-[11px]">
                {liveTzmPreview.error}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Source Label</span>
              <input
                type="text"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Payload Summary</span>
              <input
                type="text"
                value={payloadSummary}
                onChange={(e) => setPayloadSummary(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">
              Append Note (NO_SECRET_DISCLOSURE=TRUE & PHYS=NOT_CLAIM enforced)
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </label>

          {lastHoldReasons.length > 0 && (
            <div className="bg-rose-950/60 border border-rose-500/40 rounded-xl p-3 space-y-1 text-rose-200">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                FAIL-CLOSED POLICY HOLD
              </div>
              {lastHoldReasons.map((r, i) => (
                <div key={i} className="text-[11px]">
                  • {r}
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              Rejects duplicate cells, duplicate event IDs, secret leaks, fake hashes, and PHYS claims.
            </span>
            <button
              type="button"
              onClick={handleAppendEntry}
              className="px-4 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 border border-cyan-400/50 rounded-xl font-bold flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-cyan-300" />
              Append to NS-TC-000001 (SHA-256)
            </button>
          </div>
        </div>

        {/* Right: Master Rule Block Verifier */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-400" />
                Master Board Invariant Block
              </h3>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  parsedBlock.valid
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                }`}
              >
                {parsedBlock.valid ? "13/13 INVARIANTS LOCKED" : "HOLD"}
              </span>
            </div>

            <textarea
              rows={13}
              value={blockText}
              onChange={(e) => setBlockText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-emerald-200 text-[11px] leading-relaxed focus:outline-none focus:border-cyan-500"
            />

            {!parsedBlock.valid && (
              <div className="bg-rose-950/50 border border-rose-500/40 rounded-lg p-2.5 text-rose-200 text-[11px]">
                {parsedBlock.reason}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[11px] text-slate-400">
            <span>STORAGE=APPEND-ONLY · HISTORY=KEEP-ORIGINAL</span>
            <button
              type="button"
              onClick={() => setBlockText(DEFAULT_MASTER_TIME_CELL_BLOCK)}
              className="text-cyan-300 hover:underline cursor-pointer"
            >
              Restore Canonical Block
            </button>
          </div>
        </div>
      </div>

      {/* Append-Only Real SHA-256 History Log */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            Append-Only SHA-256 History ({ledger.length} entries · HISTORY=KEEP-ORIGINAL)
          </h3>
          <span className="text-[11px] text-slate-400">
            Newest shown first · Original records never deleted or overwritten
          </span>
        </div>

        <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {[...ledger].reverse().map((entry) => (
            <div
              key={entry.payload.eventId}
              className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 font-bold">
                    SEQ {entry.seq}
                  </span>
                  <span className="font-bold text-white">{entry.payload.eventId}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                    {entry.payload.eventType}
                  </span>
                  {entry.payload.supersedesEventId && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-200 text-[10px]">
                      ADD-WITHOUT-ERASE → {entry.payload.supersedesEventId}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-emerald-300 font-bold">
                  SIM=TRUE | PHYS=NOT_CLAIM
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] text-slate-300">
                <div>
                  <span className="text-slate-500">Bangkok:</span> {entry.payload.tzm.bangkokIso}
                </div>
                <div>
                  <span className="text-slate-500">UTC:</span> {entry.payload.tzm.utcIso}
                </div>
                <div>
                  <span className="text-slate-500">PULSAR:</span>{" "}
                  {entry.payload.tzm.pulsarPhaseDeg.toFixed(3)}° · Src={entry.payload.sourceLabel}
                </div>
              </div>

              <div className="text-slate-200 text-[11px]">{entry.payload.note}</div>
              <div className="text-[10px] text-slate-500 break-all">
                PREV: {entry.previousHash} · SHA-256: <span className="text-cyan-300">{entry.entryHash}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
