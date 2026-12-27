import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BatteryCharging,
  CheckCircle2,
  HeartPulse,
  PlusCircle,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendCellularEnergyEntry,
  buildCellularEnergySe33Frame,
  CELLULAR_ENERGY_GOVERNANCE,
  CellularEnergyEvaluation,
  CellularEnergyExportSummary,
  CellularEnergyInput,
  CellularEnergyLedgerEntry,
  EnergyStressScenarioId,
  evaluateCellularEnergyResponse,
  loadPersistedCellularEnergyBundle,
  runAllCellularEnergyStressSelfTests,
  savePersistedCellularEnergyBundle,
  SCENARIO_PRESETS,
  simulateEnergyTrajectory,
  summarizeCellularEnergyForExport,
  verifyCellularEnergyLedger,
} from "../utils/cellularEnergyStress";

interface CellularEnergyStressViewProps {
  onSummaryChange?: (summary: CellularEnergyExportSummary) => void;
  onEmitCellularEnergyFrame?: (
    evaluation: CellularEnergyEvaluation,
    ledger: CellularEnergyLedgerEntry[]
  ) => void;
  onTriggerKhandhaIntake?: (
    ledger: CellularEnergyLedgerEntry[],
    label: string
  ) => void;
}

const SCENARIO_ORDER: EnergyStressScenarioId[] = [
  "HOMEOSTASIS",
  "MODERATE_ENERGY_STRESS",
  "MITOPHAGY_RESCUE",
  "PROGRAMMED_APOPTOSIS",
  "ATP_COLLAPSE_NECROSIS",
  "FERROPTOSIS_CASCADE",
];

function getOutcomeBadgeClasses(
  state: CellularEnergyEvaluation["outcome"]["state"]
): string {
  switch (state) {
    case "HOMEOSTASIS":
      return "bg-emerald-500/20 text-emerald-200 border-emerald-400/50";
    case "ADAPTIVE_SURVIVAL":
      return "bg-cyan-500/20 text-cyan-200 border-cyan-400/50";
    case "APOPTOSIS":
      return "bg-amber-500/20 text-amber-200 border-amber-400/50";
    case "FERROPTOSIS":
    case "PARTHANATOS":
    case "NECROSIS_ATP_COLLAPSE":
      return "bg-rose-500/25 text-rose-200 border-rose-400/60";
  }
}

export const CellularEnergyStressView: React.FC<
  CellularEnergyStressViewProps
