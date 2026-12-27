import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Copy,
  GitFork,
  Grid,
  Package,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  StepForward,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendSyntheticLineageEntry,
  applyDrugToSystem,
  copySyntheticVesicle,
  createSyntheticCancerSystem,
  createSyntheticVesicle,
  DEFAULT_SYNTHETIC_CONFIG,
  loadPersistedSyntheticLineageBundle,
  loadSystemIntoVesicle,
  releaseSyntheticVesicle,
  removeDrugFromSystem,
  runAllSyntheticLineageSelfTests,
  runReferenceThreePhaseProtocol,
  savePersistedSyntheticLineageBundle,
  stepSyntheticCancerSystem,
  summarizeSyntheticCancerSystem,
  summarizeSyntheticLineageForExport,
  SYNTHETIC_SIM_GOVERNANCE,
  SyntheticCancerSystemState,
  SyntheticLineageExportSummary,
  SyntheticLineageLedgerEntry,
  SyntheticVesicleSnapshot,
  verifySyntheticLineageLedger,
} from "../utils/syntheticLineageSim";

interface SyntheticLineageSimViewProps {
  onSummaryChange?: (summary: SyntheticLineageExportSummary) => void;
  onEmitSyntheticFrame?: (
    system: SyntheticCancerSystemState,
    ledger: SyntheticLineageLedgerEntry[]
  ) => void;
  onTriggerKhandhaIntake?: (
    ledger: SyntheticLineageLedgerEntry[],
    label: string
  ) => void;
}

const LINEAGE_COLORS = [
  "#38bdf8",
  "#34d399",
  "#a78bfa",
  "#f472b6",
  "#fbbf24",
  "#fb7185",
  "#2dd4bf",
  "#818cf8",
  "#f97316",
  "#a3e635",
];

function getLineageColor(lineageId: number): string {
  return LINEAGE_COLORS[(Math.max(1, lineageId) - 1) % LINEAGE_COLORS.length];
}

export const SyntheticLineageSimView: React.FC<
  SyntheticLineageSimViewProps
