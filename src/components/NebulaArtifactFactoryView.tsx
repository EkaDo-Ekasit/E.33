import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Factory,
  FileJson,
  Fingerprint,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import { sha256Hex } from "../utils/arayaTimeCell";
import {
  appendFactoryLedgerEntry,
  buildArtifactFactorySe33Frame,
  compareSha256WithReference,
  createInitialFactoryStore,
  FactoryLedgerEntry,
  FactoryStoreState,
  formatRegistryJsonl,
  loadPersistedNebulaFactoryBundle,
  manufactureArtifact,
  NEBULA_FACTORY_GOVERNANCE,
  NEBULA_FACTORY_MODULES,
  NEBULA_FACTORY_PYTHON_SOURCE,
  NebulaFactoryExportSummary,
  runAllArtifactFactorySelfTests,
  savePersistedNebulaFactoryBundle,
  summarizeFactoryForExport,
  USER_REFERENCE_SHA256,
  verifyFactoryLedger,
} from "../utils/nebulaArtifactFactory";

interface NebulaArtifactFactoryViewProps {
  onSummaryChange?: (summary: NebulaFactoryExportSummary) => void;
  onEmitFrame?: (frame: SE33FrameData, store: FactoryStoreState) => void;
  onTriggerKhandhaIntake?: (
    ledger: FactoryLedgerEntry[],
    store: FactoryStoreState,
    label: string
  ) => void;
  onTriggerMasterExport?: () => void;
}

