import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileText,
  FolderLock,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  StepForward,
  Terminal,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import {
  appendNebulaLabLedgerEntry,
  buildNebulaLabSe33Frame,
  createInitialNebulaLabState,
  formatEventsJsonl,
  loadPersistedNebulaLabBundle,
  NEBULA_LAB_DEFAULT_SAMPLE_CONTENT,
  NEBULA_LAB_EVENTS_PATH,
  NEBULA_LAB_GOVERNANCE,
  NEBULA_LAB_PYTHON_SOURCE,
  NEBULA_LAB_ROOT,
  NEBULA_LAB_SAMPLE_PATH,
  NEBULA_LAB_SANDBOX_DIR,
  NebulaLabExportSummary,
  NebulaLabLedgerEntry,
  NebulaLabStage,
  NebulaLabState,
  resolveSandboxPath,
  runAllNebulaLabSelfTests,
  runFullNebulaLabSimulation,
  savePersistedNebulaLabBundle,
  stepNebulaLabSimulation,
  summarizeNebulaLabForExport,
  verifyNebulaLabLedger,
  verifySampleIntegrity,
} from "../utils/nebulaSafeLab";

interface NebulaSafeLabViewProps {
  onSummaryChange?: (summary: NebulaLabExportSummary) => void;
  onEmitFrame?: (frame: SE33FrameData, state: NebulaLabState) => void;
  onTriggerKhandhaIntake?: (
    ledger: NebulaLabLedgerEntry[],
    state: NebulaLabState,
    label: string
  ) => void;
  onTriggerMasterExport?: () => void;
}

const STAGES: ReadonlyArray<{
  id: NebulaLabStage;
  label: string;
  desc: string;
}> = [
  { id: "LAB_INITIALIZED", label: "1. LAB_INITIALIZED", desc: 'record("LAB_INITIALIZED", "NEBULA")' },
  { id: "LOADER_START", label: "2. LOADER_START", desc: "loader() → return payload" },
  { id: "PAYLOAD_EXECUTED", label: "3. PAYLOAD_EXECUTED", desc: "Write virtual sample.txt + SHA-256" },
  { id: "SIMULATION_COMPLETE", label: "4. SIMULATION_COMPLETE", desc: "No external access" },
];

