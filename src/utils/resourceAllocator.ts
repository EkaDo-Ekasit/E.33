import { PayloadType, SE33FrameData } from "../types/se33";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import { fnv1a64Hex } from "./exportHelper";
import { encodeBase24 } from "./khandhaLoop";
import {
  computePartnerSha256,
  InstitutionalPartnerNode,
} from "./partnerRegistry";

export const RESOURCE_ALLOCATION_STORAGE_KEY = "ekadonis_resource_allocations_v1";

export type ComputeUnitKey = "CPU" | "GPU" | "TPU" | "NPU" | "DPU";

export type AllocationPresetId =
  | "equilibrium"
  | "unesco_priority"
  | "telemetry_turbo"
  | "fail_closed_reserve";

export interface ComputeMix {
  CPU: number;
  GPU: number;
  TPU: number;
  NPU: number;
  DPU: number;
}

export interface ResourceAllocationSlot {
  slotId: string;
  label: string;
  thaiLabel: string;
  kind: "SAFETY_FLOOR" | "SYSTEM_ENGINE" | "PARTNER_NODE";
  weightPct: number;
  minFloorPct: number;
  assignedCu: number;
  bandwidthKbps: number;
  frameQuotaPerSec: number;
  priorityTier: "CRITICAL" | "HIGH" | "STANDARD";
}

export interface ResourceAllocationPlan {
  presetId: AllocationPresetId;
  planLabel: string;
  totalComputeCu: number;
  totalBandwidthKbps: number;
  pocketBudgetBytes: number;
  recommendedStreamHz: number;
  safetyReserveFloorPct: number;
  computeMix: ComputeMix;
  slots: ResourceAllocationSlot[];
}

export interface AllocationCommitRecord {
  id: string;
  seq: number;
  committedAtIso: string;
  b24Stamp: string;
  presetId: AllocationPresetId;
  planLabel: string;
  totalComputeCu: number;
  totalBandwidthKbps: number;
  recommendedStreamHz: number;
  safetyPct: number;
  unescoChinaPct: number;
  peanyaPct: number;
  computeMix: ComputeMix;
  fnv1a64Digest: string;
  sha256Digest: string;
  prevHash: string;
  recordHash: string;
}

export interface PersistedAllocationBundle {
  activePlan: ResourceAllocationPlan;
  ledger: AllocationCommitRecord[];
}

export const ALLOCATION_GENESIS_HASH = "0".repeat(64);
export const MIN_SAFETY_FLOOR_PCT = 15;
export const MAX_POCKET_BUDGET_BYTES = 1928;

export const COMPUTE_UNIT_DESCRIPTIONS: Record<
  ComputeUnitKey,
  { title: string; role: string }
> = {
  CPU: {
    title: "CPU",
    role: "S.E.33 Header Framing, Base24 & FNV-1a-64",
  },
  GPU: {
    title: "GPU",
    role: "THz Wave Resonance & Argon Arc Plasma Field",
  },
  TPU: {
    title: "TPU",
    role: "Population Genetics & Matrix Equilibrium (1.21)",
  },
  NPU: {
    title: "NPU",
    role: "Khandha Guardrail & Critical Value Screening",
  },
  DPU: {
    title: "DPU",
    role: "Partner Sync Dispatch & Pocket Serialization",
  },
};

export function normalizeValuesTo100(values: number[]): number[] {
  const safe = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const sum = safe.reduce((acc, v) => acc + v, 0);
  if (sum <= 0) {
    const equal = Math.floor(100 / safe.length);
    const out = safe.map(() => equal);
    out[0] += 100 - out.reduce((a, b) => a + b, 0);
    return out;
  }
  const scaled = safe.map((v) => Math.floor((v / sum) * 100));
  let remainder = 100 - scaled.reduce((a, b) => a + b, 0);
  const fractions = safe
    .map((v, idx) => ({ idx, frac: (v / sum) * 100 - scaled[idx] }))
    .sort((a, b) => b.frac - a.frac);
  let i = 0;
  while (remainder > 0 && i < fractions.length) {
    scaled[fractions[i].idx] += 1;
    remainder -= 1;
    i += 1;
  }
  return scaled;
}

