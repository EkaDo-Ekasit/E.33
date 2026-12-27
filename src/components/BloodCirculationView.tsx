import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Brain,
  CheckCircle2,
  Download,
  HeartPulse,
  Lock,
  Network,
  Play,
  PlusCircle,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendBloodCirculationRecord,
  BLOOD_CIRCULATION_SPEC,
  BLOOD_COMPONENTS,
  BloodCirculationExportSummary,
  BloodCirculationLedgerEntry,
  BloodCirculationLedgerRecord,
  CIRCULATION_LOOPS,
  CLINICAL_MONITORING_MODALITIES,
  evaluateHemodynamicReference,
  HEART_CHAMBERS,
  IMMUNE_INFLAMMATION_NODES,
  IMMUNOHEMATOLOGY_CROSSLINKS,
  loadBloodCirculationLedger,
  NumericOrUnknown,
  OXYGEN_METABOLIC_PATHWAY,
  runAllBloodCirculationSelfTests,
  saveBloodCirculationLedger,
  VASCULAR_SYSTEMS,
  verifyBloodCirculationLedger,
} from "../utils/bloodCirculationReferenceEngine";

interface BloodCirculationViewProps {
  onSummaryChange?: (summary: BloodCirculationExportSummary) => void;
  onEmitCirculationFrame?: (ledger: BloodCirculationLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: BloodCirculationLedgerEntry[],
    moduleName: string
  ) => void;
}

type SubTab =
  | "heart_hemodynamics"
  | "vascular_loops"
  | "blood_oxygen_immune"
  | "monitoring_governance";

