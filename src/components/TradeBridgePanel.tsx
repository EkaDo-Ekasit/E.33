import React, { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Send,
  Brain,
  Download,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { InstitutionalPartnerNode } from "../utils/partnerRegistry";
import { MidTierOperatorRecord } from "../utils/midTierOperators";
import { PersistedAllocationBundle } from "../utils/resourceAllocator";
import {
  appendTradeOrder,
  computeTradeCorridorMetrics,
  convertTradeAmounts,
  TradeCategory,
  TradeComplianceStatus,
  TradeCurrency,
  TradeIncoterm,
  TradeTransactionRecord,
  verifyTradeChain,
} from "../utils/tradeBridge";

interface TradeBridgePanelProps {
  partners: InstitutionalPartnerNode[];
  operators: MidTierOperatorRecord[];
  allocationBundle: PersistedAllocationBundle;
  tradeLedger: TradeTransactionRecord[];
  onTradeLedgerChange: (next: TradeTransactionRecord[]) => void;
  onEmitTradeFrame: (rec: TradeTransactionRecord) => void;
  onTriggerKhandhaIntake: (rec: TradeTransactionRecord) => void;
}

const CATEGORY_LABELS: Record<TradeCategory, string> = {
  CULTURAL_EXCHANGE: "Cultural & Open Archive Exchange",
  BIO_RESEARCH_EQUIP: "Non-Clinical Research Instrumentation",
  AGRI_COMMODITY: "Agricultural & Sustainable Goods",
  DIGITAL_LICENSE: "Protocol & Software Licensing",
};

export const TradeBridgePanel: React.FC<TradeBridgePanelProps> = ({
  partners,
  operators,
  allocationBundle,
  tradeLedger,
  onTradeLedgerChange,
  onEmitTradeFrame,
  onTriggerKhandhaIntake,
}) => {
  const [selectedId, setSelectedId] = useState<string>(
    tradeLedger[tradeLedger.length - 1]?.id ?? ""
  );
  const [statusFilter, setStatusFilter] = useState<"ALL" | TradeComplianceStatus>(
    "ALL"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Order creation form state
  const activeMidTierOps = useMemo(
    () => operators.filter((o) => o.status === "ACTIVE_MID_TIER"),
    [operators]
  );

  const [exporterNode, setExporterNode] = useState<string>(
    partners[0]?.nodeCode ?? "PEANYA-ANCHOR-00"
  );
  const [importerNode, setImporterNode] = useState<string>(
    partners.find((p) => p.nodeCode === "UNESCO-CN-001")?.nodeCode ??
      partners[1]?.nodeCode ??
      "UNESCO-CN-001"
  );
  const [coordinatorCode, setCoordinatorCode] = useState<string>(
    activeMidTierOps[0]?.operatorCode ?? operators[0]?.operatorCode ?? "OP-MID-CNTH-001"
  );
  const [category, setCategory] = useState<TradeCategory>("CULTURAL_EXCHANGE");
  const [incoterm, setIncoterm] = useState<TradeIncoterm>("CIF");
  const [itemDescription, setItemDescription] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(5);
  const [unitPrice, setUnitPrice] = useState<number>(25000);
  const [currency, setCurrency] = useState<TradeCurrency>("THB");
  const [complianceCleared, setComplianceCleared] = useState<boolean>(true);

  const metrics = useMemo(
    () => computeTradeCorridorMetrics(tradeLedger),
    [tradeLedger]
  );
  const chainCheck = useMemo(() => verifyTradeChain(tradeLedger), [tradeLedger]);

  const unescoBandwidth =
    allocationBundle.activePlan.slots.find((s) => s.slotId === "UNESCO-CN-001")
      ?.bandwidthKbps ?? 0;

  const previewTotal = Math.max(0, quantity * unitPrice);
  const previewFx = convertTradeAmounts(previewTotal, currency);

  const selectedTrade = useMemo(() => {
    return (
      tradeLedger.find((t) => t.id === selectedId) ??
      tradeLedger[tradeLedger.length - 1] ??
      null
    );
  }, [tradeLedger, selectedId]);

  const filteredTrades = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tradeLedger
      .filter((t) =>
        statusFilter === "ALL" ? true : t.complianceStatus === statusFilter
      )
      .filter((t) => {
        if (!q) return true;
        return (
          t.tradeCode.toLowerCase().includes(q) ||
          t.exporterNode.toLowerCase().includes(q) ||
          t.importerNode.toLowerCase().includes(q) ||
          t.itemDescription.toLowerCase().includes(q)
        );
      })
      .slice()
      .reverse();
  }, [tradeLedger, statusFilter, searchQuery]);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const next = await appendTradeOrder(tradeLedger, {
        exporterNode,
        importerNode,
        coordinatorCode,
        category,
        incoterm,
        itemDescription,
        quantity,
        unitPrice,
        currency,
        complianceCleared,
      });
      onTradeLedgerChange(next);
      const newest = next[next.length - 1];
      setSelectedId(newest.id);
      setItemDescription("");
      toast.success(`บันทึกรายการค้า ${newest.tradeCode} เข้าระบบแล้ว`, {
        description: `${newest.exporterNode} -> ${newest.importerNode} · ${newest.totalAmount.toLocaleString()} ${newest.currency}`,
      });
    } catch (err) {
      toast.error("ไม่สามารถบันทึกรายการค้าได้", {
        description: err instanceof Error ? err.message : "Validation error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyChain = () => {
    if (chainCheck.valid) {
      toast.success("TH–CN Trade Ledger Chain Verified", {
        description: chainCheck.reason,
      });
    } else {
      toast.error("Trade Ledger Integrity Alert", {
        description: chainCheck.reason,
      });
    }
  };

  const handleExportJson = () => {
    const payload = {
      protocol: "EKADONIS-TRADE-BRIDGE-V1",
      governance: "SIM=TRUE | SIMULATED_SETTLEMENT_ONLY | ADD_MORE_NEVER_ERASE",
      exportedAt: new Date().toISOString(),
      verification: chainCheck,
      corridorMetrics: metrics,
      records: tradeLedger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ekadonis_trade_bridge_seq${tradeLedger.length}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Trade Bridge JSON");
  };

  return (
    <div className="space-y-6">
      {/* Top 4-Column Trade Corridor KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Simulated Corridor Volume
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-white">
              {metrics.totalThb.toLocaleString()}
            </span>
            <span className="text-xs font-mono uppercase text-slate-400">THB Eq</span>
          </div>
          <div className="mt-1 text-xs font-mono text-cyan-300 tabular-nums">
            &asymp; {metrics.totalCny.toLocaleString()} CNY (SIM Reference FX)
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Trade Orders Status
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-emerald-300">
              {metrics.clearedCount}
            </span>
            <span className="text-xs font-mono uppercase text-slate-400 tabular-nums">
              Cleared · {metrics.holdCount} Hold
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-400">
            ● PEANYA &harr; UNESCO-CN-001
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Allocated Bridge Capacity
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-cyan-300">
              {unescoBandwidth}
            </span>
            <span className="text-xs font-mono uppercase text-slate-400">kbps</span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums">
            {activeMidTierOps.length} Active ZH-TH Coordinators
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Trade Ledger Integrity
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-lg font-mono font-bold tabular-nums ${
                chainCheck.valid ? "text-emerald-300" : "text-rose-400"
              }`}
            >
              {chainCheck.valid ? "VERIFIED" : "MISMATCH"}
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {chainCheck.checkedCount} orders
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-amber-300">
            ▲ SIM=TRUE · NO REAL BANK/CUSTOMS
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Trade Inspector + Dispatch Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Selected Trade Order Inspector & Actions (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
          {selectedTrade ? (
            <>
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                      <span className="text-cyan-300 font-semibold">
                        {selectedTrade.tradeCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">SEQ {selectedTrade.seq}</span>
                      <span aria-hidden="true">·</span>
                      <span>Incoterm {selectedTrade.incoterm}</span>
                      <span aria-hidden="true">·</span>
                      <span>B24 {selectedTrade.b24Stamp}</span>
                    </div>
                    <h2 className="text-lg font-semibold text-white">
                      {selectedTrade.exporterNode} &rarr; {selectedTrade.importerNode}
                    </h2>
                    <p className="text-sm text-slate-300">
                      {selectedTrade.itemDescription}
                    </p>
                  </div>

                  <div className="text-right font-mono text-xs shrink-0">
                    <div
                      className={`font-semibold ${
                        selectedTrade.complianceStatus === "CLEARED_SIM_LEDGER"
                          ? "text-emerald-400"
                          : "text-amber-300"
                      }`}
                    >
                      {selectedTrade.complianceStatus === "CLEARED_SIM_LEDGER"
                        ? "● CLEARED_SIM_LEDGER"
                        : "▲ HOLD_WISDOM_GATE"}
                    </div>
                    <div className="text-slate-400 mt-1">
                      Coordinator: {selectedTrade.coordinatorCode}
                    </div>
                  </div>
                </div>

                {/* Valuation & Settlement Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs">
                  <div>
                    <div className="text-[11px] uppercase text-slate-500">
                      Order Value ({selectedTrade.currency})
                    </div>
                    <div className="text-base font-bold text-white tabular-nums mt-0.5">
                      {selectedTrade.totalAmount.toLocaleString()}{" "}
                      {selectedTrade.currency}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {selectedTrade.quantity} units &times;{" "}
                      {selectedTrade.unitPrice.toLocaleString()}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase text-slate-500">
                      THB Equivalent
                    </div>
                    <div className="text-base font-bold text-emerald-300 tabular-nums mt-0.5">
                      {selectedTrade.thbEquivalent.toLocaleString()} THB
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {CATEGORY_LABELS[selectedTrade.category]}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase text-slate-500">
                      CNY Equivalent
                    </div>
                    <div className="text-base font-bold text-cyan-300 tabular-nums mt-0.5">
                      {selectedTrade.cnyEquivalent.toLocaleString()} CNY
                    </div>
                    <div className="text-[11px] text-slate-400">
                      SIM Reference Rate
                    </div>
                  </div>
                </div>

                {/* Cryptographic Digest & Guard */}
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-2 font-mono text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="text-[11px] uppercase text-slate-500">
                        FNV-1a-64 Digest
                      </div>
                      <div className="text-cyan-300 tabular-nums mt-0.5">
                        {selectedTrade.fnv1a64Digest}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase text-slate-500">
                        Timestamp (UTC)
                      </div>
                      <div className="text-slate-300 tabular-nums mt-0.5">
                        {selectedTrade.createdAtIso}
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase text-slate-500">
                      Chain Record Hash
                    </div>
                    <div className="text-emerald-300 tabular-nums mt-0.5 break-all">
                      {selectedTrade.recordHash}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-800 text-amber-300">
                    ▲ Epistemic Guard: {selectedTrade.epistemicGuard}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => onEmitTradeFrame(selectedTrade)}
                  className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Emit S.E.33 Trade Frame</span>
                </button>

                <button
                  type="button"
                  onClick={() => onTriggerKhandhaIntake(selectedTrade)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Brain className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Log Khandha Intake</span>
                </button>

                <button
                  type="button"
                  onClick={handleVerifyChain}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verify Chain</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportJson}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Export JSON</span>
                </button>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-sm text-slate-400">
              No trade orders recorded yet.
            </div>
          )}
        </div>

        {/* Right: Dispatch New Trade Order Form (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-emerald-400" />
                <span>Dispatch TH–CN Trade Order</span>
              </h3>
              <span className="text-xs font-mono text-slate-400">SIM=TRUE</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              สร้างรายการเชื่อมโยงการค้าระหว่างโหนดพันธมิตร โดยมีผู้ประสานงานทวิภาษา จีน-ไทย ระดับกลางกำกับดูแล
            </p>
          </div>

          <form onSubmit={handleSubmitOrder} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="trade-exporter"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Exporter Node
                </label>
                <select
                  id="trade-exporter"
                  value={exporterNode}
                  onChange={(e) => setExporterNode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                >
                  {partners.map((p) => (
                    <option key={p.id} value={p.nodeCode}>
                      {p.nodeCode} ({p.countryCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="trade-importer"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Importer Node
                </label>
                <select
                  id="trade-importer"
                  value={importerNode}
                  onChange={(e) => setImporterNode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                >
                  {partners.map((p) => (
                    <option key={p.id} value={p.nodeCode}>
                      {p.nodeCode} ({p.countryCode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="trade-coordinator"
                  className="block text-slate-300 font-medium mb-1"
                >
                  ZH-TH Mid-Tier Coordinator
                </label>
                <select
                  id="trade-coordinator"
                  value={coordinatorCode}
                  onChange={(e) => setCoordinatorCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                >
                  {operators.map((op) => (
                    <option key={op.id} value={op.operatorCode}>
                      {op.operatorCode} ({op.status === "ACTIVE_MID_TIER" ? "Active" : "Candidate"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="trade-incoterm"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Incoterm
                </label>
                <select
                  id="trade-incoterm"
                  value={incoterm}
                  onChange={(e) => setIncoterm(e.target.value as TradeIncoterm)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                >
                  <option value="CIF">CIF</option>
                  <option value="FOB">FOB</option>
                  <option value="DDP">DDP</option>
                  <option value="EXW">EXW</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="trade-category"
                className="block text-slate-300 font-medium mb-1"
              >
                Trade Category
              </label>
              <select
                id="trade-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TradeCategory)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="trade-desc"
                className="block text-slate-300 font-medium mb-1"
              >
                Item / Manifest Description
              </label>
              <input
                id="trade-desc"
                type="text"
                required
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                placeholder="e.g. Cultural Archive Telemetry Package (TH-CN)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="trade-qty"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Qty
                </label>
                <input
                  id="trade-qty"
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono tabular-nums focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label
                  htmlFor="trade-price"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Unit Price
                </label>
                <input
                  id="trade-price"
                  type="number"
                  min={1}
                  value={unitPrice}
                  onChange={(e) =>
                    setUnitPrice(Math.max(1, Number(e.target.value)))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono tabular-nums focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label
                  htmlFor="trade-ccy"
                  className="block text-slate-300 font-medium mb-1"
                >
                  Currency
                </label>
                <select
                  id="trade-ccy"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as TradeCurrency)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                >
                  <option value="THB">THB</option>
                  <option value="CNY">CNY</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-[11px] flex items-center justify-between">
              <span className="text-slate-400">Simulated Total:</span>
              <span className="text-emerald-300 tabular-nums">
                {previewFx.thbEquivalent.toLocaleString()} THB &asymp;{" "}
                {previewFx.cnyEquivalent.toLocaleString()} CNY
              </span>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={complianceCleared}
                onChange={(e) => setComplianceCleared(e.target.checked)}
                className="accent-emerald-400"
              />
              <span>
                Wisdom Gate &amp; PDPA Zero-Store Cleared (uncheck to place on Hold)
              </span>
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {isSubmitting ? "Recording..." : "Record Trade Order (Append-Only)"}
              </span>
            </button>
          </form>
        </div>
      </section>

      {/* Bottom Tray: Append-Only Trade Corridor Ledger */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              Append-Only TH–CN Trade Bridge Ledger
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              คลิกที่แถวเพื่อตรวจสอบแฮชและส่งเฟรมซิงก์ S.E.33
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "CLEARED_SIM_LEDGER", label: "Cleared" },
                  { id: "HOLD_WISDOM_GATE", label: "Hold" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1 rounded-md font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                    statusFilter === tab.id
                      ? "bg-slate-800 text-cyan-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code or node..."
                aria-label="Filter trade orders"
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="py-2.5 pr-4">SEQ</th>
                <th className="py-2.5 pr-4">Trade Code</th>
                <th className="py-2.5 pr-4">Corridor</th>
                <th className="py-2.5 pr-4">Coordinator</th>
                <th className="py-2.5 pr-4">Value</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Chain Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredTrades.length > 0 ? (
                filteredTrades.map((row) => {
                  const isSelected = selectedTrade?.id === row.id;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedId(row.id)}
                      className={`cursor-pointer transition ${
                        isSelected ? "bg-cyan-500/10" : "hover:bg-slate-800/40"
                      }`}
                    >
                      <td className="py-3 pr-4 font-mono tabular-nums text-cyan-300 font-semibold">
                        #{row.seq}
                      </td>
                      <td className="py-3 pr-4 font-mono text-white font-semibold whitespace-nowrap">
                        {row.tradeCode}
                      </td>
                      <td className="py-3 pr-4 text-slate-200">
                        <div className="font-mono">
                          {row.exporterNode} &rarr; {row.importerNode}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-xs">
                          {row.itemDescription}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-300 whitespace-nowrap">
                        {row.coordinatorCode}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-emerald-300 whitespace-nowrap">
                        {row.totalAmount.toLocaleString()} {row.currency}
                      </td>
                      <td className="py-3 pr-4 font-mono whitespace-nowrap">
                        {row.complianceStatus === "CLEARED_SIM_LEDGER" ? (
                          <span className="text-emerald-400 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> CLEARED
                          </span>
                        ) : (
                          <span className="text-amber-300 inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> HOLD
                          </span>
                        )}
                      </td>
                      <td className="py-3 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {row.recordHash.slice(0, 16)}...
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No matching trade orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
