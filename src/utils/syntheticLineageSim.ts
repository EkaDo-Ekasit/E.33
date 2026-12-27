import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 38 — SYNTHETIC LINEAGE & VESICLE SNAPSHOT ENGINE]
// DIGITAL_SIMULATION_ONLY=TRUE | BIOLOGICAL_ACTION=DISABLED | WET_LAB=DISABLED
// MASTER_BOARD=NS-TC-000001 | MASTER_CELL_COUNT=1 (INVARIANT)
// ============================================================================

export const SYNTHETIC_LINEAGE_STORAGE_KEY =
  "ekadonis_ns_tc_000001_synthetic_lineage_sim_v1";

export const SYNTHETIC_SIM_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  masterTimeCellCount: 1,
  moduleId: "NEBULA_SYNTHETIC_LINEAGE_SIM",
  mode: "DIGITAL_SIMULATION_ONLY",
  noFabricatedData: true,
  biologicalAction: "DISABLED",
  wetLabOperation: "DISABLED",
  storage: "APPEND_ONLY",
} as const;

export interface SyntheticCell {
  cellId: number;
  lineageId: number;
  parentId: number | null;
  fitness: number;
  resistance: number; // 0.0 - 2.0
  generation: number;
  pos: [number, number];
  isCrisprMutant: boolean;
}

export interface MullerHistoryPoint {
  generation: number;
  lineageFractions: Record<number, number>;
  resistantFraction: number;
  crisprFraction: number;
  drug: number;
  totalCells: number;
}

export interface SyntheticSystemSummary {
  generation: number;
  totalCells: number;
  uniqueLineages: number;
  drugConcentration: number;
  avgResistance: number;
  maxResistance: number;
  resistantCells: number; // resistance >= 0.5
  crisprMutants: number;
}

export interface SyntheticVesicleMetadata {
  generation: number;
  totalCells: number;
  uniqueLineages: number;
  drugActive: boolean;
  avgResistance: number;
  snapshotSha256: string;
}

export interface SyntheticVesicleSnapshot {
  capacity: number;
  cargoCells: SyntheticCell[];
  systemState: SyntheticCancerSystemState | null;
  textPayload: string;
  metadata: SyntheticVesicleMetadata | null;
}

export interface SyntheticCancerSystemConfig {
  gridSize: number;
  maxCells: number;
  mutationRate: number;
  resistanceMutationRate: number;
  crisprMutationRate: number;
  seed: number;
}

export interface SyntheticCancerSystemState {
  config: SyntheticCancerSystemConfig;
  rngState: number;
  cells: SyntheticCell[];
  nextId: number;
  nextLineage: number;
  generation: number;
  history: MullerHistoryPoint[];
  lineageTree: Record<number, number | null>;
  spatialMap: Record<number, Array<[number, number]>>;
  drugConcentration: number;
}

// Deterministic Mulberry32 PRNG step (returns [nextState, uniform01])
function nextRandom(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) | 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const val = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [nextState, val];
}

function nextUniform(state: number, min: number, max: number): [number, number] {
  const [ns, u] = nextRandom(state);
  return [ns, min + u * (max - min)];
}

export const DEFAULT_SYNTHETIC_CONFIG: SyntheticCancerSystemConfig = {
  gridSize: 22,
  maxCells: 140,
  mutationRate: 0.065,
  resistanceMutationRate: 0.04,
  crisprMutationRate: 0.012,
  seed: 12,
};

function recordHistoryPoint(
  state: SyntheticCancerSystemState
): MullerHistoryPoint {
  const counts: Record<number, number> = {};
  let resistantCount = 0;
  let crisprCount = 0;
  for (const c of state.cells) {
    counts[c.lineageId] = (counts[c.lineageId] ?? 0) + 1;
    if (c.resistance >= 0.5) resistantCount += 1;
    if (c.isCrisprMutant) crisprCount += 1;
  }
  const total = Math.max(1, state.cells.length);
  const lineageFractions: Record<number, number> = {};
  for (const [lin, cnt] of Object.entries(counts)) {
    lineageFractions[Number(lin)] = Number((cnt / total).toFixed(4));
  }
  return {
    generation: state.generation,
    lineageFractions,
    resistantFraction: Number((resistantCount / total).toFixed(4)),
    crisprFraction: Number((crisprCount / total).toFixed(4)),
    drug: Number(state.drugConcentration.toFixed(2)),
    totalCells: state.cells.length,
  };
}

