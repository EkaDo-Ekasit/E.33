import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// NEBULA_N001_VESICLE_CELL_TIME_ECHO — KAIABC / GUV SYNTHETIC VESICLE CAPSULE
// ============================================================================
// CAPSULE_ID=NEBULA_N001_VESICLE_CELL_TIME_ECHO | PROJECT=NEBULA N-001
// BRANCH=n001-bridge-live | TIMEZONE=Asia/Bangkok | TIMESTAMP=ISO8601
// CORE=KAIABC_CIRCADIAN_OSCILLATOR | CONTAINER=GUV_SYNTHETIC_VESICLE
// SIGNAL=PHASE_PERIOD_AMPLITUDE | CARGO=RNA_PROTEIN_LIPID_METADATA
// REFERENCE=DOI_PMID_PMC | VALIDATION=EVIDENCE_REQUIRED
// EV_TRANSFER_OF_COMPLETE_CLOCK=UNKNOWN | SYNTHETIC_GUV_CLOCK=SUPPORTED
// DIGITAL_PORTABLE_CAPSULE=CREATED | WET_LAB=NOT_EXECUTED
// CLINICAL_VALIDATION=NOT_ESTABLISHED | LAW=LOVE=ANCHOR | UNKNOWN_SOURCE=HOLD
// ============================================================================

export const VESICLE_LEDGER_STORAGE_KEY = "ekadonis_vesicle_cell_time_echo_v1";

export const VESICLE_CAPSULE_SPEC = {
  capsuleId: "NEBULA_N001_VESICLE_CELL_TIME_ECHO",
  project: "NEBULA N-001",
  branch: "n001-bridge-live",
  timezone: "Asia/Bangkok",
  core: "KAIABC_CIRCADIAN_OSCILLATOR",
  container: "GUV_SYNTHETIC_VESICLE",
  signal: "PHASE_PERIOD_AMPLITUDE",
  cargo: "RNA_PROTEIN_LIPID_METADATA",
  timestampFormat: "ISO8601",
  referenceStandard: "DOI_PMID_PMC",
  validation: "EVIDENCE_REQUIRED",
  evTransferOfCompleteClock: "UNKNOWN",
  syntheticGuvClock: "SUPPORTED",
  digitalPortableCapsule: "CREATED",
  wetLab: "NOT_EXECUTED",
  clinicalValidation: "NOT_ESTABLISHED",
  law: "LOVE=ANCHOR",
  governance: ["VERIFY_BEFORE_INTEGRATION", "UNKNOWN_SOURCE=HOLD", "ADD_MORE_NEVER_ERASE"] as const,
} as const;

export const DEFAULT_VESICLE_CAPSULE_TEXT = [
  "CAPSULE_ID=NEBULA_N001_VESICLE_CELL_TIME_ECHO",
  "PROJECT=NEBULA N-001",
  "BRANCH=n001-bridge-live",
  "TIMEZONE=Asia/Bangkok",
  "CORE=KAIABC_CIRCADIAN_OSCILLATOR",
  "CONTAINER=GUV_SYNTHETIC_VESICLE",
  "SIGNAL=PHASE_PERIOD_AMPLITUDE",
  "CARGO=RNA_PROTEIN_LIPID_METADATA",
  "TIMESTAMP=ISO8601",
  "REFERENCE=DOI_PMID_PMC",
  "VALIDATION=EVIDENCE_REQUIRED",
  "EV_TRANSFER_OF_COMPLETE_CLOCK=UNKNOWN",
  "SYNTHETIC_GUV_CLOCK=SUPPORTED",
  "DIGITAL_PORTABLE_CAPSULE=CREATED",
  "WET_LAB=NOT_EXECUTED",
  "CLINICAL_VALIDATION=NOT_ESTABLISHED",
  "LAW=LOVE=ANCHOR",
  "VERIFY_BEFORE_INTEGRATION",
  "UNKNOWN_SOURCE=HOLD",
].join("\n");

export interface VesicleEpistemicGate {
  id: string;
  label: string;
  status: "SUPPORTED" | "CREATED" | "UNKNOWN_HOLD" | "NOT_EXECUTED" | "NOT_ESTABLISHED" | "ENFORCED";
  note: string;
}

