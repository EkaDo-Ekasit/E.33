import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Brain,
  CheckCircle2,
  Database,
  Dna,
  Download,
  FlaskConical,
  Layers,
  Lock,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendMitoMdpLedgerRecord,
  createTemplateMitoMdpDataRecord,
  DEFAULT_MITO_MDP_BLOCK_TEXT,
  loadMitoMdpLedger,
  MITO_MDP_CAPSULE_SPEC,
  MITO_MDP_CATALOG,
  MITO_MDP_DATA_RECORD_FIELDS,
  MITO_MDP_PUBLISHED_REFERENCES,
  MitoMdpDataRecord,
  MitoMdpExportSummary,
  MitoMdpLedgerEntry,
  parseMitoMdpCapsuleBlock,
  runAllMitoMdpSelfTests,
  saveMitoMdpLedger,
  validateMitoMdpDataRecord,
  verifyMitoMdpLedger,
  VESICLE_CLASS_CATALOG,
} from "../utils/mitoMdpVesicleEcho";

interface MitoMdpVesicleEchoViewProps {
  onSummaryChange?: (summary: MitoMdpExportSummary) => void;
  onEmitMitoMdpFrame?: (ledger: MitoMdpLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: MitoMdpLedgerEntry[],
    capsuleId: string
  ) => void;
}