> = ({ onSummaryChange, onEmitSyntheticFrame, onTriggerKhandhaIntake }) => {
  const [seedInput, setSeedInput] = useState<number>(12);
  const [systemState, setSystemState] = useState<SyntheticCancerSystemState>(
    () => runReferenceThreePhaseProtocol(12).finalState
  );
  const [vesicle, setVesicle] = useState<SyntheticVesicleSnapshot>(
    () => runReferenceThreePhaseProtocol(12).vesicle
  );
  const [phaseSnapshots, setPhaseSnapshots] = useState(() => {
    const p = runReferenceThreePhaseProtocol(12);
    return {
      phase1: p.phase1Growth,
      phase2: p.phase2DrugSelection,
      phase3: p.phase3Recovery,
    };
  });
  const [ledger, setLedger] = useState<SyntheticLineageLedgerEntry[]>(
    () => loadPersistedSyntheticLineageBundle().ledger
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllSyntheticLineageSelfTests()
  );
  const [copiedCloneCount, setCopiedCloneCount] = useState<number>(0);

  const sysSummary = useMemo(
    () => summarizeSyntheticCancerSystem(systemState),
    [systemState]
  );
  const verify = useMemo(() => verifySyntheticLineageLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeSyntheticLineageForExport(systemState, vesicle, ledger),
    [systemState, vesicle, ledger]
  );

  useEffect(() => {
    savePersistedSyntheticLineageBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  const handleRunSelfTests = () => {
    const res = runAllSyntheticLineageSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(
        `Synthetic Lineage Self-Tests Passed (${res.passedCount}/${res.totalChecks})`
      );
    } else {
      toast.error(
        `Synthetic Lineage Self-Tests Failed (${res.passedCount}/${res.totalChecks})`
      );
    }
  };

  const handleRunThreePhase = () => {
    const safeSeed = Number.isFinite(seedInput) ? Math.floor(seedInput) : 42;
    const p = runReferenceThreePhaseProtocol(safeSeed);
    setSystemState(p.finalState);
    setVesicle(p.vesicle);
    setPhaseSnapshots({
      phase1: p.phase1Growth,
      phase2: p.phase2DrugSelection,
      phase3: p.phase3Recovery,
    });
    const res = appendSyntheticLineageEntry(ledger, {
      category: "PHASE_PROTOCOL",
      dedupKey: `SYNTH_LINEAGE:3PHASE:SEED_${safeSeed}_GEN_${p.phase3Recovery.generation}`,
      summary: `3-phase protocol (seed=${safeSeed}): cells=${p.phase3Recovery.totalCells}, lineages=${p.phase3Recovery.uniqueLineages}, avgRes=${p.phase3Recovery.avgResistance}, crispr=${p.phase3Recovery.crisprMutants}`,
    });
    if (res.appended) setLedger(res.ledger);
    toast.success(`Executed 3-Phase Protocol (Seed=${safeSeed})`, {
      description: `Gen=${p.phase3Recovery.generation} · Cells=${p.phase3Recovery.totalCells} · Lineages=${p.phase3Recovery.uniqueLineages}`,
    });
  };

  const handleReset = () => {
    const safeSeed = Number.isFinite(seedInput) ? Math.floor(seedInput) : 42;
    const fresh = createSyntheticCancerSystem(
      { ...DEFAULT_SYNTHETIC_CONFIG, seed: safeSeed },
      1
    );
    setSystemState(fresh);
    setVesicle(createSyntheticVesicle(32));
    toast.info(`Reset Simulation (Gen 0, Seed=${safeSeed})`);
  };

  const handleStepOnce = () => {
    const res = stepSyntheticCancerSystem(systemState);
    setSystemState(res.state);
    if (!res.stepped) {
      toast.warning(
        `Halted at max_cells=${systemState.config.maxCells} cap`
      );
    }
  };

  const handleApplyDrug = () => {
    setSystemState((prev) => applyDrugToSystem(prev, 1.3));
    toast.info("Applied Selective Pressure (drug=1.30)");
  };

  const handleRemoveDrug = () => {
    setSystemState((prev) => removeDrugFromSystem(prev));
    toast.info("Removed Selective Pressure (drug=0.00)");
  };

  const handleLoadVesicle = () => {
    const loaded = loadSystemIntoVesicle(
      vesicle,
      systemState,
      "NEBULA Synthetic Cancer System + Drug Resistance + CRISPR-inspired mutations"
    );
    setVesicle(loaded);
    const res = appendSyntheticLineageEntry(ledger, {
      category: "VESICLE_PACK",
      dedupKey: `VESICLE_PACK:${loaded.metadata?.snapshotSha256.slice(0, 16)}`,
      summary: `Packed SyntheticVesicle gen=${loaded.metadata?.generation}, cells=${loaded.metadata?.totalCells}, cargo=${loaded.cargoCells.length}, sha256=${loaded.metadata?.snapshotSha256.slice(0, 16)}`,
    });
    if (res.appended) setLedger(res.ledger);
    toast.success("Loaded System Snapshot into SyntheticVesicle", {
      description: `Cargo=${loaded.cargoCells.length}/${loaded.capacity} · SHA256=${loaded.metadata?.snapshotSha256.slice(0, 12)}...`,
    });
  };

  const handleCopyVesicle = () => {
    const clone = copySyntheticVesicle(vesicle);
    setCopiedCloneCount((c) => c + 1);
    toast.success("Cloned SyntheticVesicle (copy_self)", {
      description: `Deep clone isolated · Cargo=${clone.cargoCells.length}`,
    });
  };

  const handleReleaseVesicle = () => {
    const rel = releaseSyntheticVesicle(vesicle);
    setVesicle(rel.clearedVesicle);
    const res = appendSyntheticLineageEntry(ledger, {
      category: "VESICLE_RELEASE",
      dedupKey: `VESICLE_RELEASE:GEN_${rel.metadata?.generation ?? 0}_${ledger.length}`,
      summary: `Released ${rel.releasedCells.length} cargo cells & cleared SyntheticVesicle payload.`,
    });
    if (res.appended) setLedger(res.ledger);
    toast.info("Released SyntheticVesicle Cargo", {
      description: `Extracted ${rel.releasedCells.length} cells; cargo buffer cleared.`,
    });
  };

  const lineageEntries = useMemo(
    () =>
      Object.entries(systemState.lineageTree)
        .map(([id, parent]) => ({
          lineageId: Number(id),
          parentLineageId: parent,
          count: systemState.cells.filter((c) => c.lineageId === Number(id))
            .length,
        }))
        .sort((a, b) => a.lineageId - b.lineageId),
    [systemState]
  );

  const cellSizePx = 14;
  const gridDimPx = systemState.config.gridSize * cellSizePx;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-fuchsia-500/40 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/40">
                {SYNTHETIC_SIM_GOVERNANCE.moduleId}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                MODE={SYNTHETIC_SIM_GOVERNANCE.mode}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                MASTER_TIME_CELL={SYNTHETIC_SIM_GOVERNANCE.masterTimeCellCount}{" "}
                (INVARIANT)
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40">
                BIOLOGICAL_ACTION=DISABLED · WET_LAB=DISABLED
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              Synthetic Cellular Lineage, Resistance &amp; Vesicle Snapshot Sim
            </h2>
            <p className="text-sm text-slate-400 mt-1 font-mono">
              grid={systemState.config.gridSize}×{systemState.config.gridSize} ·
              max_cells={systemState.config.maxCells} · mut=
              {systemState.config.mutationRate} · res_mut=
              {systemState.config.resistanceMutationRate} · crispr_mut=
              {systemState.config.crisprMutationRate}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-fuchsia-500/20 hover:bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              Run {selfTestReport.passedCount}/{selfTestReport.totalChecks}{" "}
              Self-Tests
            </button>
            <button
              onClick={() => onEmitSyntheticFrame?.(systemState, ledger)}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <Radio className="w-4 h-4" />
              Emit S.E.33 Frame
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  ledger,
                  `GEN_${sysSummary.generation}_CELLS_${sysSummary.totalCells}`
                )
              }
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Khandha Intake
            </button>
          </div>
        </div>

        {/* Self-Tests Strip */}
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

      {/* Controls & KPI Grid */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
              SEED:
              <input
                type="number"
                value={seedInput}
                onChange={(e) => setSeedInput(Number(e.target.value))}
                className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 font-mono"
              />
            </label>
            <button
              onClick={handleRunThreePhase}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-fuchsia-500/25 hover:bg-fuchsia-500/35 text-fuchsia-200 border border-fuchsia-400/50 cursor-pointer flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> Run 3-Phase Protocol (12→12→6)
            </button>
            <button
              onClick={handleStepOnce}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 cursor-pointer flex items-center gap-1.5"
            >
              <StepForward className="w-3.5 h-3.5" /> Step +1 Gen
            </button>
            <button
              onClick={handleApplyDrug}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 cursor-pointer"
            >
              Apply Drug (1.3)
            </button>
            <button
              onClick={handleRemoveDrug}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
            >
              Remove Drug (0.0)
            </button>
            <button
              onClick={handleReset}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
          <div className="text-xs font-mono text-slate-400">
            Master Time Cell COUNT={" "}
            <span className="text-emerald-300 font-bold">1</span> (Separated
            from Synthetic Grid)
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs font-mono">
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">GENERATION</div>
            <div className="text-lg font-bold text-sky-300">
              {sysSummary.generation}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">TOTAL_CELLS</div>
            <div className="text-lg font-bold text-fuchsia-300">
              {sysSummary.totalCells}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">LINEAGES</div>
            <div className="text-lg font-bold text-emerald-300">
              {sysSummary.uniqueLineages}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">DRUG_CONC</div>
            <div className="text-lg font-bold text-amber-300">
              {sysSummary.drugConcentration.toFixed(2)}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">AVG_RESIST</div>
            <div className="text-lg font-bold text-cyan-300">
              {sysSummary.avgResistance.toFixed(3)}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">MAX_RESIST</div>
            <div className="text-lg font-bold text-rose-300">
              {sysSummary.maxResistance.toFixed(3)}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">RESIST (≥0.5)</div>
            <div className="text-lg font-bold text-orange-300">
              {sysSummary.resistantCells}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">CRISPR_TRAIT</div>
            <div className="text-lg font-bold text-pink-300">
              {sysSummary.crisprMutants}
            </div>
          </div>
        </div>

        {/* 3-Phase Reference Snapshot Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
          <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
            <div className="text-cyan-300 font-bold">
              Phase 1 — Growth (No Drug, 12 steps)
            </div>
            <div className="text-slate-300 mt-1">
              Cells={phaseSnapshots.phase1.totalCells} · Lineages=
              {phaseSnapshots.phase1.uniqueLineages} · AvgRes=
              {phaseSnapshots.phase1.avgResistance}
            </div>
          </div>
          <div className="bg-slate-950/70 border border-amber-500/30 rounded-lg p-3">
            <div className="text-amber-300 font-bold">
              Phase 2 — Drug Selective Pressure (1.3, 12 steps)
            </div>
            <div className="text-slate-300 mt-1">
              Cells={phaseSnapshots.phase2.totalCells} · Resistant=
              {phaseSnapshots.phase2.resistantCells} · AvgRes=
              {phaseSnapshots.phase2.avgResistance}
            </div>
          </div>
          <div className="bg-slate-950/70 border border-emerald-500/30 rounded-lg p-3">
            <div className="text-emerald-300 font-bold">
              Phase 3 — Post-Drug Recovery (0.0, 6 steps)
            </div>
            <div className="text-slate-300 mt-1">
              Cells={phaseSnapshots.phase3.totalCells} · Lineages=
              {phaseSnapshots.phase3.uniqueLineages} · CRISPR=
              {phaseSnapshots.phase3.crisprMutants}
            </div>
          </div>
        </div>
      </div>

      {/* Spatial 2D Grid + Muller History & Lineage Tree */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-fuchsia-300 flex items-center gap-2">
              <Grid className="w-4 h-4" /> 2D Spatial Grid (
              {systemState.config.gridSize}×{systemState.config.gridSize})
            </h3>
            <span className="text-xs font-mono text-slate-400">
              White ring = CRISPR-inspired high-resistance trait
            </span>
          </div>

          <div className="flex justify-center bg-slate-950/90 border border-slate-800 rounded-xl p-4 overflow-auto">
            <svg
              width={gridDimPx}
              height={gridDimPx}
              viewBox={`0 0 ${gridDimPx} ${gridDimPx}`}
              className="border border-slate-800 bg-slate-950 rounded"
            >
              {systemState.cells.map((cell) => {
                const cx = cell.pos[0] * cellSizePx + cellSizePx / 2;
                const cy = cell.pos[1] * cellSizePx + cellSizePx / 2;
                const fill = getLineageColor(cell.lineageId);
                return (
                  <g key={cell.cellId}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={cell.resistance >= 0.5 ? 5.2 : 4.2}
                      fill={fill}
                      stroke={cell.isCrisprMutant ? "#ffffff" : "none"}
                      strokeWidth={cell.isCrisprMutant ? 1.5 : 0}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Muller History + Phylogenetic Tree */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
            <Activity className="w-4 h-4" /> Muller Resistance Trajectory (
            {systemState.history.length} points)
          </h3>

          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3">
            <div className="flex items-end gap-1 h-28">
              {systemState.history.map((pt) => {
                const cellPct = Math.min(
                  100,
                  Math.round((pt.totalCells / systemState.config.maxCells) * 100)
                );
                const resPct = Math.round(pt.resistantFraction * 100);
                return (
                  <div
                    key={pt.generation}
                    title={`Gen ${pt.generation}: cells=${pt.totalCells}, resistant=${resPct}%, drug=${pt.drug}`}
                    className="flex-1 flex flex-col justify-end h-full bg-slate-900/80 rounded-t overflow-hidden relative"
                  >
                    <div
                      style={{ height: `${cellPct}%` }}
                      className="w-full bg-sky-500/40 relative"
                    >
                      <div
                        style={{ height: `${resPct}%` }}
                        className="w-full bg-amber-400/80 absolute bottom-0"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-2">
              <span>Gen 0</span>
              <span>Blue = Total Cells | Amber = Resistant Fraction</span>
              <span>Gen {sysSummary.generation}</span>
            </div>
          </div>

          <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <GitFork className="w-3.5 h-3.5" /> Phylogenetic Lineage Tree (
            {lineageEntries.length} Lineages)
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto pr-1 text-xs font-mono">
            {lineageEntries.map((lin) => (
              <div
                key={lin.lineageId}
                className="bg-slate-950/80 border border-slate-800 rounded px-2.5 py-1.5 flex items-center justify-between"
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: getLineageColor(lin.lineageId) }}
                  />
                  L{lin.lineageId} ←{" "}
                  {lin.parentLineageId === null
                    ? "ROOT"
                    : `L${lin.parentLineageId}`}
                </span>
                <span className="text-slate-400">n={lin.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SyntheticVesicle Snapshot Packager & Append-Only Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
              <Package className="w-4 h-4" /> SyntheticVesicle Container
              (Capacity={vesicle.capacity})
            </h3>
            <span className="text-xs font-mono text-slate-400">
              Clones created: {copiedCloneCount}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleLoadVesicle}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 cursor-pointer"
            >
              load_system()
            </button>
            <button
              onClick={handleCopyVesicle}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 cursor-pointer flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" /> copy_self()
            </button>
            <button
              onClick={handleReleaseVesicle}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 cursor-pointer"
            >
              release()
            </button>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs font-mono space-y-1.5">
            <div className="text-slate-300">
              <span className="text-slate-500">TEXT_PAYLOAD:</span>{" "}
              {vesicle.textPayload || "(empty)"}
            </div>
            <div className="text-slate-300">
              <span className="text-slate-500">CARGO_CELLS:</span>{" "}
              {vesicle.cargoCells.length} / {vesicle.capacity}
            </div>
            {vesicle.metadata ? (
              <>
                <div className="text-emerald-300">
                  gen={vesicle.metadata.generation} · total_cells=
                  {vesicle.metadata.totalCells} · lineages=
                  {vesicle.metadata.uniqueLineages} · drug_active=
                  {String(vesicle.metadata.drugActive).toUpperCase()} ·
                  avg_resistance={vesicle.metadata.avgResistance}
                </div>
                <div className="text-[11px] text-slate-400 break-all">
                  SHA-256: {vesicle.metadata.snapshotSha256}
                </div>
              </>
            ) : (
              <div className="text-slate-500">No metadata loaded yet.</div>
            )}
          </div>
        </div>

        {/* Append-Only Ledger */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300">
              Append-Only SHA-256 Simulation Ledger ({verify.totalEntries}{" "}
              entries)
            </h3>
            <span className="text-xs font-mono text-emerald-300">
              CHAIN={verify.valid ? "VALID" : "INVALID"}
            </span>
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {ledger.map((item) => (
              <div
                key={item.seq}
                className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 text-xs font-mono space-y-1"
              >
                <div className="flex items-center justify-between text-fuchsia-300">
                  <span>
                    #{item.seq} [{item.category}] {item.dedupKey}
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