export const VESICLE_EPISTEMIC_GATES: ReadonlyArray<VesicleEpistemicGate> = [
  {
    id: "SYNTHETIC_GUV_CLOCK",
    label: "SYNTHETIC_GUV_CLOCK=SUPPORTED",
    status: "SUPPORTED",
    note: "In-vitro reconstituted KaiABC circadian oscillation encapsulated inside synthetic GUV compartments is supported in literature (digital model only here).",
  },
  {
    id: "EV_TRANSFER_OF_COMPLETE_CLOCK",
    label: "EV_TRANSFER_OF_COMPLETE_CLOCK=UNKNOWN",
    status: "UNKNOWN_HOLD",
    note: "Whether natural extracellular vesicles transfer a complete autonomous circadian clock remains UNKNOWN and stays on strict HOLD pending primary DOI/PMID/PMC evidence.",
  },
  {
    id: "DIGITAL_PORTABLE_CAPSULE",
    label: "DIGITAL_PORTABLE_CAPSULE=CREATED",
    status: "CREATED",
    note: "Deterministic JSON / SHA-256 / S.E.33 portable digital capsule built with ISO8601 UTC + Asia/Bangkok timestamps.",
  },
  {
    id: "WET_LAB",
    label: "WET_LAB=NOT_EXECUTED",
    status: "NOT_EXECUTED",
    note: "No wet-lab GUV preparation, fluorescence microscopy, or ATP consumption assay has been executed by this software.",
  },
  {
    id: "CLINICAL_VALIDATION",
    label: "CLINICAL_VALIDATION=NOT_ESTABLISHED",
    status: "NOT_ESTABLISHED",
    note: "Non-clinical computational research capsule only; zero diagnostic or therapeutic claims.",
  },
  {
    id: "UNKNOWN_SOURCE",
    label: "UNKNOWN_SOURCE=HOLD (VERIFY_BEFORE_INTEGRATION)",
    status: "ENFORCED",
    note: "Any unverified claim or missing DOI/PMID/PMC citation is held fail-closed prior to ledger integration.",
  },
];

