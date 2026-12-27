import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 40 — CELLULAR ENERGY SENSING, ADAPTATION & DEATH ENGINE]
// DIGITAL_SIMULATION_ONLY=TRUE | BIOLOGICAL_ACTION=DISABLED | WET_LAB=DISABLED
// MASTER_BOARD=NS-TC-000001 | MASTER_CELL_COUNT=1 (INVARIANT)
// ============================================================================

export const CELLULAR_ENERGY_STRESS_STORAGE_KEY =
  "ekadonis_ns_tc_000001_cellular_energy_stress_v1";

export const CELLULAR_ENERGY_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "CELLULAR_ENERGY_STRESS_RESPONSE_ENGINE",
  mode: "DIGITAL_SIMULATION_ONLY",
  noFabricatedData: true,
  biologicalAction: "DISABLED",
  wetLabOperation: "DISABLED",
  storage: "APPEND_ONLY",
} as const;

export type EnergyStressScenarioId =
  | "HOMEOSTASIS"
  | "MODERATE_ENERGY_STRESS"
  | "MITOPHAGY_RESCUE"
  | "PROGRAMMED_APOPTOSIS"
  | "ATP_COLLAPSE_NECROSIS"
  | "FERROPTOSIS_CASCADE";

export interface CellularEnergyInput {
  atpLevel: number; // 0..100 %
  oxygenLevel: number; // 0..100 %
  mitoMembranePotential: number; // 0..100 % (Delta Psi m)
  rosLoad: number; // 0..100 %
  lipidPeroxidation: number; // 0..100 %
  gpx4Activity: number; // 0..100 %
  dnaDamageLoad: number; // 0..100 %
}

export type DeltaPsiStatus = "NORMAL" | "DEPOLARIZING" | "COLLAPSED";
export type MetabolicMode =
  | "OXPHOS_BALANCED"
  | "AMPK_GLYCOLYTIC_ASSIST"
  | "HIF1A_ANAEROBIC_SHIFT"
  | "ENERGY_CRISIS";
export type MitoDynamicsMode =
  | "BALANCED"
  | "FUSION_COMPENSATION"
  | "FISSION_SEGREGATION";

export type CellOutcomeState =
  | "HOMEOSTASIS"
  | "ADAPTIVE_SURVIVAL"
  | "APOPTOSIS"
  | "FERROPTOSIS"
  | "PARTHANATOS"
  | "NECROSIS_ATP_COLLAPSE";

export interface CellularEnergyEvaluation {
  input: CellularEnergyInput;
  sensors: {
    ampkActivity: number; // 0..100
    mtorC1Activity: number; // 0..100
    sirt1NadRatio: number; // 0..100
    hif1AlphaStabilized: boolean;
    deltaPsiStatus: DeltaPsiStatus;
  };
  adaptation: {
    metabolicMode: MetabolicMode;
    pgc1AlphaBiogenesis: number; // 0..100
    mitoDynamics: MitoDynamicsMode;
    glycolyticFluxBoostPct: number;
  };
  protection: {
    mdvBuddingActive: boolean;
    mitophagyPink1Parkin: boolean;
    nrf2AntioxidantScore: number; // 0..100
    uprMtActive: boolean;
    cellCycleArrested: boolean;
  };
  outcome: {
    state: CellOutcomeState;
    atpSufficientForApoptosis: boolean;
    severityScore: number; // 0..100
    survivalProbabilityPct: number; // 0..100
    activePathways: string[];
    summaryTh: string;
  };
}

export interface EnergyTrajectoryPoint {
  step: number;
  atpLevel: number;
  ampkActivity: number;
  rosLoad: number;
  mitoMembranePotential: number;
  outcome: CellOutcomeState;
}

export const SCENARIO_PRESETS: Record<
  EnergyStressScenarioId,
  { label: string; labelTh: string; input: CellularEnergyInput }