export function normalizeComputeMix(mix: ComputeMix): ComputeMix {
  const keys: ComputeUnitKey[] = ["CPU", "GPU", "TPU", "NPU", "DPU"];
  const normalized = normalizeValuesTo100(keys.map((k) => mix[k]));
  return {
    CPU: normalized[0],
    GPU: normalized[1],
    TPU: normalized[2],
    NPU: normalized[3],
    DPU: normalized[4],
  };
}

export function rebalanceSlotsWithSafetyFloor(
  slots: ResourceAllocationSlot[],
  totalComputeCu: number,
  totalBandwidthKbps: number,
  streamHz: number
): ResourceAllocationSlot[] {
  if (slots.length === 0) return [];

  // Separate locked floor minimums from flexible remainder
  const clamped = slots.map((s) => ({
    ...s,
    minFloorPct: Math.max(0, s.minFloorPct),
    weightPct: Math.max(s.minFloorPct, Number.isFinite(s.weightPct) ? s.weightPct : s.minFloorPct),
  }));

  const minSum = clamped.reduce((acc, s) => acc + s.minFloorPct, 0);
  const remainingBudget = Math.max(0, 100 - minSum);
  const aboveMin = clamped.map((s) => Math.max(0, s.weightPct - s.minFloorPct));
  const aboveSum = aboveMin.reduce((acc, v) => acc + v, 0);

  const finalPcts = clamped.map((s, idx) => {
    if (remainingBudget <= 0) return s.minFloorPct;
    if (aboveSum <= 0) {
      return idx === 0
        ? s.minFloorPct + remainingBudget
        : s.minFloorPct;
    }
    return s.minFloorPct + Math.floor((aboveMin[idx] / aboveSum) * remainingBudget);
  });

  // Distribute integer rounding remainder to the largest non-floor flexible slot
  const currentTotal = finalPcts.reduce((a, b) => a + b, 0);
  let diff = 100 - currentTotal;
  if (diff !== 0) {
    const targetIdx = clamped.findIndex((s) => s.kind !== "SAFETY_FLOOR");
    const idx = targetIdx >= 0 ? targetIdx : 0;
    finalPcts[idx] = Math.max(clamped[idx].minFloorPct, finalPcts[idx] + diff);
  }

  return clamped.map((slot, idx) => {
    const pct = finalPcts[idx];
    return {
      ...slot,
      weightPct: pct,
      assignedCu: Math.round((totalComputeCu * pct) / 100),
      bandwidthKbps: Math.round((totalBandwidthKbps * pct) / 100),
      frameQuotaPerSec: Number(((streamHz * pct) / 100).toFixed(2)),
    };
  });
}

