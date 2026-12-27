import { describe, expect, it } from "vitest";
import {
  appendModule42LedgerEntry,
  buildModule42Se33Frame,
  createInitialModule42Ledger,
  DEFAULT_SEED_SPECIMEN_EVENTS,
  evaluatePostExamRelease,
  evaluatePreExaminationQuality,
  ISO_STANDARD_BOUNDARY_NOTICES,
  ISO_STANDARDS_ALIGNMENT,
  MINANTA_CLINIC_TARGET,
  MODULE_42_SAFETY_GATES,
  MODULE_42_SPEC,
  runAllModule42SelfTests,
  validateSpecimenLifecycleSequence,
  verifyModule42Ledger,
} from "../utils/module42MedicalLabEngine";
import {
  buildMusicSe33Frame,
  buildOriginalFullSongEvents,
  computeSongDurationSeconds,
  encodeSongToMidiBytes,
  MUSIC_ENGINE_SPEC,
  renderSongToWavBytes,
  runAllMusicEngineSelfTests,
} from "../utils/multiTrackMusicEngine";
import {
  appendUnifiedNoteEntry,
  buildUnifiedNoteSe33Frame,
  createInitialUnifiedNoteLedger,
  ECOSYSTEM_CONNECTORS,
  GITHUB_ACCOUNT_ARCHITECTURE,
  RESEARCH_PIPELINE_STEPS,
  runAllUnifiedNoteSelfTests,
  UNIFIED_MASTER_GOVERNANCE,
  verifyUnifiedNoteLedger,
} from "../utils/unifiedMasterNoteRegistry";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 One Unified Master Note (Module 42 + One-Play Music + Ecosystem)", () => {
  it("enforces Module 42 1ms specimen lifecycle, ISO 15189/17025/20658 boundaries, HIL/QC gates, and immutable corrections", () => {
    expect(MODULE_42_SPEC.clinicalValidation).toBe("INCOMPLETE");
    expect(MODULE_42_SPEC.productionAuthorization).toBe("NOT_GRANTED");
    expect(MODULE_42_SPEC.autoDiagnosis).toBe("DISABLED");
    expect(MODULE_42_SPEC.autoTreatment).toBe("DISABLED");
    expect(MODULE_42_SPEC.autoResultRelease).toBe("DISABLED");
    expect(MINANTA_CLINIC_TARGET.patientDataAccess).toBe("NOT_CONNECTED");
    expect(ISO_STANDARDS_ALIGNMENT[0].clauses).toHaveLength(7);
    expect(ISO_STANDARD_BOUNDARY_NOTICES.some((n) => n.includes("does not replace"))).toBe(true);
    expect(MODULE_42_SAFETY_GATES).toHaveLength(7);

    const seqOk = validateSpecimenLifecycleSequence(DEFAULT_SEED_SPECIMEN_EVENTS);
    expect(seqOk.valid).toBe(true);
    expect(seqOk.resolutionMsVerified).toBe(true);
    expect(seqOk.monotonicOrderValid).toBe(true);

    // Concurrency regression fixture fails cleanly
    const seqBad = validateSpecimenLifecycleSequence([
      DEFAULT_SEED_SPECIMEN_EVENTS[0],
      { ...DEFAULT_SEED_SPECIMEN_EVENTS[1], sequenceNumber: 1 },
    ]);
    expect(seqBad.valid).toBe(false);

    // Positive & Negative HIL/Clot/Stability fixtures
    const prePass = evaluatePreExaminationQuality({
      specimenId: "SYNTH-100",
      hemolysis: 0,
      icterus: 1,
      lipemia: 0,
      volumeMl: 3.0,
      minRequiredVolumeMl: 2.0,
      tubeType: "EDTA_LAVENDER",
      expectedTubeType: "EDTA_LAVENDER",
      anticoagulant: "K2-EDTA",
      clotDetected: false,
      transportTempC: 21,
      tempRangeC: { min: 15, max: 25 },
      elapsedMinutes: 20,
      maxStabilityMinutes: 120,
      syntheticData: true,
    });
    expect(prePass.disposition).toBe("ACCEPTED_SYNTHETIC");

    const preFail = evaluatePreExaminationQuality({
      specimenId: "SYNTH-101",
      hemolysis: 4,
      icterus: 0,
      lipemia: 0,
      volumeMl: 1.0,
      minRequiredVolumeMl: 2.0,
      tubeType: "SST_GOLD",
      expectedTubeType: "EDTA_LAVENDER",
      anticoagulant: "",
      clotDetected: true,
      transportTempC: 35,
      tempRangeC: { min: 15, max: 25 },
      elapsedMinutes: 240,
      maxStabilityMinutes: 120,
      syntheticData: true,
    });
    expect(preFail.disposition).toBe("REJECTED_RECOLLECTION_REQUIRED");
    expect(preFail.recollectionRecommended).toBe(true);

    // IQC / EQA failure blocks release
    const qcBlock = evaluatePostExamRelease({
      specimenId: "SYNTH-100",
      analyteCode: "GLU",
      numericValue: 95,
      unit: "mg/dL",
      isCriticalResult: false,
      criticalNotifiedTo: null,
      authorizedReviewerId: "LAB_DIRECTOR_01",
      preExam: prePass,
      qc: {
        methodValidated: true,
        iqcPassed: false,
        eqaPassed: false,
        calibrated: true,
        measurementUncertaintyPercent: 1.5,
        reagentLotId: "LOT-1",
        equipmentId: "EQ-1",
      },
      productionAuthorized: false,
    });
    expect(qcBlock.releaseState).toBe("HOLD_QC_OR_PREEXAM");
    expect(qcBlock.autoResultRelease).toBe("DISABLED");

    // Immutable correction preserves original SHA-256 entry untouched
    const l0 = createInitialModule42Ledger();
    const l1 = appendModule42LedgerEntry(l0, {
      recordKind: "IMMUTABLE_CORRECTION",
      specimenId: "SYNTH-SPEC-0001",
      supersedesEntryId: l0[0].entryId,
      summary: "Correction appended without overwriting original collection record.",
      actorId: "SIM_DIRECTOR",
    });
    expect(l1[0].hash).toBe(l0[0].hash);
    expect(verifyModule42Ledger(l1).valid).toBe(true);
    expect(runAllModule42SelfTests().allPassed).toBe(true);
  });

  it("implements One-Play Full Song multi-track playback data, SMF Format 1 MIDI export, and non-silent PCM WAV export", () => {
    expect(MUSIC_ENGINE_SPEC.onePlay).toBe(true);
    expect(MUSIC_ENGINE_SPEC.tracks.MELODY).toBe("ENABLED");
    expect(MUSIC_ENGINE_SPEC.tracks.BASS).toBe("ENABLED");
    expect(MUSIC_ENGINE_SPEC.tracks.DRUMS).toBe("ENABLED");
    expect(MUSIC_ENGINE_SPEC.tracks.HARMONY).toBe("ENABLED");

    const events = buildOriginalFullSongEvents();
    expect(events.length).toBeGreaterThan(80);
    expect(computeSongDurationSeconds(120)).toBeCloseTo(16, 4);

    // MIDI export verification
    const midiBytes = encodeSongToMidiBytes({ bpm: 120, masterVolume: 0.85 });
    expect(String.fromCharCode(...midiBytes.slice(0, 4))).toBe("MThd");
    expect((midiBytes[8] << 8) | midiBytes[9]).toBe(1); // Format 1
    expect((midiBytes[10] << 8) | midiBytes[11]).toBe(5); // Tempo + 4 tracks

    // WAV export verification
    const wavBytes = renderSongToWavBytes({ bpm: 120, masterVolume: 0.85 }, 8000);
    expect(String.fromCharCode(...wavBytes.slice(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...wavBytes.slice(8, 12))).toBe("WAVE");
    expect(wavBytes.byteLength).toBeGreaterThan(44 + 8000 * 10 * 2);

    expect(runAllMusicEngineSelfTests().allPassed).toBe(true);
  });

  it("enforces Unified Master Note single-cell governance, 16 connectors, GitHub 181-repo PRs, and duplicate check", () => {
    expect(UNIFIED_MASTER_GOVERNANCE.cellCount).toBe(1);
    expect(UNIFIED_MASTER_GOVERNANCE.mode).toBe("ONE_UNIFIED_DIGITAL_TIME_CELL");
    expect(ECOSYSTEM_CONNECTORS).toHaveLength(16);
    expect(GITHUB_ACCOUNT_ARCHITECTURE.knownPullRequests).toHaveLength(5);
    expect(RESEARCH_PIPELINE_STEPS).toHaveLength(12);

    const l0 = createInitialUnifiedNoteLedger();
    const dup = appendUnifiedNoteEntry(l0, {
      entryKey: l0[0].entryKey,
      category: "MASTER_IDENTITY",
      factStatus: "PROPOSED_ARCHITECTURE",
      source: "TEST",
      statement: "Duplicate attempt",
    });
    expect(dup.duplicateRejected).toBe(true);
    expect(verifyUnifiedNoteLedger(dup.ledger).valid).toBe(true);

    expect(runAllUnifiedNoteSelfTests().allPassed).toBe(true);
  });

  it("emits valid S.E.33 telemetry frames and renders Export Section 28 alongside locked S_26 parity", () => {
    const m42Frame = buildModule42Se33Frame(createInitialModule42Ledger(), 9101n);
    const musicFrame = buildMusicSe33Frame(112, 0.78, 2, 9102n);
    const uniFrame = buildUnifiedNoteSe33Frame(createInitialUnifiedNoteLedger(), 9103n);
    expect(m42Frame.isValid).toBe(true);
    expect(musicFrame.isValid).toBe(true);
    expect(uniFrame.isValid).toBe(true);

    const md = generateMasterExportMarkdown({
      activeMainTab: "unified_master_note",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 210,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
    });
    expect(md).toContain("[28. NS-TC-000001 ONE UNIFIED MASTER NOTE — MODULE 42 LAB, MUSIC ENGINE & ECOSYSTEM]");
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");
  });
});
