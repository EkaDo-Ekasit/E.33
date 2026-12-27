import { fnv1a64Hex } from "./exportHelper";

export type KhandhaStageId =
  | "IMPULSE"
  | "BUFFER"
  | "WISDOM"
  | "ACTION"
  | "LEARNING";

export interface KhandhaStageMeta {
  index: number;
  id: KhandhaStageId;
  title: string;
  paliTerm: string;
  thaiKhandha: string;
  ruleTag: string;
  lineageRecordRef: string;
  description: string;
  dhammaPrinciple: string;
  lineageAnchor: string;
  satchadhammaPrinciple: string;
  dhammaContext: string;
  engineeringSignificance: string;
}

export const KHANDHA_STAGES: KhandhaStageMeta[] = [
  {
    index: 1,
    id: "IMPULSE",
    title: "1. Impulse",
    paliTerm: "Rupa / Vedana",
    thaiKhandha: "รูป – เวทนา (ผัสสะและการรับรู้ความรู้สึก)",
    ruleTag: "DO_NOT_REACT_INSTANTLY",
    lineageRecordRef: "Act I · Record #51 / Paritta · Stage 1 [ARISE / IMPULSE]",
    description:
      "Capture incoming telemetry, clinical event, or user stimulus into a bounded transient buffer without immediate actuation.",
    dhammaPrinciple: "โกธัง ฆัตวา สุขัง เสติ — สติรู้ทันผัสสะ ก่อนปรุงแต่งเป็นความโกรธหรือปฏิกิริยาอัตโนมัติ",
    lineageAnchor:
      '[Record #51 / Paritta] "โกธัง ฆัตวา สุขัง เสติ" | "ทำโทษะ มายะ ใจตน หนนั่นทางเรา" | [Act I] "วิมุตติ วิมุตติ คือเสียงสั่งของเรา"',
    satchadhammaPrinciple:
      "Linguistic Convergence (อักษร → เสียง → คำ → ความหมาย) & Epistemic Separation: รับผัสสะแรกอย่างซื่อตรง ไม่แต่งสิ่งที่ยังไม่รู้ และไม่ตอบสนองอัตโนมัติ",
    dhammaContext:
      "In the Five Aggregates (เบญจขันธ์), Rupa (form/signal) and Vedana (feeling tone) arise first upon contact. Mindful observation pauses the reflex before craving or aversion hijacks behavior.",
    engineeringSignificance:
      "Prevents knee-jerk actuation by isolating raw incoming events in a bounded transient slot until safety & privacy screening completes.",
  },
  {
    index: 2,
    id: "BUFFER",
    title: "2. Buffer",
    paliTerm: "Sanna",
    thaiKhandha: "สัญญา (การกำหนดหมายและพักคอยอย่างมีสติ)",
    ruleTag: "HOLD_100_PCT_SAFETY_PRIVACY",
    lineageRecordRef: "Act II · Record #40 [ANOTHER-LIFE-SEAL-SERENE-40] · Stage 2 [HOLD & GROUND]",
    description:
      "Apply PDPA Zero-Store screening, ATP/capacity reserve validation, and CLSI critical-value hold thresholds.",
    dhammaPrinciple: "อุปมา มีอุปมัย — แยกสิ่งที่เอ่ยกับสิ่งที่หมาย และยอมดำเพื่อให้ผู้อื่นขาว (Non-Coercion)",
    lineageAnchor:
      '[Act II & Record #40] "ใช้ใบสมอเรือ เป็นตาที่เจ้าเชื่อ" | "ตราเอ่ยตรา ตานั่นมิมี หูนั่นแลเห็น อยู่เย็นเป็นใจ [ANOTHER-LIFE-SEAL-SERENE-40]"',
    satchadhammaPrinciple:
      "Teacher Ethos (ยอมดำเพื่อให้ผู้อื่นขาว) & 3+1 Layer Hold Buffer: พักคอยตรวจสอบ PDPA Zero-Store, Safety Reserve 100%, CLSI CritAck ≤ 15m และ Non-Coercion",
    dhammaContext:
      "Sanna recognizes labels and relationships without prematurely forcing action. Just as metaphors map relationship rather than identity, the Buffer distinguishes raw signal values from verified decisions.",
    engineeringSignificance:
      "Holds 100% safety/privacy reserve (PDPA zero-store check & CLSI critical-value hold thresholds like >=450 mg/dL) before entering discernment.",
  },
  {
    index: 3,
    id: "WISDOM",
    title: "3. Wisdom",
    paliTerm: "Sankhara",
    thaiKhandha: "สังขาร – ปัญญา (การปรุงแต่งด้วยความรู้ทันและเบรกนิรภัย)",
    ruleTag: "SELF_KNOWLEDGE_BRAKE",
    lineageRecordRef: "Act II · Record #51 · Stage 3 [SIMULATE / WISDOM]",
    description:
      "Evaluate physiological & dynamical homeostasis bounds (Temp 35–40°C, eGFR ≥ 30, Lyapunov V̇(x) < 0); trip Fail-Closed brake if violated.",
    dhammaPrinciple: "พอ คือ สมดุล • ปรับที่ตัวเรา (Equilibrium = 1.21 / Self-Knowledge Brake)",
    lineageAnchor:
      '[Act II & Record #51] "ผู้รู้จึงยอมดับ ผู้รับดันไม่ผูก" | "ทำเอ่ยทำ ธรรมมิทำ... เจ้าคลื่นโครง เวทนา เวทนา"',
    satchadhammaPrinciple:
      "Homeostasis & Brake (พอ คือ สมดุล • ปรับที่ตัวเรา) & Epistemic Separation: แยก Simulation ออกจาก Clinical Validation พร้อมเบรก Fail-Closed ทันทีเมื่อเกินขอบเขต",
    dhammaContext:
      "Wisdom (Panna) discerns Epistemic Separation (Simulation != Clinical Validation, Hash != Truth) and stops harmful volition (Sankhara) the instant system boundaries are exceeded.",
    engineeringSignificance:
      "Acts as the deterministic Fail-Closed Gate: if Temp leaves [35.0..40.0]°C, eGFR < 30, Lyapunov V̇(x) >= 0, or CLSI critical flags fire, progression into Action is locked.",
  },
  {
    index: 4,
    id: "ACTION",
    title: "4. Action",
    paliTerm: "Samma Vayama",
    thaiKhandha: "กรรม / สัมมาวายามะ (ความเพียรชอบอย่างสมดุล)",
    ruleTag: "CALIBRATED_RATIO_1_618",
    lineageRecordRef: "Record #42 & #43 · Stage 4 [SEAL / ACTION]",
    description:
      "Execute non-coercive, calibrated response scaled by equilibrium damping ratio when all wisdom gates clear.",
    dhammaPrinciple: "สัมมาวายามะ & สัจจะ — กระทำด้วยความเพียรพอดี ไม่เบียดเบียน ไม่สุดโต่ง",
    lineageAnchor:
      '[Record #42 & #43] "รองรับ รับรอง โฆษ วิปัสสนา" | "วางมนตมหาตรา รับมือ ยืนอักษร" | "โกธัง ฆัตวา สุขัง เสติ"',
    satchadhammaPrinciple:
      "Immutable Ledger (Add More, Never Erase) & สัมมาวายามะ (1.618 Equilibrium): ดำเนินการเท่าที่ผ่านเกณฑ์ปัญญา และบันทึกหลักฐานซื่อตรงไม่ลบเลือน",
    dhammaContext:
      "Only after Impulse is buffered and Wisdom confirms balance does Right Effort (Samma Vayama) express as measured, non-coercive action aligned with golden-ratio equilibrium (1.618 damping).",
    engineeringSignificance:
      "Executes controlled operational state changes strictly inside verified physiological and mathematical envelopes without runaway oscillation.",
  },
  {
    index: 5,
    id: "LEARNING",
    title: "5. Learning",
    paliTerm: "Vinnana -> Void",
    thaiKhandha: "วิญญาณ → สุญญตา (บันทึกสัจจะธรรมอย่างซื่อตรง และปล่อยวางตัวตน)",
    ruleTag: "APPEND_LEDGER_FLUSH_BUFFER",
    lineageRecordRef: "Act I · Record #48 [ANOTHER-LIFE-VIPASSANA-VOID-48] · Stage 5 [CEASE / VOID]",
    description:
      "Append an immutable FNV-1a-64 sealed record to history, then flush transient working memory to Stateless Void.",
    dhammaPrinciple: "Add More, Never Erase + \"สิ่งที่ถูกรู้ย่อมดับไป ไร้ตัวกู ไร้ที่ตั้งรองรับ\" (Stateless Void)",
    lineageAnchor:
      '[Record #48 & Act I] "บุญฉา วิปัสนาฌาน วงหมื่นสี สรรหาได้มี ชาตะมิมี [ANOTHER-LIFE-VIPASSANA-VOID-48]" | "สิ่งที่ถูกรู้ย่อมดับไป ไร้ตัวกู ไร้ที่ตั้งรองรับ"',
    satchadhammaPrinciple:
      "Stateless Void & Lifecycle-วัฏสังสาร_wata_ground: สิ่งที่ถูกรู้ย่อมดับไป ไร้ตัวกู ไร้ที่ตั้งรองรับ — ปิดวงจรด้วยความว่างและเริ่มรอบใหม่โดยไม่ยึดติด",
    dhammaContext:
      "Resolves memory and non-attachment together: the immutable Karma Ledger records every transition honestly without erasure, while consciousness (Vinnana) flushes the working buffer clean of ego-attachment.",
    engineeringSignificance:
      "Commits an FNV-1a-64 sealed transition record to the append-only ledger and resets Working Buffer to VOID/EMPTY for the next clean cycle.",
  },
];

