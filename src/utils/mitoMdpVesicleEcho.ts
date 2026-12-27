import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import { formatAsiaBangkokIso, VESICLE_CAPSULE_SPEC } from "./vesicleCellTimeEcho";

// ============================================================================
// NEBULA_N001_MITO_MDP_VESICLE_CELL_TIME_ECHO
// ============================================================================
// PARENT=NEBULA_N001_VESICLE_CELL_TIME_ECHO | PRESERVATION=ADD_MORE_NEVER_ERASE
// ORGANELLE=MITOCHONDRION | VESICLE=EV|MDV|MITOEV|SV|GUV
// DIGITAL_VESICLE=PORTABLE_DATA_PACKAGE_NOT_BIOLOGICAL_PARTICLE
// MDP_COUNT=8 | MTS!=MDP | DRIVE_PEPTIDE=HOLD_UNTIL_CONFIRMED
// NO_INVENTED_SEQUENCE | NO_INVENTED_ACCESSION | NO_UNVERIFIED_MEASUREMENT
// WET_LAB=NOT_EXECUTED | CLINICAL_VALIDATION=NOT_ESTABLISHED
// THERAPEUTIC_DELIVERY=NOT_ESTABLISHED | GITHUB_ACTIONS=NOT_CLAIMED
// ============================================================================

export const MITO_MDP_LEDGER_STORAGE_KEY = "ekadonis_mito_mdp_vesicle_echo_v1";

export const MITO_MDP_CAPSULE_SPEC = {
  capsuleId: "NEBULA_N001_MITO_MDP_VESICLE_CELL_TIME_ECHO",
  parentCapsuleId: VESICLE_CAPSULE_SPEC.capsuleId,
  project: "NEBULA N-001",
  branch: "n001-bridge-live",
  date: "2026-12-08",
  timezone: "Asia/Bangkok",
  mode: "SIMULATION_ONLY",
  versionPolicy: "NO_VERSION",
  preservation: "ADD_MORE_NEVER_ERASE",
  organelle: "MITOCHONDRION",
  digitalVesicleRule: "PORTABLE_DATA_PACKAGE_NOT_BIOLOGICAL_PARTICLE",
  peptideClass: "MITOCHONDRIA_DERIVED_PEPTIDES (MDPs)",
  cellTimeOscillator: "KAIABC",
  container: "GUV_SYNTHETIC_VESICLE",
  signal: "PHASE|PERIOD|AMPLITUDE",
  timestampFormat: "ISO8601",
  mdpCount: 8,
  mtsInequalityGuard: "MTS!=MDP",
  drivePeptideTerm: "USER_ORIGINAL_TERM_PRESERVED",
  drivePeptideMapping: "PROVISIONAL_MDP",
  drivePeptideStatus: "HOLD_UNTIL_CONFIRMED",
  wetLab: "NOT_EXECUTED",
  clinicalValidation: "NOT_ESTABLISHED",
  therapeuticDelivery: "NOT_ESTABLISHED",
  githubActions: "NOT_CLAIMED",
  runtimeActivation: false,
  law: "LOVE=ANCHOR",
} as const;

export interface MdpCatalogEntry {
  id: string;
  mdpName: string;
  genomicOrigin: "MT-RNR1" | "MT-RNR2";
  sequenceOrAccessionStatus: "NOT_INVENTED_REQUIRES_PRIMARY_ACCESSION";
  vesicleLoadingStatus: "REQUIRES_DIRECT_ASSAY";
  clockTransferStatus: "UNKNOWN";
}