export function buildPresetAllocationPlan(
  presetId: AllocationPresetId,
  partners: InstitutionalPartnerNode[]
): ResourceAllocationPlan {
  let planLabel = "Equilibrium Balanced (1.21 / 1.618)";
  let totalComputeCu = 1200;
  let totalBandwidthKbps = 2400;
  let pocketBudgetBytes = 1928;
  let recommendedStreamHz = 2;
  let computeMix: ComputeMix = { CPU: 25, GPU: 20, TPU: 15, NPU: 20, DPU: 20 };

  let safetyWeight = 20;
  let telemetryWeight = 25;
  let peanyaWeight = 25;
  let unescoWeight = 20;
  let extraPartnerDefault = 10;

  if (presetId === "unesco_priority") {
    planLabel = "UNESCO China Exchange Priority (UNESCO-CN-001)";
    totalComputeCu = 1400;
    totalBandwidthKbps = 3200;
    recommendedStreamHz = 2;
    computeMix = { CPU: 25, GPU: 15, TPU: 15, NPU: 20, DPU: 25 };
    safetyWeight = 20;
    telemetryWeight = 18;
    peanyaWeight = 27;
    unescoWeight = 35;
    extraPartnerDefault = 10;
  } else if (presetId === "telemetry_turbo") {
    planLabel = "High-Throughput Telemetry & Wave Studio";
    totalComputeCu = 1800;
    totalBandwidthKbps = 4800;
    recommendedStreamHz = 4;
    computeMix = { CPU: 20, GPU: 30, TPU: 20, NPU: 15, DPU: 15 };
    safetyWeight = 15;
    telemetryWeight = 40;
    peanyaWeight = 25;
    unescoWeight = 20;
    extraPartnerDefault = 10;
  } else if (presetId === "fail_closed_reserve") {
    planLabel = "Fail-Closed Safety & Low-Power Reserve";
    totalComputeCu = 800;
    totalBandwidthKbps = 1200;
    recommendedStreamHz = 1;
    computeMix = { CPU: 25, GPU: 10, TPU: 10, NPU: 40, DPU: 15 };
    safetyWeight = 40;
    telemetryWeight = 20;
    peanyaWeight = 20;
    unescoWeight = 20;
    extraPartnerDefault = 8;
  }

  const rawSlots: ResourceAllocationSlot[] = [
    {
      slotId: "SYS-SAFETY-HOLD",
      label: "Khandha Safety & Fail-Closed Reserve",
      thaiLabel: "สำรองนิรภัย Fail-Closed & Privacy Hold",
      kind: "SAFETY_FLOOR",
      weightPct: safetyWeight,
      minFloorPct: MIN_SAFETY_FLOOR_PCT,
      assignedCu: 0,
      bandwidthKbps: 0,
      frameQuotaPerSec: 0,
      priorityTier: "CRITICAL",
    },
    {
      slotId: "SYS-SE33-STREAM",
      label: "S.E.33 Stream, Bio-Audit & Wave Engine",
      thaiLabel: "ระบบรับส่งสัญญาณ S.E.33 และชีวสถิติ",
      kind: "SYSTEM_ENGINE",
      weightPct: telemetryWeight,
      minFloorPct: 5,
      assignedCu: 0,
      bandwidthKbps: 0,
      frameQuotaPerSec: 0,
      priorityTier: "HIGH",
    },
  ];

  partners.forEach((partner) => {
    let weight = extraPartnerDefault;
    let tier: ResourceAllocationSlot["priorityTier"] = "STANDARD";
    if (partner.nodeCode === "PEANYA-ANCHOR-00") {
      weight = peanyaWeight;
      tier = "HIGH";
    } else if (partner.nodeCode === "UNESCO-CN-001") {
      weight = unescoWeight;
      tier = "HIGH";
    }

    rawSlots.push({
      slotId: partner.nodeCode,
      label: partner.organizationName,
      thaiLabel: partner.thaiLabel,
      kind: "PARTNER_NODE",
      weightPct: weight,
      minFloorPct: 5,
      assignedCu: 0,
      bandwidthKbps: 0,
      frameQuotaPerSec: 0,
      priorityTier: tier,
    });
  });

  const rebalanced = rebalanceSlotsWithSafetyFloor(
    rawSlots,
    totalComputeCu,
    totalBandwidthKbps,
    recommendedStreamHz
  );

  return {
    presetId,
    planLabel,
    totalComputeCu,
    totalBandwidthKbps,
    pocketBudgetBytes,
    recommendedStreamHz,
    safetyReserveFloorPct: MIN_SAFETY_FLOOR_PCT,
    computeMix: normalizeComputeMix(computeMix),
    slots: rebalanced,
  };
}