> = {
  HOMEOSTASIS: {
    label: "Homeostasis",
    labelTh: "สมดุลพลังงานปกติ (Homeostasis)",
    input: {
      atpLevel: 92,
      oxygenLevel: 95,
      mitoMembranePotential: 92,
      rosLoad: 12,
      lipidPeroxidation: 10,
      gpx4Activity: 90,
      dnaDamageLoad: 5,
    },
  },
  MODERATE_ENERGY_STRESS: {
    label: "AMPK + HIF-1a + MDV",
    labelTh: "ขาดพลังงาน/ออกซิเจนปานกลาง (AMPK + HIF-1α + MDV)",
    input: {
      atpLevel: 48,
      oxygenLevel: 24,
      mitoMembranePotential: 62,
      rosLoad: 42,
      lipidPeroxidation: 25,
      gpx4Activity: 78,
      dnaDamageLoad: 22,
    },
  },
  MITOPHAGY_RESCUE: {
    label: "Mitophagy Rescue",
    labelTh: "ปกป้องด้วย Mitophagy & NRF2",
    input: {
      atpLevel: 42,
      oxygenLevel: 65,
      mitoMembranePotential: 38,
      rosLoad: 64,
      lipidPeroxidation: 42,
      gpx4Activity: 68,
      dnaDamageLoad: 45,
    },
  },
  PROGRAMMED_APOPTOSIS: {
    label: "Apoptosis (ATP >= 25%)",
    labelTh: "Apoptosis (มี ATP เพียงพอสำหรับ Caspase)",
    input: {
      atpLevel: 40,
      oxygenLevel: 55,
      mitoMembranePotential: 18,
      rosLoad: 74,
      lipidPeroxidation: 45,
      gpx4Activity: 58,
      dnaDamageLoad: 72,
    },
  },
  ATP_COLLAPSE_NECROSIS: {
    label: "Necrosis (ATP Collapse)",
    labelTh: "Necrosis (ATP หมดเฉียบพลัน < 15%)",
    input: {
      atpLevel: 8,
      oxygenLevel: 10,
      mitoMembranePotential: 12,
      rosLoad: 82,
      lipidPeroxidation: 55,
      gpx4Activity: 40,
      dnaDamageLoad: 65,
    },
  },
  FERROPTOSIS_CASCADE: {
    label: "Ferroptosis Cascade",
    labelTh: "Ferroptosis (Lipid Peroxidation + GPX4 ล้มเหลว)",
    input: {
      atpLevel: 52,
      oxygenLevel: 70,
      mitoMembranePotential: 48,
      rosLoad: 85,
      lipidPeroxidation: 86,
      gpx4Activity: 14,
      dnaDamageLoad: 35,
    },
  },
};

function clampPct(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Math.round(v * 10) / 10));
}

export function normalizeEnergyInput(
  raw: CellularEnergyInput
): CellularEnergyInput {
  return {
    atpLevel: clampPct(raw.atpLevel),
    oxygenLevel: clampPct(raw.oxygenLevel),
    mitoMembranePotential: clampPct(raw.mitoMembranePotential),
    rosLoad: clampPct(raw.rosLoad),
    lipidPeroxidation: clampPct(raw.lipidPeroxidation),
    gpx4Activity: clampPct(raw.gpx4Activity),
    dnaDamageLoad: clampPct(raw.dnaDamageLoad),
  };
}