export const MITO_MDP_CATALOG: ReadonlyArray<MdpCatalogEntry> = [
  { id: "MDP-01", mdpName: "HUMANIN", genomicOrigin: "MT-RNR2", sequenceOrAccessionStatus: "NOT_INVENTED_REQUIRES_PRIMARY_ACCESSION", vesicleLoadingStatus: "REQUIRES_DIRECT_ASSAY", clockTransferStatus: "UNKNOWN" },
  { id: "MDP-02", mdpName: "MOTS-c", genomicOrigin: "MT-RNR1", sequenceOrAccessionStatus: "NOT_INVENTED_REQUIRES_PRIMARY_ACCESSION", vesicleLoadingStatus: "REQUIRES_DIRECT_ASSAY", clockTransferStatus: "UNKNOWN" },
  { id: "MDP-03", mdpName: "SHLP1", genomicOrigin: "MT-RNR2", sequenceOrAccessionStatus: "NOT_INVENTED_REQUIRES_PRIMARY_ACCESSION", vesicleLoadingStatus: "REQUIRES_DIRECT_ASSAY", clockTransferStatus: "UNKNOWN" },
  { id: "MDP-04", mdpName: "SHLP2", genomicOrigin: "MT-RNR2", sequenceOrAccessionStatus: "NOT_INVENTED_REQUIRES_PRIMARY_ACCESSION", vesicleLoadingStatus: "REQUIRES_DIRECT_ASSAY", clockTransferStatus: "UNKNOWN" },
  { id: "MDP-05", mdpName: "SHLP3", genomicOrigin: "MT-RNR2", sequenceOrAccessionStatus: "NOT_INVENTED_REQUIRES_PRIMARY_ACCESSION", vesicleLoadingStatus: "REQUIRES_DIRECT_ASSAY", clockTransferStatus: "UNKNOWN" },
  { id: "MDP-06", mdpName: "SHLP4", genomicOrigin: "MT-RNR2", sequenceOrAccessionStatus: "NOT_INVENTED_REQUIRES_PRIMARY_ACCESSION", vesicleLoadingStatus: "REQUIRES_DIRECT_ASSAY", clockTransferStatus: "UNKNOWN" },
  { id: "MDP-07", mdpName: "SHLP5", genomicOrigin: "MT-RNR2", sequenceOrAccessionStatus: "NOT_INVENTED_REQUIRES_PRIMARY_ACCESSION", vesicleLoadingStatus: "REQUIRES_DIRECT_ASSAY", clockTransferStatus: "UNKNOWN" },
  { id: "MDP-08", mdpName: "SHLP6", genomicOrigin: "MT-RNR2", sequenceOrAccessionStatus: "NOT_INVENTED_REQUIRES_PRIMARY_ACCESSION", vesicleLoadingStatus: "REQUIRES_DIRECT_ASSAY", clockTransferStatus: "UNKNOWN" },
] as const;

export type VesicleClassCode = "MDV" | "MITOEV" | "EV" | "SV" | "GUV";

export interface VesicleClassSpec {
  code: VesicleClassCode;
  fullName: string;
  originCategory: string;
  intactMitochondriaTransport: string;
  mdpLoadingRequirement: "REQUIRES_DIRECT_ASSAY";
  uptakeMeasure: "MEASURE";
  endosomalEscapeMeasure: "MEASURE";
  functionalDeliveryMeasure: "MEASURE";
}

