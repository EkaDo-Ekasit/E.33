import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Binary,
  Brain,
  CheckCircle2,
  Compass,
  FileCode2,
  GitPullRequest,
  KeyRound,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendHagfishScbEntry,
  checkScbHuntSafetyBoundary,
  CLUE_METHODS,
  CLUE_RULES,
  decodeHagfishTimeValue,
  ELECTRON_TIME_GUARD_STATES,
  evaluateScbElectronTimeGuard,
  evaluateThreeDigitTreasureLock,
  HAGFISH_SCB_SPEC,
  HagfishScbExportSummary,
  HagfishScbLedgerEntry,
  loadHagfishScbLedger,
  RUN084_OBJECTIVES,
  runAllHagfishScbSelfTests,
  saveHagfishScbLedger,
  SCB_METRICS,
  SCB_MONTH_STATUSES,
  SCENT_TYPES,
  SCENT_WORDS,
  summarizeHagfishScbForExport,
  TREASURE_METRIC_ORDER,
  verifyHagfishScbLedger,
} from "../utils/hagfishScbHunt";

interface HagfishScbHuntViewProps {
  onSummaryChange?: (summary: HagfishScbExportSummary) => void;
  onEmitHagfishFrame?: (ledger: HagfishScbLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: HagfishScbLedgerEntry[],
    currentRun: string
  ) => void;
}