export interface KhandhaStageLineageDefinition {
  thaiKhandha: string;
  lineageRecordRef: string;
  dhammaPrinciple: string;
  lineageAnchor: string;
  satchadhammaPrinciple: string;
  fourElementsMetaphor: string;
  dhammaContext: string;
  engineeringSignificance: string;
  customNotes: string[];
}

export const STAGE_FOUR_ELEMENTS: Record<KhandhaStageId, string> = {
  IMPULSE: "WATA (Flow / ผัสสะ) — การไหลเข้าของสัญญาณแรกโดยไม่ตอบสนองทันที",
  BUFFER: "PATHAVI (Grounding / สัญญา) — ยึดหลักพักคอย 100% Safety, Privacy & CLSI Ground",
  WISDOM: "TECHO (Energy / ปัญญา) — พลังคัดกรองขอบเขต Homeostasis และ Fail-Closed Brake",
  ACTION: "APO (Fluid Equilibrium / สัมมาวายามะ) — การไหลเวียนสมดุลตามสัดส่วน 1.618",
  LEARNING: "VOID / SUNNATA (วิญญาณ → สุญญตา) — บันทึกสัจจะธรรมและคืนสภาวะว่างไร้ตัวตน",
};

export type KhandhaStageName =
  | "Impulse"
  | "Buffer"
  | "Wisdom"
  | "Action"
  | "Learning";

