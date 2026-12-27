import { PayloadType, SE33FrameData } from "../types/se33";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import { fnv1a64Hex } from "./exportHelper";
import { encodeBase24 } from "./khandhaLoop";
import { computePartnerSha256 } from "./partnerRegistry";

export const MID_TIER_STORAGE_KEY = "ekadonis_mid_tier_zh_th_v1";

export type MidTierRole =
  | "BILINGUAL_LIAISON"
  | "TELEMETRY_COORDINATOR"
  | "QUALITY_REVIEWER"
  | "NODE_OPERATOR";

export type ZhThProficiency =
  | "ZH-TH_NATIVE_EQUIV"
  | "ZH-TH_PROFESSIONAL"
  | "ZH-TH_WORKING";

export type MidTierOperatorStatus =
  | "ACTIVE_MID_TIER"
  | "CANDIDATE_EVALUATION"
  | "HOLD_REVIEW";

export interface MidTierPermissions {
  canMonitorTelemetry: boolean;
  canCoordinateUnescoNode: boolean;
  canLogKhandhaIntake: boolean;
  canModifySafetyFloor: false;
  canEraseLedger: false;
}

export interface MidTierOperatorRecord {
  id: string;
  operatorCode: string;
  displayAlias: string;
  thaiRoleTitle: string;
  role: MidTierRole;
  languagePair: "ZH-TH";
  proficiency: ZhThProficiency;
  assignedNodeCode: string;
  skills: string[];
  langScore: number;
  techScore: number;
  safetyScore: number;
  meritComposite: number;
  clearanceTier: "TIER_2_MID_INTERNAL";
  status: MidTierOperatorStatus;
  permissions: MidTierPermissions;
  epistemicGuard: string;
  createdAtIso: string;
  b24Stamp: string;
}

export interface MidTierAuditEvent {
  id: string;
  seq: number;
  eventType: "SEED_ONBOARD" | "CANDIDATE_REGISTERED" | "SELECTED_MID_TIER" | "PLACED_ON_HOLD";
  operatorCode: string;
  assignedNodeCode: string;
  meritComposite: number;
  statusAfter: MidTierOperatorStatus;
  note: string;
  timestampIso: string;
  b24Stamp: string;
  fnv1a64Digest: string;
  sha256Digest: string;
  prevHash: string;
  recordHash: string;
}

export interface PersistedMidTierBundle {
  operators: MidTierOperatorRecord[];
  auditChain: MidTierAuditEvent[];
}

export interface NewMidTierCandidateInput {
  operatorCode: string;
  displayAlias: string;
  thaiRoleTitle: string;
  role: MidTierRole;
  proficiency: ZhThProficiency;
  assignedNodeCode: string;
  skills: string[];
  langScore: number;
  techScore: number;
  safetyScore: number;
  autoSelectIfQualified?: boolean;
  nowMs?: number;
}

export const MID_TIER_GENESIS_HASH = "0".repeat(64);
export const MID_TIER_QUALIFYING_THRESHOLD = 75;

/**
 * Pure merit-based weighted score (40% ZH-TH language + 35% technical S.E.33 + 25% safety/PDPA).
 * Never considers ethnicity, ancestry, or protected demographic attributes.
 */
export function computeMeritComposite(
  langScore: number,
  techScore: number,
  safetyScore: number
): number {
  const clamp = (n: number) => Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
  const l = clamp(langScore);
  const t = clamp(techScore);
  const s = clamp(safetyScore);
  return Math.round((l * 0.4 + t * 0.35 + s * 0.25) * 10) / 10;
}

function buildCanonicalEventString(
  seq: number,
  eventType: MidTierAuditEvent["eventType"],
  operatorCode: string,
  assignedNodeCode: string,
  meritComposite: number,
  statusAfter: MidTierOperatorStatus,
  timestampIso: string,
  prevHash: string
): string {
  return [
    `SEQ=${seq}`,
    `EVT=${eventType}`,
    `OP=${operatorCode}`,
    `NODE=${assignedNodeCode}`,
    `SCORE=${meritComposite.toFixed(1)}`,
    `STATUS=${statusAfter}`,
    `AT=${timestampIso}`,
    `PREV=${prevHash}`,
    "RULE=MERIT_ZH_TH_ONLY|ADD_MORE_NEVER_ERASE|PII_ZERO_STORE=true",
  ].join("|");
}

