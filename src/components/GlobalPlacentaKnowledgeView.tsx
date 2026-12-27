import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Award,
  BookOpen,
  Brain,
  Calculator,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Lock,
  Play,
  PlusCircle,
  Radio,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendPlacentaKnowledgeEvent,
  attemptReleaseGateTransition,
  computeBayesTheorem,
  computeConservationBalance,
  computeDynamicSystemEuler,
  computeExpectedValue,
  computeRiskFunction,
  computeShannonEntropy,
  CROSS_DISCIPLINARY_DOMAINS,
  DEFAULT_MATERNAL_FETAL_BOUNDARY,
  EvidenceClass,
  INTEGRATION_RULES,
  KNOWLEDGE_CONTROL_PLANE_FUNCTIONS,
  KnowledgeEventRecord,
  loadPlacentaLedger,
  NOBEL_DISCIPLINE_MAP,
  NOBEL_MATHEMATICS_NOTES,
  PIPELINE_STAGES,
  PLACENTA_CONTROL_PLANE_SPEC,
  PlacentaKnowledgeExportSummary,
  PlacentaLedgerEntry,
  PLATFORM_MENTION_MATRIX,
  RELEASE_GATES,
  runAllPlacentaSelfTests,
  savePlacentaLedger,
  verifyPlacentaLedger,
} from "../utils/globalPlacentaKnowledgeEngine";

interface GlobalPlacentaKnowledgeViewProps {
  onSummaryChange?: (summary: PlacentaKnowledgeExportSummary) => void;
  onEmitPlacentaFrame?: (ledger: PlacentaLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: PlacentaLedgerEntry[],
    systemName: string
  ) => void;
}

type SubTab = "architecture" | "math_engine" | "knowledge_events" | "governance_fhir";

export const GlobalPlacentaKnowledgeView: React.FC<
  GlobalPlacentaKnowledgeViewProps
