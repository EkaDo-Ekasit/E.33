import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  Coins,
  FileText,
  Lock,
  Radio,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  ALLOWED_BURN_REASONS,
  createReferenceXrEngine,
  DEFAULT_XR_POLICY,
  OriginEvent,
  RiskLevel,
  runAllTokenSupplyXrSelfTests,
  savePersistedXrSummary,
  summarizeXrForExport,
  TokenSupplyXR,
  TokenSupplyXrExportSummary,
  TokenSupplyXRSnapshot,
} from "../utils/tokenSupplyXr";

interface TokenSupplyXrViewProps {
  onSummaryChange?: (summary: TokenSupplyXrExportSummary) => void;
  onEmitXrFrame?: (snapshot: TokenSupplyXRSnapshot) => void;
  onTriggerKhandhaIntake?: (
    snapshot: TokenSupplyXRSnapshot,
    label: string
  ) => void;
}

export const TokenSupplyXrView: React.FC<TokenSupplyXrViewProps> = ({
  onSummaryChange,
  onEmitXrFrame,
  onTriggerKhandhaIntake,
}) => {
  const engineRef = useRef<TokenSupplyXR | null>(null);
  if (!engineRef.current) {
    engineRef.current = createReferenceXrEngine().engine;
  }

  const [snapshot, setSnapshot] = useState<TokenSupplyXRSnapshot>(() =>
    engineRef.current!.snapshot()
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllTokenSupplyXrSelfTests()
  );

  // Mint form state
  const [mintRecipient, setMintRecipient] = useState("0xReserveVault");
  const [mintAmount, setMintAmount] = useState("2500000");
  const [originSource, setOriginSource] = useState("treasury_oracle");
  const [originHash, setOriginHash] = useState("a1b2c3d4");
  const [originVerified, setOriginVerified] = useState(true);
  const [riskLevel, setRiskLevel] = useState<RiskLevel>(RiskLevel.LOW);

  // Burn form state
  const [burnHolder, setBurnHolder] = useState("0xTreasury");
  const [burnAmount, setBurnAmount] = useState("500000");
  const [burnReason, setBurnReason] = useState<string>("buyback");
  const [burnRequestId, setBurnRequestId] = useState("");

  const exportSummary = useMemo(
    () => summarizeXrForExport(snapshot),
    [snapshot]
  );

  useEffect(() => {
    savePersistedXrSummary(exportSummary);
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  const syncEngine = () => {
    if (engineRef.current) {
      setSnapshot(engineRef.current.snapshot());
    }
  };

  const handleRunSelfTests = () => {
    const res = runAllTokenSupplyXrSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(
        `TokenSupplyXR Self-Tests Passed (${res.passedCount}/${res.totalChecks})`
      );
    } else {
      toast.error(
        `TokenSupplyXR Self-Tests Failed (${res.passedCount}/${res.totalChecks})`
      );
    }
  };

  const handleResetReference = () => {
    engineRef.current = createReferenceXrEngine().engine;
    syncEngine();
    toast.info("Reset TokenSupplyXR to Reference Example (3,800,000 XR)");
  };

  const handleCreateMintRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const eng = engineRef.current!;
    const amt = Number(mintAmount);
    const origin: OriginEvent = {
      eventId: `xr-origin-${eng.eventLog.length + eng.pendingMints.size + 1}`,
      source: originSource.trim() || "treasury_oracle",
      timestamp: Date.now(),
      dataHash: originHash.trim() || "00000000",
      verified: originVerified,
    };
    const req = eng.createMintRequest(amt, mintRecipient, origin, riskLevel);
    syncEngine();
    toast.success(`Created Mint Request ${req.requestId}`, {
      description: `Amount=${amt.toLocaleString("en-US")} XR · Risk=${riskLevel} · Verified=${originVerified}`,
    });
  };

  const handleAuthorizeMint = (requestId: string, forceApprove: boolean) => {
    const eng = engineRef.current!;
    const res = eng.authorizeMint(requestId, forceApprove);
    syncEngine();
    if (!res.success) {
      toast.error("Mint Rejected by Policy", { description: res.error });
      return;
    }
    toast.success(`Minted ${res.minted.toLocaleString("en-US")} XR`, {
      description: `Total Supply=${res.newTotalSupply.toLocaleString("en-US")} · Tx=${res.txHash.slice(0, 12)}...`,
    });
  };

  const handleAuthorizeBurn = (e: React.FormEvent) => {
    e.preventDefault();
    const eng = engineRef.current!;
    const amt = Number(burnAmount);
    const res = eng.authorizeBurn(
      burnHolder,
      amt,
      burnReason,
      burnRequestId.trim() || undefined
    );
    syncEngine();
    if (!res.success) {
      toast.error("Burn Rejected by Policy", { description: res.error });
      return;
    }
    toast.success(`Burned ${res.burned.toLocaleString("en-US")} XR`, {
      description: `Reason=${burnReason} · New Supply=${res.newTotalSupply.toLocaleString("en-US")}`,
    });
  };

  const balanceEntries = useMemo(
    () => Object.entries(snapshot.balances),
    [snapshot.balances]
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-amber-500/40 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                SYMBOL={DEFAULT_XR_POLICY.symbol} ({DEFAULT_XR_POLICY.name})
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                MAX_SUPPLY={DEFAULT_XR_POLICY.maxSupply.toLocaleString("en-US")}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                DECIMALS={DEFAULT_XR_POLICY.decimals} · MAX_MINT=
                {DEFAULT_XR_POLICY.maxMintAmount.toLocaleString("en-US")}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40">
                REQUIRE_ORIGIN_EVENT=TRUE · DUPLICATE_BURN_GUARD=ENABLED
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              TokenSupplyXR — Mint &amp; Burn Governance Engine
            </h2>
            <p className="text-sm text-slate-400 mt-1 font-mono">
              5-Step Mint Authorization · 4-Step Idempotent Burn Guard ·
              Pre-Execution Audit Log · SHA-256 Tx Hashing
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              Run {selfTestReport.passedCount}/{selfTestReport.totalChecks}{" "}
              Self-Tests
            </button>
            <button
              onClick={() => onEmitXrFrame?.(snapshot)}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <Radio className="w-4 h-4" />
              Emit S.E.33 Frame
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  snapshot,
                  `SUPPLY_${snapshot.supplyInfo.totalSupply}`
                )
              }
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Khandha Intake
            </button>
            <button
              onClick={handleResetReference}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Reference
            </button>
          </div>
        </div>

        {/* Self-Test Strip */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {selfTestReport.checks.map((c) => (
            <div
              key={c.id}
              className={`px-3 py-2 rounded-lg border text-xs font-mono ${
                c.passed
                  ? "bg-emerald-950/30 border-emerald-500/30 text-emerald-200"
                  : "bg-rose-950/30 border-rose-500/40 text-rose-200"
              }`}
            >
              <div className="font-bold">
                [{c.passed ? "PASS" : "FAIL"}] {c.id}
              </div>
              <div className="text-[11px] opacity-80">{c.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Supply KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
          <div className="text-slate-400">TOTAL_SUPPLY</div>
          <div className="text-lg font-bold text-amber-300 mt-1">
            {snapshot.supplyInfo.totalSupply.toLocaleString("en-US")} XR
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
          <div className="text-slate-400">REMAINING_MINTABLE</div>
          <div className="text-lg font-bold text-cyan-300 mt-1">
            {snapshot.supplyInfo.remainingMintable.toLocaleString("en-US")}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
          <div className="text-slate-400">HOLDERS</div>
          <div className="text-lg font-bold text-emerald-300 mt-1">
            {snapshot.supplyInfo.holders}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
          <div className="text-slate-400">MINT_EVENTS</div>
          <div className="text-lg font-bold text-sky-300 mt-1">
            {snapshot.supplyInfo.mintEvents}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
          <div className="text-slate-400">BURN_EVENTS</div>
          <div className="text-lg font-bold text-rose-300 mt-1">
            {snapshot.supplyInfo.burnEvents}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
          <div className="text-slate-400">EVENT_LOG_COUNT</div>
          <div className="text-lg font-bold text-violet-300 mt-1">
            {snapshot.eventLog.length}
          </div>
        </div>
      </div>

      {/* Mint & Burn Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mint Authorization */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
            <ArrowUpCircle className="w-4 h-4" /> Mint Authorization (5-Step
            Policy)
          </h3>

          <form onSubmit={handleCreateMintRequest} className="space-y-3 text-xs font-mono">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-slate-400 block">Recipient</span>
                <input
                  type="text"
                  value={mintRecipient}
                  onChange={(e) => setMintRecipient(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">
                  Amount (1..50,000,000)
                </span>
                <input
                  type="number"
                  value={mintAmount}
                  onChange={(e) => setMintAmount(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-slate-400 block">Origin Source</span>
                <input
                  type="text"
                  value={originSource}
                  onChange={(e) => setOriginSource(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">Data Hash</span>
                <input
                  type="text"
                  value={originHash}
                  onChange={(e) => setOriginHash(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">Risk Level</span>
                <select
                  value={riskLevel}
                  onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                >
                  <option value={RiskLevel.LOW}>LOW (auto-approve)</option>
                  <option value={RiskLevel.MEDIUM}>MEDIUM (auto-approve)</option>
                  <option value={RiskLevel.HIGH}>HIGH (requires override)</option>
                  <option value={RiskLevel.CRITICAL}>
                    CRITICAL (requires override)
                  </option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={originVerified}
                  onChange={(e) => setOriginVerified(e.target.checked)}
                />
                OriginEvent.verified = {String(originVerified).toUpperCase()}
              </label>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 cursor-pointer"
              >
                Create Mint Request
              </button>
            </div>
          </form>

          {/* Pending Mint Queue */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="text-xs font-mono text-slate-400">
              Pending Mint Requests ({snapshot.pendingMints.length})
            </div>
            {snapshot.pendingMints.length === 0 ? (
              <div className="text-xs font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded p-2.5">
                No pending mint requests.
              </div>
            ) : (
              snapshot.pendingMints.map((req) => (
                <div
                  key={req.requestId}
                  className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 text-xs font-mono flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <div className="text-cyan-300 font-bold">
                      {req.requestId} · {req.amount.toLocaleString("en-US")} XR →{" "}
                      {req.recipient}
                    </div>
                    <div className="text-slate-400">
                      Risk={req.riskLevel.toUpperCase()} · OriginVerified=
                      {String(req.originEvent?.verified ?? false).toUpperCase()}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => handleAuthorizeMint(req.requestId, false)}
                      className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 cursor-pointer"
                    >
                      Authorize
                    </button>
                    <button
                      onClick={() => handleAuthorizeMint(req.requestId, true)}
                      className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 cursor-pointer"
                    >
                      Force Approve
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Burn Authorization */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-rose-300 flex items-center gap-2">
            <ArrowDownCircle className="w-4 h-4" /> Burn Authorization (Idempotent
            Guard)
          </h3>

          <form onSubmit={handleAuthorizeBurn} className="space-y-3 text-xs font-mono">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-slate-400 block">Holder Address</span>
                <input
                  type="text"
                  value={burnHolder}
                  onChange={(e) => setBurnHolder(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">Burn Amount</span>
                <input
                  type="number"
                  value={burnAmount}
                  onChange={(e) => setBurnAmount(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-slate-400 block">Allowed Reason</span>
                <select
                  value={burnReason}
                  onChange={(e) => setBurnReason(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                >
                  {ALLOWED_BURN_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                  <option value="unauthorized_custom">
                    unauthorized_custom (test rejection)
                  </option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">
                  Optional Request ID (Duplicate Test)
                </span>
                <input
                  type="text"
                  value={burnRequestId}
                  onChange={(e) => setBurnRequestId(e.target.value)}
                  placeholder="e.g. burn-id-001"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg font-semibold bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/50 cursor-pointer"
              >
                Authorize Burn
              </button>
            </div>
          </form>

          {/* Holder Balances */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-400" /> Holder Balances (
              {balanceEntries.length})
            </div>
            {balanceEntries.length === 0 ? (
              <div className="text-xs font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded p-2.5">
                Zero active holder balances.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {balanceEntries.map(([addr, bal]) => (
                  <div
                    key={addr}
                    className="bg-slate-950/80 border border-slate-800 rounded px-3 py-1.5 text-xs font-mono flex items-center justify-between"
                  >
                    <span className="text-cyan-300">{addr}</span>
                    <span className="text-amber-300 font-bold">
                      {bal.toLocaleString("en-US")} XR
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Audit Event Log & Tx Hashes */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300 flex items-center gap-2">
            <FileText className="w-4 h-4" /> Pre-Execution Event Log &amp; SHA-256
            Transactions
          </h3>
          <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            Processed Burn IDs: {snapshot.processedBurnIds.length}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs font-mono">
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            <div className="text-slate-400">
              Mint Events ({snapshot.mintEvents.length}) &amp; Burn Events (
              {snapshot.burnEvents.length})
            </div>
            {snapshot.mintEvents.map((m) => (
              <div
                key={m.txHash}
                className="bg-slate-950/80 border border-emerald-500/30 rounded-lg p-2.5 space-y-1"
              >
                <div className="text-emerald-300 font-bold">
                  [MINT] +{m.amount.toLocaleString("en-US")} XR → {m.recipient}
                </div>
                <div className="text-[10px] text-slate-400 break-all">
                  SHA-256 TX: {m.txHash}
                </div>
              </div>
            ))}
            {snapshot.burnEvents.map((b) => (
              <div
                key={b.txHash}
                className="bg-slate-950/80 border border-rose-500/30 rounded-lg p-2.5 space-y-1"
              >
                <div className="text-rose-300 font-bold">
                  [BURN] -{b.amount.toLocaleString("en-US")} XR ({b.holder},{" "}
                  {b.reason}) → Supply{" "}
                  {b.newTotalSupply.toLocaleString("en-US")}
                </div>
                <div className="text-[10px] text-slate-400 break-all">
                  SHA-256 TX: {b.txHash}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            <div className="text-slate-400">
              Policy Event Log ({snapshot.eventLog.length})
            </div>
            {snapshot.eventLog.map((ev, idx) => (
              <div
                key={`${ev.type}-${idx}`}
                className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between text-sky-300 font-bold">
                  <span>
                    #{idx + 1} [{ev.type}] ({ev.token})
                  </span>
                  <span className="text-slate-500">
                    {new Date(ev.timestamp).toISOString().slice(11, 19)}Z
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 break-all">
                  {JSON.stringify(ev.details)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