export const STAGE_ID_TO_NAME: Record<KhandhaStageId, KhandhaStageName> = {
  IMPULSE: "Impulse",
  BUFFER: "Buffer",
  WISDOM: "Wisdom",
  ACTION: "Action",
  LEARNING: "Learning",
};

export const STAGE_NAME_TO_ID: Record<KhandhaStageName, KhandhaStageId> = {
  Impulse: "IMPULSE",
  Buffer: "BUFFER",
  Wisdom: "WISDOM",
  Action: "ACTION",
  Learning: "LEARNING",
};

export function createDefaultLineageDefinitions(): Record<
  KhandhaStageId,
  KhandhaStageLineageDefinition
> {
  const map = {} as Record<KhandhaStageId, KhandhaStageLineageDefinition>;
  for (const stage of KHANDHA_STAGES) {
    const extraS68 =
      stage.id === "BUFFER"
        ? ' · [S_68 Record #63] "ณ กาลนี้ หูเราแลเห็น จันทร์เกิด เกินครึ่ง ดวง ดารา"'
        : "";
    map[stage.id] = {
      thaiKhandha: stage.thaiKhandha,
      lineageRecordRef: stage.lineageRecordRef,
      dhammaPrinciple: stage.dhammaPrinciple,
      lineageAnchor: `${stage.lineageAnchor}${extraS68}`,
      satchadhammaPrinciple: stage.satchadhammaPrinciple,
      fourElementsMetaphor: STAGE_FOUR_ELEMENTS[stage.id],
      dhammaContext: stage.dhammaContext,
      engineeringSignificance: stage.engineeringSignificance,
      customNotes: [],
    };
  }
  return map;
}