export const BloodCirculationView: React.FC<BloodCirculationViewProps> = ({
  onSummaryChange,
  onEmitCirculationFrame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<BloodCirculationLedgerEntry[]>(() =>
    loadBloodCirculationLedger()
  );
  const [subTab, setSubTab] = useState<SubTab>("heart_hemodynamics");
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllBloodCirculationSelfTests
  > | null>(null);

  // [40.1] & [40.6] Interactive Hemodynamic & DO2 simulator state
  const [hrStr, setHrStr] = useState<string>("72");
  const [svStr, setSvStr] = useState<string>("70");
  const [sbpStr, setSbpStr] = useState<string>("120");
  const [dbpStr, setDbpStr] = useState<string>("80");
  const [cvpStr, setCvpStr] = useState<string>("6");
  const [hbStr, setHbStr] = useState<string>("14.0");
  const [spo2Str, setSpo2Str] = useState<string>("98");
  const [dataQualityChecked, setDataQualityChecked] = useState<boolean>(true);
  const [clinicianReviewCompleted, setClinicianReviewCompleted] =
    useState<boolean>(true);

  // [40.9] Append-Only Chain form state
  const [recordId, setRecordId] = useState<string>(
    () => `BCE-${String(loadBloodCirculationLedger().length + 1).padStart(4, "0")}`
  );
  const [subsystem, setSubsystem] = useState<
    BloodCirculationLedgerRecord["subsystem"]
  >("HEMODYNAMIC_ENGINE");
  const [title, setTitle] = useState<string>("");
  const [evidenceSummary, setEvidenceSummary] = useState<string>("");
  const [holdReasons, setHoldReasons] = useState<string[]>([]);

  const parseNum = (val: string): NumericOrUnknown => {
    if (!val.trim() || val.trim().toUpperCase() === "UNKNOWN") return "UNKNOWN";
    const n = Number(val);
    return Number.isFinite(n) ? n : "UNKNOWN";
  };

  const hemoResult = useMemo(
    () =>
      evaluateHemodynamicReference({
        heartRateBpm: parseNum(hrStr),
        strokeVolumeMl: parseNum(svStr),
        sbpMmHg: parseNum(sbpStr),
        dbpMmHg: parseNum(dbpStr),
        cvpMmHg: parseNum(cvpStr),
        hemoglobinGDl: parseNum(hbStr),
        spo2Pct: parseNum(spo2Str),
        dataQualityChecked,
        clinicianReviewCompleted,
      }),
    [
      hrStr,
      svStr,
      sbpStr,
      dbpStr,
      cvpStr,
      hbStr,
      spo2Str,
      dataQualityChecked,
      clinicianReviewCompleted,
    ]
  );

  const ledgerCheck = useMemo(() => verifyBloodCirculationLedger(ledger), [ledger]);

  useEffect(() => {
    saveBloodCirculationLedger(ledger);
    const head = ledger[ledger.length - 1];
    if (head && onSummaryChange) {
      onSummaryChange({
        module: BLOOD_CIRCULATION_SPEC.module,
        masterBoard: BLOOD_CIRCULATION_SPEC.masterBoard,
        parent: BLOOD_CIRCULATION_SPEC.parent,
        moduleStatus: BLOOD_CIRCULATION_SPEC.moduleStatus,
        mode: BLOOD_CIRCULATION_SPEC.mode,
        circulationLoopsCount: CIRCULATION_LOOPS.length,
        monitoringModalitiesCount: CLINICAL_MONITORING_MODALITIES.length,
        totalEntries: ledger.length,
        latestRecordId: head.record.recordId,
        noAutomaticTreatment: true,
        noAutomaticCytokineIntervention: true,
        clinicalValidation: BLOOD_CIRCULATION_SPEC.clinicalValidation,
        productionDeployment: BLOOD_CIRCULATION_SPEC.productionDeployment,
        headHash: head.entryHash,
        valid: ledgerCheck.valid,
      });
    }
  }, [ledger, ledgerCheck.valid, onSummaryChange]);

  const handleAppend = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const rec: BloodCirculationLedgerRecord = {
      recordId,
      cellId: "NS-TC-000001",
      subsystem,
      title,
      evidenceSummary,
      dataQualityChecked,
      clinicianReviewStatus: "REQUIRED_PENDING",
      sourceTimestamp: "2026-12-11T04:49:35-08:00",
      recordedTimestamp: nowIso,
    };
    const res = appendBloodCirculationRecord(ledger, rec);
    if (!res.ok) {
      setHoldReasons(res.holdReasons);
      toast.error("Blood Circulation Governance Guard Blocked Append", {
        description: res.holdReasons[0] ?? "Validation failed",
      });
      return;
    }
    setHoldReasons([]);
    setLedger(res.nextLedger);
    setRecordId(`BCE-${String(res.nextLedger.length + 1).padStart(4, "0")}`);
    setTitle("");
    setEvidenceSummary("");
    toast.success(`Appended ${recordId} to Blood Circulation SHA-256 Chain`);
  };

  const handleRunSelfTests = () => {
    const report = runAllBloodCirculationSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `Blood Circulation Self-Tests: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(`Self-Test Partial: ${report.passedCount}/${report.totalChecks}`);
    }
  };

  const handleExportJson = () => {
    const payload = {
      spec: BLOOD_CIRCULATION_SPEC,
      heartChambers: HEART_CHAMBERS,
      vascularSystems: VASCULAR_SYSTEMS,
      circulationLoops: CIRCULATION_LOOPS,
      bloodComponents: BLOOD_COMPONENTS,
      immunohematologyLinks: IMMUNOHEMATOLOGY_CROSSLINKS,
      oxygenMetabolicPathway: OXYGEN_METABOLIC_PATHWAY,
      immuneNodes: IMMUNE_INFLAMMATION_NODES,
      clinicalMonitoring: CLINICAL_MONITORING_MODALITIES,
      ledger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NS-TC-000001_BLOOD_CIRCULATION_REFERENCE_ENGINE.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Blood Circulation Reference Engine JSON");
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-cyan-500/30 rounded-xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider mb-1">
              <HeartPulse className="w-4 h-4" />
              <span>
                {BLOOD_CIRCULATION_SPEC.masterBoard} · PARENT=
                {BLOOD_CIRCULATION_SPEC.parent} · ENGINE=PULSAR
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              Blood Circulation Reference Engine (Heart · Vascular · Hemodynamics · O₂/Mito · IFN-γ)
            </h2>
            <p className="text-xs font-mono text-slate-400 mt-1">
              MODE={BLOOD_CIRCULATION_SPEC.mode} | MODULE_STATUS=
              {BLOOD_CIRCULATION_SPEC.moduleStatus} | NO_AUTOMATIC_TREATMENT=TRUE |
              CLINICAL_VALIDATION=NOT_COMPLETE | PRODUCTION_DEPLOYMENT=NOT_AUTHORIZED
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run Self-Tests (8/8)
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" /> Export JSON
            </button>
            {onEmitCirculationFrame && (
              <button
                type="button"
                onClick={() => onEmitCirculationFrame(ledger)}
                className="px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" /> Emit S.E.33 Frame
              </button>
            )}
            {onTriggerKhandhaIntake && (
              <button
                type="button"
                onClick={() =>
                  onTriggerKhandhaIntake(ledger, BLOOD_CIRCULATION_SPEC.module)
                }
                className="px-3 py-2 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/40 text-violet-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5" /> Khandha Intake
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px]">
          <span className="px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
            NO_SINGLE_PARAMETER_DIAGNOSIS=TRUE | NO_AUTOMATIC_CYTOKINE_INTERVENTION=TRUE
          </span>
          <span className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">
            PLACENTAL_CIRCULATION=SEPARATE_DOMAIN | SYNTHETIC_TESTS={BLOOD_CIRCULATION_SPEC.syntheticTests}
          </span>
          <span className="px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            LOCAL_TAMPER_EVIDENCE_ONLY ({ledger.length} Entries | Chain:{" "}
            {ledgerCheck.valid ? "VERIFIED" : "TAMPER_DETECTED"})
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-800 pt-4">
          {[
            { id: "heart_hemodynamics" as const, label: "40.1 & 40.6 Heart & Hemodynamic Math", icon: HeartPulse },
            { id: "vascular_loops" as const, label: "40.2 & 40.3 Vascular & 7 Circulation Loops", icon: Network },
            { id: "blood_oxygen_immune" as const, label: "40.4–40.7 Blood, O₂/Mito & IFN-γ Link", icon: Activity },
            { id: "monitoring_governance" as const, label: "40.8–40.9 Monitoring & Append Chain", icon: Lock },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold flex items-center gap-2 cursor-pointer transition ${
                  subTab === tab.id
                    ? "bg-cyan-500/20 text-cyan-200 border border-cyan-500/40"
                    : "bg-slate-950/70 text-slate-400 border border-slate-800 hover:text-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Self-Test Report */}
      {selfTestReport && (
        <div className="bg-slate-900/85 border border-emerald-500/30 rounded-xl p-5">
          <h3 className="text-sm font-mono font-bold text-emerald-300 flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4" />
            BLOOD CIRCULATION ENGINE SELF-TEST ({selfTestReport.passedCount}/
            {selfTestReport.totalChecks} PASS)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {selfTestReport.checks.map((c) => (
              <div
                key={c.id}
                className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono"
              >
                <CheckCircle2
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    c.status === "PASS" ? "text-emerald-400" : "text-rose-400"
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-slate-200 font-semibold">{c.name}</div>
                  <div className="text-slate-400 break-all">{c.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 1: 40.1 & 40.6 Heart Engine + Hemodynamics */}
      {subTab === "heart_hemodynamics" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100">
              [40.1_HEART_ENGINE] Chambers & Cardiac Cycle
            </h3>
            <div className="space-y-2">
              {HEART_CHAMBERS.map((ch) => (
                <div
                  key={ch.id}
                  className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs"
                >
                  <div className="flex justify-between font-mono">
                    <span className="text-cyan-300 font-bold">{ch.id}</span>
                    <span className="text-slate-400">{ch.role}</span>
                  </div>
                  <div className="text-slate-400 mt-1">{ch.summary}</div>
                </div>
              ))}
            </div>
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-300">
              SYSTOLE=REFERENCE | DIASTOLE=REFERENCE | HEART_RATE=MEASUREMENT | STROKE_VOLUME=MEASUREMENT | CARDIAC_OUTPUT=DERIVED
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100">
              [40.6_HEMODYNAMIC_ENGINE] Educational Mapping (Accepts UNKNOWN)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs">
              {[
                { label: "HR (bpm)", val: hrStr, set: setHrStr },
                { label: "SV (mL)", val: svStr, set: setSvStr },
                { label: "SBP (mmHg)", val: sbpStr, set: setSbpStr },
                { label: "DBP (mmHg)", val: dbpStr, set: setDbpStr },
                { label: "CVP (mmHg)", val: cvpStr, set: setCvpStr },
                { label: "Hb (g/dL)", val: hbStr, set: setHbStr },
                { label: "SpO2 (%)", val: spo2Str, set: setSpo2Str },
              ].map((f) => (
                <label key={f.label} className="text-slate-300">
                  {f.label}
                  <input
                    type="text"
                    value={f.val}
                    onChange={(e) => f.set(e.target.value)}
                    placeholder="UNKNOWN"
                    className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  />
                </label>
              ))}
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-mono text-slate-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={dataQualityChecked}
                  onChange={(e) => setDataQualityChecked(e.target.checked)}
                />
                DATA_QUALITY_CHECK
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={clinicianReviewCompleted}
                  onChange={(e) => setClinicianReviewCompleted(e.target.checked)}
                />
                CLINICIAN_REVIEW
              </label>
            </div>

            <div className="p-4 rounded-lg bg-slate-950/90 border border-cyan-500/30 font-mono text-xs space-y-1.5">
              <div className="text-cyan-300 font-bold">
                CO = {hemoResult.cardiacOutputLMin} L/min | MAP ={" "}
                {hemoResult.meanArterialPressureMmHg} mmHg
              </div>
              <div className="text-emerald-300">
                SVR = {hemoResult.systemicVascularResistanceDynSecCm5} dyn·s/cm⁵ | DO₂ ={" "}
                {hemoResult.oxygenDeliveryMlMin} mL O₂/min
              </div>
              <div className="text-amber-300 text-[11px]">
                NO_SINGLE_PARAMETER_DIAGNOSIS=TRUE | NO_AUTOMATIC_TREATMENT=TRUE | CLINICAL_VALIDATION=NOT_COMPLETE
              </div>
              {hemoResult.holdReasons.map((r, i) => (
                <div key={i} className="text-rose-300 text-[11px]">
                  • {r}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: 40.2 Vascular & 40.3 Circulation Loops */}
      {subTab === "vascular_loops" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100">
              [40.2_VASCULAR_ENGINE] 6 Vascular Compartments
            </h3>
            <div className="space-y-2">
              {VASCULAR_SYSTEMS.map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs"
                >
                  <div className="flex justify-between font-mono">
                    <span className="text-cyan-300 font-bold">{v.id}</span>
                    <span className="text-amber-300">{v.status}</span>
                  </div>
                  <div className="text-slate-400 mt-1">{v.note}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100">
              [40.3_CIRCULATION_ENGINE] 7 Circulation Beds
            </h3>
            <div className="space-y-2">
              {CIRCULATION_LOOPS.map((loop) => (
                <div
                  key={loop.id}
                  className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs"
                >
                  <div className="flex justify-between font-mono">
                    <span className="text-emerald-300 font-bold">{loop.id}</span>
                    <span
                      className={
                        loop.requirement === "SEPARATE_DOMAIN"
                          ? "text-amber-300 font-bold"
                          : "text-cyan-300"
                      }
                    >
                      {loop.requirement}
                    </span>
                  </div>
                  <div className="text-slate-400 mt-1">{loop.note}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: 40.4 Blood Components, 40.5 O2/Mito & 40.7 IFN-gamma */}
      {subTab === "blood_oxygen_immune" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-100 font-mono">
              [40.4_BLOOD_COMPONENT_ENGINE] & Module 31–36 Links
            </h3>
            <div className="space-y-1.5">
              {BLOOD_COMPONENTS.map((bc) => (
                <div
                  key={bc.id}
                  className="px-2.5 py-2 rounded bg-slate-950 border border-slate-800 flex justify-between text-xs font-mono"
                >
                  <span className="text-rose-300 font-bold">{bc.id}</span>
                  <span className="text-slate-400">{bc.role}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 space-y-1">
              <div className="text-[11px] font-mono text-cyan-300 font-bold">
                IMMUNOHEMATOLOGY LINKS:
              </div>
              {IMMUNOHEMATOLOGY_CROSSLINKS.map((lnk) => (
                <div
                  key={lnk.key}
                  className="px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/20 flex justify-between text-[11px] font-mono"
                >
                  <span className="text-slate-200">{lnk.key}</span>
                  <span className="text-cyan-300">{lnk.target}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-100 font-mono">
              [40.5_OXYGEN_AND_METABOLIC_ENGINE]
            </h3>
            <div className="space-y-1.5">
              {OXYGEN_METABOLIC_PATHWAY.map((ox) => (
                <div
                  key={ox.id}
                  className="px-2.5 py-2 rounded bg-slate-950 border border-slate-800 flex justify-between text-xs font-mono"
                >
                  <span className="text-emerald-300 font-bold">{ox.id}</span>
                  <span className="text-slate-400">{ox.binding}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-100 font-mono">
              [40.7_IMMUNE_AND_INFLAMMATION_LINK]
            </h3>
            <div className="space-y-1.5">
              {IMMUNE_INFLAMMATION_NODES.map((node) => (
                <div
                  key={node.id}
                  className="px-2.5 py-2 rounded bg-slate-950 border border-slate-800 flex justify-between text-xs font-mono"
                >
                  <span className="text-amber-300 font-bold">{node.id}</span>
                  <span className="text-slate-400">{node.status}</span>
                </div>
              ))}
            </div>
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] font-mono text-rose-300">
              NO_AUTOMATIC_CYTOKINE_INTERVENTION=TRUE
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: 40.8 Clinical Monitoring & 40.9 Governance Append Chain */}
      {subTab === "monitoring_governance" && (
        <div className="space-y-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-cyan-400" />
                [40.8_CLINICAL_MONITORING] 11 Modalities (TREND_ANALYSIS=SUPPORTED)
              </h3>
              <span className="text-[11px] font-mono text-amber-300">
                DATA_QUALITY_CHECK=REQUIRED | CLINICIAN_REVIEW=REQUIRED
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {CLINICAL_MONITORING_MODALITIES.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono"
                >
                  <div className="text-slate-100 font-bold">{m.id}</div>
                  <div className="text-cyan-300 text-[10px] mt-0.5">{m.tier}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              [40.9_GOVERNANCE] Append-Only Circulation SHA-256 Chain
            </h3>
            {holdReasons.length > 0 && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-300 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" /> GOVERNANCE GUARD BLOCKED:
                </div>
                {holdReasons.map((r, i) => (
                  <div key={i}>• {r}</div>
                ))}
              </div>
            )}

            <form onSubmit={handleAppend} className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                value={recordId}
                onChange={(e) => setRecordId(e.target.value)}
                placeholder="BCE-0003"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
              />
              <select
                value={subsystem}
                onChange={(e) =>
                  setSubsystem(
                    e.target.value as BloodCirculationLedgerRecord["subsystem"]
                  )
                }
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
              >
                {[
                  "HEART_ENGINE",
                  "VASCULAR_ENGINE",
                  "CIRCULATION_ENGINE",
                  "BLOOD_COMPONENT_ENGINE",
                  "OXYGEN_METABOLIC_ENGINE",
                  "HEMODYNAMIC_ENGINE",
                  "IMMUNE_INFLAMMATION_LINK",
                  "CLINICAL_MONITORING",
                ].map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Circulation evidence note"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
              />
              <input
                type="text"
                value={evidenceSummary}
                onChange={(e) => setEvidenceSummary(e.target.value)}
                placeholder="Summary & non-diagnostic bounds"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
              />
              <button
                type="submit"
                className="md:col-span-4 px-4 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Append Reference Record (ADD_WITHOUT_ERASE)
              </button>
            </form>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {[...ledger].reverse().map((entry) => (
                <div
                  key={entry.seq}
                  className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono space-y-1"
                >
                  <div className="flex justify-between">
                    <span className="text-cyan-300 font-bold">
                      #{entry.seq} · {entry.record.recordId} · {entry.record.subsystem}
                    </span>
                    <span className="text-amber-300">
                      {entry.record.clinicianReviewStatus}
                    </span>
                  </div>
                  <div className="text-slate-100">{entry.record.title}</div>
                  <div className="text-slate-400">{entry.record.evidenceSummary}</div>
                  <div className="text-[10px] text-slate-500 break-all">
                    SHA-256={entry.entryHash}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
