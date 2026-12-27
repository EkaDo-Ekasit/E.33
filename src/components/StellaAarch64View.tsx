import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clipboard,
  Cpu,
  Play,
  PlusCircle,
  Radio,
  Search,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendStellaAsmEntry,
  emulateStellaStart,
  encodeRecordLittleEndianHex,
  EVIDENCE_STATE_META,
  formatHexAddr,
  loadPersistedStellaAsmBundle,
  RAW_STELLA_AARCH64_ASM,
  RELATION_TYPE_LABELS,
  runAllStellaAsmSelfTests,
  savePersistedStellaAsmBundle,
  STELLA_ASM_GOVERNANCE,
  STELLA_ENTITIES,
  STELLA_RELATIONS,
  StellaAsmExportSummary,
  StellaAsmLedgerEntry,
  stellaFindEntity,
  stellaValidateRelation,
  summarizeStellaAsmForExport,
  verifyRodataStringLengths,
  verifyStellaAsmLedger,
} from "../utils/stellaAarch64Engine";

interface StellaAarch64ViewProps {
  onSummaryChange?: (summary: StellaAsmExportSummary) => void;
  onEmitStellaAsmFrame?: (ledger: StellaAsmLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: StellaAsmLedgerEntry[],
    label: string
  ) => void;
}

function getEvidenceBadgeClass(state: number): string {
  switch (state) {
    case 1:
      return "bg-emerald-500/20 text-emerald-200 border-emerald-400/50";
    case 2:
      return "bg-amber-500/20 text-amber-200 border-amber-400/50";
    case 3:
      return "bg-sky-500/20 text-sky-200 border-sky-400/50";
    case 4:
      return "bg-rose-500/20 text-rose-200 border-rose-400/50";
    default:
      return "bg-slate-800 text-slate-300 border-slate-600";
  }
}