export function syncPlanWithPartners(
  plan: ResourceAllocationPlan,
  partners: InstitutionalPartnerNode[]
): ResourceAllocationPlan {
  const existingMap = new Map(plan.slots.map((s) => [s.slotId, s]));
  const nextSlots: ResourceAllocationSlot[] = [];

  // Keep core system slots first
  const safetySlot = existingMap.get("SYS-SAFETY-HOLD") ?? {
    slotId: "SYS-SAFETY-HOLD",
    label: "Khandha Safety & Fail-Closed Reserve",
    thaiLabel: "สำรองนิรภัย Fail-Closed & Privacy Hold",
    kind: "SAFETY_FLOOR" as const,
    weightPct: 20,
    minFloorPct: MIN_SAFETY_FLOOR_PCT,
    assignedCu: 0,
    bandwidthKbps: 0,
    frameQuotaPerSec: 0,
    priorityTier: "CRITICAL" as const,
  };
  const streamSlot = existingMap.get("SYS-SE33-STREAM") ?? {
    slotId: "SYS-SE33-STREAM",
    label: "S.E.33 Stream, Bio-Audit & Wave Engine",
    thaiLabel: "ระบบรับส่งสัญญาณ S.E.33 และชีวสถิติ",
    kind: "SYSTEM_ENGINE" as const,
    weightPct: 25,
    minFloorPct: 5,
    assignedCu: 0,
    bandwidthKbps: 0,
    frameQuotaPerSec: 0,
    priorityTier: "HIGH" as const,
  };
  nextSlots.push(safetySlot, streamSlot);

  partners.forEach((partner) => {
    const existing = existingMap.get(partner.nodeCode);
    if (existing) {
      nextSlots.push({
        ...existing,
        label: partner.organizationName,
        thaiLabel: partner.thaiLabel,
      });
    } else {
      nextSlots.push({
        slotId: partner.nodeCode,
        label: partner.organizationName,
        thaiLabel: partner.thaiLabel,
        kind: "PARTNER_NODE",
        weightPct: partner.nodeCode === "UNESCO-CN-001" ? 20 : 10,
        minFloorPct: 5,
        assignedCu: 0,
        bandwidthKbps: 0,
        frameQuotaPerSec: 0,
        priorityTier: partner.nodeCode === "UNESCO-CN-001" ? "HIGH" : "STANDARD",
      });
    }
  });

  return {
    ...plan,
    computeMix: normalizeComputeMix(plan.computeMix),
    slots: rebalanceSlotsWithSafetyFloor(
      nextSlots,
      plan.totalComputeCu,
      plan.totalBandwidthKbps,
      plan.recommendedStreamHz
    ),
  };
}

function buildCanonicalAllocationString(
  seq: number,
  committedAtIso: string,
  plan: ResourceAllocationPlan,
  prevHash: string
): string {
  const slotSig = plan.slots
    .map((s) => `${s.slotId}:${s.weightPct}:${s.assignedCu}`)
    .join(",");
  const mixSig = `${plan.computeMix.CPU}-${plan.computeMix.GPU}-${plan.computeMix.TPU}-${plan.computeMix.NPU}-${plan.computeMix.DPU}`;
  return [
    `SEQ=${seq}`,
    `AT=${committedAtIso}`,
    `PRESET=${plan.presetId}`,
    `CU=${plan.totalComputeCu}`,
    `BW=${plan.totalBandwidthKbps}`,
    `HZ=${plan.recommendedStreamHz}`,
    `MIX=${mixSig}`,
    `SLOTS=${slotSig}`,
    `PREV=${prevHash}`,
    "RULE=ADD_MORE_NEVER_ERASE",
  ].join("|");
}

function syncAllocationDigest(
  seq: number,
  committedAtIso: string,
  plan: ResourceAllocationPlan,
  prevHash: string
): { fnv1a64Digest: string; syncRecordHash: string } {
  const canonical = buildCanonicalAllocationString(
    seq,
    committedAtIso,
    plan,
    prevHash
  );
  const fnv1a64Digest = fnv1a64Hex(canonical);
  const syncRecordHash = [0, 1, 2, 3]
    .map((round) => fnv1a64Hex(`ALLOC_CHAIN_${round}|${canonical}|${fnv1a64Digest}`))
    .join("");
  return { fnv1a64Digest, syncRecordHash };
}

