import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  Cpu,
  Network,
  Play,
  PlusCircle,
  Radio,
  Search,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendDiscoveryEntry,
  buildFaultInjectionRegistry,
  DiscoveryTabLink,
  emulateStellaDiscoveryScan,
  encode20ByteRecordLittleEndianHex,
  formatDiscoveryHexAddr,
  loadPersistedDiscoveryBundle,
  RAW_STELLA_DISCOVERY_ASM,
  runAllDiscoverySelfTests,
  savePersistedDiscoveryBundle,
  STELLA_DISCOVERY_GOVERNANCE,
  STELLA_DISCOVERY_SOURCE_SHA256,
  STELLA_MODULE_REGISTRY,
  StellaDiscoveryExportSummary,
  StellaDiscoveryLedgerEntry,
  stellaDiscoveryFindModule,
  summarizeDiscoveryForExport,
  verifyDiscoveryLedger,
} from "../utils/stellaSelfDiscovery";

interface StellaSelfDiscoveryViewProps {
  onSummaryChange?: (summary: StellaDiscoveryExportSummary) => void;
  onEmitDiscoveryFrame?: (ledger: StellaDiscoveryLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: StellaDiscoveryLedgerEntry[],
    label: string
  ) => void;
  onNavigateTab?: (tab: DiscoveryTabLink) => void;
}

const NODE_POS: Record<number, { x: number; y: number }> = {
  1: { x: 40, y: 120 },
  2: { x: 255, y: 120 },
  3: { x: 475, y: 52 },
  4: { x: 475, y: 186 },
  5: { x: 720, y: 30 },
  6: { x: 720, y: 122 },
  7: { x: 720, y: 214 },
};

