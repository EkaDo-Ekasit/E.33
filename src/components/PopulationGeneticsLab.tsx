import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Dna,
  Sliders,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  Download,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  CheckCircle2,
  FileSpreadsheet,
  FileJson,
  RefreshCw,
  Upload,
  Copy,
  Check,
  FileText,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import {
  MATING_PRESETS,
  GENESIS_HASH,
  SimulationParams,
  BioAuditLedgerEntry,
  ChainVerificationResult,
  computeGenotypeFrequencies,
  simulatePopulationGenerations,
  createBioAuditEntry,
  verifyBioAuditChain,
  computeMortonCrowMuller,
  computeLangmuirOccupancy,
} from "../utils/populationGenetics";

const LEDGER_STORAGE_KEY = "ekadonis_bio_audit_genetics_ledger_v1";

const DEFAULT_PARAMS: SimulationParams = {
  initialQ: 0.05,
  inbreedingF: 0.25,
  selectionS: 0.8,
  dominanceH: 0.05,
  effectivePopSize: 100,
  includeDrift: true,
  mutationRateMu: 0.00001,
  generations: 25,
};

export const PopulationGeneticsLab: React.FC = () => {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [operatorId, setOperatorId] = useState<string>("EKASIT DEEJUNDA");
  const [auditTag, setAuditTag] = useState<string>("Full-Sib Inbreeding Benchmark");
  const [anonymizeExport, setAnonymizeExport] = useState<boolean>(false);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [mcmA, setMcmA] = useState<number>(0.021);
  const [mcmB, setMcmB] = useState<number>(0.485);
  const [ligandNm, setLigandNm] = useState<number>(1.0); // 1e-9 M = 1 nM
  const [kdPm, setKdPm] = useState<number>(11.5); // 1.15e-11 M = 11.5 pM
  const [tempC, setTempC] = useState<number>(37.0);
  const [chartTab, setChartTab] = useState<"trajectory" | "genotypes" | "load" | "mcm_langmuir">("trajectory");

  // Append-only SHA-256 ledger state
  const [ledger, setLedger] = useState<BioAuditLedgerEntry[]>(() => {
    try {
      const raw = localStorage.getItem(LEDGER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [chainStatus, setChainStatus] = useState<ChainVerificationResult>({
    isValid: true,
    verifiedCount: 0,
    brokenAtSeq: null,
    reason: null,
  });
  const [isDownloadOpen, setIsDownloadOpen] = useState<boolean>(false);
  const downloadRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Baseline single-generation Wright vs HWE metrics
  const baseline = useMemo(
    () => computeGenotypeFrequencies(params.initialQ, params.inbreedingF),
    [params.initialQ, params.inbreedingF]
  );

  // Multi-generation simulation series
  const generationSteps = useMemo(
    () => simulatePopulationGenerations(params),
    [params]
  );

  const finalStep = generationSteps[generationSteps.length - 1];

  const mcmResult = useMemo(
    () => computeMortonCrowMuller(params.inbreedingF, mcmA, mcmB),
    [params.inbreedingF, mcmA, mcmB]
  );

  const langmuirResult = useMemo(
    () => computeLangmuirOccupancy(ligandNm * 1e-9, kdPm * 1e-12, tempC),
    [ligandNm, kdPm, tempC]
  );

  const mcmCurveData = useMemo(() => {
    return Array.from({ length: 11 }, (_, idx) => {
      const fVal = idx * 0.05;
      const res = computeMortonCrowMuller(fVal, mcmA, mcmB);
      const wright = computeGenotypeFrequencies(params.initialQ, fVal);
      return {
        fLabel: fVal.toFixed(2),
        survivalPct: Number(res.survivalPct.toFixed(2)),
        recessivePct: Number((wright.inbredaa * 100).toFixed(4)),
      };
    });
  }, [mcmA, mcmB, params.initialQ]);

  const effectiveOperatorLabel = anonymizeExport
    ? "ANON-OPERATOR-0x0"
    : operatorId.trim() || "UNSPECIFIED";

  // Seed initial verified benchmark record if ledger is empty on mount
  useEffect(() => {
    let active = true;
    const initLedger = async () => {
      if (ledger.length === 0) {
        const defaultBaseline = computeGenotypeFrequencies(
          DEFAULT_PARAMS.initialQ,
          DEFAULT_PARAMS.inbreedingF
        );
        const defaultSteps = simulatePopulationGenerations(DEFAULT_PARAMS);
        const entry = await createBioAuditEntry(1, GENESIS_HASH, {
          auditTag: "Baseline Audit (q=0.05, p=0.95, F=0.25)",
          recordedAt: new Date().toISOString(),
          params: DEFAULT_PARAMS,
          baseline: defaultBaseline,
          finalGeneration: defaultSteps[defaultSteps.length - 1],
        });
        if (!active) return;
        const seeded = [entry];
        setLedger(seeded);
        try {
          localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(seeded));
        } catch {
          // ignore
        }
        const verified = await verifyBioAuditChain(seeded);
        if (active) setChainStatus(verified);
      } else {
        const verified = await verifyBioAuditChain(ledger);
        if (active) setChainStatus(verified);
      }
    };
    initLedger();
    return () => {
      active = false;
    };
  }, []);

  // Re-verify chain whenever ledger grows
  useEffect(() => {
    let active = true;
    verifyBioAuditChain(ledger).then((res) => {
      if (active) setChainStatus(res);
    });
    return () => {
      active = false;
    };
  }, [ledger]);

  // Outside click / Escape dismissal for Download Data menu
  useEffect(() => {
    if (!isDownloadOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (downloadRef.current && !downloadRef.current.contains(e.target as Node)) {
        setIsDownloadOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsDownloadOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isDownloadOpen]);

  // Chart datasets
  const genotypeComparisonData = useMemo(
    () => [
      {
        genotype: "AA (Homozygous Dom.)",
        hwePct: Number((baseline.hweAA * 100).toFixed(4)),
        inbredPct: Number((baseline.inbredAA * 100).toFixed(4)),
      },
      {
        genotype: "Aa (Carrier Het.)",
        hwePct: Number((baseline.hweAa * 100).toFixed(4)),
        inbredPct: Number((baseline.inbredAa * 100).toFixed(4)),
      },
      {
        genotype: "aa (Homozygous Rec.)",
        hwePct: Number((baseline.hweaa * 100).toFixed(4)),
        inbredPct: Number((baseline.inbredaa * 100).toFixed(4)),
      },
    ],
    [baseline]
  );

  const trajectoryChartData = useMemo(
    () =>
      generationSteps.map((step) => ({
        gen: `G${step.generation}`,
        generation: step.generation,
        qPct: Number((step.q * 100).toFixed(3)),
        aaPct: Number((step.freqaa * 100).toFixed(4)),
        hweaaPct: Number((step.hweaa * 100).toFixed(4)),
        hetRetentionPct: Number(step.heterozygosityRetentionPct.toFixed(2)),
        loadPct: Number((step.geneticLoad * 100).toFixed(4)),
        excessLoadPct: Number((step.excessLoad * 100).toFixed(4)),
        effectiveFPct: Number((step.effectiveF * 100).toFixed(2)),
      })),
    [generationSteps]
  );

  const handleCommitAuditSnapshot = async () => {
    const prevHash =
      ledger.length > 0 ? ledger[ledger.length - 1].recordHash : GENESIS_HASH;
    const seq = ledger.length + 1;
    const entry = await createBioAuditEntry(seq, prevHash, {
      auditTag: auditTag.trim() || `Simulation Run #${seq}`,
      recordedAt: new Date().toISOString(),
      params: { ...params },
      baseline,
      finalGeneration: finalStep,
    });
    const updated = [...ledger, entry];
    setLedger(updated);
    try {
      localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
    toast.success(`Committed ${entry.recordId} to append-only ledger`, {
      description: `SHA-256: ${entry.recordHash.slice(0, 16)}...`,
    });
  };

  const handleManualVerifyChain = async () => {
    const res = await verifyBioAuditChain(ledger);
    setChainStatus(res);
    if (res.isValid) {
      toast.success(`SHA-256 Chain Verified (${res.verifiedCount} records)`, {
        description: "All append-only cryptographic links match canonical hashes.",
      });
    } else {
      toast.error(`Chain Verification Failed at #${res.brokenAtSeq}`, {
        description: res.reason || "Digest mismatch detected.",
      });
    }
  };

  const handleResetBenchmark = () => {
    setParams(DEFAULT_PARAMS);
    setMcmA(0.021);
    setMcmB(0.485);
    setLigandNm(1.0);
    setKdPm(11.5);
    setTempC(37.0);
    setAuditTag("Full-Sib Inbreeding Benchmark");
    toast.info("Parameters reset to benchmark (q=0.05, F=0.25, MCM S=86.74%, Langmuir θ=98.863%)");
  };

  const oneBoxSummary = useMemo(() => {
    const latestHash = ledger.length > 0 ? ledger[ledger.length - 1].recordHash : GENESIS_HASH;
    return [
      "================================================================================",
      "BIO-GENETICS SIMULATOR & AUDIT SUMMARY (1-COPY-BOX)",
      "================================================================================",
      `Operator            : ${effectiveOperatorLabel}`,
      `Audit Label         : ${anonymizeExport ? "ANON-COHORT-MASKED" : auditTag}`,
      `Wright Inbreeding   : q=${params.initialQ.toFixed(3)}, p=${baseline.p.toFixed(3)}, F=${params.inbreedingF.toFixed(4)}`,
      `  HWE Q(aa)         : ${(baseline.hweaa * 100).toFixed(4)}% (${baseline.affectedPer10kHwe.toFixed(1)} / 10,000)`,
      `  Inbred Q(aa)      : ${(baseline.inbredaa * 100).toFixed(4)}% (${baseline.relativeRiskaa.toFixed(2)}x HWE baseline)`,
      `Morton-Crow-Muller  : S = exp(-(${mcmA.toFixed(3)} + ${mcmB.toFixed(3)} * ${params.inbreedingF.toFixed(4)})) = ${mcmResult.survivalPct.toFixed(2)}%`,
      `Langmuir Occupancy  : θ = [L]/([L]+Kd) = ${langmuirResult.thetaPct.toFixed(3)}% @ ${tempC.toFixed(1)} °C ([L]=${ligandNm.toFixed(2)} nM, Kd=${kdPm.toFixed(2)} pM)`,
      `Gen ${String(finalStep.generation).padStart(2, "0")} Projection   : q=${(finalStep.q * 100).toFixed(3)}%, Fitness w̄=${finalStep.meanFitness.toFixed(5)}`,
      `SHA-256 Audit Chain : ${chainStatus.isValid ? "VERIFIED" : "TAMPERED"} (${ledger.length} entries, head=${latestHash.slice(0, 16)}...)`,
      "Scope Notice        : Mathematical & biological models are for educational/research simulation only.",
      "================================================================================",
    ].join("\n");
  }, [
    effectiveOperatorLabel,
    anonymizeExport,
    auditTag,
    params,
    baseline,
    mcmA,
    mcmB,
    mcmResult,
    langmuirResult,
    tempC,
    ligandNm,
    kdPm,
    finalStep,
    chainStatus.isValid,
    ledger,
  ]);

  const handleCopyOneBox = () => {
    navigator.clipboard.writeText(oneBoxSummary);
    setCopiedSummary(true);
    toast.success("Copied 1-Copy-Box summary to clipboard");
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleExportCsv = () => {
    const metaComment = `# Operator: ${effectiveOperatorLabel} | Anonymized: ${anonymizeExport ? "YES" : "NO"} | MCM_Survival_Pct: ${mcmResult.survivalPct.toFixed(2)} | Langmuir_Theta_Pct: ${langmuirResult.thetaPct.toFixed(3)}`;
    const header =
      "Generation,p_Dominant,q_Recessive,Effective_F,HWE_AA,HWE_Aa,HWE_aa,Inbred_AA,Inbred_Aa,Inbred_aa,Affected_Per_10k,Genetic_Load,Mean_Fitness";
    const rows = generationSteps.map((s) =>
      [
        s.generation,
        s.p.toFixed(6),
        s.q.toFixed(6),
        s.effectiveF.toFixed(6),
        s.hweAA.toFixed(6),
        s.hweAa.toFixed(6),
        s.hweaa.toFixed(6),
        s.freqAA.toFixed(6),
        s.freqAa.toFixed(6),
        s.freqaa.toFixed(6),
        s.affectedPer10k.toFixed(2),
        s.geneticLoad.toFixed(6),
        s.meanFitness.toFixed(6),
      ].join(",")
    );
    const csv = [metaComment, header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `population_genetics_q${params.initialQ}_F${params.inbreedingF}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setIsDownloadOpen(false);
    toast.success("Exported population genetics simulation to CSV");
  };

  const handleExportMarkdown = () => {
    const md = `# Bio-Genetics Simulation & Audit Report\n\n\`\`\`text\n${oneBoxSummary}\n\`\`\`\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bio_genetics_report_q${params.initialQ}_F${params.inbreedingF}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setIsDownloadOpen(false);
    toast.success("Exported Bio-Genetics report to Markdown");
  };

  const handleExportJson = () => {
    const exportedEntries = anonymizeExport
      ? ledger.map((entry) => ({
          ...entry,
          payload: { ...entry.payload, auditTag: "ANON-COHORT-MASKED" },
        }))
      : ledger;
    const payload = {
      exportedAt: new Date().toISOString(),
      operator: effectiveOperatorLabel,
      anonymized: anonymizeExport,
      model: "Wright-HWE + Morton-Crow-Muller + Langmuir Bio-Genetics Simulator",
      parameters: params,
      baselineComparison: baseline,
      mortonCrowMuller: mcmResult,
      langmuirOccupancy: langmuirResult,
      generationTrajectory: generationSteps,
      appendOnlyAuditLedger: {
        chainValid: chainStatus.isValid,
        recordCount: ledger.length,
        entries: exportedEntries,
      },
      scopeNotice: "Mathematical & biological models are for educational/research simulation only.",
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bio_audit_genetics_ledger.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setIsDownloadOpen(false);
    toast.success("Exported genetics dataset & SHA-256 ledger to JSON");
  };

  const handleImportLedgerJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const entries: BioAuditLedgerEntry[] | null = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.appendOnlyAuditLedger?.entries)
          ? parsed.appendOnlyAuditLedger.entries
          : null;

      if (!entries || entries.length === 0) {
        toast.error("Invalid ledger file", {
          description: "No appendOnlyAuditLedger entries found in JSON.",
        });
        return;
      }

      const verification = await verifyBioAuditChain(entries);
      if (!verification.isValid) {
        toast.error(`Imported Ledger Tampered at #${verification.brokenAtSeq}`, {
          description: verification.reason || "SHA-256 hash chain failed verification.",
        });
        return;
      }

      setLedger(entries);
      setChainStatus(verification);
      try {
        localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(entries));
      } catch {
        // ignore storage errors
      }
      toast.success(`Imported & verified ${entries.length} SHA-256 ledger records`);
    } catch {
      toast.error("Failed to parse JSON ledger file");
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-xl font-sans text-slate-100">
      {/* Top Instrument Ribbon */}
      <div className="border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-cyan-400">
            <Dna className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100 tracking-tight">
              Population Genetics &amp; Bio-Audit Simulator
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              Wright Equilibrium (P, H, Q) · Recessive Allele Load · Append-Only SHA-256 Ledger
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAnonymizeExport((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
              anonymizeExport
                ? "bg-amber-500/20 border-amber-500/50 text-amber-200"
                : "bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300"
            }`}
            title="Mask operator and cohort identifiers across 1-Copy-Box, CSV, JSON, and Markdown exports"
          >
            <EyeOff className="w-3.5 h-3.5 text-amber-400" />
            <span>{anonymizeExport ? "Anonymize: ON" : "Anonymize Export"}</span>
          </button>

          <button
            type="button"
            onClick={handleResetBenchmark}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Reset Benchmark</span>
          </button>

          <button
            type="button"
            onClick={handleCommitAuditSnapshot}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-xs font-semibold text-cyan-200 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-3.5 h-3.5 text-cyan-300" />
            <span>Commit to Audit Ledger</span>
          </button>

          <div className="relative" ref={downloadRef}>
            <button
              type="button"
              onClick={() => setIsDownloadOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={isDownloadOpen}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Download Data</span>
              {isDownloadOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>

            {isDownloadOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-56 bg-slate-950 border border-slate-800 rounded-lg shadow-2xl p-1.5 z-30 space-y-1 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportCsv}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-md hover:bg-slate-800 text-slate-200 transition cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-400" />
                    Export as CSV
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">.csv</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportJson}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-md hover:bg-slate-800 text-slate-200 transition cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <FileJson className="w-3.5 h-3.5 text-emerald-400" />
                    Export as JSON
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">.json</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportMarkdown}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-md hover:bg-slate-800 text-slate-200 transition cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <FileText className="w-3.5 h-3.5 text-amber-400" />
                    Export as Markdown
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">.md</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Asymmetric Split Console: Left Controls + Right Visualization & Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Parameter Column */}
        <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-800 p-5 space-y-5 bg-slate-950/50">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              <span>Genetic Parameters</span>
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              p + q = 1.00
            </span>
          </div>

          {/* Mating Type Presets */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">
              Inbreeding Coefficient Preset (F)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {MATING_PRESETS.map((preset) => {
                const isSelected = Math.abs(params.inbreedingF - preset.fValue) < 1e-6;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setParams((prev) => ({ ...prev, inbreedingF: preset.fValue }))
                    }
                    title={preset.description}
                    className={`px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
                      isSelected
                        ? "bg-cyan-500/15 border-cyan-500/50 text-cyan-200"
                        : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div className="text-[11px] font-semibold truncate">{preset.label}</div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-400">
                      {preset.relationship}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recessive Allele Frequency q */}
          <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="param-q" className="text-slate-300 font-medium">
                Recessive Allele (q)
              </label>
              <span className="font-mono tabular-nums text-cyan-300 font-semibold">
                q = {params.initialQ.toFixed(3)} · p = {(1 - params.initialQ).toFixed(3)}
              </span>
            </div>
            <input
              id="param-q"
              type="range"
              min={0.005}
              max={0.5}
              step={0.005}
              value={params.initialQ}
              onChange={(e) =>
                setParams((prev) => ({ ...prev, initialQ: Number(e.target.value) }))
              }
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* Inbreeding Coefficient F */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="param-f" className="text-slate-300 font-medium">
                Inbreeding Coefficient (F)
              </label>
              <span className="font-mono tabular-nums text-amber-300 font-semibold">
                {params.inbreedingF.toFixed(4)}
              </span>
            </div>
            <input
              id="param-f"
              type="range"
              min={0}
              max={0.75}
              step={0.005}
              value={params.inbreedingF}
              onChange={(e) =>
                setParams((prev) => ({ ...prev, inbreedingF: Number(e.target.value) }))
              }
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          {/* Selection Coefficient s */}
          <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="param-s" className="text-slate-300 font-medium">
                Recessive Selection (s)
              </label>
              <span className="font-mono tabular-nums text-rose-300 font-semibold">
                {params.selectionS.toFixed(2)}
              </span>
            </div>
            <input
              id="param-s"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={params.selectionS}
              onChange={(e) =>
                setParams((prev) => ({ ...prev, selectionS: Number(e.target.value) }))
              }
              className="w-full accent-rose-400 cursor-pointer"
            />
          </div>

          {/* Dominance h */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="param-h" className="text-slate-300 font-medium">
                Carrier Dominance (h)
              </label>
              <span className="font-mono tabular-nums text-slate-200 font-semibold">
                {params.dominanceH.toFixed(2)}
              </span>
            </div>
            <input
              id="param-h"
              type="range"
              min={0}
              max={0.5}
              step={0.01}
              value={params.dominanceH}
              onChange={(e) =>
                setParams((prev) => ({ ...prev, dominanceH: Number(e.target.value) }))
              }
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* Generations & Effective Population Size */}
          <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-800/80">
            <div className="space-y-1">
              <label htmlFor="param-gen" className="block text-[11px] text-slate-400">
                Generations (T)
              </label>
              <input
                id="param-gen"
                type="number"
                min={5}
                max={100}
                value={params.generations}
                onChange={(e) =>
                  setParams((prev) => ({
                    ...prev,
                    generations: Math.max(5, Math.min(100, Number(e.target.value) || 25)),
                  }))
                }
                className="w-full bg-slate-900 border border-slate-800 rounded-md px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="param-ne" className="block text-[11px] text-slate-400">
                Effective Pop (Ne)
              </label>
              <input
                id="param-ne"
                type="number"
                min={10}
                max={5000}
                value={params.effectivePopSize}
                onChange={(e) =>
                  setParams((prev) => ({
                    ...prev,
                    effectivePopSize: Math.max(10, Math.min(5000, Number(e.target.value) || 100)),
                  }))
                }
                className="w-full bg-slate-900 border border-slate-800 rounded-md px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer pt-1">
            <span>Include Finite-Pop Drift (1 / 2Ne)</span>
            <input
              type="checkbox"
              checked={params.includeDrift}
              onChange={(e) =>
                setParams((prev) => ({ ...prev, includeDrift: e.target.checked }))
              }
              className="w-4 h-4 accent-cyan-400 rounded cursor-pointer"
            />
          </label>

          {/* Morton-Crow-Muller & Langmuir Parameters */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Morton-Crow-Muller &amp; Langmuir
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="param-mcma" className="block text-[11px] text-slate-400">
                  MCM Baseline A
                </label>
                <input
                  id="param-mcma"
                  type="number"
                  step={0.001}
                  min={0}
                  max={1}
                  value={mcmA}
                  onChange={(e) => setMcmA(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="param-mcmb" className="block text-[11px] text-slate-400">
                  MCM Slope B
                </label>
                <input
                  id="param-mcmb"
                  type="number"
                  step={0.005}
                  min={0}
                  max={5}
                  value={mcmB}
                  onChange={(e) => setMcmB(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="param-ligand" className="block text-[11px] text-slate-400">
                  Ligand [L] (nM)
                </label>
                <input
                  id="param-ligand"
                  type="number"
                  step={0.1}
                  min={0.01}
                  value={ligandNm}
                  onChange={(e) => setLigandNm(Math.max(0.001, Number(e.target.value) || 1))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="param-kd" className="block text-[11px] text-slate-400">
                  Kd (pM) · {tempC.toFixed(1)}°C
                </label>
                <input
                  id="param-kd"
                  type="number"
                  step={0.5}
                  min={0.1}
                  value={kdPm}
                  onChange={(e) => setKdPm(Math.max(0.01, Number(e.target.value) || 11.5))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Operator & Audit Snapshot Label */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="space-y-1">
              <label htmlFor="operator-id" className="block text-[11px] text-slate-400">
                Operator Identifier
              </label>
              <input
                id="operator-id"
                type="text"
                value={operatorId}
                onChange={(e) => setOperatorId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="audit-tag" className="block text-[11px] text-slate-400">
                Audit Entry Label
              </label>
              <input
                id="audit-tag"
                type="text"
                value={auditTag}
                onChange={(e) => setAuditTag(e.target.value)}
                placeholder="e.g. Full-sib pedigree cohort A"
                className="w-full bg-slate-900 border border-slate-800 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </aside>

        {/* Right Analytical Viewport */}
        <div className="lg:col-span-8 xl:col-span-9 p-6 space-y-6">
          {/* 4-Column Quantitative KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-1">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                HWE Homozygous Recessive (q²)
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-100">
                {(baseline.hweaa * 100).toFixed(4)}
                <span className="text-xs font-normal text-slate-400 ml-1">%</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-400">
                {baseline.affectedPer10kHwe.toFixed(1)} cases / 10,000
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-1">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Inbred Recessive Q = q²(1−F)+qF
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-amber-300">
                {(baseline.inbredaa * 100).toFixed(4)}
                <span className="text-xs font-normal text-slate-400 ml-1">%</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-amber-400/90">
                {baseline.affectedPer10kInbred.toFixed(1)} cases / 10,000
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-1">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Recessive Risk Multiplier
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-rose-300">
                {baseline.relativeRiskaa.toFixed(2)}
                <span className="text-xs font-normal text-slate-400 ml-1">× HWE</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-400">
                ΔH loss: −{(baseline.heterozygosityLoss * 100).toFixed(3)}%
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-1">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Gen {finalStep.generation} Allele Frequency (q)
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-cyan-300">
                {(finalStep.q * 100).toFixed(3)}
                <span className="text-xs font-normal text-slate-400 ml-1">%</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-400">
                Fitness w̄ = {finalStep.meanFitness.toFixed(5)}
              </div>
            </div>
          </div>

          {/* Secondary Bio-Simulation Metrics: Morton-Crow-Muller & Langmuir Occupancy */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Morton-Crow-Muller Survival · S = exp(-(A + B·F))
                </div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-300">
                  {mcmResult.survivalPct.toFixed(2)}
                  <span className="text-xs font-normal text-slate-400 ml-1">%</span>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-400">
                  A = {mcmA.toFixed(3)} · B = {mcmB.toFixed(3)} · F = {params.inbreedingF.toFixed(4)}
                </div>
              </div>
              <div className="text-right font-mono tabular-nums text-xs text-slate-400">
                <div>Lethal Load</div>
                <div className="text-slate-200 font-semibold">{mcmResult.geneticDeathsLoad.toFixed(5)}</div>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Langmuir Receptor Occupancy · θ = [L] / ([L] + Kd)
                </div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-cyan-300">
                  {langmuirResult.thetaPct.toFixed(3)}
                  <span className="text-xs font-normal text-slate-400 ml-1">% @ {tempC.toFixed(1)} °C</span>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-400">
                  [L] = {(ligandNm * 1e-9).toExponential(2)} M · Kd = {(kdPm * 1e-12).toExponential(2)} M
                </div>
              </div>
              <div className="text-right font-mono tabular-nums text-xs text-slate-400">
                <div>Free Sites</div>
                <div className="text-slate-200 font-semibold">{langmuirResult.freeReceptorPct.toFixed(3)}%</div>
              </div>
            </div>
          </div>

          {/* Chart Mode Switcher */}
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  {chartTab === "trajectory"
                    ? "Multi-Generation Allele Purging & Homozygosity Trajectory"
                    : chartTab === "genotypes"
                      ? "Baseline Genotype Distribution: Hardy-Weinberg vs. Wright Inbreeding"
                      : chartTab === "load"
                        ? "Expressed Genetic Load & Excess Inbreeding Depression"
                        : "Morton-Crow-Muller Survival vs. Recessive Expression across F"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  Initial q = {params.initialQ.toFixed(3)} · F = {params.inbreedingF.toFixed(4)} · s ={" "}
                  {params.selectionS.toFixed(2)} · h = {params.dominanceH.toFixed(2)}
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center bg-slate-900 border border-slate-800 rounded-lg p-1 gap-1 text-xs">
                {(
                  [
                    { id: "trajectory", label: "Generation Trajectory" },
                    { id: "genotypes", label: "Genotype Shift" },
                    { id: "load", label: "Genetic Load" },
                    { id: "mcm_langmuir", label: "MCM Survival Curve" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartTab(tab.id)}
                    className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                      chartTab === tab.id
                        ? "bg-cyan-500/20 text-cyan-200 border border-cyan-500/40"
                        : "text-slate-400 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-72 w-full">
              {chartTab === "trajectory" && (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trajectoryChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="gen" stroke="#94a3b8" fontSize={11} />
                    <YAxis
                      yAxisId="left"
                      stroke="#22d3ee"
                      fontSize={11}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      stroke="#f59e0b"
                      fontSize={11}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#020617",
                        borderColor: "#334155",
                        fontSize: "12px",
                        fontFamily: "monospace",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="qPct"
                      name="Recessive Allele q (%)"
                      stroke="#22d3ee"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="aaPct"
                      name="Inbred Homozygous aa (%)"
                      stroke="#f43f5e"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="hweaaPct"
                      name="HWE Baseline aa (%)"
                      stroke="#64748b"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      dot={false}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="hetRetentionPct"
                      name="Heterozygosity Retained (%)"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}

              {chartTab === "genotypes" && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={genotypeComparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="genotype" stroke="#94a3b8" fontSize={11} />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={11}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#020617",
                        borderColor: "#334155",
                        fontSize: "12px",
                        fontFamily: "monospace",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="hwePct"
                      name="Hardy-Weinberg (F = 0) %"
                      fill="#475569"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="inbredPct"
                      name={`With Inbreeding (F = ${params.inbreedingF.toFixed(3)}) %`}
                      fill="#06b6d4"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}

              {chartTab === "load" && (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trajectoryChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="gen" stroke="#94a3b8" fontSize={11} />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={11}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#020617",
                        borderColor: "#334155",
                        fontSize: "12px",
                        fontFamily: "monospace",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <ReferenceLine y={0} stroke="#334155" />
                    <Line
                      type="monotone"
                      dataKey="loadPct"
                      name="Total Expressed Genetic Load (%)"
                      stroke="#f43f5e"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="excessLoadPct"
                      name="Excess Load from Inbreeding (%)"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="effectiveFPct"
                      name="Cumulative Effective F (%)"
                      stroke="#22d3ee"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}

              {chartTab === "mcm_langmuir" && (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mcmCurveData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="fLabel" stroke="#94a3b8" fontSize={11} />
                    <YAxis
                      yAxisId="left"
                      stroke="#10b981"
                      fontSize={11}
                      domain={[70, 100]}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      stroke="#f43f5e"
                      fontSize={11}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#020617",
                        borderColor: "#334155",
                        fontSize: "12px",
                        fontFamily: "monospace",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="survivalPct"
                      name="MCM Survival S = exp(-(A + B·F)) (%)"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="recessivePct"
                      name="Wright Recessive Q(aa) (%)"
                      stroke="#f43f5e"
                      strokeWidth={2}
                      dot
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Exact Mathematical Comparison Summary Table */}
          <div className="bg-slate-950 border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Analytical Equation Verification (Generation 0 Baseline)
              </h3>
              <span className="text-xs font-mono text-slate-400">
                P = p²(1−F)+pF · H = 2pq(1−F) · Q = q²(1−F)+qF
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead className="bg-slate-900/70 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Genotype</th>
                    <th className="px-4 py-2.5 font-medium">Hardy-Weinberg (F=0)</th>
                    <th className="px-4 py-2.5 font-medium">
                      Inbred (F={params.inbreedingF.toFixed(4)})
                    </th>
                    <th className="px-4 py-2.5 font-medium">Absolute Delta</th>
                    <th className="px-4 py-2.5 font-medium">Per 10,000 Births</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-slate-200">
                  <tr>
                    <td className="px-4 py-2.5 font-semibold">AA (Dominant)</td>
                    <td className="px-4 py-2.5">{baseline.hweAA.toFixed(6)}</td>
                    <td className="px-4 py-2.5 text-cyan-300">{baseline.inbredAA.toFixed(6)}</td>
                    <td className="px-4 py-2.5 text-emerald-400">
                      +{(baseline.inbredAA - baseline.hweAA).toFixed(6)}
                    </td>
                    <td className="px-4 py-2.5">{(baseline.inbredAA * 10000).toFixed(1)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold">Aa (Carrier)</td>
                    <td className="px-4 py-2.5">{baseline.hweAa.toFixed(6)}</td>
                    <td className="px-4 py-2.5 text-amber-300">{baseline.inbredAa.toFixed(6)}</td>
                    <td className="px-4 py-2.5 text-amber-400">
                      {(baseline.inbredAa - baseline.hweAa).toFixed(6)}
                    </td>
                    <td className="px-4 py-2.5">{(baseline.inbredAa * 10000).toFixed(1)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold">aa (Recessive)</td>
                    <td className="px-4 py-2.5">{baseline.hweaa.toFixed(6)}</td>
                    <td className="px-4 py-2.5 text-rose-300 font-bold">
                      {baseline.inbredaa.toFixed(6)}
                    </td>
                    <td className="px-4 py-2.5 text-rose-400">
                      +{(baseline.inbredaa - baseline.hweaa).toFixed(6)} (
                      {baseline.relativeRiskaa.toFixed(2)}×)
                    </td>
                    <td className="px-4 py-2.5 text-rose-300">
                      {baseline.affectedPer10kInbred.toFixed(1)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Append-Only SHA-256 Bio-Audit Ledger */}
          <div className="bg-slate-950 border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {chainStatus.isValid ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                )}
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Append-Only SHA-256 Bio-Audit Ledger
                </h3>
                <span className="text-xs font-mono text-slate-400">
                  · {ledger.length} record{ledger.length === 1 ? "" : "s"} ·{" "}
                  {chainStatus.isValid ? (
                    <span className="text-emerald-400 font-semibold">CHAIN VERIFIED</span>
                  ) : (
                    <span className="text-rose-400 font-semibold">TAMPER DETECTED</span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportLedgerJson}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3 h-3 text-cyan-400" />
                  <span>Import &amp; Verify JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleManualVerifyChain}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3 h-3 text-emerald-400" />
                  <span>Verify SHA-256 Chain</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead className="bg-slate-900/70 text-slate-400 border-b border-slate-800 sticky top-0">
                  <tr>
                    <th className="px-4 py-2 font-medium">ID</th>
                    <th className="px-4 py-2 font-medium">Audit Label</th>
                    <th className="px-4 py-2 font-medium">q₀ / F</th>
                    <th className="px-4 py-2 font-medium">Q(aa) / Risk</th>
                    <th className="px-4 py-2 font-medium">SHA-256 Digest</th>
                    <th className="px-4 py-2 font-medium">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-slate-300">
                  {ledger
                    .slice()
                    .reverse()
                    .map((entry) => (
                      <tr key={entry.recordId} className="hover:bg-slate-900/40">
                        <td className="px-4 py-2 text-cyan-300 font-semibold">
                          {entry.recordId}
                        </td>
                        <td className="px-4 py-2 font-sans text-slate-200 max-w-xs truncate">
                          {entry.payload.auditTag}
                        </td>
                        <td className="px-4 py-2">
                          {entry.payload.params.initialQ.toFixed(3)} /{" "}
                          {entry.payload.params.inbreedingF.toFixed(3)}
                        </td>
                        <td className="px-4 py-2 text-amber-300">
                          {(entry.payload.baseline.inbredaa * 100).toFixed(4)}% (
                          {entry.payload.baseline.relativeRiskaa.toFixed(2)}×)
                        </td>
                        <td
                          className="px-4 py-2 text-slate-400"
                          title={`prev: ${entry.prevHash}\nhash: ${entry.recordHash}`}
                        >
                          {entry.recordHash.slice(0, 14)}…{entry.recordHash.slice(-6)}
                        </td>
                        <td className="px-4 py-2">
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Immutable</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 1-Copy-Box Consolidated Report & Educational Scope Notice */}
          <div className="bg-slate-950 border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                1-Copy-Box Simulation &amp; Audit Digest
              </div>
              <button
                type="button"
                onClick={handleCopyOneBox}
                className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-xs font-medium text-cyan-200 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedSummary ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-cyan-300" />
                )}
                <span>{copiedSummary ? "Copied" : "Copy 1-Box"}</span>
              </button>
            </div>
            <pre className="p-4 text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
              {oneBoxSummary}
            </pre>
            <div className="px-4 py-2.5 border-t border-slate-800 text-[11px] text-slate-400">
              Scope Notice: Mathematical &amp; biological models are for educational/research simulation only.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