export const NebulaSafeLabView: React.FC<NebulaSafeLabViewProps> = ({
  onSummaryChange,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
}) => {
  const initialBundle = useMemo(() => loadPersistedNebulaLabBundle(), []);
  const [labState, setLabState] = useState<NebulaLabState>(initialBundle.state);
  const [ledger, setLedger] = useState<NebulaLabLedgerEntry[]>(initialBundle.ledger);
  const [showPythonSource, setShowPythonSource] = useState(false);
  const [pathTestInput, setPathTestInput] = useState("../events.jsonl");
  const [lastPathGuardResult, setLastPathGuardResult] = useState<{
    input: string;
    allowed: boolean;
    message: string;
  } | null>(null);
  const seqRef = useRef<bigint>(97000n);

  const selfTests = useMemo(() => runAllNebulaLabSelfTests(), []);
  const ledgerVerify = useMemo(() => verifyNebulaLabLedger(ledger), [ledger]);
  const integrity = useMemo(() => verifySampleIntegrity(labState), [labState]);
  const jsonlOutput = useMemo(
    () => formatEventsJsonl(labState.events),
    [labState.events]
  );
  const exportSummary = useMemo(
    () => summarizeNebulaLabForExport(labState, ledger),
    [labState, ledger]
  );

  useEffect(() => {
    savePersistedNebulaLabBundle({
      state: labState,
      ledger,
      summary: exportSummary,
    });
    onSummaryChange?.(exportSummary);
  }, [labState, ledger, exportSummary, onSummaryChange]);

  const appendLog = (
    category: NebulaLabLedgerEntry["category"],
    targetRef: string,
    dedupKey: string,
    summary: string
  ) => {
    setLedger((prev) => {
      const res = appendNebulaLabLedgerEntry(prev, {
        category,
        targetRef,
        dedupKey,
        summary,
      });
      return res.ledger;
    });
  };

  const handleRunFull = () => {
    const res = runFullNebulaLabSimulation(labState);
    setLabState(res.state);
    appendLog(
      "LAB_RUN",
      NEBULA_LAB_SAMPLE_PATH,
      `NEBULA_LAB:RUN:${res.state.runCount}:${res.digest.slice(0, 12)}`,
      `Run #${res.state.runCount} completed 4/4 stages — SHA-256 ${res.digest.slice(0, 14)}... (No external access)`
    );
    toast.success("จำลอง NEBULA_MALWARE_LAB ครบ 4 ขั้นตอนแล้ว", {
      description: `Run #${res.state.runCount} • No external access • SHA-256 verified`,
    });
  };

  const handleStepNext = () => {
    const res = stepNebulaLabSimulation(labState);
    setLabState(res.state);
    appendLog(
      "LAB_STEP",
      res.emittedEvent.event,
      `NEBULA_LAB:STEP:${res.emittedEvent.seq}:${res.emittedEvent.event}`,
      `Step #${res.emittedEvent.seq}: ${res.emittedEvent.event} (Run #${res.state.runCount})`
    );
  };

  const handleResetSandbox = () => {
    const reset = createInitialNebulaLabState();
    setLabState(reset);
    appendLog(
      "LAB_RESET",
      NEBULA_LAB_SANDBOX_DIR,
      `NEBULA_LAB:RESET:${Date.now()}`,
      "Virtual sandbox cleared (ledger preserved append-only)"
    );
    toast.info("รีเซ็ตพื้นที่จำลอง Sandbox แล้ว", {
      description: "ประวัติ SHA-256 Ledger ยังคงถูกเก็บรักษาแบบ Append-Only",
    });
  };

  const handleRestoreDefaultSample = () => {
    if (!labState.virtualFileExists) return;
    setLabState((prev) => ({
      ...prev,
      virtualFileContent: NEBULA_LAB_DEFAULT_SAMPLE_CONTENT,
    }));
  };

  const handleTestPathGuard = (e: React.FormEvent) => {
    e.preventDefault();
    const check = resolveSandboxPath(pathTestInput);
    setLastPathGuardResult({
      input: pathTestInput,
      allowed: check.allowed,
      message: check.allowed
        ? `อนุญาต: ${check.resolvedPath}`
        : `บล็อก: ${check.reason}`,
    });
    if (!check.allowed) {
      setLabState((prev) => ({
        ...prev,
        blockedTraversalAttempts: prev.blockedTraversalAttempts + 1,
      }));
      appendLog(
        "LAB_GUARD_BLOCK",
        pathTestInput.slice(0, 48),
        `NEBULA_LAB:GUARD:${pathTestInput}:${Date.now()}`,
        `Blocked path traversal attempt "${pathTestInput.slice(0, 40)}" (${check.reason})`
      );
    }
  };

  const handleEmitFrameClick = () => {
    seqRef.current += 1n;
    const { frame } = buildNebulaLabSe33Frame(labState, seqRef.current);
    onEmitFrame?.(frame, labState);
  };

  const handleDownloadFile = (filename: string, content: string, mime: string) => {
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`ดาวน์โหลด ${filename} แล้ว`);
    } catch {
      toast.error(`ไม่สามารถดาวน์โหลด ${filename} ได้`);
    }
  };

  const handleCopyPython = async () => {
    try {
      await navigator.clipboard.writeText(NEBULA_LAB_PYTHON_SOURCE);
      toast.success("คัดลอกโค้ด Python แล้ว");
    } catch {
      toast.error("ไม่สามารถคัดลอกได้");
    }
  };

  const stageOrderIndex = STAGES.findIndex((s) => s.id === labState.stage);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-emerald-950/35 border border-emerald-500/30 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                MODULE 57 • {NEBULA_LAB_ROOT}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-cyan-500/15 text-cyan-200 border border-cyan-400/40">
                NO_EXTERNAL_ACCESS = TRUE
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-950/80 text-slate-300 border border-slate-700">
                Runs: #{labState.runCount} • Events: {labState.events.length}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <FolderLock className="w-6 h-6 text-emerald-400" />
              NEBULA Safe Sandbox Lab (จำลองการบันทึกเหตุการณ์และ SHA-256)
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">
              ระบบจำลองแบบแยกส่วนในเบราว์เซอร์ที่ถอดแบบจากสคริปต์ Python <code className="text-emerald-300 font-mono">{NEBULA_LAB_ROOT}</code>{" "}
              ทำงานครบ 4 ขั้นตอน (<code className="text-cyan-300 font-mono">LAB_INITIALIZED → LOADER_START → PAYLOAD_EXECUTED → SIMULATION_COMPLETE</code>)
              โดยไม่แตะไฟล์เครื่องจริงและไม่เชื่อมต่อเครือข่ายภายนอก
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunFull}
              className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-100 border border-emerald-400/60 flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Run Full Simulation
            </button>
            <button
              type="button"
              onClick={handleStepNext}
              className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 border border-cyan-400/50 flex items-center gap-1.5 cursor-pointer"
            >
              <StepForward className="w-3.5 h-3.5" /> Step Next
            </button>
            <button
              type="button"
              onClick={() => setShowPythonSource((v) => !v)}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-violet-300" />
              {showPythonSource ? "ซ่อน Python" : "ดูโค้ด Python"}
            </button>
            <button
              type="button"
              onClick={handleResetSandbox}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> รีเซ็ต Sandbox
            </button>
          </div>
        </div>

        {/* 4-Stage Pipeline */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {STAGES.map((stage, idx) => {
            const isActive = labState.stage === stage.id;
            const isDone = stageOrderIndex > idx || labState.stage === "SIMULATION_COMPLETE";
            return (
              <div
                key={stage.id}
                className={`rounded-xl p-3 border font-mono transition ${
                  isActive
                    ? "bg-emerald-500/20 border-emerald-400/70 text-emerald-100"
                    : isDone
                      ? "bg-cyan-500/10 border-cyan-500/40 text-cyan-100"
                      : "bg-slate-950/70 border-slate-800 text-slate-400"
                }`}
              >
                <div className="text-xs font-bold flex items-center justify-between">
                  <span>{stage.label}</span>
                  {(isActive || isDone) && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                </div>
                <div className="text-[10px] opacity-80 mt-1">{stage.desc}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Collapsible Python Source */}
      {showPythonSource && (
        <div className="bg-slate-950/90 border border-violet-500/30 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-violet-300 flex items-center gap-2">
              <Terminal className="w-4 h-4" /> ต้นฉบับสคริปต์ Python ({NEBULA_LAB_ROOT})
            </span>
            <button
              type="button"
              onClick={handleCopyPython}
              className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" /> คัดลอก
            </button>
          </div>
          <pre className="text-[11px] font-mono text-slate-200 overflow-x-auto bg-slate-900/90 border border-slate-800 rounded-xl p-3 leading-relaxed">
            {NEBULA_LAB_PYTHON_SOURCE}
          </pre>
        </div>
      )}

      {/* Main Grid: Virtual Sandbox FS + JSONL Event Log */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Virtual Sandbox Filesystem & Tamper Test */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              Virtual Filesystem ({NEBULA_LAB_SANDBOX_DIR}/)
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                integrity.status === "INTACT"
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
                  : integrity.status === "MODIFIED"
                    ? "bg-amber-500/20 text-amber-200 border-amber-400/50"
                    : "bg-slate-800 text-slate-400 border-slate-700"
              }`}
            >
              {integrity.status === "INTACT"
                ? "SHA-256 INTACT"
                : integrity.status === "MODIFIED"
                  ? "SHA-256 MODIFIED (TAMPER DETECTED)"
                  : "NO SAMPLE YET"}
            </span>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 text-[11px] font-mono text-slate-300 space-y-1">
            <div>📁 {NEBULA_LAB_ROOT}/</div>
            <div className="pl-4">
              📄 events.jsonl{" "}
              <span className="text-cyan-300">({labState.events.length} lines)</span>
            </div>
            <div className="pl-4">📁 sandbox/</div>
            <div className="pl-8">
              {labState.virtualFileExists ? (
                <span className="text-emerald-300">
                  📄 sample.txt ({labState.virtualFileContent.length} bytes)
                </span>
              ) : (
                <span className="text-slate-500">
                  (ว่าง — กด Run Full Simulation หรือ Step ถึง PAYLOAD_EXECUTED)
                </span>
              )}
            </div>
          </div>

          {/* Virtual sample.txt editor for tamper check */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-300">
                เนื้อหาไฟล์จำลอง <code className="text-emerald-300">sample.txt</code> (แก้เพื่อทดสอบตรวจจับการเปลี่ยนแปลง SHA-256)
              </span>
              {labState.virtualFileExists && (
                <button
                  type="button"
                  onClick={handleRestoreDefaultSample}
                  className="text-cyan-300 hover:underline cursor-pointer"
                >
                  คืนค่าเดิม
                </button>
              )}
            </div>
            <textarea
              value={labState.virtualFileContent}
              onChange={(e) =>
                setLabState((prev) => ({
                  ...prev,
                  virtualFileExists: e.target.value.length > 0 || prev.virtualFileExists,
                  virtualFileContent: e.target.value,
                }))
              }
              rows={2}
              placeholder="ยังไม่มีไฟล์ — กด Run Full Simulation เพื่อสร้างไฟล์จำลอง"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs font-mono text-emerald-200 focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 text-[11px] font-mono">
            <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
              <div className="text-slate-400 text-[10px]">Expected SHA-256 (จาก PAYLOAD_EXECUTED)</div>
              <div className="text-emerald-300 break-all mt-0.5">
                {integrity.expectedHash ?? "-"}
              </div>
            </div>
            <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
              <div className="text-slate-400 text-[10px]">Current SHA-256 (คำนวณสด)</div>
              <div
                className={`break-all mt-0.5 ${
                  integrity.status === "MODIFIED"
                    ? "text-amber-300 font-bold"
                    : "text-cyan-300"
                }`}
              >
                {integrity.currentHash ?? "-"}
              </div>
            </div>
          </div>

          {integrity.status === "MODIFIED" && (
            <div className="bg-amber-950/45 border border-amber-500/40 rounded-xl p-3 flex items-start gap-2 text-xs font-mono text-amber-100">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                ตรวจพบเนื้อหา sample.txt เปลี่ยนแปลงจากค่าแฮชที่บันทึกไว้ใน PAYLOAD_EXECUTED
              </span>
            </div>
          )}

          {/* Path Confinement Guard Tester */}
          <form onSubmit={handleTestPathGuard} className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-300 font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                ทดสอบเกราะป้องกัน Path Traversal
              </span>
              <span className="text-rose-300">
                Blocked: {labState.blockedTraversalAttempts}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={pathTestInput}
                onChange={(e) => setPathTestInput(e.target.value)}
                placeholder="../events.jsonl หรือ sample.txt"
                className="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-900 text-white border border-slate-700 focus:outline-none focus:border-rose-400"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 border border-rose-400/40 cursor-pointer"
              >
                ทดสอบ
              </button>
            </div>
            {lastPathGuardResult && (
              <div
                className={`text-[11px] font-mono ${
                  lastPathGuardResult.allowed ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {lastPathGuardResult.message}
              </div>
            )}
          </form>

          {/* Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleEmitFrameClick}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" /> ส่ง S.E.33
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(ledger, labState, `RUN_${labState.runCount}`)
              }
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-400/40 flex items-center justify-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> เข้า Khandha
            </button>
            <button
              type="button"
              onClick={() =>
                handleDownloadFile(
                  "sample.txt",
                  labState.virtualFileContent || NEBULA_LAB_DEFAULT_SAMPLE_CONTENT,
                  "text/plain;charset=utf-8"
                )
              }
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" /> sample.txt
            </button>
            <button
              type="button"
              onClick={onTriggerMasterExport}
              disabled={!onTriggerMasterExport}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-200 border border-emerald-400/40 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>

        {/* Live Virtual events.jsonl Console */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              Append-Only Log ({NEBULA_LAB_EVENTS_PATH})
            </h3>
            <button
              type="button"
              onClick={() =>
                handleDownloadFile(
                  "events.jsonl",
                  jsonlOutput,
                  "application/x-ndjson;charset=utf-8"
                )
              }
              disabled={labState.events.length === 0}
              className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 text-cyan-200 border border-cyan-400/40 flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> Download events.jsonl
            </button>
          </div>

          {labState.events.length === 0 ? (
            <div className="flex-1 min-h-56 bg-slate-950/75 border border-slate-800 rounded-xl flex items-center justify-center p-6 text-xs font-mono text-slate-500 text-center">
              ยังไม่มีเหตุการณ์ใน events.jsonl — กด &quot;Run Full Simulation&quot; เพื่อจำลองการทำงานของสคริปต์
            </div>
          ) : (
            <pre className="flex-1 min-h-56 max-h-96 overflow-auto bg-slate-950/90 border border-slate-800 rounded-xl p-3 text-[11px] font-mono text-cyan-200 leading-relaxed whitespace-pre-wrap break-all">
              {jsonlOutput}
            </pre>
          )}

          <div className="text-[11px] font-mono text-slate-400 bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              ปลอดภัย 100%: ทำงานเฉพาะในหน่วยความจำและ <code className="text-slate-200">localStorage</code> ของเบราว์เซอร์เท่านั้น
              ไม่มีการเรียกเครือข่ายภายนอก ไม่มีการรันไบนารีหรือแตะต้องระบบปฏิบัติการ
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Self-Tests & SHA-256 Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Safe Sandbox Self-Tests (NML_01..NML_06)
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
              {selfTests.passedCount}/{selfTests.totalCount} PASS
            </span>
          </div>
          <div className="space-y-1.5">
            {selfTests.results.map((r) => (
              <div
                key={r.id}
                className="flex items-start justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 text-[11px] font-mono"
              >
                <div>
                  <span className="text-cyan-300 font-bold">{r.id}</span>{" "}
                  <span className="text-slate-200">{r.name}</span>
                  <div className="text-[10px] text-slate-500">{r.detail}</div>
                </div>
                <span
                  className={
                    r.passed ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"
                  }
                >
                  {r.passed ? "PASS" : "FAIL"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-violet-400" />
              SHA-256 Sandbox Audit Ledger
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {NEBULA_LAB_GOVERNANCE.storage} • {ledgerVerify.headHash.slice(0, 10)}
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
            {[...ledger].reverse().slice(0, 20).map((row) => (
              <div
                key={`${row.index}-${row.entryHash}`}
                className="bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 text-[11px] font-mono space-y-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-violet-300 font-bold">
                    #{row.index} {row.category}
                  </span>
                  <span className="text-slate-500">
                    {row.entryHash.slice(0, 10)}
                  </span>
                </div>
                <div className="text-slate-200">{row.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