function syncEventDigest(
  seq: number,
  eventType: MidTierAuditEvent["eventType"],
  operatorCode: string,
  assignedNodeCode: string,
  meritComposite: number,
  statusAfter: MidTierOperatorStatus,
  timestampIso: string,
  prevHash: string
): { fnv1a64Digest: string; syncRecordHash: string } {
  const canonical = buildCanonicalEventString(
    seq,
    eventType,
    operatorCode,
    assignedNodeCode,
    meritComposite,
    statusAfter,
    timestampIso,
    prevHash
  );
  const fnv1a64Digest = fnv1a64Hex(canonical);
  const syncRecordHash = [0, 1, 2, 3]
    .map((round) => fnv1a64Hex(`MID_TIER_${round}|${canonical}|${fnv1a64Digest}`))
    .join("");
  return { fnv1a64Digest, syncRecordHash };
}

export function createInitialMidTierBundle(): PersistedMidTierBundle {
  const t1 = "2026-12-02T09:05:18.000Z";
  const b24_1 = encodeBase24(Math.floor(Date.parse(t1) / 1000));

  const op1: MidTierOperatorRecord = {
    id: "mid-op-001",
    operatorCode: "OP-MID-CNTH-001",
    displayAlias: "ZH-TH Liaison Slot A",
    thaiRoleTitle: "ผู้ประสานงานทวิภาษา จีน-ไทย ระดับกลาง (UNESCO-CN-001)",
    role: "BILINGUAL_LIAISON",
    languagePair: "ZH-TH",
    proficiency: "ZH-TH_NATIVE_EQUIV",
    assignedNodeCode: "UNESCO-CN-001",
    skills: [
      "Chinese-Thai Technical Translation",
      "UNESCO-CN-001 Node Liaison",
      "PDPA Zero-Store Compliance",
    ],
    langScore: 95,
    techScore: 86,
    safetyScore: 94,
    meritComposite: computeMeritComposite(95, 86, 94),
    clearanceTier: "TIER_2_MID_INTERNAL",
    status: "ACTIVE_MID_TIER",
    permissions: {
      canMonitorTelemetry: true,
      canCoordinateUnescoNode: true,
      canLogKhandhaIntake: true,
      canModifySafetyFloor: false,
      canEraseLedger: false,
    },
    epistemicGuard:
      "MERIT_AND_LANGUAGE_ONLY | NO_ETHNICITY_FILTER | PII_ZERO_STORE=true | SIM=TRUE",
    createdAtIso: t1,
    b24Stamp: b24_1,
  };

  const op2: MidTierOperatorRecord = {
    id: "mid-op-002",
    operatorCode: "OP-MID-CNTH-002",
    displayAlias: "ZH-TH Telemetry Slot B",
    thaiRoleTitle: "ผู้ควบคุมสัญญาณ S.E.33 ทวิภาษา จีน-ไทย ระดับกลาง",
    role: "TELEMETRY_COORDINATOR",
    languagePair: "ZH-TH",
    proficiency: "ZH-TH_PROFESSIONAL",
    assignedNodeCode: "PEANYA-ANCHOR-00",
    skills: [
      "S.E.33 Frame Verification",
      "Chinese-Thai Incident Handoff",
      "Khandha Fail-Closed Monitoring",
    ],
    langScore: 88,
    techScore: 92,
    safetyScore: 92,
    meritComposite: computeMeritComposite(88, 92, 92),
    clearanceTier: "TIER_2_MID_INTERNAL",
    status: "ACTIVE_MID_TIER",
    permissions: {
      canMonitorTelemetry: true,
      canCoordinateUnescoNode: true,
      canLogKhandhaIntake: true,
      canModifySafetyFloor: false,
      canEraseLedger: false,
    },
    epistemicGuard:
      "MERIT_AND_LANGUAGE_ONLY | NO_ETHNICITY_FILTER | PII_ZERO_STORE=true | SIM=TRUE",
    createdAtIso: t1,
    b24Stamp: b24_1,
  };

  const op3: MidTierOperatorRecord = {
    id: "mid-op-003",
    operatorCode: "OP-MID-CNTH-003",
    displayAlias: "ZH-TH Quality Candidate C",
    thaiRoleTitle: "ผู้ตรวจสอบคุณภาพทวิภาษา จีน-ไทย ระดับกลาง (รอคัดเลือก)",
    role: "QUALITY_REVIEWER",
    languagePair: "ZH-TH",
    proficiency: "ZH-TH_PROFESSIONAL",
    assignedNodeCode: "UNESCO-CN-001",
    skills: [
      "Six Sigma CAPA Documentation (ZH/TH)",
      "Append-Only Digest Audit",
      "Non-Coercion Gate Review",
    ],
    langScore: 84,
    techScore: 82,
    safetyScore: 90,
    meritComposite: computeMeritComposite(84, 82, 90),
    clearanceTier: "TIER_2_MID_INTERNAL",
    status: "CANDIDATE_EVALUATION",
    permissions: {
      canMonitorTelemetry: true,
      canCoordinateUnescoNode: false,
      canLogKhandhaIntake: false,
      canModifySafetyFloor: false,
      canEraseLedger: false,
    },
    epistemicGuard:
      "MERIT_AND_LANGUAGE_ONLY | NO_ETHNICITY_FILTER | PII_ZERO_STORE=true | SIM=TRUE",
    createdAtIso: t1,
    b24Stamp: b24_1,
  };

  const ops = [op1, op2, op3];
  const auditChain: MidTierAuditEvent[] = [];
  let prevHash = MID_TIER_GENESIS_HASH;

  ops.forEach((op, idx) => {
    const seq = idx + 1;
    const evtType: MidTierAuditEvent["eventType"] =
      op.status === "ACTIVE_MID_TIER" ? "SELECTED_MID_TIER" : "CANDIDATE_REGISTERED";
    const sync = syncEventDigest(
      seq,
      evtType,
      op.operatorCode,
      op.assignedNodeCode,
      op.meritComposite,
      op.status,
      op.createdAtIso,
      prevHash
    );
    const event: MidTierAuditEvent = {
      id: `mid-evt-${String(seq).padStart(4, "0")}`,
      seq,
      eventType: evtType,
      operatorCode: op.operatorCode,
      assignedNodeCode: op.assignedNodeCode,
      meritComposite: op.meritComposite,
      statusAfter: op.status,
      note:
        op.status === "ACTIVE_MID_TIER"
          ? `Selected for TIER_2_MID_INTERNAL (${op.proficiency})`
          : `Registered candidate for ZH-TH mid-tier evaluation`,
      timestampIso: op.createdAtIso,
      b24Stamp: op.b24Stamp,
      fnv1a64Digest: sync.fnv1a64Digest,
      sha256Digest: sync.syncRecordHash,
      prevHash,
      recordHash: sync.syncRecordHash,
    };
    auditChain.push(event);
    prevHash = event.recordHash;
  });

  return {
    operators: ops,
    auditChain,
  };
}

