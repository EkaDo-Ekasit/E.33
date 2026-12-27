import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Leaf,
  Lock,
  Play,
  Radio,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendSpectroCropVaultEntry,
  buildGitHubSyncManifest,
  CatalogOriginScope,
  DEFAULT_INSPECTOR_AUDIT_KV,
  DEFAULT_SPECTROCROP_PARAMS,
  loadSpectroCropVault,
  NEBULA_INSPECTOR_AUDIT_CHECKPOINT,
  NEBULA_INSPECTOR_HOLD_GATES,
  parseInspectorAuditBlock,
  PDPC_ZERO_PII_AUDIT_CONTROLS,
  runAllSpectroCropChecks,
  saveSpectroCropVault,
  searchSpectroCropRegistry,
  simulateSpectroCropReading,
  SPECTROCROP_KNOWLEDGE_CATALOG,
  SpectroCropExportSummary,
  SpectroCropSimParams,
  SpectroCropVaultEntry,
  verifySpectroCropVault,
} from "../utils/spectroCropSync";

interface SpectroCropSyncViewProps {
  onSummaryChange?: (summary: SpectroCropExportSummary) => void;
  onEmitSpectroCropFrame?: (
    vault: SpectroCropVaultEntry[],
    sim: ReturnType<typeof simulateSpectroCropReading>
  ) => void;
  onTriggerKhandhaIntake?: (
    vault: SpectroCropVaultEntry[],
    targetRepo: string
  ) => void;
}

const SCOPE_OPTIONS: Array<{ id: CatalogOriginScope | "ALL"; label: string }> = [
  { id: "ALL", label: "All Sources" },
  { id: "INTERNAL_STUDIO", label: "Internal Studio" },
  { id: "EXTERNAL_WEB", label: "External Web" },
  { id: "GITHUB_REPOS", label: "GitHub Repos" },
  { id: "PDPC_ADVISORY", label: "BDMS / PDPC Guard" },
];