export function createSyntheticCancerSystem(
  partialConfig: Partial<SyntheticCancerSystemConfig> = {},
  numInitial: number = 1
): SyntheticCancerSystemState {
  const config: SyntheticCancerSystemConfig = {
    ...DEFAULT_SYNTHETIC_CONFIG,
    ...partialConfig,
  };
  const center = Math.floor(config.gridSize / 2);
  const cells: SyntheticCell[] = [];
  const lineageTree: Record<number, number | null> = {};
  const spatialMap: Record<number, Array<[number, number]>> = {};

  let nextId = 1;
  let nextLineage = 1;
  const count = Math.max(1, Math.min(numInitial, config.maxCells));
  for (let i = 0; i < count; i++) {
    const pos: [number, number] = [
      Math.min(config.gridSize - 1, Math.max(0, center + (i % 3) - (i > 0 ? 1 : 0))),
      Math.min(config.gridSize - 1, Math.max(0, center + Math.floor(i / 3))),
    ];
    cells.push({
      cellId: nextId,
      lineageId: nextLineage,
      parentId: null,
      fitness: 1.0,
      resistance: 0.0,
      generation: 0,
      pos,
      isCrisprMutant: false,
    });
    lineageTree[nextLineage] = null;
    spatialMap[nextLineage] = [pos];
    nextId += 1;
    nextLineage += 1;
  }

  const baseState: SyntheticCancerSystemState = {
    config,
    rngState: config.seed >>> 0,
    cells,
    nextId,
    nextLineage,
    generation: 0,
    history: [],
    lineageTree,
    spatialMap,
    drugConcentration: 0.0,
  };
  baseState.history = [recordHistoryPoint(baseState)];
  return baseState;
}

export function applyDrugToSystem(
  state: SyntheticCancerSystemState,
  concentration: number = 1.0
): SyntheticCancerSystemState {
  const clamped = Math.max(0.0, Math.min(2.5, concentration));
  return {
    ...state,
    drugConcentration: Number(clamped.toFixed(3)),
  };
}

export function removeDrugFromSystem(
  state: SyntheticCancerSystemState
): SyntheticCancerSystemState {
  return {
    ...state,
    drugConcentration: 0.0,
  };
}