export async function registerMidTierCandidate(
  bundle: PersistedMidTierBundle,
  input: NewMidTierCandidateInput
): Promise<PersistedMidTierBundle> {
  const code = input.operatorCode.trim().toUpperCase();
  const alias = input.displayAlias.trim();
  if (!code) throw new Error("Operator code is required");
  if (!alias) throw new Error("Display alias / slot name is required");
  if (bundle.operators.some((o) => o.operatorCode.toUpperCase() === code)) {
    throw new Error(`Operator code ${code} already exists (ADD_MORE_NEVER_ERASE)`);
  }

  const nowMs = input.nowMs ?? Date.now();
  const timestampIso = new Date(nowMs).toISOString();
  const b24Stamp = encodeBase24(Math.floor(nowMs / 1000));
  const meritComposite = computeMeritComposite(
    input.langScore,
    input.techScore,
    input.safetyScore
  );

  const qualify =
    Boolean(input.autoSelectIfQualified) &&
    meritComposite >= MID_TIER_QUALIFYING_THRESHOLD;
  const status: MidTierOperatorStatus = qualify
    ? "ACTIVE_MID_TIER"
    : "CANDIDATE_EVALUATION";

  const newOp: MidTierOperatorRecord = {
    id: `mid-op-${String(bundle.operators.length + 1).padStart(3, "0")}`,
    operatorCode: code,
    displayAlias: alias,
    thaiRoleTitle: input.thaiRoleTitle.trim() || `${alias} (จีน-ไทย ระดับกลาง)`,
    role: input.role,
    languagePair: "ZH-TH",
    proficiency: input.proficiency,
    assignedNodeCode: input.assignedNodeCode.trim() || "UNESCO-CN-001",
    skills:
      input.skills.length > 0
        ? input.skills
        : ["Chinese-Thai Coordination", "S.E.33 Telemetry Support"],
    langScore: input.langScore,
    techScore: input.techScore,
    safetyScore: input.safetyScore,
    meritComposite,
    clearanceTier: "TIER_2_MID_INTERNAL",
    status,
    permissions: {
      canMonitorTelemetry: true,
      canCoordinateUnescoNode: qualify,
      canLogKhandhaIntake: qualify,
      canModifySafetyFloor: false,
      canEraseLedger: false,
    },
    epistemicGuard:
      "MERIT_AND_LANGUAGE_ONLY | NO_ETHNICITY_FILTER | PII_ZERO_STORE=true | SIM=TRUE",
    createdAtIso: timestampIso,
    b24Stamp,
  };

  const lastEvt = bundle.auditChain[bundle.auditChain.length - 1];
  const nextSeq = lastEvt ? lastEvt.seq + 1 : 1;
  const prevHash = lastEvt ? lastEvt.recordHash : MID_TIER_GENESIS_HASH;
  const evtType: MidTierAuditEvent["eventType"] = qualify
    ? "SELECTED_MID_TIER"
    : "CANDIDATE_REGISTERED";

  const canonical = buildCanonicalEventString(
    nextSeq,
    evtType,
    newOp.operatorCode,
    newOp.assignedNodeCode,
    newOp.meritComposite,
    status,
    timestampIso,
    prevHash
  );
  const sha256Digest = await computePartnerSha256(canonical);
  const sync = syncEventDigest(
    nextSeq,
    evtType,
    newOp.operatorCode,
    newOp.assignedNodeCode,
    newOp.meritComposite,
    status,
    timestampIso,
    prevHash
  );

  const newEvent: MidTierAuditEvent = {
    id: `mid-evt-${String(nextSeq).padStart(4, "0")}`,
    seq: nextSeq,
    eventType: evtType,
    operatorCode: newOp.operatorCode,
    assignedNodeCode: newOp.assignedNodeCode,
    meritComposite: newOp.meritComposite,
    statusAfter: status,
    note: qualify
      ? `Qualified (score ${meritComposite}) & selected to TIER_2_MID_INTERNAL`
      : `Registered for ZH-TH mid-tier evaluation (score ${meritComposite})`,
    timestampIso,
    b24Stamp,
    fnv1a64Digest: sync.fnv1a64Digest,
    sha256Digest,
    prevHash,
    recordHash: sync.syncRecordHash,
  };

  const nextBundle: PersistedMidTierBundle = {
    operators: [...bundle.operators, newOp],
    auditChain: [...bundle.auditChain, newEvent],
  };
  saveMidTierBundle(nextBundle);
  return nextBundle;
}