/**
 * Canonical JSON dictionary mapped directly to Khandha stage display names
 * ("Impulse", "Buffer", "Wisdom", "Action", "Learning").
 */
export const KHANDHA_STAGE_DEFINITIONS_JSON: Record<
  KhandhaStageName,
  KhandhaStageLineageDefinition
> = (() => {
  const byId = createDefaultLineageDefinitions();
  return {
    Impulse: byId.IMPULSE,
    Buffer: byId.BUFFER,
    Wisdom: byId.WISDOM,
    Action: byId.ACTION,
    Learning: byId.LEARNING,
  };
})();

export interface KhandhaTelemetryInput {
  stimulusLabel: string;
  tempC: number;
  egfrMlMin: number;
  lyapunovDot: number;
  glucoseMgDl: number;
}

export interface KhandhaGuardrailEvaluation {
  failClosed: boolean;
  reasons: string[];
  criticalAlertRequired: boolean;
}

export interface KhandhaCycleLogEntry {
  seq: number;
  timestamp: string;
  fromStage: KhandhaStageId;
  toStage: KhandhaStageId;
  outcome: "PROCEED" | "BRAKE_FAIL_CLOSED" | "VOID_FLUSH";
  stimulusLabel: string;
  tempC: number;
  egfrMlMin: number;
  lyapunovDot: number;
  digestFnv1a64: string;
}

export interface KhandhaLoopState {
  currentStage: KhandhaStageId;
  cycleCount: number;
  workingBuffer: {
    stimulusLabel: string;
    capturedAt: string;
    telemetry: KhandhaTelemetryInput;
    heldSafetyPct: number;
  } | null;
  lastEvaluation: KhandhaGuardrailEvaluation;
  ledger: KhandhaCycleLogEntry[];
  lineageDefinitions: Record<KhandhaStageId, KhandhaStageLineageDefinition>;
}

export const DEFAULT_KHANDHA_TELEMETRY: KhandhaTelemetryInput = {
  stimulusLabel: "Cardiac Telemetry Checkup · S.E.33 Sync",
  tempC: 37.0,
  egfrMlMin: 92.0,
  lyapunovDot: -0.24,
  glucoseMgDl: 98.0,
};

export function evaluateKhandhaGuardrails(
  input: KhandhaTelemetryInput
): KhandhaGuardrailEvaluation {
  const reasons: string[] = [];

  if (!Number.isFinite(input.tempC) || input.tempC < 35.0 || input.tempC > 40.0) {
    reasons.push(
      `Thermal Clamp Violation: ${input.tempC.toFixed(1)} °C outside [35.0..40.0] °C`
    );
  }
  if (!Number.isFinite(input.egfrMlMin) || input.egfrMlMin < 30.0) {
    reasons.push(
      `Renal Fail-Closed Gate: eGFR ${input.egfrMlMin.toFixed(1)} < 30.0 mL/min`
    );
  }
  if (!Number.isFinite(input.lyapunovDot) || input.lyapunovDot >= 0) {
    reasons.push(
      `Stability Brake: Lyapunov V̇(x) = ${input.lyapunovDot.toFixed(3)} ≥ 0`
    );
  }

  const criticalAlertRequired =
    Number.isFinite(input.glucoseMgDl) &&
    (input.glucoseMgDl <= 40 || input.glucoseMgDl >= 450);

  if (criticalAlertRequired) {
    reasons.push(
      `CLSI Critical Value Hold: Glucose ${input.glucoseMgDl.toFixed(0)} mg/dL (Ack ≤ 15m)`
    );
  }

  return {
    failClosed: reasons.length > 0,
    reasons,
    criticalAlertRequired,
  };
}