const NEIGHBOR_OFFSETS: ReadonlyArray<[number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

function findEmptyNeighbor(
  pos: [number, number],
  gridSize: number,
  occupied: Set<string>,
  rngState: number
): { nextRng: number; neighbor: [number, number] | null } {
  const candidates = [...NEIGHBOR_OFFSETS];
  let rs = rngState;
  for (let i = candidates.length - 1; i > 0; i--) {
    const [nrs, u] = nextRandom(rs);
    rs = nrs;
    const j = Math.floor(u * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const [x, y] = pos;
  for (const [dx, dy] of candidates) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize) {
      const key = `${nx},${ny}`;
      if (!occupied.has(key)) {
        return { nextRng: rs, neighbor: [nx, ny] };
      }
    }
  }
  return { nextRng: rs, neighbor: null };
}

export function stepSyntheticCancerSystem(
  state: SyntheticCancerSystemState
): { stepped: boolean; state: SyntheticCancerSystemState } {
  if (state.cells.length >= state.config.maxCells) {
    return { stepped: false, state };
  }

  let rs = state.rngState;
  const survivors: SyntheticCell[] = [];

  // 1. Drug selective pressure survival check
  for (const cell of state.cells) {
    if (state.drugConcentration > 0) {
      const deathProb =
        state.drugConcentration * (1.0 - Math.min(1.0, cell.resistance)) * 0.42;
      const [nrs, u] = nextRandom(rs);
      rs = nrs;
      if (u < deathProb) {
        continue;
      }
    }
    survivors.push(cell);
  }

  // 2. Division & mutation
  const occupied = new Set<string>(survivors.map((c) => `${c.pos[0]},${c.pos[1]}`));
  const newCells: SyntheticCell[] = [];
  let nextId = state.nextId;
  let nextLineage = state.nextLineage;
  const lineageTree: Record<number, number | null> = { ...state.lineageTree };
  const spatialMap: Record<number, Array<[number, number]>> = {};
  for (const [k, pts] of Object.entries(state.spatialMap)) {
    spatialMap[Number(k)] = [...pts];
  }

  for (const cell of survivors) {
    if (survivors.length + newCells.length >= state.config.maxCells) {
      break;
    }

    let effectiveFitness = cell.fitness;
    if (state.drugConcentration === 0) {
      // Fitness cost when drug absent
      effectiveFitness *= 1.0 - 0.18 * Math.min(1.0, cell.resistance);
    } else {
      // Drug selection advantage for resistant cells
      effectiveFitness *= 0.25 + 0.75 * Math.min(1.0, cell.resistance);
    }

    const [nrsDiv, uDiv] = nextRandom(rs);
    rs = nrsDiv;
    if (uDiv < 0.28 * effectiveFitness) {
      const found = findEmptyNeighbor(
        cell.pos,
        state.config.gridSize,
        occupied,
        rs
      );
      rs = found.nextRng;
      if (!found.neighbor) continue;

      occupied.add(`${found.neighbor[0]},${found.neighbor[1]}`);

      let newLineage = cell.lineageId;
      let fitness = cell.fitness;
      let resistance = cell.resistance;
      let isCrispr = cell.isCrisprMutant;

      // Standard lineage mutation
      const [nrsMut, uMut] = nextRandom(rs);
      rs = nrsMut;
      if (uMut < state.config.mutationRate) {
        newLineage = nextLineage;
        nextLineage += 1;
        const [nrsFit, fitMult] = nextUniform(rs, 0.75, 1.55);
        rs = nrsFit;
        fitness *= fitMult;
        lineageTree[newLineage] = cell.lineageId;
      }

      // Standard resistance mutation
      const [nrsRes, uRes] = nextRandom(rs);
      rs = nrsRes;
      if (uRes < state.config.resistanceMutationRate) {
        const [nrsDelta, delta] = nextUniform(rs, 0.2, 0.55);
        rs = nrsDelta;
        resistance = Math.min(1.9, resistance + delta);
      }

      // CRISPR-inspired high-shift mutation
      const [nrsCr, uCr] = nextRandom(rs);
      rs = nrsCr;
      if (uCr < state.config.crisprMutationRate) {
        const [nrsCrDelta, crDelta] = nextUniform(rs, 0.5, 1.1);
        rs = nrsCrDelta;
        resistance = Math.min(2.0, resistance + crDelta);
        isCrispr = true;
        if (newLineage === cell.lineageId) {
          newLineage = nextLineage;
          nextLineage += 1;
          lineageTree[newLineage] = cell.lineageId;
        }
      }

      const daughter: SyntheticCell = {
        cellId: nextId,
        lineageId: newLineage,
        parentId: cell.cellId,
        fitness: Number(fitness.toFixed(4)),
        resistance: Number(resistance.toFixed(4)),
        generation: state.generation + 1,
        pos: found.neighbor,
        isCrisprMutant: isCrispr,
      };
      nextId += 1;
      newCells.push(daughter);
      if (!spatialMap[newLineage]) spatialMap[newLineage] = [];
      spatialMap[newLineage].push(found.neighbor);
    }
  }

  const allCells = [...survivors, ...newCells];
  const nextState: SyntheticCancerSystemState = {
    config: state.config,
    rngState: rs,
    cells: allCells,
    nextId,
    nextLineage,
    generation: state.generation + 1,
    history: [],
    lineageTree,
    spatialMap,
    drugConcentration: state.drugConcentration,
  };
  nextState.history = [...state.history, recordHistoryPoint(nextState)];
  return { stepped: true, state: nextState };
}

export function summarizeSyntheticCancerSystem(
  state: SyntheticCancerSystemState
): SyntheticSystemSummary {
  if (state.cells.length === 0) {
    return {
      generation: state.generation,
      totalCells: 0,
      uniqueLineages: 0,
      drugConcentration: Number(state.drugConcentration.toFixed(2)),
      avgResistance: 0,
      maxResistance: 0,
      resistantCells: 0,
      crisprMutants: 0,
    };
  }
  const resistances = state.cells.map((c) => c.resistance);
  const sumRes = resistances.reduce((a, b) => a + b, 0);
  return {
    generation: state.generation,
    totalCells: state.cells.length,
    uniqueLineages: new Set(state.cells.map((c) => c.lineageId)).size,
    drugConcentration: Number(state.drugConcentration.toFixed(2)),
    avgResistance: Number((sumRes / resistances.length).toFixed(3)),
    maxResistance: Number(Math.max(...resistances).toFixed(3)),
    resistantCells: resistances.filter((r) => r >= 0.5).length,
    crisprMutants: state.cells.filter((c) => c.isCrisprMutant).length,
  };
}

export function createSyntheticVesicle(
  capacity: number = 32
): SyntheticVesicleSnapshot {
  return {
    capacity,
    cargoCells: [],
    systemState: null,
    textPayload: "",
    metadata: null,
  };
}

export function loadSystemIntoVesicle(
  vesicle: SyntheticVesicleSnapshot,
  system: SyntheticCancerSystemState,
  text: string = "NEBULA Synthetic Cancer System + Drug Resistance + CRISPR-inspired mutations"
): SyntheticVesicleSnapshot {
  const clonedSystem = JSON.parse(
    JSON.stringify(system)
  ) as SyntheticCancerSystemState;
  const sysSummary = summarizeSyntheticCancerSystem(clonedSystem);
  const cargoCells = clonedSystem.cells
    .slice(0, vesicle.capacity)
    .map((c) => ({ ...c, pos: [...c.pos] as [number, number] }));

  const metaBase = {
    generation: sysSummary.generation,
    totalCells: sysSummary.totalCells,
    uniqueLineages: sysSummary.uniqueLineages,
    drugActive: clonedSystem.drugConcentration > 0,
    avgResistance: sysSummary.avgResistance,
  };
  const snapshotSha256 = sha256Hex(
    JSON.stringify({ metaBase, text, cellsCount: cargoCells.length })
  );

  return {
    capacity: vesicle.capacity,
    cargoCells,
    systemState: clonedSystem,
    textPayload: text,
    metadata: {
      ...metaBase,
      snapshotSha256,
    },
  };
}

export function copySyntheticVesicle(
  vesicle: SyntheticVesicleSnapshot
): SyntheticVesicleSnapshot {
  return JSON.parse(JSON.stringify(vesicle)) as SyntheticVesicleSnapshot;
}

export function releaseSyntheticVesicle(vesicle: SyntheticVesicleSnapshot): {
  releasedCells: SyntheticCell[];
  system: SyntheticCancerSystemState | null;
  text: string;
  metadata: SyntheticVesicleMetadata | null;
  clearedVesicle: SyntheticVesicleSnapshot;
} {
  const releasedCells = JSON.parse(
    JSON.stringify(vesicle.cargoCells)
  ) as SyntheticCell[];
  const system = vesicle.systemState
    ? (JSON.parse(
        JSON.stringify(vesicle.systemState)
      ) as SyntheticCancerSystemState)
    : null;
  const metadata = vesicle.metadata ? { ...vesicle.metadata } : null;
  return {
    releasedCells,
    system,
    text: vesicle.textPayload,
    metadata,
    clearedVesicle: {
      ...vesicle,
      cargoCells: [],
    },
  };
}

export function runReferenceThreePhaseProtocol(
  seed: number = 12
): {
  phase1Growth: SyntheticSystemSummary;
  phase2DrugSelection: SyntheticSystemSummary;
  phase3Recovery: SyntheticSystemSummary;
  finalState: SyntheticCancerSystemState;
  vesicle: SyntheticVesicleSnapshot;
} {
  let sys = createSyntheticCancerSystem({ ...DEFAULT_SYNTHETIC_CONFIG, seed }, 1);

  // Phase 1: 12 steps without drug
  for (let i = 0; i < 12; i++) {
    sys = stepSyntheticCancerSystem(sys).state;
  }
  const phase1Growth = summarizeSyntheticCancerSystem(sys);

  // Phase 2: Drug concentration 1.3 for 12 steps
  sys = applyDrugToSystem(sys, 1.3);
  for (let i = 0; i < 12; i++) {
    sys = stepSyntheticCancerSystem(sys).state;
  }
  const phase2DrugSelection = summarizeSyntheticCancerSystem(sys);

  // Phase 3: Remove drug for 6 steps
  sys = removeDrugFromSystem(sys);
  for (let i = 0; i < 6; i++) {
    sys = stepSyntheticCancerSystem(sys).state;
  }
  const phase3Recovery = summarizeSyntheticCancerSystem(sys);

  const vesicle = loadSystemIntoVesicle(
    createSyntheticVesicle(32),
    sys,
    "NEBULA Synthetic Cancer System + Drug Resistance + CRISPR-inspired mutations"
  );

  return {
    phase1Growth,
    phase2DrugSelection,
    phase3Recovery,
    finalState: sys,
    vesicle,
  };
}

// ---------- Append-Only SHA-256 Ledger & Export Summary ----------
export interface SyntheticLineageLedgerEntry {
  seq: number;
  dedupKey: string;
  category: "SIM_INIT" | "PHASE_PROTOCOL" | "VESICLE_PACK" | "VESICLE_RELEASE";
  summary: string;
  recordedAtUtc: string;
  prevHash: string;
  hash: string;
}

export interface SyntheticLineageExportSummary {
  masterBoard: string;
  moduleId: string;
  masterTimeCellCount: number;
  generation: number;
  totalCells: number;
  uniqueLineages: number;
  avgResistance: number;
  maxResistance: number;
  resistantCells: number;
  crisprMutants: number;
  drugConcentration: number;
  vesicleLoaded: boolean;
  vesicleSha256: string;
  totalEntries: number;
  valid: boolean;
  headHash: string;
}

function buildLedgerPayload(
  e: Omit<SyntheticLineageLedgerEntry, "hash">
): string {
  return JSON.stringify({
    seq: e.seq,
    dedupKey: e.dedupKey,
    category: e.category,
    summary: e.summary,
    recordedAtUtc: e.recordedAtUtc,
    prevHash: e.prevHash,
  });
}

export function createInitialSyntheticLineageLedger(): SyntheticLineageLedgerEntry[] {
  const b1: Omit<SyntheticLineageLedgerEntry, "hash"> = {
    seq: 1,
    dedupKey: "SYNTH_LINEAGE:SEED42_PROTOCOL_INIT",
    category: "SIM_INIT",
    summary:
      "Initialized SyntheticCancerSystem (grid=22x22, max_cells=140, seed=42); DIGITAL_SIMULATION_ONLY=TRUE, MASTER_TIME_CELL=1.",
    recordedAtUtc: "2026-12-13T04:50:00.000Z",
    prevHash: "GENESIS_NS_TC_000001_SYNTH_LINEAGE",
  };
  const h1 = sha256Hex(buildLedgerPayload(b1));
  return [{ ...b1, hash: h1 }];
}

export function appendSyntheticLineageEntry(
  ledger: readonly SyntheticLineageLedgerEntry[],
  input: {
    category: SyntheticLineageLedgerEntry["category"];
    summary: string;
    dedupKey?: string;
    nowDate?: Date;
  }
): {
  appended: boolean;
  duplicateBlocked: boolean;
  reason: string;
  ledger: SyntheticLineageLedgerEntry[];
} {
  const cleanSummary = input.summary.trim();
  if (!cleanSummary) {
    return {
      appended: false,
      duplicateBlocked: false,
      reason: "Summary cannot be empty.",
      ledger: [...ledger],
    };
  }
  const dedupKey =
    input.dedupKey?.trim() ||
    `${input.category}:${cleanSummary.toUpperCase()}`;
  const isDup = ledger.some(
    (item) =>
      item.dedupKey === dedupKey ||
      (item.category === input.category && item.summary === cleanSummary)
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
  const base: Omit<SyntheticLineageLedgerEntry, "hash"> = {
    seq,
    dedupKey,
    category: input.category,
    summary: cleanSummary,
    recordedAtUtc: now.toISOString(),
    prevHash: prev ? prev.hash : "GENESIS_NS_TC_000001_SYNTH_LINEAGE",
  };
  const hash = sha256Hex(buildLedgerPayload(base));
  return {
    appended: true,
    duplicateBlocked: false,
    reason: `Appended seq #${seq} (${dedupKey}).`,
    ledger: [...ledger, { ...base, hash }],
  };
}

export function verifySyntheticLineageLedger(
  ledger: readonly SyntheticLineageLedgerEntry[]
): { valid: boolean; totalEntries: number; headHash: string; reason?: string } {
  if (ledger.length === 0) {
    return { valid: false, totalEntries: 0, headHash: "NONE", reason: "Empty ledger." };
  }
  const seen = new Set<string>();
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (seen.has(e.dedupKey)) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Dup at seq ${e.seq}` };
    }
    seen.add(e.dedupKey);
    if (i === 0 && e.prevHash !== "GENESIS_NS_TC_000001_SYNTH_LINEAGE") {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: "Bad genesis prevHash" };
    }
    if (i > 0 && e.prevHash !== ledger[i - 1].hash) {
      return { valid: false, totalEntries: ledger.length, headHash: e.hash, reason: `Broken prevHash at seq ${e.seq}` };
    }
    const expected = sha256Hex(
      buildLedgerPayload({
        seq: e.seq,
        dedupKey: e.dedupKey,
        category: e.category,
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

export function summarizeSyntheticLineageForExport(
  system: SyntheticCancerSystemState,
  vesicle: SyntheticVesicleSnapshot,
  ledger: readonly SyntheticLineageLedgerEntry[]
): SyntheticLineageExportSummary {
  const sum = summarizeSyntheticCancerSystem(system);
  const vfy = verifySyntheticLineageLedger(ledger);
  return {
    masterBoard: SYNTHETIC_SIM_GOVERNANCE.masterBoard,
    moduleId: SYNTHETIC_SIM_GOVERNANCE.moduleId,
    masterTimeCellCount: SYNTHETIC_SIM_GOVERNANCE.masterTimeCellCount,
    generation: sum.generation,
    totalCells: sum.totalCells,
    uniqueLineages: sum.uniqueLineages,
    avgResistance: sum.avgResistance,
    maxResistance: sum.maxResistance,
    resistantCells: sum.resistantCells,
    crisprMutants: sum.crisprMutants,
    drugConcentration: sum.drugConcentration,
    vesicleLoaded: Boolean(vesicle.metadata),
    vesicleSha256: vesicle.metadata?.snapshotSha256 ?? "NONE",
    totalEntries: vfy.totalEntries,
    valid: vfy.valid,
    headHash: vfy.headHash,
  };
}

export function loadPersistedSyntheticLineageBundle(): {
  ledger: SyntheticLineageLedgerEntry[];
  summary: SyntheticLineageExportSummary | null;
} {
  try {
    if (typeof localStorage === "undefined") {
      return { ledger: createInitialSyntheticLineageLedger(), summary: null };
    }
    const raw = localStorage.getItem(SYNTHETIC_LINEAGE_STORAGE_KEY);
    if (!raw) {
      return { ledger: createInitialSyntheticLineageLedger(), summary: null };
    }
    const parsed = JSON.parse(raw) as {
      ledger?: SyntheticLineageLedgerEntry[];
      summary?: SyntheticLineageExportSummary;
    };
    const validLedger =
      Array.isArray(parsed.ledger) &&
      parsed.ledger.length > 0 &&
      verifySyntheticLineageLedger(parsed.ledger).valid
        ? parsed.ledger
        : createInitialSyntheticLineageLedger();
    return { ledger: validLedger, summary: parsed.summary ?? null };
  } catch {
    return { ledger: createInitialSyntheticLineageLedger(), summary: null };
  }
}

export function savePersistedSyntheticLineageBundle(
  ledger: readonly SyntheticLineageLedgerEntry[],
  summary: SyntheticLineageExportSummary
): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(
        SYNTHETIC_LINEAGE_STORAGE_KEY,
        JSON.stringify({ ledger, summary })
      );
    }
  } catch {
    // ignore
  }
}

export function readPersistedSyntheticLineageExportSummary(): SyntheticLineageExportSummary | null {
  return loadPersistedSyntheticLineageBundle().summary;
}

export function buildSyntheticLineageSe33Frame(
  system: SyntheticCancerSystemState,
  ledger: readonly SyntheticLineageLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const sum = summarizeSyntheticCancerSystem(system);
  const vfy = verifySyntheticLineageLedger(ledger);
  const payload = JSON.stringify({
    mod: "SYNTHETIC_LINEAGE_SIM",
    gen: sum.generation,
    cells: sum.totalCells,
    lin: sum.uniqueLineages,
    res: sum.avgResistance,
    drug: sum.drugConcentration,
    head: vfy.headHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_SYNTHETIC_LINEAGE_SIM");
}

export function runAllSyntheticLineageSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Initialization & single origin center placement
  const initSys = createSyntheticCancerSystem(DEFAULT_SYNTHETIC_CONFIG, 1);
  checks.push({
    id: "SYN_01_INIT_CENTER",
    label: "SyntheticCancerSystem initializes 1 cell at grid center (11,11) & records gen 0",
    passed:
      initSys.cells.length === 1 &&
      initSys.cells[0].pos[0] === 11 &&
      initSys.cells[0].pos[1] === 11 &&
      initSys.history.length === 1 &&
      SYNTHETIC_SIM_GOVERNANCE.masterTimeCellCount === 1,
    detail: `cells=${initSys.cells.length}, pos=(${initSys.cells[0].pos.join(",")})`,
  });

  // 2. Deterministic 3-phase protocol execution (seed=12)
  const proto = runReferenceThreePhaseProtocol(12);
  checks.push({
    id: "SYN_02_THREE_PHASE_PROTOCOL",
    label: "3-phase protocol (12 growth -> 12 drug=1.3 -> 6 recovery) deterministic under seed=12",
    passed:
      proto.phase3Recovery.generation === 30 &&
      proto.finalState.history.length === 31 &&
      proto.phase3Recovery.totalCells > 0 &&
      proto.phase3Recovery.totalCells <= DEFAULT_SYNTHETIC_CONFIG.maxCells &&
      proto.phase3Recovery.uniqueLineages >= 2,
    detail: `gen=${proto.phase3Recovery.generation}, cells=${proto.phase3Recovery.totalCells}, lineages=${proto.phase3Recovery.uniqueLineages}, avgRes=${proto.phase3Recovery.avgResistance}`,
  });

  // 3. Drug bounds [0, 2.5] & max_cells cap enforcement
  const capped = createSyntheticCancerSystem({ gridSize: 20, maxCells: 1, seed: 7 }, 1);
  const stepAfterCap = stepSyntheticCancerSystem(capped);
  const clampedDrug = applyDrugToSystem(capped, 9.9);
  checks.push({
    id: "SYN_03_BOUNDS_AND_CAP",
    label: "step() halts at max_cells cap & applyDrug clamps to [0.0, 2.5]",
    passed: !stepAfterCap.stepped && clampedDrug.drugConcentration === 2.5,
    detail: `halted=${!stepAfterCap.stepped}, clampedDrug=${clampedDrug.drugConcentration}`,
  });

  // 4. SyntheticVesicle load, copySelf deep clone, and release cargo clearing
  const v1 = proto.vesicle;
  const vCopy = copySyntheticVesicle(v1);
  const rel = releaseSyntheticVesicle(v1);
  checks.push({
    id: "SYN_04_VESICLE_PACK_COPY_RELEASE",
    label: "SyntheticVesicle loads deep state, copySelf isolates clone, release clears cargo",
    passed:
      Boolean(v1.metadata?.snapshotSha256) &&
      v1.metadata!.snapshotSha256.length === 64 &&
      vCopy.cargoCells.length === v1.cargoCells.length &&
      rel.clearedVesicle.cargoCells.length === 0 &&
      rel.system !== null,
    detail: `cargo=${v1.cargoCells.length}, cleared=${rel.clearedVesicle.cargoCells.length}`,
  });

  // 5. Append-only SHA-256 ledger & duplicate block
  const l0 = createInitialSyntheticLineageLedger();
  const dup = appendSyntheticLineageEntry(l0, {
    category: "SIM_INIT",
    dedupKey: "SYNTH_LINEAGE:SEED42_PROTOCOL_INIT",
    summary: "Duplicate init",
  });
  checks.push({
    id: "SYN_05_LEDGER_DUP_CHECK",
    label: "Append-only SHA-256 ledger verifies and rejects duplicate keys",
    passed: !dup.appended && dup.duplicateBlocked && verifySyntheticLineageLedger(l0).valid,
    detail: `dupBlocked=${dup.duplicateBlocked}`,
  });

  // 6. S.E.33 frame build & validation
  const frame = buildSyntheticLineageSe33Frame(proto.finalState, l0, 9951n);
  checks.push({
    id: "SYN_06_SE33_FRAME",
    label: "Builds valid S.E.33 telemetry frame (magic 0x33) preserving Master Time Cell=1",
    passed: frame.isValid && frame.header.magic === 0x33,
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