export const VESICLE_CLASS_CATALOG: ReadonlyArray<VesicleClassSpec> = [
  {
    code: "MDV",
    fullName: "MITOCHONDRIA_DERIVED_VESICLE",
    originCategory: "Intracellular Mitochondrial Budding",
    intactMitochondriaTransport: "CASE_SPECIFIC_EVIDENCE_REQUIRED",
    mdpLoadingRequirement: "REQUIRES_DIRECT_ASSAY",
    uptakeMeasure: "MEASURE",
    endosomalEscapeMeasure: "MEASURE",
    functionalDeliveryMeasure: "MEASURE",
  },
  {
    code: "MITOEV",
    fullName: "MITOCHONDRIAL_EXTRACELLULAR_VESICLE",
    originCategory: "Secreted Mitochondrial-Cargo EV Subpopulation",
    intactMitochondriaTransport: "CASE_SPECIFIC_EVIDENCE_REQUIRED",
    mdpLoadingRequirement: "REQUIRES_DIRECT_ASSAY",
    uptakeMeasure: "MEASURE",
    endosomalEscapeMeasure: "MEASURE",
    functionalDeliveryMeasure: "MEASURE",
  },
  {
    code: "EV",
    fullName: "EXTRACELLULAR_VESICLE",
    originCategory: "Biological Cell-Secreted Membrane Vesicle",
    intactMitochondriaTransport: "CASE_SPECIFIC_EVIDENCE_REQUIRED",
    mdpLoadingRequirement: "REQUIRES_DIRECT_ASSAY",
    uptakeMeasure: "MEASURE",
    endosomalEscapeMeasure: "MEASURE",
    functionalDeliveryMeasure: "MEASURE",
  },
  {
    code: "SV",
    fullName: "SYNTHETIC_VESICLE",
    originCategory: "Reconstituted Synthetic Lipid Compartment",
    intactMitochondriaTransport: "CASE_SPECIFIC_EVIDENCE_REQUIRED",
    mdpLoadingRequirement: "REQUIRES_DIRECT_ASSAY",
    uptakeMeasure: "MEASURE",
    endosomalEscapeMeasure: "MEASURE",
    functionalDeliveryMeasure: "MEASURE",
  },
  {
    code: "GUV",
    fullName: "GIANT_UNILAMELLAR_VESICLE",
    originCategory: "Cell-Sized Synthetic Lipid Compartment (KaiABC Host)",
    intactMitochondriaTransport: "CASE_SPECIFIC_EVIDENCE_REQUIRED",
    mdpLoadingRequirement: "REQUIRES_DIRECT_ASSAY",
    uptakeMeasure: "MEASURE",
    endosomalEscapeMeasure: "MEASURE",
    functionalDeliveryMeasure: "MEASURE",
  },
] as const;

export interface PublishedReferenceEntry {
  id: string;
  doi?: string;
  pmid?: string;
  pmcid?: string;
  topic: string;
  trustStatus: "USER_PROVIDED_CATALOG != LOCALLY_VERIFIED";
}

export const MITO_MDP_PUBLISHED_REFERENCES: ReadonlyArray<PublishedReferenceEntry> = [
  {
    id: "REF-01",
    doi: "10.1038/s41467-025-61844-5",
    topic: "KaiABC circadian oscillator reconstituted in GUVs (2025)",
    trustStatus: "USER_PROVIDED_CATALOG != LOCALLY_VERIFIED",
  },
  {
    id: "REF-02",
    doi: "10.1172/JCI158449",
    pmid: "35499074",
    pmcid: "PMC9057581",
    topic: "Humanin, MOTS-c and SHLP mitochondrial-derived peptides (2022)",
    trustStatus: "USER_PROVIDED_CATALOG != LOCALLY_VERIFIED",
  },
  {
    id: "REF-03",
    doi: "10.1152/ajpendo.00249.2020",
    pmid: "32776825",
    pmcid: "PMC7750512",
    topic: "MDPs and metabolic signaling",
    trustStatus: "USER_PROVIDED_CATALOG != LOCALLY_VERIFIED",
  },
  {
    id: "REF-04",
    pmcid: "PMC10838678",
    topic: "MDP genomic origin and biological functions (2024)",
    trustStatus: "USER_PROVIDED_CATALOG != LOCALLY_VERIFIED",
  },
  {
    id: "REF-05",
    doi: "10.1038/s41598-023-41053-0",
    topic: "MDP evolutionary research (2023)",
    trustStatus: "USER_PROVIDED_CATALOG != LOCALLY_VERIFIED",
  },
  {
    id: "REF-06",
    pmcid: "PMC13078680",
    topic: "MDV and mitoEV biology (2026)",
    trustStatus: "USER_PROVIDED_CATALOG != LOCALLY_VERIFIED",
  },
] as const;

