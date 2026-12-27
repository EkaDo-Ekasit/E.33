import React, { useEffect, useMemo, useState } from "react";
import {
  Cpu,
  Sliders,
  ShieldCheck,
  CheckCircle2,
  Download,
  Send,
  Scale,
  Database,
  Save,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import {
  AllocationPresetId,
  buildPresetAllocationPlan,
  commitAllocationPlan,
  COMPUTE_UNIT_DESCRIPTIONS,
  ComputeUnitKey,
  normalizeComputeMix,
  PersistedAllocationBundle,
  rebalanceSlotsWithSafetyFloor,
  ResourceAllocationPlan,
  syncPlanWithPartners,
  verifyAllocationLedger,
} from "../utils/resourceAllocator";
import { InstitutionalPartnerNode } from "../utils/partnerRegistry";

interface ResourceAllocationPanelProps {
  partners: InstitutionalPartnerNode[];
  bundle: PersistedAllocationBundle;
  currentStreamRateHz: number;
  onBundleChange: (next: PersistedAllocationBundle) => void;
  onApplyStreamRateHz: (hz: number) => void;
  onEmitAllocationFrame: (plan: ResourceAllocationPlan) => void;
}

const PRESETS: Array<{ id: AllocationPresetId; label: string }> = [
  { id: "equilibrium", label: "Equilibrium (1.21)" },
  { id: "unesco_priority", label: "UNESCO China Priority" },
  { id: "telemetry_turbo", label: "Telemetry Turbo" },
  { id: "fail_closed_reserve", label: "Fail-Closed Reserve" },
];

const COMPUTE_KEYS: ComputeUnitKey[] = ["CPU", "GPU", "TPU", "NPU", "DPU"];

export const ResourceAllocationPanel: React.FC<ResourceAllocationPanelProps> = ({
  partners,
  bundle,
  currentStreamRateHz,
  onBundleChange,
  onApplyStreamRateHz,
  onEmitAllocationFrame,
}) => {
  const [draftPlan, setDraftPlan] = useState<ResourceAllocationPlan>(() =>
    syncPlanWithPartners(bundle.activePlan, partners)
  );
  const [isCommitting, setIsCommitting] = useState<boolean>(false);

  // Sync draft slot list whenever new partner nodes are onboarded
  useEffect(() => {
    setDraftPlan((prev) => syncPlanWithPartners(prev, partners));
  }, [partners]);

  const ledgerVerification = useMemo(
    () => verifyAllocationLedger(bundle.ledger),
    [bundle.ledger]
  );

  const safetySlot = draftPlan.slots.find((s) => s.slotId === "SYS-SAFETY-HOLD");
  const unescoSlot = draftPlan.slots.find((s) => s.slotId === "UNESCO-CN-001");
  const totalMixPct = COMPUTE_KEYS.reduce(
    (sum, k) => sum + draftPlan.computeMix[k],
    0
  );
  const totalSlotPct = draftPlan.slots.reduce(
    (sum, s) => sum + s.weightPct,
    0
  );

  const handleSelectPreset = (presetId: AllocationPresetId) => {
    const presetPlan = buildPresetAllocationPlan(presetId, partners);
    setDraftPlan(presetPlan);
    toast.info(`Loaded preset: ${presetPlan.planLabel}`);
  };

  const handleComputeMixChange = (key: ComputeUnitKey, val: number) => {
    const clamped = Math.max(0, Math.min(100, val));
    setDraftPlan((prev) => ({
      ...prev,
      computeMix: {
        ...prev.computeMix,
        [key]: clamped,
      },
    }));
  };

  const handleNormalizeComputeMix = () => {
    setDraftPlan((prev) => ({
      ...prev,
      computeMix: normalizeComputeMix(prev.computeMix),
    }));
    toast.success("Compute mix normalized to 100%");
  };

  const handleSlotWeightChange = (slotId: string, rawWeight: number) => {
    setDraftPlan((prev) => {
      const updated = prev.slots.map((s) =>
        s.slotId === slotId
          ? { ...s, weightPct: Math.max(s.minFloorPct, Math.min(80, rawWeight)) }
          : s
      );
      return {
        ...prev,
        slots: rebalanceSlotsWithSafetyFloor(
          updated,
          prev.totalComputeCu,
          prev.totalBandwidthKbps,
          prev.recommendedStreamHz
        ),
      };
    });
  };

  const handlePoolSizingChange = (
    totalCu: number,
    totalBw: number,
    streamHz: number
  ) => {
    setDraftPlan((prev) => ({
      ...prev,
      totalComputeCu: totalCu,
      totalBandwidthKbps: totalBw,
      recommendedStreamHz: streamHz,
      slots: rebalanceSlotsWithSafetyFloor(
        prev.slots,
        totalCu,
        totalBw,
        streamHz
      ),
    }));
  };

  const handleCommitAndApply = async () => {
    if (isCommitting) return;
    setIsCommitting(true);
    try {
      const nextBundle = await commitAllocationPlan(bundle, draftPlan);
      onBundleChange(nextBundle);
      setDraftPlan(nextBundle.activePlan);
      onApplyStreamRateHz(nextBundle.activePlan.recommendedStreamHz);
      onEmitAllocationFrame(nextBundle.activePlan);

      const latest = nextBundle.ledger[nextBundle.ledger.length - 1];
      toast.success(
        `จัดสรรทรัพยากรและบันทึกเข้าบัญชีถาวรแล้ว (SEQ=${latest.seq})`,
        {
          description: `Stream: ${latest.recommendedStreamHz} Hz · UNESCO China: ${latest.unescoChinaPct}% · Safety: ${latest.safetyPct}%`,
        }
      );
    } catch (err) {
      toast.error("ไม่สามารถบันทึกการจัดสรรทรัพยากรได้", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setIsCommitting(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      protocol: "EKADONIS-RESOURCE-ALLOCATOR-V1",
      governance: "ADD_MORE_NEVER_ERASE",
      exportedAt: new Date().toISOString(),
      verification: ledgerVerification,
      activePlan: draftPlan,
      commitHistory: bundle.ledger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ekadonis_resource_allocation_seq${bundle.ledger.length}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Resource Allocation JSON");
  };

  const latestCommit = bundle.ledger[bundle.ledger.length - 1];

  return (
    <div className="space-y-6">
      {/* Top 4-Column Resource Telemetry KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Compute &amp; Stream Pool
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-white">
              {draftPlan.totalComputeCu}
            </span>
            <span className="text-xs font-mono uppercase text-slate-400">
              CU · {draftPlan.recommendedStreamHz} Hz
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-cyan-300 tabular-nums">
            Live Stream: {currentStreamRateHz} Hz · {draftPlan.totalBandwidthKbps} kbps
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Safety Reserve Floor
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-emerald-300">
              {safetySlot?.weightPct ?? 0}%
            </span>
            <span className="text-xs font-mono uppercase text-slate-400 tabular-nums">
              min {draftPlan.safetyReserveFloorPct}%
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-400">
            ● Fail-Closed Guard Active
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            UNESCO China Share
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-cyan-300">
              {unescoSlot?.weightPct ?? 0}%
            </span>
            <span className="text-xs font-mono uppercase text-slate-400 tabular-nums">
              {unescoSlot?.assignedCu ?? 0} CU
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums">
            UNESCO-CN-001 · {unescoSlot?.bandwidthKbps ?? 0} kbps
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Allocation Ledger
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-lg font-mono font-bold tabular-nums ${
                ledgerVerification.valid ? "text-emerald-300" : "text-rose-400"
              }`}
            >
              {ledgerVerification.valid ? "VERIFIED" : "MISMATCH"}
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              SEQ={latestCommit?.seq ?? 0}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
            B24 {latestCommit?.b24Stamp ?? "-"} · SIM=TRUE
          </div>
        </div>
      </section>

      {/* Preset Selection Ribbon */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <Scale className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-white">Allocation Strategy Preset</span>
          <span className="text-slate-400 hidden md:inline">
            · Calibrate compute engines and partner bandwidth quotas
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                draftPlan.presetId === preset.id
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-500/40"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      {/* Asymmetric Split Console: Compute Mix (5 cols) + Partner & Subsystem Matrix (7 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Control Column (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span>Compute &amp; Stream Budget</span>
              </h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                Pocket Cap &le; {draftPlan.pocketBudgetBytes} B
              </span>
            </div>

            {/* Pool Size & Stream Cadence */}
            <div className="space-y-4 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="alloc-total-cu" className="text-slate-300 font-medium">
                    Total Logical Compute Pool
                  </label>
                  <span className="font-mono tabular-nums text-cyan-300 font-semibold">
                    {draftPlan.totalComputeCu} CU
                  </span>
                </div>
                <input
                  id="alloc-total-cu"
                  type="range"
                  min={400}
                  max={2400}
                  step={100}
                  value={draftPlan.totalComputeCu}
                  onChange={(e) =>
                    handlePoolSizingChange(
                      Number(e.target.value),
                      draftPlan.totalBandwidthKbps,
                      draftPlan.recommendedStreamHz
                    )
                  }
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="alloc-total-bw" className="text-slate-300 font-medium">
                    Telemetry Bandwidth Ceiling
                  </label>
                  <span className="font-mono tabular-nums text-emerald-300 font-semibold">
                    {draftPlan.totalBandwidthKbps} kbps
                  </span>
                </div>
                <input
                  id="alloc-total-bw"
                  type="range"
                  min={800}
                  max={6400}
                  step={200}
                  value={draftPlan.totalBandwidthKbps}
                  onChange={(e) =>
                    handlePoolSizingChange(
                      draftPlan.totalComputeCu,
                      Number(e.target.value),
                      draftPlan.recommendedStreamHz
                    )
                  }
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-slate-300 font-medium">
                    Target S.E.33 Stream Cadence
                  </span>
                  <span className="font-mono tabular-nums text-slate-400">
                    Active: {currentStreamRateHz} Hz
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 4, 5].map((hz) => (
                    <button
                      key={hz}
                      type="button"
                      onClick={() =>
                        handlePoolSizingChange(
                          draftPlan.totalComputeCu,
                          draftPlan.totalBandwidthKbps,
                          hz
                        )
                      }
                      className={`py-1.5 rounded-lg font-mono text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                        draftPlan.recommendedStreamHz === hz
                          ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50"
                          : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                      }`}
                    >
                      {hz} Hz
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* CPU / GPU / TPU / NPU / DPU Compute Mix */}
            <div className="border-t border-slate-800 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">
                  Processor Engine Mix (CPU · GPU · TPU · NPU · DPU)
                </span>
                <button
                  type="button"
                  onClick={handleNormalizeComputeMix}
                  className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-cyan-300 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  Normalize ({totalMixPct}%)
                </button>
              </div>

              {totalMixPct !== 100 && (
                <div className="text-[11px] font-mono text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Sum is {totalMixPct}% — auto-normalizes to 100% on commit.
                  </span>
                </div>
              )}

              <div className="space-y-2.5">
                {COMPUTE_KEYS.map((key) => {
                  const pct = draftPlan.computeMix[key];
                  const cuVal = Math.round((draftPlan.totalComputeCu * pct) / 100);
                  return (
                    <div key={key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-slate-200">
                          {key}{" "}
                          <span className="font-sans text-[11px] text-slate-400">
                            — {COMPUTE_UNIT_DESCRIPTIONS[key].role}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-cyan-300 shrink-0 ml-2">
                          {pct}% ({cuVal} CU)
                        </span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={60}
                        value={pct}
                        aria-label={`${key} allocation percentage`}
                        onChange={(e) =>
                          handleComputeMixChange(key, Number(e.target.value))
                        }
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Main Allocation Matrix (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-emerald-400" />
                  <span>Subsystem &amp; Partner Node Quotas</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  จัดสรรกำลังประมวลผลและแบนด์วิดท์ให้ทุกโหนดในระบบ รวมถึง PEANYA และ UNESCO China (รวม {totalSlotPct}%)
                </p>
              </div>
              <span className="text-xs font-mono text-emerald-400 tabular-nums">
                ● Total = {totalSlotPct}%
              </span>
            </div>

            <div className="space-y-3">
              {draftPlan.slots.map((slot) => {
                const isUnesco = slot.slotId === "UNESCO-CN-001";
                const isSafety = slot.kind === "SAFETY_FLOOR";
                const barColor = isSafety
                  ? "bg-emerald-400"
                  : isUnesco
                    ? "bg-cyan-400"
                    : slot.kind === "SYSTEM_ENGINE"
                      ? "bg-indigo-400"
                      : "bg-amber-400";

                return (
                  <div
                    key={slot.slotId}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-white">
                            {slot.slotId}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="text-slate-300 truncate">
                            {slot.thaiLabel}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          Priority {slot.priorityTier} · Min Floor {slot.minFloorPct}%
                        </div>
                      </div>

                      <div className="text-right font-mono text-xs tabular-nums shrink-0">
                        <span className="text-base font-bold text-white">
                          {slot.weightPct}%
                        </span>
                        <div className="text-[11px] text-slate-400">
                          {slot.assignedCu} CU · {slot.bandwidthKbps} kbps ·{" "}
                          {slot.frameQuotaPerSec} fps
                        </div>
                      </div>
                    </div>

                    {/* Visual Quota Bar + Slider */}
                    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${barColor} transition-all duration-150`}
                        style={{ width: `${Math.min(100, slot.weightPct)}%` }}
                      />
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={slot.minFloorPct}
                        max={65}
                        value={slot.weightPct}
                        aria-label={`Quota percentage for ${slot.slotId}`}
                        onChange={(e) =>
                          handleSlotWeightChange(slot.slotId, Number(e.target.value))
                        }
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums w-14 text-right">
                        &ge;{slot.minFloorPct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
            <div className="text-xs font-mono text-slate-400">
              Rule: ADD_MORE_NEVER_ERASE · Safety Guardrail &ge; 15%
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCommitAndApply}
                disabled={isCommitting}
                className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isCommitting
                    ? "Committing..."
                    : "Apply & Commit Allocation"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onEmitAllocationFrame(draftPlan);
                  toast.success("Emitted S.E.33 Resource Allocation Frame");
                }}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5 text-cyan-400" />
                <span>Emit S.E.33 Frame</span>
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
          </div>
        </div>
      </section>

      {/* Bottom Tray: Append-Only Allocation Commit History */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              <span>Append-Only Resource Allocation Ledger</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              ประวัติการจัดสรรทรัพยากรระบบที่บันทึกด้วย FNV-1a-64 และ SHA-256 Chain
            </p>
          </div>
          <div className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>{ledgerVerification.reason}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="py-2.5 pr-4">SEQ</th>
                <th className="py-2.5 pr-4">Preset</th>
                <th className="py-2.5 pr-4">Pool</th>
                <th className="py-2.5 pr-4">Stream</th>
                <th className="py-2.5 pr-4">Safety</th>
                <th className="py-2.5 pr-4">UNESCO China</th>
                <th className="py-2.5 pr-4">PEANYA</th>
                <th className="py-2.5 pr-4">B24</th>
                <th className="py-2.5">Chain Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {bundle.ledger
                .slice()
                .reverse()
                .map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-mono tabular-nums text-cyan-300 font-semibold">
                      #{row.seq}
                    </td>
                    <td className="py-3 pr-4 text-slate-200 font-medium">
                      {row.planLabel}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {row.totalComputeCu} CU · {row.totalBandwidthKbps} kbps
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-slate-300">
                      {row.recommendedStreamHz} Hz
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-emerald-300">
                      {row.safetyPct}%
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-cyan-300">
                      {row.unescoChinaPct}%
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-amber-300">
                      {row.peanyaPct}%
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-slate-400">
                      {row.b24Stamp}
                    </td>
                    <td className="py-3 font-mono tabular-nums text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        {row.recordHash.slice(0, 16)}...
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