export async function updateMidTierOperatorStatus(
  bundle: PersistedMidTierBundle,
  operatorCode: string,
  targetStatus: MidTierOperatorStatus,
  nowMs: number = Date.now()
): Promise<PersistedMidTierBundle> {
  const target = bundle.operators.find((o) => o.operatorCode === operatorCode);
  if (!target) {
    throw new Error(`Operator ${operatorCode} not found`);
  }
  if (
    targetStatus === "ACTIVE_MID_TIER" &&
    target.meritComposite < MID_TIER_QUALIFYING_THRESHOLD
  ) {
    throw new Error(
      `Merit score ${target.meritComposite} is below mid-tier threshold (${MID_TIER_QUALIFYING_THRESHOLD})`
    );
  }

  const timestampIso = new Date(nowMs).toISOString();
  const b24Stamp = encodeBase24(Math.floor(nowMs / 1000));
  const lastEvt = bundle.auditChain[bundle.auditChain.length - 1];
  const nextSeq = lastEvt ? lastEvt.seq + 1 : 1;
  const prevHash = lastEvt ? lastEvt.recordHash : MID_TIER_GENESIS_HASH;
  const evtType: MidTierAuditEvent["eventType"] =
    targetStatus === "ACTIVE_MID_TIER" ? "SELECTED_MID_TIER" : "PLACED_ON_HOLD";

  const canonical = buildCanonicalEventString(
    nextSeq,
    evtType,
    target.operatorCode,
    target.assignedNodeCode,
    target.meritComposite,
    targetStatus,
    timestampIso,
    prevHash
  );
  const sha256Digest = await computePartnerSha256(canonical);
  const sync = syncEventDigest(
    nextSeq,
    evtType,
    target.operatorCode,
    target.assignedNodeCode,
    target.meritComposite,
    targetStatus,
    timestampIso,
    prevHash
  );

  const updatedOps = bundle.operators.map((o) =>
    o.operatorCode === operatorCode
      ? {
          ...o,
          status: targetStatus,
          permissions: {
            canMonitorTelemetry: true,
            canCoordinateUnescoNode: targetStatus === "ACTIVE_MID_TIER",
            canLogKhandhaIntake: targetStatus === "ACTIVE_MID_TIER",
            canModifySafetyFloor: false as const,
            canEraseLedger: false as const,
          },
        }
      : o
  );

  const newEvent: MidTierAuditEvent = {
    id: `mid-evt-${String(nextSeq).padStart(4, "0")}`,
    seq: nextSeq,
    eventType: evtType,
    operatorCode: target.operatorCode,
    assignedNodeCode: target.assignedNodeCode,
    meritComposite: target.meritComposite,
    statusAfter: targetStatus,
    note:
      targetStatus === "ACTIVE_MID_TIER"
        ? `Selected to Mid-Tier internal role (${target.languagePair}, score ${target.meritComposite})`
        : `Placed on review hold (non-destructive RBAC lock)`,
    timestampIso,
    b24Stamp,
    fnv1a64Digest: sync.fnv1a64Digest,
    sha256Digest,
    prevHash,
    recordHash: sync.syncRecordHash,
  };

  const nextBundle: PersistedMidTierBundle = {
    operators: updatedOps,
    auditChain: [...bundle.auditChain, newEvent],
  };
  saveMidTierBundle(nextBundle);
  return nextBundle;
}