// ---------- Timing Helper ----------
export function formatAsiaBangkokIso(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${pick("year")}-${pick("month")}-${pick("day")}T${pick("hour")}:${pick("minute")}:${pick("second")}+07:00`;
}

// ---------- KaiABC GUV Oscillator Simulator (SIGNAL=PHASE_PERIOD_AMPLITUDE) ----------
export interface VesicleKaiAbcParams {
  periodHours: number; // ~24.0 h (KaiABC Q10-compensated period)
  phaseOffsetHours: number; // 0..24 h
  amplitude: number; // 0.1..1.0 normalized phosphorylation amplitude
  guvDiameterUm: number; // 5..40 µm synthetic GUV vesicle diameter
  temperatureC: number; // 25..37 °C (KaiABC temperature compensation)
  atpPoolMm: number; // 0.5..5.0 mM simulated ATP buffer
}

export const DEFAULT_VESICLE_KAIABC_PARAMS: VesicleKaiAbcParams = {
  periodHours: 24.0,
  phaseOffsetHours: 2.5,
  amplitude: 0.86,
  guvDiameterUm: 18.0,
  temperatureC: 30.0,
  atpPoolMm: 2.0,
};

export interface VesicleSignalPoint {
  hour: number;
  kaiCPhosphoLevel: number; // 0..1 normalized
  phaseRad: number;
  envelopeAmplitude: number;
}

export interface VesicleCargoMetadata {
  rnaTagCount: number;
  proteinStoichiometry: string; // e.g. "KaiA:KaiB:KaiC = 1:3:6 (simulated)"
  lipidBilayerSpec: string;
  vesicleVolumeFl: number;
}

export interface VesicleKaiAbcSimResult {
  points: VesicleSignalPoint[];
  effectivePeriodHours: number;
  phaseDegrees: number;
  sustainedAmplitude: number;
  q10StabilityIndex: number;
  cargoMetadata: VesicleCargoMetadata;
  wetLabExecuted: false;
  clinicalValidationEstablished: false;
}

export function simulateVesicleKaiAbc(
  raw: VesicleKaiAbcParams
): VesicleKaiAbcSimResult {
  const basePeriod = Math.max(18, Math.min(30, raw.periodHours));
  const phaseOffset = Math.max(0, Math.min(24, raw.phaseOffsetHours));
  const baseAmp = Math.max(0.1, Math.min(1.0, raw.amplitude));
  const diameter = Math.max(2, Math.min(60, raw.guvDiameterUm));
  const temp = Math.max(20, Math.min(42, raw.temperatureC));
  const atp = Math.max(0.2, Math.min(6.0, raw.atpPoolMm));

  // KaiABC is characteristically temperature-compensated (minimal period drift near 30C)
  const tempDrift = (temp - 30) * 0.04;
  const effectivePeriodHours = Number((basePeriod - tempDrift).toFixed(2));
  const q10StabilityIndex = Number(
    Math.max(0.5, Math.min(1.0, 1.0 - Math.abs(temp - 30) * 0.015)).toFixed(4)
  );

  // Confinement & ATP sustainability inside synthetic GUV
  const confinementFactor = Math.min(1.0, 0.72 + (diameter / 40) * 0.28);
  const atpDecayRate = atp >= 1.5 ? 0.0015 : 0.0065;

  const points: VesicleSignalPoint[] = [];
  for (let hour = 0; hour <= 72; hour += 2) {
    const omega = (2 * Math.PI) / effectivePeriodHours;
    const phaseRad = omega * (hour - phaseOffset);
    const envelopeAmplitude = Number(
      (baseAmp * confinementFactor * Math.exp(-atpDecayRate * hour)).toFixed(4)
    );
    const kaiCPhosphoLevel = Number(
      Math.max(0, Math.min(1, 0.5 + 0.45 * envelopeAmplitude * Math.cos(phaseRad))).toFixed(4)
    );
    points.push({
      hour,
      kaiCPhosphoLevel,
      phaseRad: Number((((phaseRad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).toFixed(4)),
      envelopeAmplitude,
    });
  }

  // Volume of sphere in femtoliters (1 µm³ = 1 fL)
  const radius = diameter / 2;
  const vesicleVolumeFl = Number(((4 / 3) * Math.PI * Math.pow(radius, 3)).toFixed(1));
  const phaseDegrees = Number((((phaseOffset / effectivePeriodHours) * 360) % 360).toFixed(1));
  const sustainedAmplitude = points[points.length - 1]?.envelopeAmplitude ?? baseAmp;

  return {
    points,
    effectivePeriodHours,
    phaseDegrees,
    sustainedAmplitude,
    q10StabilityIndex,
    cargoMetadata: {
      rnaTagCount: 3,
      proteinStoichiometry: "KaiA:KaiB:KaiC = 1:3:6 (in-silico GUV model)",
      lipidBilayerSpec: "DOPC:POPC:Cholesterol (70:20:10 mol%, nominal)",
      vesicleVolumeFl,
    },
    wetLabExecuted: false,
    clinicalValidationEstablished: false,
  };
}

// ---------- Primary Reference & Evidence Validation Gate (DOI / PMID / PMC) ----------
export interface ReferenceValidationResult {
  validFormat: boolean;
  refType: "DOI" | "PMID" | "PMC" | "NONE" | "UNVERIFIED_FORMAT";
  normalizedRef: string;
  gateDecision: "READY_WITH_CITATION" | "HOLD_EVIDENCE_REQUIRED";
  reason: string;
}

export function validatePrimaryReference(
  rawRef: string,
  evClaimAttempt: "UNKNOWN_HOLD" | "CLAIM_COMPLETE_EV_TRANSFER" = "UNKNOWN_HOLD"
): ReferenceValidationResult {
  const clean = rawRef.trim();
  const isDoi = /^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/.test(clean);
  const isPmid = /^(PMID:)?\d{6,10}$/i.test(clean);
  const isPmc = /^PMC\d{5,10}$/i.test(clean);

  if (!clean) {
    return {
      validFormat: false,
      refType: "NONE",
      normalizedRef: "",
      gateDecision: "HOLD_EVIDENCE_REQUIRED",
      reason: "VALIDATION=EVIDENCE_REQUIRED -> Missing DOI/PMID/PMC reference (UNKNOWN_SOURCE=HOLD)",
    };
  }

  let refType: ReferenceValidationResult["refType"] = "UNVERIFIED_FORMAT";
  if (isDoi) refType = "DOI";
  else if (isPmid) refType = "PMID";
  else if (isPmc) refType = "PMC";

  if (refType === "UNVERIFIED_FORMAT") {
    return {
      validFormat: false,
      refType,
      normalizedRef: clean,
      gateDecision: "HOLD_EVIDENCE_REQUIRED",
      reason: "Reference does not match canonical DOI (10.xxxx/...), PMID, or PMC format -> HOLD",
    };
  }

  if (evClaimAttempt === "CLAIM_COMPLETE_EV_TRANSFER") {
    return {
      validFormat: true,
      refType,
      normalizedRef: clean,
      gateDecision: "HOLD_EVIDENCE_REQUIRED",
      reason:
        "EV_TRANSFER_OF_COMPLETE_CLOCK=UNKNOWN: citation string alone does not prove biological transfer without human wet-lab review.",
    };
  }

  return {
    validFormat: true,
    refType,
    normalizedRef: clean,
    gateDecision: "READY_WITH_CITATION",
    reason: `Canonical ${refType} syntax verified for RESEARCH_ONLY reference logging (VERIFY_BEFORE_INTEGRATION retained).`,
  };
}

// ---------- Canonical Capsule Block Parser (Fail-Closed) ----------
export interface ParsedVesicleCapsuleResult {
  valid: boolean;
  reason?: string;
  capsuleId: string;
  project: string;
  evTransferStatus: string;
  wetLabStatus: string;
  unknownSourceRulePresent: boolean;
  verifyBeforeIntegrationPresent: boolean;
  digestSha256: string;
}

export function parseVesicleCapsuleBlock(rawText: string): ParsedVesicleCapsuleResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      valid: false,
      reason: "EMPTY_CAPSULE_HOLD",
      capsuleId: "",
      project: "",
      evTransferStatus: "UNKNOWN",
      wetLabStatus: "NOT_EXECUTED",
      unknownSourceRulePresent: false,
      verifyBeforeIntegrationPresent: false,
      digestSha256: sha256Hex(""),
    };
  }

  const fields: Record<string, string> = {};
  const flags = new Set<string>();
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) {
      flags.add(line.toUpperCase());
      continue;
    }
    const key = line.slice(0, eqIdx).trim().toUpperCase();
    const val = line.slice(eqIdx + 1).trim();
    fields[key] = val;
  }

  const capsuleId = fields.CAPSULE_ID ?? "";
  const project = fields.PROJECT ?? "";
  const evTransferStatus = fields.EV_TRANSFER_OF_COMPLETE_CLOCK ?? "UNKNOWN";
  const wetLabStatus = fields.WET_LAB ?? "NOT_EXECUTED";
  const unknownSourceRulePresent = fields.UNKNOWN_SOURCE === "HOLD";
  const verifyBeforeIntegrationPresent =
    flags.has("VERIFY_BEFORE_INTEGRATION") || fields.VERIFY_BEFORE_INTEGRATION === "TRUE";

  if (!capsuleId || !project || !fields.CORE || !fields.CONTAINER) {
    return {
      valid: false,
      reason: "MISSING_REQUIRED_CAPSULE_HEADERS",
      capsuleId,
      project,
      evTransferStatus,
      wetLabStatus,
      unknownSourceRulePresent,
      verifyBeforeIntegrationPresent,
      digestSha256: sha256Hex(trimmed),
    };
  }

  if (!unknownSourceRulePresent || !verifyBeforeIntegrationPresent) {
    return {
      valid: false,
      reason: "MISSING_GOVERNANCE_GUARD (UNKNOWN_SOURCE=HOLD & VERIFY_BEFORE_INTEGRATION)",
      capsuleId,
      project,
      evTransferStatus,
      wetLabStatus,
      unknownSourceRulePresent,
      verifyBeforeIntegrationPresent,
      digestSha256: sha256Hex(trimmed),
    };
  }

  if (wetLabStatus !== "NOT_EXECUTED" || fields.CLINICAL_VALIDATION !== "NOT_ESTABLISHED") {
    return {
      valid: false,
      reason: "SAFETY_INVARIANT_HOLD (WET_LAB must stay NOT_EXECUTED & CLINICAL_VALIDATION=NOT_ESTABLISHED)",
      capsuleId,
      project,
      evTransferStatus,
      wetLabStatus,
      unknownSourceRulePresent,
      verifyBeforeIntegrationPresent,
      digestSha256: sha256Hex(trimmed),
    };
  }

  return {
    valid: true,
    capsuleId,
    project,
    evTransferStatus,
    wetLabStatus,
    unknownSourceRulePresent,
    verifyBeforeIntegrationPresent,
    digestSha256: sha256Hex(trimmed),
  };
}

// ---------- Append-Only SHA-256 Vesicle Echo Ledger ----------
export interface VesicleLedgerEntry {
  seq: number;
  entryId: string;
  capsuleId: string;
  timestampIsoUtc: string;
  timestampBangkok: string;
  reference: string;
  referenceGate: ReferenceValidationResult["gateDecision"];
  evTransferStatus: "UNKNOWN";
  syntheticGuvClock: "SUPPORTED";
  wetLab: "NOT_EXECUTED";
  clinicalValidation: "NOT_ESTABLISHED";
  signalSummary: {
    periodHours: number;
    phaseDegrees: number;
    sustainedAmplitude: number;
  };
  prevHash: string;
  entryHash: string;
}

export interface VesicleExportSummary {
  capsuleId: string;
  totalEntries: number;
  effectivePeriodHours: number;
  phaseDegrees: number;
  sustainedAmplitude: number;
  evTransferOfCompleteClock: "UNKNOWN";
  syntheticGuvClock: "SUPPORTED";
  wetLab: "NOT_EXECUTED";
  headHash: string;
  valid: boolean;
}

function hashVesicleEntry(withoutHash: Omit<VesicleLedgerEntry, "entryHash">): string {
  return sha256Hex(JSON.stringify(withoutHash));
}

export function createInitialVesicleLedger(): VesicleLedgerEntry[] {
  const baseSim = simulateVesicleKaiAbc(DEFAULT_VESICLE_KAIABC_PARAMS);
  const base: Omit<VesicleLedgerEntry, "entryHash"> = {
    seq: 1,
    entryId: "VESICLE-ECHO-0001-GENESIS",
    capsuleId: VESICLE_CAPSULE_SPEC.capsuleId,
    timestampIsoUtc: "2026-12-08T08:20:57.000Z",
    timestampBangkok: "2026-12-08T15:20:57+07:00",
    reference: "REFERENCE=DOI_PMID_PMC (PENDING_PRIMARY_CITATION)",
    referenceGate: "HOLD_EVIDENCE_REQUIRED",
    evTransferStatus: "UNKNOWN",
    syntheticGuvClock: "SUPPORTED",
    wetLab: "NOT_EXECUTED",
    clinicalValidation: "NOT_ESTABLISHED",
    signalSummary: {
      periodHours: baseSim.effectivePeriodHours,
      phaseDegrees: baseSim.phaseDegrees,
      sustainedAmplitude: baseSim.sustainedAmplitude,
    },
    prevHash: "GENESIS",
  };
  return [{ ...base, entryHash: hashVesicleEntry(base) }];
}

export function appendVesicleLedgerEntry(
  ledger: VesicleLedgerEntry[],
  reference: string,
  refValidation: ReferenceValidationResult,
  sim: VesicleKaiAbcSimResult
): VesicleLedgerEntry[] {
  const prev = ledger[ledger.length - 1];
  const nextSeq = (prev?.seq ?? 0) + 1;
  const now = new Date();
  const base: Omit<VesicleLedgerEntry, "entryHash"> = {
    seq: nextSeq,
    entryId: `VESICLE-ECHO-${String(nextSeq).padStart(4, "0")}`,
    capsuleId: VESICLE_CAPSULE_SPEC.capsuleId,
    timestampIsoUtc: now.toISOString(),
    timestampBangkok: formatAsiaBangkokIso(now),
    reference: reference.trim() || "UNSPECIFIED_HOLD",
    referenceGate: refValidation.gateDecision,
    evTransferStatus: "UNKNOWN",
    syntheticGuvClock: "SUPPORTED",
    wetLab: "NOT_EXECUTED",
    clinicalValidation: "NOT_ESTABLISHED",
    signalSummary: {
      periodHours: sim.effectivePeriodHours,
      phaseDegrees: sim.phaseDegrees,
      sustainedAmplitude: sim.sustainedAmplitude,
    },
    prevHash: prev?.entryHash ?? "GENESIS",
  };
  return [...ledger, { ...base, entryHash: hashVesicleEntry(base) }];
}

export function verifyVesicleLedger(
  ledger: VesicleLedgerEntry[]
): { valid: boolean; entries: number; reason?: string } {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, entries: 0, reason: "EMPTY_LEDGER" };
  }
  for (let i = 0; i < ledger.length; i++) {
    const item = ledger[i];
    const expectedPrev = i === 0 ? "GENESIS" : ledger[i - 1].entryHash;
    if (item.prevHash !== expectedPrev) {
      return { valid: false, entries: ledger.length, reason: `PREV_HASH_BROKEN_AT_${item.seq}` };
    }
    const { entryHash, ...rest } = item;
    if (entryHash !== hashVesicleEntry(rest)) {
      return { valid: false, entries: ledger.length, reason: `HASH_MISMATCH_AT_${item.seq}` };
    }
  }
  return { valid: true, entries: ledger.length };
}

export function loadVesicleLedger(): VesicleLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialVesicleLedger();
    const raw = localStorage.getItem(VESICLE_LEDGER_STORAGE_KEY);
    if (!raw) return createInitialVesicleLedger();
    const parsed = JSON.parse(raw) as VesicleLedgerEntry[];
    return verifyVesicleLedger(parsed).valid ? parsed : createInitialVesicleLedger();
  } catch {
    return createInitialVesicleLedger();
  }
}

export function saveVesicleLedger(ledger: VesicleLedgerEntry[]): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyVesicleLedger(ledger).valid) return false;
    localStorage.setItem(VESICLE_LEDGER_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildVesicleSe33Frame(
  ledger: VesicleLedgerEntry[],
  sim: VesicleKaiAbcSimResult,
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const verify = verifyVesicleLedger(ledger);
  const payloadObj = {
    capsule: VESICLE_CAPSULE_SPEC.capsuleId,
    core: VESICLE_CAPSULE_SPEC.core,
    periodH: sim.effectivePeriodHours,
    phaseDeg: sim.phaseDegrees,
    amp: sim.sustainedAmplitude,
    evTransfer: "UNKNOWN",
    wetLab: "NOT_EXECUTED",
    valid: verify.valid,
    headHashPrefix: head?.entryHash.slice(0, 16) ?? "0000000000000000",
  };
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(JSON.stringify(payloadObj)),
  });
  return decodeSE33Frame(rawBuffer, "NEBULA_VESICLE_ECHO");
}

export function readPersistedVesicleExportSummary(): VesicleExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(VESICLE_LEDGER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VesicleLedgerEntry[];
    const check = verifyVesicleLedger(parsed);
    if (!check.valid || parsed.length === 0) return null;
    const head = parsed[parsed.length - 1];
    return {
      capsuleId: head.capsuleId,
      totalEntries: parsed.length,
      effectivePeriodHours: head.signalSummary.periodHours,
      phaseDegrees: head.signalSummary.phaseDegrees,
      sustainedAmplitude: head.signalSummary.sustainedAmplitude,
      evTransferOfCompleteClock: head.evTransferStatus,
      syntheticGuvClock: head.syntheticGuvClock,
      wetLab: head.wetLab,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (7 Checks) ----------
export function runAllVesicleSelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  checks.push({
    id: 1,
    name: "Canonical Capsule Identity & Core Metadata",
    status:
      VESICLE_CAPSULE_SPEC.capsuleId === "NEBULA_N001_VESICLE_CELL_TIME_ECHO" &&
      VESICLE_CAPSULE_SPEC.core === "KAIABC_CIRCADIAN_OSCILLATOR" &&
      VESICLE_CAPSULE_SPEC.container === "GUV_SYNTHETIC_VESICLE"
        ? "PASS"
        : "FAIL",
    detail: `${VESICLE_CAPSULE_SPEC.capsuleId} (${VESICLE_CAPSULE_SPEC.timezone})`,
  });

  const sim = simulateVesicleKaiAbc(DEFAULT_VESICLE_KAIABC_PARAMS);
  checks.push({
    id: 2,
    name: "KaiABC GUV 72h Signal (PHASE / PERIOD / AMPLITUDE)",
    status:
      sim.points.length === 37 &&
      sim.effectivePeriodHours === 24 &&
      !sim.wetLabExecuted &&
      !sim.clinicalValidationEstablished
        ? "PASS"
        : "FAIL",
    detail: `T=${sim.effectivePeriodHours}h, phase=${sim.phaseDegrees}°, amp=${sim.sustainedAmplitude}`,
  });

  const missingRef = validatePrimaryReference("");
  const badRef = validatePrimaryReference("random-blog-link");
  const validDoi = validatePrimaryReference("10.1038/s41586-024-00000-0");
  const evOverclaim = validatePrimaryReference("10.1038/s41586-024-00000-0", "CLAIM_COMPLETE_EV_TRANSFER");
  checks.push({
    id: 3,
    name: "DOI/PMID/PMC Evidence Gate & EV_TRANSFER=UNKNOWN HOLD",
    status:
      missingRef.gateDecision === "HOLD_EVIDENCE_REQUIRED" &&
      badRef.gateDecision === "HOLD_EVIDENCE_REQUIRED" &&
      validDoi.gateDecision === "READY_WITH_CITATION" &&
      evOverclaim.gateDecision === "HOLD_EVIDENCE_REQUIRED"
        ? "PASS"
        : "FAIL",
    detail: `empty=${missingRef.gateDecision}, doi=${validDoi.refType}, evClaim=${evOverclaim.gateDecision}`,
  });

  const parsedOk = parseVesicleCapsuleBlock(DEFAULT_VESICLE_CAPSULE_TEXT);
  const parsedNoHold = parseVesicleCapsuleBlock("CAPSULE_ID=X\nPROJECT=Y\nCORE=K\nCONTAINER=G");
  checks.push({
    id: 4,
    name: "Fail-Closed Capsule Block Parser",
    status: parsedOk.valid && !parsedNoHold.valid ? "PASS" : "FAIL",
    detail: `valid=${parsedOk.valid}, sha=${parsedOk.digestSha256.slice(0, 12)}`,
  });

  const l0 = createInitialVesicleLedger();
  const l1 = appendVesicleLedgerEntry(l0, "10.1126/science.1112223", validDoi, sim);
  const tampered = l1.map((e, i) => (i === 1 ? { ...e, reference: "TAMPERED" } : e));
  checks.push({
    id: 5,
    name: "Append-Only ISO8601 + Asia/Bangkok SHA-256 Ledger",
    status: verifyVesicleLedger(l1).valid && !verifyVesicleLedger(tampered).valid ? "PASS" : "FAIL",
    detail: `entries=${l1.length}, tz=${l1[1].timestampBangkok}`,
  });

  const bkk = formatAsiaBangkokIso(new Date("2026-12-08T08:20:57.000Z"));
  checks.push({
    id: 6,
    name: "Asia/Bangkok ISO8601 Formatting Anchor",
    status: bkk === "2026-12-08T15:20:57+07:00" ? "PASS" : "FAIL",
    detail: bkk,
  });

  const frame = buildVesicleSe33Frame(l1, sim, 88001n);
  checks.push({
    id: 7,
    name: "S.E.33 Vesicle Capsule Frame Serialization",
    status: frame.isValid && frame.header.magic === 0x33 ? "PASS" : "FAIL",
    detail: `checksum=0x${frame.checksum.toString(16).padStart(16, "0")}`,
  });

  const passedCount = checks.filter((c) => c.status === "PASS").length;
  return {
    totalChecks: checks.length,
    passedCount,
    allPassed: passedCount === checks.length,
    checks,
  };
}