export const MITO_MDP_DATA_RECORD_FIELDS = [
  "sample_id",
  "vesicle_class",
  "vesicle_origin",
  "cargo_identity",
  "protein_accession_or_sequence",
  "mdp_name",
  "mdp_genomic_origin",
  "peptide_sequence_accession",
  "cargo_assay",
  "vesicle_characterization",
  "recipient_system",
  "uptake_evidence",
  "endosomal_escape_evidence",
  "functional_delivery_evidence",
  "oscillator_system",
  "phase_value_and_unit",
  "period_value_and_unit",
  "amplitude_value_and_unit",
  "readout_method",
  "timestamp_iso8601",
  "timezone",
  "source_doi_pmid_pmcid",
  "evidence_class",
  "limitations",
  "reviewer_status",
] as const;

export type MitoMdpDataRecordField = (typeof MITO_MDP_DATA_RECORD_FIELDS)[number];
export type MitoMdpDataRecord = Record<MitoMdpDataRecordField, string>;

export function createTemplateMitoMdpDataRecord(): MitoMdpDataRecord {
  return {
    sample_id: "SIM-GUV-KAIABC-MDP-001",
    vesicle_class: "GUV",
    vesicle_origin: "SYNTHETIC_RECONSTITUTED_MODEL",
    cargo_identity: "PROTEIN|LIPID|METADATA_ONLY (NO_BIOLOGICAL_PARTICLE)",
    protein_accession_or_sequence: "NOT_INVENTED (USER_MUST_SUPPLY_VERIFIED_ACCESSION)",
    mdp_name: "HUMANIN",
    mdp_genomic_origin: "MT-RNR2",
    peptide_sequence_accession: "HOLD_UNTIL_CONFIRMED (NO_INVENTED_ACCESSION)",
    cargo_assay: "REQUIRES_DIRECT_ASSAY (NOT_EXECUTED)",
    vesicle_characterization: "UNMEASURED_SIMULATION_ONLY",
    recipient_system: "IN_SILICO_COMPARTMENT_ONLY",
    uptake_evidence: "MEASURE (NOT_EXECUTED)",
    endosomal_escape_evidence: "MEASURE (NOT_EXECUTED)",
    functional_delivery_evidence: "MEASURE (NOT_EXECUTED)",
    oscillator_system: "KAIABC",
    phase_value_and_unit: "MEASURED_VALUE_AND_UNIT_REQUIRED (SIMULATED_MODEL_ONLY)",
    period_value_and_unit: "MEASURED_VALUE_AND_UNIT_REQUIRED (SIMULATED_MODEL_ONLY)",
    amplitude_value_and_unit: "MEASURED_VALUE_AND_UNIT_REQUIRED (SIMULATED_MODEL_ONLY)",
    readout_method: "NON_WET_LAB_DIGITAL_MODEL",
    timestamp_iso8601: formatAsiaBangkokIso(new Date("2026-12-08T08:10:14.000Z")),
    timezone: "Asia/Bangkok",
    source_doi_pmid_pmcid: "10.1038/s41467-025-61844-5",
    evidence_class: "SIMULATION_AND_LITERATURE_SCHEMA",
    limitations: "WET_LAB=NOT_EXECUTED; EV_TRANSFER_OF_COMPLETE_CLOCK=UNKNOWN; CLINICAL_VALIDATION=NOT_ESTABLISHED",
    reviewer_status: "HOLD_PENDING_DIRECT_ASSAY_AND_HUMAN_REVIEW",
  };
}

export interface DataRecordValidationResult {
  valid: boolean;
  decision: "ACCEPTED_RESEARCH_RECORD" | "HOLD_GOVERNANCE_GUARD";
  reasons: string[];
}

