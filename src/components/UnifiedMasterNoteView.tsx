import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Brain,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileAudio,
  FlaskConical,
  GitPullRequest,
  Globe2,
  Lock,
  Music,
  Play,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Square,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import {
  appendModule42LedgerEntry,
  DEFAULT_SEED_SPECIMEN_EVENTS,
  evaluatePostExamRelease,
  evaluatePreExaminationQuality,
  HilGrade,
  ISO_STANDARD_BOUNDARY_NOTICES,
  ISO_STANDARDS_ALIGNMENT,
  loadModule42Ledger,
  MINANTA_CLINIC_TARGET,
  MODULE_42_SAFETY_GATES,
  MODULE_42_SPEC,
  Module42ExportSummary,
  Module42LedgerEntry,
  runAllModule42SelfTests,
  saveModule42Ledger,
  summarizeModule42ForExport,
  validateSpecimenLifecycleSequence,
  verifyModule42Ledger,
} from "../utils/module42MedicalLabEngine";
import {
  buildOriginalFullSongEvents,
  clampBpm,
  clampMasterVolume,
  computeSongDurationSeconds,
  encodeSongToMidiBytes,
  loadMusicExports,
  MUSIC_ENGINE_SPEC,
  MusicExportRecord,
  MusicExportSummary,
  MultiTrackSongPlayer,
  renderSongToWavBytes,
  runAllMusicEngineSelfTests,
  saveMusicExports,
  TOTAL_SONG_BEATS,
  TrackKind,
} from "../utils/multiTrackMusicEngine";
import { sha256Hex } from "../utils/arayaTimeCell";
import {
  appendUnifiedNoteEntry,
  ECOSYSTEM_CONNECTORS,
  EVIDENCE_POLICY_RULES,
  GITHUB_ACCOUNT_ARCHITECTURE,
  INTEGRATION_POLICY_RULES,
  loadUnifiedNoteLedger,
  RESEARCH_PIPELINE_STEPS,
  runAllUnifiedNoteSelfTests,
  saveUnifiedNoteLedger,
  summarizeUnifiedNoteForExport,
  UNIFIED_MASTER_GOVERNANCE,
  UnifiedMasterNoteSummary,
  UnifiedNoteEntry,
  verifyUnifiedNoteLedger,
} from "../utils/unifiedMasterNoteRegistry";

interface UnifiedMasterNoteViewProps {
  onModule42SummaryChange?: (summary: Module42ExportSummary) => void;
  onMusicSummaryChange?: (summary: MusicExportSummary) => void;
  onUnifiedSummaryChange?: (summary: UnifiedMasterNoteSummary) => void;
  onEmitModule42Frame?: (ledger: Module42LedgerEntry[]) => void;
  onEmitMusicFrame?: (bpm: number, masterVolume: number, exportsCount: number) => void;
  onEmitUnifiedFrame?: (ledger: UnifiedNoteEntry[]) => void;
  onTriggerKhandhaIntake?: (label: string, entriesCount: number) => void;
}

type SubTab = "lab_42" | "music_engine" | "ecosystem_github" | "research_ledger";