export function evaluateCellularEnergyResponse(
  rawInput: CellularEnergyInput
): CellularEnergyEvaluation {
  const input = normalizeEnergyInput(rawInput);

  // Stage 1: Sensing
  const ampkActivity = clampPct((100 - input.atpLevel) * 1.05 + (input.oxygenLevel < 30 ? 15 : 0));
  const mtorC1Activity = clampPct(
    input.atpLevel * 0.75 + input.oxygenLevel * 0.25 - ampkActivity * 0.65
  );
  const sirt1NadRatio = clampPct(
    Math.min(100, 35 + ampkActivity * 0.55 - (input.dnaDamageLoad > 80 ? 45 : 0))
  );
  const hif1AlphaStabilized = input.oxygenLevel < 30;
  const deltaPsiStatus: DeltaPsiStatus =
    input.mitoMembranePotential >= 65
      ? "NORMAL"
      : input.mitoMembranePotential >= 35
      ? "DEPOLARIZING"
      : "COLLAPSED";

  // Stage 2: Adaptation
  let metabolicMode: MetabolicMode = "OXPHOS_BALANCED";
  if (input.atpLevel < 20) {
    metabolicMode = "ENERGY_CRISIS";
  } else if (hif1AlphaStabilized) {
    metabolicMode = "HIF1A_ANAEROBIC_SHIFT";
  } else if (ampkActivity >= 40) {
    metabolicMode = "AMPK_GLYCOLYTIC_ASSIST";
  }

  const pgc1AlphaBiogenesis = clampPct(
    input.atpLevel >= 25
      ? Math.min(100, (ampkActivity * 0.45 + sirt1NadRatio * 0.45) * (input.atpLevel / 60))
      : 5
  );

  const mitoDynamics: MitoDynamicsMode =
    deltaPsiStatus === "NORMAL"
      ? ampkActivity >= 40
        ? "FUSION_COMPENSATION"
        : "BALANCED"
      : "FISSION_SEGREGATION";

  const glycolyticFluxBoostPct = clampPct(
    (hif1AlphaStabilized ? 55 : 0) + (ampkActivity >= 40 ? ampkActivity * 0.45 : 0)
  );

  // Stage 3: Protection & Quality Control
  const mdvBuddingActive = input.rosLoad >= 30 && input.mitoMembranePotential >= 40;
  const mitophagyPink1Parkin =
    input.mitoMembranePotential < 50 && input.atpLevel >= 20;
  const nrf2AntioxidantScore = clampPct(
    input.rosLoad * 0.85 * (input.gpx4Activity / 100) + (input.rosLoad >= 25 ? 15 : 5)
  );
  const uprMtActive = input.rosLoad >= 40 || input.mitoMembranePotential < 60;
  const cellCycleArrested = ampkActivity >= 55 || input.dnaDamageLoad >= 40;

  // Stage 4: Outcome / Cell Death Decision
  const atpSufficientForApoptosis = input.atpLevel >= 25;
  const activePathways: string[] = [];

  if (ampkActivity >= 40) activePathways.push("AMPK");
  if (mtorC1Activity >= 50) activePathways.push("mTORC1");
  if (hif1AlphaStabilized) activePathways.push("HIF-1a");
  if (pgc1AlphaBiogenesis >= 35) activePathways.push("PGC-1a");
  if (mdvBuddingActive) activePathways.push("MDV_CLEARANCE");
  if (mitophagyPink1Parkin) activePathways.push("PINK1/Parkin_MITOPHAGY");
  if (uprMtActive) activePathways.push("UPRmt");
  if (nrf2AntioxidantScore >= 35) activePathways.push("NRF2_ANTIOXIDANT");
  if (cellCycleArrested) activePathways.push("CELL_CYCLE_ARREST");

  let outcomeState: CellOutcomeState = "HOMEOSTASIS";
  let summaryTh =
    "พลังงานสมดุล (ATP และ ΔΨm ปกติ) เซลล์ใช้ OXPHOS เป็นหลัก";

  if (input.atpLevel < 15) {
    outcomeState = "NECROSIS_ATP_COLLAPSE";
    activePathways.push("ION_PUMP_FAILURE", "NECROSIS");
    summaryTh =
      "ATP ลดลงต่ำกว่าเกณฑ์วิกฤต (<15%) ปั๊มไอออนล้มเหลว เซลล์เข้าสู่ Necrosis";
  } else if (input.lipidPeroxidation >= 75 && input.gpx4Activity <= 25) {
    outcomeState = "FERROPTOSIS";
    activePathways.push("LIPID_PEROXIDATION", "GPX4_FAILURE", "FERROPTOSIS");
    summaryTh =
      "ลิพิดเปอร์ออกซิเดชันสูงร่วมกับ GPX4 ล้มเหลว เซลล์เข้าสู่ Ferroptosis";
  } else if (input.dnaDamageLoad >= 85 && input.atpLevel < 35) {
    outcomeState = "PARTHANATOS";
    activePathways.push("PARP1_NAD_DEPLETION", "PARTHANATOS");
    summaryTh =
      "ดีเอ็นเอเสียหายรุนแรงจน PARP-1 ใช้ NAD+/ATP หมด เซลล์เข้าสู่ Parthanatos";
  } else if (
    atpSufficientForApoptosis &&
    (input.mitoMembranePotential < 25 ||
      (input.dnaDamageLoad >= 65 && input.mitoMembranePotential < 35))
  ) {
    outcomeState = "APOPTOSIS";
    activePathways.push("MOMP_CYTOCHROME_C", "CASPASE_9_3_APOPTOSIS");
    summaryTh =
      "ไมโทคอนเดรียเสียหายถาวรแต่ยังมี ATP เพียงพอ (>=25%) เซลล์เปิด MOMP/Cytochrome c เข้าสู่ Apoptosis อย่างเป็นระเบียบ";
  } else if (
    ampkActivity >= 35 ||
    hif1AlphaStabilized ||
    mdvBuddingActive ||
    mitophagyPink1Parkin ||
    cellCycleArrested
  ) {
    outcomeState = "ADAPTIVE_SURVIVAL";
    summaryTh =
      "ตรวจพบความเครียดพลังงาน เซลล์เปิดสวิตช์ปรับตัว (AMPK/HIF-1α/MDV/Mitophagy) เพื่อรักษาความอยู่รอด";
  }

  const severityScore = clampPct(
    (100 - input.atpLevel) * 0.35 +
      (100 - input.mitoMembranePotential) * 0.25 +
      input.rosLoad * 0.15 +
      input.dnaDamageLoad * 0.15 +
      input.lipidPeroxidation * 0.1
  );

  const survivalProbabilityPct =
    outcomeState === "NECROSIS_ATP_COLLAPSE"
      ? 2
      : outcomeState === "APOPTOSIS" ||
        outcomeState === "FERROPTOSIS" ||
        outcomeState === "PARTHANATOS"
      ? 8
      : clampPct(100 - severityScore * 0.72);

  return {
    input,
    sensors: {
      ampkActivity,
      mtorC1Activity,
      sirt1NadRatio,
      hif1AlphaStabilized,
      deltaPsiStatus,
    },
    adaptation: {
      metabolicMode,
      pgc1AlphaBiogenesis,
      mitoDynamics,
      glycolyticFluxBoostPct,
    },
    protection: {
      mdvBuddingActive,
      mitophagyPink1Parkin,
      nrf2AntioxidantScore,
      uprMtActive,
      cellCycleArrested,
    },
    outcome: {
      state: outcomeState,
      atpSufficientForApoptosis,
      severityScore,
      survivalProbabilityPct,
      activePathways,
      summaryTh,
    },
  };
}