export function createInitialAllocationBundle(
  partners: InstitutionalPartnerNode[]
): PersistedAllocationBundle {
  const activePlan = buildPresetAllocationPlan("equilibrium", partners);
  const committedAtIso = "2026-12-02T08:58:43.000Z";
  const b24Stamp = encodeBase24(Math.floor(Date.parse(committedAtIso) / 1000));
  const sync = syncAllocationDigest(
    1,
    committedAtIso,
    activePlan,
    ALLOCATION_GENESIS_HASH
  );

  const safetySlot = activePlan.slots.find((s) => s.slotId === "SYS-SAFETY-HOLD");
  const unescoSlot = activePlan.slots.find((s) => s.slotId === "UNESCO-CN-001");
  const peanyaSlot = activePlan.slots.find((s) => s.slotId === "PEANYA-ANCHOR-00");

  const seedRecord: AllocationCommitRecord = {
    id: "alloc-seq-0001",
    seq: 1,
    committedAtIso,
    b24Stamp,
    presetId: activePlan.presetId,
    planLabel: activePlan.planLabel,
    totalComputeCu: activePlan.totalComputeCu,
    totalBandwidthKbps: activePlan.totalBandwidthKbps,
    recommendedStreamHz: activePlan.recommendedStreamHz,
    safetyPct: safetySlot?.weightPct ?? 20,
    unescoChinaPct: unescoSlot?.weightPct ?? 20,
    peanyaPct: peanyaSlot?.weightPct ?? 25,
    computeMix: { ...activePlan.computeMix },
    fnv1a64Digest: sync.fnv1a64Digest,
    sha256Digest: sync.syncRecordHash,
    prevHash: ALLOCATION_GENESIS_HASH,
    recordHash: sync.syncRecordHash,
  };

  return {
    activePlan,
    ledger: [seedRecord],
  };
}

export async function commitAllocationPlan(
  bundle: PersistedAllocationBundle,
  plan: ResourceAllocationPlan,
  nowMs: number = Date.now()
): Promise<PersistedAllocationBundle> {
  const normalizedPlan: ResourceAllocationPlan = {
    ...plan,
    computeMix: normalizeComputeMix(plan.computeMix),
    slots: rebalanceSlotsWithSafetyFloor(
      plan.slots,
      plan.totalComputeCu,
      plan.totalBandwidthKbps,
      plan.recommendedStreamHz
    ),
  };

  const committedAtIso = new Date(nowMs).toISOString();
  const b24Stamp = encodeBase24(Math.floor(nowMs / 1000));
  const last = bundle.ledger[bundle.ledger.length - 1];
  const nextSeq = last ? last.seq + 1 : 1;
  const prevHash = last ? last.recordHash : ALLOCATION_GENESIS_HASH;

  const canonical = buildCanonicalAllocationString(
    nextSeq,
    committedAtIso,
    normalizedPlan,
    prevHash
  );
  const fnv1a64Digest = fnv1a64Hex(canonical);
  const sha256Digest = await computePartnerSha256(canonical);
  const sync = syncAllocationDigest(
    nextSeq,
    committedAtIso,
    normalizedPlan,
    prevHash
  );

  const safetySlot = normalizedPlan.slots.find((s) => s.slotId === "SYS-SAFETY-HOLD");
  const unescoSlot = normalizedPlan.slots.find((s) => s.slotId === "UNESCO-CN-001");
  const peanyaSlot = normalizedPlan.slots.find((s) => s.slotId === "PEANYA-ANCHOR-00");

  const nextRecord: AllocationCommitRecord = {
    id: `alloc-seq-${String(nextSeq).padStart(4, "0")}`,
    seq: nextSeq,
    committedAtIso,
    b24Stamp,
    presetId: normalizedPlan.presetId,
    planLabel: normalizedPlan.planLabel,
    totalComputeCu: normalizedPlan.totalComputeCu,
    totalBandwidthKbps: normalizedPlan.totalBandwidthKbps,
    recommendedStreamHz: normalizedPlan.recommendedStreamHz,
    safetyPct: safetySlot?.weightPct ?? 0,
    unescoChinaPct: unescoSlot?.weightPct ?? 0,
    peanyaPct: peanyaSlot?.weightPct ?? 0,
    computeMix: { ...normalizedPlan.computeMix },
    fnv1a64Digest,
    sha256Digest,
    prevHash,
    recordHash: sync.syncRecordHash,
  };

  const nextBundle: PersistedAllocationBundle = {
    activePlan: normalizedPlan,
    ledger: [...bundle.ledger, nextRecord],
  };
  saveAllocationBundle(nextBundle);
  return nextBundle;
}

