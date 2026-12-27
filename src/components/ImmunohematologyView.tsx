import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Droplets,
  FlaskConical,
  Lock,
  Play,
  PlusCircle,
  Radio,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  ABO_DISCREPANCY_GROUPS,
  appendImmunoRecord,
  evaluateAboGrouping,
  evaluatePretransfusionCompatibility,
  IMMUNO_PLATFORM_MENTIONS,
  IMMUNOHEMATOLOGY_DOMAINS,
  IMMUNOHEMATOLOGY_SPEC,
  ImmunohematologyDomain,
  ImmunohematologyExportSummary,
  ImmunohematologyLedgerEntry,
  ImmunohematologyLedgerRecord,
  INITIAL_ANTIBODY_HISTORY,
  ISBT_SYSTEM_REFERENCES,
  loadImmunoLedger,
  ReactionGrade,
  runAllImmunohematologySelfTests,
  saveImmunoLedger,
  validateLaboratoryQc,
  verifyImmunoLedger,
} from "../utils/immunohematologyReferenceEngine";

interface ImmunohematologyViewProps {
  onSummaryChange?: (summary: ImmunohematologyExportSummary) => void;
  onEmitImmunoFrame?: (ledger: ImmunohematologyLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: ImmunohematologyLedgerEntry[],
    moduleName: string
  ) => void;
}

type SubTab =
  | "abo_discrepancy"
  | "isbt_antigens"
  | "antibody_pretransfusion"
  | "qc_governance";

const REACTION_GRADES: ReactionGrade[] = [
  "0",
  "w+",
  "1+",
  "2+",
  "3+",
  "4+",
  "mf",
  "UNKNOWN",
];