export const HagfishScbHuntView: React.FC<HagfishScbHuntViewProps> = ({
  onSummaryChange,
  onEmitHagfishFrame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<HagfishScbLedgerEntry[]>(() =>
    loadHagfishScbLedger()
  );

  // [04] Player Proof Lock Solver (NO_FABRICATION=TRUE: starts blank)
  const [marDeposits, setMarDeposits] = useState<string>("");
  const [marAssets, setMarAssets] = useState<string>("");
  const [marEquity, setMarEquity] = useState<string>("");
  const [sepDeposits, setSepDeposits] = useState<string>("");
  const [sepAssets, setSepAssets] = useState<string>("");
  const [sepEquity, setSepEquity] = useState<string>("");
  const [proofUnit, setProofUnit] = useState<string>("THB_THOUSAND");
  const [proofSourceRef, setProofSourceRef] = useState<string>(
    "SCB_C.B.1.1_MONTHLY_PDF (2026-03 & 2026-09)"
  );
  const [proofCluePath, setProofCluePath] = useState<string>(
    "GAMES/WORLD_TIME_HUNT/RUN083_SCb_HAGFISH_FIELD_HUNT.md"
  );

  // [05] Hagfish Digestion TIME_VALUE_DECODER
  const [decoderToken, setDecoderToken] = useState<string>("0x53");
  const [decoderUnit, setDecoderUnit] = useState<string>("THB_THOUSAND");
  const [decoderSource, setDecoderSource] = useState<string>(
    ".github/workflows/ledger-sentinel.yml"
  );
  const [decoderTimestamp, setDecoderTimestamp] = useState<string>(
    "2026-12-12T19:48:00Z"
  );

  // [06] Electron Time Guard Month Selector
  const [guardMonth, setGuardMonth] = useState<string>("2026-04");

  // [09] Safety & Integrity Tester + Ledger Append
  const [safetyText, setSafetyText] = useState<string>(
    "Inspect public SCB C.B.1.1 PDF in THB_THOUSAND without private account access."
  );
  const [dedupKeyInput, setDedupKeyInput] = useState<string>(
    "RUN083:PLAYER_PROOF_SESSION_01"
  );
  const [auditNote, setAuditNote] = useState<string>(
    "Verified Update-Hub PR #73 OPEN_DRAFT clues & SCB_ELECTRON_TIME_GUARD perimeter."
  );

  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllHagfishScbSelfTests
  > | null>(null);

  const ledgerVerify = useMemo(() => verifyHagfishScbLedger(ledger), [ledger]);

  useEffect(() => {
    saveHagfishScbLedger(ledger);
    onSummaryChange?.(summarizeHagfishScbForExport(ledger));
  }, [ledger, onSummaryChange]);

  const parseOptNum = (raw: string): number | null => {
    const t = raw.trim().replace(/,/g, "");
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  const lockEval = useMemo(
    () =>
      evaluateThreeDigitTreasureLock({
        march2026: {
          DEPOSITS: parseOptNum(marDeposits),
          TOTAL_ASSETS: parseOptNum(marAssets),
          TOTAL_EQUITY: parseOptNum(marEquity),
        },
        september2026: {
          DEPOSITS: parseOptNum(sepDeposits),
          TOTAL_ASSETS: parseOptNum(sepAssets),
          TOTAL_EQUITY: parseOptNum(sepEquity),
        },
        unit: proofUnit,
        sourceRef: proofSourceRef,
        cluePath: proofCluePath,
      }),
    [
      marDeposits,
      marAssets,
      marEquity,
      sepDeposits,
      sepAssets,
      sepEquity,
      proofUnit,
      proofSourceRef,
      proofCluePath,
    ]
  );

  const decodeResult = useMemo(
    () =>
      decodeHagfishTimeValue({
        rawValue: decoderToken,
        unit: decoderUnit,
        source: decoderSource,
        timestamp: decoderTimestamp,
      }),
    [decoderToken, decoderUnit, decoderSource, decoderTimestamp]
  );

  const guardEval = useMemo(
    () => evaluateScbElectronTimeGuard(guardMonth),
    [guardMonth]
  );

  const safetyCheck = useMemo(
    () => checkScbHuntSafetyBoundary(safetyText),
    [safetyText]
  );

  const handleAppendLedger = () => {
    if (!safetyCheck.allowed) {
      toast.error("Blocked by Safety & Integrity Guard", {
        description: safetyCheck.reason,
      });
      return;
    }
    const res = appendHagfishScbEntry(ledger, {
      category: "PLAYER_PROOF",
      dedupKey: dedupKeyInput,
      summary: lockEval.valid
        ? `${auditNote} | Verified3DigitLock=${lockEval.finalLock} | Path=${proofCluePath}`
        : auditNote,
    });
    if (!res.appended) {
      toast.error(res.duplicateBlocked ? "DUPLICATE_BLOCK=ENABLED" : "Append Failed", {
        description: res.reason,
      });
      return;
    }
    setLedger(res.ledger);
    toast.success("Hagfish Hunt Record Appended", { description: res.reason });
  };

  const handleRunSelfTests = () => {
    const res = runAllHagfishScbSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(`All ${res.passedCount}/${res.totalChecks} Hagfish SCB Hunt checks passed`);
    } else {
      toast.error(`${res.passedCount}/${res.totalChecks} checks passed`);
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-emerald-500/40 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 font-bold">
                {HAGFISH_SCB_SPEC.gameTitle}
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 font-bold">
                PARENT={HAGFISH_SCB_SPEC.parentRun} → CURRENT={HAGFISH_SCB_SPEC.currentRun} → NEXT={HAGFISH_SCB_SPEC.nextRun}
              </span>
              <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-500/40 font-bold">
                PR #{HAGFISH_SCB_SPEC.githubDeployment.pullRequest} ({HAGFISH_SCB_SPEC.githubDeployment.prStatus} · MERGED=FALSE)
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40 font-bold">
                PUBLIC_DATA_ONLY=TRUE · NO_FABRICATION=TRUE
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-100">
              {HAGFISH_SCB_SPEC.module} / {HAGFISH_SCB_SPEC.submodule} — {HAGFISH_SCB_SPEC.identity.targetEntity} ({HAGFISH_SCB_SPEC.identity.timeRange})
            </h2>
            <p className="text-slate-400">
              MASTER_BOARD={HAGFISH_SCB_SPEC.masterBoard} · REPO={HAGFISH_SCB_SPEC.githubDeployment.repository} · BRANCH={HAGFISH_SCB_SPEC.githubDeployment.branch} · SIGNATURE={HAGFISH_SCB_SPEC.signature}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTests}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" /> Run 6/6 Self-Tests
            </button>
            <button
              type="button"
              onClick={() => onEmitHagfishFrame?.(ledger)}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-4 h-4" /> Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() => onTriggerKhandhaIntake?.(ledger, HAGFISH_SCB_SPEC.currentRun)}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-4 h-4" /> Khandha Intake
            </button>
          </div>
        </div>
      </div>

      {/* [01] Game Engine + [07] GitHub Deployment + [03] Scent Detection */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <h3 className="font-bold text-cyan-300 flex items-center gap-2">
            <Compass className="w-4 h-4" />
            [01] GAME ENGINE &amp; CLUE RULES
          </h3>
          <div className="text-[11px] text-slate-300 space-y-1">
            <div>MODE: <strong className="text-slate-100">{HAGFISH_SCB_SPEC.gameEngine.gameMode}</strong></div>
            <div>ACTION: {HAGFISH_SCB_SPEC.gameEngine.playerAction}</div>
            <div>MISSION: {HAGFISH_SCB_SPEC.gameEngine.mission} ({HAGFISH_SCB_SPEC.gameEngine.answerType})</div>
            <div>VISIBILITY: <span className="text-amber-300">{HAGFISH_SCB_SPEC.gameEngine.solutionVisibility}</span></div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CLUE_METHODS.map((c) => (
              <span
                key={c.method}
                className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-300"
              >
                {c.method}={c.status}
              </span>
            ))}
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded p-2 text-[10px] text-emerald-300 space-y-0.5">
            {CLUE_RULES.map((r) => (
              <div key={r}>• {r}</div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <h3 className="font-bold text-indigo-300 flex items-center gap-2">
            <GitPullRequest className="w-4 h-4" />
            [07] GITHUB DEPLOYMENT (PR #73)
          </h3>
          <div className="text-[11px] text-slate-300 space-y-1">
            <div>REPO: <strong className="text-indigo-200">{HAGFISH_SCB_SPEC.githubDeployment.repository}</strong></div>
            <div className="break-all">BRANCH: {HAGFISH_SCB_SPEC.githubDeployment.branch}</div>
            <div>STATUS: <span className="text-amber-300">{HAGFISH_SCB_SPEC.githubDeployment.prStatus}</span> · MERGED=FALSE</div>
          </div>
          <div className="space-y-1">
            {HAGFISH_SCB_SPEC.githubDeployment.files.map((f) => (
              <div
                key={f}
                className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[10px] text-cyan-200 flex items-center gap-1.5 break-all"
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0 text-cyan-400" />
                {f}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <h3 className="font-bold text-amber-300 flex items-center gap-2">
            <KeyRound className="w-4 h-4" />
            [03] SCENT DETECTION &amp; MOLT/SALINITY
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-amber-950/30 border border-amber-500/30 rounded p-2">
              <div className="text-[10px] text-amber-300 font-bold">MOLT</div>
              <div className="text-[11px] text-slate-200">{SCENT_WORDS.MOLT}</div>
            </div>
            <div className="bg-cyan-950/30 border border-cyan-500/30 rounded p-2">
              <div className="text-[10px] text-cyan-300 font-bold">SALINITY</div>
              <div className="text-[11px] text-slate-200">{SCENT_WORDS.SALINITY}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {SCENT_TYPES.map((st) => (
              <span
                key={st}
                className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-300"
              >
                {st}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* [02] SCB C.B.1.1 Monthly Prey Grid + [04] Player Proof Three-Digit Lock */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-emerald-300">
            [02] SCB DATA PREY ({HAGFISH_SCB_SPEC.scbDataPrey.source} · {HAGFISH_SCB_SPEC.scbDataPrey.originalUnit})
          </h3>
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            {SCB_METRICS.map((m) => (
              <span key={m} className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-200">
                {m}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {SCB_MONTH_STATUSES.map((m) => (
              <div
                key={m.month}
                className={`rounded p-2 border ${
                  m.status === "CAPTURED"
                    ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                <div className="font-bold">{m.month}</div>
                <div className="text-[10px]">{m.status}</div>
              </div>
            ))}
          </div>
          <div className="text-[11px] text-amber-300 bg-slate-950 border border-slate-800 rounded p-2">
            NO_ESTIMATION=TRUE · NO_FABRICATION=TRUE — March &amp; September C.B.1.1 PDF figures remain unembedded until player supplies verified source proof.
          </div>
        </div>

        {/* [04] Treasure Hunt Player Proof Lock Solver */}
        <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-amber-300 flex items-center gap-2">
            <Lock className="w-4 h-4" />
            [04] TREASURE HUNT LOCK SOLVER (PLAYER_PROOF=REQUIRED)
          </h3>
          <div className="text-[10px] text-slate-400">
            MOLT Order: {TREASURE_METRIC_ORDER.map((o) => `${o.slot}=${o.metric}`).join(" → ")} · Rule: DIGITAL_ROOT(|SEP − MAR|)
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="text-slate-400 font-bold">Metric (THB_THOUSAND)</div>
            <div className="text-slate-400 font-bold">2026-03 (MAR)</div>
            <div className="text-slate-400 font-bold">2026-09 (SEP)</div>

            <div className="self-center text-slate-200">01. DEPOSITS</div>
            <input
              type="text"
              placeholder="March Deposits"
              value={marDeposits}
              onChange={(e) => setMarDeposits(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />
            <input
              type="text"
              placeholder="Sept Deposits"
              value={sepDeposits}
              onChange={(e) => setSepDeposits(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />

            <div className="self-center text-slate-200">02. TOTAL_ASSETS</div>
            <input
              type="text"
              placeholder="March Assets"
              value={marAssets}
              onChange={(e) => setMarAssets(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />
            <input
              type="text"
              placeholder="Sept Assets"
              value={sepAssets}
              onChange={(e) => setSepAssets(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />

            <div className="self-center text-slate-200">03. TOTAL_EQUITY</div>
            <input
              type="text"
              placeholder="March Equity"
              value={marEquity}
              onChange={(e) => setMarEquity(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />
            <input
              type="text"
              placeholder="Sept Equity"
              value={sepEquity}
              onChange={(e) => setSepEquity(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 text-[10px]">
            <input
              type="text"
              value={proofUnit}
              onChange={(e) => setProofUnit(e.target.value)}
              placeholder="Unit (THB_THOUSAND)"
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />
            <input
              type="text"
              value={proofSourceRef}
              onChange={(e) => setProofSourceRef(e.target.value)}
              placeholder="Source Ref"
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />
            <input
              type="text"
              value={proofCluePath}
              onChange={(e) => setProofCluePath(e.target.value)}
              placeholder="Clue Path"
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
            />
          </div>

          <div
            className={`p-2.5 rounded-lg border ${
              lockEval.valid
                ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                : "bg-slate-950 border-slate-800 text-amber-300"
            }`}
          >
            <div className="font-bold">
              {lockEval.valid ? `THREE_DIGIT_LOCK = ${lockEval.finalLock}` : lockEval.reason}
            </div>
            {lockEval.valid && (
              <div className="text-[10px] mt-1">
                {lockEval.steps
                  .map((s) => `${s.slot}:${s.metric} |Δ|=${s.absDelta} → digit=${s.lockDigit}`)
                  .join(" | ")}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* [05] TIME_VALUE_DECODER + [06] SCB_ELECTRON_TIME_GUARD + [08] RUN084 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-cyan-300 flex items-center gap-2">
            <Binary className="w-4 h-4" />
            [05] HAGFISH DIGESTION — TIME_VALUE_DECODER
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={decoderToken}
              onChange={(e) => setDecoderToken(e.target.value)}
              placeholder="0x53 | 0b101010 | 83 | ISO"
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200"
            />
            <input
              type="text"
              value={decoderUnit}
              onChange={(e) => setDecoderUnit(e.target.value)}
              placeholder="ORIGINAL_UNIT"
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200"
            />
            <input
              type="text"
              value={decoderSource}
              onChange={(e) => setDecoderSource(e.target.value)}
              placeholder="ORIGINAL_SOURCE"
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200"
            />
            <input
              type="text"
              value={decoderTimestamp}
              onChange={(e) => setDecoderTimestamp(e.target.value)}
              placeholder="ORIGINAL_TIMESTAMP"
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200"
            />
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded p-2.5 text-[11px] space-y-1">
            <div className={decodeResult.valid ? "text-emerald-300 font-bold" : "text-rose-300 font-bold"}>
              FORMAT={decodeResult.detectedFormat} · {decodeResult.reason}
            </div>
            <div className="text-slate-300">
              DEC={decodeResult.decodedDecimal ?? "NULL"} · HEX={decodeResult.decodedHex ?? "NULL"} · BIN=
              {decodeResult.decodedBinary ?? "NULL"}
              {decodeResult.decodedIsoUtc ? ` · UTC=${decodeResult.decodedIsoUtc}` : ""}
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="font-bold text-indigo-300 flex items-center gap-2">
            <Timer className="w-4 h-4" />
            [06] SCB_ELECTRON_TIME_GUARD &amp; [08] NEXT_UNLOCK=RUN084
          </h3>
          <div className="flex flex-wrap gap-1">
            {ELECTRON_TIME_GUARD_STATES.map((st) => (
              <span
                key={st}
                className={`px-2 py-0.5 rounded border text-[10px] ${
                  guardEval.guardState === st
                    ? "bg-indigo-500/20 border-indigo-400 text-indigo-200 font-bold"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                {st}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <select
              value={guardMonth}
              onChange={(e) => setGuardMonth(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
            >
              {SCB_MONTH_STATUSES.map((m) => (
                <option key={m.month} value={m.month}>
                  {m.month} ({m.status})
                </option>
              ))}
            </select>
            <div className="text-[11px] text-slate-300">{guardEval.note}</div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800">
            {RUN084_OBJECTIVES.map((o) => (
              <span
                key={o.id}
                className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-cyan-200"
              >
                {o.id}={o.objective}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* [09] Safety Guard & Append-Only SHA-256 Ledger + Self-Tests */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            [09-10] SAFETY GUARD, DUPLICATE_BLOCK &amp; APPEND_ONLY SHA-256 LEDGER
          </h3>
          <span className="text-emerald-300 text-[11px]">
            Valid: {String(ledgerVerify.valid).toUpperCase()} · Entries: {ledgerVerify.totalEntries} · Head:{" "}
            {ledgerVerify.headHash.slice(0, 18)}…
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <input
            type="text"
            value={safetyText}
            onChange={(e) => setSafetyText(e.target.value)}
            placeholder="Test safety/integrity guard"
            className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
          />
          <div
            className={`px-3 py-1.5 rounded border flex items-center gap-1.5 font-bold ${
              safetyCheck.allowed
                ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                : "bg-rose-950/40 border-rose-500/40 text-rose-200"
            }`}
          >
            {safetyCheck.allowed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{safetyCheck.reason}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            type="text"
            value={dedupKeyInput}
            onChange={(e) => setDedupKeyInput(e.target.value)}
            placeholder="Dedup Key"
            className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
          />
          <input
            type="text"
            value={auditNote}
            onChange={(e) => setAuditNote(e.target.value)}
            placeholder="Observation summary"
            className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
          />
          <button
            type="button"
            onClick={handleAppendLedger}
            className="px-3 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 font-bold cursor-pointer"
          >
            + Append (Duplicate-Blocked)
          </button>
        </div>

        <div className="space-y-1.5 max-h-44 overflow-y-auto">
          {ledger.map((item) => (
            <div key={item.seq} className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-emerald-300">
                  #{item.seq} [{item.category}] · {item.dedupKey}
                </span>
                <span className="text-[10px] text-slate-400">UTC: {item.recordedAtUtc}</span>
              </div>
              <div className="text-slate-200">{item.summary}</div>
              <div className="text-[10px] text-slate-500">SHA256: {item.hash}</div>
            </div>
          ))}
        </div>

        {selfTestReport && (
          <div className="pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-2">
            {selfTestReport.checks.map((c) => (
              <div
                key={c.id}
                className={`p-2 rounded border ${
                  c.passed
                    ? "bg-emerald-950/20 border-emerald-500/30 text-emerald-200"
                    : "bg-rose-950/30 border-rose-500/40 text-rose-200"
                }`}
              >
                <div className="font-bold">
                  {c.passed ? "PASS" : "FAIL"} — {c.id}
                </div>
                <div className="text-[11px]">{c.label}</div>
                <div className="text-[10px] text-slate-400">{c.detail}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