export function verifyAllocationLedger(ledger: AllocationCommitRecord[]): {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string;
} {
  if (ledger.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtSeq: null,
      reason: "Allocation ledger empty",
    };
  }
  for (let i = 0; i < ledger.length; i++) {
    const entry = ledger[i];
    if (entry.seq !== i + 1) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: entry.seq,
        reason: `Sequence gap at index ${i}: expected SEQ=${i + 1}, found SEQ=${entry.seq}`,
      };
    }
    const expectedPrev =
      i === 0 ? ALLOCATION_GENESIS_HASH : ledger[i - 1].recordHash;
    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: entry.seq,
        reason: `Previous hash mismatch at SEQ=${entry.seq}`,
      };
    }
  }
  return {
    valid: true,
    checkedCount: ledger.length,
    brokenAtSeq: null,
    reason: `All ${ledger.length} resource allocation commits verified (ADD_MORE_NEVER_ERASE).`,
  };
}

export function loadAllocationBundle(
  partners: InstitutionalPartnerNode[]
): PersistedAllocationBundle {
  try {
    if (typeof localStorage === "undefined") {
      return createInitialAllocationBundle(partners);
    }
    const raw = localStorage.getItem(RESOURCE_ALLOCATION_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialAllocationBundle(partners);
      localStorage.setItem(
        RESOURCE_ALLOCATION_STORAGE_KEY,
        JSON.stringify(initial)
      );
      return initial;
    }
    const parsed = JSON.parse(raw) as PersistedAllocationBundle;
    if (
      !parsed ||
      !parsed.activePlan ||
      !Array.isArray(parsed.activePlan.slots) ||
      !Array.isArray(parsed.ledger)
    ) {
      const initial = createInitialAllocationBundle(partners);
      localStorage.setItem(
        RESOURCE_ALLOCATION_STORAGE_KEY,
        JSON.stringify(initial)
      );
      return initial;
    }
    return {
      activePlan: syncPlanWithPartners(parsed.activePlan, partners),
      ledger: parsed.ledger,
    };
  } catch {
    return createInitialAllocationBundle(partners);
  }
}

export function saveAllocationBundle(bundle: PersistedAllocationBundle): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      RESOURCE_ALLOCATION_STORAGE_KEY,
      JSON.stringify(bundle)
    );
  } catch {
    // Ignore storage quota restrictions
  }
}

export function buildAllocationSe33Frame(
  plan: ResourceAllocationPlan,
  sequenceId: bigint
): SE33FrameData {
  const unescoSlot = plan.slots.find((s) => s.slotId === "UNESCO-CN-001");
  const safetySlot = plan.slots.find((s) => s.slotId === "SYS-SAFETY-HOLD");
  const payloadObj = {
    event: "SYSTEM_RESOURCE_ALLOCATION",
    preset: plan.presetId,
    total_cu: plan.totalComputeCu,
    bandwidth_kbps: plan.totalBandwidthKbps,
    stream_hz: plan.recommendedStreamHz,
    safety_pct: safetySlot?.weightPct ?? MIN_SAFETY_FLOOR_PCT,
    unesco_cn_pct: unescoSlot?.weightPct ?? 0,
    mix: plan.computeMix,
    sim: true,
  };
  const payload = new TextEncoder().encode(JSON.stringify(payloadObj));
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.COMMAND,
    flags: 0x05,
    payload,
  });
  return decodeSE33Frame(rawBuffer, "RESOURCE_ALLOCATOR");
}