export function simulateEnergyTrajectory(
  scenarioId: EnergyStressScenarioId,
  steps: number = 10
): EnergyTrajectoryPoint[] {
  const base = SCENARIO_PRESETS[scenarioId].input;
  const homeo = SCENARIO_PRESETS.HOMEOSTASIS.input;
  const totalSteps = Math.max(2, Math.min(20, steps));
  const points: EnergyTrajectoryPoint[] = [];

  for (let s = 0; s < totalSteps; s++) {
    const t = s / (totalSteps - 1);
    const interpolated: CellularEnergyInput = {
      atpLevel: homeo.atpLevel + (base.atpLevel - homeo.atpLevel) * t,
      oxygenLevel: homeo.oxygenLevel + (base.oxygenLevel - homeo.oxygenLevel) * t,
      mitoMembranePotential:
        homeo.mitoMembranePotential +
        (base.mitoMembranePotential - homeo.mitoMembranePotential) * t,
      rosLoad: homeo.rosLoad + (base.rosLoad - homeo.rosLoad) * t,
      lipidPeroxidation:
        homeo.lipidPeroxidation +
        (base.lipidPeroxidation - homeo.lipidPeroxidation) * t,
      gpx4Activity: homeo.gpx4Activity + (base.gpx4Activity - homeo.gpx4Activity) * t,
      dnaDamageLoad:
        homeo.dnaDamageLoad + (base.dnaDamageLoad - homeo.dnaDamageLoad) * t,
    };
    const ev = evaluateCellularEnergyResponse(interpolated);
    points.push({
      step: s,
      atpLevel: ev.input.atpLevel,
      ampkActivity: ev.sensors.ampkActivity,
      rosLoad: ev.input.rosLoad,
      mitoMembranePotential: ev.input.mitoMembranePotential,
      outcome: ev.outcome.state,
    });
  }
  return points;
}