> = ({ onSummaryChange, onEmitPlacentaFrame, onTriggerKhandhaIntake }) => {
  const [ledger, setLedger] = useState<PlacentaLedgerEntry[]>(() =>
    loadPlacentaLedger()
  );
  const [subTab, setSubTab] = useState<SubTab>("architecture");
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllPlacentaSelfTests
  > | null>(null);

  // Math calculator states
  const [consIn, setConsIn] = useState<number>(100);
  const [consOut, setConsOut] = useState<number>(72);
  const [consSrc, setConsSrc] = useState<number>(15);
  const [consSink, setConsSink] = useState<number>(8);

  const [priorH, setPriorH] = useState<number>(0.25);
  const [likeDH, setLikeDH] = useState<number>(0.8);
  const [evPD, setEvPD] = useState<number>(0.45);

  const [entProbsStr, setEntProbsStr] = useState<string>("0.5, 0.25, 0.25");

  const [riskL, setRiskL] = useState<number>(0.35);
  const [riskI, setRiskI] = useState<number>(0.7);
  const [riskE, setRiskE] = useState<number>(0.6);

  // Event registration form state
  const [eventId, setEventId] = useState<string>(
    () => `PKC-${String(loadPlacentaLedger().length + 1).padStart(4, "0")}`
  );
  const [domainId, setDomainId] = useState<string>("DOMAIN_01_MATHEMATICS");
  const [sourceTitle, setSourceTitle] = useState<string>("");
  const [sourceOrg, setSourceOrg] = useState<string>("");
  const [sourceUri, setSourceUri] = useState<string>("");
  const [evidenceClass, setEvidenceClass] = useState<EvidenceClass>("REPORTED");
  const [methodText, setMethodText] = useState<string>("");
  const [assumptionsText, setAssumptionsText] = useState<string>("");
  const [uncertaintyText, setUncertaintyText] = useState<string>("");
  const [limitationsText, setLimitationsText] = useState<string>(
    "ARCHITECTURE_PROPOSED; NOT_A_CLINICAL_DECISION_MODEL"
  );
  const [sourceTs, setSourceTs] = useState<string>("2026-12-11T16:54:04+07:00");
  const [holdReasons, setHoldReasons] = useState<string[]>([]);

  // Release gate dry-run feedback
  const [gateLog, setGateLog] = useState<string | null>(null);

  const ledgerCheck = useMemo(() => verifyPlacentaLedger(ledger), [ledger]);

  useEffect(() => {
    savePlacentaLedger(ledger);
    const head = ledger[ledger.length - 1];
    if (head && onSummaryChange) {
      onSummaryChange({
        systemName: PLACENTA_CONTROL_PLANE_SPEC.systemName,
        masterBoard: PLACENTA_CONTROL_PLANE_SPEC.masterBoard,
        moduleStatus: PLACENTA_CONTROL_PLANE_SPEC.moduleStatus,
        domainsCount: CROSS_DISCIPLINARY_DOMAINS.length,
        mathModelsCount: 6,
        totalEvents: ledger.length,
        releaseStatus: PLACENTA_CONTROL_PLANE_SPEC.releaseStatus,
        biologicalMapping: PLACENTA_CONTROL_PLANE_SPEC.biologicalMapping,
        clinicalValidation: PLACENTA_CONTROL_PLANE_SPEC.clinicalValidation,
        latestEventId: head.record.eventId,
        headHash: head.entryHash,
        valid: ledgerCheck.valid,
      });
    }
  }, [ledger, ledgerCheck.valid, onSummaryChange]);

  const mathPreview = useMemo(() => {
    try {
      const cons = computeConservationBalance({
        input: consIn,
        output: consOut,
        sources: consSrc,
        sinks: consSink,
        uncertaintyAbs: 0.5,
        assumptions: ["Closed control-volume educational reference"],
      });
      const bayes = computeBayesTheorem({
        priorH,
        likelihoodDGivenH: likeDH,
        evidencePD: evPD,
        uncertaintyAbs: 0.05,
        assumptions: ["Traceable prior & normalized marginal evidence"],
      });
      const parsedProbs = entProbsStr
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n));
      const ent = computeShannonEntropy({
        probabilities: parsedProbs,
        assumptions: ["Discrete empirical distribution normalized to 1.0"],
      });
      const dyn = computeDynamicSystemEuler({
        x0: 1.0,
        controlU: 0.8,
        decayRate: 0.4,
        dt: 0.25,
        steps: 8,
        assumptions: ["Time-dependent educational Euler trajectory"],
      });
      const ev = computeExpectedValue({
        scenarios: [
          { probability: 0.3, value: 40 },
          { probability: 0.5, value: 75 },
          { probability: 0.2, value: 110 },
        ],
        assumptions: ["3-scenario discrete benchmark"],
      });
      const risk = computeRiskFunction({
        likelihood: riskL,
        impact: riskI,
        exposure: riskE,
        uncertaintyRelPct: 12,
        assumptions: ["Bounded multiplicative risk score (non-clinical)"],
      });
      return { ok: true as const, cons, bayes, ent, dyn, ev, risk };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Invalid math model inputs",
      };
    }
  }, [consIn, consOut, consSrc, consSink, priorH, likeDH, evPD, entProbsStr, riskL, riskI, riskE]);

  const handleAppendEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const rec: KnowledgeEventRecord = {
      eventId,
      cellId: "NS-TC-000001",
      domainId,
      knowledgeReference: `REF-${eventId}`,
      sourceTitle,
      sourceOrganization: sourceOrg,
      sourceUri,
      sourcePublicationDate: sourceTs.slice(0, 10),
      sourceRetrievalTimestamp: nowIso,
      sourceVersion: "NONE",
      sourceType: "SYNTHESIS_NOTE",
      evidenceClass,
      method: methodText,
      assumptions: assumptionsText,
      inputReference: `IN-${eventId}`,
      outputReference: `OUT-${eventId}`,
      uncertainty: uncertaintyText,
      limitations: limitationsText,
      reviewStatus: "PENDING_HUMAN_REVIEW",
      reviewerReference: "HUMAN_REVIEWER_REQUIRED",
      provenanceReference: `PROV-${eventId}`,
      integrityReference: "LOCAL_TAMPER_EVIDENCE_ONLY",
      auditReference: `AUDIT-${eventId}`,
      sourceTimestamp: sourceTs,
      receivedTimestamp: nowIso,
      recordedTimestamp: nowIso,
    };

    const res = appendPlacentaKnowledgeEvent(ledger, rec);
    if (!res.ok) {
      setHoldReasons(res.holdReasons);
      toast.error("Knowledge Contract Guard Blocked Event", {
        description: res.holdReasons[0] ?? "Validation failed",
      });
      return;
    }
    setHoldReasons([]);
    setLedger(res.nextLedger);
    setEventId(`PKC-${String(res.nextLedger.length + 1).padStart(4, "0")}`);
    setSourceTitle("");
    toast.success(`Appended ${eventId} to Global Placenta Knowledge Ledger`);
  };

  const handleRunSelfTests = () => {
    const report = runAllPlacentaSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(`Placenta Knowledge Self-Tests: ${report.passedCount}/${report.totalChecks} PASS`);
    } else {
      toast.error(`Self-Test Partial: ${report.passedCount}/${report.totalChecks}`);
    }
  };

  const handleExportJson = () => {
    const payload = {
      spec: PLACENTA_CONTROL_PLANE_SPEC,
      functions: KNOWLEDGE_CONTROL_PLANE_FUNCTIONS,
      nobelMap: NOBEL_DISCIPLINE_MAP,
      domains: CROSS_DISCIPLINARY_DOMAINS,
      pipelineStages: PIPELINE_STAGES,
      integrationRules: INTEGRATION_RULES,
      releaseGates: RELEASE_GATES,
      maternalFetalBoundary: DEFAULT_MATERNAL_FETAL_BOUNDARY,
      ledger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NS-TC-000001_GLOBAL_PLACENTA_CONTROL_PLANE.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Global Placenta Control Plane JSON");
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-emerald-500/30 rounded-xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs uppercase tracking-wider mb-1">
              <Layers className="w-4 h-4" />
              <span>
                {PLACENTA_CONTROL_PLANE_SPEC.masterBoard} ·{" "}
                {PLACENTA_CONTROL_PLANE_SPEC.systemName}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              Interdisciplinary Knowledge Architecture (12 Domains × 6 Nobel Fields × Math Reference Engine)
            </h2>
            <p className="text-sm text-slate-400 mt-1 font-mono">
              MODULE_STATUS=ARCHITECTURE_PROPOSED | BIOLOGICAL_MAPPING=ANALOGY_ONLY | BIOLOGICAL_ORGAN_CREATED=FALSE | RELEASE_STATUS=BLOCKED_UNTIL_APPROVED
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run Self-Tests (8/8)
            </button>
            <button
              onClick={handleExportJson}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" /> Export JSON
            </button>
            {onEmitPlacentaFrame && (
              <button
                onClick={() => onEmitPlacentaFrame(ledger)}
                className="px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" /> Emit S.E.33 Frame
              </button>
            )}
            {onTriggerKhandhaIntake && (
              <button
                onClick={() =>
                  onTriggerKhandhaIntake(ledger, PLACENTA_CONTROL_PLANE_SPEC.systemName)
                }
                className="px-3 py-2 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/40 text-violet-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Brain className="w-3.5 h-3.5" /> Khandha Intake
              </button>
            )}
          </div>
        </div>

        {/* Boundary Warning Strip */}
        <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px]">
          <span className="px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            CELL_COUNT=1 ({PLACENTA_CONTROL_PLANE_SPEC.cellId}) | NO_DUPLICATE_CELL=TRUE
          </span>
          <span className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">
            CLINICAL_VALIDATION=NOT_COMPLETE | PRODUCTION_DEPLOYMENT=NOT_AUTHORIZED
          </span>
          <span className="px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
            LOCAL_TAMPER_EVIDENCE_ONLY ({ledger.length} Events | Chain:{" "}
            {ledgerCheck.valid ? "VERIFIED" : "TAMPER_DETECTED"})
          </span>
        </div>

        {/* Sub-tab Navigation */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-800 pt-4">
          {[
            { id: "architecture" as const, label: "01–03 & 08–09 Architecture & Domains", icon: BookOpen },
            { id: "math_engine" as const, label: "04 Math Reference Engine (6 Models)", icon: Calculator },
            { id: "knowledge_events" as const, label: "05–07 Evidence Contract & Chain", icon: Activity },
            { id: "governance_fhir" as const, label: "10–13 Boundaries, FHIR & 9 Release Gates", icon: Lock },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold flex items-center gap-2 cursor-pointer transition ${
                  subTab === tab.id
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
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
            GLOBAL PLACENTA CONTROL PLANE SELF-TEST ({selfTestReport.passedCount}/{selfTestReport.totalChecks} PASS)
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

      {/* SUBTAB 1: Architecture, Nobel Map, 12 Domains, Pipeline & Rules */}
      {subTab === "architecture" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                [02] Nobel Discipline Map & Mathematics Foundation Note
              </h3>
              <div className="space-y-2">
                {NOBEL_DISCIPLINE_MAP.map((n) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2 text-xs font-mono"
                  >
                    <div>
                      <span className="text-amber-300 font-bold">{n.field}</span>
                      {n.classificationNote && (
                        <div className="text-[10px] text-slate-400">
                          {n.classificationNote}
                        </div>
                      )}
                    </div>
                    <span className="text-slate-300">{n.role}</span>
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-200 space-y-1">
                {NOBEL_MATHEMATICS_NOTES.map((note) => (
                  <div key={note}>• {note}</div>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <FileText className="w-4 h-4 text-cyan-400" />
                [01] & [08] Control Plane Functions & 10-Stage Pipeline
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {KNOWLEDGE_CONTROL_PLANE_FUNCTIONS.map((fn) => (
                  <span
                    key={fn}
                    className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-cyan-300"
                  >
                    {fn}
                  </span>
                ))}
              </div>
              <div className="space-y-1.5 pt-2">
                {PIPELINE_STAGES.map((st) => (
                  <div
                    key={st.stage}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-950/80 border border-slate-800 text-xs font-mono"
                  >
                    <span className="text-emerald-300 font-bold">
                      {st.stage} · {st.name}
                    </span>
                    <span className="text-slate-400 text-[11px]">{st.action}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-100">
              [03] Cross-Disciplinary Foundations (12 Open & Traceable Domains)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {CROSS_DISCIPLINARY_DOMAINS.map((dom) => (
                <div
                  key={dom.domainId}
                  className="p-3.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-emerald-400 font-bold">{dom.domainId}</span>
                    <span className="text-slate-400 text-[10px]">{dom.role}</span>
                  </div>
                  <div className="text-sm font-bold text-slate-100">{dom.name}</div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {dom.subdomains.map((sd) => (
                      <span
                        key={sd}
                        className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300"
                      >
                        {sd}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-100 font-mono">
              [09] INTERDISCIPLINARY INTEGRATION RULES (12 INVARIANTS)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {INTEGRATION_RULES.map((rule) => (
                <div
                  key={rule}
                  className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300"
                >
                  {rule}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: [04] Mathematical Reference Engine */}
      {subTab === "math_engine" && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-cyan-400" />
              [04] Mathematical Reference Engine (Educational & General Purpose Only)
            </h3>
            <p className="text-xs font-mono text-amber-300 mt-1">
              ASSUMPTIONS_MUST_BE_RECORDED | INPUTS_MUST_BE_TRACEABLE | OUTPUTS_MUST_INCLUDE_UNCERTAINTY | NOT_A_CLINICAL_DECISION_MODEL
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 font-mono text-xs">
            <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="text-cyan-300 font-bold">MODEL_01 · CONSERVATION_BALANCE</div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-slate-400">
                  Input
                  <input
                    type="number"
                    value={consIn}
                    onChange={(e) => setConsIn(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="text-slate-400">
                  Output
                  <input
                    type="number"
                    value={consOut}
                    onChange={(e) => setConsOut(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="text-slate-400">
                  Sources
                  <input
                    type="number"
                    value={consSrc}
                    onChange={(e) => setConsSrc(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="text-slate-400">
                  Sinks
                  <input
                    type="number"
                    value={consSink}
                    onChange={(e) => setConsSink(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
              </div>
              {mathPreview.ok && (
                <div className="pt-1 text-emerald-300">
                  ΔStock = {mathPreview.cons.result.deltaStock} ({mathPreview.cons.uncertainty})
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="text-cyan-300 font-bold">MODEL_02 · BAYES_THEOREM</div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-slate-400">
                  P(H)
                  <input
                    type="number"
                    step="0.05"
                    value={priorH}
                    onChange={(e) => setPriorH(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="text-slate-400">
                  P(D|H)
                  <input
                    type="number"
                    step="0.05"
                    value={likeDH}
                    onChange={(e) => setLikeDH(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="text-slate-400">
                  P(D)
                  <input
                    type="number"
                    step="0.05"
                    value={evPD}
                    onChange={(e) => setEvPD(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
              </div>
              {mathPreview.ok && (
                <div className="pt-1 text-emerald-300">
                  P(H|D) = {mathPreview.bayes.result.posteriorHGivenD} ({mathPreview.bayes.uncertainty})
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="text-cyan-300 font-bold">MODEL_03 · SHANNON_ENTROPY</div>
              <label className="block text-slate-400">
                Probabilities (sum = 1)
                <input
                  type="text"
                  value={entProbsStr}
                  onChange={(e) => setEntProbsStr(e.target.value)}
                  className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                />
              </label>
              {mathPreview.ok && (
                <div className="pt-1 text-emerald-300">
                  H(X) = {mathPreview.ent.result.entropyBits} bits (Norm {mathPreview.ent.result.normalizedEntropy})
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="text-cyan-300 font-bold">MODEL_04 · DYNAMIC_SYSTEM (dx/dt)</div>
              <div className="text-slate-400">x0=1.0, u=0.8, k=0.4, dt=0.25, 8 steps</div>
              {mathPreview.ok && (
                <div className="text-emerald-300">
                  Final x(2.0) = {mathPreview.dyn.result.finalX} ({mathPreview.dyn.uncertainty})
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="text-cyan-300 font-bold">MODEL_05 · EXPECTED_VALUE E(X)</div>
              <div className="text-slate-400">3 Scenarios: (0.3×40, 0.5×75, 0.2×110)</div>
              {mathPreview.ok && (
                <div className="text-emerald-300">
                  E(X) = {mathPreview.ev.result.expectedValue} ({mathPreview.ev.uncertainty})
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="text-cyan-300 font-bold">MODEL_06 · RISK_FUNCTION</div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-slate-400">
                  L
                  <input
                    type="number"
                    step="0.05"
                    value={riskL}
                    onChange={(e) => setRiskL(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="text-slate-400">
                  I
                  <input
                    type="number"
                    step="0.05"
                    value={riskI}
                    onChange={(e) => setRiskI(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="text-slate-400">
                  E
                  <input
                    type="number"
                    step="0.05"
                    value={riskE}
                    onChange={(e) => setRiskE(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
              </div>
              {mathPreview.ok && (
                <div className="text-emerald-300">
                  Risk = {mathPreview.risk.result.riskScore} [{mathPreview.risk.result.band}] ({mathPreview.risk.uncertainty})
                </div>
              )}
            </div>
          </div>

          {!mathPreview.ok && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-300">
              Model Input Validation Error: {mathPreview.error}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: [05]–[07] Evidence Classification, Contract & SHA-256 Chain */}
      {subTab === "knowledge_events" && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              [05]–[07] Append-Only Knowledge Event Contract (SHA-256 Local Tamper Evidence Only)
            </h3>
            <span className="text-[11px] font-mono text-amber-300">
              NO_AUTOMATIC_FACT_PROMOTION=TRUE | NO_UNKNOWN_TO_ZERO=TRUE | ISO_8601_WITH_OFFSET
            </span>
          </div>

          {holdReasons.length > 0 && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-300 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" /> CONTRACT GUARD BLOCKED APPEND:
              </div>
              {holdReasons.map((r, i) => (
                <div key={i}>• {r}</div>
              ))}
            </div>
          )}

          <form onSubmit={handleAppendEvent} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              placeholder="PKC-0003"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            />
            <select
              value={domainId}
              onChange={(e) => setDomainId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            >
              {CROSS_DISCIPLINARY_DOMAINS.map((d) => (
                <option key={d.domainId} value={`${d.domainId}_${d.name}`}>
                  {d.domainId}: {d.name}
                </option>
              ))}
            </select>
            <select
              value={evidenceClass}
              onChange={(e) => setEvidenceClass(e.target.value as EvidenceClass)}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            >
              {["OBSERVED", "REPORTED", "DERIVED", "MODELLED", "HYPOTHESIS", "HISTORICAL", "UNKNOWN", "DISPUTED"].map(
                (ec) => (
                  <option key={ec} value={ec}>
                    {ec}
                  </option>
                )
              )}
            </select>
            <input
              type="text"
              value={sourceTitle}
              onChange={(e) => setSourceTitle(e.target.value)}
              placeholder="SOURCE_TITLE"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            />
            <input
              type="text"
              value={sourceOrg}
              onChange={(e) => setSourceOrg(e.target.value)}
              placeholder="SOURCE_ORGANIZATION"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            />
            <input
              type="text"
              value={sourceUri}
              onChange={(e) => setSourceUri(e.target.value)}
              placeholder="SOURCE_URI (https:// or urn:...)"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            />
            <input
              type="text"
              value={methodText}
              onChange={(e) => setMethodText(e.target.value)}
              placeholder="METHOD"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            />
            <input
              type="text"
              value={assumptionsText}
              onChange={(e) => setAssumptionsText(e.target.value)}
              placeholder="ASSUMPTIONS"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            />
            <input
              type="text"
              value={uncertaintyText}
              onChange={(e) => setUncertaintyText(e.target.value)}
              placeholder="UNCERTAINTY"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            />
            <input
              type="text"
              value={limitationsText}
              onChange={(e) => setLimitationsText(e.target.value)}
              placeholder="LIMITATIONS"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            />
            <input
              type="text"
              value={sourceTs}
              onChange={(e) => setSourceTs(e.target.value)}
              placeholder="ISO-8601 WITH OFFSET"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Append Knowledge Event
            </button>
          </form>

          <div className="space-y-2 max-h-80 overflow-y-auto">
            {[...ledger].reverse().map((entry) => (
              <div
                key={entry.seq}
                className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-emerald-300 font-bold">
                    #{entry.seq} · {entry.record.eventId} · {entry.record.domainId}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300 text-[10px]">
                    {entry.record.evidenceClass} | {entry.record.reviewStatus}
                  </span>
                </div>
                <div className="text-slate-100 font-semibold">{entry.record.sourceTitle}</div>
                <div className="text-slate-400">
                  Org: {entry.record.sourceOrganization} | Assumptions: {entry.record.assumptions} | Uncertainty: {entry.record.uncertainty}
                </div>
                <div className="text-[10px] text-slate-500 break-all">
                  SrcTS={entry.record.sourceTimestamp} | RecTS={entry.record.recordedTimestamp} | SHA-256={entry.entryHash}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 4: [10]–[13] Boundaries, FHIR, 9 Release Gates & @ Mentions */}
      {subTab === "governance_fhir" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-100">
                [10] & [11] Maternal / Fetal Identity Boundary & FHIR Status
              </h3>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono space-y-1.5">
                <div className="text-amber-300">
                  MATERNAL_IDENTITY=SEPARATE ({DEFAULT_MATERNAL_FETAL_BOUNDARY.maternalIdentityId})
                </div>
                <div className="text-cyan-300">
                  FETAL_IDENTITY=SEPARATE | MULTIPLE_FETUS_SUPPORT=REQUIRED (
                  {DEFAULT_MATERNAL_FETAL_BOUNDARY.fetalIdentities
                    .map((f) => `${f.fetalId}:${f.pregnancyLinkStatus}`)
                    .join(", ")}
                  )
                </div>
                <div className="text-slate-400">
                  CLINICAL_DATA=NOT_ENABLED | LIVE_PATIENT_MONITORING=FALSE | BIOLOGICAL_CONNECTION=FALSE | DIAGNOSTIC_FUNCTION=FALSE | TREATMENT_RECOMMENDATION=FALSE
                </div>
                <div className="text-rose-300 pt-1">
                  FHIR_CONSENT=PLANNED_NOT_IMPLEMENTED | FHIR_PROVENANCE=PLANNED_NOT_IMPLEMENTED | FHIR_AUDITEVENT=PLANNED_NOT_IMPLEMENTED
                </div>
              </div>

              <h4 className="text-xs font-mono font-bold text-slate-300 pt-2">
                @ Mention Provider Integration Boundaries
              </h4>
              <div className="space-y-2">
                {PLATFORM_MENTION_MATRIX.map((m) => (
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

            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Lock className="w-4 h-4 text-rose-400" />
                [12] & [13] Release Governance (9 Gates · BLOCKED_UNTIL_APPROVED)
              </h3>
              <p className="text-xs font-mono text-rose-300">
                ALL_GATES_REQUIRE_EVIDENCE=TRUE | AUTOMATIC_GATE_PASS=PROHIBITED | RELEASE_STATUS=BLOCKED_UNTIL_APPROVED
              </p>
              <div className="space-y-1.5">
                {RELEASE_GATES.map((g) => (
                  <div
                    key={g.gateId}
                    className="flex items-center justify-between px-3 py-2 rounded bg-slate-950 border border-slate-800 text-xs font-mono"
                  >
                    <span className="text-slate-200">
                      {g.gateId} · {g.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const res = attemptReleaseGateTransition({
                          gateId: g.gateId,
                          ownerName: "",
                          reviewerName: "",
                          evidenceReference: "",
                          automaticBypass: false,
                        });
                        setGateLog(res.reason);
                        toast.warning("Release Gate Remains Blocked", {
                          description: res.reason,
                        });
                      }}
                      className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[10px] cursor-pointer"
                    >
                      {g.status}
                    </button>
                  </div>
                ))}
              </div>
              {gateLog && (
                <div className="p-2.5 rounded bg-rose-500/10 border border-rose-500/30 text-[11px] font-mono text-rose-200">
                  {gateLog}
                </div>
              )}
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-400">
                [13_RESEARCH_LIMITATIONS] SYSTEMATIC_REVIEW=NOT_COMPLETED · NOBEL_LAUREATE_WORKS_FULLY_INDEXED=FALSE · THIS_ARCHITECTURE_IS_A_RESEARCH_MAP · NOT_A_CERTIFICATION · NOT_A_CLINICAL_DEVICE · NOT_A_DIAGNOSTIC_SYSTEM
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
