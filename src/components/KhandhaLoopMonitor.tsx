import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  Download,
  FileJson,
  Flame,
  Info,
  Loader2,
  Maximize2,
  Minimize2,
  PauseCircle,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Thermometer,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  advanceKhandhaStage,
  appendStageLineageNote,
  buildRealtimeTimeCellSnapshot,
  createDefaultLineageDefinitions,
  evaluateKhandhaGuardrails,
  FetchedStageLineageResult,
  fetchStageDefinitionByNameAsync,
  KHANDHA_STAGES,
  KhandhaLoopState,
  KhandhaStageId,
  KhandhaStageName,
  KhandhaTelemetryInput,
  loadPersistedKhandhaBundle,
  savePersistedKhandhaBundle,
  STAGE_ID_TO_NAME,
  transitionToKhandhaStage,
} from "../utils/khandhaLoop";
import {
  AnotherLifeRecordsMap,
  computeRecordsSha256,
  exportStubsToJsonString,
  LITERARY_SOURCE_TITLE,
  loadPersistedAnotherLifeStubs,
  savePersistedAnotherLifeStubs,
  STUB_VALUE_S66,
} from "../utils/anotherLifeStubs";

export interface KhandhaLoopMonitorProps {
  state?: KhandhaLoopState;
  telemetry?: KhandhaTelemetryInput;
  onStateChange?: (nextState: KhandhaLoopState) => void;
  onTelemetryChange?: (nextTelemetry: KhandhaTelemetryInput) => void;
  compact?: boolean;
  onClose?: () => void;
}

interface FloatingTooltipAnchorRect {
  top: number;
  bottom: number;
  left: number;
  width: number;
}

interface FloatingTooltipState {
  stageId: KhandhaStageId;
  stageName: KhandhaStageName;
  surface: "timeline" | "card";
  anchorRect: FloatingTooltipAnchorRect;
}

const STAGE_ICONS: Record<KhandhaStageId, React.ComponentType<{ className?: string }>> = {
  IMPULSE: Activity,
  BUFFER: PauseCircle,
  WISDOM: ShieldCheck,
  ACTION: Play,
  LEARNING: Sparkles,
};

interface KhandhaFloatingTooltipOverlayProps {
  floatingTooltip: FloatingTooltipState;
  isCurrent: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  children: React.ReactNode;
}