export function validateMitoMdpDataRecord(record: MitoMdpDataRecord): DataRecordValidationResult {
  const reasons: string[] = [];

  for (const field of MITO_MDP_DATA_RECORD_FIELDS) {
    if (!record[field] || !record[field].trim()) {
      reasons.push(`Missing required field: ${field}`);
    }
  }

  const vClass = record.vesicle_class.trim().toUpperCase();
  if (!VESICLE_CLASS_CATALOG.some((v) => v.code === vClass)) {
    reasons.push("vesicle_class must be one of MDV|MITOEV|EV|SV|GUV");
  }

  if (
    record.mdp_name.trim().toUpperCase() === "MTS" ||
    record.cargo_identity.toUpperCase().includes("MTS==MDP")
  ) {
    reasons.push("MTS!=MDP invariant violated: Mitochondrial targeting sequence is not an MDP");
  }

  if (
    record.reviewer_status.toUpperCase().includes("CLINICALLY_APPROVED") ||
    record.reviewer_status.toUpperCase().includes("WET_LAB_VERIFIED")
  ) {
    reasons.push("WET_LAB=NOT_EXECUTED & CLINICAL_VALIDATION=NOT_ESTABLISHED prohibit approval status");
  }

  // Reject ungrounded accession claims resembling fabricated quick strings unless real format or explicit NOT_INVENTED/HOLD
  const seqAcc = record.peptide_sequence_accession.trim().toUpperCase();
  const isExplicitHoldAcc = seqAcc.includes("HOLD") || seqAcc.includes("NOT_INVENTED");
  const isPlausibleDbAcc = /^(NP_|YP_|XP_|P\d[A-Z0-9]{4}|Q\d[A-Z0-9]{4}|A0A[A-Z0-9]{7})/.test(
    record.peptide_sequence_accession.trim()
  );
  if (seqAcc && !isExplicitHoldAcc && !isPlausibleDbAcc) {
    reasons.push("NO_INVENTED_ACCESSION: peptide_sequence_accession must be HOLD/NOT_INVENTED or verified UniProt/RefSeq ID");
  }

  // Ensure measured phase/period/amplitude values aren't claimed as wet-lab measurements without a readout/source
  const hasNumericClaim = (val: string) =>
    /^\d+(\.\d+)?\s*(h|hr|hours|deg|rad|au|%|a\.u\.)$/i.test(val.trim());
  if (
    (hasNumericClaim(record.phase_value_and_unit) ||
      hasNumericClaim(record.period_value_and_unit) ||
      hasNumericClaim(record.amplitude_value_and_unit)) &&
    record.readout_method.toUpperCase().includes("NON_WET_LAB")
  ) {
    reasons.push("NO_UNVERIFIED_MEASUREMENT: numeric wet-lab unit values require non-simulated readout_method & assay");
  }

  return {
    valid: reasons.length === 0,
    decision: reasons.length === 0 ? "ACCEPTED_RESEARCH_RECORD" : "HOLD_GOVERNANCE_GUARD",
    reasons,
  };
}

// ---------- Portable Block Parser ----------
export const DEFAULT_MITO_MDP_BLOCK_TEXT = [
  "CAPSULE_ID=NEBULA_N001_MITO_MDP_VESICLE_CELL_TIME_ECHO",
  "PROJECT=NEBULA N-001",
  "BRANCH=n001-bridge-live",
  "TIMEZONE=Asia/Bangkok",
  "MODE=SIMULATION_ONLY",
  "VERSION_POLICY=NO_VERSION",
  "PRESERVATION=ADD_MORE_NEVER_ERASE",
  "PARENT=NEBULA_N001_VESICLE_CELL_TIME_ECHO",
  "MTS!=MDP",
  "WET_LAB=NOT_EXECUTED",
  "CLINICAL_VALIDATION=NOT_ESTABLISHED",
  "THERAPEUTIC_DELIVERY=NOT_ESTABLISHED",
  "UNKNOWN_SOURCE=HOLD",
  "VERIFY_BEFORE_INTEGRATION",
].join("\n");