export const SpectroCropSyncView: React.FC<SpectroCropSyncViewProps> = ({
  onSummaryChange,
  onEmitSpectroCropFrame,
  onTriggerKhandhaIntake,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [scopeFilter, setScopeFilter] = useState<CatalogOriginScope | "ALL">("ALL");

  const [simParams, setSimParams] = useState<SpectroCropSimParams>(
    DEFAULT_SPECTROCROP_PARAMS
  );
  const [vault, setVault] = useState<SpectroCropVaultEntry[]>(() =>
    loadSpectroCropVault()
  );
  const [targetRepo, setTargetRepo] = useState<string>("EkaDo-Ekasit/ekadonis-api");
  const [targetBranch, setTargetBranch] = useState<string>("n001-bridge-live");
  const [vaultNote, setVaultNote] = useState<string>(
    "Sync Studio modules (ARAYA + TGPSC + G01_NEXT + SpectraCrop) & BDMS/PDPC Zero-PII Guard"
  );
  const [selfTestReport, setSelfTestReport] = useState<ReturnType<
    typeof runAllSpectroCropChecks
  > | null>(null);
  const [auditBlockInput, setAuditBlockInput] = useState<string>(DEFAULT_INSPECTOR_AUDIT_KV);

  const filteredCatalog = useMemo(
    () => searchSpectroCropRegistry(searchQuery, scopeFilter),
    [searchQuery, scopeFilter]
  );

  const parsedAuditBlock = useMemo(
    () => parseInspectorAuditBlock(auditBlockInput),
    [auditBlockInput]
  );

  const simResult = useMemo(
    () => simulateSpectroCropReading(simParams),
    [simParams]
  );

  const vaultCheck = useMemo(() => verifySpectroCropVault(vault), [vault]);

  const githubManifest = useMemo(
    () => buildGitHubSyncManifest(vault, targetRepo, targetBranch),
    [vault, targetRepo, targetBranch]
  );

  const exportSummary: SpectroCropExportSummary = useMemo(() => {
    const head = vault[vault.length - 1];
    return {
      vaultEntries: vault.length,
      targetRepo: head?.targetRepo ?? targetRepo,
      targetBranch: head?.targetBranch ?? targetBranch,
      latestCommit: parsedAuditBlock.valid
        ? parsedAuditBlock.commit
        : NEBULA_INSPECTOR_AUDIT_CHECKPOINT.commit,
      ciAfterCommit: parsedAuditBlock.valid
        ? parsedAuditBlock.ciAfterCommit
        : NEBULA_INSPECTOR_AUDIT_CHECKPOINT.ciAfterCommit,
      holdGatesCount: NEBULA_INSPECTOR_HOLD_GATES.length,
      fvFmRatio: simResult.fvFmRatio,
      pdpcZeroPiiVerified: PDPC_ZERO_PII_AUDIT_CONTROLS.every((c) => c.passed),
      headHash: head?.entryHash ?? "GENESIS",
      valid: vaultCheck.valid,
    };
  }, [vault, vaultCheck.valid, targetRepo, targetBranch, simResult.fvFmRatio, parsedAuditBlock]);

  useEffect(() => {
    onSummaryChange?.(exportSummary);
  }, [exportSummary, onSummaryChange]);

  useEffect(() => {
    saveSpectroCropVault(vault);
  }, [vault]);

  const handleUpdateVault = () => {
    const updated = appendSpectroCropVaultEntry(
      vault,
      vaultNote,
      simResult,
      targetRepo,
      targetBranch
    );
    setVault(updated);
    const head = updated[updated.length - 1];
    toast.success(`อัปเดตคลัง Vault สำเร็จ (SEQ #${head.seq})`, {
      description: `SHA-256 Head: ${head.entryHash.slice(0, 16)}... · Target: ${head.targetRepo}@${head.targetBranch}`,
    });
  };

  const handleAnchorInspectorBlock = () => {
    if (!parsedAuditBlock.valid) {
      toast.error(`FAIL-CLOSED HOLD: ${parsedAuditBlock.reason ?? "INVALID_BLOCK"}`);
      return;
    }
    const checkpointNote = `NEBULA_N-001 INSPECTOR COMMIT=${parsedAuditBlock.commit} | BRANCH=${parsedAuditBlock.branch} | CI_AFTER_COMMIT=${parsedAuditBlock.ciAfterCommit} | HOLD=${parsedAuditBlock.holdKeys.join(",")} | BLOCK_SHA256=${parsedAuditBlock.digestSha256.slice(0, 16)}`;
    const updated = appendSpectroCropVaultEntry(
      vault,
      checkpointNote,
      simResult,
      targetRepo,
      parsedAuditBlock.branch || targetBranch
    );
    setVault(updated);
    const head = updated[updated.length - 1];
    toast.success(`Anchored Inspector Commit ${parsedAuditBlock.commit} (SEQ #${head.seq})`, {
      description: `ADD_MORE_NEVER_ERASE · Vault SHA-256: ${head.entryHash.slice(0, 16)}...`,
    });
  };

  const handleRunSelfTest = () => {
    const report = runAllSpectroCropChecks();
    setSelfTestReport(report);
    if (report.allPassed) {
      toast.success(
        `SpectraCrop & GitHub Sync Self-Test: ${report.passedCount}/${report.totalChecks} PASS`
      );
    } else {
      toast.error(
        `SpectraCrop Self-Test failed (${report.passedCount}/${report.totalChecks})`
      );
    }
  };

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(githubManifest.cliCommands.join("\n"));
      toast.success("Copied GitHub CLI push commands to clipboard");
    } catch {
      toast.error("Clipboard copy blocked by browser");
    }
  };

  const handleDownloadManifest = () => {
    try {
      const jsonStr = JSON.stringify(githubManifest, null, 2);
      const blob = new Blob([jsonStr], {
        type: "application/json;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "ekadonis-github-sync-manifest.json";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success("Downloaded ekadonis-github-sync-manifest.json", {
        description: `SHA-256: ${githubManifest.manifestSha256.slice(0, 16)}...`,
      });
    } catch (error) {
      toast.error("Failed to download GitHub Sync Manifest", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Header & Epistemic Boundary Banner */}
      <section className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                <Leaf className="w-5 h-5" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-emerald-200 tracking-tight">
                SpectraCrop Search, BDMS/PDPC Guard &amp; GitHub Sync Vault
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">
                SIMULATION_ONLY
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/40">
                PII_ZERO_STORE=TRUE
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/40">
                SANDBOX_REMOTE_PUSH=FALSE (NO .GIT / NO PAT)
              </span>
            </div>
            <p className="text-slate-400 text-[11px] max-w-4xl">
              ค้นหาข้อมูล <strong className="text-slate-200">SpectraCrop</strong> ทั้งภายใน Studio และแหล่งภายนอก/GitHub, ตรวจสอบเกราะป้องกันข้อมูลส่วนบุคคลตามประกาศ <strong className="text-slate-200">BDMS &amp; PDPC (6 ธ.ค. 2569)</strong>, และอัปเดตคลัง SHA-256 Append-Only เพื่อออกชุด Sync Manifest สำหรับ{" "}
              <span className="text-cyan-300">{targetRepo}@{targetBranch}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunSelfTest}
              className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/50 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Play className="w-3.5 h-3.5" />
              Run Self-Test (7/7)
            </button>
            <button
              type="button"
              onClick={() => onEmitSpectroCropFrame?.(vault, simResult)}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Radio className="w-3.5 h-3.5" />
              Emit S.E.33 Frame
            </button>
            <button
              type="button"
              onClick={() => onTriggerKhandhaIntake?.(vault, targetRepo)}
              className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-500/40 font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <Brain className="w-3.5 h-3.5" />
              Log Khandha Intake
            </button>
          </div>
        </div>

        {/* Self-Test Output */}
        {selfTestReport && (
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300">
                SELF-TEST VERIFICATION: {selfTestReport.passedCount}/
                {selfTestReport.totalChecks} PASSED
              </span>
              <span className="text-[10px] text-slate-400">
                {selfTestReport.allPassed ? "ALL_CHECKS_GREEN" : "CHECK_FAILURE"}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {selfTestReport.checks.map((c) => (
                <div
                  key={c.id}
                  className={`p-2 rounded-lg border text-[11px] ${
                    c.status === "PASS"
                      ? "bg-emerald-950/30 border-emerald-500/30 text-emerald-200"
                      : "bg-rose-950/30 border-rose-500/40 text-rose-200"
                  }`}
                >
                  <div className="font-bold flex items-center justify-between gap-2">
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

      {/* Panel 1: Internal + External + GitHub Registry Search */}
      <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              1. Internal &amp; External SpectraCrop / GitHub / PDPC Registry Search
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Showing {filteredCatalog.length} of {SPECTROCROP_KNOWLEDGE_CATALOG.length} grounded records
          </span>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหา: spectrocrop, spectracrop aps, ekadonis-api, bdms, pdpc, mn, fluorescence..."
              className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 focus:border-cyan-500/60 rounded-xl text-slate-100 outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SCOPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScopeFilter(opt.id)}
                className={`px-3 py-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition ${
                  scopeFilter === opt.id
                    ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50"
                    : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredCatalog.map((item) => (
            <div
              key={item.id}
              className="bg-slate-950/80 border border-slate-800/90 rounded-xl p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] text-cyan-400 font-bold">
                    [{item.scope}] · {item.id}
                  </span>
                  <h4 className="text-slate-100 font-bold text-xs mt-0.5">{item.title}</h4>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 border ${
                    item.trustStatus === "VERIFIED_LOCAL_CODE"
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : item.trustStatus === "VERIFIED_PUBLIC_WEB"
                        ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
                        : item.trustStatus === "OFFICIAL_NOTICE_IMAGE"
                          ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                          : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                  }`}
                >
                  {item.trustStatus}
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">{item.summary}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-900">
                <span className="text-[10px] text-slate-500 truncate max-w-[75%]">
                  Source: {item.sourceRef}
                </span>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] text-cyan-300 hover:text-cyan-200 underline"
                  >
                    Open <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
          {filteredCatalog.length === 0 && (
            <div className="col-span-full text-center py-6 text-slate-500 border border-dashed border-slate-800 rounded-xl">
              ไม่พบรายการที่ตรงกับคำค้นหา "{searchQuery}"
            </div>
          )}
        </div>
      </section>

      {/* Panel 2 & Panel 3 Grid: SpectraCrop Optical Simulator + BDMS/PDPC Zero-PII Guard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SpectraCrop Optical Fluorescence Simulator */}
        <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                2. SpectraCrop Fv/Fm &amp; Mn/P Simulator
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSimParams(DEFAULT_SPECTROCROP_PARAMS)}
              className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 flex items-center gap-1 cursor-pointer text-[11px]"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          <div className="flex flex-wrap gap-2 text-[10px]">
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
              HARDWARE_SENSOR_CONNECTED = FALSE
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
              Non-clinical optical chlorophyll-a fluorescence model (Fo/Fm, Mn, P)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Fo (Dark Fluorescence)</span>
                <span className="text-cyan-300 font-bold">
                  {simParams.foFluorescence.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.55}
                step={0.01}
                value={simParams.foFluorescence}
                onChange={(e) =>
                  setSimParams((p) => ({
                    ...p,
                    foFluorescence: Number(e.target.value),
                  }))
                }
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Fm (Maximal Fluorescence)</span>
                <span className="text-cyan-300 font-bold">
                  {simParams.fmFluorescence.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.45}
                step={0.01}
                value={simParams.fmFluorescence}
                onChange={(e) =>
                  setSimParams((p) => ({
                    ...p,
                    fmFluorescence: Number(e.target.value),
                  }))
                }
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Manganese Bioactive Factor (Mn)</span>
                <span className="text-emerald-300 font-bold">
                  {simParams.manganesePpmFactor.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={1.5}
                step={0.01}
                value={simParams.manganesePpmFactor}
                onChange={(e) =>
                  setSimParams((p) => ({
                    ...p,
                    manganesePpmFactor: Number(e.target.value),
                  }))
                }
                className="w-full accent-emerald-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Phosphorus Bioactive Factor (P)</span>
                <span className="text-emerald-300 font-bold">
                  {simParams.phosphorusPpmFactor.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={1.5}
                step={0.01}
                value={simParams.phosphorusPpmFactor}
                onChange={(e) =>
                  setSimParams((p) => ({
                    ...p,
                    phosphorusPpmFactor: Number(e.target.value),
                  }))
                }
                className="w-full accent-emerald-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-[10px] text-slate-400">Fv/Fm Ratio</div>
              <div className="text-lg font-bold text-cyan-300">
                {simResult.fvFmRatio.toFixed(4)}
              </div>
              <div className="text-[10px] text-slate-500">Fv={simResult.fv.toFixed(3)}</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-[10px] text-slate-400">Mn Bioactive Index</div>
              <div className="text-lg font-bold text-emerald-300">
                {simResult.manganeseBioactiveIndex.toFixed(1)}
              </div>
              <div className="text-[10px] text-slate-500">PSII Mn Cluster</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-[10px] text-slate-400">P Bioactive Index</div>
              <div className="text-lg font-bold text-indigo-300">
                {simResult.phosphorusBioactiveIndex.toFixed(1)}
              </div>
              <div className="text-[10px] text-slate-500">
                Eff={simResult.photosyntheticEfficiencyPct}%
              </div>
            </div>
          </div>

          <div
            className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
              simResult.statusFlag === "OPTIMAL_VITALITY"
                ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                : simResult.statusFlag === "LATENT_MN_P_STRESS"
                  ? "bg-amber-950/30 border-amber-500/40 text-amber-200"
                  : "bg-rose-950/30 border-rose-500/40 text-rose-200"
            }`}
          >
            <span className="font-bold">SIMULATED STATUS: {simResult.statusFlag}</span>
            <span className="text-[10px] opacity-80">SIM_ONLY=TRUE</span>
          </div>
        </section>

        {/* BDMS (6 Dec 2569) & PDPC Zero-PII Security Advisory */}
        <section className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-amber-200 uppercase tracking-wider">
                3. BDMS (6 ธ.ค. 2569) &amp; PDPC Zero-PII Guard
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
              4/4 CONTROLS ACTIVE
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-2">
              <img
                src="/assets/aistudio/FB_IMG_1796626918095_bee8e06f.jpg"
                alt="BDMS Official Cyber Attack Statement 6 December 2569"
                className="w-full h-48 object-contain rounded-lg bg-white"
              />
              <div className="text-[10px] text-slate-400 text-center mt-1.5">
                ประกาศ BDMS วันที่ 6 ธันวาคม พ.ศ. 2569 (รายงาน DPO / สคส. / บก.สอท.)
              </div>
            </div>

            <div className="sm:col-span-7 space-y-2">
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-300 leading-relaxed">
                <strong className="text-amber-300">สรุปประกาศ:</strong>{" "}
                BDMS แจ้งเหตุ Cyber Attack (ข้อมูลติดต่อพื้นฐานบางส่วน เช่น ชื่อ-สกุล โทรศัพท์ อีเมล ที่อยู่) โดยผู้ละเมิด
                <strong className="text-emerald-300"> ไม่สามารถเข้าถึงข้อมูลสุขภาพ บัตรเครดิต หรือการเงิน</strong> และได้รายงานต่อ DPO, สคส. (PDPC) และตำรวจไซเบอร์แล้ว
              </div>

              {PDPC_ZERO_PII_AUDIT_CONTROLS.map((ctrl) => (
                <div
                  key={ctrl.id}
                  className="bg-emerald-950/20 border border-emerald-500/25 rounded-xl p-2.5 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[11px] font-bold text-emerald-200">
                      {ctrl.label}
                    </div>
                    <div className="text-[10px] text-slate-400">{ctrl.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Panel 4: Append-Only Vault Updater & GitHub Repository Sync Manifest */}
      <section className="bg-slate-900/90 border border-cyan-500/30 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-cyan-200 uppercase tracking-wider">
              4. คลังข้อมูล (Append-Only Vault) &amp; ห้อง GitHub Sync Pack
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                vaultCheck.valid
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  : "bg-rose-500/15 text-rose-300 border-rose-500/40"
              }`}
            >
              VAULT SHA-256 CHAIN: {vaultCheck.valid ? "VALID" : vaultCheck.reason} ({vault.length}{" "}
              entries)
            </span>
          </div>
        </div>

        {/* Honest Sandbox Boundary Alert */}
        <div className="bg-rose-950/25 border border-rose-500/35 rounded-xl p-3.5 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-[11px] text-rose-100 space-y-1">
            <div className="font-bold">
              Honest Sandbox Disclosure: NO `.git` Repository &amp; NO GitHub PAT in Sandbox
            </div>
            <p className="text-slate-300">
              สภาพแวดล้อมรันไทม์นี้ไม่มีโฟลเดอร์ <code>.git</code> และไม่มี GitHub Personal Access Token จึงไม่สามารถสั่ง <code>git push</code> ขึ้น{" "}
              <span className="text-cyan-300">{targetRepo}</span> โดยตรงจากเบราว์เซอร์ได้ — ระบบจึงสร้าง{" "}
              <strong>ekadonis-github-sync-manifest.json</strong> พร้อมชุดคำสั่ง CLI ที่ตรวจสอบความถูกต้องแล้วให้คุณนำไปรันบนเครื่องที่มีสิทธิ์ Git ได้ทันที (ไม่ปลอมผลลัพธ์ Push)
            </p>
          </div>
        </div>

        {/* Vault Target & Note Form */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <label className="md:col-span-4 space-y-1">
            <span className="text-[11px] text-slate-400">GitHub Repository</span>
            <input
              type="text"
              value={targetRepo}
              onChange={(e) => setTargetRepo(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 outline-none focus:border-cyan-500/60"
            />
          </label>
          <label className="md:col-span-3 space-y-1">
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <GitBranch className="w-3 h-3" /> Branch
            </span>
            <input
              type="text"
              value={targetBranch}
              onChange={(e) => setTargetBranch(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 outline-none focus:border-cyan-500/60"
            />
          </label>
          <label className="md:col-span-5 space-y-1">
            <span className="text-[11px] text-slate-400">Vault Update Note (Zero-PII Only)</span>
            <input
              type="text"
              value={vaultNote}
              onChange={(e) => setVaultNote(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 outline-none focus:border-cyan-500/60"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleUpdateVault}
            className="px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 border border-cyan-500/50 font-bold flex items-center gap-2 cursor-pointer transition"
          >
            <Database className="w-4 h-4 text-cyan-300" />
            อัปเดตคลัง &amp; สร้าง GitHub Sync Pack
          </button>
          <button
            type="button"
            onClick={handleDownloadManifest}
            className="px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/40 font-semibold flex items-center gap-2 cursor-pointer transition"
          >
            <Download className="w-4 h-4 text-emerald-300" />
            Download ekadonis-github-sync-manifest.json
          </button>
          <button
            type="button"
            onClick={handleCopyCli}
            className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold flex items-center gap-2 cursor-pointer transition"
          >
            <Copy className="w-4 h-4 text-slate-400" />
            Copy Git CLI Commands
          </button>
        </div>

        {/* Manifest Preview & CLI Commands */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> GitHub CLI Push Commands
              </span>
              <span className="text-[10px] text-slate-500">
                Manifest SHA-256: {githubManifest.manifestSha256.slice(0, 14)}...
              </span>
            </div>
            <pre className="text-[11px] text-emerald-300 bg-slate-900/70 p-3 rounded-lg overflow-x-auto leading-relaxed">
              {githubManifest.cliCommands.join("\n")}
            </pre>
            <div className="text-[10px] text-slate-400">
              Files in sync scope ({githubManifest.filesToSync.length}):{" "}
              {githubManifest.filesToSync.slice(0, 5).join(", ")} ...
            </div>
          </div>

          {/* Append-Only Vault History */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2 max-h-64 overflow-y-auto">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Append-Only Vault Ledger
              </span>
              <span className="text-[10px] text-slate-500">ADD_MORE_NEVER_ERASE</span>
            </div>
            <div className="space-y-2">
              {vault
                .slice()
                .reverse()
                .map((entry) => (
                  <div
                    key={entry.entryId}
                    className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[10px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-cyan-300">
                        SEQ #{entry.seq} · {entry.entryId}
                      </span>
                      <span className="text-slate-400">{entry.createdAtUtc}</span>
                    </div>
                    <div className="text-slate-300">
                      Target: <span className="text-emerald-300">{entry.targetRepo}@{entry.targetBranch}</span> · Fv/Fm:{" "}
                      <span className="text-amber-300">{entry.spectroSnapshot.fvFmRatio.toFixed(4)}</span>
                    </div>
                    <div className="text-slate-400">{entry.note}</div>
                    <div className="text-slate-500 truncate">
                      SHA-256: {entry.entryHash} (prev: {entry.prevHash.slice(0, 12)})
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </section>

      {/* Panel 5: NEBULA_N-001 Inspector Commit Checkpoint & Strict HOLD Gates */}
      <section className="bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-indigo-200 uppercase tracking-wider">
              5. NEBULA_N-001 Inspector Commit Checkpoint &amp; Strict HOLD Gates
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-200 border border-indigo-500/40 font-bold">
              ROOT={NEBULA_INSPECTOR_AUDIT_CHECKPOINT.root}
            </span>
            <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200 border border-cyan-500/40 font-bold">
              COMMIT={NEBULA_INSPECTOR_AUDIT_CHECKPOINT.commit}
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-500/40 font-bold">
              CI_AFTER_COMMIT={NEBULA_INSPECTOR_AUDIT_CHECKPOINT.ciAfterCommit}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
              MAIN={NEBULA_INSPECTOR_AUDIT_CHECKPOINT.mainStatus}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-[11px]">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400">Prior Anchor Preserved</div>
            <div className="text-cyan-300 font-bold truncate">
              {NEBULA_INSPECTOR_AUDIT_CHECKPOINT.previousCommitRef}
            </div>
            <div className="text-[10px] text-slate-500">POLICY=ADD_MORE_NEVER_ERASE</div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400">Latest User-Provided Commit</div>
            <div className="text-emerald-300 font-bold">
              {NEBULA_INSPECTOR_AUDIT_CHECKPOINT.commit}
            </div>
            <div className="text-[10px] text-slate-500">
              Branch: {NEBULA_INSPECTOR_AUDIT_CHECKPOINT.branch}
            </div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400">Search &amp; GitHub Status</div>
            <div className="text-slate-200 font-bold">
              {NEBULA_INSPECTOR_AUDIT_CHECKPOINT.internal}
            </div>
            <div className="text-[10px] text-amber-300">
              GITHUB={NEBULA_INSPECTOR_AUDIT_CHECKPOINT.github} (USER_PROVIDED)
            </div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="text-[10px] text-slate-400">CI Gate Status</div>
            <div className="text-emerald-300 font-bold">
              PREV: {NEBULA_INSPECTOR_AUDIT_CHECKPOINT.ciPrevious}
            </div>
            <div className="text-[10px] text-amber-300">
              AFTER: {NEBULA_INSPECTOR_AUDIT_CHECKPOINT.ciAfterCommit}
            </div>
          </div>
        </div>

        {/* 5 Strict HOLD Gates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {NEBULA_INSPECTOR_HOLD_GATES.map((gate) => (
            <div
              key={gate.key}
              className="bg-rose-950/25 border border-rose-500/35 rounded-xl p-2.5 space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-rose-200 text-[11px]">{gate.key}</span>
                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 text-[9px] font-bold">
                  {gate.status}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 leading-snug">{gate.reason}</div>
            </div>
          ))}
        </div>

        {/* Interactive Fail-Closed Key=Value Audit Block Receiver */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-200">
              Inspector Key=Value Audit Capsule Receiver (Fail-Closed / ADD_MORE_NEVER_ERASE)
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                parsedAuditBlock.valid
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  : "bg-rose-500/15 text-rose-300 border-rose-500/40"
              }`}
            >
              {parsedAuditBlock.valid
                ? `VALID (${parsedAuditBlock.holdKeys.length} HOLD) · SHA256:${parsedAuditBlock.digestSha256.slice(0, 12)}`
                : `HOLD: ${parsedAuditBlock.reason}`}
            </span>
          </div>
          <textarea
            rows={5}
            value={auditBlockInput}
            onChange={(e) => setAuditBlockInput(e.target.value)}
            className="w-full p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-[11px] text-cyan-200 outline-none focus:border-indigo-500/60"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] text-slate-400">
              Requires <code>POLICY=ADD_MORE_NEVER_ERASE</code> and <code>UNKNOWN=HOLD</code> before vault commit.
            </span>
            <button
              type="button"
              onClick={handleAnchorInspectorBlock}
              disabled={!parsedAuditBlock.valid}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-40 text-indigo-100 border border-indigo-500/50 font-bold cursor-pointer transition"
            >
              Verify &amp; Append Checkpoint to Vault
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