export const MitoMdpVesicleEchoView: React.FC<MitoMdpVesicleEchoViewProps> = ({
  onSummaryChange,
  onEmitMitoMdpFrame,
  onTriggerKhandhaIntake,
}) => {
  const [record, setRecord] = useState<MitoMdpDataRecord>(() =>
    createTemplateMitoMdpDataRecord()
  );
  const [blockText, setBlockText] = useState<string>(DEFAULT_MITO_MDP_BLOCK_TEXT);
  const [ledger, setLedger] = useState<MitoMdpLedgerEntry[]>(() => loadMitoMdpLedger());
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllMitoMdpSelfTests
  > | null>(null);

  const recordValidation = useMemo(() => validateMitoMdpDataRecord(record), [record]);
  const parsedBlock = useMemo(() => parseMitoMdpCapsuleBlock(blockText), [blockText]);
  const ledgerCheck = useMemo(() => verifyMitoMdpLedger(ledger), [ledger]);

  const exportSummary: MitoMdpExportSummary = useMemo(() => {
    const head = ledger[ledger.length - 1];
    return {
      capsuleId: MITO_MDP_CAPSULE_SPEC.capsuleId,
      parentCapsuleId: MITO_MDP_CAPSULE_SPEC.parentCapsuleId,
      totalEntries: ledger.length,
      mdpCount: MITO_MDP_CATALOG.length,
      drivePeptideStatus: MITO_MDP_CAPSULE_SPEC.drivePeptideStatus,
      wetLab: MITO_MDP_CAPSULE_SPEC.wetLab,
      therapeuticDelivery: MITO_MDP_CAPSULE_SPEC.therapeuticDelivery,
      githubActions: MITO_MDP_CAPSULE_SPEC.githubActions,
      headHash: head?.entryHash ?? "GENESIS",
      valid: ledgerCheck.valid,
    };
  }, [ledger, ledgerCheck.valid]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveMitoMdpLedger(ledger);
  }, [ledger]);

  const handleRunSelfTest = () => {
    const report = runAllMitoMdpSelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `Mito-MDP Vesicle Echo Self-Test: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(`Self-Test Failed (${report.passedCount}/${report.totalChecks})`);
    }
  };

  const handleAppendRecord = () => {
    if (!parsedBlock.valid) {
      toast.error(`FAIL-CLOSED HOLD: ${parsedBlock.reason ?? "INVALID_CAPSULE_BLOCK"}`);
      return;
    }
    if (!recordValidation.valid) {
      toast.error(`DATA RECORD HOLD: ${recordValidation.reasons[0] ?? "VALIDATION_FAILED"}`);
      return;
    }
    const next = appendMitoMdpLedgerRecord(ledger, record);
    setLedger(next);
    const head = next[next.length - 1];
    toast.success(`Appended Mito-MDP Record SEQ #${head.seq}`, {
      description: `${head.record.mdp_name} (${head.record.vesicle_class}) · ${head.timestampBangkok}`,
    });
  };

  const handleDownloadCapsuleJson = () => {
    try {
      const payload = {
        spec: MITO_MDP_CAPSULE_SPEC,
        mdpCatalog: MITO_MDP_CATALOG,
        vesicleClasses: VESICLE_CLASS_CATALOG,
        publishedReferences: MITO_MDP_PUBLISHED_REFERENCES,
        dataRecordSchemaFields: MITO_MDP_DATA_RECORD_FIELDS,
        activeRecordDraft: record,
        ledgerIntegrity: ledgerCheck,
        ledgerHead: ledger[ledger.length - 1],
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "nebula_n001_mito_mdp_vesicle_cell_time_echo.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Downloaded Mito-MDP Portable Capsule JSON");
    } catch (error) {
      toast.error("Capsule Export Failed", {
        description: error instanceof Error ? error.message : "Unknown export error",
      });
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header & Strict Epistemic Boundary Badges */}
      <section className="bg-slate-900/90 border border-purple-500/35 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-purple-500/15 border border-purple-500/40 text-purple-300">
                <Dna className="w-5 h-5" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-purple-200 tracking-tight">
                {MITO_MDP_CAPSULE_SPEC.capsuleId}
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/40">
                PARENT={MITO_MDP_CAPSULE_SPEC.parentCapsuleId}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                MDP_COUNT={MITO_MDP_CAPSULE_SPEC.mdpCount}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">
                {MITO_MDP_CAPSULE_SPEC.mtsInequalityGuard}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/40">
                DRIVE_PEPTIDE={MITO_MDP_CAPSULE_SPEC.drivePeptideStatus}
              </span>
            </div>
            <p className="text-slate-400 text-[11px] max-w-4xl">
              ORGANELLE=<strong className="text-slate-200">MITOCHONDRION</strong> · VESICLE=
              <span className="text-cyan-300">EV|MDV|MITOEV|SV|GUV</span> ·{" "}
              <span className="text-amber-300">{MITO_MDP_CAPSULE_SPEC.digitalVesicleRule}</span> ·
              NO_INVENTED_SEQUENCE · NO_INVENTED_ACCESSION · NO_UNVERIFIED_MEASUREMENT
            </p>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300">
                WET_LAB=NOT_EXECUTED
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300">
                CLINICAL_VALIDATION=NOT_ESTABLISHED
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300">
                THERAPEUTIC_DELIVERY=NOT_ESTABLISHED
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                GITHUB_ACTIONS=NOT_CLAIMED
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                RUNTIME_ACTIVATION=FALSE
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTest}
              className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/50 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Play className="w-3.5 h-3.5" />
              Run Self-Test (8/8)
            </button>
            <button
              type="button"
              onClick={() => onEmitMitoMdpFrame?.(ledger)}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Radio className="w-3.5 h-3.5" />
              Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() => onTriggerKhandhaIntake?.(ledger, MITO_MDP_CAPSULE_SPEC.capsuleId)}
              className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Brain className="w-3.5 h-3.5" />
              Log Khandha Intake
            </button>
            <button
              type="button"
              onClick={handleDownloadCapsuleJson}
              className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5 text-purple-300" />
              Download Capsule JSON
            </button>
          </div>
        </div>

        {/* Self-Test Output */}
        {selfTestReport && (
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300">
                SELF-TEST VERIFICATION: {selfTestReport.passedCount}/{selfTestReport.totalChecks} PASSED
              </span>
              <span className="text-[10px] text-slate-400">
                ADD_MORE_NEVER_ERASE · USER_PROVIDED != VERIFIED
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

      {/* Row 1: 8-MDP Catalog + 5-Vesicle Class Assay Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Dna className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                1. MDP Catalog (MDP_COUNT=8 | NO_INVENTED_SEQUENCE)
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
              MTS != MDP
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MITO_MDP_CATALOG.map((item) => (
              <div
                key={item.id}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-purple-200">{item.mdpName}</span>
                  <span className="text-[9px] text-cyan-300">{item.genomicOrigin}</span>
                </div>
                <div className="text-[9px] text-slate-500">Assay: REQUIRES_DIRECT_ASSAY</div>
                <div className="text-[9px] text-rose-300">Clock: UNKNOWN</div>
              </div>
            ))}
          </div>

          <div className="bg-rose-950/25 border border-rose-500/35 rounded-xl p-3 space-y-1 text-[11px]">
            <div className="font-bold text-rose-200 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" /> DRIVE_PEPTIDE Preservation &amp; Hold Rule
            </div>
            <p className="text-slate-300 text-[10px]">
              <strong>MTS != MDP</strong> (Mitochondrial Targeting Sequence ≠ Mitochondria-Derived Peptide).{" "}
              <code>DRIVE_PEPTIDE</code> preserved verbatim (<code>USER_ORIGINAL_TERM_PRESERVED</code>), mapped only as{" "}
              <code>PROVISIONAL_MDP</code> with <code>EXACT_INTENDED_PEPTIDE=HOLD_UNTIL_CONFIRMED</code>.
            </p>
          </div>
        </section>

        <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                2. Vesicle Cargo &amp; Cell-Time Assay Matrix
              </h3>
            </div>
            <span className="text-[10px] text-amber-300 font-bold">
              DO_NOT_ASSUME_ALL_VESICLES_HAVE_ALL_CARGO
            </span>
          </div>

          <div className="space-y-2">
            {VESICLE_CLASS_CATALOG.map((vc) => (
              <div
                key={vc.code}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px]"
              >
                <div>
                  <span className="font-bold text-cyan-300">{vc.code}</span>{" "}
                  <span className="text-slate-400">({vc.fullName})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-amber-300">
                    UPTAKE={vc.uptakeMeasure}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-amber-300">
                    ESCAPE={vc.endosomalEscapeMeasure}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-amber-300">
                    DELIVERY={vc.functionalDeliveryMeasure}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-[10px] text-slate-300 space-y-1">
            <div>
              • <strong className="text-emerald-300">KAIABC_GUV_OSCILLATION:</strong> PUBLISHED_SYNTHETIC_SYSTEM_SUPPORTED
            </div>
            <div>
              • <strong className="text-rose-300">EV_TRANSFER_OF_COMPLETE_CLOCK / MDP_TRANSFER_OF_COMPLETE_CLOCK:</strong> UNKNOWN
            </div>
            <div>
              • <strong className="text-amber-300">ABSTRACT_TIME_AS_MOLECULAR_CARGO:</strong> NOT_ESTABLISHED
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Published References + 25-Field Data Record Intake + Ledger */}
      <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              3. Published References Registry (USER_PROVIDED != LOCALLY_VERIFIED)
            </h3>
          </div>
          <span className="text-[10px] text-slate-400">
            {MITO_MDP_PUBLISHED_REFERENCES.length} Citations Indexed
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {MITO_MDP_PUBLISHED_REFERENCES.map((ref) => (
            <div
              key={ref.id}
              className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1 text-[10px]"
            >
              <div className="font-bold text-emerald-300">{ref.topic}</div>
              <div className="text-cyan-300">
                {[
                  ref.doi ? `DOI:${ref.doi}` : null,
                  ref.pmid ? `PMID:${ref.pmid}` : null,
                  ref.pmcid ? `PMCID:${ref.pmcid}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
              <div className="text-slate-500">{ref.trustStatus}</div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 25-Field Data Record Validator & Fail-Closed Capsule Receiver */}
        <section className="lg:col-span-6 bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-bold text-indigo-200 uppercase tracking-wider">
                4. 25-Field [DATA RECORD] Fail-Closed Intake
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setRecord(createTemplateMitoMdpDataRecord())}
              className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300 flex items-center gap-1 text-[10px] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset Safe Template
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">sample_id</span>
              <input
                type="text"
                value={record.sample_id}
                onChange={(e) => setRecord((r) => ({ ...r, sample_id: e.target.value }))}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">vesicle_class</span>
              <select
                value={record.vesicle_class}
                onChange={(e) => setRecord((r) => ({ ...r, vesicle_class: e.target.value }))}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-cyan-200 outline-none"
              >
                {VESICLE_CLASS_CATALOG.map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.code} ({v.fullName})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">mdp_name (MTS blocked)</span>
              <select
                value={record.mdp_name}
                onChange={(e) => {
                  const selected = MITO_MDP_CATALOG.find((m) => m.mdpName === e.target.value);
                  setRecord((r) => ({
                    ...r,
                    mdp_name: e.target.value,
                    mdp_genomic_origin: selected?.genomicOrigin ?? r.mdp_genomic_origin,
                  }));
                }}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-purple-200 outline-none"
              >
                {MITO_MDP_CATALOG.map((m) => (
                  <option key={m.id} value={m.mdpName}>
                    {m.mdpName} ({m.genomicOrigin})
                  </option>
                ))}
                <option value="MTS">MTS (Test MTS!=MDP Hold)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">peptide_sequence_accession</span>
              <input
                type="text"
                value={record.peptide_sequence_accession}
                onChange={(e) =>
                  setRecord((r) => ({ ...r, peptide_sequence_accession: e.target.value }))
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 outline-none"
              />
            </label>
            <label className="sm:col-span-2 space-y-1">
              <span className="text-[10px] text-slate-400">source_doi_pmid_pmcid</span>
              <input
                type="text"
                value={record.source_doi_pmid_pmcid}
                onChange={(e) =>
                  setRecord((r) => ({ ...r, source_doi_pmid_pmcid: e.target.value }))
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-emerald-200 outline-none"
              />
            </label>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-[10px] text-slate-400">
            Schema Coverage: <strong className="text-slate-200">{MITO_MDP_DATA_RECORD_FIELDS.length}/25 fields</strong> · Validation:{" "}
            <strong
              className={
                recordValidation.valid ? "text-emerald-300" : "text-rose-300"
              }
            >
              {recordValidation.decision}
            </strong>
            {!recordValidation.valid && (
              <div className="text-rose-300 mt-1 flex items-start gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{recordValidation.reasons.join(" | ")}</span>
              </div>
            )}
          </div>

          <label className="block space-y-1">
            <div className="flex justify-between text-[10px]">
              <span className="text-slate-400 flex items-center gap-1">
                <Lock className="w-3 h-3" /> Portable Capsule Governance Block
              </span>
              <span className={parsedBlock.valid ? "text-emerald-300 font-bold" : "text-rose-300 font-bold"}>
                {parsedBlock.valid ? `VALID · ${parsedBlock.digestSha256.slice(0, 12)}` : `HOLD: ${parsedBlock.reason}`}
              </span>
            </div>
            <textarea
              rows={4}
              value={blockText}
              onChange={(e) => setBlockText(e.target.value)}
              className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-[10px] text-cyan-200 outline-none"
            />
          </label>

          <button
            type="button"
            onClick={handleAppendRecord}
            disabled={!parsedBlock.valid || !recordValidation.valid}
            className="w-full py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 disabled:opacity-40 text-purple-100 border border-purple-500/50 font-bold flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Database className="w-4 h-4 text-purple-300" />
            Verify 25-Field Record &amp; Append to SHA-256 Ledger
          </button>
        </section>

        {/* Append-Only Ledger */}
        <section className="lg:col-span-6 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                5. Append-Only Mito-MDP Capsule Ledger
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                ledgerCheck.valid
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  : "bg-rose-500/15 text-rose-300 border-rose-500/40"
              }`}
            >
              <CheckCircle2 className="w-3 h-3 inline mr-1" />
              {ledgerCheck.valid ? `VALID (${ledger.length})` : ledgerCheck.reason}
            </span>
          </div>

          <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
            {ledger
              .slice()
              .reverse()
              .map((entry) => (
                <div
                  key={entry.entryId}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1 text-[10px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-purple-300">
                      SEQ #{entry.seq} · {entry.entryId}
                    </span>
                    <span className="text-emerald-300">{entry.timestampBangkok}</span>
                  </div>
                  <div className="text-slate-300">
                    Sample: <span className="text-cyan-300">{entry.record.sample_id}</span> · Vesicle:{" "}
                    <span className="text-amber-300">{entry.record.vesicle_class}</span> · MDP:{" "}
                    <span className="text-purple-300">
                      {entry.record.mdp_name} ({entry.record.mdp_genomic_origin})
                    </span>
                  </div>
                  <div className="text-slate-400">
                    Ref: {entry.record.source_doi_pmid_pmcid} · Gate: {entry.validationDecision}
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