export function verifyMidTierAuditChain(events: MidTierAuditEvent[]): {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string;
} {
  if (events.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtSeq: null,
      reason: "Mid-tier audit chain empty",
    };
  }
  for (let i = 0; i < events.length; i++) {
    const evt = events[i];
    if (evt.seq !== i + 1) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: evt.seq,
        reason: `Sequence gap at index ${i}: expected SEQ=${i + 1}, got SEQ=${evt.seq}`,
      };
    }
    const expectedPrev = i === 0 ? MID_TIER_GENESIS_HASH : events[i - 1].recordHash;
    if (evt.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: evt.seq,
        reason: `Previous hash mismatch at SEQ=${evt.seq}`,
      };
    }
    const recomputed = syncEventDigest(
      evt.seq,
      evt.eventType,
      evt.operatorCode,
      evt.assignedNodeCode,
      evt.meritComposite,
      evt.statusAfter,
      evt.timestampIso,
      evt.prevHash
    );
    if (
      evt.fnv1a64Digest !== recomputed.fnv1a64Digest ||
      evt.recordHash !== recomputed.syncRecordHash
    ) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: evt.seq,
        reason: `Digest mismatch at SEQ=${evt.seq}`,
      };
    }
  }

  return {
    valid: true,
    checkedCount: events.length,
    brokenAtSeq: null,
    reason: `All ${events.length} ZH-TH mid-tier selection events verified.`,
  };
}

export function loadMidTierBundle(): PersistedMidTierBundle {
  try {
    if (typeof localStorage === "undefined") {
      return createInitialMidTierBundle();
    }
    const raw = localStorage.getItem(MID_TIER_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialMidTierBundle();
      localStorage.setItem(MID_TIER_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as PersistedMidTierBundle;
    if (
      !parsed ||
      !Array.isArray(parsed.operators) ||
      !Array.isArray(parsed.auditChain) ||
      parsed.operators.length === 0
    ) {
      const initial = createInitialMidTierBundle();
      localStorage.setItem(MID_TIER_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return parsed;
  } catch {
    return createInitialMidTierBundle();
  }
}

export function saveMidTierBundle(bundle: PersistedMidTierBundle): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(MID_TIER_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function buildMidTierOperatorSe33Frame(
  op: MidTierOperatorRecord,
  sequenceId: bigint
): SE33FrameData {
  const payloadObj = {
    event: "MID_TIER_ZH_TH_SELECTION",
    operator_code: op.operatorCode,
    language_pair: op.languagePair,
    proficiency: op.proficiency,
    role: op.role,
    clearance: op.clearanceTier,
    assigned_node: op.assignedNodeCode,
    merit_score: op.meritComposite,
    status: op.status,
    safety_floor_locked: true,
    sim: true,
  };
  const payload = new TextEncoder().encode(JSON.stringify(payloadObj));
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload,
  });
  return decodeSE33Frame(rawBuffer, op.operatorCode);
}