> = ({ onSummaryChange, onEmitCellularEnergyFrame, onTriggerKhandhaIntake }) => {
  const [selectedScenario, setSelectedScenario] =
    useState<EnergyStressScenarioId>("MODERATE_ENERGY_STRESS");
  const [input, setInput] = useState<CellularEnergyInput>(
    () => ({ ...SCENARIO_PRESETS.MODERATE_ENERGY_STRESS.input })
  );
  const [ledger, setLedger] = useState<CellularEnergyLedgerEntry[]>(
    () => loadPersistedCellularEnergyBundle().ledger
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllCellularEnergyStressSelfTests()
  );

  const evaluation = useMemo(
    () => evaluateCellularEnergyResponse(input),
    [input]
  );
  const trajectory = useMemo(
    () => simulateEnergyTrajectory(selectedScenario, 10),
    [selectedScenario]
  );
  const verify = useMemo(() => verifyCellularEnergyLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeCellularEnergyForExport(evaluation, ledger),
    [evaluation, ledger]
  );

  useEffect(() => {
    savePersistedCellularEnergyBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  const handleSelectScenario = (id: EnergyStressScenarioId) => {
    setSelectedScenario(id);
    setInput({ ...SCENARIO_PRESETS[id].input });
    toast.info(`Loaded Scenario: ${SCENARIO_PRESETS[id].labelTh}`);
  };

  const handleUpdateField = (
    key: keyof CellularEnergyInput,
    value: number
  ) => {
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const handleRunSelfTests = () => {
    const res = runAllCellularEnergyStressSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(
        `Cellular Energy Self-Tests Passed (${res.passedCount}/${res.totalChecks})`
      );
    } else {
      toast.error(
        `Cellular Energy Self-Tests Failed (${res.passedCount}/${res.totalChecks})`
      );
    }
  };

  const handleLogCurrentState = () => {
    const cat: CellularEnergyLedgerEntry["category"] =
      evaluation.outcome.state === "HOMEOSTASIS"
        ? "SENSING"
        : evaluation.outcome.state === "ADAPTIVE_SURVIVAL"
        ? evaluation.protection.mitophagyPink1Parkin ||
          evaluation.protection.mdvBuddingActive
          ? "PROTECTION"
          : "ADAPTATION"
        : "CELL_DEATH_DECISION";

    const dedupKey = `CELL_ENERGY:${cat}:${evaluation.outcome.state}:ATP_${input.atpLevel}_DPSI_${input.mitoMembranePotential}_ROS_${input.rosLoad}`;
    const res = appendCellularEnergyEntry(ledger, {
      category: cat,
      outcome: evaluation.outcome.state,
      dedupKey,
      summary: `${evaluation.outcome.state} | ATP=${input.atpLevel}%, AMPK=${evaluation.sensors.ampkActivity}, Mode=${evaluation.adaptation.metabolicMode}, Pathways=${evaluation.outcome.activePathways.join(",") || "NONE"}`,
    });
    if (!res.appended) {
      toast.error(
        res.duplicateBlocked
          ? "Duplicate Snapshot Blocked (DUPLICATE_CHECK=ENABLED)"
          : "Append Failed",
        { description: res.reason }
      );
      return;
    }
    setLedger(res.ledger);
    toast.success("Logged Cellular Energy Response Snapshot", {
      description: res.reason,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-teal-500/40 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-teal-500/20 text-teal-300 border border-teal-400/40">
                {CELLULAR_ENERGY_GOVERNANCE.moduleId}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                MODE={CELLULAR_ENERGY_GOVERNANCE.mode}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                MASTER_TIME_CELL={CELLULAR_ENERGY_GOVERNANCE.masterTimeCellCount}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40">
                BIOLOGICAL_ACTION=DISABLED · WET_LAB=DISABLED
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              ระบบตอบสนองพลังงานระดับเซลล์: ตรวจจับ · ปรับตัว · ปกป้อง · ตาย
            </h2>
            <p className="text-sm text-slate-400 mt-1 font-mono">
              AMPK / mTORC1 / SIRT1 / HIF-1α → PGC-1α &amp; Fusion/Fission →
              MDV / Mitophagy / UPRmt / NRF2 → Apoptosis vs Necrosis vs
              Ferroptosis
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 border border-teal-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              Run {selfTestReport.passedCount}/{selfTestReport.totalChecks}{" "}
              Self-Tests
            </button>
            <button
              onClick={handleLogCurrentState}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              Log Snapshot
            </button>
            <button
              onClick={() => onEmitCellularEnergyFrame?.(evaluation, ledger)}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <Radio className="w-4 h-4" />
              Emit S.E.33 Frame
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, evaluation.outcome.state)
              }
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Khandha Intake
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

      {/* Scenario Presets & Interactive Perturbation Controls */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-teal-300 flex items-center gap-2">
            <Sliders className="w-4 h-4" /> จำลองการเปลี่ยนแปลงพลังงานและความเครียด
          </h3>
          <span className="text-xs font-mono text-slate-400">
            เลือกสถานการณ์ตัวอย่างหรือปรับตัวแปรเองแบบเรียลไทม์
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {SCENARIO_ORDER.map((id) => (
            <button
              key={id}
              onClick={() => handleSelectScenario(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                selectedScenario === id
                  ? "bg-teal-500/25 text-teal-200 border-teal-400/60"
                  : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              {SCENARIO_PRESETS[id].labelTh}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
          {[
            { key: "atpLevel", label: "ATP Level (%)", color: "text-emerald-300" },
            { key: "oxygenLevel", label: "Oxygen O₂ (%)", color: "text-sky-300" },
            { key: "mitoMembranePotential", label: "ΔΨm Potential (%)", color: "text-cyan-300" },
            { key: "rosLoad", label: "ROS Oxidative Load (%)", color: "text-amber-300" },
            { key: "lipidPeroxidation", label: "Lipid Peroxidation (%)", color: "text-orange-300" },
            { key: "gpx4Activity", label: "GPX4 Antioxidant (%)", color: "text-teal-300" },
            { key: "dnaDamageLoad", label: "DNA Damage (%)", color: "text-rose-300" },
          ].map((item) => {
            const k = item.key as keyof CellularEnergyInput;
            return (
              <label
                key={item.key}
                className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-1.5"
              >
                <div className="flex justify-between">
                  <span className="text-slate-400">{item.label}</span>
                  <span className={`font-bold ${item.color}`}>{input[k]}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={input[k]}
                  onChange={(e) => handleUpdateField(k, Number(e.target.value))}
                  className="w-full accent-teal-400 cursor-pointer"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* 4-Stage Biological Response Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Stage 1: Energy Sensing */}
        <div className="bg-slate-900/80 border border-sky-500/30 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300 flex items-center gap-2">
            <Activity className="w-4 h-4" /> 1. การตรวจจับพลังงาน (Energy Sensing)
          </h3>
          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">AMPK Activity</div>
              <div className="text-lg font-bold text-amber-300">
                {evaluation.sensors.ampkActivity}%
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">mTORC1 Activity</div>
              <div className="text-lg font-bold text-sky-300">
                {evaluation.sensors.mtorC1Activity}%
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">SIRT1 (NAD+/NADH)</div>
              <div className="text-lg font-bold text-cyan-300">
                {evaluation.sensors.sirt1NadRatio}%
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">HIF-1α / ΔΨm</div>
              <div className="text-xs font-bold text-emerald-300 mt-1">
                {evaluation.sensors.hif1AlphaStabilized
                  ? "HIF-1α STABILIZED"
                  : "HIF-1α NORMOXIC"}{" "}
                · {evaluation.sensors.deltaPsiStatus}
              </div>
            </div>
          </div>
        </div>

        {/* Stage 2: Adaptation */}
        <div className="bg-slate-900/80 border border-cyan-500/30 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
            <BatteryCharging className="w-4 h-4" /> 2. การปรับตัวทางเมแทบอลิซึม (Adaptation)
          </h3>
          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">METABOLIC_MODE</div>
              <div className="text-xs font-bold text-cyan-300 mt-1">
                {evaluation.adaptation.metabolicMode}
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">MITO_DYNAMICS</div>
              <div className="text-xs font-bold text-emerald-300 mt-1">
                {evaluation.adaptation.mitoDynamics}
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">PGC-1α Biogenesis</div>
              <div className="text-lg font-bold text-teal-300">
                {evaluation.adaptation.pgc1AlphaBiogenesis}%
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
              <div className="text-slate-400">Glycolytic Boost</div>
              <div className="text-lg font-bold text-amber-300">
                +{evaluation.adaptation.glycolyticFluxBoostPct}%
              </div>
            </div>
          </div>
        </div>

        {/* Stage 3: Protection */}
        <div className="bg-slate-900/80 border border-emerald-500/30 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
            <HeartPulse className="w-4 h-4" /> 3. การปกป้องตัวเอง (Protection &amp; QC)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400">MDV Budding</div>
              <div
                className={
                  evaluation.protection.mdvBuddingActive
                    ? "text-emerald-300 font-bold"
                    : "text-slate-500"
                }
              >
                {evaluation.protection.mdvBuddingActive ? "ACTIVE" : "IDLE"}
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400">PINK1/Parkin Mitophagy</div>
              <div
                className={
                  evaluation.protection.mitophagyPink1Parkin
                    ? "text-amber-300 font-bold"
                    : "text-slate-500"
                }
              >
                {evaluation.protection.mitophagyPink1Parkin ? "ACTIVE" : "IDLE"}
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400">NRF2 Antioxidant</div>
              <div className="text-cyan-300 font-bold">
                {evaluation.protection.nrf2AntioxidantScore}%
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400">UPRmt Repair</div>
              <div
                className={
                  evaluation.protection.uprMtActive
                    ? "text-emerald-300 font-bold"
                    : "text-slate-500"
                }
              >
                {evaluation.protection.uprMtActive ? "ACTIVE" : "IDLE"}
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 sm:col-span-2">
              <div className="text-slate-400">Cell Cycle Arrest</div>
              <div
                className={
                  evaluation.protection.cellCycleArrested
                    ? "text-amber-300 font-bold"
                    : "text-slate-500"
                }
              >
                {evaluation.protection.cellCycleArrested
                  ? "PAUSED FOR REPAIR"
                  : "PROLIFERATING"}
              </div>
            </div>
          </div>
        </div>

        {/* Stage 4: Cell Fate / Death Decision */}
        <div className="bg-slate-900/80 border border-rose-500/30 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-rose-300 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" /> 4. การตัดสินใจชะตาเซลล์ (Cell Fate)
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${getOutcomeBadgeClasses(
                evaluation.outcome.state
              )}`}
            >
              {evaluation.outcome.state}
            </span>
          </div>

          <p className="text-xs text-slate-200 bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            {evaluation.outcome.summaryTh}
          </p>

          <div className="grid grid-cols-3 gap-2 text-xs font-mono">
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400">ATP ≥ 25% (Apoptosis)</div>
              <div className="text-slate-100 font-bold">
                {evaluation.outcome.atpSufficientForApoptosis ? "YES" : "NO (LOW)"}
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400">Severity</div>
              <div className="text-amber-300 font-bold">
                {evaluation.outcome.severityScore}%
              </div>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
              <div className="text-slate-400">Survival Est.</div>
              <div className="text-emerald-300 font-bold">
                {evaluation.outcome.survivalProbabilityPct}%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {evaluation.outcome.activePathways.map((pw) => (
              <span
                key={pw}
                className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-950 border border-slate-700 text-slate-300"
              >
                {pw}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Trajectory + Append-Only SHA-256 Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
            เส้นทางความเปลี่ยนแปลง (10-Step Stress Trajectory: {selectedScenario})
          </h3>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="flex items-end gap-2 h-32">
              {trajectory.map((pt) => (
                <div
                  key={pt.step}
                  title={`Step ${pt.step}: ATP=${pt.atpLevel}%, AMPK=${pt.ampkActivity}%, ROS=${pt.rosLoad}% (${pt.outcome})`}
                  className="flex-1 flex items-end gap-0.5 h-full"
                >
                  <div
                    style={{ height: `${pt.atpLevel}%` }}
                    className="flex-1 bg-emerald-400/80 rounded-t"
                  />
                  <div
                    style={{ height: `${pt.ampkActivity}%` }}
                    className="flex-1 bg-amber-400/80 rounded-t"
                  />
                  <div
                    style={{ height: `${pt.rosLoad}%` }}
                    className="flex-1 bg-rose-400/80 rounded-t"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-2">
              <span>Step 0 (Homeostasis)</span>
              <span>Green=ATP · Amber=AMPK · Rose=ROS</span>
              <span>Step 9</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
              Append-Only SHA-256 Response Ledger ({verify.totalEntries} entries)
            </h3>
            <span className="text-xs font-mono text-emerald-300">
              CHAIN={verify.valid ? "VALID" : "INVALID"}
            </span>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {ledger.map((item) => (
              <div
                key={item.seq}
                className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 text-xs font-mono space-y-1"
              >
                <div className="flex items-center justify-between text-teal-300">
                  <span>
                    #{item.seq} [{item.category}] {item.outcome}
                  </span>
                  <span className="text-slate-500">
                    {item.recordedAtUtc.slice(0, 19)}Z
                  </span>
                </div>
                <div className="text-slate-200">{item.summary}</div>
                <div className="text-[10px] text-slate-500 break-all">
                  SHA-256: {item.hash}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