export const StellaSelfDiscoveryView: React.FC<StellaSelfDiscoveryViewProps> = ({
  onSummaryChange,
  onEmitDiscoveryFrame,
  onTriggerKhandhaIntake,
  onNavigateTab,
}) => {
  const [lookupId, setLookupId] = useState<number>(5);
  const [faultInjected, setFaultInjected] = useState<boolean>(false);
  const [faultTargetId, setFaultTargetId] = useState<number>(7);
  const [faultMissingDep, setFaultMissingDep] = useState<number>(99);
  const [showMemoryDump, setShowMemoryDump] = useState<boolean>(false);
  const [showAsmSource, setShowAsmSource] = useState<boolean>(false);
  const [noteInput, setNoteInput] = useState<string>("");

  const [ledger, setLedger] = useState<StellaDiscoveryLedgerEntry[]>(
    () => loadPersistedDiscoveryBundle().ledger
  );
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllDiscoverySelfTests()
  );

  const activeRegistry = useMemo(
    () =>
      faultInjected
        ? buildFaultInjectionRegistry(faultTargetId, faultMissingDep)
        : STELLA_MODULE_REGISTRY,
    [faultInjected, faultTargetId, faultMissingDep]
  );

  const scan = useMemo(
    () => emulateStellaDiscoveryScan(activeRegistry),
    [activeRegistry]
  );
  const staticScan = useMemo(() => emulateStellaDiscoveryScan(), []);
  const findResult = useMemo(
    () => stellaDiscoveryFindModule(lookupId, activeRegistry),
    [lookupId, activeRegistry]
  );
  const verify = useMemo(() => verifyDiscoveryLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeDiscoveryForExport(ledger),
    [ledger]
  );

  useEffect(() => {
    savePersistedDiscoveryBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  const handleRunScanToast = () => {
    toast.success(
      `จำลอง stella_discovery_scan() สำเร็จ (${scan.bss.stella_discovery_module_count} โมดูล)`,
      {
        description: `x21=${scan.registers.x21_moduleCount} · x22=${scan.registers.x22_missingCount} missing · edges=${scan.totalDependencyEdges}`,
      }
    );
  };

  const handleCopyAsm = async () => {
    try {
      await navigator.clipboard.writeText(RAW_STELLA_DISCOVERY_ASM);
      toast.success("คัดลอกโค้ด AArch64 Assembly เรียบร้อยแล้ว");
    } catch {
      toast.error("ไม่สามารถคัดลอกลงคลิปบอร์ดได้");
    }
  };

  const handleRunSelfTests = () => {
    const res = runAllDiscoverySelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(`ชุดทดสอบผ่าน ${res.passedCount}/${res.totalChecks}`);
    } else {
      toast.error(`ชุดทดสอบไม่ผ่านบางรายการ (${res.passedCount}/${res.totalChecks})`);
    }
  };

  const handleCommitNote = () => {
    const label = noteInput.trim();
    const category: StellaDiscoveryLedgerEntry["category"] = faultInjected
      ? "FAULT_PROBE"
      : label
      ? "NOTE"
      : "DISC_SCAN";
    const dedupKey = label
      ? `DISC_NOTE:${label.toLowerCase().slice(0, 48)}`
      : faultInjected
      ? `DISC_FAULT:M${faultTargetId}:DEP${faultMissingDep}`
      : `DISC_SCAN:7M:${staticScan.totalDependencyEdges}E:0MISS`;
    const summary = label
      ? `${label} [modules=${scan.bss.stella_discovery_module_count}, missing=${scan.bss.stella_discovery_missing_count}]`
      : faultInjected
      ? `What-if fault probe M${faultTargetId}.dep3=${faultMissingDep} -> missing=${scan.bss.stella_discovery_missing_count}`
      : `Scanned static registry: 7 modules, ${staticScan.totalDependencyEdges} edges, 0 missing`;

    const res = appendDiscoveryEntry(ledger, {
      category,
      targetRef: faultInjected ? `M${faultTargetId}(SANDBOX)` : "stella_module_registry",
      dedupKey,
      summary,
    });
    if (res.duplicateBlocked) {
      toast.warning("ป้องกันรายการซ้ำ: รายการนี้ถูกบันทึกไว้แล้ว");
      return;
    }
    setLedger(res.ledger);
    setNoteInput("");
    toast.success("บันทึกผลการสแกนลงบัญชี SHA-256 แล้ว");
  };

  const dependencyEdges = useMemo(() => {
    const edges: Array<{
      from: number;
      to: number;
      slot: string;
      isMissing: boolean;
    }> = [];
    const idSet = new Set(activeRegistry.map((m) => m.moduleId));
    for (const m of activeRegistry) {
      for (const [slot, depId] of [
        ["dep1", m.dep1],
        ["dep2", m.dep2],
        ["dep3", m.dep3],
      ] as const) {
        if (depId === 0) continue;
        edges.push({
          from: depId,
          to: m.moduleId,
          slot,
          isMissing: !idSet.has(depId),
        });
      }
    }
    return edges;
  }, [activeRegistry]);

  return (
    <div className="space-y-6">
      {/* Header & Governance */}
      <section className="rounded-2xl border border-sky-500/40 bg-gradient-to-br from-slate-900 via-slate-950 to-sky-950/50 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/40">
                MODULE 47 · STELLA SELF-DISCOVERY ENGINE
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                ARCH: {STELLA_DISCOVERY_GOVERNANCE.architecture}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                READ_ONLY · OWNER_APPROVAL=REQUIRED
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-600">
                STATIC_REGISTRY_ONLY (NO GITHUB / FS)
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Terminal className="w-6 h-6 text-sky-400" />
              STELLA Self-Discovery &amp; Dependency Analyzer (AArch64)
            </h2>
            <p className="text-sm text-slate-300 max-w-4xl">
              จำลองการทำงานของโปรแกรม Assembly <strong className="text-sky-300">NS-NEBULA-AUTO-CORE-001</strong> แบบแม่นยำ 100%
              ตรวจสอบทะเบียนโมดูลคงที่ 7 รายการ (โครงสร้าง 20 ไบต์/ระเบียน) วิเคราะห์เส้นทางการพึ่งพา 13 เส้น จัดลำดับ Topological Order
              โดยไม่เข้าถึง GitHub หรือระบบไฟล์ภายนอก
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleRunScanToast}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-sky-500/20 text-sky-200 border border-sky-400/50 hover:bg-sky-500/30 transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> รัน Scan
            </button>
            <button
              onClick={() => onEmitDiscoveryFrame?.(ledger)}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-indigo-500/20 text-indigo-200 border border-indigo-400/50 hover:bg-indigo-500/30 transition cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" /> Emit S.E.33
            </button>
            <button
              onClick={() => onTriggerKhandhaIntake?.(ledger, "DISCOVERY_SCAN")}
              className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-amber-500/20 text-amber-200 border border-amber-400/50 hover:bg-amber-500/30 transition cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Khandha Intake
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">MODULES (x21)</div>
            <div className="mt-1 text-lg font-bold text-sky-300 font-mono">
              {scan.bss.stella_discovery_module_count}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">MISSING DEPS (x22)</div>
            <div
              className={`mt-1 text-lg font-bold font-mono ${
                scan.bss.stella_discovery_missing_count === 0
                  ? "text-emerald-300"
                  : "text-rose-400"
              }`}
            >
              {scan.bss.stella_discovery_missing_count}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">DEP EDGES</div>
            <div className="mt-1 text-lg font-bold text-cyan-300 font-mono">
              {scan.resolvedDependencies} / {scan.totalDependencyEdges}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">SCAN STATUS</div>
            <div className="mt-1 text-lg font-bold text-emerald-300 font-mono">
              {scan.bss.stella_discovery_scan_status} (OK)
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">RECORD / SPAN</div>
            <div className="mt-1 text-lg font-bold text-slate-100 font-mono">
              20B / {scan.registers.totalBytes}B
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="text-[11px] font-mono text-slate-400">TOPO ORDER</div>
            <div className="mt-1 text-xs font-bold text-violet-300 font-mono">
              [{scan.topologicalOrder.join("→")}]
            </div>
          </div>
        </div>
      </section>

      {/* Self-Test Strip */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span
            className={`px-2 py-0.5 rounded font-bold ${
              selfTestReport.allPassed
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                : "bg-rose-500/20 text-rose-300 border border-rose-400/40"
            }`}
          >
            SELFTEST: {selfTestReport.passedCount}/{selfTestReport.totalChecks}
          </span>
          {selfTestReport.checks.map((c) => (
            <span
              key={c.id}
              title={c.detail}
              className="px-2 py-0.5 rounded border bg-slate-950 text-emerald-300 border-emerald-500/30 flex items-center gap-1"
            >
              <CheckCircle2 className="w-3 h-3" />
              {c.id}
            </span>
          ))}
        </div>
        <button
          onClick={handleRunSelfTests}
          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-mono cursor-pointer"
        >
          Re-run Self-Tests
        </button>
      </section>

      {/* Interactive 4-Layer Dependency DAG SVG */}
      <section className="rounded-2xl border border-slate-800 bg-slate-950/90 p-5 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Network className="w-4 h-4 text-sky-400" />
              ผังลำดับการพึ่งพา 7 โมดูล (Dependency DAG · 0 Cycles)
            </h3>
            <p className="text-xs text-slate-400">
              คลิกที่โหนดเพื่อตรวจสอบที่อยู่หน่วยความจำใน stella_discovery_find_module(w0)
            </p>
          </div>
          {faultInjected && (
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-mono flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> SANDBOX FAULT ACTIVE: M{faultTargetId}.dep3 = {faultMissingDep}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <svg viewBox="0 0 960 285" className="w-full min-w-[740px] h-auto">
            {/* Layer Labels */}
            <text x="120" y="18" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="monospace">LAYER 0 · CORE</text>
            <text x="335" y="18" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="monospace">LAYER 1 · REGISTRY</text>
            <text x="560" y="18" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="monospace">LAYER 2 · ENGINES</text>
            <text x="815" y="18" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="monospace">LAYER 3 · CAPABILITIES</text>

            {/* Dependency Edges */}
            {dependencyEdges
              .filter((e) => !e.isMissing && NODE_POS[e.from] && NODE_POS[e.to])
              .map((e, i) => {
                const a = NODE_POS[e.from];
                const b = NODE_POS[e.to];
                const x1 = a.x + 170;
                const y1 = a.y + 28;
                const x2 = b.x;
                const y2 = b.y + 28;
                const isSelected = lookupId === e.to || lookupId === e.from;
                return (
                  <path
                    key={`${e.from}-${e.to}-${i}`}
                    d={`M ${x1} ${y1} C ${x1 + 35} ${y1}, ${x2 - 35} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={isSelected ? "#38bdf8" : "rgba(100, 116, 139, 0.45)"}
                    strokeWidth={isSelected ? "2.4" : "1.3"}
                  />
                );
              })}

            {/* Module Nodes */}
            {activeRegistry.map((mod) => {
              const pos = NODE_POS[mod.moduleId];
              const isSelected = lookupId === mod.moduleId;
              const hasMissing = scan.missingDependencies.some(
                (md) => md.moduleId === mod.moduleId
              );
              const w = mod.layer === 3 ? 210 : 170;
              return (
                <g
                  key={mod.moduleId}
                  className="cursor-pointer"
                  onClick={() => setLookupId(mod.moduleId)}
                >
                  <rect
                    x={pos.x}
                    y={pos.y}
                    width={w}
                    height="56"
                    rx="11"
                    fill={hasMissing ? "rgba(190, 18, 60, 0.25)" : isSelected ? "rgba(14, 165, 233, 0.2)" : "#0f172a"}
                    stroke={hasMissing ? "#fb7185" : isSelected ? "#38bdf8" : "#334155"}
                    strokeWidth={isSelected || hasMissing ? "2.2" : "1.5"}
                  />
                  <text
                    x={pos.x + 12}
                    y={pos.y + 21}
                    fill={hasMissing ? "#fda4af" : "#7dd3fc"}
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    #{mod.moduleId} · {formatDiscoveryHexAddr(mod.address)}
                  </text>
                  <text
                    x={pos.x + 12}
                    y={pos.y + 39}
                    fill="#f1f5f9"
                    fontSize="10.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {mod.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Dual Debugger Grid: Find Module + Fault-Injection Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Find Module Debugger */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Search className="w-4 h-4 text-sky-400" />
            stella_discovery_find_module(w0)
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 99].map((id) => (
              <button
                key={id}
                onClick={() => setLookupId(id)}
                className={`px-2.5 py-1 rounded text-xs font-mono border cursor-pointer ${
                  lookupId === id
                    ? "bg-sky-500/25 text-sky-100 border-sky-400/60"
                    : "bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800"
                }`}
              >
                w0={id}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-slate-400">RETURN x0</span>
              <span className={findResult.found ? "text-emerald-300 font-bold" : "text-rose-400 font-bold"}>
                {findResult.addressHex} ({findResult.found ? "FOUND" : "NOT_FOUND"})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">LOOP STEPS</span>
              <span className="text-slate-200">{findResult.stepsChecked} / {activeRegistry.length}</span>
            </div>
            {findResult.module && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-400">MODULE</span>
                  <span className="text-sky-300 font-bold">{findResult.module.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">DEPS (1,2,3)</span>
                  <span className="text-slate-200">
                    [{findResult.module.dep1}, {findResult.module.dep2}, {findResult.module.dep3}] · flags={findResult.module.flags}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-400 font-sans">{findResult.module.labelTh}</span>
                  {findResult.module.studioLink && (
                    <button
                      onClick={() => onNavigateTab?.(findResult.module!.studioLink!)}
                      className="px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-[11px] font-sans cursor-pointer"
                    >
                      เปิดโมดูลจริงในระบบ →
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </section>

        {/* Fault-Injection Sandbox */}
        <section className="rounded-2xl border border-amber-500/30 bg-slate-900/75 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-amber-200 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-amber-400" />
              ทดสอบตรวจจับ Dependency หาย (What-If Sandbox)
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
              READ_ONLY_CLONE
            </span>
          </div>
          <p className="text-xs text-slate-300">
            จำลองใส่รหัส Dependency ที่ไม่มีอยู่จริงลงในสำเนาชั่วคราว (ไม่แก้ไขทะเบียนต้นฉบับ) เพื่อพิสูจน์ว่าตัววนลูป{" "}
            <span className="font-mono text-sky-300">stella_discovery_scan</span> นับค่า <span className="font-mono text-rose-300">x22</span> ได้ถูกต้อง
          </p>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400 font-mono text-[11px]">Target Module</span>
              <select
                value={faultTargetId}
                onChange={(e) => setFaultTargetId(Number(e.target.value))}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-slate-100"
              >
                {STELLA_MODULE_REGISTRY.map((m) => (
                  <option key={m.moduleId} value={m.moduleId}>
                    #{m.moduleId} {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400 font-mono text-[11px]">Missing Dep ID</span>
              <input
                type="number"
                min={8}
                max={999}
                value={faultMissingDep}
                onChange={(e) => setFaultMissingDep(Math.max(8, Number(e.target.value) || 99))}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-slate-100 font-mono"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setFaultInjected((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                faultInjected
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
                  : "bg-rose-500/20 text-rose-200 border-rose-400/50"
              }`}
            >
              {faultInjected ? "คืนค่า Static Registry ปกติ" : "จำลอง Missing Dependency"}
            </button>
          </div>

          {scan.missingDependencies.length > 0 && (
            <div className="rounded-lg bg-rose-950/30 border border-rose-500/40 p-3 text-xs font-mono text-rose-200">
              {scan.missingDependencies.map((md, i) => (
                <div key={i}>
                  [MISSING] #{md.moduleId} {md.moduleName}.{md.slot} → ID {md.missingId} (x0=0x0)
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Toggleable Memory Dump & Verbatim Source */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowMemoryDump((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                showMemoryDump
                  ? "bg-sky-500/20 text-sky-200 border-sky-400/50"
                  : "bg-slate-950 text-slate-300 border-slate-700"
              }`}
            >
              {showMemoryDump ? "ซ่อน" : "แสดง"} 20-Byte Hex Dump
            </button>
            <button
              onClick={() => setShowAsmSource((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                showAsmSource
                  ? "bg-violet-500/20 text-violet-200 border-violet-400/50"
                  : "bg-slate-950 text-slate-300 border-slate-700"
              }`}
            >
              {showAsmSource ? "ซ่อน" : "แสดง"} AArch64 Source
            </button>
          </div>
          <button
            onClick={handleCopyAsm}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Clipboard className="w-3.5 h-3.5" /> Copy ASM
          </button>
        </div>

        <p className="text-[11px] font-mono text-slate-400">
          หมายเหตุ Alignment จริงบน ARM64: ส่วน .data ใช้ .align 3 (8B) แต่ระเบียนกว้าง 20B (5×4B) ทำให้ระเบียนเลขคี่ (#2, #4, #6) อยู่ที่ขอบ 4B ซึ่งยังคงถูกต้องสำหรับคำสั่ง ldr w3, [x1] | Source SHA-256: {STELLA_DISCOVERY_SOURCE_SHA256.slice(0, 16)}
        </p>

        {showMemoryDump && (
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 overflow-x-auto text-[11px] font-mono text-emerald-300 space-y-1">
            {activeRegistry.map((m) => (
              <div key={m.moduleId} className="whitespace-nowrap">
                <span className="text-sky-400">{formatDiscoveryHexAddr(m.address)}:</span>{" "}
                {encode20ByteRecordLittleEndianHex(m)}{" "}
                <span className="text-slate-500">; #{m.moduleId} {m.name}</span>
              </div>
            ))}
          </div>
        )}

        {showAsmSource && (
          <pre className="rounded-xl bg-slate-950 border border-slate-800 p-3 overflow-x-auto text-[11px] font-mono text-slate-200 max-h-80">
            {RAW_STELLA_DISCOVERY_ASM}
          </pre>
        )}
      </section>

      {/* Append-Only SHA-256 Ledger */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              บัญชีตรวจสอบ Self-Discovery SHA-256 (Append-Only)
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              ENTRIES={ledger.length} · CHAIN_VALID={String(verify.valid).toUpperCase()} · HEAD={verify.headHash.slice(0, 16)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="เพิ่มบันทึกการสแกน..."
              className="w-60 sm:w-72 rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <button
              onClick={handleCommitNote}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" /> บันทึก
            </button>
          </div>
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {[...ledger].reverse().map((entry) => (
            <div
              key={entry.hash}
              className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono flex flex-wrap items-center justify-between gap-2"
            >
              <div className="space-y-0.5">
                <div className="text-slate-200">
                  <span className="text-sky-400">#{entry.index}</span>{" "}
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                    {entry.category}
                  </span>{" "}
                  <span>{entry.summary}</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  {entry.timestampIso} · KEY={entry.dedupKey}
                </div>
              </div>
              <div className="text-[10px] text-emerald-300">
                SHA256:{entry.hash.slice(0, 12)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