// ---------- Append-Only SHA-256 Ledger & Export Summary ----------
export interface CellularEnergyLedgerEntry {
  seq: number;
  dedupKey: string;
  category: "SENSING" | "ADAPTATION" | "PROTECTION" | "CELL_DEATH_DECISION";
  outcome: CellOutcomeState;
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface CellularEnergyExportSummary {
  masterBoard: string;
  moduleId: string;
  masterTimeCellCount: number;
  atpLevel: number;
  ampkActivity: number;
  metabolicMode: MetabolicMode;
  outcomeState: CellOutcomeState;
  survivalProbabilityPct: number;
  activePathwaysCount: number;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildPayload(e: Omit<CellularEnergyLedgerEntry, "hash">): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    category: e.category,
    outcome: e.outcome,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialCellularEnergyLedger(): CellularEnergyLedgerEntry[] {
  const b1: Omit<CellularEnergyLedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "CELL_ENERGY:ENGINE_INIT_NS_TC_000001",
    category: "SENSING",
    outcome: "ADAPTIVE_SURVIVAL",
    summary:
      "Initialized 4-stage Cellular Energy Stress Response Engine (AMPK/mTORC1/HIF-1a/MDV/Mitophagy/Apoptosis/Necrosis/Ferroptosis); DIGITAL_SIMULATION_ONLY=TRUE.",
    recordedAtUtc: "2026-12-17T05:31:00.000Z",
    prevHash: "GENESIS_NS_TC_000001_CELL_ENERGY_STRESS",
  };
  const h1 = sha256Hex(buildPayload(b1));
  return [{ ...b1, hash: h1 }];
}

export function appendCellularEnergyEntry(
  ledger: readonly CellularEnergyLedgerEntry[],
  input: {
    category: CellularEnergyLedgerEntry["category"];
    outcome: CellOutcomeState;
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): {
  appended: boolean;
  duplicateBlocked: boolean;
  reason: string;
  ledger: CellularEnergyLedgerEntry[];
} {
  const clean = input.summary.trim();
  if (!clean) {
    return {
      appended: false,
      duplicateBlocked: false,
      reason: "Summary cannot be empty.",
      ledger: [...ledger],
    };
  }
  const dedupKey =
    input.dedupKey?.trim() || `${input.category}:${input.outcome}:${clean.toUpperCase()}`;
  const isDup = ledger.some(
    (item) =>
      item.dedupKey === dedupKey ||
      (item.category === input.category && item.summary === clean)
  );
  if (isDup) {
    return {
      appended: false,
      duplicateBlocked: true,
      reason: `DUPLICATE_CHECK=ENABLED: Blocked duplicate entry (${dedupKey}).`,
      ledger: [...ledger],
    };
  }
  const prev = ledger[ledger.length - 1];
  const seq = (prev?.seq ?? 0) + 1;
  const now = input.nowDate ?? new Date();
  const base: Omit<CellularEnergyLedgerEntry, "hash"> = {
    seq,
    dedupKey,
    category: input.category,
    outcome: input.outcome,
    summary: clean,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_CELL_ENERGY_STRESS",
  };
  const hash = sha256Hex(buildPayload(base));
  return {
    appended: true,
    duplicateBlocked: false,
    reason: `Appended seq #${seq} (${dedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifyCellularEnergyLedger(
  ledger: readonly CellularEnergyLedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty ledger." };
  }
  const keys = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (keys.has(e.dedupKey)) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Dup at seq ${e.seq}` };
    }
    keys.add(e.dedupKey);
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_CELL_ENERGY_STRESS") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Invalid genesis prevHash" };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}` };
    }
    const expected = sha256Hex(
      buildPayload({
        seq: e.seq,
        dedupKey: e.dedupKey,
        category: e.category,
        outcome: e.outcome,
        summary: e.summary,
        recordedAtUtc: e.recordedAtUtc,
        prevHash: e.prevHash,
      })
    );
    if (e.hash !== expected) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Hash mismatch at seq ${e.seq}` };
    }
  }
  return { valid: true, totalEntries: ledger.length, headHash: ledger[ledger.length - 1].hash };
}