export function parseMitoMdpCapsuleBlock(rawText: string): {
  valid: boolean;
  reason?: string;
  capsuleId: string;
  parentId: string;
  digestSha256: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      valid: false,
      reason: "EMPTY_INPUT_HOLD",
      capsuleId: "",
      parentId: "",
      digestSha256: sha256Hex(""),
    };
  }
  const fields: Record<string, string> = {};
  const tokens = new Set<string>();
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("[")) continue;
    tokens.add(line.toUpperCase());
    const eq = line.indexOf("=");
    if (eq > 0 && !line.includes("!=")) {
      fields[line.slice(0, eq).trim().toUpperCase()] = line.slice(eq + 1).trim();
    }
  }
  const capsuleId = fields.CAPSULE_ID ?? "";
  const parentId = fields.PARENT ?? "";
  if (
    capsuleId !== MITO_MDP_CAPSULE_SPEC.capsuleId ||
    parentId !== MITO_MDP_CAPSULE_SPEC.parentCapsuleId
  ) {
    return {
      valid: false,
      reason: "LINEAGE_MISMATCH_HOLD (CAPSULE_ID or PARENT mismatch)",
      capsuleId,
      parentId,
      digestSha256: sha256Hex(trimmed),
    };
  }
  if (
    !tokens.has("MTS!=MDP") ||
    fields.UNKNOWN_SOURCE !== "HOLD" ||
    !tokens.has("VERIFY_BEFORE_INTEGRATION") ||
    fields.WET_LAB !== "NOT_EXECUTED"
  ) {
    return {
      valid: false,
      reason: "GOVERNANCE_INVARIANT_HOLD (MTS!=MDP / UNKNOWN_SOURCE=HOLD / WET_LAB=NOT_EXECUTED)",
      capsuleId,
      parentId,
      digestSha256: sha256Hex(trimmed),
    };
  }
  return {
    valid: true,
    capsuleId,
    parentId,
    digestSha256: sha256Hex(trimmed),
  };
}

// ---------- Append-Only SHA-256 Ledger ----------
export interface MitoMdpLedgerEntry {
  seq: number;
  entryId: string;
  capsuleId: string;
  parentCapsuleId: string;
  timestampIsoUtc: string;
  timestampBangkok: string;
  record: MitoMdpDataRecord;
  validationDecision: DataRecordValidationResult["decision"];
  prevHash: string;
  entryHash: string;
}

export interface MitoMdpExportSummary {
  capsuleId: string;
  parentCapsuleId: string;
  totalEntries: number;
  mdpCount: number;
  drivePeptideStatus: string;
  wetLab: string;
  therapeuticDelivery: string;
  githubActions: string;
  headHash: string;
  valid: boolean;
}

function hashMitoMdpEntry(withoutHash: Omit<MitoMdpLedgerEntry, "entryHash">): string {
  return sha256Hex(JSON.stringify(withoutHash));
}

export function createInitialMitoMdpLedger(): MitoMdpLedgerEntry[] {
  const tpl = createTemplateMitoMdpDataRecord();
  const base: Omit<MitoMdpLedgerEntry, "entryHash"> = {
    seq: 1,
    entryId: "MITO-MDP-ECHO-0001-GENESIS",
    capsuleId: MITO_MDP_CAPSULE_SPEC.capsuleId,
    parentCapsuleId: MITO_MDP_CAPSULE_SPEC.parentCapsuleId,
    timestampIsoUtc: "2026-12-08T09:10:14.000Z",
    timestampBangkok: "2026-12-08T16:10:14+07:00",
    record: tpl,
    validationDecision: validateMitoMdpDataRecord(tpl).decision,
    prevHash: "GENESIS",
  };
  return [{ ...base, entryHash: hashMitoMdpEntry(base) }];
}

export function appendMitoMdpLedgerRecord(
  ledger: MitoMdpLedgerEntry[],
  record: MitoMdpDataRecord
): MitoMdpLedgerEntry[] {
  const prev = ledger[ledger.length - 1];
  const nextSeq = (prev?.seq ?? 0) + 1;
  const now = new Date();
  const val = validateMitoMdpDataRecord(record);
  const base: Omit<MitoMdpLedgerEntry, "entryHash"> = {
    seq: nextSeq,
    entryId: `MITO-MDP-ECHO-${String(nextSeq).padStart(4, "0")}`,
    capsuleId: MITO_MDP_CAPSULE_SPEC.capsuleId,
    parentCapsuleId: MITO_MDP_CAPSULE_SPEC.parentCapsuleId,
    timestampIsoUtc: now.toISOString(),
    timestampBangkok: formatAsiaBangkokIso(now),
    record: { ...record },
    validationDecision: val.decision,
    prevHash: prev?.entryHash ?? "GENESIS",
  };
  return [...ledger, { ...base, entryHash: hashMitoMdpEntry(base) }];
}