export const StellaAarch64View: React.FC<StellaAarch64ViewProps> = ({
  onSummaryChange,
  onEmitStellaAsmFrame,
  onTriggerKhandhaIntake,
}) => {
  const [lookupId, setLookupId] = useState<number>(4);
  const [validateAddr, setValidateAddr] = useState<number>(
    STELLA_RELATIONS[0].address
  );
  const [showMemoryDump, setShowMemoryDump] = useState<boolean>(false);
  const [showAsmSource, setShowAsmSource] = useState<boolean>(false);
  const [runFlash, setRunFlash] = useState<number>(1);
  const [noteInput, setNoteInput] = useState<string>("");

  const [ledger, setLedger] = useState<StellaAsmLedgerEntry[]>(
    () => loadPersistedStellaAsmBundle().ledger
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllStellaAsmSelfTests()
  );

  const emu = useMemo(() => emulateStellaStart(), []);
  const strLengths = useMemo(() => verifyRodataStringLengths(), []);
  const findResult = useMemo(() => stellaFindEntity(lookupId), [lookupId]);
  const validateResult = useMemo(
    () => stellaValidateRelation(validateAddr),
    [validateAddr]
  );
  const verify = useMemo(() => verifyStellaAsmLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeStellaAsmForExport(ledger),
    [ledger]
  );

  useEffect(() => {
    savePersistedStellaAsmBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  const handleRunEmulation = () => {
    setRunFlash((n) => n + 1);
    toast.success("จำลองการทำงาน _start บน AArch64 สำเร็จ (exit=0)", {
      description: `x19=${emu.registers.x19_entityCount} · x20=${emu.registers.x20_relationCount} · x21=${emu.registers.x21_verifiedCount} · x22=${emu.registers.x22_pendingCount}`,
    });
  };

  const handleCopyAsm = async () => {
    try {
      await navigator.clipboard.writeText(RAW_STELLA_AARCH64_ASM);
      toast.success("คัดลอกโค้ด AArch64 Assembly เรียบร้อยแล้ว");
    } catch {
      toast.error("ไม่สามารถคัดลอกลงคลิปบอร์ดได้");
    }
  };

  const handleRunSelfTests = () => {
    const res = runAllStellaAsmSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(
        `STELLA AArch64 Self-Tests Passed (${res.passedCount}/${res.totalChecks})`
      );
    } else {
      toast.error(
        `STELLA AArch64 Self-Tests Failed (${res.passedCount}/${res.totalChecks})`
      );
    }
  };

  const handleAppendNote = (e: React.FormEvent) => {
    e.preventDefault();
    const res = appendStellaAsmEntry(ledger, {
      category: "RESEARCH_NOTE",
      targetRef: findResult.entity?.code ?? `ID_${lookupId}`,
      summary: noteInput,
    });
    if (!res.appended) {
      toast.error(
        res.duplicateBlocked
          ? "Duplicate Blocked (DUPLICATE_CHECK=ENABLED)"
          : "Append Rejected",
        { description: res.reason }
      );
      return;
    }
    setLedger(res.ledger);
    setNoteInput("");
    toast.success("บันทึกหมายเหตุวิจัย (Append-Only SHA-256)", {
      description: res.reason,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-cyan-500/40 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                {STELLA_ASM_GOVERNANCE.project}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                MODE={STELLA_ASM_GOVERNANCE.mode}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                NO_FABRICATED_DATA=TRUE
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-800 text-slate-300 border border-slate-600">
                AUTO_MERGE=FALSE · AUTO_DEPLOY=FALSE
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              STELLA RELATIONSHIP RESEARCH SYSTEM (AArch64 Assembly Emulator)
            </h2>
            <p className="text-sm text-slate-400 mt-1 font-mono">
              จำลองเรจิสเตอร์ หน่วยความจำ 16-byte struct และรูทีนของ Linux AArch64 โดยตรง · ตรวจยืนยันความยาว sys_write ตรงเป๊ะ ({strLengths.systemNameBytes}B / {strLengths.systemModeBytes}B) · ทุกความสัมพันธ์ยังไม่ผ่าน SOURCE_VERIFIED (0/6)
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRunEmulation}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-cyan-500/25 hover:bg-cyan-500/35 text-cyan-100 border border-cyan-400/60 transition cursor-pointer flex items-center gap-1.5"
            >
              <Play className="w-4 h-4" />
              Run _start (#{runFlash})
            </button>
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              {selfTestReport.passedCount}/{selfTestReport.totalChecks} Self-Tests
            </button>
            <button
              onClick={handleCopyAsm}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition cursor-pointer flex items-center gap-1.5"
            >
              <Clipboard className="w-4 h-4" />
              Copy ASM
            </button>
            <button
              onClick={() => onEmitStellaAsmFrame?.(ledger)}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <Radio className="w-4 h-4" />
              Emit S.E.33
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  ledger,
                  `E${emu.bss.entity_count}_R${emu.bss.relation_count}_P${emu.bss.pending_count}`
                )
              }
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Khandha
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">x19 entity_count</div>
          <div className="text-lg font-bold text-cyan-300 mt-1">
            {emu.bss.entity_count}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">x20 relation_count</div>
          <div className="text-lg font-bold text-indigo-300 mt-1">
            {emu.bss.relation_count}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">x21 verified_count</div>
          <div className="text-lg font-bold text-emerald-300 mt-1">
            {emu.bss.verified_count}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-amber-500/35 rounded-xl p-3">
          <div className="text-slate-400">x22 pending_count</div>
          <div className="text-lg font-bold text-amber-300 mt-1">
            {emu.bss.pending_count}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">STRUCT_SIZE</div>
          <div className="text-lg font-bold text-slate-200 mt-1">16 bytes</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">SYS_EXIT (x8=93)</div>
          <div className="text-lg font-bold text-emerald-300 mt-1">
            x0 = {emu.registers.x0_exitCode}
          </div>
        </div>
      </div>

      {/* Dual-Circuit Topology SVG */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
          <Cpu className="w-4 h-4" /> แผนผัง 2 วงจรนิติบุคคลตามข้อมูล .data (Circuit 1 & Circuit 2)
        </h3>
        <div className="overflow-x-auto bg-slate-950/90 border border-slate-800 rounded-xl p-3">
          <svg
            viewBox="0 0 920 225"
            className="w-full min-w-[740px] h-auto"
            role="img"
            aria-label="STELLA Circuit 1 and Circuit 2 entity relationship diagram"
          >
            <defs>
              <marker id="asm-amber" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <path d="M0,0 L8,3 L0,6 Z" fill="#f59e0b" />
              </marker>
              <marker id="asm-sky" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <path d="M0,0 L8,3 L0,6 Z" fill="#38bdf8" />
              </marker>
              <marker id="asm-rose" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <path d="M0,0 L8,3 L0,6 Z" fill="#fb7185" />
              </marker>
            </defs>

            {/* Circuit 1 Lane */}
            <rect x="12" y="10" width="896" height="92" rx="10" fill="#0f172a" stroke="#1e3a5f" strokeWidth="1" />
            <text x="24" y="29" fontSize="10" fill="#38bdf8" fontWeight="bold" fontFamily="monospace">
              CIRCUIT 1 — STELLA / WMA / PANACEE
            </text>
            {[
              { x: 24, id: 1, title: "E01 Stella X", sub: "0x40002000" },
              { x: 244, id: 2, title: "E02 WMA Thailand", sub: "0x40002010" },
              { x: 478, id: 3, title: "E03 Panacee", sub: "0x40002020" },
              { x: 698, id: 0, title: "Target 0 (Historical)", sub: "DNA clinic benefit" },
            ].map((n) => {
              const isActive = n.id === lookupId && n.id !== 0;
              return (
                <g
                  key={`c1-${n.id}`}
                  onClick={() => n.id > 0 && setLookupId(n.id)}
                  style={{ cursor: n.id > 0 ? "pointer" : "default" }}
                >
                  <rect
                    x={n.x}
                    y={38}
                    width={175}
                    height={52}
                    rx={8}
                    fill={isActive ? "#164e63" : n.id === 0 ? "#1e293b" : "#0b192c"}
                    stroke={isActive ? "#22d3ee" : n.id === 0 ? "#38bdf8" : "#475569"}
                    strokeWidth={isActive ? 2.2 : 1.2}
                    strokeDasharray={n.id === 0 ? "4 3" : undefined}
                  />
                  <text x={n.x + 12} y={59} fontSize="11.5" fill="#f8fafc" fontWeight="bold" fontFamily="sans-serif">
                    {n.title}
                  </text>
                  <text x={n.x + 12} y={76} fontSize="9.5" fill="#94a3b8" fontFamily="monospace">
                    {n.sub}
                  </text>
                </g>
              );
            })}
            <line x1="199" y1="64" x2="242" y2="64" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#asm-amber)" />
            <text x="220" y="57" textAnchor="middle" fontSize="8.5" fill="#fde68a" fontFamily="monospace">s=2</text>
            <line x1="419" y1="64" x2="476" y2="64" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#asm-amber)" />
            <text x="447" y="57" textAnchor="middle" fontSize="8.5" fill="#fde68a" fontFamily="monospace">s=2</text>
            <line x1="653" y1="64" x2="696" y2="64" stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#asm-sky)" />
            <text x="674" y="57" textAnchor="middle" fontSize="8.5" fill="#7dd3fc" fontFamily="monospace">s=3</text>

            {/* Circuit 2 Lane */}
            <rect x="12" y="118" width="896" height="92" rx="10" fill="#0f172a" stroke="#3b1d36" strokeWidth="1" />
            <text x="24" y="137" fontSize="10" fill="#fb7185" fontWeight="bold" fontFamily="monospace">
              CIRCUIT 2 — PSP / GENEUS
            </text>
            {[
              { x: 24, id: 4, title: "E04 PSP Specialties", sub: "0x40002030" },
              { x: 244, id: 5, title: "E05 PSP Ventures", sub: "0x40002040" },
              { x: 478, id: 6, title: "E06 Geneus Genetics", sub: "0x40002050" },
              { x: 698, id: 7, title: "E07 Geneus DNA", sub: "0x40002060" },
            ].map((n) => {
              const isActive = n.id === lookupId;
              return (
                <g
                  key={`c2-${n.id}`}
                  onClick={() => setLookupId(n.id)}
                  style={{ cursor: "pointer" }}
                >
                  <rect
                    x={n.x}
                    y={146}
                    width={175}
                    height={52}
                    rx={8}
                    fill={isActive ? "#164e63" : "#1f1224"}
                    stroke={isActive ? "#22d3ee" : "#64748b"}
                    strokeWidth={isActive ? 2.2 : 1.2}
                  />
                  <text x={n.x + 12} y={167} fontSize="11.5" fill="#f8fafc" fontWeight="bold" fontFamily="sans-serif">
                    {n.title}
                  </text>
                  <text x={n.x + 12} y={184} fontSize="9.5" fill="#94a3b8" fontFamily="monospace">
                    {n.sub}
                  </text>
                </g>
              );
            })}
            <line x1="199" y1="172" x2="242" y2="172" stroke="#fb7185" strokeWidth="1.9" strokeDasharray="5 3" markerEnd="url(#asm-rose)" />
            <text x="220" y="165" textAnchor="middle" fontSize="8.5" fill="#fda4af" fontFamily="monospace">s=4</text>
            <line x1="419" y1="172" x2="476" y2="172" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#asm-amber)" />
            <text x="447" y="165" textAnchor="middle" fontSize="8.5" fill="#fde68a" fontFamily="monospace">s=2</text>
            <line x1="653" y1="172" x2="696" y2="172" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#asm-amber)" />
            <text x="674" y="165" textAnchor="middle" fontSize="8.5" fill="#fde68a" fontFamily="monospace">s=2</text>
          </svg>
        </div>
        <div className="flex flex-wrap gap-4 text-[11px] font-mono text-slate-300">
          <span className="text-amber-300">s=2 COMPANY_REPORTED (ต้องตรวจเพิ่ม)</span>
          <span className="text-sky-300">s=3 HISTORICAL</span>
          <span className="text-rose-300">s=4 UNVERIFIED</span>
          <span className="text-emerald-300">s=1 SOURCE_VERIFIED (ปัจจุบัน: 0 รายการ)</span>
        </div>
      </div>

      {/* Interactive Routine Debuggers & Simulated Terminal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* stella_find_entity */}
        <div className="bg-slate-900/80 border border-cyan-500/30 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
            <Search className="w-4 h-4" /> stella_find_entity(w0)
          </h3>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="text-slate-400">w0 =</span>
            <select
              value={lookupId}
              onChange={(e) => setLookupId(Number(e.target.value))}
              className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200"
            >
              {STELLA_ENTITIES.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.id} — {e.code} {e.name}
                </option>
              ))}
              <option value={99}>99 — (Test Not Found)</option>
            </select>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs font-mono space-y-1">
            <div>
              Return <span className="text-amber-300">x0</span> ={" "}
              <b className={findResult.found ? "text-emerald-300" : "text-rose-300"}>
                {findResult.hexAddress}
              </b>
            </div>
            <div className="text-slate-400">Scan iterations: {findResult.steps}</div>
            {findResult.entity ? (
              <div className="text-slate-200 pt-1">
                {findResult.entity.code} · {findResult.entity.name} (Circuit{" "}
                {findResult.entity.circuit})
              </div>
            ) : (
              <div className="text-rose-300 pt-1">entity_not_found (returns 0)</div>
            )}
          </div>
        </div>

        {/* stella_validate_relation */}
        <div className="bg-slate-900/80 border border-amber-500/30 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-amber-300">
            stella_validate_relation(x0)
          </h3>
          <select
            value={validateAddr}
            onChange={(e) => setValidateAddr(Number(e.target.value))}
            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-slate-200"
          >
            {STELLA_RELATIONS.map((r) => (
              <option key={r.index} value={r.address}>
                {formatHexAddr(r.address)} — {r.sourceId}→{r.targetId} (s={r.evidenceState})
              </option>
            ))}
            <option value={0}>0x0 — NULL pointer test</option>
          </select>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs font-mono space-y-1">
            <div>
              Return <span className="text-amber-300">x0</span> ={" "}
              <b className={validateResult.returnX0 === 1 ? "text-emerald-300" : "text-rose-300"}>
                {validateResult.returnX0}
              </b>{" "}
              ({validateResult.evidenceKey})
            </div>
            <div className="text-slate-300 font-sans">{validateResult.note}</div>
          </div>
        </div>

        {/* Simulated Linux AArch64 stdout */}
        <div className="bg-slate-900/80 border border-emerald-500/30 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
            <Terminal className="w-4 h-4" /> _start stdout & syscalls
          </h3>
          <div className="bg-black/80 border border-slate-800 rounded-lg p-3 text-xs font-mono space-y-1">
            {emu.stdout.map((line) => (
              <div key={line} className="text-emerald-300">
                {line}
              </div>
            ))}
            <div className="border-t border-slate-800 pt-2 mt-2 space-y-0.5 text-[10px] text-slate-400">
              {emu.syscalls.map((sc) => (
                <div key={sc}>{sc}</div>
              ))}
            </div>
          </div>
          <div className="text-[10.5px] font-mono text-slate-400">
            หมายเหตุ: {emu.unusedDeclaredSymbols.length} symbol ประกาศเตรียมไว้ใน .rodata/.bss ยังไม่ได้เรียกพิมพ์ใน _start
          </div>
        </div>
      </div>

      {/* Relationship Table, Hex Dump, ASM Source & Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              relationship_registry (6 records × 16 bytes)
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => setShowMemoryDump((v) => !v)}
                className="px-2.5 py-1 rounded text-xs font-mono bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
              >
                {showMemoryDump ? "ซ่อน Hex Dump" : "ดู Hex Dump 16B"}
              </button>
              <button
                onClick={() => setShowAsmSource((v) => !v)}
                className="px-2.5 py-1 rounded text-xs font-mono bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
              >
                {showAsmSource ? "ซ่อน ASM" : "ดู ASM ต้นฉบับ"}
              </button>
            </div>
          </div>

          {showAsmSource && (
            <pre className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] font-mono text-cyan-200 overflow-x-auto">
              {RAW_STELLA_AARCH64_ASM}
            </pre>
          )}

          {showMemoryDump && (
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-[10.5px] font-mono text-amber-200 space-y-1 overflow-x-auto">
              {STELLA_RELATIONS.map((r) => (
                <div key={r.index} className="whitespace-nowrap">
                  <span className="text-slate-500">{formatHexAddr(r.address)}:</span>{" "}
                  {encodeRecordLittleEndianHex(
                    r.sourceId,
                    r.targetId,
                    r.relationType,
                    r.evidenceState
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono">
                  <th className="py-2 pr-2">ADDR</th>
                  <th className="py-2 pr-2">SRC→DST</th>
                  <th className="py-2 pr-2">TYPE</th>
                  <th className="py-2 pr-2">คำอธิบาย</th>
                  <th className="py-2">EVIDENCE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {STELLA_RELATIONS.map((r) => {
                  const meta = EVIDENCE_STATE_META[r.evidenceState];
                  return (
                    <tr key={r.index} className="text-slate-200">
                      <td className="py-2 pr-2 font-mono text-slate-400 whitespace-nowrap">
                        {formatHexAddr(r.address)}
                      </td>
                      <td className="py-2 pr-2 font-mono font-bold text-cyan-300 whitespace-nowrap">
                        {r.sourceId} → {r.targetId}
                      </td>
                      <td className="py-2 pr-2 font-mono text-[10.5px] text-slate-300 whitespace-nowrap">
                        {RELATION_TYPE_LABELS[r.relationType]}
                      </td>
                      <td className="py-2 pr-2">{r.note}</td>
                      <td className="py-2 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono ${getEvidenceBadgeClass(
                            r.evidenceState
                          )}`}
                        >
                          {r.evidenceState}:{meta.key}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Append-Only SHA-256 Ledger */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300">
              Audit Ledger ({verify.totalEntries})
            </h3>
            <span className="text-xs font-mono text-emerald-300">
              {verify.valid ? "VALID" : "INVALID"}
            </span>
          </div>
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {ledger.map((item) => (
              <div key={item.seq} className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 text-xs font-mono space-y-1">
                <div className="flex items-center justify-between text-amber-300">
                  <span>#{item.seq} [{item.targetRef}]</span>
                  <span className="text-slate-500">{item.recordedAtUtc.slice(0, 19)}Z</span>
                </div>
                <div className="text-slate-200 font-sans">{item.summary}</div>
                <div className="text-[10px] text-slate-500 break-all">SHA-256: {item.hash}</div>
              </div>
            ))}
          </div>
          <form onSubmit={handleAppendNote} className="space-y-2 pt-2 border-t border-slate-800">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={`บันทึกหลักฐานเพิ่มเติมสำหรับ E0${lookupId}...`}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200"
            />
            <button
              type="submit"
              className="w-full px-3 py-1.5 rounded text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              บันทึกหมายเหตุวิจัย
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