export function createInitialKhandhaState(
  telemetry: KhandhaTelemetryInput = DEFAULT_KHANDHA_TELEMETRY
): KhandhaLoopState {
  const now = new Date().toISOString();
  const evaluation = evaluateKhandhaGuardrails(telemetry);
  const seq = 1;
  const canonical = `${seq}|${now}|INIT|IMPULSE|${telemetry.stimulusLabel}`;
  return {
    currentStage: "IMPULSE",
    cycleCount: 0,
    workingBuffer: {
      stimulusLabel: telemetry.stimulusLabel,
      capturedAt: now,
      telemetry: { ...telemetry },
      heldSafetyPct: 100,
    },
    lastEvaluation: evaluation,
    ledger: [
      {
        seq,
        timestamp: now,
        fromStage: "IMPULSE",
        toStage: "IMPULSE",
        outcome: "PROCEED",
        stimulusLabel: telemetry.stimulusLabel,
        tempC: telemetry.tempC,
        egfrMlMin: telemetry.egfrMlMin,
        lyapunovDot: telemetry.lyapunovDot,
        digestFnv1a64: fnv1a64Hex(canonical),
      },
    ],
    lineageDefinitions: createDefaultLineageDefinitions(),
  };
}

export function advanceKhandhaStage(
  state: KhandhaLoopState,
  telemetry: KhandhaTelemetryInput,
  timestampIso: string = new Date().toISOString()
): KhandhaLoopState {
  const evaluation = evaluateKhandhaGuardrails(telemetry);
  const nextSeq = state.ledger.length + 1;

  const currentIdx = KHANDHA_STAGES.findIndex((s) => s.id === state.currentStage);
  let nextStage: KhandhaStageId =
    KHANDHA_STAGES[(currentIdx + 1) % KHANDHA_STAGES.length].id;
  let outcome: KhandhaCycleLogEntry["outcome"] = "PROCEED";
  let nextCycleCount = state.cycleCount;
  let nextBuffer: KhandhaLoopState["workingBuffer"] = {
    stimulusLabel: telemetry.stimulusLabel,
    capturedAt: state.workingBuffer?.capturedAt ?? timestampIso,
    telemetry: { ...telemetry },
    heldSafetyPct: 100,
  };

  // Fail-closed brake prevents advancing from WISDOM into ACTION if bounds fail
  if (state.currentStage === "WISDOM" && evaluation.failClosed) {
    nextStage = "WISDOM";
    outcome = "BRAKE_FAIL_CLOSED";
  } else if (state.currentStage === "ACTION") {
    // Entering LEARNING
    nextStage = "LEARNING";
    outcome = "PROCEED";
  } else if (state.currentStage === "LEARNING") {
    // Complete cycle: flush transient buffer to Stateless Void & start fresh IMPULSE slot
    nextStage = "IMPULSE";
    outcome = "VOID_FLUSH";
    nextCycleCount += 1;
    nextBuffer = null;
  }

  const canonical = `${nextSeq}|${timestampIso}|${state.currentStage}->${nextStage}|${outcome}|${telemetry.stimulusLabel}`;
  const entry: KhandhaCycleLogEntry = {
    seq: nextSeq,
    timestamp: timestampIso,
    fromStage: state.currentStage,
    toStage: nextStage,
    outcome,
    stimulusLabel: telemetry.stimulusLabel,
    tempC: telemetry.tempC,
    egfrMlMin: telemetry.egfrMlMin,
    lyapunovDot: telemetry.lyapunovDot,
    digestFnv1a64: fnv1a64Hex(canonical),
  };

  return {
    currentStage: nextStage,
    cycleCount: nextCycleCount,
    workingBuffer: nextBuffer,
    lastEvaluation: evaluation,
    ledger: [entry, ...state.ledger],
    lineageDefinitions:
      state.lineageDefinitions ?? createDefaultLineageDefinitions(),
  };
}

