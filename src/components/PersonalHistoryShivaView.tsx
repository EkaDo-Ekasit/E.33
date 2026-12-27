import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Brain,
  CheckCircle2,
  Download,
  HelpCircle,
  Lock,
  MapPin,
  Play,
  PlusCircle,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Split,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendPersonalHistoryEntry,
  DEFAULT_SHIVA_ARCHIVE_BLOCK,
  INITIAL_UNKNOWN_FIELDS,
  loadPersonalHistoryLedger,
  parsePersonalHistoryBlock,
  PersonalHistoryEventCategory,
  PersonalHistoryExportSummary,
  PersonalHistoryLedgerEntry,
  runAllPersonalHistorySelfTests,
  savePersonalHistoryLedger,
  SHIVA_FAMILY_ARCHIVE_SPEC,
  verifyPersonalHistoryLedger,
} from "../utils/personalHistoryShiva";

interface PersonalHistoryShivaViewProps {
  onSummaryChange?: (summary: PersonalHistoryExportSummary) => void;
  onEmitHistoryFrame?: (ledger: PersonalHistoryLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: PersonalHistoryLedgerEntry[],
    archiveId: string
  ) => void;
}

export const PersonalHistoryShivaView: React.FC<PersonalHistoryShivaViewProps> = ({
  onSummaryChange,
  onEmitHistoryFrame,
  onTriggerKhandhaIntake,
}) => {
  const [ledger, setLedger] = useState<PersonalHistoryLedgerEntry[]>(() =>
    loadPersonalHistoryLedger()
  );

  // Append-only addendum / clarification state
  const [recordId, setRecordId] = useState<string>(
    () => `PH-ADDENDUM-${String(loadPersonalHistoryLedger().length + 1).padStart(4, "0")}`
  );
  const [parentRecordId, setParentRecordId] = useState<string>(
    () => loadPersonalHistoryLedger()[loadPersonalHistoryLedger().length - 1]?.record.recordId ?? "PH-SHIVA-FAMILY-2025-001"
  );
  const [category, setCategory] =
    useState<PersonalHistoryEventCategory>("UNKNOWN_CLARIFICATION");
  const [yearLabel, setYearLabel] = useState<string>("2025 / B.E. 2568");
  const [yearBasis, setYearBasis] = useState<string>("INFERRED FROM CONTEXT");
  const [place, setPlace] = useState<string>(
    "เทวาลัยพระพิฆเนศบางใหญ่ · 6/39 ถนนกาญจนาภิเษก · เสาธงหิน / บางใหญ่ / นนทบุรี"
  );
  const [deityOrSite, setDeityOrSite] = useState<string>(
    "พระศิวะ + พระแม่อุมาเทวี (ปางครอบครัว)"
  );
  const [targetUnknownKey, setTargetUnknownKey] = useState<string>("temple_visit_date");
  const [summaryText, setSummaryText] = useState<string>(
    "บันทึกเพิ่มเติมจากผู้ใช้ (คงสถานะ USER-PROVIDED / NOT INDEPENDENTLY VERIFIED)"
  );
  const [verificationRef, setVerificationRef] = useState<string>(
    "USER_FOLLOWUP_UNVERIFIED"
  );
  const [lastHoldReasons, setLastHoldReasons] = useState<string[]>([]);

  const [blockText, setBlockText] = useState<string>(DEFAULT_SHIVA_ARCHIVE_BLOCK);
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllPersonalHistorySelfTests
  > | null>(null);

  const ledgerCheck = useMemo(() => verifyPersonalHistoryLedger(ledger), [ledger]);
  const parsedBlock = useMemo(() => parsePersonalHistoryBlock(blockText), [blockText]);

  const exportSummary: PersonalHistoryExportSummary = useMemo(() => {
    const head = ledger[ledger.length - 1];
    return {
      archiveId: SHIVA_FAMILY_ARCHIVE_SPEC.archiveId,
      yearLabel: `${SHIVA_FAMILY_ARCHIVE_SPEC.yearGregorian} / B.E. ${SHIVA_FAMILY_ARCHIVE_SPEC.yearBe}`,
      yearBasis: SHIVA_FAMILY_ARCHIVE_SPEC.yearBasis,
      sourceStatus: SHIVA_FAMILY_ARCHIVE_SPEC.sourceStatus,
      totalEntries: ledger.length,
      userReportedEventsCount: ledger.filter(
        (e) => e.record.category === "USER_REPORTED_EVENT"
      ).length,
      separateEventsCount: ledger.filter(
        (e) => e.record.category === "SEPARATE_EVENT"
      ).length,
      unknownFieldsCount: INITIAL_UNKNOWN_FIELDS.length,
      latestRecordId: head.record.recordId,
      headHash: head.entryHash,
      valid: ledgerCheck.valid,
    };
  }, [ledger, ledgerCheck.valid]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    savePersonalHistoryLedger(ledger);
  }, [ledger]);

  const handleRunSelfTest = () => {
    const report = runAllPersonalHistorySelfTests();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `Personal History Archive Self-Test: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(
        `Personal History Self-Test Failed (${report.passedCount}/${report.totalChecks})`
      );
    }
  };

  const handleAppendRecord = () => {
    if (!parsedBlock.valid) {
      const reason = parsedBlock.reason ?? "INTEGRITY_HOLD";
      setLastHoldReasons([reason]);
      toast.error(reason);
      return;
    }

    const lines = summaryText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const res = appendPersonalHistoryEntry(ledger, {
      recordId: recordId.trim(),
      parentRecordId: parentRecordId.trim(),
      category,
      yearLabel: yearLabel.trim(),
      yearBasis: yearBasis.trim(),
      place: place.trim(),
      deityOrSite: deityOrSite.trim(),
      summaryLines: lines,
      targetUnknownKey:
        category === "UNKNOWN_CLARIFICATION" ? targetUnknownKey : null,
      independentVerificationRef: verificationRef.trim(),
    });

    if (!res.ok) {
      setLastHoldReasons(res.holdReasons);
      toast.error(`FAIL-CLOSED HOLD: ${res.holdReasons[0] ?? "BLOCKED"}`);
      return;
    }

    setLastHoldReasons([]);
    setLedger(res.nextLedger);
    const nextNum = res.nextLedger.length + 1;
    setRecordId(`PH-ADDENDUM-${String(nextNum).padStart(4, "0")}`);
    setParentRecordId(res.nextLedger[res.nextLedger.length - 1].record.recordId);
    toast.success(`Appended SEQ=${res.nextLedger.length} (${recordId})`, {
      description:
        "ADD MORE, NEVER ERASE · USER-PROVIDED / NOT INDEPENDENTLY VERIFIED",
    });
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            spec: SHIVA_FAMILY_ARCHIVE_SPEC,
            unknownFields: INITIAL_UNKNOWN_FIELDS,
            summary: exportSummary,
            ledger,
          },
          null,
          2
        ),
      ],
      { type: "application/json;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `personal-history-shiva-family-2025-${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported Personal History JSON Archive");
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header Card */}
      <div className="bg-slate-900/90 border border-amber-500/40 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <BookOpen className="w-5 h-5 text-amber-400" />
              <h2 className="text-base font-bold text-white tracking-wide">
                {SHIVA_FAMILY_ARCHIVE_SPEC.archiveId}
              </h2>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold text-[11px]">
                YEAR: {SHIVA_FAMILY_ARCHIVE_SPEC.yearGregorian} / B.E.{" "}
                {SHIVA_FAMILY_ARCHIVE_SPEC.yearBe} ({SHIVA_FAMILY_ARCHIVE_SPEC.yearBasis})
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-200 font-bold text-[11px]">
                {SHIVA_FAMILY_ARCHIVE_SPEC.sourceStatus}
              </span>
            </div>
            <p className="text-slate-300 text-xs max-w-4xl">
              บันทึกประวัติส่วนบุคคลแบบแยกเหตุการณ์ชัดเจนโดยไม่สรุปความสัมพันธ์เชื่อมโยงข้ามเหตุการณ์ (
              <span className="text-amber-300 font-semibold">NO INFERRED RELATIONSHIP CONCLUSION</span>
              ) และรักษาข้อมูลต้นฉบับแบบ{" "}
              <span className="text-emerald-300 font-semibold">ADD MORE, NEVER ERASE</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTest}
              className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run Self-Test (8/8)
            </button>
            <button
              type="button"
              onClick={() => onEmitHistoryFrame?.(ledger)}
              className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" /> Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, SHIVA_FAMILY_ARCHIVE_SPEC.archiveId)
              }
              className="px-3 py-1.5 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-3.5 h-3.5" /> Log Khandha Intake
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>
        </div>

        {/* Integrity Guards */}
        <div className="flex flex-wrap gap-2 text-[11px]">
          {SHIVA_FAMILY_ARCHIVE_SPEC.integrityRules.map((rule) => (
            <span
              key={rule}
              className="px-2.5 py-0.5 rounded bg-slate-950/80 border border-amber-500/30 text-amber-200 flex items-center gap-1.5"
            >
              <Lock className="w-3 h-3 text-amber-400" />
              {rule}
            </span>
          ))}
          <span className="px-2.5 py-0.5 rounded bg-slate-950/80 border border-slate-800 text-slate-300 flex items-center gap-1.5">
            {ledgerCheck.valid ? (
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            ) : (
              <ShieldAlert className="w-3 h-3 text-rose-400" />
            )}
            SHA-256 Chain: {ledgerCheck.valid ? `VALID (${ledger.length})` : "BROKEN"}
          </span>
        </div>
      </div>

      {/* Self-Test Panel */}
      {selfTestReport && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Personal History Self-Test ({selfTestReport.passedCount}/
              {selfTestReport.totalChecks} Passed)
            </span>
            <span
              className={`px-2 py-0.5 rounded font-bold ${
                selfTestReport.allPassed
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
              }`}
            >
              {selfTestReport.allPassed ? "ALL PASS" : "FAIL"}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {selfTestReport.checks.map((c) => (
              <div
                key={c.id}
                className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex items-start justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-slate-200">
                    #{c.id} {c.name}
                  </div>
                  <div className="text-[11px] text-slate-400 break-all">{c.detail}</div>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    c.status === "PASS"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Strictly Separated Events Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-stretch">
        {/* Event A: USER-REPORTED EVENT */}
        <div className="lg:col-span-5 bg-slate-900 border border-amber-500/30 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold text-[11px]">
              USER-REPORTED EVENT
            </span>
            <span className="text-[10px] text-slate-400">
              YEAR: 2025 / B.E. 2568 (INFERRED FROM CONTEXT)
            </span>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
            <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
              <MapPin className="w-3 h-3 text-amber-400" /> PLACE & DEITY
            </div>
            <div className="text-slate-100 font-bold">
              {SHIVA_FAMILY_ARCHIVE_SPEC.place.name}
            </div>
            <div className="text-slate-300">
              {SHIVA_FAMILY_ARCHIVE_SPEC.place.address} ·{" "}
              {SHIVA_FAMILY_ARCHIVE_SPEC.place.subdistrict} /{" "}
              {SHIVA_FAMILY_ARCHIVE_SPEC.place.district} /{" "}
              {SHIVA_FAMILY_ARCHIVE_SPEC.place.province}
            </div>
            <div className="text-amber-300 font-semibold pt-1">
              DEITY: {SHIVA_FAMILY_ARCHIVE_SPEC.deity.names} · FORM:{" "}
              {SHIVA_FAMILY_ARCHIVE_SPEC.deity.form}
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1 text-slate-200 leading-relaxed">
            <div>ผู้ใช้เล่าว่าได้ขอพรต่อพระศิวะ</div>
            <div>และในปีเดียวกันยอมสละสิ่งที่เคยขอพร</div>
            <div>โดยระบุว่าเป็นการผิดคำเพราะตัวเอง</div>
            <div>เพื่อให้บางอย่างขาดออกจากกัน</div>
          </div>

          <div className="text-[10px] text-rose-300">
            SOURCE STATUS: USER-PROVIDED / NOT INDEPENDENTLY VERIFIED
          </div>
        </div>

        {/* Visual Separation Boundary */}
        <div className="lg:col-span-1 flex lg:flex-col items-center justify-center gap-2 py-2">
          <div className="flex-1 w-full lg:w-px h-px lg:h-full bg-rose-500/40" />
          <div className="px-2 py-1.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-200 text-[10px] font-bold text-center flex lg:flex-col items-center gap-1 shrink-0">
            <Split className="w-3.5 h-3.5 text-rose-400" />
            <span>SEPARATE</span>
            <span className="text-[9px] text-rose-300">NO INFERRED LINK</span>
          </div>
          <div className="flex-1 w-full lg:w-px h-px lg:h-full bg-rose-500/40" />
        </div>

        {/* Event B: SEPARATE EVENT */}
        <div className="lg:col-span-5 bg-slate-900 border border-cyan-500/30 rounded-2xl p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 font-bold text-[11px]">
                SEPARATE EVENT
              </span>
              <span className="text-[10px] text-slate-400">
                ISOLATED RECORD (UNLINKED)
              </span>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
              <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
                <MapPin className="w-3 h-3 text-cyan-400" /> SITE
              </div>
              <div className="text-slate-100 font-bold">ศาลหลักเมืองนนทบุรี</div>
              <div className="text-cyan-300">ไปกับภรรยาเก่า 7 ครั้ง ทุกวันอาทิตย์ เพื่อขอพร</div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-300 leading-relaxed">
              ถูกจัดเก็บแยกเป็นเหตุการณ์อิสระ ตามกฎ{" "}
              <span className="text-rose-300 font-semibold">
                NO INFERRED RELATIONSHIP CONCLUSION
              </span>{" "}
              ไม่เชื่อมโยงเชิงสาเหตุหรือผลลัพธ์กับเหตุการณ์ที่เทวาลัยพระพิฆเนศบางใหญ่
            </div>
          </div>

          <div className="text-[10px] text-rose-300">
            SOURCE STATUS: USER-PROVIDED / NOT INDEPENDENTLY VERIFIED
          </div>
        </div>
      </div>

      {/* Explicit UNKNOWN Registry */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-amber-400" />
            UNKNOWN Registry ({INITIAL_UNKNOWN_FIELDS.length} Non-Fabricated Gaps)
          </h3>
          <span className="text-[11px] text-slate-400">
            Preserved as UNKNOWN until verified primary context is added
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {INITIAL_UNKNOWN_FIELDS.map((item) => (
            <div
              key={item.key}
              className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1"
            >
              <div className="text-[10px] text-amber-300 font-bold">{item.status}</div>
              <div className="text-slate-100 font-semibold">{item.label}</div>
              <div className="text-[10px] text-slate-500">key: {item.key}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Append Form + Block Verifier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-amber-400" />
            Append Record / Addendum (ADD MORE, NEVER ERASE)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">New Record ID</span>
              <input
                type="text"
                value={recordId}
                onChange={(e) => setRecordId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Parent Record ID</span>
              <select
                value={parentRecordId}
                onChange={(e) => setParentRecordId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-amber-500"
              >
                {ledger.map((e) => (
                  <option key={e.record.recordId} value={e.record.recordId}>
                    SEQ {e.seq}: {e.record.recordId}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Event Category</span>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as PersonalHistoryEventCategory)
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="UNKNOWN_CLARIFICATION">UNKNOWN_CLARIFICATION</option>
                <option value="USER_REPORTED_EVENT">USER_REPORTED_EVENT</option>
                <option value="SEPARATE_EVENT">SEPARATE_EVENT</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">
                Target UNKNOWN Field (if clarification)
              </span>
              <select
                value={targetUnknownKey}
                onChange={(e) => setTargetUnknownKey(e.target.value)}
                disabled={category !== "UNKNOWN_CLARIFICATION"}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 disabled:opacity-50 focus:outline-none focus:border-amber-500"
              >
                {INITIAL_UNKNOWN_FIELDS.map((u) => (
                  <option key={u.key} value={u.key}>
                    {u.label} ({u.key})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Year & Year Basis</span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={yearLabel}
                  onChange={(e) => setYearLabel(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200"
                />
                <input
                  type="text"
                  value={yearBasis}
                  onChange={(e) => setYearBasis(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200"
                />
              </div>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">
                Verification Reference (Pending)
              </span>
              <input
                type="text"
                value={verificationRef}
                onChange={(e) => setVerificationRef(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Place</span>
              <input
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Deity / Form / Site</span>
              <input
                type="text"
                value={deityOrSite}
                onChange={(e) => setDeityOrSite(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">
              Summary Lines (Blocks inferred relationship conclusions)
            </span>
            <textarea
              rows={2}
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-amber-500"
            />
          </label>

          {lastHoldReasons.length > 0 && (
            <div className="bg-rose-950/60 border border-rose-500/40 rounded-xl p-3 space-y-1 text-rose-200">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                FAIL-CLOSED INTEGRITY HOLD
              </div>
              {lastHoldReasons.map((r, i) => (
                <div key={i} className="text-[11px]">
                  • {r}
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              Always retains USER-PROVIDED / NOT INDEPENDENTLY VERIFIED & NO INFERRED RELATIONSHIP CONCLUSION.
            </span>
            <button
              type="button"
              onClick={handleAppendRecord}
              className="px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 border border-amber-400/50 rounded-xl font-bold flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-amber-300" />
              Append Addendum (SHA-256)
            </button>
          </div>
        </div>

        {/* Canonical Archive Block Verifier */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" />
                Canonical Record Block
              </h3>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  parsedBlock.valid
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                }`}
              >
                {parsedBlock.valid ? "VERIFIED FORMAT" : "HOLD"}
              </span>
            </div>

            <textarea
              rows={15}
              value={blockText}
              onChange={(e) => setBlockText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-200 text-[11px] leading-relaxed focus:outline-none focus:border-amber-500"
            />

            {!parsedBlock.valid && (
              <div className="bg-rose-950/50 border border-rose-500/40 rounded-lg p-2.5 text-rose-200 text-[11px]">
                {parsedBlock.reason}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[11px] text-slate-400">
            <span>ADD MORE, NEVER ERASE</span>
            <button
              type="button"
              onClick={() => setBlockText(DEFAULT_SHIVA_ARCHIVE_BLOCK)}
              className="text-amber-300 hover:underline cursor-pointer"
            >
              Restore Original Text
            </button>
          </div>
        </div>
      </div>

      {/* Append-Only SHA-256 Archive Log */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            Append-Only SHA-256 Archive Log ({ledger.length} entries)
          </h3>
          <span className="text-[11px] text-slate-400">
            Newest first · Original records immutable
          </span>
        </div>

        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {[...ledger].reverse().map((entry) => (
            <div
              key={entry.entryId}
              className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold">
                    SEQ {entry.seq}
                  </span>
                  <span className="font-bold text-white">{entry.record.recordId}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                    {entry.record.category}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Parent: {entry.record.parentRecordId}
                  </span>
                </div>
                <span className="text-[10px] text-rose-300 font-bold">
                  {entry.record.sourceStatus}
                </span>
              </div>

              <div className="text-slate-300 text-[11px]">
                <span className="text-slate-500">Place:</span> {entry.record.place} ·{" "}
                <span className="text-slate-500">Year:</span> {entry.record.yearLabel} (
                {entry.record.yearBasis})
              </div>

              <div className="text-slate-100 text-[11px]">
                {entry.record.summaryLines.join(" / ")}
              </div>

              <div className="text-[10px] text-slate-500 break-all">
                PREV: {entry.previousHash} · SHA-256:{" "}
                <span className="text-amber-300">{entry.entryHash}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