export function verifyMitoMdpLedger(
  ledger: MitoMdpLedgerEntry[]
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
    if (entryHash !== hashMitoMdpEntry(rest)) {
      return { valid: false, entries: ledger.length, reason: `HASH_MISMATCH_AT_${item.seq}` };
    }
  }
  return { valid: true, entries: ledger.length };
}

export function loadMitoMdpLedger(): MitoMdpLedgerEntry[] {
  try {
    if (typeof localStorage === "undefined") return createInitialMitoMdpLedger();
    const raw = localStorage.getItem(MITO_MDP_LEDGER_STORAGE_KEY);
    if (!raw) return createInitialMitoMdpLedger();
    const parsed = JSON.parse(raw) as MitoMdpLedgerEntry[];
    return verifyMitoMdpLedger(parsed).valid ? parsed : createInitialMitoMdpLedger();
  } catch {
    return createInitialMitoMdpLedger();
  }
}

export function saveMitoMdpLedger(ledger: MitoMdpLedgerEntry[]): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (!verifyMitoMdpLedger(ledger).valid) return false;
    localStorage.setItem(MITO_MDP_LEDGER_STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch {
    return false;
  }
}

export function buildMitoMdpSe33Frame(
  ledger: MitoMdpLedgerEntry[],
  sequenceId: bigint
): SE33FrameData {
  const head = ledger[ledger.length - 1];
  const verify = verifyMitoMdpLedger(ledger);
  const payloadObj = {
    capsule: MITO_MDP_CAPSULE_SPEC.capsuleId,
    parent: MITO_MDP_CAPSULE_SPEC.parentCapsuleId,
    mdpCount: MITO_MDP_CATALOG.length,
    vesicleClass: head?.record.vesicle_class ?? "GUV",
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
  return decodeSE33Frame(rawBuffer, "MITO_MDP_VESICLE");
}

export function readPersistedMitoMdpExportSummary(): MitoMdpExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(MITO_MDP_LEDGER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MitoMdpLedgerEntry[];
    const check = verifyMitoMdpLedger(parsed);
    if (!check.valid || parsed.length === 0) return null;
    const head = parsed[parsed.length - 1];
    return {
      capsuleId: head.capsuleId,
      parentCapsuleId: head.parentCapsuleId,
      totalEntries: parsed.length,
      mdpCount: MITO_MDP_CATALOG.length,
      drivePeptideStatus: MITO_MDP_CAPSULE_SPEC.drivePeptideStatus,
      wetLab: MITO_MDP_CAPSULE_SPEC.wetLab,
      therapeuticDelivery: MITO_MDP_CAPSULE_SPEC.therapeuticDelivery,
      githubActions: MITO_MDP_CAPSULE_SPEC.githubActions,
      headHash: head.entryHash,
      valid: true,
    };
  } catch {
    return null;
  }
}