const KhandhaFloatingTooltipOverlay: React.FC<KhandhaFloatingTooltipOverlayProps> = ({
  floatingTooltip,
  onMouseEnter,
  onMouseLeave,
  children,
}) => {
  const tooltipWidth = 320;
  const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1024;
  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 768;

  const centeredLeft =
    floatingTooltip.anchorRect.left +
    floatingTooltip.anchorRect.width / 2 -
    tooltipWidth / 2;
  const clampedLeft = Math.max(
    12,
    Math.min(centeredLeft, viewportWidth - tooltipWidth - 12)
  );

  const preferAbove =
    floatingTooltip.surface === "card"
      ? floatingTooltip.anchorRect.top > 280
      : floatingTooltip.anchorRect.bottom + 280 > viewportHeight &&
        floatingTooltip.anchorRect.top > 280;

  const style: React.CSSProperties = preferAbove
    ? {
        position: "fixed",
        left: `${clampedLeft}px`,
        top: `${Math.max(12, floatingTooltip.anchorRect.top - 8)}px`,
        transform: "translateY(-100%)",
        width: `${tooltipWidth}px`,
        maxWidth: "calc(100vw - 24px)",
        zIndex: 75,
      }
    : {
        position: "fixed",
        left: `${clampedLeft}px`,
        top: `${Math.min(viewportHeight - 48, floatingTooltip.anchorRect.bottom + 8)}px`,
        width: `${tooltipWidth}px`,
        maxWidth: "calc(100vw - 24px)",
        zIndex: 75,
      };

  const overlay = (
    <div
      role="tooltip"
      aria-label={`${floatingTooltip.stageName} stage Dhamma definition tooltip`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={style}
      className="p-3 rounded-lg bg-slate-900/95 backdrop-blur-md border border-amber-500/60 shadow-2xl text-left text-[11px] font-mono pointer-events-auto"
    >
      {children}
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(overlay, document.body)
    : overlay;
};

export const KhandhaLoopMonitor: React.FC<KhandhaLoopMonitorProps> = ({
  state: controlledState,
  telemetry: controlledTelemetry,
  onStateChange,
  onTelemetryChange,
  compact = false,
  onClose,
}) => {
  const [internalTelemetry, setInternalTelemetry] = useState<KhandhaTelemetryInput>(
    () => loadPersistedKhandhaBundle().telemetry
  );
  const [internalState, setInternalState] = useState<KhandhaLoopState>(
    () => loadPersistedKhandhaBundle().state
  );
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);
  const [tutorialLayout, setTutorialLayout] = useState<"sidepanel" | "modal">("sidepanel");
  const [tutorialStageId, setTutorialStageId] = useState<KhandhaStageId>("IMPULSE");
  const [followLiveStage, setFollowLiveStage] = useState<boolean>(true);
  const [activeTooltipStageId, setActiveTooltipStageId] = useState<KhandhaStageId | null>(null);
  const [floatingTooltip, setFloatingTooltip] = useState<FloatingTooltipState | null>(null);
  const [tooltipFetchState, setTooltipFetchState] = useState<{
    stageId: KhandhaStageId;
    stageName: KhandhaStageName;
    status: "loading" | "ready" | "error";
    result: FetchedStageLineageResult | null;
    error?: string;
  } | null>(null);
  const hoverLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lineageNoteDraft, setLineageNoteDraft] = useState<string>("");
  const [stubRecords, setStubRecords] = useState<AnotherLifeRecordsMap>(
    () => loadPersistedAnotherLifeStubs()
  );
  const [selectedStubIdx, setSelectedStubIdx] = useState<number>(1);
  const [stubDraft, setStubDraft] = useState<string>("");
  const [includeStubMetadata, setIncludeStubMetadata] = useState<boolean>(true);
  const [stubSha256, setStubSha256] = useState<string>("calculating...");
  const [isRealTime, setIsRealTime] = useState<boolean>(false);
  const [realTimeIntervalMs, setRealTimeIntervalMs] = useState<number>(2000);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const telemetry = controlledTelemetry ?? internalTelemetry;
  const loopState = controlledState ?? internalState;
  const lineageDefs =
    loopState.lineageDefinitions ?? createDefaultLineageDefinitions();

  const latestRuntimeRef = useRef({
    loopState,
    telemetry,
    onStateChange,
  });
  latestRuntimeRef.current = {
    loopState,
    telemetry,
    onStateChange,
  };

  useEffect(() => {
    const clockTimer = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    if (!isRealTime) return;
    const cycleTimer = setInterval(() => {
      const { loopState: curState, telemetry: curTel, onStateChange: emit } =
        latestRuntimeRef.current;
      const next = advanceKhandhaStage(curState, curTel);
      if (emit) emit(next);
      else setInternalState(next);

      if (next.ledger[0]?.outcome === "BRAKE_FAIL_CLOSED") {
        setIsRealTime(false);
        toast.error("Real-Time Loop Paused by WISDOM Safety Brake", {
          description:
            next.lastEvaluation.reasons[0] ?? "Homeostasis bounds exceeded.",
        });
      }
    }, realTimeIntervalMs);
    return () => clearInterval(cycleTimer);
  }, [isRealTime, realTimeIntervalMs]);

  const clearHoverTimer = () => {
    if (hoverLeaveTimerRef.current !== null) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
  };

  const handleStageHoverEnter = (
    surface: "timeline" | "card",
    stageId: KhandhaStageId,
    anchorEl?: HTMLElement | null
  ) => {
    clearHoverTimer();
    const stageName = STAGE_ID_TO_NAME[stageId];
    const rect = anchorEl?.getBoundingClientRect();
    setFloatingTooltip((prev) => ({
      stageId,
      stageName,
      surface,
      anchorRect: rect
        ? {
            top: rect.top,
            bottom: rect.bottom,
            left: rect.left,
            width: rect.width,
          }
        : prev?.anchorRect ?? { top: 120, bottom: 160, left: 160, width: 120 },
    }));
  };

  const handleStageHoverLeave = (
    surface: "timeline" | "card",
    stageId: KhandhaStageId
  ) => {
    clearHoverTimer();
    hoverLeaveTimerRef.current = setTimeout(() => {
      setFloatingTooltip((prev) =>
        prev?.surface === surface && prev?.stageId === stageId ? null : prev
      );
    }, 120);
  };

  useEffect(() => {
    return () => clearHoverTimer();
  }, []);

  useEffect(() => {
    savePersistedKhandhaBundle(loopState, telemetry);
  }, [loopState, telemetry]);

  const activeTooltipStage = floatingTooltip?.stageId ?? activeTooltipStageId;

  useEffect(() => {
    if (!activeTooltipStage) return;
    const stageName = STAGE_ID_TO_NAME[activeTooltipStage];
    let cancelled = false;
    setTooltipFetchState((prev) => ({
      stageId: activeTooltipStage,
      stageName,
      status: "loading",
      result: prev?.stageId === activeTooltipStage ? prev.result : null,
    }));

    fetchStageDefinitionByNameAsync(stageName, loopState)
      .then((result) => {
        if (cancelled) return;
        setTooltipFetchState({
          stageId: activeTooltipStage,
          stageName,
          status: "ready",
          result,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setTooltipFetchState({
          stageId: activeTooltipStage,
          stageName,
          status: "error",
          result: null,
          error: "Failed to load stage definition.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [activeTooltipStage, loopState]);

  useEffect(() => {
    if (followLiveStage) {
      setTutorialStageId(loopState.currentStage);
    }
  }, [followLiveStage, loopState.currentStage]);

  useEffect(() => {
    if (!isTutorialOpen && activeTooltipStageId === null && floatingTooltip === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (floatingTooltip !== null) {
          setFloatingTooltip(null);
        } else if (activeTooltipStageId !== null) {
          setActiveTooltipStageId(null);
        } else {
          setIsTutorialOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTutorialOpen, activeTooltipStageId, floatingTooltip]);

  useEffect(() => {
    savePersistedAnotherLifeStubs(stubRecords);
    let active = true;
    computeRecordsSha256(stubRecords).then((digest) => {
      if (active) setStubSha256(digest);
    });
    return () => {
      active = false;
    };
  }, [stubRecords]);

  const setTelemetry = (next: KhandhaTelemetryInput) => {
    if (onTelemetryChange) onTelemetryChange(next);
    else setInternalTelemetry(next);
  };

  const setLoopState = (next: KhandhaLoopState) => {
    if (onStateChange) onStateChange(next);
    else setInternalState(next);
  };

  const liveEval = evaluateKhandhaGuardrails(telemetry);
  const activeIndex = Math.max(
    0,
    KHANDHA_STAGES.findIndex((s) => s.id === loopState.currentStage)
  );
  const activeStageMeta = KHANDHA_STAGES[activeIndex] ?? KHANDHA_STAGES[0];
  const progressPct = Math.round((activeIndex / (KHANDHA_STAGES.length - 1)) * 100);

  const notifyTransition = (next: KhandhaLoopState) => {
    const latest = next.ledger[0];
    if (latest?.outcome === "BRAKE_FAIL_CLOSED") {
      toast.error("Fail-Closed Safety Brake Engaged at WISDOM", {
        description: next.lastEvaluation.reasons[0] ?? "Homeostasis bounds exceeded.",
      });
    } else if (latest?.outcome === "VOID_FLUSH") {
      toast.success(`Cycle #${next.cycleCount} Committed & Buffer Flushed`, {
        description: "Append-only ledger updated; transient buffer returned to Stateless Void.",
      });
    }
  };

  const handleStep = () => {
    const next = advanceKhandhaStage(loopState, telemetry);
    setLoopState(next);
    notifyTransition(next);
  };

  const handleStepBack = () => {
    const prevIdx = (activeIndex - 1 + KHANDHA_STAGES.length) % KHANDHA_STAGES.length;
    const next = transitionToKhandhaStage(loopState, KHANDHA_STAGES[prevIdx].id, telemetry);
    setLoopState(next);
    notifyTransition(next);
  };

  const handleSelectStage = (targetId: KhandhaStageId) => {
    if (targetId === loopState.currentStage) return;
    const next = transitionToKhandhaStage(loopState, targetId, telemetry);
    setLoopState(next);
    notifyTransition(next);
  };

  const handleCompleteCycle = () => {
    let cursor = loopState;
    for (let i = 0; i < 5; i++) {
      cursor = advanceKhandhaStage(cursor, telemetry);
      if (cursor.ledger[0]?.outcome === "BRAKE_FAIL_CLOSED") {
        setLoopState(cursor);
        toast.error("Cycle Halted by WISDOM Safety Brake", {
          description: cursor.lastEvaluation.reasons[0] ?? "Homeostasis bounds exceeded.",
        });
        return;
      }
      if (cursor.ledger[0]?.outcome === "VOID_FLUSH") {
        break;
      }
    }
    setLoopState(cursor);
    toast.success(`5-Stage Khandha Cycle #${cursor.cycleCount} Completed`, {
      description: "Ledger sealed and working buffer cleared.",
    });
  };

  const handlePreset = (preset: "nominal" | "thermal" | "renal" | "clsi") => {
    if (preset === "nominal") {
      setTelemetry({
        stimulusLabel: "Cardiac Telemetry Checkup · Nominal Equilibrium",
        tempC: 37.0,
        egfrMlMin: 92.0,
        lyapunovDot: -0.24,
        glucoseMgDl: 98.0,
      });
    } else if (preset === "thermal") {
      setTelemetry({
        ...telemetry,
        stimulusLabel: "Thermal Clamp Probe (>40.0 °C)",
        tempC: 40.6,
      });
    } else if (preset === "renal") {
      setTelemetry({
        ...telemetry,
        stimulusLabel: "Klotho / Renal Clearance Probe (eGFR < 30)",
        egfrMlMin: 24.0,
      });
    } else {
      setTelemetry({
        ...telemetry,
        stimulusLabel: "CLSI Critical Glucose Probe (500 mg/dL)",
        glucoseMgDl: 500.0,
      });
    }
  };

  const renderInteractiveTooltipContent = (
    stage: (typeof KHANDHA_STAGES)[number],
    isCurrent: boolean,
    onDismiss: () => void
  ) => {
    const isMatchingFetch = tooltipFetchState?.stageId === stage.id;
    const isLoading = isMatchingFetch && tooltipFetchState?.status === "loading" && !tooltipFetchState?.result;
    const resolvedResult = isMatchingFetch ? tooltipFetchState?.result : null;
    const resolvedDef = resolvedResult?.definition ?? lineageDefs[stage.id];
    const stageNameKey = STAGE_ID_TO_NAME[stage.id];
    const sourceBadge =
      resolvedResult?.source === "localStorage"
        ? `JSON[${stageNameKey}] · localStorage`
        : resolvedResult?.source === "state"
          ? `JSON[${stageNameKey}] · state`
          : `JSON[${stageNameKey}]`;

    if (isLoading) {
      return (
        <div className="flex items-center gap-2 py-2 text-amber-200">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" />
          <span>Fetching "{stageNameKey}" definition...</span>
        </div>
      );
    }

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1">
          <span className="font-bold text-amber-300 truncate">
            {stage.title} · {stage.paliTerm}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-cyan-300">
              {sourceBadge}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss();
              }}
              aria-label={`Dismiss ${stage.title} tooltip`}
              className="p-0.5 text-slate-400 hover:text-slate-100 rounded cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div className="text-[10px] text-slate-300 font-semibold">
          {resolvedDef.thaiKhandha}
        </div>
        <div className="text-[10px] text-emerald-300">
          {resolvedDef.fourElementsMetaphor}
        </div>
        <p className="text-amber-100 leading-relaxed">
          {resolvedDef.dhammaPrinciple}
        </p>
        <p className="text-[10px] text-slate-300 bg-slate-950 border border-slate-800 rounded p-1.5 leading-relaxed">
          {resolvedDef.lineageAnchor}
        </p>
        <p className="text-[10px] text-cyan-200/90 leading-relaxed">
          {resolvedDef.satchadhammaPrinciple}
        </p>
        {resolvedDef.customNotes.length > 0 && (
          <p className="text-[10px] text-cyan-200">
            + Note ({resolvedDef.customNotes.length}):{" "}
            {resolvedDef.customNotes[resolvedDef.customNotes.length - 1]}
          </p>
        )}
        <div className="pt-1 flex items-center justify-between gap-2">
          <span className="text-[9px] uppercase text-slate-400">
            {isCurrent ? "ACTIVE STAGE" : stage.ruleTag}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setFollowLiveStage(stage.id === loopState.currentStage);
              setTutorialStageId(stage.id);
              setFloatingTooltip(null);
              setActiveTooltipStageId(null);
              setIsTutorialOpen(true);
            }}
            className="py-1 px-2 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-semibold text-[10px] cursor-pointer transition whitespace-nowrap"
          >
            Open in Tutorial Side-Panel →
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`bg-slate-900 border border-slate-800 rounded-xl font-mono text-xs ${
        compact ? "shadow-2xl" : ""
      }`}
    >
      {/* Header Ribbon */}
      <div className="bg-slate-950 border-b border-slate-800 rounded-t-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-cyan-400 shrink-0">
            <Brain className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                Khandha Loop Lifecycle Monitor
              </h3>
              <span className="text-[11px] text-slate-400 tabular-nums">
                Cycle #{loopState.cycleCount} · Stage {activeStageMeta.index}/5
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Impulse → Buffer → Wisdom → Action → Learning · Add More, Never Erase
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsRealTime((prev) => !prev)}
              aria-pressed={isRealTime}
              className={`px-2.5 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 border cursor-pointer whitespace-nowrap shrink-0 ${
                isRealTime
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-500/50"
                  : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700 hover:border-emerald-500/40"
              }`}
              title="Toggle Real-Time auto-advancing 5-stage Khandha cycle"
            >
              <Radio
                className={`w-3.5 h-3.5 ${
                  isRealTime ? "text-emerald-400 animate-pulse" : "text-slate-400"
                }`}
              />
              <span>{isRealTime ? "Real-Time: LIVE" : "Real-Time: OFF"}</span>
            </button>

            <select
              aria-label="Real-time cadence interval"
              value={realTimeIntervalMs}
              onChange={(e) => setRealTimeIntervalMs(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-200 cursor-pointer focus:outline-none focus:border-emerald-500"
            >
              <option value={1000}>1s</option>
              <option value={2000}>2s</option>
              <option value={4000}>4s</option>
            </select>
          </div>

          <span
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 border whitespace-nowrap shrink-0 ${
              liveEval.failClosed
                ? "bg-red-950/60 text-red-300 border-red-500/50"
                : "bg-emerald-950/40 text-emerald-300 border-emerald-500/40"
            }`}
          >
            {liveEval.failClosed ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" /> FAIL-CLOSED BRAKE
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> HOMEOSTASIS OK
              </>
            )}
          </span>

          <button
            type="button"
            onClick={handleStepBack}
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-lg font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="Step backward to previous Khandha stage"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Previous
          </button>

          <button
            type="button"
            onClick={handleStep}
            className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 rounded-lg font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5" /> Advance Stage
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isTutorialOpen) {
                setTutorialStageId(loopState.currentStage);
                setFollowLiveStage(true);
              }
              setIsTutorialOpen((prev) => !prev);
            }}
            aria-expanded={isTutorialOpen}
            className={`px-2.5 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 border cursor-pointer whitespace-nowrap shrink-0 ${
              isTutorialOpen
                ? "bg-amber-500/20 text-amber-200 border-amber-500/50"
                : "bg-slate-900 hover:bg-slate-800 text-amber-300 border-slate-700 hover:border-amber-500/40"
            }`}
            title="Toggle 5-stage Dhamma & Systems Tutorial"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>{isTutorialOpen ? "Close Tutorial" : "Tutorial"}</span>
          </button>

          {!compact && (
            <button
              type="button"
              onClick={handleCompleteCycle}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 text-emerald-400" /> Run Full Cycle
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Khandha Loop overlay"
              className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Real-Time Time-Cell Telemetry Strip */}
      {(() => {
        const rtSnap = buildRealtimeTimeCellSnapshot(nowMs, loopState);
        return (
          <div className="bg-slate-950/70 border-b border-slate-800/80 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
            <div className="flex flex-wrap items-center gap-3 text-slate-300">
              <span className="flex items-center gap-1.5 text-cyan-300 font-semibold">
                <Clock className="w-3.5 h-3.5" />
                {isRealTime ? "REAL-TIME CELL ACTIVE" : "REAL-TIME CLOCK"}
              </span>
              <span>BKK: {rtSnap.bkkTime}</span>
              <span className="text-slate-400">UTC: {rtSnap.utcIso.slice(11, 19)}Z</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-slate-400">
              <span>
                B24: <strong className="text-amber-300">{rtSnap.b24Epoch}</strong>
              </span>
              <span>UNIX: {rtSnap.unixMs}ms</span>
            </div>
          </div>
        );
      })()}

      <div className="p-4 space-y-5">
        {/* Guided 5-Stage Dhamma & Lifecycle Tutorial Modal Overlay */}
        {isTutorialOpen && (() => {
          const tutIdx = Math.max(
            0,
            KHANDHA_STAGES.findIndex((s) => s.id === tutorialStageId)
          );
          const tutStage = KHANDHA_STAGES[tutIdx] ?? KHANDHA_STAGES[0];
          const TutIcon = STAGE_ICONS[tutStage.id];
          const isViewingLiveStage = tutStage.id === loopState.currentStage;

          const getContextAwareDiagnostic = () => {
            switch (tutStage.id) {
              case "IMPULSE":
                return {
                  badge: isViewingLiveStage ? "ACTIVE STIMULUS CAPTURE" : "STAGE PREVIEW",
                  tone: "text-cyan-300 border-cyan-500/40 bg-cyan-950/30",
                  detail: `Stimulus: "${telemetry.stimulusLabel}" · Temp ${telemetry.tempC.toFixed(1)} °C, eGFR ${telemetry.egfrMlMin.toFixed(0)} mL/min, Glucose ${telemetry.glucoseMgDl.toFixed(0)} mg/dL.`,
                };
              case "BUFFER":
                return {
                  badge: liveEval.criticalAlertRequired
                    ? "CLSI CRITICAL HOLD"
                    : loopState.workingBuffer
                      ? "BUFFER HELD (100%)"
                      : "BUFFER VOID / READY",
                  tone: liveEval.criticalAlertRequired
                    ? "text-red-300 border-red-500/50 bg-red-950/40"
                    : "text-emerald-300 border-emerald-500/40 bg-emerald-950/30",
                  detail: liveEval.criticalAlertRequired
                    ? `CLSI critical threshold tripped at Glucose ${telemetry.glucoseMgDl.toFixed(0)} mg/dL (Ack ≤ 15m required).`
                    : `PDPA Zero-Store screening active; Glucose ${telemetry.glucoseMgDl.toFixed(0)} mg/dL within safe hold window [41..449].`,
                };
              case "WISDOM":
                return {
                  badge: liveEval.failClosed ? "FAIL-CLOSED BRAKE ENGAGED" : "HOMEOSTASIS VERIFIED",
                  tone: liveEval.failClosed
                    ? "text-red-300 border-red-500/50 bg-red-950/40"
                    : "text-emerald-300 border-emerald-500/40 bg-emerald-950/30",
                  detail: liveEval.failClosed
                    ? liveEval.reasons.join(" • ")
                    : `Temp ${telemetry.tempC.toFixed(1)} °C ∈ [35..40], eGFR ${telemetry.egfrMlMin.toFixed(0)} ≥ 30, Lyapunov V̇(x) = ${telemetry.lyapunovDot.toFixed(2)} < 0.`,
                };
              case "ACTION":
                return {
                  badge: liveEval.failClosed ? "BLOCKED BY WISDOM BRAKE" : "CLEARED FOR CALIBRATED ACTION",
                  tone: liveEval.failClosed
                    ? "text-red-300 border-red-500/50 bg-red-950/40"
                    : "text-cyan-300 border-cyan-500/40 bg-cyan-950/30",
                  detail: liveEval.failClosed
                    ? `Progression into ACTION is locked (${liveEval.reasons[0] ?? "Homeostasis violation"}).`
                    : "All Wisdom guardrails pass; system cleared for non-coercive 1.618 equilibrium execution.",
                };
              case "LEARNING":
                return {
                  badge: loopState.workingBuffer ? "AWAITING VOID FLUSH" : "STATELESS VOID CLEAN",
                  tone: loopState.workingBuffer
                    ? "text-amber-300 border-amber-500/40 bg-amber-950/30"
                    : "text-purple-300 border-purple-500/40 bg-purple-950/30",
                  detail: `Completed Cycles: #${loopState.cycleCount} · Immutable Ledger Entries: ${loopState.ledger.length} · Buffer: ${loopState.workingBuffer ? "HELD (flushes on LEARNING → IMPULSE)" : "VOID / EMPTY"}.`,
                };
            }
          };

          const liveDiag = getContextAwareDiagnostic();
          const isModal = tutorialLayout === "modal";

          const panelBody = (
            <section
              aria-label="Khandha Loop 5-Stage Dhamma Tutorial"
              onClick={(e) => e.stopPropagation()}
              className={
                isModal
                  ? "w-full max-w-5xl bg-slate-950 border border-amber-500/50 rounded-xl p-5 space-y-4 shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
                  : "pointer-events-auto w-full max-w-md h-full bg-slate-950/95 backdrop-blur-md border border-amber-500/50 rounded-xl p-4 space-y-4 shadow-2xl overflow-y-auto flex flex-col"
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-amber-200 truncate">
                      Dhamma &amp; Lineage Tutorial {isModal ? "Overlay" : "Side-Panel"}
                    </h4>
                    <p className="text-[11px] text-slate-400 truncate">
                      {tutStage.lineageRecordRef}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setTutorialLayout((prev) =>
                        prev === "sidepanel" ? "modal" : "sidepanel"
                      )
                    }
                    className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
                    title={
                      isModal
                        ? "Dock as non-blocking Side-Panel"
                        : "Expand to full Modal Overlay"
                    }
                    aria-label={
                      isModal
                        ? "Dock Tutorial as Side-Panel"
                        : "Expand Tutorial to Modal"
                    }
                  >
                    {isModal ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsTutorialOpen(false)}
                    aria-label="Close Tutorial"
                    className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Navigation & Live-Sync Controls */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextFollow = !followLiveStage;
                    setFollowLiveStage(nextFollow);
                    if (nextFollow) {
                      setTutorialStageId(loopState.currentStage);
                    }
                  }}
                  className={`px-2.5 py-1 rounded border cursor-pointer text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                    followLiveStage
                      ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50"
                      : "bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-500/40"
                  }`}
                  title="Auto-sync tutorial explanation with the live timeline stage"
                >
                  {followLiveStage ? "Following Live Stage" : "Manual Browse (Sync Live)"}
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const prev = (tutIdx - 1 + KHANDHA_STAGES.length) % KHANDHA_STAGES.length;
                      setFollowLiveStage(false);
                      setTutorialStageId(KHANDHA_STAGES[prev].id);
                    }}
                    className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer text-[11px] whitespace-nowrap shrink-0"
                  >
                    Prev Topic
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (tutIdx + 1) % KHANDHA_STAGES.length;
                      setFollowLiveStage(false);
                      setTutorialStageId(KHANDHA_STAGES[next].id);
                    }}
                    className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 cursor-pointer text-[11px] whitespace-nowrap shrink-0"
                  >
                    Next Topic
                  </button>
                </div>
              </div>

              {/* Tutorial Stage Selector Pills */}
              <div className="flex flex-wrap gap-1.5">
                {KHANDHA_STAGES.map((stage) => {
                  const isLive = stage.id === loopState.currentStage;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => {
                        setFollowLiveStage(false);
                        setTutorialStageId(stage.id);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                        stage.id === tutStage.id
                          ? "bg-amber-500/20 text-amber-200 border-amber-500/50"
                          : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                      }`}
                    >
                      <span>{stage.title}</span>
                      {isLive && (
                        <span className="text-[9px] uppercase text-cyan-300 font-bold">
                          LIVE
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Selected Stage Dhamma + Lineage + Context-Aware Engineering Breakdown */}
              {(() => {
                const tutDef = lineageDefs[tutStage.id];

                const handleAppendNote = () => {
                  const trimmed = lineageNoteDraft.trim();
                  if (!trimmed) {
                    toast.warning("Enter a Dhamma or lineage note to append.");
                    return;
                  }
                  const updated = appendStageLineageNote(loopState, tutStage.id, trimmed);
                  setLoopState(updated);
                  setLineageNoteDraft("");
                  toast.success(`Appended Lineage Note to ${tutStage.title}`, {
                    description: "Persisted to localStorage (ADD MORE, NEVER ERASE).",
                  });
                };

                return (
                  <div
                    className={`grid gap-3 ${
                      isModal ? "grid-cols-1 lg:grid-cols-12" : "grid-cols-1"
                    }`}
                  >
                    <div
                      className={`${
                        isModal ? "lg:col-span-7" : ""
                      } bg-slate-900 border border-slate-800 rounded-lg p-3.5 space-y-2.5`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-100 flex items-center gap-2">
                          <TutIcon className="w-4 h-4 text-amber-400 shrink-0" />
                          {tutStage.title} ({tutStage.paliTerm})
                        </span>
                        <span className="text-[11px] text-amber-300">
                          {tutDef.thaiKhandha}
                        </span>
                      </div>

                      <div className="p-2.5 rounded bg-slate-950 border border-slate-800 text-amber-200 text-[11px] leading-relaxed">
                        <span className="text-slate-400 block text-[10px] uppercase mb-0.5">
                          Dhamma Anchor (Persistent State)
                        </span>
                        {tutDef.dhammaPrinciple}
                      </div>

                      <div className="p-2.5 rounded bg-slate-950 border border-amber-500/25 text-slate-200 text-[11px] leading-relaxed">
                        <span className="text-amber-400 block text-[10px] uppercase mb-0.5">
                          Lineage Anchor (ANOTHER LIFE · {tutDef.lineageRecordRef})
                        </span>
                        {tutDef.lineageAnchor}
                      </div>

                      <div className="p-2.5 rounded bg-slate-950 border border-emerald-500/20 text-slate-200 text-[11px] leading-relaxed">
                        <span className="text-emerald-400 block text-[10px] uppercase mb-0.5">
                          Four Elements Metaphor (FOUR_ELEMENTS_EQ)
                        </span>
                        {tutDef.fourElementsMetaphor}
                      </div>

                      <div className="p-2.5 rounded bg-slate-950 border border-cyan-500/20 text-slate-200 text-[11px] leading-relaxed">
                        <span className="text-cyan-400 block text-[10px] uppercase mb-0.5">
                          Satchadhamma &amp; Lifecycle Alignment
                        </span>
                        {tutDef.satchadhammaPrinciple}
                      </div>

                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {tutDef.dhammaContext}
                      </p>

                      {tutDef.customNotes.length > 0 && (
                        <div className="p-2 rounded bg-slate-950 border border-slate-800 space-y-1">
                          <span className="text-[10px] uppercase text-cyan-300 font-semibold block">
                            Appended Lineage Notes ({tutDef.customNotes.length})
                          </span>
                          <ul className="list-disc list-inside text-[11px] text-slate-300 space-y-0.5">
                            {tutDef.customNotes.map((note, nIdx) => (
                              <li key={`${tutStage.id}-note-${nIdx}`}>{note}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flex gap-1.5 pt-1">
                        <input
                          type="text"
                          value={lineageNoteDraft}
                          onChange={(e) => setLineageNoteDraft(e.target.value)}
                          placeholder={`Append persistent note to ${tutStage.id}...`}
                          className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100 focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          onClick={handleAppendNote}
                          className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-semibold text-[10px] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Append
                        </button>
                      </div>
                    </div>

                    <div
                      className={`${
                        isModal ? "lg:col-span-5" : ""
                      } bg-slate-900 border border-slate-800 rounded-lg p-3.5 flex flex-col justify-between gap-3`}
                    >
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <div className="text-[10px] uppercase tracking-wider text-cyan-400 font-semibold">
                            Engineering Role · {tutStage.ruleTag}
                          </div>
                          <p className="text-[11px] text-slate-300 leading-relaxed">
                            {tutDef.engineeringSignificance}
                          </p>
                        </div>

                        <div className={`p-2.5 rounded border text-[11px] space-y-1 tabular-nums ${liveDiag.tone}`}>
                          <div className="flex items-center justify-between gap-2 font-semibold text-[10px] uppercase tracking-wider">
                            <span>Live Runtime Context</span>
                            <span>{liveDiag.badge}</span>
                          </div>
                          <p className="leading-relaxed text-slate-200">{liveDiag.detail}</p>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-800 space-y-2">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>
                            Live Stage: <strong className="text-cyan-300">{loopState.currentStage}</strong>
                            {isViewingLiveStage ? " (Synced)" : ""}
                          </span>
                          <span className="tabular-nums">Cycle #{loopState.cycleCount}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleStep}
                            className="flex-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 cursor-pointer text-[11px] font-semibold whitespace-nowrap flex items-center justify-center gap-1"
                          >
                            <ArrowRight className="w-3.5 h-3.5 text-cyan-400" /> Step Live Loop
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectStage(tutStage.id)}
                            className="flex-1 px-2.5 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 cursor-pointer text-[11px] font-semibold whitespace-nowrap text-center"
                          >
                            Apply {tutStage.id}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Core 3 Dhamma Invariants Strip */}
              <div
                className={`grid gap-2 text-[11px] text-slate-400 pt-2 border-t border-slate-800 ${
                  isModal ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1"
                }`}
              >
                <div>
                  <strong className="text-slate-200">1. Stateless Void:</strong>{" "}
                  สิ่งที่ถูกรู้ย่อมดับไป ไร้ตัวกู ไร้ที่ตั้งรองรับ
                </div>
                <div>
                  <strong className="text-slate-200">2. Peace Brake:</strong>{" "}
                  โกธัง ฆัตวา สุขัง เสติ (ฆ่าความโกรธได้ ย่อมอยู่เป็นสุข)
                </div>
                <div>
                  <strong className="text-slate-200">3. Immutable Karma:</strong>{" "}
                  Add More, Never Erase (Append-Only Audit Trail)
                </div>
              </div>
            </section>
          );

          const overlayNode = isModal ? (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Khandha Loop 5-Stage Dhamma Tutorial Overlay"
              onClick={() => setIsTutorialOpen(false)}
              className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto font-mono text-xs"
            >
              {panelBody}
            </div>
          ) : (
            <aside
              role="complementary"
              aria-label="Khandha Loop 5-Stage Dhamma Tutorial Side-Panel"
              className="pointer-events-none fixed top-16 right-4 bottom-4 left-4 sm:left-auto sm:w-[430px] z-[70] flex justify-end font-mono text-xs"
            >
              {panelBody}
            </aside>
          );

          return typeof document !== "undefined"
            ? createPortal(overlayNode, document.body)
            : overlayNode;
        })()}

        {/* Timeline Progress Bar */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400 uppercase tracking-wider font-semibold">
              Lifecycle Timeline Progress (Click any stage node to transition)
            </span>
            <span className="text-cyan-300 font-bold tabular-nums">
              {progressPct}% · Stage {activeStageMeta.index} of {KHANDHA_STAGES.length}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="5-stage Khandha lifecycle progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            className="relative pt-2 pb-1"
          >
            {/* Background & Active Fill Track */}
            <div className="absolute top-[22px] left-[8%] right-[8%] h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  liveEval.failClosed && loopState.currentStage === "WISDOM"
                    ? "bg-red-500"
                    : "bg-cyan-500"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* 5 Clickable Timeline Nodes with Floating Tooltip State */}
            <div className="relative grid grid-cols-5 gap-2">
              {KHANDHA_STAGES.map((stage, idx) => {
                const Icon = STAGE_ICONS[stage.id];
                const isCurrent = idx === activeIndex;
                const isCompleted = idx < activeIndex;
                const isBrakeAtWisdom =
                  isCurrent && stage.id === "WISDOM" && liveEval.failClosed;

                return (
                  <div
                    key={stage.id}
                    onMouseEnter={(e) =>
                      handleStageHoverEnter("timeline", stage.id, e.currentTarget)
                    }
                    onMouseLeave={() => handleStageHoverLeave("timeline", stage.id)}
                    className="relative flex flex-col items-center"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectStage(stage.id)}
                      onFocus={(e) =>
                        handleStageHoverEnter("timeline", stage.id, e.currentTarget)
                      }
                      onBlur={() => handleStageHoverLeave("timeline", stage.id)}
                      aria-current={isCurrent ? "step" : undefined}
                      className="group flex flex-col items-center gap-1.5 text-center cursor-pointer focus:outline-none"
                    >
                      <span
                        className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition ${
                          isBrakeAtWisdom
                            ? "bg-red-950 border-red-500 text-red-300 shadow-lg shadow-red-500/25"
                            : isCurrent
                              ? "bg-cyan-950 border-cyan-400 text-cyan-200 shadow-lg shadow-cyan-500/25 scale-105"
                              : isCompleted
                                ? "bg-emerald-950 border-emerald-500 text-emerald-300"
                                : "bg-slate-900 border-slate-700 text-slate-400 group-hover:border-slate-500"
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Icon className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-semibold transition whitespace-nowrap ${
                          isBrakeAtWisdom
                            ? "text-red-300"
                            : isCurrent
                              ? "text-cyan-300"
                              : isCompleted
                                ? "text-emerald-300"
                                : "text-slate-400 group-hover:text-slate-200"
                        }`}
                      >
                        {stage.title}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 5-Stage Interactive Stage Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {KHANDHA_STAGES.map((stage, idx) => {
            const Icon = STAGE_ICONS[stage.id];
            const isCurrent = loopState.currentStage === stage.id;
            const isCompleted = idx < activeIndex;
            const isBrakeAtWisdom = isCurrent && stage.id === "WISDOM" && liveEval.failClosed;
            const isPinnedCardTooltip = activeTooltipStageId === stage.id;
            const isHoveredCard =
              floatingTooltip?.surface === "card" &&
              floatingTooltip.stageId === stage.id;
            const isTutorialFocused =
              (isTutorialOpen && tutorialStageId === stage.id) ||
              isPinnedCardTooltip ||
              isHoveredCard;

            return (
              <div
                key={stage.id}
                onMouseEnter={(e) =>
                  handleStageHoverEnter("card", stage.id, e.currentTarget)
                }
                onMouseLeave={() => handleStageHoverLeave("card", stage.id)}
                className={`relative p-3 rounded-lg border transition flex flex-col justify-between gap-2 ${
                  isBrakeAtWisdom
                    ? "bg-red-950/40 border-red-500/70 text-red-100"
                    : isCurrent
                      ? "bg-cyan-950/30 border-cyan-500/60 text-slate-100"
                      : isCompleted
                        ? "bg-emerald-950/20 border-emerald-500/30 text-slate-200 hover:border-emerald-500/50"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 w-full">
                  <button
                    type="button"
                    onClick={() => handleSelectStage(stage.id)}
                    onFocus={(e) =>
                      handleStageHoverEnter("card", stage.id, e.currentTarget)
                    }
                    onBlur={() => handleStageHoverLeave("card", stage.id)}
                    className="font-semibold text-xs flex items-center gap-1.5 text-left cursor-pointer hover:underline truncate"
                    title={`Transition manually to ${stage.title}`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isBrakeAtWisdom
                          ? "text-red-400"
                          : isCurrent
                            ? "text-cyan-400"
                            : isCompleted
                              ? "text-emerald-400"
                              : "text-slate-500"
                      }`}
                    />
                    <span className="truncate">{stage.title}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveTooltipStageId((prev) =>
                        prev === stage.id ? null : stage.id
                      )
                    }
                    aria-expanded={isPinnedCardTooltip}
                    aria-label={`Pin Dhamma lineage tooltip for ${stage.title}`}
                    title={`Hover or click for ${stage.title} Dhamma lineage tooltip`}
                    className={`p-1 rounded transition cursor-pointer shrink-0 ${
                      isTutorialFocused
                        ? "bg-amber-500/25 text-amber-300"
                        : "text-slate-500 hover:text-amber-300 hover:bg-slate-800"
                    }`}
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectStage(stage.id)}
                  className="w-full text-left cursor-pointer"
                >
                  <div className="text-[11px] text-slate-300">{stage.paliTerm}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                    {stage.ruleTag}
                  </div>
                </button>

                {isPinnedCardTooltip && (
                  <div
                    role="tooltip"
                    className="mt-1 p-2.5 rounded-lg bg-slate-900 border border-amber-500/50 shadow-xl text-[11px] z-20"
                  >
                    {renderInteractiveTooltipContent(stage, isCurrent, () =>
                      setActiveTooltipStageId(null)
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Temporary Floating Tooltip Portal Overlay */}
        {floatingTooltip &&
          !(
            floatingTooltip.surface === "card" &&
            activeTooltipStageId === floatingTooltip.stageId
          ) &&
          (() => {
            const targetStage =
              KHANDHA_STAGES.find((s) => s.id === floatingTooltip.stageId) ??
              KHANDHA_STAGES[0];
            const isTargetCurrent = loopState.currentStage === targetStage.id;
            return (
              <KhandhaFloatingTooltipOverlay
                floatingTooltip={floatingTooltip}
                isCurrent={isTargetCurrent}
                onMouseEnter={clearHoverTimer}
                onMouseLeave={() =>
                  handleStageHoverLeave(
                    floatingTooltip.surface,
                    floatingTooltip.stageId
                  )
                }
              >
                {renderInteractiveTooltipContent(targetStage, isTargetCurrent, () =>
                  setFloatingTooltip(null)
                )}
              </KhandhaFloatingTooltipOverlay>
            );
          })()}

        {/* Active Stage Description & Guardrail Alert Banner */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-cyan-300">
              Active Stage: {activeStageMeta.title} ({activeStageMeta.paliTerm})
            </span>
            <span className="text-[11px] text-slate-400">
              Invariant: {activeStageMeta.ruleTag}
            </span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {activeStageMeta.description}
          </p>

          {liveEval.failClosed && (
            <div className="mt-2 p-2.5 rounded-lg bg-red-950/40 border border-red-500/40 text-red-200 space-y-1">
              <div className="font-semibold flex items-center gap-1.5 text-[11px]">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                WISDOM Self-Knowledge Brake Active — Action Execution Halted
              </div>
              <ul className="list-disc list-inside text-[11px] text-red-300 space-y-0.5">
                {liveEval.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Homeostasis Parameters & Presets */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
              Homeostasis &amp; Clinical Safety Gate Parameters (Simulation)
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handlePreset("nominal")}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 cursor-pointer text-[11px] whitespace-nowrap shrink-0"
              >
                Nominal
              </button>
              <button
                type="button"
                onClick={() => handlePreset("thermal")}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 cursor-pointer text-[11px] whitespace-nowrap shrink-0"
              >
                Thermal Fault (&gt;40°C)
              </button>
              <button
                type="button"
                onClick={() => handlePreset("renal")}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-rose-300 border border-slate-700 cursor-pointer text-[11px] whitespace-nowrap shrink-0"
              >
                Renal Brake (eGFR&lt;30)
              </button>
              <button
                type="button"
                onClick={() => handlePreset("clsi")}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-purple-300 border border-slate-700 cursor-pointer text-[11px] whitespace-nowrap shrink-0"
              >
                CLSI Crit (500 mg/dL)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <label className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1 block">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Thermometer className="w-3.5 h-3.5 text-amber-400" /> Temp [35..40 °C]
              </span>
              <input
                type="number"
                step="0.1"
                value={telemetry.tempC}
                onChange={(e) =>
                  setTelemetry({ ...telemetry, tempC: Number(e.target.value) })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 text-xs focus:outline-none focus:border-cyan-500"
              />
            </label>

            <label className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1 block">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-cyan-400" /> eGFR [≥30 mL/min]
              </span>
              <input
                type="number"
                step="1"
                value={telemetry.egfrMlMin}
                onChange={(e) =>
                  setTelemetry({ ...telemetry, egfrMlMin: Number(e.target.value) })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 text-xs focus:outline-none focus:border-cyan-500"
              />
            </label>

            <label className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1 block">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-emerald-400" /> Lyapunov V̇(x) [&lt;0]
              </span>
              <input
                type="number"
                step="0.05"
                value={telemetry.lyapunovDot}
                onChange={(e) =>
                  setTelemetry({ ...telemetry, lyapunovDot: Number(e.target.value) })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 text-xs focus:outline-none focus:border-cyan-500"
              />
            </label>

            <label className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1 block">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Database className="w-3.5 h-3.5 text-purple-400" /> Glucose [41..449]
              </span>
              <input
                type="number"
                step="5"
                value={telemetry.glucoseMgDl}
                onChange={(e) =>
                  setTelemetry({ ...telemetry, glucoseMgDl: Number(e.target.value) })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 text-xs focus:outline-none focus:border-cyan-500"
              />
            </label>
          </div>
        </div>

        {/* Working Buffer (Stateless Void) vs. Append-Only Ledger */}
        {!compact && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-semibold text-slate-200">
                  Working Buffer (Stateless Void)
                </span>
                <span className="text-[11px] text-slate-400">
                  {loopState.workingBuffer ? "HELD (100%)" : "VOID / EMPTY"}
                </span>
              </div>

              {loopState.workingBuffer ? (
                <div className="space-y-1.5 text-[11px] text-slate-300 tabular-nums">
                  <div>
                    Stimulus:{" "}
                    <span className="text-cyan-300">
                      {loopState.workingBuffer.stimulusLabel}
                    </span>
                  </div>
                  <div>Captured: {loopState.workingBuffer.capturedAt}</div>
                  <div>
                    Temp: {loopState.workingBuffer.telemetry.tempC.toFixed(1)} °C · eGFR:{" "}
                    {loopState.workingBuffer.telemetry.egfrMlMin.toFixed(0)} · V̇(x):{" "}
                    {loopState.workingBuffer.telemetry.lyapunovDot.toFixed(2)}
                  </div>
                </div>
              ) : (
                <div className="py-4 text-center text-slate-500 text-[11px] flex flex-col items-center gap-1.5">
                  <RotateCcw className="w-4 h-4 text-slate-600" />
                  <span>
                    Transient buffer cleared on LEARNING flush — ready for next stimulus without attachment.
                  </span>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-semibold text-slate-200">
                  Append-Only Transition Ledger ({loopState.ledger.length} entries)
                </span>
                <span className="text-[11px] text-slate-400">Add More, Never Erase</span>
              </div>

              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1 tabular-nums">
                {loopState.ledger.slice(0, 12).map((item) => (
                  <div
                    key={item.seq}
                    className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-[11px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-slate-500">#{item.seq}</span>
                      <span className="text-cyan-300 font-semibold">
                        {item.fromStage} → {item.toStage}
                      </span>
                      <span
                        className={
                          item.outcome === "BRAKE_FAIL_CLOSED"
                            ? "text-red-400"
                            : item.outcome === "VOID_FLUSH"
                              ? "text-purple-300"
                              : "text-emerald-400"
                        }
                      >
                        {item.outcome}
                      </span>
                    </div>
                    <span className="text-slate-500 truncate">
                      fnv1a64:{item.digestFnv1a64}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* S_66 Lineage Stub Intake (Records #1..#25) & stubs_1_25.json Exporter */}
        {!compact && (() => {
          const filledStubCount = Array.from({ length: 25 }, (_, i) => i + 1).filter(
            (idx) => stubRecords[idx] && stubRecords[idx] !== STUB_VALUE_S66
          ).length;
          const activeStubValue = stubRecords[selectedStubIdx] ?? STUB_VALUE_S66;
          const isSlotPending = activeStubValue === STUB_VALUE_S66;

          const handleAppendStubText = () => {
            const cleaned = stubDraft.trim();
            if (!cleaned) {
              toast.warning("Enter raw NotebookLM text before appending to a record slot.");
              return;
            }
            setStubRecords((prev) => {
              const existing = prev[selectedStubIdx] ?? STUB_VALUE_S66;
              const nextValue =
                existing === STUB_VALUE_S66 ? cleaned : `${existing}\n${cleaned}`;
              return { ...prev, [selectedStubIdx]: nextValue };
            });
            setStubDraft("");
            toast.success(`Appended to Record #${selectedStubIdx} (ADD_MORE_NEVER_ERASE)`, {
              description: "Canonical SHA-256 and localStorage snapshot updated.",
            });
          };

          const handleCopyStubsJson = async () => {
            try {
              const jsonText = await exportStubsToJsonString({
                records: stubRecords,
                includeMetadata: includeStubMetadata,
              });
              await navigator.clipboard.writeText(jsonText);
              toast.success("Copied stubs_1_25.json to clipboard", {
                description: `SHA-256: ${stubSha256.slice(0, 16)}...`,
              });
            } catch {
              toast.error("Unable to copy JSON to clipboard.");
            }
          };

          const handleDownloadStubsJson = async () => {
            const jsonText = await exportStubsToJsonString({
              records: stubRecords,
              includeMetadata: includeStubMetadata,
            });
            const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = "stubs_1_25.json";
            document.body.appendChild(anchor);
            anchor.click();
            document.body.removeChild(anchor);
            URL.revokeObjectURL(url);
            toast.success("Downloaded stubs_1_25.json", {
              description: `${25 - filledStubCount} stub / ${filledStubCount} hydrated · Policy ADD_MORE_NEVER_ERASE`,
            });
          };

          return (
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileJson className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="font-semibold text-slate-100">
                      S_66 Lineage Stub Registry (Records #1–#25)
                    </span>
                    <span className="text-[11px] text-amber-300 tabular-nums">
                      {filledStubCount}/25 Hydrated · {25 - filledStubCount} Pending
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {LITERARY_SOURCE_TITLE} · Policy: ADD_MORE_NEVER_ERASE · SHA-256: {stubSha256}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeStubMetadata}
                      onChange={(e) => setIncludeStubMetadata(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-0"
                    />
                    Include S_66 Metadata
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyStubsJson}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5 text-cyan-400" /> Copy JSON
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadStubsJson}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" /> Export stubs_1_25.json
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-5 space-y-2">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Select Record Slot (#1..#25)
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 tabular-nums">
                    {Array.from({ length: 25 }, (_, i) => i + 1).map((idx) => {
                      const hydrated =
                        stubRecords[idx] && stubRecords[idx] !== STUB_VALUE_S66;
                      const selected = idx === selectedStubIdx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedStubIdx(idx)}
                          className={`py-1 px-1.5 rounded text-[11px] font-semibold border transition cursor-pointer ${
                            selected
                              ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/60"
                              : hydrated
                                ? "bg-emerald-950/30 text-emerald-300 border-emerald-500/40"
                                : "bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-600"
                          }`}
                        >
                          #{idx}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-200">
                      Record #{selectedStubIdx} Current Value
                    </span>
                    <span
                      className={
                        isSlotPending ? "text-amber-300" : "text-emerald-300"
                      }
                    >
                      {isSlotPending ? STUB_VALUE_S66 : "HYDRATED (LOCAL)"}
                    </span>
                  </div>

                  <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[11px] text-slate-300 whitespace-pre-wrap max-h-20 overflow-y-auto">
                    {activeStubValue}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={stubDraft}
                      onChange={(e) => setStubDraft(e.target.value)}
                      placeholder={`Paste NotebookLM raw text to append to Record #${selectedStubIdx}...`}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 text-[11px] focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={handleAppendStubText}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-semibold transition cursor-pointer whitespace-nowrap shrink-0 text-[11px]"
                    >
                      Append Record #{selectedStubIdx}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