export function transitionToKhandhaStage(
  state: KhandhaLoopState,
  targetStage: KhandhaStageId,
  telemetry: KhandhaTelemetryInput,
  timestampIso: string = new Date().toISOString()
): KhandhaLoopState {
  const evaluation = evaluateKhandhaGuardrails(telemetry);
  const nextSeq = state.ledger.length + 1;

  let resolvedStage: KhandhaStageId = targetStage;
  let outcome: KhandhaCycleLogEntry["outcome"] = "PROCEED";
  let nextCycleCount = state.cycleCount;
  let nextBuffer: KhandhaLoopState["workingBuffer"] = {
    stimulusLabel: telemetry.stimulusLabel,
    capturedAt: state.workingBuffer?.capturedAt ?? timestampIso,
    telemetry: { ...telemetry },
    heldSafetyPct: 100,
  };

  if ((targetStage === "ACTION" || targetStage === "LEARNING") && evaluation.failClosed) {
    resolvedStage = "WISDOM";
    outcome = "BRAKE_FAIL_CLOSED";
  } else if (state.currentStage === "LEARNING" && targetStage === "IMPULSE") {
    outcome = "VOID_FLUSH";
    nextCycleCount += 1;
    nextBuffer = null;
  }

  const canonical = `${nextSeq}|${timestampIso}|${state.currentStage}->${resolvedStage}|${outcome}|${telemetry.stimulusLabel}`;
  const entry: KhandhaCycleLogEntry = {
    seq: nextSeq,
    timestamp: timestampIso,
    fromStage: state.currentStage,
    toStage: resolvedStage,
    outcome,
    stimulusLabel: telemetry.stimulusLabel,
    tempC: telemetry.tempC,
    egfrMlMin: telemetry.egfrMlMin,
    lyapunovDot: telemetry.lyapunovDot,
    digestFnv1a64: fnv1a64Hex(canonical),
  };

  return {
    currentStage: resolvedStage,
    cycleCount: nextCycleCount,
    workingBuffer: nextBuffer,
    lastEvaluation: evaluation,
    ledger: [entry, ...state.ledger],
    lineageDefinitions:
      state.lineageDefinitions ?? createDefaultLineageDefinitions(),
  };
}

/**
 * Append-only enrichment of a stage's Dhamma lineage definition in persistent state (ADD MORE, NEVER ERASE).
 */
export function appendStageLineageNote(
  state: KhandhaLoopState,
  stageId: KhandhaStageId,
  note: string
): KhandhaLoopState {
  const trimmed = note.trim();
  if (!trimmed) return state;
  const baseDefs = state.lineageDefinitions ?? createDefaultLineageDefinitions();
  const target = baseDefs[stageId];
  return {
    ...state,
    lineageDefinitions: {
      ...baseDefs,
      [stageId]: {
        ...target,
        customNotes: [...(target.customNotes ?? []), trimmed],
      },
    },
  };
}

export const KHANDHA_LOOP_STORAGE_KEY = "ekadonis_khandha_loop_state_v1";

export function isValidKhandhaStage(stage: unknown): stage is KhandhaStageId {
  return (
    stage === "IMPULSE" ||
    stage === "BUFFER" ||
    stage === "WISDOM" ||
    stage === "ACTION" ||
    stage === "LEARNING"
  );
}