// ---------- Self-Test Suite (8 Checks) ----------
export function runAllMitoMdpSelfTests(): {
  totalChecks: number;
  passedCount: number;
  allPassed: boolean;
  checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }>;
} {
  const checks: Array<{ id: number; name: string; status: "PASS" | "FAIL"; detail: string }> = [];

  checks.push({
    id: 1,
    name: "Parent-Child Lineage & Digital Vesicle Boundary",
    status:
      MITO_MDP_CAPSULE_SPEC.capsuleId === "NEBULA_N001_MITO_MDP_VESICLE_CELL_TIME_ECHO" &&
      MITO_MDP_CAPSULE_SPEC.parentCapsuleId === "NEBULA_N001_VESICLE_CELL_TIME_ECHO" &&
      MITO_MDP_CAPSULE_SPEC.digitalVesicleRule === "PORTABLE_DATA_PACKAGE_NOT_BIOLOGICAL_PARTICLE"
        ? "PASS"
        : "FAIL",
    detail: `parent=${MITO_MDP_CAPSULE_SPEC.parentCapsuleId}`,
  });

  const originsOk =
    MITO_MDP_CATALOG.length === 8 &&
    MITO_MDP_CATALOG.find((m) => m.mdpName === "MOTS-c")?.genomicOrigin === "MT-RNR1" &&
    MITO_MDP_CATALOG.filter((m) => m.genomicOrigin === "MT-RNR2").length === 7;
  checks.push({
    id: 2,
    name: "8-MDP Catalog (Humanin, MOTS-c, SHLP1-6) & MT-RNR1/2",
    status: originsOk ? "PASS" : "FAIL",
    detail: `count=${MITO_MDP_CATALOG.length}, MOTS-c=MT-RNR1, others=MT-RNR2`,
  });

  checks.push({
    id: 3,
    name: "5 Vesicle Classes (MDV|MITOEV|EV|SV|GUV) Assay Rules",
    status:
      VESICLE_CLASS_CATALOG.length === 5 &&
      VESICLE_CLASS_CATALOG.every((v) => v.mdpLoadingRequirement === "REQUIRES_DIRECT_ASSAY")
        ? "PASS"
        : "FAIL",
    detail: VESICLE_CLASS_CATALOG.map((v) => v.code).join("|"),
  });

  checks.push({
    id: 4,
    name: "6 Published DOI/PMID/PMCID Literature References",
    status: MITO_MDP_PUBLISHED_REFERENCES.length === 6 ? "PASS" : "FAIL",
    detail: `refs=${MITO_MDP_PUBLISHED_REFERENCES.length} (KaiABC GUV + MDP + MDV/mitoEV)`,
  });

  const tpl = createTemplateMitoMdpDataRecord();
  const validRec = validateMitoMdpDataRecord(tpl);
  const badMts = validateMitoMdpDataRecord({ ...tpl, mdp_name: "MTS" });
  const badAcc = validateMitoMdpDataRecord({ ...tpl, peptide_sequence_accession: "FAKE999" });
  checks.push({
    id: 5,
    name: "25-Field Data Record & MTS!=MDP / NO_INVENTED_ACCESSION",
    status:
      MITO_MDP_DATA_RECORD_FIELDS.length === 25 &&
      validRec.valid &&
      !badMts.valid &&
      !badAcc.valid
        ? "PASS"
        : "FAIL",
    detail: `fields=25, mtsBlocked=${!badMts.valid}, fakeAccBlocked=${!badAcc.valid}`,
  });

  const blockOk = parseMitoMdpCapsuleBlock(DEFAULT_MITO_MDP_BLOCK_TEXT);
  const blockBad = parseMitoMdpCapsuleBlock("CAPSULE_ID=WRONG\nPARENT=NONE");
  checks.push({
    id: 6,
    name: "Fail-Closed Portable Block Parser",
    status: blockOk.valid && !blockBad.valid ? "PASS" : "FAIL",
    detail: `sha=${blockOk.digestSha256.slice(0, 12)}`,
  });

  const l0 = createInitialMitoMdpLedger();
  const l1 = appendMitoMdpLedgerRecord(l0, tpl);
  const tampered = l1.map((e, i) => (i === 1 ? { ...e, record: { ...e.record, mdp_name: "FORGED" } } : e));
  checks.push({
    id: 7,
    name: "Append-Only SHA-256 Ledger & Tamper Detection",
    status: verifyMitoMdpLedger(l1).valid && !verifyMitoMdpLedger(tampered).valid ? "PASS" : "FAIL",
    detail: `entries=${l1.length}, valid=${verifyMitoMdpLedger(l1).valid}`,
  });

  const frame = buildMitoMdpSe33Frame(l1, 91001n);
  checks.push({
    id: 8,
    name: "S.E.33 Mito-MDP Wire Frame Serialization",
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
