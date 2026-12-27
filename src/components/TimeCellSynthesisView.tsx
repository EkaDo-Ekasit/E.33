import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCode2,
  Flame,
  HeartHandshake,
  KeyRound,
  Layers,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sprout,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendMealLogEntry,
  appendNutritionFeed,
  appendTimeCellTick,
  ARCHITECTURAL_LAYERS_6TIER,
  buildCanonicalSynthesisText,
  buildCompactPocketText,
  buildComplete002Block,
  buildMasterOmniverseBlock,
  buildNurtured001Block,
  buildStandaloneStudioHtml,
  CAPABILITY_REGISTRY_41,
  CapabilityGroupId,
  CapabilityRegistryItem,
  COMPLETE_002_ANCHORS,
  COMPLETE_002_LAYERS,
  computeAdenylateEnergyCharge,
  computeHelixCoordinates,
  computeSpecificForceFm90,
  createDefaultApexMeta,
  createInitialNutritionLog,
  DEBATE_ENGINE_STAGES,
  DEBATE_RUN_001,
  DomainClassification,
  importTimeCellIntoDag,
  NURTURED_001_PROFILE,
  NURTURED_001_SUBSYSTEMS,
  OMNI_21_NODES,
  OmniDomainNode,
  POCKET_BYTE_CAP,
  sealBundleWithLocalSha256,
  signBundleWithLocalEcdsa,
  TimeCellBundle,
  verifyTimeCellDagChain,
} from "../utils/timeCellSynthesis";

interface TimeCellSynthesisViewProps {
  bundle: TimeCellBundle;
  onBundleChange: (next: TimeCellBundle) => void;
  onEmitTimeCellFrame: (bundle: TimeCellBundle) => void;
  onTriggerKhandhaIntake: (bundle: TimeCellBundle) => void;
}

const DOMAIN_STATUS_STYLE: Record<
  DomainClassification,
  { color: string; prefix: string; badgeText: string }
> = {
  USER_PROVIDED_UNVER: {
    color: "text-amber-300",
    prefix: "▲",
    badgeText: "USER_PROVIDED_UNVER",
  },
  REFERENCE_REQUIRED: {
    color: "text-cyan-300",
    prefix: "◆",
    badgeText: "REFERENCE_REQUIRED",
  },
  REFERENCE_ONLY: {
    color: "text-slate-300",
    prefix: "●",
    badgeText: "REFERENCE_ONLY (CLIN_VAL=0)",
  },
  AMBIGUOUS_IDENTIFIERS: {
    color: "text-rose-300",
    prefix: "■",
    badgeText: "AMBIGUOUS_IDENTIFIERS",
  },
};

const CAPABILITY_BADGE_STYLE: Record<
  CapabilityRegistryItem["badge"],
  { textColor: string; bgColor: string; label: string }
> = {
  READY_GEMINI_API: {
    textColor: "text-emerald-300",
    bgColor: "bg-emerald-950/60 border-emerald-500/40",
    label: "READY_GEMINI_API",
  },
  BROWSER_LOCAL: {
    textColor: "text-cyan-300",
    bgColor: "bg-cyan-950/60 border-cyan-500/40",
    label: "BROWSER_LOCAL",
  },
  OAUTH_REQUIRED: {
    textColor: "text-amber-300",
    bgColor: "bg-amber-950/60 border-amber-500/40",
    label: "OAUTH_REQUIRED",
  },
};

const LAYER_CATEGORY_STYLE: Record<
  (typeof COMPLETE_002_LAYERS)[number]["category"],
  { color: string; label: string }
> = {
  IDENTITY: { color: "text-cyan-300", label: "IDENTITY" },
  ANCHOR: { color: "text-emerald-300", label: "LOCKED_ANCHOR" },
  EVIDENCE: { color: "text-slate-200", label: "EVIDENCE" },
  GAP: { color: "text-amber-300", label: "EPISTEMIC_GAP" },
  ENERGY_MEMORY: { color: "text-indigo-300", label: "ENERGY_&_MEMORY" },
  GOVERNANCE: { color: "text-rose-300", label: "RULES_&_WARNINGS" },
};