export function summarizeCellularEnergyForExport(
  evaluation: CellularEnergyEvaluation,
  ledger: readonly CellularEnergyLedgerEntry[]
): CellularEnergyExportSummary {
  const vfy = verifyCellularEnergyLedger(ledger);
  return {
    masterBoard: CELLULAR_ENERGY_GOVERNANCE.masterBoard,
    moduleId: CELLULAR_ENERGY_GOVERNANCE.moduleId,
    masterTimeCellCount: CELLULAR_ENERGY_GOVERNANCE.masterTimeCellCount,
    atpLevel: evaluation.input.atpLevel,
    ampkActivity: evaluation.sensors.ampkActivity,
    metabolicMode: evaluation.adaptation.metabolicMode,
    outcomeState: evaluation.outcome.state,
    survivalProbabilityPct: evaluation.outcome.survivalProbabilityPct,
    activePathwaysCount: evaluation.outcome.activePathways.length,
    totalEntries: vfy.totalEntries,
    valid: vfy.valid,
    headHash: vfy.headHash,
  };
}

export function loadPersistedCellularEnergyBundle(): {
  ledger: CellularEnergyLedgerEntry[];
  summary: CellularEnergyExportSummary | null;
} {
  try {
    if (typeof localStorage === "undefined") {
      return { ledger: createInitialCellularEnergyLedger(), summary: null };
    }
    const raw = localStorage.getItem(CELLULAR_ENERGY_STRESS_STORAGE_KEY);
    if (!raw) {
      return { ledger: createInitialCellularEnergyLedger(), summary: null };
    }
    const parsed = JSON.parse(raw) as {
      ledger?: CellularEnergyLedgerEntry[];
      summary?: CellularEnergyExportSummary;
    };
    const validLedger =
      Array.isArray(parsed.ledger) &&
      parsed.ledger.length > 0 &&
      verifyCellularEnergyLedger(parsed.ledger).valid
        ? parsed.ledger
        : createInitialCellularEnergyLedger();
    return { ledger: validLedger, summary: parsed.summary ?? null };
  } catch {
    return { ledger: createInitialCellularEnergyLedger(), summary: null };
  }
}

export function savePersistedCellularEnergyBundle(
  ledger: readonly CellularEnergyLedgerEntry[],
  summary: CellularEnergyExportSummary
): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(
        CELLULAR_ENERGY_STRESS_STORAGE_KEY,
        JSON.stringify({ ledger, summary })
      );
    }
  } catch {
    // ignore
  }
}

export function readPersistedCellularEnergyExportSummary(): CellularEnergyExportSummary | null {
  return loadPersistedCellularEnergyBundle().summary;
}

