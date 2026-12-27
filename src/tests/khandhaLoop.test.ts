import { describe, expect, it } from "vitest";
import {
  advanceKhandhaStage,
  createInitialKhandhaState,
  DEFAULT_KHANDHA_TELEMETRY,
  evaluateKhandhaGuardrails,
  KHANDHA_LOOP_STORAGE_KEY,
  loadPersistedKhandhaBundle,
  savePersistedKhandhaBundle,
  transitionToKhandhaStage,
} from "../utils/khandhaLoop";

describe("KhandhaLoop 5-Stage Lifecycle & Homeostasis Guardrails", () => {
  it("evaluates safe baseline telemetry as passing", () => {
    const res = evaluateKhandhaGuardrails(DEFAULT_KHANDHA_TELEMETRY);
    expect(res.failClosed).toBe(false);
    expect(res.reasons).toHaveLength(0);
    expect(res.criticalAlertRequired).toBe(false);
  });

  it("triggers Fail-Closed brake when Temp > 40C, eGFR < 30, Lyapunov >= 0, or CLSI >= 450", () => {
    const unsafe = evaluateKhandhaGuardrails({
      stimulusLabel: "Thermal & Renal Fault",
      tempC: 40.8,
      egfrMlMin: 24.5,
      lyapunovDot: 0.12,
      glucoseMgDl: 500,
    });
    expect(unsafe.failClosed).toBe(true);
    expect(unsafe.criticalAlertRequired).toBe(true);
    expect(unsafe.reasons.length).toBe(4);
  });

  it("blocks progression from WISDOM to ACTION when guardrails fail, and flushes Working Buffer on LEARNING -> IMPULSE", () => {
    let state = createInitialKhandhaState(DEFAULT_KHANDHA_TELEMETRY);
    expect(state.currentStage).toBe("IMPULSE");

    state = advanceKhandhaStage(state, DEFAULT_KHANDHA_TELEMETRY);
    expect(state.currentStage).toBe("BUFFER");

    state = advanceKhandhaStage(state, DEFAULT_KHANDHA_TELEMETRY);
    expect(state.currentStage).toBe("WISDOM");

    // Attempt advance while violating thermal clamp -> stays at WISDOM with BRAKE_FAIL_CLOSED
    const hotTelemetry = { ...DEFAULT_KHANDHA_TELEMETRY, tempC: 41.2 };
    state = advanceKhandhaStage(state, hotTelemetry);
    expect(state.currentStage).toBe("WISDOM");
    expect(state.ledger[0].outcome).toBe("BRAKE_FAIL_CLOSED");

    // Restore safe telemetry -> advances WISDOM -> ACTION -> LEARNING -> IMPULSE (void flush)
    state = advanceKhandhaStage(state, DEFAULT_KHANDHA_TELEMETRY);
    expect(state.currentStage).toBe("ACTION");

    state = advanceKhandhaStage(state, DEFAULT_KHANDHA_TELEMETRY);
    expect(state.currentStage).toBe("LEARNING");

    state = advanceKhandhaStage(state, DEFAULT_KHANDHA_TELEMETRY);
    expect(state.currentStage).toBe("IMPULSE");
    expect(state.cycleCount).toBe(1);
    expect(state.workingBuffer).toBeNull();
    expect(state.ledger[0].outcome).toBe("VOID_FLUSH");
    expect(state.ledger[0].digestFnv1a64).toHaveLength(16);
  });

  it("supports direct manual timeline transitions while enforcing WISDOM brake on unsafe ACTION attempts", () => {
    let state = createInitialKhandhaState(DEFAULT_KHANDHA_TELEMETRY);

    // Direct safe transition from IMPULSE -> ACTION
    state = transitionToKhandhaStage(state, "ACTION", DEFAULT_KHANDHA_TELEMETRY);
    expect(state.currentStage).toBe("ACTION");

    // Direct attempt into LEARNING under renal brake -> redirected to WISDOM fail-closed
    const renalFault = { ...DEFAULT_KHANDHA_TELEMETRY, egfrMlMin: 20 };
    state = transitionToKhandhaStage(state, "LEARNING", renalFault);
    expect(state.currentStage).toBe("WISDOM");
    expect(state.ledger[0].outcome).toBe("BRAKE_FAIL_CLOSED");
  });

  it("persists and restores loop stage across refreshes via localStorage", () => {
    const store = new Map<string, string>();
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;

    (globalThis as { localStorage?: Partial<Storage> }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    try {
      let state = createInitialKhandhaState(DEFAULT_KHANDHA_TELEMETRY);
      state = transitionToKhandhaStage(state, "WISDOM", DEFAULT_KHANDHA_TELEMETRY);
      const customTelemetry = { ...DEFAULT_KHANDHA_TELEMETRY, tempC: 37.4 };

      savePersistedKhandhaBundle(state, customTelemetry);
      expect(store.has(KHANDHA_LOOP_STORAGE_KEY)).toBe(true);

      const loaded = loadPersistedKhandhaBundle();
      expect(loaded.state.currentStage).toBe("WISDOM");
      expect(loaded.telemetry.tempC).toBeCloseTo(37.4, 4);

      // Verify corrupt storage degrades safely to initial defaults
      store.set(KHANDHA_LOOP_STORAGE_KEY, "{not-valid-json");
      const fallback = loadPersistedKhandhaBundle();
      expect(fallback.state.currentStage).toBe("IMPULSE");
    } finally {
      if (prevStorage === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
      }
    }
  });

  it("provides Dhamma principle, lineage anchor, Satchadhamma alignment, context, and engineering significance metadata for all 5 tutorial stages", async () => {
    const { KHANDHA_STAGES } = await import("../utils/khandhaLoop");
    expect(KHANDHA_STAGES).toHaveLength(5);
    for (const stage of KHANDHA_STAGES) {
      expect(stage.thaiKhandha.length).toBeGreaterThan(3);
      expect(stage.lineageRecordRef.length).toBeGreaterThan(5);
      expect(stage.dhammaPrinciple.length).toBeGreaterThan(5);
      expect(stage.lineageAnchor.length).toBeGreaterThan(10);
      expect(stage.satchadhammaPrinciple.length).toBeGreaterThan(10);
      expect(stage.dhammaContext.length).toBeGreaterThan(20);
      expect(stage.engineeringSignificance.length).toBeGreaterThan(20);
    }
  });

  it("stores and persists per-stage Dhamma lineage definitions in application state with ADD_MORE_NEVER_ERASE notes", async () => {
    const { appendStageLineageNote } = await import("../utils/khandhaLoop");
    const store = new Map<string, string>();
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;

    (globalThis as { localStorage?: Partial<Storage> }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    try {
      let state = createInitialKhandhaState(DEFAULT_KHANDHA_TELEMETRY);
      expect(state.lineageDefinitions.WISDOM.fourElementsMetaphor).toContain("TECHO");
      expect(state.lineageDefinitions.BUFFER.lineageAnchor).toContain("จันทร์เกิด");

      state = appendStageLineageNote(state, "LEARNING", "Record #63 Celestial Void Seal");
      savePersistedKhandhaBundle(state, DEFAULT_KHANDHA_TELEMETRY);

      const loaded = loadPersistedKhandhaBundle();
      expect(loaded.state.lineageDefinitions.LEARNING.customNotes).toContain(
        "Record #63 Celestial Void Seal"
      );
    } finally {
      if (prevStorage === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
      }
    }
  });

  it("asynchronously fetches stage Dhamma lineage definitions from localStorage when persisted and falls back to state otherwise", async () => {
    const {
      appendStageLineageNote,
      fetchStageLineageDefinitionAsync,
    } = await import("../utils/khandhaLoop");

    const store = new Map<string, string>();
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;

    (globalThis as { localStorage?: Partial<Storage> }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    try {
      let state = createInitialKhandhaState(DEFAULT_KHANDHA_TELEMETRY);
      state = appendStageLineageNote(state, "IMPULSE", "State-only note");

      // Without localStorage entry -> resolves from in-memory state
      const fromState = await fetchStageLineageDefinitionAsync("IMPULSE", state);
      expect(fromState.source).toBe("state");
      expect(fromState.definition.customNotes).toContain("State-only note");

      // With localStorage entry -> resolves from localStorage and merges state notes without erasing
      let persistedState = createInitialKhandhaState(DEFAULT_KHANDHA_TELEMETRY);
      persistedState = appendStageLineageNote(persistedState, "IMPULSE", "Persisted localStorage note");
      savePersistedKhandhaBundle(persistedState, DEFAULT_KHANDHA_TELEMETRY);

      const fromStorage = await fetchStageLineageDefinitionAsync("IMPULSE", state);
      expect(fromStorage.source).toBe("localStorage");
      expect(fromStorage.definition.customNotes).toContain("Persisted localStorage note");
      expect(fromStorage.definition.customNotes).toContain("State-only note");
      expect(fromStorage.definition.dhammaPrinciple.length).toBeGreaterThan(5);
    } finally {
      if (prevStorage === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
      }
    }
  });

  it("maps KHANDHA_STAGE_DEFINITIONS_JSON to Impulse, Buffer, Wisdom, Action, and Learning and resolves by stage name", async () => {
    const {
      KHANDHA_STAGE_DEFINITIONS_JSON,
      fetchStageDefinitionByNameAsync,
    } = await import("../utils/khandhaLoop");

    const stageNames = ["Impulse", "Buffer", "Wisdom", "Action", "Learning"] as const;
    expect(Object.keys(KHANDHA_STAGE_DEFINITIONS_JSON)).toEqual([...stageNames]);

    for (const name of stageNames) {
      const result = await fetchStageDefinitionByNameAsync(name);
      expect(result.stageName).toBe(name);
      expect(result.source).toBe("json-map");
      expect(result.definition.dhammaPrinciple).toBe(
        KHANDHA_STAGE_DEFINITIONS_JSON[name].dhammaPrinciple
      );
      expect(result.definition.fourElementsMetaphor.length).toBeGreaterThan(5);
    }
  });

  it("encodes Base24 epochs and builds real-time Time-Cell snapshots accurately", async () => {
    const {
      encodeBase24,
      buildRealtimeTimeCellSnapshot,
    } = await import("../utils/khandhaLoop");

    expect(encodeBase24(0)).toBe("0");
    expect(encodeBase24(23)).toBe("N");
    expect(encodeBase24(24)).toBe("10");

    const nowMs = 1796024700000; // 2026-11-30T07:45:00Z = 2026-11-30T14:45:00+07:00
    const snap = buildRealtimeTimeCellSnapshot(nowMs, {
      currentStage: "WISDOM",
      cycleCount: 3,
    });
    expect(snap.utcIso).toBe("2026-11-30T07:45:00.000Z");
    expect(snap.bkkTime).toBe("2026-11-30T14:45:00+07:00");
    expect(snap.b24Epoch).toBe("99D8IAC");
    expect(snap.currentStage).toBe("WISDOM");
    expect(snap.cycleCount).toBe(3);
  });
});