export const NebulaArtifactFactoryView: React.FC<NebulaArtifactFactoryViewProps> = ({
  onSummaryChange,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
}) => {
  const initialBundle = useMemo(() => loadPersistedNebulaFactoryBundle(), []);
  const [store, setStore] = useState<FactoryStoreState>(initialBundle.store);
  const [ledger, setLedger] = useState<FactoryLedgerEntry[]>(initialBundle.ledger);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    initialBundle.store.products[0]?.productId ?? null
  );
  const [parentStrain, setParentStrain] = useState("MASTER");
  const [generationInput, setGenerationInput] = useState<number>(1);
  const [referenceSha256, setReferenceSha256] = useState(USER_REFERENCE_SHA256);
  const [customVerifyText, setCustomVerifyText] = useState("");
  const [showSource, setShowSource] = useState(false);
  const seqRef = useRef<bigint>(98000n);

  const selfTests = useMemo(() => runAllArtifactFactorySelfTests(), []);
  const ledgerVerify = useMemo(() => verifyFactoryLedger(ledger), [ledger]);
  const registryJsonl = useMemo(
    () => formatRegistryJsonl(store.registryEvents),
    [store.registryEvents]
  );

  const selectedProduct = useMemo(
    () =>
      store.products.find((p) => p.productId === selectedProductId) ??
      store.products[0] ??
      null,
    [store.products, selectedProductId]
  );

  const customVerifyDigest = useMemo(() => {
    if (!customVerifyText) return null;
    return sha256Hex(customVerifyText);
  }, [customVerifyText]);

  const activeDigestToVerify =
    customVerifyDigest ?? selectedProduct?.verification.digest ?? null;

  const refComparison = useMemo(
    () => compareSha256WithReference(activeDigestToVerify, referenceSha256),
    [activeDigestToVerify, referenceSha256]
  );

  const exportSummary = useMemo(
    () => summarizeFactoryForExport(store, ledger, referenceSha256),
    [store, ledger, referenceSha256]
  );

  useEffect(() => {
    savePersistedNebulaFactoryBundle({
      store,
      ledger,
      summary: exportSummary,
    });
    onSummaryChange?.(exportSummary);
  }, [store, ledger, exportSummary, onSummaryChange]);

  const appendLog = (
    category: FactoryLedgerEntry["category"],
    targetRef: string,
    dedupKey: string,
    summary: string
  ) => {
    setLedger((prev) => {
      const res = appendFactoryLedgerEntry(prev, {
        category,
        targetRef,
        dedupKey,
        summary,
      });
      return res.ledger;
    });
  };

  const handleManufacture = () => {
    const res = manufactureArtifact(store, {
      parent: parentStrain.trim() || "MASTER",
      generation: Math.max(1, Math.floor(generationInput || 1)),
    });
    if (res.ok && res.product) {
      setStore(res.store);
      setSelectedProductId(res.product.productId);
      appendLog(
        "FACTORY_PRODUCE",
        res.product.productId,
        `NEBULA_FACTORY:PRODUCT:${res.product.verification.digest}`,
        `Produced ${res.product.productId} (${res.product.verification.size_bytes}B, SHA-256 ${res.product.verification.digest.slice(0, 14)}...)`
      );
      toast.success("ผลิต Defensive Test Artifact สำเร็จ", {
        description: `${res.product.productId} • ${res.product.verification.size_bytes} bytes`,
      });
    }
  };

  const handleTestOverwriteBlock = () => {
    if (!selectedProduct) {
      toast.info("กรุณาผลิตอาร์ติแฟกต์อย่างน้อย 1 ชิ้นก่อนทดสอบกันการเขียนทับ");
      return;
    }
    const dup = manufactureArtifact(store, {
      explicitProductId: selectedProduct.productId,
    });
    if (dup.overwriteBlocked) {
      setStore(dup.store);
      appendLog(
        "FACTORY_OVERWRITE_BLOCK",
        selectedProduct.productId,
        `NEBULA_FACTORY:BLOCK:${selectedProduct.productId}:${dup.store.blockedOverwrites}`,
        `MC-012 Export Gate blocked overwrite on ${selectedProduct.productId}`
      );
      toast.warning("MC-012 ปฏิเสธการเขียนทับสำเร็จ", {
        description: dup.error ?? "Append-only policy: refusing overwrite",
      });
    }
  };

  const handleResetFactory = () => {
    const reset = createInitialFactoryStore();
    setStore(reset);
    setSelectedProductId(null);
    appendLog(
      "FACTORY_RESET",
      "products/",
      `NEBULA_FACTORY:RESET:${Date.now()}`,
      "Cleared virtual product store (SHA-256 audit ledger preserved append-only)"
    );
    toast.info("ล้างคลังจำลอง products/ แล้ว", {
      description: "ประวัติ SHA-256 Audit Ledger ยังคงเก็บแบบ Append-Only",
    });
  };

  const handleEmitFrameClick = () => {
    seqRef.current += 1n;
    const { frame } = buildArtifactFactorySe33Frame(store, seqRef.current);
    onEmitFrame?.(frame, store);
  };

  const handleDownload = (filename: string, content: string, mime: string) => {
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

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`คัดลอก ${label} แล้ว`);
    } catch {
      toast.error(`ไม่สามารถคัดลอก ${label} ได้`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-sky-950/40 border border-sky-500/30 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-sky-500/20 text-sky-200 border border-sky-400/40">
                MODULE 58 • MC-001..MC-012
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-200 border border-emerald-400/40">
                {NEBULA_FACTORY_GOVERNANCE.productType}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-950/80 text-cyan-300 border border-slate-700">
                Products: {store.products.length} • Blocked Overwrites: {store.blockedOverwrites}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <Factory className="w-6 h-6 text-sky-400" />
              NEBULA Defensive Artifact Factory &amp; SHA-256 Verifier
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">
              วงจรผลิตอาร์ติแฟกต์ทดสอบเชิงป้องกัน (<code className="text-sky-300 font-mono">MC-001..MC-012</code>)
              แบบ Append-Only ในเบราว์เซอร์ — ตัวชี้วัดพฤติกรรมทั้งหมดเป็น{" "}
              <code className="text-emerald-300 font-mono">CREATE_MARKER_ONLY / RECORD_ONLY</code>{" "}
              พร้อมตัวตรวจจับการเขียนทับ (<code className="text-amber-300 font-mono">MC-012</code>)
              และตัวเทียบค่าแฮช SHA-256 อ้างอิง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleManufacture}
              className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-sky-500/25 hover:bg-sky-500/35 text-sky-100 border border-sky-400/60 flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Produce Artifact
            </button>
            <button
              type="button"
              onClick={handleTestOverwriteBlock}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> ทดสอบกันเขียนทับ
            </button>
            <button
              type="button"
              onClick={() => setShowSource((v) => !v)}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-violet-300" /> {showSource ? "ซ่อนสรุปโค้ด" : "ดูสรุปโค้ด"}
            </button>
            <button
              type="button"
              onClick={handleResetFactory}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> ล้างคลังจำลอง
            </button>
          </div>
        </div>

        {/* Strain Controls */}
        <div className="mt-4 flex flex-wrap items-center gap-3 bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-xs font-mono">
          <label className="flex items-center gap-2 text-slate-300">
            Parent:
            <input
              type="text"
              value={parentStrain}
              onChange={(e) => setParentStrain(e.target.value)}
              className="w-32 px-2 py-1 rounded-lg bg-slate-900 text-white border border-slate-700 focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="flex items-center gap-2 text-slate-300">
            Generation:
            <input
              type="number"
              min={1}
              max={999}
              value={generationInput}
              onChange={(e) => setGenerationInput(Number(e.target.value) || 1)}
              className="w-20 px-2 py-1 rounded-lg bg-slate-900 text-white border border-slate-700 focus:outline-none focus:border-sky-400"
            />
          </label>
          <span className="text-slate-500">
            CELL={NEBULA_FACTORY_GOVERNANCE.cellId} • PROJECT={NEBULA_FACTORY_GOVERNANCE.projectId} • ENGINE={NEBULA_FACTORY_GOVERNANCE.engine}
          </span>
        </div>

        {/* 12-Module Circuit Strip */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {NEBULA_FACTORY_MODULES.map((m) => (
            <div
              key={m.code}
              className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5 font-mono"
            >
              <div className="text-[10px] font-bold text-sky-300">{m.code}</div>
              <div className="text-[11px] font-semibold text-white truncate">{m.name}</div>
              <div className="text-[10px] text-slate-400 truncate">{m.role}</div>
            </div>
          ))}
        </div>
      </div>

      {showSource && (
        <pre className="bg-slate-950/90 border border-violet-500/30 rounded-2xl p-4 text-[11px] font-mono text-slate-200 overflow-x-auto leading-relaxed">
          {NEBULA_FACTORY_PYTHON_SOURCE}
        </pre>
      )}

      {/* SHA-256 Reference Anchor Verifier */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Fingerprint className="w-4 h-4 text-amber-400" />
            ตัวเทียบค่าแฮช SHA-256 อ้างอิง (Reference Anchor Verifier)
          </h3>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
              refComparison.status === "MATCH"
                ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
                : refComparison.status === "MISMATCH"
                  ? "bg-amber-500/20 text-amber-200 border-amber-400/50"
                  : refComparison.status === "INVALID_REFERENCE"
                    ? "bg-rose-500/20 text-rose-200 border-rose-400/50"
                    : "bg-slate-800 text-slate-400 border-slate-700"
            }`}
          >
            {refComparison.status === "MATCH"
              ? "SHA-256 MATCH"
              : refComparison.status === "MISMATCH"
                ? "SHA-256 MISMATCH"
                : refComparison.status === "INVALID_REFERENCE"
                  ? "INVALID 64-HEX"
                  : "WAITING FOR ARTIFACT / INPUT"}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px] font-mono">
          <div className="space-y-1">
            <label className="text-slate-400 block">
              Reference SHA-256 (ค่าอ้างอิงที่ผู้ใช้ส่งมา)
            </label>
            <input
              type="text"
              value={referenceSha256}
              onChange={(e) => setReferenceSha256(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 text-amber-200 border border-slate-700 focus:outline-none focus:border-amber-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-slate-400 block">
              Actual SHA-256 ({customVerifyDigest ? "จากข้อความที่วางทดสอบ" : selectedProduct?.productId ?? "ยังไม่มีอาร์ติแฟกต์"})
            </label>
            <div className="px-3 py-2 rounded-xl bg-slate-950 text-cyan-200 border border-slate-800 break-all min-h-[38px]">
              {activeDigestToVerify ?? "-"}
            </div>
          </div>
        </div>

        <div className="space-y-1 text-[11px] font-mono">
          <label className="text-slate-400 block">
            วางข้อความ/JSON ใดๆ เพื่อคำนวณ SHA-256 เทียบกับ Reference (เว้นว่างเพื่อเทียบกับอาร์ติแฟกต์ที่เลือก)
          </label>
          <textarea
            rows={2}
            value={customVerifyText}
            onChange={(e) => setCustomVerifyText(e.target.value)}
            placeholder="วางข้อความหรือ JSON ที่ต้องการตรวจสอบ..."
            className="w-full px-3 py-2 rounded-xl bg-slate-950 text-slate-200 border border-slate-700 focus:outline-none focus:border-cyan-400"
          />
        </div>
      </div>

      {/* Main Grid: Virtual products/ + Canonical JSON & Registry JSONL */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Virtual products/ list */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <FileJson className="w-4 h-4 text-sky-400" />
              products/ ({store.products.length})
            </h3>
          </div>
          {store.products.length === 0 ? (
            <div className="text-xs font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded-xl p-6 text-center">
              ยังไม่มีอาร์ติแฟกต์ — กด &quot;Produce Artifact&quot; เพื่อสร้างไฟล์แรก
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
              {store.products.map((p) => {
                const isSelected = selectedProduct?.productId === p.productId;
                return (
                  <button
                    key={p.productId}
                    type="button"
                    onClick={() => setSelectedProductId(p.productId)}
                    className={`w-full text-left rounded-xl px-3 py-2 border text-[11px] font-mono transition cursor-pointer ${
                      isSelected
                        ? "bg-sky-500/20 border-sky-400/60 text-sky-100"
                        : "bg-slate-950/75 border-slate-800 text-slate-200 hover:border-slate-700"
                    }`}
                  >
                    <div className="font-bold truncate">{p.productId}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {p.verification.digest.slice(0, 16)}... • {p.verification.size_bytes}B • G{p.strain.generation}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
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
                onTriggerKhandhaIntake?.(ledger, store, `P${store.products.length}`)
              }
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-400/40 flex items-center justify-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> เข้า Khandha
            </button>
            <button
              type="button"
              onClick={onTriggerMasterExport}
              disabled={!onTriggerMasterExport}
              className="col-span-2 px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-200 border border-emerald-400/40 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Master Export
            </button>
          </div>
        </div>

        {/* Canonical JSON Preview + registry/events.jsonl */}
        <div className="xl:col-span-2 space-y-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
                {selectedProduct
                  ? `${selectedProduct.virtualPath} (Canonical JSON)`
                  : "ตัวอย่าง Canonical JSON (MC-009)"}
              </h3>
              {selectedProduct && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy("JSON", selectedProduct.canonicalJson)
                    }
                    className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownload(
                        `${selectedProduct.productId}.json`,
                        selectedProduct.canonicalJson,
                        "application/json;charset=utf-8"
                      )
                    }
                    className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-400/40 flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> JSON
                  </button>
                </div>
              )}
            </div>
            <pre className="max-h-60 overflow-auto bg-slate-950/90 border border-slate-800 rounded-xl p-3 text-[11px] font-mono text-emerald-200 leading-relaxed">
              {selectedProduct
                ? selectedProduct.canonicalJson
                : "กด Produce Artifact เพื่อดูไฟล์ JSON แบบจัดเรียงคีย์ (sort_keys=True)"}
            </pre>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Terminal className="w-4 h-4 text-cyan-400" />
                registry/events.jsonl ({store.registryEvents.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  handleDownload(
                    "events.jsonl",
                    registryJsonl,
                    "application/x-ndjson;charset=utf-8"
                  )
                }
                disabled={store.registryEvents.length === 0}
                className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 text-cyan-200 border border-cyan-400/40 flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" /> Download events.jsonl
              </button>
            </div>
            <pre className="max-h-40 overflow-auto bg-slate-950/90 border border-slate-800 rounded-xl p-3 text-[11px] font-mono text-cyan-200 leading-relaxed whitespace-pre-wrap break-all">
              {registryJsonl || "ยังไม่มีเหตุการณ์ PRODUCT_CREATED"}
            </pre>
          </div>
        </div>
      </div>

      {/* Safety Notice */}
      <div className="text-[11px] font-mono text-slate-400 bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-start gap-2">
        <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
        <span>
          ปลอดภัย 100%: โมดูลนี้ทำงานเฉพาะในเบราว์เซอร์และ <code className="text-slate-200">localStorage</code> เท่านั้น
          ไม่เชื่อมต่อเครือข่ายภายนอก ไม่เขียนไฟล์ลงเครื่องจริง และตัวชี้วัดทั้งหมดเป็นแบบ{" "}
          <code className="text-emerald-300">RECORD_ONLY / CREATE_MARKER_ONLY</code>
        </span>
      </div>

      {/* Bottom Row: Self-Tests & SHA-256 Audit Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Artifact Factory Self-Tests (MCF_01..MCF_06)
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
                  <span className="text-sky-300 font-bold">{r.id}</span>{" "}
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
              SHA-256 Factory Audit Ledger
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {NEBULA_FACTORY_GOVERNANCE.storage} • {ledgerVerify.headHash.slice(0, 10)}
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