export function buildCellularEnergySe33Frame(
  evaluation: CellularEnergyEvaluation,
  ledger: readonly CellularEnergyLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const vfy = verifyCellularEnergyLedger(ledger);
  const payload = JSON.stringify({
    mod: "CELL_ENERGY_STRESS",
    atp: evaluation.input.atpLevel,
    ampk: evaluation.sensors.ampkActivity,
    mode: evaluation.adaptation.metabolicMode,
    outcome: evaluation.outcome.state,
    surv: evaluation.outcome.survivalProbabilityPct,
    head: vfy.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_CELLULAR_ENERGY_STRESS");
}

export function runAllCellularEnergyStressSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Homeostasis & Adaptive Survival
  const homeo = evaluateCellularEnergyResponse(SCENARIO_PRESETS.HOMEOSTASIS.input);
  const adapt = evaluateCellularEnergyResponse(
    SCENARIO_PRESETS.MODERATE_ENERGY_STRESS.input
  );
  checks.push({
    id: "CES_01_SENSING_AND_ADAPTATION",
    label: "Detects ATP/O2 drop via AMPK & HIF-1a and triggers MDV + glycolytic adaptation",
    passed:
      homeo.outcome.state === "HOMEOSTASIS" &&
      adapt.outcome.state === "ADAPTIVE_SURVIVAL" &&
      adapt.sensors.hif1AlphaStabilized &&
      adapt.protection.mdvBuddingActive &&
      adapt.adaptation.metabolicMode === "HIF1A_ANAEROBIC_SHIFT",
    detail: `homeo=${homeo.outcome.state}, adapt=${adapt.outcome.state}, mode=${adapt.adaptation.metabolicMode}`,
  });

  // 2. Mitophagy & Protection
  const mito = evaluateCellularEnergyResponse(SCENARIO_PRESETS.MITOPHAGY_RESCUE.input);
  checks.push({
    id: "CES_02_PROTECTION_MITOPHAGY_NRF2",
    label: "Activates PINK1/Parkin mitophagy, NRF2 antioxidant defense & cell cycle arrest",
    passed:
      mito.protection.mitophagyPink1Parkin &&
      mito.protection.uprMtActive &&
      mito.protection.cellCycleArrested &&
      mito.protection.nrf2AntioxidantScore > 40,
    detail: `mitophagy=${mito.protection.mitophagyPink1Parkin}, nrf2=${mito.protection.nrf2AntioxidantScore}`,
  });

  // 3. Programmed Apoptosis vs ATP-Collapse Necrosis
  const apop = evaluateCellularEnergyResponse(
    SCENARIO_PRESETS.PROGRAMMED_APOPTOSIS.input
  );
  const nec = evaluateCellularEnergyResponse(
    SCENARIO_PRESETS.ATP_COLLAPSE_NECROSIS.input
  );
  checks.push({
    id: "CES_03_APOPTOSIS_VS_NECROSIS",
    label: "Distinguishes ATP-dependent Apoptosis (>=25% ATP) from acute-collapse Necrosis (<15%)",
    passed:
      apop.outcome.state === "APOPTOSIS" &&
      apop.outcome.atpSufficientForApoptosis &&
      nec.outcome.state === "NECROSIS_ATP_COLLAPSE" &&
      !nec.outcome.atpSufficientForApoptosis,
    detail: `apop=${apop.outcome.state}, nec=${nec.outcome.state}`,
  });

  // 4. Ferroptosis & Trajectory
  const ferro = evaluateCellularEnergyResponse(
    SCENARIO_PRESETS.FERROPTOSIS_CASCADE.input
  );
  const traj = simulateEnergyTrajectory("PROGRAMMED_APOPTOSIS", 8);
  checks.push({
    id: "CES_04_FERROPTOSIS_AND_TRAJECTORY",
    label: "Detects Ferroptosis cascade and produces finite 8-step trajectory",
    passed:
      ferro.outcome.state === "FERROPTOSIS" &&
      traj.length === 8 &&
      traj.every((p) => Number.isFinite(p.ampkActivity) && Number.isFinite(p.atpLevel)),
    detail: `ferro=${ferro.outcome.state}, trajSteps=${traj.length}`,
  });

  // 5. Append-only SHA-256 ledger duplicate check
  const l0 = createInitialCellularEnergyLedger();
  const dup = appendCellularEnergyEntry(l0, {
    category: "SENSING",
    outcome: "ADAPTIVE_SURVIVAL",
    dedupKey: "CELL_ENERGY:ENGINE_INIT_NS_TC_000001",
    summary: "Duplicate init",
  });
  checks.push({
    id: "CES_05_LEDGER_DUP_GUARD",
    label: "SHA-256 append-only ledger verifies and blocks duplicate keys",
    passed: !dup.appended && dup.duplicateBlocked && verifyCellularEnergyLedger(l0).valid,
    detail: `dupBlocked=${dup.duplicateBlocked}`,
  });

  // 6. S.E.33 frame build & validation
  const frame = buildCellularEnergySe33Frame(adapt, l0, 9971n);
  checks.push({
    id: "CES_06_SE33_FRAME",
    label: "Emits valid S.E.33 telemetry frame (magic 0x33) with Master CELL_COUNT=1",
    passed:
      frame.isValid &&
      frame.header.magic === 0x33 &&
      CELLULAR_ENERGY_GOVERNANCE.masterTimeCellCount === 1,
    detail: `valid=${frame.isValid}, magic=0x${frame.header.magic.toString(16)}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