export const ImmunohematologyView: React.FC<ImmunohematologyViewProps> = ({
  onSummaryChange,
  onEmitImmunoFrame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<ImmunohematologyLedgerEntry[]>(() =>
    loadImmunoLedger()
  );
  const [subTab, setSubTab] = useState<SubTab>("abo_discrepancy");
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllImmunohematologySelfTests
  > | null>(null);

  // [32] & [33] ABO Grouping + Discrepancy states
  const [antiA, setAntiA] = useState<ReactionGrade>("0");
  const [antiB, setAntiB] = useState<ReactionGrade>("mf");
  const [a1Cells, setA1Cells] = useState<ReactionGrade>("4+");
  const [bCells, setBCells] = useState<ReactionGrade>("0");
  const [oCells, setOCells] = useState<ReactionGrade>("0");
  const [labEvidenceConfirmed, setLabEvidenceConfirmed] = useState<boolean>(false);
  const [technicalErrorChecked, setTechnicalErrorChecked] = useState<boolean>(true);
  const [patientHistoryReviewed, setPatientHistoryReviewed] = useState<boolean>(true);
  const [datStatus, setDatStatus] = useState<
    "NEGATIVE" | "POSITIVE" | "NOT_INDICATED" | "UNKNOWN"
  >("NOT_INDICATED");

  // [36] Pretransfusion check state
  const [ptIdOk, setPtIdOk] = useState<boolean | "UNKNOWN">(true);
  const [unitIdOk, setUnitIdOk] = useState<boolean | "UNKNOWN">(true);
  const [aboRhdOk, setAboRhdOk] = useState<boolean | "UNKNOWN">(true);
  const [abHxOk, setAbHxOk] = useState<boolean | "UNKNOWN">(true);
  const [crossmatchState, setCrossmatchState] = useState<
    "COMPATIBLE_LAB_CONTROLLED" | "INCOMPATIBLE" | "PENDING" | "UNKNOWN"
  >("PENDING");
  const [reviewerName, setReviewerName] = useState<string>("");

  // [37] Lab QC state
  const [iqcPass, setIqcPass] = useState<boolean | "UNKNOWN">(true);
  const [reagentLot, setReagentLot] = useState<string>("LOT-REF-2026-01");
  const [methodVal, setMethodVal] = useState<boolean | "UNKNOWN">(true);
  const [equipVal, setEquipVal] = useState<boolean | "UNKNOWN">(true);
  const [eqaStatus, setEqaStatus] = useState<
    "SATISFACTORY" | "PENDING" | "FAILED" | "UNKNOWN"
  >("PENDING");
  const [operatorId, setOperatorId] = useState<string>("OP-HUMAN-01");

  // [38] Append-Only Ledger Form state
  const [recordId, setRecordId] = useState<string>(
    () => `IHE-${String(loadImmunoLedger().length + 1).padStart(4, "0")}`
  );
  const [domain, setDomain] = useState<ImmunohematologyDomain>("ABO_SYSTEM");
  const [title, setTitle] = useState<string>("");
  const [evidenceSummary, setEvidenceSummary] = useState<string>("");
  const [holdReasons, setHoldReasons] = useState<string[]>([]);

  const ledgerCheck = useMemo(() => verifyImmunoLedger(ledger), [ledger]);

  const aboEval = useMemo(
    () =>
      evaluateAboGrouping({
        antiA,
        antiB,
        a1Cells,
        bCells,
        oCells,
        labEvidenceConfirmed,
        technicalErrorChecked,
        patientHistoryReviewed,
        datStatus,
      }),
    [
      antiA,
      antiB,
      a1Cells,
      bCells,
      oCells,
      labEvidenceConfirmed,
      technicalErrorChecked,
      patientHistoryReviewed,
      datStatus,
    ]
  );

  const pretxEval = useMemo(
    () =>
      evaluatePretransfusionCompatibility({
        patientIdentityVerified: ptIdOk,
        unitIdentityVerified: unitIdOk,
        aboRhdValidated: aboRhdOk,
        antibodyHistoryChecked: abHxOk,
        crossmatchControlled: crossmatchState,
        clinicalReleaseReviewer: reviewerName,
      }),
    [ptIdOk, unitIdOk, aboRhdOk, abHxOk, crossmatchState, reviewerName]
  );

  const qcEval = useMemo(
    () =>
      validateLaboratoryQc({
        internalQcPassed: iqcPass,
        reagentLotNumber: reagentLot,
        methodValidated: methodVal,
        equipmentValidated: equipVal,
        eqaIqaStatus: eqaStatus,
        operatorId,
        auditTrailEnabled: true,
      }),
    [iqcPass, reagentLot, methodVal, equipVal, eqaStatus, operatorId]
  );

  useEffect(() => {
    saveImmunoLedger(ledger);
    const head = ledger[ledger.length - 1];
    if (head && onSummaryChange) {
      onSummaryChange({
        module: IMMUNOHEMATOLOGY_SPEC.module,
        masterBoard: IMMUNOHEMATOLOGY_SPEC.masterBoard,
        parent: IMMUNOHEMATOLOGY_SPEC.parent,
        moduleStatus: IMMUNOHEMATOLOGY_SPEC.moduleStatus,
        domainsCount: IMMUNOHEMATOLOGY_DOMAINS.length,
        isbtSystemsCount: ISBT_SYSTEM_REFERENCES.length,
        totalEntries: ledger.length,
        latestRecordId: head.record.recordId,
        clinicalValidation: IMMUNOHEMATOLOGY_SPEC.clinicalValidation,
        productionDeployment: IMMUNOHEMATOLOGY_SPEC.productionDeployment,
        noAutoTransfusionDecision: true,
        headHash: head.entryHash,
        valid: ledgerCheck.valid,
      });
    }
  }, [ledger, ledgerCheck.valid, onSummaryChange]);

  const handleAppendRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const rec: ImmunohematologyLedgerRecord = {
      recordId,
      cellId: "NS-TC-000001",
      domain,
      title,
      evidenceSummary,
      reagentLot,
      operatorId,
      dataStatus: "HUMAN_REVIEW_REQUIRED",
      sourceTimestamp: "2026-12-11T04:25:01-08:00",
      recordedTimestamp: nowIso,
    };
    const res = appendImmunoRecord(ledger, rec);
    if (!res.ok) {
      setHoldReasons(res.holdReasons);
      toast.error("Immunohematology Governance Guard Blocked Append", {
        description: res.holdReasons[0] ?? "Validation failed",
      });
      return;
    }
    setHoldReasons([]);
    setLedger(res.nextLedger);
    setRecordId(`IHE-${String(res.nextLedger.length + 1).padStart(4, "0")}`);
    setTitle("");
    setEvidenceSummary("");
    toast.success(`Appended ${recordId} to Immunohematology SHA-256 Ledger`);
  };

  const handleRunSelfTests = () => {
    const report = runAllImmunohematologySelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `Immunohematology Self-Tests: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(`Self-Test Partial: ${report.passedCount}/${report.totalChecks}`);
    }
  };

  const handleExportJson = () => {
    const payload = {
      spec: IMMUNOHEMATOLOGY_SPEC,
      domains: IMMUNOHEMATOLOGY_DOMAINS,
      isbtSystems: ISBT_SYSTEM_REFERENCES,
      discrepancyGroups: ABO_DISCREPANCY_GROUPS,
      antibodyHistoryTemplate: INITIAL_ANTIBODY_HISTORY,
      ledger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NS-TC-000001_IMMUNOHEMATOLOGY_REFERENCE_ENGINE.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Immunohematology Reference Engine JSON");
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900/90 border border-rose-500/30 rounded-xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-rose-400 font-mono text-xs uppercase tracking-wider mb-1">
              <Droplets className="w-4 h-4" />
              <span>
                {IMMUNOHEMATOLOGY_SPEC.masterBoard} · PARENT=
                {IMMUNOHEMATOLOGY_SPEC.parent} · ENGINE=PULSAR
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              Immunohematology Reference Engine (ISBT 9 Systems · ABO/B3 Discrepancy · Lab QC)
            </h2>
            <p className="text-xs font-mono text-slate-400 mt-1">
              MODULE_STATUS={IMMUNOHEMATOLOGY_SPEC.moduleStatus} | IMPLEMENTATION=
              {IMMUNOHEMATOLOGY_SPEC.implementation} | NO_AUTO_TRANSFUSION_DECISION=TRUE |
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
            {onEmitImmunoFrame && (
              <button
                type="button"
                onClick={() => onEmitImmunoFrame(ledger)}
                className="px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" /> Emit S.E.33 Frame
              </button>
            )}
            {onTriggerKhandhaIntake && (
              <button
                type="button"
                onClick={() =>
                  onTriggerKhandhaIntake(ledger, IMMUNOHEMATOLOGY_SPEC.module)
                }
                className="px-3 py-2 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/40 text-violet-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5" /> Khandha Intake
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px]">
          <span className="px-2.5 py-1 rounded bg-rose-500/10 border border-rose-500/30 text-rose-300">
            NO_FABRICATED_DATA=TRUE | UNKNOWN_DATA=UNKNOWN_NOT_NORMAL
          </span>
          <span className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">
            SYNTHETIC_TESTS={IMMUNOHEMATOLOGY_SPEC.syntheticTests} | MIXED_FIELD_ALONE=NOT_DIAGNOSTIC
          </span>
          <span className="px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
            LOCAL_TAMPER_EVIDENCE_ONLY ({ledger.length} Entries | Chain:{" "}
            {ledgerCheck.valid ? "VERIFIED" : "TAMPER_DETECTED"})
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-800 pt-4">
          {[
            { id: "abo_discrepancy" as const, label: "32–33 ABO Grouping & B3 Discrepancy", icon: Droplets },
            { id: "isbt_antigens" as const, label: "31 & 34 9 ISBT Systems & Thai/Mia Ref", icon: FlaskConical },
            { id: "antibody_pretransfusion" as const, label: "35–36 Antibody History & Pretransfusion Gate", icon: ClipboardCheck },
            { id: "qc_governance" as const, label: "37–38 Lab QC, Append Chain & @ Mentions", icon: Lock },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold flex items-center gap-2 cursor-pointer transition ${
                  subTab === tab.id
                    ? "bg-rose-500/20 text-rose-200 border border-rose-500/40"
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
            IMMUNOHEMATOLOGY ENGINE SELF-TEST ({selfTestReport.passedCount}/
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

      {/* SUBTAB 1: 32 ABO Grouping + 33 Discrepancy */}
      {subTab === "abo_discrepancy" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Droplets className="w-4 h-4 text-rose-400" />
              [32_ABO_GROUPING_ENGINE] Forward + Reverse Reference Matrix
            </h3>
            <p className="text-xs font-mono text-slate-400">
              FORWARD_GROUPING=REQUIRED | REVERSE_GROUPING=REQUIRED | REAGENT A, B, O CELLS=REQUIRED | B3_CONFIRMATION=LAB_EVIDENCE_REQUIRED | MIXED_FIELD_ALONE=NOT_DIAGNOSTIC
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs">
              {[
                { label: "Anti-A (Fwd)", val: antiA, set: setAntiA },
                { label: "Anti-B (Fwd)", val: antiB, set: setAntiB },
                { label: "A1 Cells (Rev)", val: a1Cells, set: setA1Cells },
                { label: "B Cells (Rev)", val: bCells, set: setBCells },
                { label: "O Cells (Rev)", val: oCells, set: setOCells },
              ].map((fld) => (
                <label key={fld.label} className="text-slate-300">
                  {fld.label}
                  <select
                    value={fld.val}
                    onChange={(e) => fld.set(e.target.value as ReactionGrade)}
                    className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    {REACTION_GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label className="text-slate-300">
                DAT When Indicated
                <select
                  value={datStatus}
                  onChange={(e) =>
                    setDatStatus(
                      e.target.value as
                        | "NEGATIVE"
                        | "POSITIVE"
                        | "NOT_INDICATED"
                        | "UNKNOWN"
                    )
                  }
                  className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="NOT_INDICATED">NOT_INDICATED</option>
                  <option value="NEGATIVE">NEGATIVE</option>
                  <option value="POSITIVE">POSITIVE</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-mono text-slate-300 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={labEvidenceConfirmed}
                  onChange={(e) => setLabEvidenceConfirmed(e.target.checked)}
                />
                Lab Subgroup Evidence Confirmed (Adsorption/Elution/Molecular)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={technicalErrorChecked}
                  onChange={(e) => setTechnicalErrorChecked(e.target.checked)}
                />
                Technical Error Checked
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={patientHistoryReviewed}
                  onChange={(e) => setPatientHistoryReviewed(e.target.checked)}
                />
                Patient History Reviewed
              </label>
            </div>

            <div
              className={`p-4 rounded-lg border font-mono text-xs space-y-1.5 ${
                aboEval.concordant
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-200"
              }`}
            >
              <div className="font-bold">
                Interpretation: {aboEval.tentativeInterpretation} | Subgroup:{" "}
                {aboEval.subgroupFlag}
              </div>
              <div>
                Discrepancy Classification: {aboEval.discrepancyGroup} | Mixed-Field:{" "}
                {String(aboEval.mixedFieldDetected).toUpperCase()}
              </div>
              {aboEval.holdReasons.map((h, i) => (
                <div key={i} className="text-rose-300">
                  • {h}
                </div>
              ))}
              {aboEval.requiredWorkup.length > 0 && (
                <div className="text-cyan-300 pt-1">
                  Required Workup: {aboEval.requiredWorkup.join(" | ")}
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              [33_ABO_DISCREPANCY_ENGINE] Four Discrepancy Groups & Workup Rules
            </h3>
            <div className="space-y-2">
              {ABO_DISCREPANCY_GROUPS.map((g) => (
                <div
                  key={g.groupId}
                  className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs"
                >
                  <div className="font-mono font-bold text-amber-300">
                    {g.groupId} = {g.code}
                  </div>
                  <div className="text-slate-400 mt-1">{g.summary}</div>
                </div>
              ))}
            </div>
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-cyan-300">
              TECHNICAL_ERROR_CHECK=REQUIRED | PATIENT_HISTORY=REQUIRED | DAT_WHEN_INDICATED=REQUIRED | REFERENCE_LAB_ESCALATION=AVAILABLE
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: [31] & [34] 9 ISBT Domains & Thai Population / Mia Reference */}
      {subTab === "isbt_antigens" && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-cyan-400" />
              [31] & [34] ISBT Blood Group Systems & Red Cell Antigen Reference (9 Domains)
            </h3>
            <span className="text-[11px] font-mono text-amber-300">
              ANTIGEN_PHENOTYPING=REFERENCE | EXTENDED_PHENOTYPING=SUPPORTED | GENOTYPING=SUPPORTIVE_EVIDENCE | MIA=CLINICALLY_RELEVANT_REFERENCE
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {ISBT_SYSTEM_REFERENCES.map((sys) => (
              <div
                key={sys.domain}
                className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-rose-400 font-bold">
                    ISBT {sys.isbtNumber} ({sys.systemSymbol})
                  </span>
                  <span className="text-cyan-300 text-[10px]">{sys.domain}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {sys.keyAntigens.map((ag) => (
                    <span
                      key={ag}
                      className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-200"
                    >
                      {ag}
                    </span>
                  ))}
                </div>
                <div className="text-[11px] text-slate-400 font-mono pt-1">
                  {sys.populationNote}
                </div>
                <div className="text-[10px] text-emerald-300 font-mono">
                  {sys.referenceStatus}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: [35] Antibody History + [36] Pretransfusion Compatibility */}
      {subTab === "antibody_pretransfusion" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100">
              [35_ANTIBODY_SCREEN_AND_IDENTIFICATION] (KEEP_ORIGINAL)
            </h3>
            <p className="text-xs font-mono text-cyan-300">
              ANTIBODY_SCREENING=REQUIRED_WHEN_INDICATED | ANTIBODY_IDENTIFICATION=EVIDENCE_BASED | ANTIBODY_HISTORY=KEEP_ORIGINAL | CLINICAL_SIGNIFICANCE=HUMAN_REVIEW
            </p>
            <div className="space-y-2">
              {INITIAL_ANTIBODY_HISTORY.map((abh) => (
                <div
                  key={abh.recordId}
                  className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono space-y-1"
                >
                  <div className="flex justify-between">
                    <span className="text-rose-300 font-bold">
                      {abh.recordId} · {abh.specificity}
                    </span>
                    <span className="text-amber-300">{abh.screeningState}</span>
                  </div>
                  <div className="text-slate-400">{abh.identificationBasis}</div>
                  <div className="text-[10px] text-emerald-300">
                    {abh.clinicalSignificanceStatus} | System={abh.isbtSystem} | TS={abh.recordedAtIso}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100">
              [36_PRETRANSFUSION_COMPATIBILITY] (NO_AUTO_TRANSFUSION_DECISION=TRUE)
            </h3>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              <label className="text-slate-300">
                Patient Identity
                <select
                  value={String(ptIdOk)}
                  onChange={(e) =>
                    setPtIdOk(e.target.value === "UNKNOWN" ? "UNKNOWN" : e.target.value === "true")
                  }
                  className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="true">VERIFIED</option>
                  <option value="false">NOT_VERIFIED</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
              </label>
              <label className="text-slate-300">
                Unit Identity
                <select
                  value={String(unitIdOk)}
                  onChange={(e) =>
                    setUnitIdOk(e.target.value === "UNKNOWN" ? "UNKNOWN" : e.target.value === "true")
                  }
                  className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="true">VERIFIED</option>
                  <option value="false">NOT_VERIFIED</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
              </label>
              <label className="text-slate-300">
                ABO/RhD Validation
                <select
                  value={String(aboRhdOk)}
                  onChange={(e) =>
                    setAboRhdOk(e.target.value === "UNKNOWN" ? "UNKNOWN" : e.target.value === "true")
                  }
                  className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="true">VALIDATED</option>
                  <option value="false">NOT_VALIDATED</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
              </label>
              <label className="text-slate-300">
                Antibody History Check
                <select
                  value={String(abHxOk)}
                  onChange={(e) =>
                    setAbHxOk(e.target.value === "UNKNOWN" ? "UNKNOWN" : e.target.value === "true")
                  }
                  className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="true">CHECKED</option>
                  <option value="false">NOT_CHECKED</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
              </label>
              <label className="text-slate-300">
                Crossmatch Status
                <select
                  value={crossmatchState}
                  onChange={(e) =>
                    setCrossmatchState(
                      e.target.value as
                        | "COMPATIBLE_LAB_CONTROLLED"
                        | "INCOMPATIBLE"
                        | "PENDING"
                        | "UNKNOWN"
                    )
                  }
                  className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="COMPATIBLE_LAB_CONTROLLED">COMPATIBLE_LAB_CONTROLLED</option>
                  <option value="INCOMPATIBLE">INCOMPATIBLE</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
              </label>
              <label className="text-slate-300">
                Human Lab Reviewer ID
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="MT-HUMAN-01"
                  className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
            </div>
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-200 space-y-1">
              <div className="font-bold">
                Gate Status: {pretxEval.status} | Auto-Transfusion Blocked: TRUE
              </div>
              {pretxEval.blockingReasons.map((b, i) => (
                <div key={i}>• {b}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: [37] Lab QC, [38] Governance Chain & @ Mentions */}
      {subTab === "qc_governance" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-100">
                [37_LABORATORY_QUALITY_ENGINE] (7 Required Controls)
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <label className="text-slate-300">
                  Reagent Lot Traceability
                  <input
                    type="text"
                    value={reagentLot}
                    onChange={(e) => setReagentLot(e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="text-slate-300">
                  Operator Traceability
                  <input
                    type="text"
                    value={operatorId}
                    onChange={(e) => setOperatorId(e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="text-slate-300">
                  Internal QC
                  <select
                    value={String(iqcPass)}
                    onChange={(e) =>
                      setIqcPass(e.target.value === "UNKNOWN" ? "UNKNOWN" : e.target.value === "true")
                    }
                    className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    <option value="true">PASS</option>
                    <option value="false">FAIL</option>
                    <option value="UNKNOWN">UNKNOWN</option>
                  </select>
                </label>
                <label className="text-slate-300">
                  EQA / IQA
                  <select
                    value={eqaStatus}
                    onChange={(e) =>
                      setEqaStatus(
                        e.target.value as "SATISFACTORY" | "PENDING" | "FAILED" | "UNKNOWN"
                      )
                    }
                    className="mt-1 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="SATISFACTORY">SATISFACTORY</option>
                    <option value="FAILED">FAILED</option>
                    <option value="UNKNOWN">UNKNOWN</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-3 text-xs font-mono text-slate-300">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={methodVal === true}
                    onChange={(e) => setMethodVal(e.target.checked)}
                  />
                  METHOD_VALIDATION
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={equipVal === true}
                    onChange={(e) => setEquipVal(e.target.checked)}
                  />
                  EQUIPMENT_VALIDATION
                </label>
              </div>
              <div
                className={`p-3 rounded-lg border text-xs font-mono ${
                  qcEval.compliant
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-200"
                }`}
              >
                {qcEval.compliant
                  ? "ALL 7 QC GATES VERIFIED (AUDIT_TRAIL=REQUIRED)"
                  : `QC HOLD: ${qcEval.failures.join(" | ")}`}
              </div>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-2">
              <h3 className="text-base font-bold text-slate-100">
                @ Mention Connector Boundaries (NO_FABRICATED_DATA=TRUE)
              </h3>
              <div className="space-y-2">
                {IMMUNO_PLATFORM_MENTIONS.map((m) => (
                  <div
                    key={m.mention}
                    className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs"
                  >
                    <div className="flex items-center justify-between font-mono">
                      <span className="text-slate-100 font-bold">{m.mention}</span>
                      <span
                        className={
                          m.status === "OAUTH_CLIENT_READY"
                            ? "text-emerald-300"
                            : m.status === "LOCAL_VERIFIER_READY"
                              ? "text-cyan-300"
                              : "text-amber-300"
                        }
                      >
                        {m.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{m.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-rose-400" />
              [38_GOVERNANCE] Append-Only Immunohematology SHA-256 Chain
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
            <form onSubmit={handleAppendRecord} className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                value={recordId}
                onChange={(e) => setRecordId(e.target.value)}
                placeholder="IHE-0003"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
              />
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value as ImmunohematologyDomain)}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
              >
                {IMMUNOHEMATOLOGY_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Reference note / title"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
              />
              <input
                type="text"
                value={evidenceSummary}
                onChange={(e) => setEvidenceSummary(e.target.value)}
                placeholder="Evidence & uncertainty boundary"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
              />
              <button
                type="submit"
                className="md:col-span-4 px-4 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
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
                    <span className="text-rose-300 font-bold">
                      #{entry.seq} · {entry.record.recordId} · {entry.record.domain}
                    </span>
                    <span className="text-amber-300">{entry.record.dataStatus}</span>
                  </div>
                  <div className="text-slate-100">{entry.record.title}</div>
                  <div className="text-slate-400">{entry.record.evidenceSummary}</div>
                  <div className="text-[10px] text-slate-500 break-all">
                    Lot={entry.record.reagentLot} | Op={entry.record.operatorId} | SHA-256={entry.entryHash}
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
