import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Brain,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FlaskConical,
  Lock,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import {
  appendVesicleLedgerEntry,
  DEFAULT_VESICLE_CAPSULE_TEXT,
  DEFAULT_VESICLE_KAIABC_PARAMS,
  loadVesicleLedger,
  parseVesicleCapsuleBlock,
  runAllVesicleSelfTests,
  saveVesicleLedger,
  simulateVesicleKaiAbc,
  validatePrimaryReference,
  verifyVesicleLedger,
  VESICLE_CAPSULE_SPEC,
  VESICLE_EPISTEMIC_GATES,
  VesicleExportSummary,
  VesicleKaiAbcParams,
  VesicleKaiAbcSimResult,
  VesicleLedgerEntry,
} from "../utils/vesicleCellTimeEcho";

interface VesicleCellTimeEchoViewProps {
  onSummaryChange?: (summary: VesicleExportSummary) => void;
  onEmitVesicleFrame?: (
    ledger: VesicleLedgerEntry[],
    sim: VesicleKaiAbcSimResult
  ) => void;
  onTriggerKhandhaIntake?: (
    ledger: VesicleLedgerEntry[],
    capsuleId: string
  ) => void;
}

export const VesicleCellTimeEchoView: React.FC<VesicleCellTimeEchoViewProps> = ({
  onSummaryChange,
  onEmitVesicleFrame,
  onTriggerKhandhaIntake,
}) => {
  const [params, setParams] = useState<VesicleKaiAbcParams>(DEFAULT_VESICLE_KAIABC_PARAMS);
  const [referenceInput, setReferenceInput] = useState<string>("");
  const [evClaimAttempt, setEvClaimAttempt] = useState<
    "UNKNOWN_HOLD" | "CLAIM_COMPLETE_EV_TRANSFER"
  >("UNKNOWN_HOLD");
  const [capsuleText, setCapsuleText] = useState<string>(DEFAULT_VESICLE_CAPSULE_TEXT);
  const [ledger, setLedger] = useState<VesicleLedgerEntry[]>(() => loadVesicleLedger());
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllVesicleSelfTests
  > | null>(null);

  const simResult = useMemo(() => simulateVesicleKaiAbc(params), [params]);
  const refValidation = useMemo(
    () => validatePrimaryReference(referenceInput, evClaimAttempt),
    [referenceInput, evClaimAttempt]
  );
  const parsedCapsule = useMemo(() => parseVesicleCapsuleBlock(capsuleText), [capsuleText]);
  const ledgerCheck = useMemo(() => verifyVesicleLedger(ledger), [ledger]);

  const exportSummary: VesicleExportSummary = useMemo(() => {
    const head = ledger[ledger.length - 1];
    return {
      capsuleId: VESICLE_CAPSULE_SPEC.capsuleId,
      totalEntries: ledger.length,
      effectivePeriodHours: simResult.effectivePeriodHours,
      phaseDegrees: simResult.phaseDegrees,
      sustainedAmplitude: simResult.sustainedAmplitude,
      evTransferOfCompleteClock: "UNKNOWN",
      syntheticGuvClock: "SUPPORTED",
      wetLab: "NOT_EXECUTED",
      headHash: head?.entryHash ?? "GENESIS",
      valid: ledgerCheck.valid,
    };
  }, [ledger, ledgerCheck.valid, simResult]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveVesicleLedger(ledger);
  }, [ledger]);

  const handleRunSelfTest = () => {
    const report = runAllVesicleSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(`Vesicle Cell Time Echo Self-Test: ${report.passedCount}/${report.totalChecks} PASS`);
    } else {
      toast.error(`Self-Test Failed (${report.passedCount}/${report.totalChecks})`);
    }
  };

  const handleAppendEcho = () => {
    if (!parsedCapsule.valid) {
      toast.error(`FAIL-CLOSED HOLD: ${parsedCapsule.reason ?? "INVALID_CAPSULE"}`);
      return;
    }
    const nextLedger = appendVesicleLedgerEntry(
      ledger,
      referenceInput || "NO_CITATION_PROVIDED_HOLD",
      refValidation,
      simResult
    );
    setLedger(nextLedger);
    const head = nextLedger[nextLedger.length - 1];
    toast.success(`Appended Vesicle Time Echo SEQ #${head.seq}`, {
      description: `Gate: ${head.referenceGate} · ${head.timestampBangkok}`,
    });
  };

  const handleDownloadPortableCapsule = () => {
    try {
      const payload = {
        spec: VESICLE_CAPSULE_SPEC,
        simulation: {
          effectivePeriodHours: simResult.effectivePeriodHours,
          phaseDegrees: simResult.phaseDegrees,
          sustainedAmplitude: simResult.sustainedAmplitude,
          q10StabilityIndex: simResult.q10StabilityIndex,
          cargoMetadata: simResult.cargoMetadata,
          wetLabExecuted: simResult.wetLabExecuted,
          clinicalValidationEstablished: simResult.clinicalValidationEstablished,
        },
        referenceValidation: refValidation,
        ledgerIntegrity: ledgerCheck,
        ledgerHead: ledger[ledger.length - 1],
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "nebula_n001_vesicle_cell_time_echo.capsule.json";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success("Downloaded Portable Vesicle Capsule JSON");
    } catch (error) {
      toast.error("Capsule Export Failed", {
        description: error instanceof Error ? error.message : "Unknown export error",
      });
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header & Canonical Identity */}
      <section className="bg-slate-900/90 border border-cyan-500/35 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300">
                <FlaskConical className="w-5 h-5" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-cyan-200 tracking-tight">
                {VESICLE_CAPSULE_SPEC.capsuleId}
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                SYNTHETIC_GUV_CLOCK=SUPPORTED
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/40">
                DIGITAL_PORTABLE_CAPSULE=CREATED
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/40">
                EV_TRANSFER_OF_COMPLETE_CLOCK=UNKNOWN (HOLD)
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">
                WET_LAB=NOT_EXECUTED
              </span>
            </div>
            <p className="text-slate-400 text-[11px] max-w-4xl">
              PROJECT=<strong className="text-slate-200">{VESICLE_CAPSULE_SPEC.project}</strong> · BRANCH=
              <span className="text-cyan-300">{VESICLE_CAPSULE_SPEC.branch}</span> · TIMEZONE=
              <span className="text-emerald-300">{VESICLE_CAPSULE_SPEC.timezone}</span> · CORE=
              <span className="text-slate-200">{VESICLE_CAPSULE_SPEC.core}</span> · CONTAINER=
              <span className="text-slate-200">{VESICLE_CAPSULE_SPEC.container}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTest}
              className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/50 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Play className="w-3.5 h-3.5" />
              Run Self-Test (7/7)
            </button>
            <button
              type="button"
              onClick={() => onEmitVesicleFrame?.(ledger, simResult)}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Radio className="w-3.5 h-3.5" />
              Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() => onTriggerKhandhaIntake?.(ledger, VESICLE_CAPSULE_SPEC.capsuleId)}
              className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Brain className="w-3.5 h-3.5" />
              Log Khandha Intake
            </button>
            <button
              type="button"
              onClick={handleDownloadPortableCapsule}
              className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5 text-cyan-300" />
              Download Capsule JSON
            </button>
          </div>
        </div>

        {/* Self-Test Verification Grid */}
        {selfTestReport && (
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300">
                SELF-TEST VERIFICATION: {selfTestReport.passedCount}/{selfTestReport.totalChecks} PASSED
              </span>
              <span className="text-[10px] text-slate-400">
                CLINICAL_VALIDATION=NOT_ESTABLISHED · WET_LAB=NOT_EXECUTED
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
              {selfTestReport.checks.map((c) => (
                <div
                  key={c.id}
                  className={`p-2 rounded-lg border text-[11px] ${
                    c.status === "PASS"
                      ? "bg-emerald-950/30 border-emerald-500/30 text-emerald-200"
                      : "bg-rose-950/30 border-rose-500/40 text-rose-200"
                  }`}
                >
                  <div className="font-bold flex justify-between gap-2">
                    <span>
                      #{c.id} {c.name}
                    </span>
                    <span>{c.status}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{c.detail}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Epistemic Boundaries Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {VESICLE_EPISTEMIC_GATES.map((gate) => (
          <div
            key={gate.id}
            className={`rounded-2xl p-4 border space-y-1.5 ${
              gate.status === "UNKNOWN_HOLD"
                ? "bg-rose-950/25 border-rose-500/40"
                : gate.status === "NOT_EXECUTED" || gate.status === "NOT_ESTABLISHED"
                  ? "bg-amber-950/20 border-amber-500/35"
                  : "bg-slate-900/90 border-emerald-500/30"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-100 text-[11px]">{gate.label}</span>
              {gate.status === "UNKNOWN_HOLD" ? (
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed">{gate.note}</p>
          </div>
        ))}
      </section>

      {/* KaiABC Synthetic GUV Oscillator Simulation & Cargo Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                1. KaiABC GUV Parameters &amp; Cargo Spec
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setParams(DEFAULT_VESICLE_KAIABC_PARAMS)}
              className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 flex items-center gap-1 cursor-pointer text-[11px]"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-950/80 border border-slate-800 rounded-xl p-3.5">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Period (h)</span>
                <span className="text-cyan-300 font-bold">{params.periodHours.toFixed(1)} h</span>
              </div>
              <input
                type="range"
                min={20}
                max={28}
                step={0.2}
                value={params.periodHours}
                onChange={(e) => setParams((p) => ({ ...p, periodHours: Number(e.target.value) }))}
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Phase Offset (h)</span>
                <span className="text-cyan-300 font-bold">
                  {params.phaseOffsetHours.toFixed(1)} h
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                step={0.5}
                value={params.phaseOffsetHours}
                onChange={(e) =>
                  setParams((p) => ({ ...p, phaseOffsetHours: Number(e.target.value) }))
                }
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Amplitude</span>
                <span className="text-emerald-300 font-bold">{params.amplitude.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.0}
                step={0.02}
                value={params.amplitude}
                onChange={(e) => setParams((p) => ({ ...p, amplitude: Number(e.target.value) }))}
                className="w-full accent-emerald-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">GUV Diameter (µm)</span>
                <span className="text-indigo-300 font-bold">
                  {params.guvDiameterUm.toFixed(1)} µm
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={40}
                step={1}
                value={params.guvDiameterUm}
                onChange={(e) => setParams((p) => ({ ...p, guvDiameterUm: Number(e.target.value) }))}
                className="w-full accent-indigo-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Temperature (°C)</span>
                <span className="text-amber-300 font-bold">{params.temperatureC.toFixed(1)} °C</span>
              </div>
              <input
                type="range"
                min={24}
                max={38}
                step={0.5}
                value={params.temperatureC}
                onChange={(e) => setParams((p) => ({ ...p, temperatureC: Number(e.target.value) }))}
                className="w-full accent-amber-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">ATP Pool (mM)</span>
                <span className="text-emerald-300 font-bold">{params.atpPoolMm.toFixed(1)} mM</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={5.0}
                step={0.1}
                value={params.atpPoolMm}
                onChange={(e) => setParams((p) => ({ ...p, atpPoolMm: Number(e.target.value) }))}
                className="w-full accent-emerald-400"
              />
            </label>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1.5 text-[11px]">
            <div className="font-bold text-cyan-300">
              CARGO={VESICLE_CAPSULE_SPEC.cargo}
            </div>
            <div className="text-slate-300">
              Protein: <span className="text-emerald-300">{simResult.cargoMetadata.proteinStoichiometry}</span>
            </div>
            <div className="text-slate-300">
              Lipid Bilayer: <span className="text-indigo-300">{simResult.cargoMetadata.lipidBilayerSpec}</span>
            </div>
            <div className="text-slate-400">
              GUV Volume: {simResult.cargoMetadata.vesicleVolumeFl} fL · RNA Metadata Tags:{" "}
              {simResult.cargoMetadata.rnaTagCount} · Q10 Stability: {simResult.q10StabilityIndex}
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                2. SIGNAL=PHASE_PERIOD_AMPLITUDE (72h Synthetic GUV Model)
              </h3>
            </div>
            <div className="flex gap-2 text-[10px]">
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-cyan-300">
                T={simResult.effectivePeriodHours}h
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-indigo-300">
                Phase={simResult.phaseDegrees}°
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-emerald-300">
                Amp72h={simResult.sustainedAmplitude}
              </span>
            </div>
          </div>

          <div className="h-64 bg-slate-950/80 border border-slate-800 rounded-xl p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simResult.points}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis dataKey="hour" stroke="#94a3b8" fontSize={10} unit="h" />
                <YAxis stroke="#94a3b8" fontSize={10} domain={[0, 1]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#020617",
                    borderColor: "#334155",
                    fontSize: "11px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Line
                  type="monotone"
                  dataKey="kaiCPhosphoLevel"
                  name="KaiC Phosphorylation (GUV)"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="envelopeAmplitude"
                  name="Envelope Amplitude"
                  stroke="#34d399"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Reference Validation & Capsule Append-Only Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-bold text-indigo-200 uppercase tracking-wider">
                3. REFERENCE=DOI_PMID_PMC &amp; Capsule Intake Gate
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                refValidation.gateDecision === "READY_WITH_CITATION"
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/40"
              }`}
            >
              {refValidation.gateDecision}
            </span>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">
                Primary Literature Identifier (DOI / PMID / PMC)
              </span>
              <input
                type="text"
                value={referenceInput}
                onChange={(e) => setReferenceInput(e.target.value)}
                placeholder="e.g. 10.1126/science.1112223 or PMID:15831759 or PMC1234567"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 outline-none focus:border-cyan-500/60"
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEvClaimAttempt("UNKNOWN_HOLD")}
                className={`px-3 py-1.5 rounded-xl border text-[11px] cursor-pointer ${
                  evClaimAttempt === "UNKNOWN_HOLD"
                    ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-200 font-bold"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                Keep EV_TRANSFER_OF_COMPLETE_CLOCK=UNKNOWN
              </button>
              <button
                type="button"
                onClick={() => setEvClaimAttempt("CLAIM_COMPLETE_EV_TRANSFER")}
                className={`px-3 py-1.5 rounded-xl border text-[11px] cursor-pointer ${
                  evClaimAttempt === "CLAIM_COMPLETE_EV_TRANSFER"
                    ? "bg-rose-500/20 border-rose-500/50 text-rose-200 font-bold"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                Test EV Transfer Overclaim Guard
              </button>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-300">
              <strong>Gate Result ({refValidation.refType}):</strong> {refValidation.reason}
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="text-[11px] text-slate-400">
                  Canonical Capsule Block (LAW=LOVE=ANCHOR | UNKNOWN_SOURCE=HOLD)
                </span>
                <span
                  className={`text-[10px] font-bold ${
                    parsedCapsule.valid ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {parsedCapsule.valid
                    ? `VALID · SHA256:${parsedCapsule.digestSha256.slice(0, 12)}`
                    : `HOLD: ${parsedCapsule.reason}`}
                </span>
              </div>
              <textarea
                rows={5}
                value={capsuleText}
                onChange={(e) => setCapsuleText(e.target.value)}
                className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-[11px] text-cyan-200 outline-none focus:border-indigo-500/60"
              />
            </label>

            <button
              type="button"
              onClick={handleAppendEcho}
              disabled={!parsedCapsule.valid}
              className="w-full py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 disabled:opacity-40 text-cyan-100 border border-cyan-500/50 font-bold flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Database className="w-4 h-4 text-cyan-300" />
              Verify &amp; Append Capsule Echo to SHA-256 Ledger
            </button>
          </div>
        </section>

        <section className="lg:col-span-6 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                4. Append-Only Capsule Echo Ledger (ISO8601 + Asia/Bangkok)
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                ledgerCheck.valid
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  : "bg-rose-500/15 text-rose-300 border-rose-500/40"
              }`}
            >
              <ShieldCheck className="w-3 h-3 inline mr-1" />
              {ledgerCheck.valid ? `VALID (${ledger.length})` : ledgerCheck.reason}
            </span>
          </div>

          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {ledger
              .slice()
              .reverse()
              .map((entry) => (
                <div
                  key={entry.entryId}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1 text-[10px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-cyan-300">
                      SEQ #{entry.seq} · {entry.entryId}
                    </span>
                    <span className="text-emerald-300">{entry.timestampBangkok}</span>
                  </div>
                  <div className="text-slate-300">
                    Ref: <span className="text-amber-300">{entry.reference}</span> · Gate:{" "}
                    <span className="text-indigo-300">{entry.referenceGate}</span>
                  </div>
                  <div className="text-slate-400">
                    Signal: T={entry.signalSummary.periodHours}h · Phase={entry.signalSummary.phaseDegrees}° ·
                    Amp={entry.signalSummary.sustainedAmplitude} · EV_TRANSFER={entry.evTransferStatus} ·
                    WET_LAB={entry.wetLab}
                  </div>
                  <div className="text-slate-500 truncate">
                    SHA-256: {entry.entryHash} (prev: {entry.prevHash.slice(0, 12)})
                  </div>
                </div>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
};
