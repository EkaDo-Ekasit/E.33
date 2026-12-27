import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Play,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import {
  appendNebulaCoreEntry,
  buildNebulaCoreSe33Frame,
  buildNebulaHexDump,
  EVIDENCE_STATE_LABELS,
  loadPersistedNebulaCoreBundle,
  NEBULA_CIRCUIT_REGISTRY,
  NEBULA_CORE_GOVERNANCE,
  NEBULA_CORE_SOURCE_SHA256,
  NEBULA_RELATION_REGISTRY,
  NebulaCoreExportSummary,
  NebulaCoreLedgerEntry,
  NebulaEvidenceState,
  nebulaUnifiedInit,
  nebulaUnifiedRun,
  nebulaUnifiedScan,
  NebulaVmState,
  runAllNebulaCoreSelfTests,
  savePersistedNebulaCoreBundle,
  summarizeEvidenceDistribution,
  summarizeNebulaCoreForExport,
  verifyNebulaCoreLedger,
} from "../utils/nebulaUnifiedCore";

interface NebulaUnifiedCoreViewProps {
  onSummaryChange?: (summary: NebulaCoreExportSummary) => void;
  onEmitFrame?: (frame: SE33FrameData, vm: NebulaVmState) => void;
  onTriggerKhandhaIntake?: (
    ledger: NebulaCoreLedgerEntry[],
    vm: NebulaVmState,
    label: string
  ) => void;
  onTriggerMasterExport?: () => void;
}

type HexSection =
  | "circuit_registry"
  | "relation_registry"
  | "nebula_state"
  | "event_ledger";

function evidenceBadgeClass(state: NebulaEvidenceState): string {
  switch (state) {
    case 1:
      return "border-emerald-400/50 bg-emerald-500/20 text-emerald-200";
    case 2:
      return "border-sky-400/50 bg-sky-500/20 text-sky-200";
    case 3:
      return "border-amber-400/50 bg-amber-500/20 text-amber-200";
    case 4:
      return "border-rose-400/50 bg-rose-500/20 text-rose-200";
    case 5:
      return "border-violet-400/50 bg-violet-500/20 text-violet-200";
    default:
      return "border-slate-600 bg-slate-800 text-slate-300";
  }
}