export const UnifiedMasterNoteView: React.FC<UnifiedMasterNoteViewProps> = ({
  onModule42SummaryChange,
  onMusicSummaryChange,
  onUnifiedSummaryChange,
  onEmitModule42Frame,
  onEmitMusicFrame,
  onEmitUnifiedFrame,
  onTriggerKhandhaIntake,
}) => {
  const [subTab, setSubTab] = useState<SubTab>("lab_42");

  // ---------- MODULE 42 STATE ----------
  const [labLedger, setLabLedger] = useState<Module42LedgerEntry[]>(() =>
    loadModule42Ledger()
  );
  const [hemolysis, setHemolysis] = useState<HilGrade>(0);
  const [icterus, setIcterus] = useState<HilGrade>(0);
  const [lipemia, setLipemia] = useState<HilGrade>(0);
  const [volumeMl, setVolumeMl] = useState<number>(3.5);
  const [tubeType, setTubeType] = useState<string>("EDTA_LAVENDER");
  const [clotDetected, setClotDetected] = useState<boolean>(false);
  const [transportTempC, setTransportTempC] = useState<number>(21.5);
  const [elapsedMinutes, setElapsedMinutes] = useState<number>(24);
  const [iqcPassed, setIqcPassed] = useState<boolean>(true);
  const [eqaPassed, setEqaPassed] = useState<boolean>(true);
  const [isCritical, setIsCritical] = useState<boolean>(false);
  const [criticalRecipient, setCriticalRecipient] = useState<string>("");
  const [reviewerId, setReviewerId] = useState<string>("SIM_PATHOLOGIST_01");
  const [correctionText, setCorrectionText] = useState<string>(
    "Append-only technical note: verified synthetic specimen temperature log."
  );

  // ---------- ONE-PLAY MUSIC ENGINE STATE ----------
  const playerRef = useRef<MultiTrackSongPlayer | null>(null);
  const [bpm, setBpm] = useState<number>(MUSIC_ENGINE_SPEC.defaultBpm);
  const [masterVolume, setMasterVolume] = useState<number>(
    MUSIC_ENGINE_SPEC.defaultMasterVolume
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playProgress, setPlayProgress] = useState<number>(0);
  const [currentBeat, setCurrentBeat] = useState<number>(0);
  const [mutedTracks, setMutedTracks] = useState<Record<TrackKind, boolean>>({
    MELODY: false,
    BASS: false,
    DRUMS: false,
    HARMONY: false,
  });
  const [musicExports, setMusicExports] = useState<MusicExportRecord[]>(() =>
    loadMusicExports()
  );

  // ---------- UNIFIED MASTER NOTE LEDGER STATE ----------
  const [unifiedLedger, setUnifiedLedger] = useState<UnifiedNoteEntry[]>(() =>
    loadUnifiedNoteLedger()
  );
  const [noteKey, setNoteKey] = useState<string>("RESEARCH_STEP_03_REVIEW");
  const [noteStatement, setNoteStatement] = useState<string>(
    "Verified ISO 15189:2022 Clause 7.2 mapping & PR_13 link in simulation scope."
  );
  const [noteRisk, setNoteRisk] = useState<string>(
    "181 repositories require live account reconciliation before any merge."
  );

  // ---------- COMBINED SELF-TEST STATE ----------
  const [selfTestResults, setSelfTestResults] = useState<{
    lab: ReturnType<typeof runAllModule42SelfTests>;
    music: ReturnType<typeof runAllMusicEngineSelfTests>;
    unified: ReturnType<typeof runAllUnifiedNoteSelfTests>;
  } | null>(null);

  useEffect(() => {
    return () => {
      playerRef.current?.stop();
    };
  }, []);

  const lifecycleCheck = useMemo(
    () => validateSpecimenLifecycleSequence(DEFAULT_SEED_SPECIMEN_EVENTS),
    []
  );

  const preExamEval = useMemo(
    () =>
      evaluatePreExaminationQuality({
        specimenId: "SYNTH-SPEC-0001",
        hemolysis,
        icterus,
        lipemia,
        volumeMl,
        minRequiredVolumeMl: 2.0,
        tubeType,
        expectedTubeType: "EDTA_LAVENDER",
        anticoagulant: "K2-EDTA",
        clotDetected,
        transportTempC,
        tempRangeC: { min: 15, max: 25 },
        elapsedMinutes,
        maxStabilityMinutes: 120,
        syntheticData: true,
      }),
    [hemolysis, icterus, lipemia, volumeMl, tubeType, clotDetected, transportTempC, elapsedMinutes]
  );

  const postExamEval = useMemo(
    () =>
      evaluatePostExamRelease({
        specimenId: "SYNTH-SPEC-0001",
        analyteCode: "CBC_HGB",
        numericValue: 13.8,
        unit: "g/dL",
        isCriticalResult: isCritical,
        criticalNotifiedTo: criticalRecipient || null,
        authorizedReviewerId: reviewerId || null,
        preExam: preExamEval,
        qc: {
          methodValidated: true,
          iqcPassed,
          eqaPassed,
          calibrated: true,
          measurementUncertaintyPercent: 1.4,
          reagentLotId: "SIM-LOT-2026-Q4",
          equipmentId: "MINANTA-SIM-LAB-01",
        },
        productionAuthorized: false,
      }),
    [preExamEval, iqcPassed, eqaPassed, isCritical, criticalRecipient, reviewerId]
  );

  const labVerify = useMemo(() => verifyModule42Ledger(labLedger), [labLedger]);
  const unifiedVerify = useMemo(
    () => verifyUnifiedNoteLedger(unifiedLedger),
    [unifiedLedger]
  );
  const songEvents = useMemo(() => buildOriginalFullSongEvents(), []);
  const songDurationSec = useMemo(() => computeSongDurationSeconds(bpm), [bpm]);

  useEffect(() => {
    saveModule42Ledger(labLedger);
    onModule42SummaryChange?.(summarizeModule42ForExport(labLedger));
  }, [labLedger, onModule42SummaryChange]);

  useEffect(() => {
    saveMusicExports(musicExports);
    const last = musicExports[musicExports.length - 1];
    const mTests = runAllMusicEngineSelfTests();
    onMusicSummaryChange?.({
      module: MUSIC_ENGINE_SPEC.module,
      title: MUSIC_ENGINE_SPEC.title,
      onePlay: true,
      bpm,
      masterVolume,
      eventsCount: songEvents.length,
      tracksEnabled: (["MELODY", "BASS", "DRUMS", "HARMONY"] as TrackKind[]).filter(
        (t) => !mutedTracks[t]
      ),
      midiVerified: mTests.checks.find((c) => c.id === "MUS_02_MIDI_EXPORT")?.passed ?? false,
      wavVerified: mTests.checks.find((c) => c.id === "MUS_03_WAV_EXPORT")?.passed ?? false,
      exportsCount: musicExports.length,
      lastSha256: last?.sha256 ?? "NONE",
    });
  }, [musicExports, bpm, masterVolume, mutedTracks, songEvents.length, onMusicSummaryChange]);

  useEffect(() => {
    saveUnifiedNoteLedger(unifiedLedger);
    onUnifiedSummaryChange?.(summarizeUnifiedNoteForExport(unifiedLedger));
  }, [unifiedLedger, onUnifiedSummaryChange]);

  const handleAppendCorrection = () => {
    try {
      const target = labLedger[0];
      if (!target) return;
      const next = appendModule42LedgerEntry(labLedger, {
        recordKind: "IMMUTABLE_CORRECTION",
        specimenId: "SYNTH-SPEC-0001",
        supersedesEntryId: target.entryId,
        summary: correctionText,
        actorId: reviewerId || "SIM_OPERATOR",
      });
      setLabLedger(next);
      toast.success("Immutable correction appended", {
        description: `Preserved ${target.entryId} untouched; added seq #${next.length}.`,
      });
    } catch (error) {
      toast.error("Correction failed", {
        description: error instanceof Error ? error.message : String(error),
      });
    }
  };

  const handleOnePlayStart = async () => {
    try {
      if (!playerRef.current) {
        playerRef.current = new MultiTrackSongPlayer();
      }
      setIsPlaying(true);
      setPlayProgress(0);
      setCurrentBeat(0);
      await playerRef.current.play(
        { bpm, masterVolume, mutedTracks },
        (pct, beat) => {
          setPlayProgress(pct);
          setCurrentBeat(beat);
        },
        () => {
          setIsPlaying(false);
          setPlayProgress(1);
          setCurrentBeat(TOTAL_SONG_BEATS);
        }
      );
      toast.success("One-Play Full Song started", {
        description: `${bpm} BPM | 4 tracks active (${songDurationSec.toFixed(1)}s)`,
      });
    } catch (error) {
      setIsPlaying(false);
      toast.error("Audio playback unavailable", {
        description: error instanceof Error ? error.message : String(error),
      });
    }
  };

  const handleStopMusic = () => {
    playerRef.current?.stop();
    setIsPlaying(false);
  };

  const handleVolumeChange = (nextVol: number) => {
    const clamped = clampMasterVolume(nextVol);
    setMasterVolume(clamped);
    playerRef.current?.setMasterVolume(clamped);
  };

  const triggerDownload = (bytes: Uint8Array, filename: string, mime: string) => {
    const blob = new Blob([new Uint8Array(bytes)], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportMidi = () => {
    const midiBytes = encodeSongToMidiBytes({ bpm, masterVolume, mutedTracks });
    const digest = sha256Hex(Array.from(midiBytes.slice(0, 512)).join(","));
    triggerDownload(midiBytes, `ns-tc-000001-song-${bpm}bpm.mid`, "audio/midi");
    setMusicExports((prev) => [
      ...prev,
      {
        seq: prev.length + 1,
        format: "MIDI",
        bpm,
        masterVolume,
        byteLength: midiBytes.byteLength,
        sha256: digest,
        recordedAtUtc: new Date().toISOString(),
      },
    ]);
    toast.success("MIDI file exported", {
      description: `SMF Format 1 (${midiBytes.byteLength} bytes, ${bpm} BPM)`,
    });
  };

  const handleExportWav = () => {
    const wavBytes = renderSongToWavBytes({ bpm, masterVolume, mutedTracks }, 22050);
    const digest = sha256Hex(
      `${wavBytes.byteLength}:${wavBytes[44]}:${wavBytes[wavBytes.byteLength - 1]}`
    );
    triggerDownload(wavBytes, `ns-tc-000001-song-${bpm}bpm.wav`, "audio/wav");
    setMusicExports((prev) => [
      ...prev,
      {
        seq: prev.length + 1,
        format: "WAV",
        bpm,
        masterVolume,
        byteLength: wavBytes.byteLength,
        sha256: digest,
        recordedAtUtc: new Date().toISOString(),
      },
    ]);
    toast.success("WAV file exported", {
      description: `16-bit PCM WAV (${(wavBytes.byteLength / 1024).toFixed(1)} KB, ${bpm} BPM)`,
    });
  };

  const handleAppendUnifiedNote = () => {
    const res = appendUnifiedNoteEntry(unifiedLedger, {
      entryKey: noteKey,
      category: "RESEARCH_EVIDENCE",
      factStatus: "VERIFIED_LOCAL_SIMULATION",
      source: "UNIFIED_WORKSPACE_CONSOLE",
      statement: noteStatement,
      unresolvedRisk: noteRisk,
    });
    if (res.duplicateRejected) {
      toast.warning("Duplicate check blocked write", {
        description: res.reason,
      });
      return;
    }
    setUnifiedLedger(res.ledger);
    toast.success("Appended to Unified Master Note", {
      description: `Entry #${res.ledger.length} (${noteKey}) committed.`,
    });
  };

  const handleRunAllSelfTests = () => {
    const lab = runAllModule42SelfTests();
    const music = runAllMusicEngineSelfTests();
    const unified = runAllUnifiedNoteSelfTests();
    setSelfTestResults({ lab, music, unified });
    const passed = lab.passedCount + music.passedCount + unified.passedCount;
    const total = lab.totalChecks + music.totalChecks + unified.totalChecks;
    if (passed === total) {
      toast.success(`All ${passed}/${total} Master Note, Lab 42 & Music tests passed`);
    } else {
      toast.error(`${passed}/${total} tests passed`);
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Top Unified Governance Header */}
      <div className="bg-slate-900 border border-cyan-500/40 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">
                {UNIFIED_MASTER_GOVERNANCE.masterBoard}
              </span>
              <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-bold">
                {UNIFIED_MASTER_GOVERNANCE.mode}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                CLINICAL_VALIDATION={MODULE_42_SPEC.clinicalValidation}
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold">
                PRODUCTION_AUTHORIZATION={MODULE_42_SPEC.productionAuthorization}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-100">
              NS-TC-000001 — One Unified Master Note (Module 42 Medical Lab · One-Play Music · GitHub &amp; Ecosystem)
            </h2>
            <p className="text-slate-400">
              ENGINE={UNIFIED_MASTER_GOVERNANCE.engine} · STORAGE={UNIFIED_MASTER_GOVERNANCE.storage} ·
              VERSION_CONTROL={UNIFIED_MASTER_GOVERNANCE.versionControl} ·
              DUPLICATE_CHECK=TRUE · PATIENT_DATA_ACCESS={MODULE_42_SPEC.patientDataAccess}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunAllSelfTests}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" /> Run 13/13 Self-Tests
            </button>
            <button
              type="button"
              onClick={() => onEmitModule42Frame?.(labLedger)}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-4 h-4" /> Emit Lab 42 S.E.33
            </button>
            <button
              type="button"
              onClick={() =>
                onEmitMusicFrame?.(bpm, masterVolume, musicExports.length)
              }
              className="px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Music className="w-4 h-4" /> Emit Music S.E.33
            </button>
            <button
              type="button"
              onClick={() => onEmitUnifiedFrame?.(unifiedLedger)}
              className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Globe2 className="w-4 h-4" /> Emit Master S.E.33
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  "MODULE_42_AND_UNIFIED_MASTER",
                  labLedger.length + unifiedLedger.length
                )
              }
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-4 h-4" /> Khandha Intake
            </button>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
          {(
            [
              {
                id: "lab_42",
                label: "Module 42: Medical Lab (ISO 15189/17025/20658 & Minanta)",
                icon: <FlaskConical className="w-3.5 h-3.5" />,
              },
              {
                id: "music_engine",
                label: "One-Play Full Song Engine (Play + MIDI + WAV)",
                icon: <Music className="w-3.5 h-3.5" />,
              },
              {
                id: "ecosystem_github",
                label: "16 Connectors & GitHub (181 Repos / PR 08..13)",
                icon: <GitPullRequest className="w-3.5 h-3.5" />,
              },
              {
                id: "research_ledger",
                label: "12-Step Research Pipeline, Unified Ledger & Tests",
                icon: <ShieldCheck className="w-3.5 h-3.5" />,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-2 rounded-lg font-bold flex items-center gap-2 transition cursor-pointer ${
                subTab === tab.id
                  ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/60"
                  : "bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ================= TAB 1: MODULE 42 MEDICAL LAB ================= */}
      {subTab === "lab_42" && (
        <div className="space-y-6">
          {/* Minanta Clinic & Non-Autonomous Boundaries */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900 border border-rose-500/30 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-rose-300 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" />
                  DEPLOYMENT TARGET: {MINANTA_CLINIC_TARGET.deploymentTarget} (
                  {MINANTA_CLINIC_TARGET.deploymentStatus})
                </h3>
                <span className="px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-500/40 text-[10px]">
                  PATIENT_DATA_ACCESS=NOT_CONNECTED
                </span>
              </div>
              <p className="text-slate-400">
                AUTO_DIAGNOSIS=DISABLED · AUTO_TREATMENT=DISABLED · AUTO_RESULT_RELEASE=DISABLED
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-emerald-300 font-bold mb-1">Architecture Purpose</div>
                  <ul className="space-y-0.5 text-slate-300 text-[11px]">
                    {MINANTA_CLINIC_TARGET.purpose.map((p) => (
                      <li key={p}>• {p}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-rose-300 font-bold mb-1">Strict Restrictions</div>
                  <ul className="space-y-0.5 text-slate-300 text-[11px]">
                    {MINANTA_CLINIC_TARGET.restrictions.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* 7 Safety Gates */}
            <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-amber-300 flex items-center gap-2">
                  <Lock className="w-4 h-4" /> MODULE 42 SAFETY GATES (7 GATES)
                </h3>
                <span className="px-2 py-0.5 rounded bg-rose-950 text-rose-200 border border-rose-500/40 text-[10px]">
                  PRODUCTION_DEPLOYMENT=BLOCKED
                </span>
              </div>
              <div className="space-y-1.5">
                {MODULE_42_SAFETY_GATES.map((gate) => (
                  <div
                    key={gate.gateId}
                    className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5"
                  >
                    <div>
                      <span className="font-bold text-slate-200">{gate.gateId}</span>{" "}
                      <span className="text-cyan-300">{gate.name}</span>
                      <div className="text-[10px] text-slate-400">{gate.blockerReason}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        gate.status === "SYNTHETIC_PASS"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : gate.status === "REVIEW_PENDING"
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                            : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                      }`}
                    >
                      {gate.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 1ms Specimen Lifecycle & ISO 15189 Clause 7.2 */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-cyan-300 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                1. Full Specimen Lifecycle (1 ms Target · UTC + Asia/Bangkok · Concurrency Sequence:{" "}
                {lifecycleCheck.valid ? "MONOTONIC_OK" : "FAILED"})
              </h3>
              <span className="text-[11px] text-emerald-300">
                ISO 15189:2022 Clause 7.2.1–7.2.7 | ISO/IEC 17025:2017 | ISO 20658:2023
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {DEFAULT_SEED_SPECIMEN_EVENTS.map((ev) => (
                <div
                  key={ev.eventId}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300">
                      #{ev.sequenceNumber} {ev.stage}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-500/40">
                      Clause {ev.isoClauseRef}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">Specimen: {ev.specimenId} (SYNTHETIC)</div>
                  <div className="text-[11px] text-emerald-300">UTC: {ev.utcTimestampMs}</div>
                  <div className="text-[11px] text-amber-300">BKK: {ev.originalTimestampMs}</div>
                  <div className="text-[10px] text-slate-400">
                    Clock: {ev.clockSource} · {ev.syncEvidence}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div>
                <div className="font-bold text-slate-200 mb-1">ISO 15189:2022 Clause 7.2 Mapping</div>
                <div className="flex flex-wrap gap-1.5">
                  {ISO_STANDARDS_ALIGNMENT[0].clauses.map((c) => (
                    <span
                      key={c.id}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-300"
                    >
                      <strong>{c.id}</strong> {c.title}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="font-bold text-amber-300 mb-1">STANDARD_BOUNDARY (Not Interchangeable)</div>
                <ul className="space-y-0.5 text-[11px] text-slate-400">
                  {ISO_STANDARD_BOUNDARY_NOTICES.map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Interactive Pre-Exam (HIL/Clot/Stability) & Exam/Post-Exam Release Gate */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
              <h3 className="font-bold text-emerald-300 flex items-center gap-2">
                <Activity className="w-4 h-4" />
                2. Interactive Pre-Examination Quality Evaluator (HIL · Volume · Clot · Stability)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { label: "Hemolysis (0-4)", val: hemolysis, set: setHemolysis },
                    { label: "Icterus (0-4)", val: icterus, set: setIcterus },
                    { label: "Lipemia (0-4)", val: lipemia, set: setLipemia },
                  ] as const
                ).map((item) => (
                  <label key={item.label} className="block space-y-1">
                    <span className="text-[11px] text-slate-400">{item.label}</span>
                    <select
                      value={String(item.val)}
                      onChange={(e) => {
                        const v = e.target.value;
                        item.set(v === "UNKNOWN" ? "UNKNOWN" : (Number(v) as HilGrade));
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
                    >
                      <option value="0">0 (None)</option>
                      <option value="1">1 (Mild)</option>
                      <option value="2">2 (Moderate)</option>
                      <option value="3">3 (Severe - Reject)</option>
                      <option value="4">4 (Critical - Reject)</option>
                      <option value="UNKNOWN">UNKNOWN</option>
                    </select>
                  </label>
                ))}
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Volume (mL, min 2.0)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={volumeMl}
                    onChange={(e) => setVolumeMl(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Temp (°C, 15..25)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={transportTempC}
                    onChange={(e) => setTransportTempC(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Elapsed (min, max 120)</span>
                  <input
                    type="number"
                    value={elapsedMinutes}
                    onChange={(e) => setElapsedMinutes(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clotDetected}
                    onChange={(e) => setClotDetected(e.target.checked)}
                  />
                  Clot Detected
                </label>
                <select
                  value={tubeType}
                  onChange={(e) => setTubeType(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
                >
                  <option value="EDTA_LAVENDER">Tube: EDTA_LAVENDER (Expected)</option>
                  <option value="SST_GOLD">Tube: SST_GOLD (Mismatch)</option>
                </select>
              </div>
              <div
                className={`p-3 rounded-lg border ${
                  preExamEval.disposition === "ACCEPTED_SYNTHETIC"
                    ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
                    : "bg-rose-950/40 border-rose-500/40 text-rose-200"
                }`}
              >
                <div className="font-bold">
                  Disposition: {preExamEval.disposition} | Recollection:{" "}
                  {preExamEval.recollectionRecommended ? "REQUIRED" : "NOT_NEEDED"}
                </div>
                {preExamEval.rejectionReasons.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-[11px]">
                    {preExamEval.rejectionReasons.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* 3 & 4. Exam QC & Post-Exam Immutable Release */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
              <h3 className="font-bold text-indigo-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                3 &amp; 4. Examination QC (IQC/EQA/MU) &amp; Immutable Correction Ledger
              </h3>
              <div className="flex flex-wrap gap-4 text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={iqcPassed}
                    onChange={(e) => setIqcPassed(e.target.checked)}
                  />
                  IQC Passed
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eqaPassed}
                    onChange={(e) => setEqaPassed(e.target.checked)}
                  />
                  EQA Passed
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCritical}
                    onChange={(e) => setIsCritical(e.target.checked)}
                  />
                  Critical Result Workflow
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={reviewerId}
                  onChange={(e) => setReviewerId(e.target.value)}
                  placeholder="Authorized Personnel ID"
                  className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
                {isCritical && (
                  <input
                    type="text"
                    value={criticalRecipient}
                    onChange={(e) => setCriticalRecipient(e.target.value)}
                    placeholder="Critical Result Notified To (MD/RN)"
                    className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                  />
                )}
              </div>
              <div className="bg-amber-950/30 border border-amber-500/40 rounded-lg p-2.5 text-amber-200 space-y-1">
                <div className="font-bold">
                  Release Gate: {postExamEval.releaseState} | AUTO_RESULT_RELEASE={postExamEval.autoResultRelease}
                </div>
                <ul className="text-[11px] space-y-0.5">
                  {postExamEval.blockers.map((b) => (
                    <li key={b}>• {b}</li>
                  ))}
                </ul>
              </div>
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={correctionText}
                    onChange={(e) => setCorrectionText(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={handleAppendCorrection}
                    className="px-3 py-1.5 rounded bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 font-bold cursor-pointer shrink-0"
                  >
                    + Immutable Correction
                  </button>
                </div>
                <div className="text-[11px] text-slate-400">
                  Chain Valid: <strong className="text-emerald-300">{String(labVerify.valid).toUpperCase()}</strong> ·
                  Entries: {labVerify.totalEntries} · Head SHA-256: {labVerify.headHash.slice(0, 20)}…
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: ONE-PLAY FULL SONG ENGINE ================= */}
      {subTab === "music_engine" && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-purple-500/40 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-500/40 font-bold">
                    {MUSIC_ENGINE_SPEC.module}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 font-bold">
                    ONE_PLAY=TRUE · ANDROID_WEB_COMPATIBLE
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-100 mt-1">
                  {MUSIC_ENGINE_SPEC.title}
                </h3>
                <p className="text-slate-400">
                  Original 8-bar D-Dorian multi-track synthesis ({songEvents.length} scheduled note/drum events ·{" "}
                  {songDurationSec.toFixed(1)}s @ {bpm} BPM) · STORAGE=GITHUB (APPEND_ONLY)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isPlaying ? (
                  <button
                    type="button"
                    onClick={handleOnePlayStart}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold flex items-center gap-2 shadow-lg shadow-emerald-500/25 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" /> ONE PLAY — FULL SONG
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopMusic}
                    className="px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold flex items-center gap-2 shadow-lg shadow-rose-500/25 cursor-pointer"
                  >
                    <Square className="w-4 h-4 fill-current" /> STOP PLAYBACK
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleExportMidi}
                  className="px-3.5 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Export MIDI (.mid)
                </button>
                <button
                  type="button"
                  onClick={handleExportWav}
                  className="px-3.5 py-2.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FileAudio className="w-4 h-4" /> Export WAV (.wav)
                </button>
              </div>
            </div>

            {/* Playhead progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>
                  Playhead: Beat {currentBeat.toFixed(1)} / {TOTAL_SONG_BEATS} (Bar{" "}
                  {Math.min(8, Math.floor(currentBeat / 4) + 1)} of 8)
                </span>
                <span>{Math.round(playProgress * 100)}%</span>
              </div>
              <div className="h-2.5 bg-slate-950 border border-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-purple-400 to-emerald-400 transition-all duration-75"
                  style={{ width: `${Math.round(playProgress * 100)}%` }}
                />
              </div>
            </div>

            {/* BPM & Master Volume Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                    <Sliders className="w-4 h-4" /> BPM_CONTROL (60–180 BPM)
                  </span>
                  <span className="text-slate-100 font-bold">{bpm} BPM</span>
                </div>
                <input
                  type="range"
                  aria-label="BPM Control"
                  min={MUSIC_ENGINE_SPEC.bpmMin}
                  max={MUSIC_ENGINE_SPEC.bpmMax}
                  value={bpm}
                  onChange={(e) => setBpm(clampBpm(Number(e.target.value)))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-purple-300 flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4" /> MASTER_VOLUME_CONTROL
                  </span>
                  <span className="text-slate-100 font-bold">
                    {Math.round(masterVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Master Volume Control"
                  min={0}
                  max={100}
                  value={Math.round(masterVolume * 100)}
                  onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                  className="w-full accent-purple-400 cursor-pointer"
                />
              </div>
            </div>

            {/* 4 Integrated Tracks */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {(
                [
                  { id: "MELODY", desc: "Lead Triangle + Harmonic", color: "cyan" },
                  { id: "BASS", desc: "Lowpass Sub/Saw Pulse", color: "emerald" },
                  { id: "DRUMS", desc: "Kick, Snare & Hi-Hat", color: "amber" },
                  { id: "HARMONY", desc: "D-Dorian 4-Voice Chords", color: "purple" },
                ] as const
              ).map((t) => {
                const muted = mutedTracks[t.id];
                const count = songEvents.filter((e) => e.track === t.id).length;
                return (
                  <div
                    key={t.id}
                    className={`p-3 rounded-lg border ${
                      muted
                        ? "bg-slate-950 border-slate-800 opacity-60"
                        : "bg-slate-950 border-emerald-500/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-100">{t.id}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setMutedTracks((prev) => ({ ...prev, [t.id]: !prev[t.id] }))
                        }
                        className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                          muted
                            ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                        }`}
                      >
                        {muted ? "MUTED" : "ENABLED"}
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{t.desc}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{count} events</div>
                  </div>
                );
              })}
            </div>

            {/* Music Export Log */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
              <div className="font-bold text-slate-300">
                Append-Only Export &amp; Playback Verification History ({musicExports.length} artifacts exported)
              </div>
              {musicExports.length === 0 ? (
                <div className="text-slate-500">
                  Click "Export MIDI (.mid)" or "Export WAV (.wav)" to generate and verify downloadable binary files.
                </div>
              ) : (
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {musicExports.map((rec) => (
                    <div
                      key={`${rec.seq}-${rec.recordedAtUtc}`}
                      className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-900 border border-slate-800 rounded px-2.5 py-1"
                    >
                      <span className="text-cyan-300 font-bold">
                        #{rec.seq} {rec.format}
                      </span>
                      <span className="text-slate-300">
                        {rec.bpm} BPM · Vol {Math.round(rec.masterVolume * 100)}% · {rec.byteLength} bytes
                      </span>
                      <span className="text-slate-400">SHA256: {rec.sha256.slice(0, 16)}…</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 3: ECOSYSTEM CONNECTORS & GITHUB ================= */}
      {subTab === "ecosystem_github" && (
        <div className="space-y-6">
          {/* GitHub Unified Account Architecture */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-cyan-300 flex items-center gap-2">
                  <GitPullRequest className="w-4 h-4" />
                  GITHUB — UNIFIED ACCOUNT ARCHITECTURE ({GITHUB_ACCOUNT_ARCHITECTURE.primaryRepository})
                </h3>
                <p className="text-slate-400 mt-0.5">
                  MAIN_BRANCH={GITHUB_ACCOUNT_ARCHITECTURE.mainBranch} · INVENTORY=
                  {GITHUB_ACCOUNT_ARCHITECTURE.accountInventoryReference} (
                  {GITHUB_ACCOUNT_ARCHITECTURE.inventoryStatus}) · FULL_AUDIT=
                  {GITHUB_ACCOUNT_ARCHITECTURE.fullAccountAudit} · DISCUSSIONS=
                  {GITHUB_ACCOUNT_ARCHITECTURE.discussionsStatus}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {GITHUB_ACCOUNT_ARCHITECTURE.knownPullRequests.map((pr) => (
                <div
                  key={pr.prKey}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-300">
                      {pr.prKey} (#{pr.prNumber})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        pr.status === "OPEN"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                      }`}
                    >
                      {pr.status}
                    </span>
                  </div>
                  <div className="text-slate-200 font-semibold">{pr.title}</div>
                  <div className="text-[10px] text-slate-400">
                    CI Verified: {String(pr.ciVerified).toUpperCase()} · Auto-Merge: DISABLED
                  </div>
                  <a
                    href={pr.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300"
                  >
                    Inspect PR #{pr.prNumber} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
              <div className="font-bold text-amber-300 mb-1">GITHUB_CHANGE_POLICY</div>
              <div className="flex flex-wrap gap-2">
                {GITHUB_ACCOUNT_ARCHITECTURE.changePolicy.map((rule) => (
                  <span
                    key={rule}
                    className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] text-slate-300"
                  >
                    {rule}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 16 Ecosystem Connectors */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-emerald-300">
                CONNECTED SERVICES &amp; PLUGIN ECOSYSTEM (16 CONNECTORS · AVAILABILITY &amp; SCOPE GUARD)
              </h3>
              <span className="text-[11px] text-amber-300">
                Simulation strictly separated from real account actions
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {ECOSYSTEM_CONNECTORS.map((c) => (
                <div
                  key={c.id}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-slate-100">{c.name}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-700">
                      {c.category}
                    </span>
                  </div>
                  <div
                    className={`text-[10px] font-bold ${
                      c.availabilityStatus === "NOT_CONNECTED_UNVERIFIED"
                        ? "text-rose-300"
                        : "text-amber-300"
                    }`}
                  >
                    {c.availabilityStatus}
                  </div>
                  <div className="text-[10px] text-slate-400">Scope: {c.requiredScopeSummary}</div>
                </div>
              ))}
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
              <div className="font-bold text-slate-200 mb-1">INTEGRATION_POLICY</div>
              <div className="flex flex-wrap gap-2">
                {INTEGRATION_POLICY_RULES.map((rule) => (
                  <span
                    key={rule}
                    className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] text-slate-300"
                  >
                    ✓ {rule}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 4: 12-STEP RESEARCH PIPELINE & TESTS ================= */}
      {subTab === "research_ledger" && (
        <div className="space-y-6">
          {/* 12-Step Research Pipeline */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <h3 className="font-bold text-cyan-300">
              EXTERNAL RESEARCH + INTERNAL SYNTHESIS PIPELINE (STEP_01 .. STEP_12)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {RESEARCH_PIPELINE_STEPS.map((st) => (
                <div
                  key={st.stepId}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300">{st.stepId}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        st.defaultState === "BLOCKED_APPROVAL_REQUIRED"
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          : st.defaultState === "IN_PROGRESS"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                      }`}
                    >
                      {st.defaultState}
                    </span>
                  </div>
                  <div className="text-slate-200 font-semibold text-[11px]">{st.code}</div>
                  <div className="text-[10px] text-slate-500">{st.phase}</div>
                </div>
              ))}
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex flex-wrap gap-2">
              {EVIDENCE_POLICY_RULES.map((r) => (
                <span
                  key={r}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] text-slate-300"
                >
                  • {r}
                </span>
              ))}
            </div>
          </div>

          {/* Unified Master Note Append-Only Ledger with Duplicate Check */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-indigo-300">
                UNIFIED APPEND-ONLY AUDIT LEDGER (DUPLICATE_CHECK=TRUE · KEEP_ORIGINAL=TRUE)
              </h3>
              <span className="text-[11px] text-emerald-300">
                Valid: {String(unifiedVerify.valid).toUpperCase()} · Entries: {unifiedVerify.totalEntries} · Head:{" "}
                {unifiedVerify.headHash.slice(0, 16)}…
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <input
                type="text"
                value={noteKey}
                onChange={(e) => setNoteKey(e.target.value)}
                placeholder="Unique Entry Key (Duplicate Check)"
                className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
              />
              <input
                type="text"
                value={noteStatement}
                onChange={(e) => setNoteStatement(e.target.value)}
                placeholder="Evidence / Synthesis Statement"
                className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={noteRisk}
                  onChange={(e) => setNoteRisk(e.target.value)}
                  placeholder="Unresolved Risk"
                  className="flex-1 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200"
                />
                <button
                  type="button"
                  onClick={handleAppendUnifiedNote}
                  className="px-3 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 font-bold cursor-pointer shrink-0"
                >
                  + Append Evidence
                </button>
              </div>
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {unifiedLedger.map((entry) => (
                <div
                  key={entry.seq}
                  className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-cyan-300">
                      #{entry.seq} [{entry.entryKey}] · {entry.category}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      UTC: {entry.recordedAtUtc} | BKK: {entry.recordedAtBangkok}
                    </span>
                  </div>
                  <div className="text-slate-200">{entry.statement}</div>
                  <div className="text-[10px] text-amber-300">
                    Unresolved Risk: {entry.unresolvedRisk} · SHA256: {entry.hash.slice(0, 20)}…
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Combined 13/13 Self-Test Suite Output */}
          {selfTestResults && (
            <div className="bg-slate-900 border border-emerald-500/40 rounded-xl p-4 space-y-3">
              <div className="font-bold text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Combined Verification Report — Module 42 ({selfTestResults.lab.passedCount}/
                {selfTestResults.lab.totalChecks}) · Music MIDI/WAV (
                {selfTestResults.music.passedCount}/{selfTestResults.music.totalChecks}) · Unified Note (
                {selfTestResults.unified.passedCount}/{selfTestResults.unified.totalChecks})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {[
                  ...selfTestResults.lab.checks,
                  ...selfTestResults.music.checks,
                  ...selfTestResults.unified.checks,
                ].map((c) => (
                  <div
                    key={c.id}
                    className={`p-2.5 rounded border ${
                      c.passed
                        ? "bg-emerald-950/20 border-emerald-500/30 text-emerald-200"
                        : "bg-rose-950/30 border-rose-500/40 text-rose-200"
                    }`}
                  >
                    <div className="font-bold">
                      {c.passed ? "PASS" : "FAIL"} — {c.id}
                    </div>
                    <div className="text-[11px]">{c.label}</div>
                    <div className="text-[10px] text-slate-400">{c.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