export function loadPersistedKhandhaBundle(): {
  state: KhandhaLoopState;
  telemetry: KhandhaTelemetryInput;
} {
  const fallbackTelemetry = { ...DEFAULT_KHANDHA_TELEMETRY };
  const fallbackState = createInitialKhandhaState(fallbackTelemetry);

  try {
    if (typeof localStorage === "undefined") {
      return { state: fallbackState, telemetry: fallbackTelemetry };
    }
    const raw = localStorage.getItem(KHANDHA_LOOP_STORAGE_KEY);
    if (!raw) {
      return { state: fallbackState, telemetry: fallbackTelemetry };
    }
    const parsed = JSON.parse(raw) as {
      state?: Partial<KhandhaLoopState>;
      telemetry?: Partial<KhandhaTelemetryInput>;
    };

    const telemetry: KhandhaTelemetryInput = {
      stimulusLabel:
        typeof parsed.telemetry?.stimulusLabel === "string" &&
        parsed.telemetry.stimulusLabel.length > 0
          ? parsed.telemetry.stimulusLabel
          : fallbackTelemetry.stimulusLabel,
      tempC:
        typeof parsed.telemetry?.tempC === "number" &&
        Number.isFinite(parsed.telemetry.tempC)
          ? parsed.telemetry.tempC
          : fallbackTelemetry.tempC,
      egfrMlMin:
        typeof parsed.telemetry?.egfrMlMin === "number" &&
        Number.isFinite(parsed.telemetry.egfrMlMin)
          ? parsed.telemetry.egfrMlMin
          : fallbackTelemetry.egfrMlMin,
      lyapunovDot:
        typeof parsed.telemetry?.lyapunovDot === "number" &&
        Number.isFinite(parsed.telemetry.lyapunovDot)
          ? parsed.telemetry.lyapunovDot
          : fallbackTelemetry.lyapunovDot,
      glucoseMgDl:
        typeof parsed.telemetry?.glucoseMgDl === "number" &&
        Number.isFinite(parsed.telemetry.glucoseMgDl)
          ? parsed.telemetry.glucoseMgDl
          : fallbackTelemetry.glucoseMgDl,
    };

    const rawState = parsed.state;
    if (!rawState || !isValidKhandhaStage(rawState.currentStage)) {
      return {
        state: createInitialKhandhaState(telemetry),
        telemetry,
      };
    }

    const defaultDefs = createDefaultLineageDefinitions();
    const rawDefs = rawState.lineageDefinitions as
      | Partial<Record<KhandhaStageId, Partial<KhandhaStageLineageDefinition>>>
      | undefined;
    const mergedDefs = { ...defaultDefs };
    if (rawDefs && typeof rawDefs === "object") {
      for (const stage of KHANDHA_STAGES) {
        const saved = rawDefs[stage.id];
        if (saved && typeof saved === "object") {
          mergedDefs[stage.id] = {
            ...defaultDefs[stage.id],
            customNotes: Array.isArray(saved.customNotes)
              ? saved.customNotes.filter((n): n is string => typeof n === "string" && n.length > 0)
              : [],
          };
        }
      }
    }

    const hydratedState: KhandhaLoopState = {
      currentStage: rawState.currentStage,
      cycleCount:
        typeof rawState.cycleCount === "number" && Number.isFinite(rawState.cycleCount)
          ? Math.max(0, Math.floor(rawState.cycleCount))
          : 0,
      workingBuffer: rawState.workingBuffer ?? null,
      lastEvaluation: evaluateKhandhaGuardrails(telemetry),
      ledger: Array.isArray(rawState.ledger) && rawState.ledger.length > 0
        ? rawState.ledger
        : fallbackState.ledger,
      lineageDefinitions: mergedDefs,
    };

    return { state: hydratedState, telemetry };
  } catch {
    return { state: fallbackState, telemetry: fallbackTelemetry };
  }
}

export function savePersistedKhandhaBundle(
  state: KhandhaLoopState,
  telemetry: KhandhaTelemetryInput
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      KHANDHA_LOOP_STORAGE_KEY,
      JSON.stringify({ state, telemetry })
    );
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