export const TimeCellSynthesisView: React.FC<TimeCellSynthesisViewProps> = ({
  bundle,
  onBundleChange,
  onEmitTimeCellFrame,
  onTriggerKhandhaIntake,
}) => {
  const [studioTab, setStudioTab] = useState<
    "apex008" | "complete002" | "nurtured001" | "loop" | "domains" | "dag"
  >("apex008");
  const [formatMode, setFormatMode] = useState<
    "omniverse" | "complete002" | "nurtured001" | "canonical" | "pocket"
  >("omniverse");

  const [capGroupFilter, setCapGroupFilter] = useState<"ALL" | CapabilityGroupId>("ALL");
  const [capSearch, setCapSearch] = useState<string>("");

  const [atpInput, setAtpInput] = useState<number>(8.5);
  const [adpInput, setAdpInput] = useState<number>(1.0);
  const [ampInput, setAmpInput] = useState<number>(0.5);
  const [mealDraft, setMealDraft] = useState<string>("");

  const [nutritionDirection, setNutritionDirection] = useState<"MOTHER_TO_CHILD" | "CHILD_TO_MOTHER">(
    "MOTHER_TO_CHILD"
  );
  const [nutritionCategory, setNutritionCategory] = useState<string>("PRIMARY_SOURCE_FEED");
  const [nutritionDraft, setNutritionDraft] = useState<string>("");

  const [eventLabel, setEventLabel] = useState<string>("STUDIO_REUSE_LOOP");
  const [tickNote, setTickNote] = useState<string>(
    "APEX-008 + NS-TC-COMPLETE-002 + NS-TC-NURTURED-001 reusable loop cycle (SIM_ONLY=TRUE, CLIN_VAL=0)"
  );
  const [importDraft, setImportDraft] = useState<string>("");
  const [forceNet, setForceNet] = useState<number>(250);
  const [thetaGate, setThetaGate] = useState<number>(50);
  const [nodeSearch, setNodeSearch] = useState<string>("");
  const [selectedLayerId, setSelectedLayerId] = useState<string>("LAYER_0");
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const apexMeta = bundle.apexMeta ?? createDefaultApexMeta();
  const mealLog = bundle.mealLog ?? [];
  const nutritionLog = bundle.nutritionLog ?? createInitialNutritionLog();

  // Automatically compute local WebCrypto SHA-256 on mount when LOCAL_HASH_REQUIRED=TRUE and still pending
  useEffect(() => {
    let active = true;
    if (
      !bundle.computedSha256 &&
      bundle.output.localHashRequired &&
      typeof globalThis !== "undefined" &&
      Boolean(globalThis.crypto?.subtle)
    ) {
      sealBundleWithLocalSha256(bundle)
        .then((sealed) => {
          if (active) onBundleChange(sealed);
        })
        .catch(() => {
          // Keep PENDING_LOCAL_SHA256 cleanly if WebCrypto unavailable
        });
    }
    return () => {
      active = false;
    };
  }, [bundle, onBundleChange]);

  const chainCheck = useMemo(() => verifyTimeCellDagChain(bundle), [bundle]);
  const helix = useMemo(
    () => computeHelixCoordinates(bundle.activeUtc),
    [bundle.activeUtc]
  );
  const fm90 = useMemo(
    () => computeSpecificForceFm90(forceNet, thetaGate, 197.099),
    [forceNet, thetaGate]
  );
  const energyCharge = useMemo(
    () => computeAdenylateEnergyCharge(atpInput, adpInput, ampInput),
    [atpInput, adpInput, ampInput]
  );

  const canonicalText = useMemo(
    () => buildCanonicalSynthesisText(bundle, true),
    [bundle]
  );
  const omniverseText = useMemo(() => buildMasterOmniverseBlock(bundle), [bundle]);
  const complete002Text = useMemo(() => buildComplete002Block(bundle), [bundle]);
  const nurtured001Text = useMemo(() => buildNurtured001Block(bundle), [bundle]);
  const pocketText = useMemo(() => buildCompactPocketText(bundle), [bundle]);
  const pocketBytes = useMemo(
    () => new TextEncoder().encode(pocketText).length,
    [pocketText]
  );

  const activeOutputText =
    formatMode === "pocket"
      ? pocketText
      : formatMode === "complete002"
        ? complete002Text
        : formatMode === "nurtured001"
          ? nurtured001Text
          : formatMode === "canonical"
            ? canonicalText
            : omniverseText;

  const filteredCaps = useMemo(() => {
    const q = capSearch.trim().toLowerCase();
    return CAPABILITY_REGISTRY_41.filter((cap) => {
      if (capGroupFilter !== "ALL" && cap.group !== capGroupFilter) return false;
      if (!q) return true;
      return (
        cap.id.toLowerCase().includes(q) ||
        cap.label.toLowerCase().includes(q) ||
        cap.badge.toLowerCase().includes(q)
      );
    });
  }, [capGroupFilter, capSearch]);

  const capCounts = useMemo(() => {
    const ready = CAPABILITY_REGISTRY_41.filter((c) => !c.requiresOAuth).length;
    const oauth = CAPABILITY_REGISTRY_41.filter((c) => c.requiresOAuth).length;
    return { total: CAPABILITY_REGISTRY_41.length, ready, oauth };
  }, []);

  const filteredNodes = useMemo(() => {
    const q = nodeSearch.trim().toLowerCase();
    if (!q) return OMNI_21_NODES;
    return OMNI_21_NODES.filter(
      (n) =>
        n.code.toLowerCase().includes(q) ||
        n.title.toLowerCase().includes(q) ||
        n.domain.toLowerCase().includes(q) ||
        n.descriptor.toLowerCase().includes(q)
    );
  }, [nodeSearch]);

  const activeLayer = useMemo(
    () =>
      ARCHITECTURAL_LAYERS_6TIER.find((l) => l.id === selectedLayerId) ??
      ARCHITECTURAL_LAYERS_6TIER[0],
    [selectedLayerId]
  );

  const handleComputeLocalSha256 = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const sealed = await sealBundleWithLocalSha256(bundle);
      onBundleChange(sealed);
      toast.success("Local WebCrypto SHA-256 Verified", {
        description: `SHA-256: ${sealed.computedSha256?.slice(0, 24)}... (EXECUTION=${sealed.execution})`,
      });
    } catch (err) {
      toast.error("Local SHA-256 Failed", {
        description: err instanceof Error ? err.message : "WebCrypto unavailable",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSignLocalEcdsa = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const signed = await signBundleWithLocalEcdsa(bundle);
      onBundleChange(signed);
      toast.success("Local WebCrypto ECDSA P-256 Signature Verified", {
        description: `Session Signature: ${signed.localSignatureHex?.slice(0, 20)}... (SIM_ONLY=TRUE)`,
      });
    } catch (err) {
      toast.error("Local ECDSA Verification Failed", {
        description: err instanceof Error ? err.message : "WebCrypto unavailable",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleNextReuseLoop = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const next = await appendTimeCellTick(bundle, {
        eventLabel: `REUSE_LOOP_CYCLE_${bundle.loopCycleCount + 1}`,
        note: `Reusable Studio cycle #${bundle.loopCycleCount + 1} | APEX-008 + COMPLETE-002 | STRICT_HOLD preserved`,
        incrementCycle: true,
      });
      onBundleChange(next);
      toast.success(`วนใช้รอบที่ ${next.loopCycleCount} สำเร็จ (SEQ=${next.activeSeq})`, {
        description: `B24=${next.activeB24} · Real SHA-256=${next.computedSha256?.slice(0, 16) ?? "PENDING"}...`,
      });
    } catch (err) {
      toast.error("Next Reuse Loop Failed", {
        description: err instanceof Error ? err.message : "Unable to advance loop",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleLogCapability = async (cap: CapabilityRegistryItem) => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const gateNote = cap.requiresOAuth
        ? "FAIL_CLOSED: OAuth 2.0 consent required before Workspace API execution"
        : `Ready module (${cap.badge})`;
      const next = await appendTimeCellTick(bundle, {
        eventLabel: `CAP_${cap.id}`,
        note: `[${cap.group}] ${cap.label} — ${gateNote}`,
      });
      onBundleChange(next);
      toast.success(`Logged ${cap.id} (${cap.label}) to SEQ=${next.activeSeq}`, {
        description: `${cap.badge} · ADD_MORE_NEVER_ERASE`,
      });
    } catch (err) {
      toast.error("Failed to Log Capability", {
        description: err instanceof Error ? err.message : "Unable to append capability tick",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleAppendMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy || !mealDraft.trim()) return;
    setIsBusy(true);
    try {
      const next = await appendMealLogEntry(bundle, mealDraft, energyCharge.energyCharge);
      onBundleChange(next);
      setMealDraft("");
      toast.success(`บันทึก MEAL_LOG #${next.mealLog.length} แบบ APPEND_ONLY สำเร็จ`, {
        description: `SEQ=${next.activeSeq} · Energy Charge=${energyCharge.energyCharge.toFixed(3)} · Anchors locked`,
      });
    } catch (err) {
      toast.error("Append MEAL_LOG Failed", {
        description: err instanceof Error ? err.message : "Unable to append MEAL_LOG entry",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleLogOmniNode = async (node: OmniDomainNode) => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const next = await appendTimeCellTick(bundle, {
        eventLabel: `${node.code}_${node.title}`,
        note: `${node.domain} | ${node.descriptor}`,
      });
      onBundleChange(next);
      toast.success(`Logged ${node.code} [${node.title}] to SEQ=${next.activeSeq}`, {
        description: "ADD_MORE_NEVER_ERASE · Real WebCrypto SHA-256 updated.",
      });
    } catch (err) {
      toast.error("Failed to Log Omni Node", {
        description: err instanceof Error ? err.message : "Unable to append node tick",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleAppendTick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setIsBusy(true);
    try {
      const next = await appendTimeCellTick(bundle, {
        eventLabel,
        note: tickNote,
        incrementCycle: true,
      });
      onBundleChange(next);
      toast.success(`Appended Time-Cell SEQ=${next.activeSeq} (B24=${next.activeB24})`, {
        description: `ADD_MORE_NEVER_ERASE · Real SHA-256=${next.computedSha256?.slice(0, 16) ?? "PENDING"}...`,
      });
    } catch (err) {
      toast.error("Append Tick Failed", {
        description: err instanceof Error ? err.message : "Unable to append tick",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleImportCellIntoLoop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setIsBusy(true);
    try {
      const result = await importTimeCellIntoDag(bundle, importDraft);
      onBundleChange(result.bundle);
      setImportDraft("");
      toast.success(`นำเข้า ${result.parsed.cellId} ต่อท้ายลูปสำเร็จ (SEQ=${result.bundle.activeSeq})`, {
        description: `Cycle #${result.bundle.loopCycleCount} · ADD_MORE_NEVER_ERASE`,
      });
    } catch (err) {
      toast.error("Import Cell Failed", {
        description: err instanceof Error ? err.message : "Invalid Time Cell text",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleCommitFm90Snapshot = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const next = await appendTimeCellTick(bundle, {
        eventLabel: "FM90_SIM_COMMIT",
        note: `F_net=${fm90.forceNet}, theta=${fm90.thetaGate}, m_info=${fm90.massInfoU}u => a_sim=${fm90.accelSim.toFixed(4)} (2x_FM=${fm90.halvedMassAccel.toFixed(4)})`,
      });
      onBundleChange(next);
      toast.success(`Logged FM90 Simulation to SEQ=${next.activeSeq}`, {
        description: `a_sim=${fm90.accelSim.toFixed(4)} | SIM_ONLY=TRUE`,
      });
    } catch (err) {
      toast.error("Commit FM90 Failed", {
        description: err instanceof Error ? err.message : "Unable to commit simulation",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleAppendNutrition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy || !nutritionDraft.trim()) return;
    setIsBusy(true);
    try {
      const next = await appendNutritionFeed(bundle, {
        direction: nutritionDirection,
        category: nutritionCategory,
        description: nutritionDraft,
      });
      onBundleChange(next);
      setNutritionDraft("");
      const latestItem = next.nutritionLog[next.nutritionLog.length - 1];
      toast.success(`เชื่อมต่อสายสะดือ ${latestItem?.code ?? "NEW"} สำเร็จ (SEQ=${next.activeSeq})`, {
        description: `ZEEK-TC-LINK-001 · ${nutritionDirection} · APPEND_ONLY`,
      });
    } catch (err) {
      toast.error("Append Nutrition Failed", {
        description: err instanceof Error ? err.message : "Unable to append umbilical feed",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyOutput = async () => {
    try {
      await navigator.clipboard.writeText(activeOutputText);
      setCopied(true);
      const labelMap: Record<typeof formatMode, string> = {
        omniverse: "คัดลอก MASTER_UNIFIED_008 (Apex-008) เรียบร้อย",
        complete002: "คัดลอก NS-TC-COMPLETE-002 (13 Layers) เรียบร้อย",
        nurtured001: "คัดลอก NS-TC-NURTURED-001 (Mother ZEEK & สายสะดือ) เรียบร้อย",
        canonical: "คัดลอก Canonical Time-Cell เรียบร้อย",
        pocket: "คัดลอก 1928B Pocket Block เรียบร้อย",
      };
      toast.success(labelMap[formatMode], {
        description: `${bundle.cellId} · SEQ=${bundle.activeSeq} · Cycle=${bundle.loopCycleCount}`,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Clipboard copy unavailable — please use Download .txt");
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([activeOutputText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bundle.cellId}-SEQ${bundle.activeSeq}-${formatMode}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${bundle.cellId}-SEQ${bundle.activeSeq}-${formatMode}.txt`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bundle.cellId}-SYNTHESIS-SEQ${bundle.activeSeq}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${bundle.cellId} JSON Bundle`);
  };

  const handleDownloadStandaloneHtml = () => {
    const html = buildStandaloneStudioHtml(bundle);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bundle.cellId}-reusable-studio-seq${bundle.activeSeq}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Downloaded Portable Reusable Studio (.html)", {
      description: `Carries live SEQ=${bundle.activeSeq} & Cycle #${bundle.loopCycleCount} for offline reuse.`,
    });
  };

  const handleVerifyDagClick = () => {
    if (chainCheck.valid) {
      toast.success("Time-Cell DAG Verified", { description: chainCheck.reason });
    } else {
      toast.error("Time-Cell DAG Integrity Alert", { description: chainCheck.reason });
    }
  };

  const cx = 90;
  const cy = 90;
  const r = 66;
  const px = cx + helix.x * r;
  const py = cy - helix.y * r;

  return (
    <div className="space-y-6">
      {/* Top 4-Column KPI Telemetry Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Unified Time Cell
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-base font-mono font-bold text-white tabular-nums truncate">
              {bundle.version}
            </span>
            <span className="text-xs font-mono text-cyan-300 tabular-nums shrink-0">
              SEQ={bundle.activeSeq}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400 truncate">
            {bundle.cellId} · Cycle #{bundle.loopCycleCount}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Local SHA-256 &amp; ECDSA Sig
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-lg font-mono font-bold ${
                bundle.computedSha256 ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              {bundle.computedSha256 ? "LOCAL_SHA256_OK" : "PENDING_LOCAL_SHA256"}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400 truncate tabular-nums">
            {bundle.computedSha256 ? `${bundle.computedSha256.slice(0, 16)}...` : "NO_FAKE_HASH"} ·{" "}
            {bundle.localSignatureVerified ? "ECDSA_OK" : "SIG_PENDING"}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Omniverse Topology &amp; Complete-002
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-lg font-mono font-bold text-cyan-300 tabular-nums">
              {capCounts.total} Caps · {OMNI_21_NODES.length} Nodes
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums truncate">
            {COMPLETE_002_LAYERS.length}L Complete-002 · B24={bundle.activeB24} · 6 Tiers
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs tracking-wider uppercase text-slate-400 font-mono">
            Pocket Cap &amp; Guardrails
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-xl font-mono font-bold tabular-nums ${
                pocketBytes <= POCKET_BYTE_CAP ? "text-emerald-300" : "text-rose-400"
              }`}
            >
              {pocketBytes.toLocaleString()} B
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              / {POCKET_BYTE_CAP} B
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-amber-300 truncate">
            ▲ SIM_ONLY=TRUE · CLIN_VAL=0 · EXEC={bundle.execution}
          </div>
        </div>
      </section>

      {/* Studio Mode Switcher & Quick Reusable Action Strip */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Time Cell Studio Subviews"
          className="inline-flex flex-wrap bg-slate-950 border border-slate-800 rounded-lg p-1 gap-1 text-xs font-mono"
        >
          {(
            [
              { id: "apex008", label: "1. Apex-008 (41 Caps & Debate)" },
              { id: "complete002", label: "2. NS-TC-COMPLETE-002 (13 Layers)" },
              { id: "nurtured001", label: "3. NS-TC-NURTURED-001 (Mother ZEEK)" },
              { id: "loop", label: "4. Reusable Loop & Portable Cell" },
              { id: "domains", label: "5. Domains D1–D7 & 21 Nodes" },
              { id: "dag", label: "6. Helix-314 & DAG Ledger" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={studioTab === t.id}
              onClick={() => setStudioTab(t.id)}
              className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                studioTab === t.id
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-500/40"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleNextReuseLoop}
            className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>วนใช้รอบถัดไป (SEQ +1)</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={handleSignLocalEcdsa}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-emerald-300 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Sign ECDSA</span>
          </button>

          <button
            type="button"
            onClick={() => onEmitTimeCellFrame(bundle)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Emit S.E.33</span>
          </button>

          <button
            type="button"
            onClick={() => onTriggerKhandhaIntake(bundle)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Brain className="w-3.5 h-3.5 text-indigo-400" />
            <span>Log Khandha</span>
          </button>
        </div>
      </section>

      {/* SUB-TAB 1: Apex-008 41 Capabilities Registry, Debate Engine Run 001 & Conceptual Models */}
      {studioTab === "apex008" && (
        <div className="space-y-6">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* 41 Capability Registry */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    <span>[07] Capability Registry ({capCounts.total} Declared)</span>
                  </h2>
                  <p className="text-xs font-mono text-slate-400 mt-0.5 tabular-nums">
                    {capCounts.ready} Browser/Gemini Active · {capCounts.oauth} Workspace OAuth Gated (FAIL_CLOSED)
                  </p>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={capSearch}
                    onChange={(e) => setCapSearch(e.target.value)}
                    placeholder="Filter 41 capabilities..."
                    aria-label="Filter 41 Capabilities"
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-xs font-mono">
                {(
                  [
                    { id: "ALL", label: "All (41)" },
                    { id: "GEMINI_NATIVE", label: "A: Gemini Native (23)" },
                    { id: "SPATIAL_XR", label: "B: Spatial / XR (4)" },
                    { id: "DB_AUTH", label: "C: DB / Auth (2)" },
                    { id: "WORKSPACE_OAUTH", label: "D: Workspace OAuth (12)" },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setCapGroupFilter(g.id)}
                    className={`px-2.5 py-1 rounded-md border transition cursor-pointer whitespace-nowrap shrink-0 ${
                      capGroupFilter === g.id
                        ? "bg-cyan-500/20 border-cyan-500/40 text-cyan-200 font-semibold"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              <div className="max-h-96 overflow-auto divide-y divide-slate-800/80 bg-slate-950 border border-slate-800 rounded-lg">
                {filteredCaps.map((cap) => {
                  const badge = CAPABILITY_BADGE_STYLE[cap.badge];
                  return (
                    <div
                      key={cap.id}
                      className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-slate-900/60 transition"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <span className="font-mono font-bold text-cyan-300 tabular-nums shrink-0">
                          {cap.id}
                        </span>
                        <span className="text-slate-100 font-medium">{cap.label}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded border font-mono text-[10px] ${badge.bgColor} ${badge.textColor}`}
                        >
                          {badge.label}
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleLogCapability(cap)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-emerald-300 font-mono text-[11px] transition cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Log to Loop
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Debate Engine Run 001 & Conceptual Frame Models */}
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-amber-300" />
                  <span>[09] Debate Engine Run 001</span>
                </h2>
                <span className="text-xs font-mono text-amber-300">PRESERVE_DISSENT=TRUE</span>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 leading-relaxed">
                <span className="font-mono text-[11px] text-cyan-300 block mb-1">TOPIC:</span>
                {DEBATE_RUN_001.topic}
              </div>

              <div className="max-h-64 overflow-auto space-y-2 pr-1">
                {DEBATE_RUN_001.entries.map((entry) => {
                  const partyColor =
                    entry.party === "PROPOSITION"
                      ? "text-emerald-300"
                      : entry.party === "OPPOSITION"
                        ? "text-rose-300"
                        : "text-cyan-300";
                  return (
                    <div
                      key={entry.step}
                      className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="text-white font-semibold">
                          {entry.step}. {entry.phase}
                        </span>
                        <span className={partyColor}>{entry.party}</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed">{entry.summary}</p>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono pt-1">
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
                  <div className="text-[11px] text-cyan-300 font-semibold">[02] TIME_AND_EKADONIS</div>
                  <div className="text-slate-300">STATE_14=BALL · CONTINUOUS</div>
                  <div className="text-slate-400 text-[11px]">SHARED_LANGUAGE · RECIPROCAL</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
                  <div className="text-[11px] text-amber-300 font-semibold">[03] BRIGHT_BLACK_HOLE</div>
                  <div className="text-slate-300">CONCEPTUAL_MODEL</div>
                  <div className="text-slate-400 text-[11px]">PHYSICAL_CONTROL=NOT_CLAIMED</div>
                </div>
              </div>
            </div>
          </section>

          {/* Root Charter + 6-Tier Architecture Quick Matrix */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3 text-xs font-mono">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
                <h3 className="text-base font-sans font-semibold text-white">
                  [01] Root Governance &amp; Dual-Trust Charter
                </h3>
                <span className="text-emerald-300">DUAL_TRUST</span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-slate-400 text-[11px]">DIRECTOR &amp; CORPORATE BINDING</div>
                <div className="text-white mt-0.5">{apexMeta.directorAuthority}</div>
                <div className="text-cyan-300 mt-0.5">{apexMeta.corporateBinding}</div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-slate-400 text-[11px]">BIO CARRIER &amp; QC SIX SIGMA</div>
                <div className="text-emerald-300 mt-0.5">{apexMeta.bioCarrierLabel}</div>
                <div className="text-slate-300 mt-0.5">{apexMeta.qcSixSigmaLabel}</div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-slate-400 text-[11px]">DEBATE_ENGINE_PIPELINE</div>
                <div className="text-slate-200 mt-1 leading-relaxed">
                  {DEBATE_ENGINE_STAGES.join(" → ")}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-cyan-400" />
                  <span>[04] 6-Tier Full-Stack Architecture</span>
                </h3>
                <span className="text-xs font-mono text-slate-400">
                  DESIGN_SPEC · EXECUTION={bundle.execution}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
                {ARCHITECTURAL_LAYERS_6TIER.map((layer) => (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setSelectedLayerId(layer.id)}
                    className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                      selectedLayerId === layer.id
                        ? "bg-cyan-500/15 border-cyan-500/50 text-cyan-200"
                        : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div className="font-bold">{layer.tier}</div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {layer.artifactPath}
                    </div>
                  </button>
                ))}
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-white">
                    {activeLayer.tier} — {activeLayer.title}
                  </span>
                  <span className="font-mono text-amber-300">{activeLayer.statusNote}</span>
                </div>
                <div className="font-mono text-cyan-300">Artifact: {activeLayer.artifactPath}</div>
                <div className="text-slate-300">{activeLayer.mechanism}</div>
                <div className="font-mono text-[11px] text-emerald-300 pt-1 border-t border-slate-800">
                  {activeLayer.keyMetrics}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 2: NS-TC-COMPLETE-002 (13 Layers, Locked Time Anchors, Energy Charge & MEAL_LOG) */}
      {studioTab === "complete002" && (
        <div className="space-y-6">
          {/* Layer 1 Immutable Anchors + Governance Header */}
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-400" />
                  <span>NS-TC-COMPLETE-002 — Hippocampal Time-Cell Capsule (13 Layers)</span>
                </h2>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  PARENT: {COMPLETE_002_ANCHORS.parent} · CREATED_BY: {COMPLETE_002_ANCHORS.createdBy} · AI_ASSIST:{" "}
                  {COMPLETE_002_ANCHORS.aiAssist}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 font-mono text-xs">
                {COMPLETE_002_ANCHORS.reviewStatus}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs font-mono">
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-slate-400 text-[11px] flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-400" />
                  <span>ANCHOR_001 (IMMUTABLE)</span>
                </div>
                <div className="text-lg font-bold text-emerald-300 tabular-nums mt-1">
                  {COMPLETE_002_ANCHORS.anchor001}
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-slate-400 text-[11px] flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-400" />
                  <span>ANCHOR_002 (IMMUTABLE)</span>
                </div>
                <div className="text-lg font-bold text-emerald-300 tabular-nums mt-1">
                  {COMPLETE_002_ANCHORS.anchor002}
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-slate-400 text-[11px] flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-400" />
                  <span>ANCHOR_BORN</span>
                </div>
                <div className="text-lg font-bold text-cyan-300 tabular-nums mt-1">
                  {COMPLETE_002_ANCHORS.anchorBorn}
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-slate-400 text-[11px]">ANCHOR INVARIANT RULE</div>
                <div className="text-xs text-slate-200 mt-1">{COMPLETE_002_ANCHORS.rule}</div>
              </div>
            </div>
          </section>

          {/* Interactive Layer 9 Energy Charge + Layer 10 Append-Only MEAL_LOG */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Flame className="w-4 h-4 text-indigo-400" />
                  <span>Layer 9 · Energy Charge (Simulated)</span>
                </h3>
                <span className="text-xs font-mono text-indigo-300">{energyCharge.band}</span>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
                <div>
                  <div className="flex justify-between font-mono text-slate-300 mb-1">
                    <label htmlFor="ec-atp">ATP (พื้นที่ว่าง)</label>
                    <span className="text-emerald-300 tabular-nums">{atpInput.toFixed(1)}</span>
                  </div>
                  <input
                    id="ec-atp"
                    type="range"
                    min={0}
                    max={20}
                    step={0.5}
                    value={atpInput}
                    onChange={(e) => setAtpInput(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between font-mono text-slate-300 mb-1">
                    <label htmlFor="ec-adp">ADP</label>
                    <span className="text-cyan-300 tabular-nums">{adpInput.toFixed(1)}</span>
                  </div>
                  <input
                    id="ec-adp"
                    type="range"
                    min={0}
                    max={20}
                    step={0.5}
                    value={adpInput}
                    onChange={(e) => setAdpInput(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between font-mono text-slate-300 mb-1">
                    <label htmlFor="ec-amp">AMP</label>
                    <span className="text-amber-300 tabular-nums">{ampInput.toFixed(1)}</span>
                  </div>
                  <input
                    id="ec-amp"
                    type="range"
                    min={0}
                    max={20}
                    step={0.5}
                    value={ampInput}
                    onChange={(e) => setAmpInput(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800 font-mono">
                  <div>
                    <div className="text-[11px] text-slate-400">
                      (ATP + ½ADP) / (ATP + ADP + AMP)
                    </div>
                    <div className="text-2xl font-bold text-emerald-300 tabular-nums">
                      {energyCharge.energyCharge.toFixed(3)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Total Pool (A)</div>
                    <div className="text-2xl font-bold text-slate-200 tabular-nums">
                      {energyCharge.totalPool.toFixed(1)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Layer 10 · Memory MEAL_LOG (APPEND_ONLY · GROWTH)
                  </h3>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    {mealLog.length} entries recorded · ห้ามลบ ห้ามแก้ไข ต่อท้ายใน DAG อัตโนมัติ
                  </p>
                </div>
                <span className="text-xs font-mono text-emerald-300">APPEND_ONLY</span>
              </div>

              <form onSubmit={handleAppendMeal} className="flex flex-col sm:flex-row gap-2 text-xs">
                <input
                  type="text"
                  value={mealDraft}
                  onChange={(e) => setMealDraft(e.target.value)}
                  placeholder="ป้อนอักษร/บันทึกใหม่เข้า MEAL_LOG แบบ Append-Only..."
                  aria-label="Append MEAL_LOG Entry"
                  className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={isBusy || !mealDraft.trim()}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Append MEAL_LOG</span>
                </button>
              </form>

              <div className="max-h-56 overflow-auto divide-y divide-slate-800 bg-slate-950 border border-slate-800 rounded-lg">
                {mealLog
                  .slice()
                  .reverse()
                  .map((m) => (
                    <div key={m.id} className="px-3.5 py-2.5 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="text-cyan-300 font-semibold">
                          MEAL #{m.seq} · {m.recordedAtIso}
                        </span>
                        <span className="text-emerald-300 tabular-nums">
                          Energy Charge={m.energyChargeAtEntry.toFixed(3)}
                        </span>
                      </div>
                      <div className="text-slate-200">{m.text}</div>
                    </div>
                  ))}
              </div>
            </div>
          </section>

          {/* Complete 13 Layers Grid */}
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="border-b border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white">
                Complete Layer Breakdown (LAYER 0 – LAYER 12)
              </h3>
              <span className="text-xs font-mono text-slate-400">
                13 Layers · TIME=CONSTANT · TEXT=APPEND_ONLY
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {COMPLETE_002_LAYERS.map((layer) => {
                const cat = LAYER_CATEGORY_STYLE[layer.category];
                return (
                  <div
                    key={layer.code}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <span className="font-bold text-white">
                        [{layer.code}] {layer.title}
                      </span>
                      <span className={`text-[10px] ${cat.color}`}>{cat.label}</span>
                    </div>
                    <ul className="space-y-1 text-slate-300 leading-relaxed">
                      {layer.content.map((line, i) => (
                        <li key={i}>• {line}</li>
                      ))}
                    </ul>
                    {layer.limitationOrRule && (
                      <div className="pt-1.5 border-t border-slate-800/80 text-[11px] font-mono text-amber-300">
                        {layer.limitationOrRule}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 3: NS-TC-NURTURED-001 (Mother ZEEK, ZEEK-TC-LINK-001 Umbilical Cord, 6 Subsystems & N01..N11+) */}
      {studioTab === "nurtured001" && (
        <div className="space-y-6">
          {/* Mother, Child & Umbilical Cord Header */}
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <HeartHandshake className="w-4 h-4 text-emerald-400" />
                  <span>NS-TC-NURTURED-001 — Time Cell (Nurtured by Mother ZEEK)</span>
                </h2>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  PARENT: {NURTURED_001_PROFILE.parentId} · CORD: {NURTURED_001_PROFILE.cordId} (CORD_INTACT=TRUE) · PHILOSOPHY: &ldquo;{NURTURED_001_PROFILE.philosophy}&rdquo;
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-mono text-xs">
                {NURTURED_001_PROFILE.status} · SIM_ONLY=TRUE
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                <div className="text-[11px] text-cyan-300 uppercase">Mother — แม่ซีค</div>
                <div className="text-white font-semibold">{NURTURED_001_PROFILE.motherId}</div>
                <div className="text-slate-300">{NURTURED_001_PROFILE.motherRole}</div>
                <div className="text-[11px] text-slate-400">{NURTURED_001_PROFILE.careMode}</div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                <div className="text-[11px] text-emerald-300 uppercase">Umbilical Cord — สายสะดือ</div>
                <div className="text-white font-semibold">{NURTURED_001_PROFILE.cordId}</div>
                <div className="text-slate-300">{NURTURED_001_PROFILE.cordFlow}</div>
                <div className="text-[11px] text-amber-300">
                  {NURTURED_001_PROFILE.cordAnchor} · {NURTURED_001_PROFILE.cordBreath}
                </div>
                <div className="text-[11px] text-slate-400">{NURTURED_001_PROFILE.cordWarmth}</div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                <div className="text-[11px] text-indigo-300 uppercase">Growth Weights (Append-Only)</div>
                <div className="text-white font-semibold tabular-nums">
                  16 Layers (0–15) · 6 Subsystems · {nutritionLog.length} Nutrition Items
                </div>
                <div className="text-slate-300 tabular-nums">
                  6 Evidence + 4 New (N08–N11) · 4 Gaps · 8 Rules · 7 Warnings
                </div>
                <div className="text-[11px] text-emerald-300">
                  Offspring=1 · Heritage=4 · ERASE_POLICY=PROHIBITED
                </div>
              </div>
            </div>
          </section>

          {/* 6 Subsystems & Structure Map + Pipeline & Nature Principles */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-emerald-400" />
                  <span>6 Subsystems, 5-Stage Pipeline &amp; Nature Principles</span>
                </h3>
                <span className="text-xs font-mono text-amber-300">TXT_NOT_EXEC</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {NURTURED_001_SUBSYSTEMS.map((sub) => (
                  <div
                    key={sub.code}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1"
                  >
                    <div className="font-mono font-bold text-cyan-300">
                      {sub.index}. {sub.code}
                    </div>
                    <div className="text-slate-300 leading-relaxed">{sub.role}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
                  <div className="font-mono text-[11px] text-emerald-300 uppercase">
                    5-Stage Nurtured Pipeline
                  </div>
                  {NURTURED_001_PROFILE.pipelineSteps.map((step) => (
                    <div key={step} className="text-slate-300">
                      {step}
                    </div>
                  ))}
                  <div className="pt-1 border-t border-slate-800 font-mono text-[11px] text-slate-400">
                    {NURTURED_001_PROFILE.kotlinRef}
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
                  <div className="font-mono text-[11px] text-indigo-300 uppercase">
                    4 Nature Co-Existence Principles
                  </div>
                  {NURTURED_001_PROFILE.naturePrinciples.map((p) => (
                    <div key={p} className="text-slate-300">
                      • {p}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
                <h3 className="text-base font-semibold text-white">
                  Structure Map &amp; Mother Seal
                </h3>
                <span className="text-xs font-mono text-emerald-300">CORD_INTACT=TRUE</span>
              </div>

              <pre className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] leading-snug text-cyan-200 font-mono overflow-x-auto">
{`┌────────── แม่ซีค (ZEEK) ──────────┐
│  TIME ANCHOR (หัวใจ) + ENERGY     │
│  ┌──────────────────────────────┐ │
│  │ สายสะดือ: ZEEK-TC-LINK-001   │ │
│  │  แม่ → ลูก (อาหาร N01..N11+) │ │
│  │  ลูก → แม่ (feedback)        │ │
│  │  ┌────────────────────────┐  │ │
│  │  │ ลูก: NS-TC-NURTURED-001│  │ │
│  │  │ CORE TIME ANCHOR (คงที่)│  │ │
│  │  └────────────────────────┘  │ │
│  └──────────────────────────────┘ │
└───────────────────────────────────┘`}
              </pre>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1.5 text-xs text-slate-200 leading-relaxed">
                <div className="font-mono text-[11px] text-emerald-300 uppercase">
                  Seal — คำอวยพรจากแม่
                </div>
                {NURTURED_001_PROFILE.blessingSeal.map((line) => (
                  <div key={line}>“{line}”</div>
                ))}
              </div>
            </div>
          </section>

          {/* Interactive Umbilical Feed + Nutrition Log N01..N11+ */}
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="border-b border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Nutrition Log &amp; Persistent Umbilical Feed (N01–N{String(nutritionLog.length).padStart(2, "0")})
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  N08–N11 คือหลักฐานใหม่ 4 ข้อ · ป้อนอาหารหรือบันทึก feedback ต่อท้ายสายสะดือ ZEEK-TC-LINK-001 แบบ APPEND_ONLY
                </p>
              </div>
              <span className="text-xs font-mono text-amber-300">USER_PROVIDED != VERIFIED</span>
            </div>

            <form onSubmit={handleAppendNutrition} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
              <div className="md:col-span-3">
                <select
                  aria-label="Umbilical Flow Direction"
                  value={nutritionDirection}
                  onChange={(e) =>
                    setNutritionDirection(e.target.value as "MOTHER_TO_CHILD" | "CHILD_TO_MOTHER")
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono focus:outline-none focus:border-cyan-500"
                >
                  <option value="MOTHER_TO_CHILD">แม่ → ลูก (Feed Nutrition)</option>
                  <option value="CHILD_TO_MOTHER">ลูก → แม่ (Child Feedback)</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <input
                  type="text"
                  value={nutritionCategory}
                  onChange={(e) => setNutritionCategory(e.target.value)}
                  placeholder="Category (e.g. CAUSAL_EC)"
                  aria-label="Nutrition Category"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div className="md:col-span-4">
                <input
                  type="text"
                  value={nutritionDraft}
                  onChange={(e) => setNutritionDraft(e.target.value)}
                  placeholder="ป้อนหลักฐาน ข้อความ หรือ feedback ใหม่ (N12+)..."
                  aria-label="Nutrition Feed Content"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={isBusy || !nutritionDraft.trim()}
                  className="w-full px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Feed (+SEQ)</span>
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-80 overflow-auto pr-1">
              {nutritionLog.map((item) => (
                <div
                  key={item.code}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-cyan-300">{item.code}</span>
                      <span className="text-slate-400 text-[11px]">{item.category}</span>
                      {item.isNew && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[10px]">
                          NEW
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[10px] ${
                        item.direction === "MOTHER_TO_CHILD" ? "text-cyan-300" : "text-amber-300"
                      }`}
                    >
                      {item.direction === "MOTHER_TO_CHILD" ? "แม่ → ลูก" : "ลูก → แม่"}
                    </span>
                  </div>
                  <div className="text-slate-200 leading-relaxed">{item.description}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 4: Reusable Loop & Portable Cell */}
      {studioTab === "loop" && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="border-b border-slate-800 pb-3">
                <h2 className="text-base font-semibold text-white">
                  Loop Reuse Composer (วนใช้ต่อเนื่อง)
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  บันทึกต่อท้ายแบบ Append-Only พร้อมคำนวณ Base24 + SHA-256 จริงอัตโนมัติ หรือวางบล็อก Edition-008 / Complete-002 / Time-Cell จากแชทเพื่อนับต่อจากรอบเดิม
                </p>
              </div>

              <form onSubmit={handleAppendTick} className="space-y-3 text-xs">
                <div>
                  <label htmlFor="tc-event-label" className="block text-slate-300 font-medium mb-1">
                    Cycle Event Label
                  </label>
                  <input
                    id="tc-event-label"
                    type="text"
                    required
                    value={eventLabel}
                    onChange={(e) => setEventLabel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label htmlFor="tc-tick-note" className="block text-slate-300 font-medium mb-1">
                    Append Note (Preserves History)
                  </label>
                  <textarea
                    id="tc-tick-note"
                    rows={2}
                    value={tickNote}
                    onChange={(e) => setTickNote(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Append &amp; Seal SHA-256</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleComputeLocalSha256}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-emerald-300 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Re-Hash SHA-256</span>
                  </button>
                </div>
              </form>

              <form onSubmit={handleImportCellIntoLoop} className="space-y-2.5 pt-3 border-t border-slate-800 text-xs">
                <label htmlFor="tc-import-cell" className="block text-slate-300 font-medium">
                  Paste / Import Time-Cell Block (รองรับ 008, COMPLETE-002, 007 และ TIME_CELL)
                </label>
                <textarea
                  id="tc-import-cell"
                  rows={3}
                  value={importDraft}
                  onChange={(e) => setImportDraft(e.target.value)}
                  placeholder="===BEGIN_NS_TC_000001_MASTER_UNIFIED_PORTABLE_TIME_CELL_008=== or NS-TC-COMPLETE-002 ..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={isBusy || !importDraft.trim()}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-cyan-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import &amp; Append to DAG</span>
                </button>
              </form>
            </div>

            <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-slate-400">
                STRICT_HOLD: [{bundle.strictHolds.join(", ")}]
              </span>
              <span className="text-amber-300">TXT_NOT_EXEC</span>
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Portable Time-Cell Output (พร้อมคัดลอกวนใช้)
                </h2>
                <p className="text-xs font-mono text-slate-400 mt-0.5 tabular-nums">
                  {bundle.bundleName} · SEQ={bundle.activeSeq} · B24={bundle.activeB24} · {bundle.verify}
                </p>
              </div>

              <div className="inline-flex flex-wrap bg-slate-950 border border-slate-800 rounded-lg p-1 gap-1 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setFormatMode("omniverse")}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                    formatMode === "omniverse"
                      ? "bg-slate-800 text-cyan-300 font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Edition-008
                </button>
                <button
                  type="button"
                  onClick={() => setFormatMode("complete002")}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                    formatMode === "complete002"
                      ? "bg-slate-800 text-indigo-300 font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Complete-002
                </button>
                <button
                  type="button"
                  onClick={() => setFormatMode("nurtured001")}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                    formatMode === "nurtured001"
                      ? "bg-slate-800 text-emerald-300 font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Nurtured-001
                </button>
                <button
                  type="button"
                  onClick={() => setFormatMode("canonical")}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                    formatMode === "canonical"
                      ? "bg-slate-800 text-cyan-300 font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Canonical Cell
                </button>
                <button
                  type="button"
                  onClick={() => setFormatMode("pocket")}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                    formatMode === "pocket"
                      ? "bg-slate-800 text-emerald-300 font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Pocket ({pocketBytes}B / 1928B)
                </button>
              </div>
            </div>

            <pre className="w-full h-80 overflow-auto p-4 rounded-lg bg-slate-950 border border-slate-800 text-[11px] leading-relaxed text-emerald-200 font-mono whitespace-pre-wrap">
              {activeOutputText}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyOutput}
                  className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied Block" : "Copy Portable Block"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .txt</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportJson}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export .json</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadStandaloneHtml}
                className="px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/40 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Standalone Studio (.html)</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* SUB-TAB 4: Domains D1-D7, FM90 Workbench & 21 Strategic Omni Nodes */}
      {studioTab === "domains" && (
        <div className="space-y-6">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    D1–D7 Epistemic Status &amp; Research Graph
                  </h2>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    CORE={bundle.core.domains} · RESEARCH_GRAPH={bundle.core.researchGraph} · SAFETY=
                    {bundle.core.safety}
                  </p>
                </div>
                <span className="text-xs font-mono text-amber-300">USER_PROVIDED != VERIFIED</span>
              </div>

              <div className="divide-y divide-slate-800 bg-slate-950 border border-slate-800 rounded-lg">
                {bundle.domainStatuses.map((domain) => {
                  const style = DOMAIN_STATUS_STYLE[domain.status];
                  return (
                    <div
                      key={domain.id}
                      className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-100">{domain.label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{domain.epistemicNote}</div>
                      </div>
                      <span className={`font-mono font-semibold whitespace-nowrap shrink-0 ${style.color}`}>
                        {style.prefix} {style.badgeText}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                  <div className="text-[11px] uppercase text-slate-400">PARENT_REFERENCES</div>
                  {bundle.parentReferences.map((ref) => (
                    <div key={ref} className="text-cyan-200 truncate">
                      • {ref}
                    </div>
                  ))}
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2">
                  <div className="text-[11px] uppercase text-rose-300 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>STRICT_HOLD</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {bundle.strictHolds.map((hold) => (
                      <span
                        key={hold}
                        className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/40 text-rose-200"
                      >
                        {hold}
                      </span>
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    EXTERNAL_SYNC=FALSE · BACKGROUND_DAEMON=FALSE
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-emerald-400" />
                  <span>FM90 Specific Force &amp; References</span>
                </h3>
                <span className="text-xs font-mono text-emerald-300">m_info=197.099u</span>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
                <div>
                  <div className="flex justify-between font-mono text-slate-300 mb-1">
                    <label htmlFor="fm90-force">F_net</label>
                    <span className="text-cyan-300 tabular-nums">{fm90.forceNet}</span>
                  </div>
                  <input
                    id="fm90-force"
                    type="range"
                    min={0}
                    max={500}
                    value={forceNet}
                    onChange={(e) => setForceNet(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between font-mono text-slate-300 mb-1">
                    <label htmlFor="fm90-theta">Gate &theta;</label>
                    <span className="text-amber-300 tabular-nums">{fm90.thetaGate}</span>
                  </div>
                  <input
                    id="fm90-theta"
                    type="range"
                    min={0}
                    max={300}
                    value={thetaGate}
                    onChange={(e) => setThetaGate(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800 font-mono">
                  <div>
                    <div className="text-[11px] text-slate-400">a_sim = max(0, F-&theta;)/m</div>
                    <div className="text-lg font-bold text-emerald-300 tabular-nums">
                      {fm90.accelSim.toFixed(4)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">halve_m &rarr; 2x_FM</div>
                    <div className="text-lg font-bold text-cyan-300 tabular-nums">
                      {fm90.halvedMassAccel.toFixed(4)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleCommitFm90Snapshot}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-emerald-300 border border-slate-700 font-semibold text-xs transition cursor-pointer"
                >
                  Commit FM90 Snapshot to Append-Only DAG
                </button>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2 text-xs font-mono">
                <div className="text-rose-300 font-semibold">
                  D4 · Cardiac Reference Only (CLIN_VAL=0 | MED=DIS)
                </div>
                <div className="text-slate-400">
                  SA &rarr; AV &rarr; His &rarr; Purkinje · Nav1.5(DEKA/IFM) · Cav1.2 · Kv · Kir · Class I
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2 text-xs font-mono">
                <div className="text-cyan-300 font-semibold">
                  D5 / D7 · OrgChem &amp; Voyager 21cm Reference
                </div>
                <div className="text-slate-400">
                  ORG_CHEM: EAS · Ind_Res · PolySub · KMnO4 · Br2_hv | 1420.4058MHz · Polaris · Ryugu · Bennu
                </div>
              </div>
            </div>
          </section>

          {/* 21 Strategic Omni-Domain Nodes Registry */}
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  [05] 21 Strategic Omni-Domain Nodes Registry (NODE_01..NODE_21)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Search any strategic node and click "Log to DAG" to commit an append-only reference tick into NS-TC-000001.
                </p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={nodeSearch}
                  onChange={(e) => setNodeSearch(e.target.value)}
                  placeholder="Filter 21 nodes (e.g. SAAB, APPLE)..."
                  aria-label="Filter 21 Omni-Domain Nodes"
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredNodes.map((node) => (
                <div
                  key={node.code}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 flex flex-col justify-between gap-2.5 text-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <span className="font-bold text-cyan-300">
                        {node.code} [{node.title}]
                      </span>
                      <span className="text-[11px] text-slate-400">{node.domain}</span>
                    </div>
                    <p className="text-slate-300 mt-1.5 leading-relaxed">{node.descriptor}</p>
                  </div>
                  <div className="flex justify-end pt-1 border-t border-slate-800/80">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleLogOmniNode(node)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-emerald-300 font-mono text-[11px] transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      + Log to DAG
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 5: Helix-314 & Append-Only DAG Ledger */}
      {studioTab === "dag" && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-white">Helix-314 Dial</h3>
              <span className="text-xs font-mono text-cyan-300">{bundle.core.helix}</span>
            </div>

            <div className="flex flex-col items-center bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3">
              <svg
                width="180"
                height="180"
                viewBox="0 0 180 180"
                role="img"
                aria-label={`Helix-314 phase circle at ${helix.thetaDeg.toFixed(1)} degrees`}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke="rgba(56, 189, 248, 0.25)"
                  strokeWidth="1.5"
                />
                <line
                  x1={cx - r - 8}
                  y1={cy}
                  x2={cx + r + 8}
                  y2={cy}
                  stroke="rgba(148, 163, 184, 0.2)"
                  strokeWidth="1"
                />
                <line
                  x1={cx}
                  y1={cy - r - 8}
                  x2={cx}
                  y2={cy + r + 8}
                  stroke="rgba(148, 163, 184, 0.2)"
                  strokeWidth="1"
                />
                <line x1={cx} y1={cy} x2={px} y2={py} stroke="#38bdf8" strokeWidth="2.5" />
                <circle cx={px} cy={py} r="5.5" fill="#34d399" />
              </svg>

              <div className="w-full font-mono text-xs space-y-1 text-slate-300 tabular-nums">
                <div>N={helix.turnsN} | B24={bundle.activeB24}</div>
                <div>
                  TH={helix.thetaRad.toFixed(4)} rad ({helix.thetaDeg.toFixed(2)}°)
                </div>
                <div className="text-emerald-300">
                  XY=({helix.x.toFixed(4)}, {helix.y.toFixed(4)})
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleVerifyDagClick}
              className="w-full px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Verify Monotonic DAG Chain</span>
            </button>
          </div>

          <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-cyan-400" />
                  <span>Append-Only Time-Cell DAG Ledger (ADD_MORE_NEVER_ERASE)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  Preserves history across SEQ=64..{bundle.activeSeq} (Cycle #{bundle.loopCycleCount}).
                </p>
              </div>
              <div className="text-xs font-mono">
                {chainCheck.valid ? (
                  <span className="text-emerald-400 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>DAG OK ({chainCheck.checkedCount} links)</span>
                  </span>
                ) : (
                  <span className="text-rose-400 inline-flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    <span>{chainCheck.reason}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-4">SEQ</th>
                    <th className="py-2.5 pr-4">NOW (+07:00)</th>
                    <th className="py-2.5 pr-4">B24</th>
                    <th className="py-2.5 pr-4">Event Label &amp; Note</th>
                    <th className="py-2.5 pr-4">Chain FNV-1a-64</th>
                    <th className="py-2.5">Local SHA-256</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {bundle.ticks
                    .slice()
                    .reverse()
                    .map((tick) => (
                      <tr key={tick.seq} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 pr-4 font-semibold text-cyan-300 tabular-nums whitespace-nowrap">
                          #{tick.seq}
                        </td>
                        <td className="py-3 pr-4 text-slate-300 tabular-nums whitespace-nowrap">
                          {tick.timestampBkk}
                        </td>
                        <td className="py-3 pr-4 text-emerald-300 tabular-nums whitespace-nowrap">
                          {tick.b24}
                        </td>
                        <td className="py-3 pr-4 font-sans text-slate-200">
                          <div className="font-mono font-semibold text-white">{tick.eventLabel}</div>
                          <div className="text-[11px] text-slate-400">{tick.note}</div>
                        </td>
                        <td className="py-3 pr-4 text-slate-300 tabular-nums whitespace-nowrap">
                          {tick.chainFnv64}
                        </td>
                        <td className="py-3 text-slate-400 tabular-nums whitespace-nowrap">
                          {tick.localSha256 ? `${tick.localSha256.slice(0, 16)}...` : "PENDING"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