export const NebulaUnifiedCoreView: React.FC<NebulaUnifiedCoreViewProps> = ({
  onSummaryChange,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
}) => {
  const initialBundle = useMemo(() => loadPersistedNebulaCoreBundle(), []);
  const [vm, setVm] = useState<NebulaVmState>(initialBundle.vm);
  const [ledger, setLedger] = useState<NebulaCoreLedgerEntry[]>(
    initialBundle.ledger
  );
  const [hexSection, setHexSection] = useState<HexSection>("relation_registry");
  const [noteInput, setNoteInput] = useState<string>("");
  const [faultResult, setFaultResult] = useState<{
    scanned: number;
    issues: number;
  } | null>(null);
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllNebulaCoreSelfTests()
  );
  const seqRef = useRef<bigint>(91000n);

  const evidenceDist = useMemo(() => summarizeEvidenceDistribution(), []);
  const verify = useMemo(() => verifyNebulaCoreLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeNebulaCoreForExport(ledger, vm),
    [ledger, vm]
  );
  const hexRows = useMemo(
    () => buildNebulaHexDump(hexSection, vm),
    [hexSection, vm]
  );

  useEffect(() => {
    savePersistedNebulaCoreBundle(ledger, vm, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, vm, exportSummary, onSummaryChange]);

  const appendLog = (
    category: NebulaCoreLedgerEntry["category"],
    targetRef: string,
    dedupKey: string,
    summary: string
  ) => {
    setLedger((prev) => {
      const res = appendNebulaCoreEntry(prev, {
        category,
        targetRef,
        dedupKey,
        summary,
      });
      return res.appended ? res.ledger : prev;
    });
  };

  const handleInit = () => {
    const fresh = nebulaUnifiedInit();
    setVm(fresh);
    setFaultResult(null);
    appendLog(
      "CORE_INIT",
      "nebula_unified_init",
      `NC_INIT:${Date.now()}`,
      "Reset VM via nebula_unified_init() -> cycles=0, events=0"
    );
    toast.info("รีเซ็ตสถานะ VM ด้วย nebula_unified_init() แล้ว");
  };

  const handleScan = () => {
    const res = nebulaUnifiedScan(vm);
    setVm(res.vm);
    appendLog(
      "SCAN",
      "nebula_unified_scan",
      `NC_SCAN:${res.scannedCount}:${res.issueCount}:${vm.cycles}`,
      `Scanned ${res.scannedCount} relations -> issues=${res.issueCount}`
    );
    toast.success(`Scan เสร็จสิ้น: ${res.scannedCount} รายการ / issues=${res.issueCount}`);
  };

  const handleRunCycles = (count: number, label: string) => {
    let cur = vm;
    let totalAppended = 0;
    let totalDropped = 0;
    for (let i = 0; i < count; i++) {
      const r = nebulaUnifiedRun(cur);
      cur = r.vm;
      totalAppended += r.appendedInCycle;
      totalDropped += r.droppedInCycle;
    }
    setVm(cur);
    appendLog(
      "RUN_CYCLE",
      "nebula_unified_run",
      `NC_RUN:${cur.cycles}:${cur.eventCount}:${cur.droppedEvents}`,
      `${label}: cycles=${cur.cycles}, +${totalAppended} events (cap ${cur.eventCount}/128, dropped=${totalDropped})`
    );
    if (totalDropped > 0) {
      toast.warning(
        `รันถึงความจุ Event Ledger 128/128 แล้ว (บันทึกเพิ่ม ${totalAppended}, เต็ม/ตัดทิ้ง ${totalDropped})`
      );
    } else {
      toast.success(`รัน ${count} รอบสำเร็จ (รอบที่ #${cur.cycles}, events=${cur.eventCount}/128)`);
    }
  };

  const handleSaturationTest = () => {
    let cur = nebulaUnifiedInit();
    for (let i = 0; i < 26; i++) {
      cur = nebulaUnifiedRun(cur).vm;
    }
    setVm(cur);
    appendLog(
      "FAULT_TEST",
      "EVENT_LEDGER_128_CAP",
      `NC_SAT:${cur.cycles}:${cur.eventCount}:${cur.droppedEvents}`,
      `Saturation test (26 cycles = 130 requested): stored=${cur.eventCount}/128, dropped=${cur.droppedEvents}`
    );
    toast.warning(
      `ทดสอบเต็มความจุ 26 รอบ: เก็บได้ ${cur.eventCount}/128 และส่งกลับ event_full (0) จำนวน ${cur.droppedEvents} ครั้ง`
    );
  };

  const handleFaultSandbox = () => {
    const res = nebulaUnifiedScan(nebulaUnifiedInit(), [
      ...NEBULA_RELATION_REGISTRY,
      {
        index: 12,
        sourceId: 901,
        targetId: 902,
        circuitId: 0,
        evidenceState: 0,
        evidenceLabel: "UNKNOWN",
      },
      {
        index: 13,
        sourceId: 903,
        targetId: 904,
        circuitId: 99,
        evidenceState: 0,
        evidenceLabel: "UNKNOWN",
      },
    ]);
    setFaultResult({ scanned: res.scannedCount, issues: res.issueCount });
    appendLog(
      "FAULT_TEST",
      "INVALID_CIRCUIT_SANDBOX",
      `NC_FAULT:${res.scannedCount}:${res.issueCount}`,
      `Non-destructive sandbox scan with circuit_id 0 & 99 -> scanned=${res.scannedCount}, issues=${res.issueCount}`
    );
    toast.success(`Sandbox ตรวจพบ circuit_id ผิดพลาด ${res.issueCount} รายการ จาก ${res.scannedCount} รายการ`);
  };

  const handleEmitSe33 = () => {
    const { frame } = buildNebulaCoreSe33Frame(vm, seqRef.current++);
    onEmitFrame?.(frame, vm);
    toast.success("ส่งเฟรม S.E.33 สำหรับ NEBULA Unified Core แล้ว");
  };

  const handleCommitNote = () => {
    const text = noteInput.trim();
    if (!text) return;
    const res = appendNebulaCoreEntry(ledger, {
      category: "NOTE",
      targetRef: NEBULA_CORE_GOVERNANCE.project,
      dedupKey: `NC_NOTE:${text.toLowerCase().slice(0, 56)}`,
      summary: text,
    });
    if (res.appended) {
      setLedger(res.ledger);
      setNoteInput("");
      toast.success("บันทึกหมายเหตุลง Append-Only Ledger แล้ว");
    } else {
      toast.info("ข้อความนี้ถูกบันทึกไปแล้ว (Dup Guard)");
    }
  };

  const capPct = Math.min(
    100,
    Math.round((vm.eventCount / NEBULA_CORE_GOVERNANCE.eventCapacity) * 100)
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-cyan-500/40 bg-slate-900/90 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/60 bg-cyan-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
                <Terminal className="h-3 w-3" />
                {NEBULA_CORE_GOVERNANCE.arch}
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                {NEBULA_CORE_GOVERNANCE.project}
              </span>
              <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] text-amber-200">
                ILLUSTRATIVE · 0 SOURCE_VERIFIED
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">
              NEBULA - STELLA UNIFIED CORE (AArch64 Emulator)
            </h2>
            <p className="text-sm text-slate-300">
              จำลองการทำงานและโครงสร้างหน่วยความจำจริงตามโค้ด Assembly: 4 วงจร (64B),
              12 ความสัมพันธ์ตัวอย่าง (192B), สถานะกลาง (32B) และ Event Ledger ขนาด 128 ช่อง (2,048B)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleRunCycles(1, "Run 1 Cycle")}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
            >
              <Play className="h-3.5 w-3.5" /> Run 1 Cycle (+5)
            </button>
            <button
              onClick={() => handleRunCycles(5, "Run 5 Cycles")}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
            >
              <Activity className="h-3.5 w-3.5" /> +5 Cycles
            </button>
            <button
              onClick={handleScan}
              className="cursor-pointer rounded-lg border border-sky-400/50 bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/30"
            >
              Scan
            </button>
            <button
              onClick={handleInit}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Init
            </button>
            <button
              onClick={handleEmitSe33}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-violet-400/50 bg-violet-500/20 px-3 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/30"
            >
              <Zap className="h-3.5 w-3.5" /> S.E.33
            </button>
            {onTriggerMasterExport && (
              <button
                onClick={onTriggerMasterExport}
                className="flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-3 py-2 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/30"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
            )}
          </div>
        </div>

        {/* Exact Static Code Audit Notice */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-950/25 px-3 py-2 font-mono text-[11px] text-amber-200">
          <span>
            CODE AUDIT NOTE: nebula_unified_run() เรียก nebula_append_event() โดยส่ง status=0 (xzr)
            เสมอแม้ nebula_unified_scan() จะคืนค่า issues &gt; 0 (จำลองตรงตามโค้ดต้นฉบับ 100%)
          </span>
          <span className="text-amber-300/80">
            SRC SHA-256: {NEBULA_CORE_SOURCE_SHA256.slice(0, 14)}…
          </span>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">CYCLES [+0]</div>
            <div className="text-xl font-bold text-emerald-300">{vm.cycles}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">SCANNED [+8]</div>
            <div className="text-xl font-bold text-cyan-300">{vm.scannedRelations}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">ISSUES [+16]</div>
            <div className="text-xl font-bold text-sky-300">{vm.issues}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">EVENT LEDGER</div>
            <div className="text-xl font-bold text-white">
              {vm.eventCount}
              <span className="text-xs text-slate-400"> / 128</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">SELF-TEST / DROPPED</div>
            <div className="text-sm font-bold text-emerald-300">
              {selfTestReport.passedCount}/{selfTestReport.totalChecks}
              {vm.droppedEvents > 0 && (
                <span className="ml-2 text-amber-300">drop={vm.droppedEvents}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4-Circuit Architecture Diagram + Sandbox Tests */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4 lg:col-span-2">
          <div className="mb-2 font-mono text-xs font-bold text-slate-200">
            สถาปัตยกรรม 4 วงจรภายใน → nebula_state (32B) &amp; nebula_event_ledger (2,048B)
          </div>
          <svg viewBox="0 0 680 210" className="w-full">
            {NEBULA_CIRCUIT_REGISTRY.map((c, idx) => {
              const y = 16 + idx * 48;
              const color =
                c.circuitId === 1
                  ? "#38bdf8"
                  : c.circuitId === 2
                  ? "#34d399"
                  : c.circuitId === 3
                  ? "#fb7185"
                  : "#a78bfa";
              return (
                <g key={c.circuitId}>
                  <rect
                    x="14"
                    y={y}
                    width="245"
                    height="36"
                    rx="8"
                    fill="#0f172a"
                    stroke={color}
                    strokeWidth="1.5"
                  />
                  <text x="26" y={y + 16} fill="#f8fafc" fontSize="11" fontWeight="700" fontFamily="monospace">
                    C0{c.circuitId} · {c.domainLabel}
                  </text>
                  <text x="26" y={y + 30} fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
                    rel[{c.firstRelation}..{c.firstRelation + c.relationCount - 1}] · code={c.activityEventCode}
                  </text>
                  <path
                    d={`M 259 ${y + 18} C 330 ${y + 18}, 330 105, 412 105`}
                    fill="none"
                    stroke={color}
                    strokeWidth="1.5"
                    opacity="0.75"
                  />
                </g>
              );
            })}

            <rect x="412" y="34" width="248" height="62" rx="10" fill="#082438" stroke="#22d3ee" strokeWidth="1.8" />
            <text x="426" y="56" fill="#22d3ee" fontSize="11" fontWeight="700" fontFamily="monospace">
              nebula_state (32 bytes)
            </text>
            <text x="426" y="74" fill="#e2e8f0" fontSize="10" fontFamily="monospace">
              cyc={vm.cycles} | rel={vm.scannedRelations} | iss={vm.issues}
            </text>
            <text x="426" y="88" fill="#94a3b8" fontSize="9" fontFamily="monospace">
              scan event code = 500
            </text>

            <rect x="412" y="114" width="248" height="68" rx="10" fill="#062c22" stroke="#34d399" strokeWidth="1.8" />
            <text x="426" y="136" fill="#34d399" fontSize="11" fontWeight="700" fontFamily="monospace">
              nebula_event_ledger (128×16B)
            </text>
            <text x="426" y="154" fill="#e2e8f0" fontSize="10" fontFamily="monospace">
              used={vm.eventCount}/128 ({capPct}%) | drop={vm.droppedEvents}
            </text>
            <rect x="426" y="164" width="220" height="8" rx="4" fill="#0f172a" />
            <rect
              x="426"
              y="164"
              width={Math.round((220 * capPct) / 100)}
              height="8"
              rx="4"
              fill={capPct >= 100 ? "#f59e0b" : "#34d399"}
            />
          </svg>
        </div>

        {/* Sandbox & Verification Panel */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Cpu className="h-4 w-4 text-cyan-400" />
              ทดสอบขอบเขต &amp; Fault Sandbox
            </div>
            <div className="space-y-2">
              <button
                onClick={handleSaturationTest}
                className="w-full cursor-pointer rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-left text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
              >
                ทดสอบเติม Event Ledger เต็ม 128 ช่อง (26 รอบ → drop 2)
              </button>
              <button
                onClick={handleFaultSandbox}
                className="w-full cursor-pointer rounded-lg border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-left text-xs font-semibold text-rose-100 hover:bg-rose-500/25"
              >
                ทดสอบฉีด circuit_id ผิดพลาด (0 &amp; 99) ใน Sandbox
              </button>
              {faultResult && (
                <div className="rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[11px] text-rose-200">
                  Sandbox Scan: scanned={faultResult.scanned}, issues={faultResult.issues}
                </div>
              )}
            </div>

            <div className="border-t border-slate-800 pt-2">
              <div className="mb-1.5 font-mono text-[10px] text-slate-400">
                EVIDENCE DISTRIBUTION (12 RECORDS)
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {([1, 2, 3, 4, 5] as NebulaEvidenceState[]).map((code) => (
                  <span
                    key={code}
                    className={`rounded-full border px-2 py-0.5 ${evidenceBadgeClass(code)}`}
                  >
                    {EVIDENCE_STATE_LABELS[code]}: {evidenceDist[code]}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <button
              onClick={() => {
                const res = runAllNebulaCoreSelfTests();
                setSelfTestReport(res);
                toast.success(`Self-Test: ${res.passedCount}/${res.totalChecks}`);
              }}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-100 hover:bg-slate-700"
            >
              {selfTestReport.allPassed ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              )}
              Re-run Self-Test ({selfTestReport.passedCount}/{selfTestReport.totalChecks})
            </button>
            {onTriggerKhandhaIntake && (
              <button
                onClick={() =>
                  onTriggerKhandhaIntake(ledger, vm, `CYC${vm.cycles}_EV${vm.eventCount}`)
                }
                className="cursor-pointer rounded-lg border border-violet-400/50 bg-violet-500/20 px-3 py-1.5 text-xs font-semibold text-violet-100 hover:bg-violet-500/30"
              >
                Khandha
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Relations Table & Event Ledger */}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
          <h3 className="mb-2 text-sm font-bold text-white">
            relation_registry (12 รายการตัวอย่าง · 192 Bytes)
          </h3>
          <div className="max-h-64 overflow-auto rounded-lg border border-slate-800">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="sticky top-0 bg-slate-950 text-slate-400">
                <tr>
                  <th className="px-2.5 py-2">#</th>
                  <th className="px-2.5 py-2">Source → Target</th>
                  <th className="px-2.5 py-2">Circuit</th>
                  <th className="px-2.5 py-2">Evidence State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {NEBULA_RELATION_REGISTRY.map((r) => (
                  <tr key={r.index} className="hover:bg-slate-800/40">
                    <td className="px-2.5 py-1.5 text-slate-500">{r.index}</td>
                    <td className="px-2.5 py-1.5 text-white">
                      {r.sourceId} → {r.targetId}
                    </td>
                    <td className="px-2.5 py-1.5 text-cyan-300">C0{r.circuitId}</td>
                    <td className="px-2.5 py-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] ${evidenceBadgeClass(
                          r.evidenceState
                        )}`}
                      >
                        {r.evidenceState}: {r.evidenceLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
          <h3 className="mb-2 text-sm font-bold text-white">
            nebula_event_ledger ({vm.eventCount}/128 · แสดง 20 รายการล่าสุด)
          </h3>
          <div className="max-h-64 overflow-auto rounded-lg border border-slate-800">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="sticky top-0 bg-slate-950 text-slate-400">
                <tr>
                  <th className="px-2.5 py-2">Slot</th>
                  <th className="px-2.5 py-2">Cycle</th>
                  <th className="px-2.5 py-2">Circuit</th>
                  <th className="px-2.5 py-2">Code</th>
                  <th className="px-2.5 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {vm.events.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-4 text-center text-slate-500">
                      ยังไม่มีเหตุการณ์ — กด Run 1 Cycle
                    </td>
                  </tr>
                ) : (
                  [...vm.events]
                    .slice(-20)
                    .reverse()
                    .map((ev) => (
                      <tr key={ev.slot} className="hover:bg-slate-800/40">
                        <td className="px-2.5 py-1.5 text-slate-400">{ev.slot}</td>
                        <td className="px-2.5 py-1.5 text-emerald-300">#{ev.cycle}</td>
                        <td className="px-2.5 py-1.5 text-cyan-300">
                          {ev.circuit === 0 ? "SCAN" : `C0${ev.circuit}`}
                        </td>
                        <td className="px-2.5 py-1.5 text-white">{ev.eventCode}</td>
                        <td className="px-2.5 py-1.5 text-slate-400">{ev.status}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Exact 16-byte Little-Endian Hex Dump */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono text-xs font-bold text-cyan-300">
            16-Byte Little-Endian Memory Hex Dump
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                "circuit_registry",
                "relation_registry",
                "nebula_state",
                "event_ledger",
              ] as HexSection[]
            ).map((sec) => (
              <button
                key={sec}
                onClick={() => setHexSection(sec)}
                className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[10px] ${
                  hexSection === sec
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                    : "border-slate-700 bg-slate-900 text-slate-400"
                }`}
              >
                {sec}
              </button>
            ))}
          </div>
        </div>
        <div className="max-h-52 overflow-auto rounded-lg border border-slate-800 bg-black/50 p-3 font-mono text-[11px] leading-5">
          {hexRows.length === 0 ? (
            <div className="text-slate-500">ไม่มีข้อมูลในส่วนนี้</div>
          ) : (
            hexRows.map((row) => (
              <div key={row.offsetHex} className="flex flex-wrap gap-4">
                <span className="text-cyan-400">{row.offsetHex}</span>
                <span className="text-emerald-300">{row.bytesHex}</span>
                <span className="text-slate-400">; {row.annotation}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Append-Only SHA-256 Audit Ledger */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            NEBULA Core Append-Only SHA-256 Ledger ({ledger.length})
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Valid={String(verify.valid).toUpperCase()} · Head={verify.headHash.slice(0, 14)}…
          </span>
        </div>
        <div className="mb-2.5 flex gap-2">
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="บันทึกหมายเหตุ NEBULA Unified Core..."
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            onClick={handleCommitNote}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
          >
            <PlusCircle className="h-3.5 w-3.5" /> บันทึก
          </button>
        </div>
        <div className="max-h-36 space-y-1.5 overflow-auto font-mono text-[11px]">
          {[...ledger].reverse().map((e) => (
            <div
              key={e.hash}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5"
            >
              <div className="truncate text-slate-200">
                <span className="mr-2 text-cyan-400">#{e.index}</span>
                <span className="mr-2 text-emerald-300">[{e.category}]</span>
                {e.summary}
              </div>
              <span className="text-[10px] text-slate-500">{e.hash.slice(0, 12)}…</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