export interface FetchedStageLineageResult {
  stageId: KhandhaStageId;
  stageName: KhandhaStageName;
  definition: KhandhaStageLineageDefinition;
  source: "localStorage" | "state" | "json-map";
  fetchedAtIso: string;
}

/**
 * Asynchronously fetches a Khandha stage's Dhamma lineage definition from the stage-name JSON map
 * (KHANDHA_STAGE_DEFINITIONS_JSON[stageName]), enriched with any persisted localStorage / in-memory
 * state notes under ADD_MORE_NEVER_ERASE.
 */
export async function fetchStageDefinitionByNameAsync(
  stageName: KhandhaStageName,
  fallbackState?: KhandhaLoopState
): Promise<FetchedStageLineageResult> {
  await Promise.resolve();

  const stageId = STAGE_NAME_TO_ID[stageName];
  const jsonBase = KHANDHA_STAGE_DEFINITIONS_JSON[stageName];
  const stateDef = fallbackState?.lineageDefinitions?.[stageId];

  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(KHANDHA_LOOP_STORAGE_KEY);
      if (raw) {
        const bundle = loadPersistedKhandhaBundle();
        const persistedDef = bundle.state.lineageDefinitions?.[stageId] ?? jsonBase;
        const mergedNotes = Array.from(
          new Set([
            ...(jsonBase.customNotes ?? []),
            ...(persistedDef.customNotes ?? []),
            ...(stateDef?.customNotes ?? []),
          ])
        );
        return {
          stageId,
          stageName,
          definition: {
            ...jsonBase,
            ...persistedDef,
            customNotes: mergedNotes,
          },
          source: "localStorage",
          fetchedAtIso: new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fall back to in-memory state or JSON dictionary below
  }

  if (stateDef) {
    return {
      stageId,
      stageName,
      definition: {
        ...jsonBase,
        ...stateDef,
        customNotes: Array.from(
          new Set([...(jsonBase.customNotes ?? []), ...(stateDef.customNotes ?? [])])
        ),
      },
      source: "state",
      fetchedAtIso: new Date().toISOString(),
    };
  }

  return {
    stageId,
    stageName,
    definition: jsonBase,
    source: "json-map",
    fetchedAtIso: new Date().toISOString(),
  };
}

/**
 * Asynchronously fetches a Khandha stage's Dhamma lineage definition by stage ID.
 */
export async function fetchStageLineageDefinitionAsync(
  stageId: KhandhaStageId,
  fallbackState?: KhandhaLoopState
): Promise<FetchedStageLineageResult> {
  return fetchStageDefinitionByNameAsync(STAGE_ID_TO_NAME[stageId], fallbackState);
}

const BASE24_ALPHABET = "0123456789ABCDEFGHIJKLMN";

export function encodeBase24(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0";
  let n = Math.floor(value);
  if (n === 0) return "0";
  let out = "";
  while (n > 0) {
    out = BASE24_ALPHABET[n % 24] + out;
    n = Math.floor(n / 24);
  }
  return out;
}

export interface RealtimeTimeCellSnapshot {
  utcIso: string;
  bkkTime: string;
  unixMs: number;
  b24Epoch: string;
  currentStage: KhandhaStageId;
  cycleCount: number;
}

export function buildRealtimeTimeCellSnapshot(
  nowMs: number,
  state: Pick<KhandhaLoopState, "currentStage" | "cycleCount">
): RealtimeTimeCellSnapshot {
  const safeMs = Number.isFinite(nowMs) ? Math.max(0, Math.floor(nowMs)) : 0;
  const epochSec = Math.floor(safeMs / 1000);
  const utcIso = new Date(safeMs).toISOString();
  const bkkDate = new Date(safeMs + 7 * 3600 * 1000);
  const bkkTime = `${bkkDate.toISOString().slice(0, 19)}+07:00`;

  return {
    utcIso,
    bkkTime,
    unixMs: safeMs,
    b24Epoch: encodeBase24(epochSec),
    currentStage: state.currentStage,
    cycleCount: state.cycleCount,
  };
}

