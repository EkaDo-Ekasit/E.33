import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 58 — NEBULA DEFENSIVE ARTIFACT FACTORY (MC-001..MC-012)]
// Faithful in-browser TypeScript port of the user's benign Python
// defensive test artifact generator script.
//
// Strictly safe & isolated:
//   - product_type: DEFENSIVE_TEST_ARTIFACT
//   - All behavior entries are CREATE_MARKER_ONLY / RECORD_ONLY / LOCAL_RECORD_ONLY
//   - Virtual append-only store (`products/<product_id>.json` refuses overwrite)
//   - Sorted-key canonical JSON + real SHA-256 verification
//   - ZERO network / external access, ZERO host filesystem writes
// ============================================================================

export const NEBULA_FACTORY_STORAGE_KEY =
  "ekadonis_ns_tc_000001_nebula_artifact_factory_v1";

export const USER_REFERENCE_SHA256 =
  "8a07477c6728384f0f9e8dc2433cf9f1f30c5c073e8fbed81ee7c85fd4528356";

export const NEBULA_FACTORY_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  projectId: "NS-NEBULA-AUTO-CORE-001",
  engine: "PULSAR",
  moduleId: "NEBULA_ARTIFACT_FACTORY_MC001_MC012",
  productType: "DEFENSIVE_TEST_ARTIFACT",
  appendOnly: true,
  noOverwrite: true,
  noExternalAccess: true,
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export const NEBULA_FACTORY_MODULES: ReadonlyArray<{
  code: string;
  name: string;
  role: string;
}> = [
  { code: "MC-001", name: "GENOME CORE", role: "Base cell/project/engine metadata" },
  { code: "MC-002", name: "STRAIN GENERATOR", role: "UUID v4 strain + lineage generation" },
  { code: "MC-003", name: "ASSEMBLY ENGINE", role: "Combine genome, strain & module list" },
  { code: "MC-004", name: "FILE_BEHAVIOR", role: "CREATE_MARKER_ONLY" },
  { code: "MC-005", name: "PROCESS_BEHAVIOR", role: "RECORD_ONLY" },
  { code: "MC-006", name: "NETWORK_INDICATOR", role: "LOCAL_RECORD_ONLY" },
  { code: "MC-007", name: "PERSISTENCE_INDICATOR", role: "RECORD_ONLY" },
  { code: "MC-008", name: "OBFUSCATION_INDICATOR", role: "RECORD_ONLY" },
  { code: "MC-009", name: "ARTIFACT BUILDER", role: "Canonical sorted-key UTF-8 JSON" },
  { code: "MC-010", name: "HASH VERIFIER", role: "SHA-256 digest & byte size" },
  { code: "MC-011", name: "VERSION REGISTRY", role: "Append-only registry/events.jsonl" },
  { code: "MC-012", name: "EXPORT GATE", role: "Refuse overwrite on duplicate ID" },
];

export interface FactoryGenomeCore {
  cell_id: string;
  project_id: string;
  engine: string;
  product_type: "DEFENSIVE_TEST_ARTIFACT";
  capabilities: string[];
}

export interface FactoryStrain {
  strain_id: string;
  parent: string;
  generation: number;
}

export interface FactoryBehaviorEngine {
  file_behavior: { event: string; action: string };
  process_behavior: { event: string; action: string };
  network_indicator: { event: string; action: string };
  persistence_indicator: { event: string; action: string };
  obfuscation_indicator: { event: string; action: string };
}

export interface FactoryArtifactPayload {
  genome: FactoryGenomeCore;
  strain: FactoryStrain;
  modules: string[];
  behavior: FactoryBehaviorEngine;
}

export interface FactoryVerification {
  algorithm: "SHA-256";
  digest: string;
  size_bytes: number;
}

export interface FactoryProductRecord {
  productId: string;
  virtualPath: string;
  canonicalJson: string;
  verification: FactoryVerification;
  strain: FactoryStrain;
  createdAtIso: string;
}

export interface FactoryRegistryEvent {
  event_type: "PRODUCT_CREATED";
  product_id: string;
  timestamp: string;
  metadata: {
    path: string;
    verification: FactoryVerification;
    strain: FactoryStrain;
  };
}

export interface FactoryStoreState {
  products: FactoryProductRecord[];
  registryEvents: FactoryRegistryEvent[];
  blockedOverwrites: number;
  lastCreatedProductId: string | null;
}

export interface FactoryLedgerEntry {
  index: number;
  timestampIso: string;
  category:
    | "FACTORY_INIT"
    | "FACTORY_PRODUCE"
    | "FACTORY_OVERWRITE_BLOCK"
    | "FACTORY_REF_CHECK"
    | "FACTORY_RESET";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  entryHash: string;
}

export interface NebulaFactoryExportSummary {
  moduleId: string;
  totalProducts: number;
  totalRegistryEvents: number;
  blockedOverwrites: number;
  lastProductId: string | null;
  lastProductSha256: string | null;
  referenceAnchorSha256: string;
  referenceMatchesLatest: boolean;
  noExternalAccess: boolean;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

export interface FactorySelfTestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface FactorySelfTestReport {
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  results: FactorySelfTestResult[];
}

export interface PersistedNebulaFactoryBundle {
  store: FactoryStoreState;
  ledger: FactoryLedgerEntry[];
  summary: NebulaFactoryExportSummary;
}

export const NEBULA_FACTORY_PYTHON_SOURCE = `CELL_ID = "NS-TC-000001"
PROJECT_ID = "NS-NEBULA-AUTO-CORE-001"
ENGINE = "PULSAR"
# MC-001: GENOME CORE  -> DEFENSIVE_TEST_ARTIFACT
# MC-002: STRAIN GEN   -> UUID v4, parent="MASTER", generation=1
# MC-003: ASSEMBLY     -> genome + strain + 5 modules
# MC-004..008: BEHAVIOR-> CREATE_MARKER_ONLY / RECORD_ONLY / LOCAL_RECORD_ONLY
# MC-009: BUILDER      -> canonical JSON (indent=2, sort_keys=True)
# MC-010: VERIFIER     -> SHA-256 + size_bytes
# MC-011: REGISTRY     -> append registry/events.jsonl (PRODUCT_CREATED)
# MC-012: EXPORT GATE  -> products/<product_id>.json (append-only, refuse overwrite)`;

function generateUuidV4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      sorted[key] = sortKeysDeep(record[key]);
    }
    return sorted;
  }
  return value;
}

// MC-001: GENOME CORE
export function buildGenomeCore(): FactoryGenomeCore {
  return {
    cell_id: NEBULA_FACTORY_GOVERNANCE.cellId,
    project_id: NEBULA_FACTORY_GOVERNANCE.projectId,
    engine: NEBULA_FACTORY_GOVERNANCE.engine,
    product_type: "DEFENSIVE_TEST_ARTIFACT",
    capabilities: [
      "file_event",
      "process_indicator",
      "network_indicator",
      "persistence_indicator",
      "obfuscation_indicator",
    ],
  };
}

// MC-002: STRAIN GENERATOR
export function generateStrain(
  parent = "MASTER",
  generation = 1,
  explicitStrainId?: string
): FactoryStrain {
  return {
    strain_id: explicitStrainId ?? generateUuidV4(),
    parent,
    generation: Math.max(1, Math.floor(generation)),
  };
}

// MC-004 to MC-008: BEHAVIOR ENGINE (all record-only / marker-only)
export function buildBehaviorEngine(): FactoryBehaviorEngine {
  return {
    file_behavior: {
      event: "TEST_FILE_CREATED",
      action: "CREATE_MARKER_ONLY",
    },
    process_behavior: {
      event: "PROCESS_INDICATOR",
      action: "RECORD_ONLY",
    },
    network_indicator: {
      event: "NETWORK_ACTIVITY_INDICATOR",
      action: "LOCAL_RECORD_ONLY",
    },
    persistence_indicator: {
      event: "PERSISTENCE_ATTEMPT_INDICATOR",
      action: "RECORD_ONLY",
    },
    obfuscation_indicator: {
      event: "OBFUSCATION_INDICATOR",
      action: "RECORD_ONLY",
    },
  };
}

// MC-003: ASSEMBLY ENGINE
export function assembleArtifact(
  genomeData: FactoryGenomeCore,
  strainData: FactoryStrain,
  behavior: FactoryBehaviorEngine = buildBehaviorEngine()
): FactoryArtifactPayload {
  return {
    genome: genomeData,
    strain: strainData,
    modules: [
      "FILE_BEHAVIOR",
      "PROCESS_BEHAVIOR",
      "NETWORK_INDICATOR",
      "PERSISTENCE_INDICATOR",
      "OBFUSCATION_INDICATOR",
    ],
    behavior,
  };
}

// MC-009: ARTIFACT BUILDER (matches Python json.dumps(..., indent=2, sort_keys=True))
export function buildCanonicalArtifactJson(
  payload: FactoryArtifactPayload
): string {
  return JSON.stringify(sortKeysDeep(payload), null, 2);
}

// MC-010: HASH VERIFIER
export function verifyArtifactBytes(canonicalJson: string): FactoryVerification {
  const bytes = new TextEncoder().encode(canonicalJson);
  return {
    algorithm: "SHA-256",
    digest: sha256Hex(canonicalJson),
    size_bytes: bytes.length,
  };
}

export function createInitialFactoryStore(): FactoryStoreState {
  return {
    products: [],
    registryEvents: [],
    blockedOverwrites: 0,
    lastCreatedProductId: null,
  };
}

// MC-011 + MC-012 + main production circuit
export function manufactureArtifact(
  store: FactoryStoreState,
  options?: {
    parent?: string;
    generation?: number;
    explicitStrainId?: string;
    explicitProductId?: string;
    timestampIso?: string;
  }
): {
  ok: boolean;
  overwriteBlocked: boolean;
  error?: string;
  store: FactoryStoreState;
  product?: FactoryProductRecord;
  event?: FactoryRegistryEvent;
} {
  const timestamp = options?.timestampIso ?? new Date().toISOString();
  const productId = options?.explicitProductId ?? `NEBULA-${generateUuidV4()}`;
  const virtualPath = `products/${productId}.json`;

  // MC-012: EXPORT GATE — refuse overwrite
  if (store.products.some((p) => p.productId === productId)) {
    return {
      ok: false,
      overwriteBlocked: true,
      error: "Append-only policy: refusing overwrite",
      store: {
        ...store,
        blockedOverwrites: store.blockedOverwrites + 1,
      },
    };
  }

  const genomeData = buildGenomeCore();
  const strainData = generateStrain(
    options?.parent ?? "MASTER",
    options?.generation ?? 1,
    options?.explicitStrainId
  );
  const assembly = assembleArtifact(genomeData, strainData);
  const canonicalJson = buildCanonicalArtifactJson(assembly);
  const verification = verifyArtifactBytes(canonicalJson);

  const product: FactoryProductRecord = {
    productId,
    virtualPath,
    canonicalJson,
    verification,
    strain: strainData,
    createdAtIso: timestamp,
  };

  // MC-011: VERSION REGISTRY
  const event: FactoryRegistryEvent = {
    event_type: "PRODUCT_CREATED",
    product_id: productId,
    timestamp,
    metadata: {
      path: virtualPath,
      verification,
      strain: strainData,
    },
  };

  return {
    ok: true,
    overwriteBlocked: false,
    store: {
      ...store,
      products: [product, ...store.products].slice(0, 60),
      registryEvents: [...store.registryEvents, event].slice(-120),
      lastCreatedProductId: productId,
    },
    product,
    event,
  };
}

export function formatRegistryJsonl(events: FactoryRegistryEvent[]): string {
  return events.map((ev) => JSON.stringify(sortKeysDeep(ev))).join("\n");
}

export function isValidSha256Hex(value: string): boolean {
  return /^[0-9a-fA-F]{64}$/.test(value.trim());
}

export function compareSha256WithReference(
  actualDigest: string | null,
  referenceHex: string
): {
  status: "MATCH" | "MISMATCH" | "NO_ACTUAL" | "INVALID_REFERENCE";
  normalizedActual: string;
  normalizedReference: string;
} {
  const ref = referenceHex.trim().toLowerCase();
  if (!isValidSha256Hex(ref)) {
    return {
      status: "INVALID_REFERENCE",
      normalizedActual: actualDigest ? actualDigest.trim().toLowerCase() : "",
      normalizedReference: ref,
    };
  }
  if (!actualDigest || !isValidSha256Hex(actualDigest)) {
    return {
      status: "NO_ACTUAL",
      normalizedActual: "",
      normalizedReference: ref,
    };
  }
  const act = actualDigest.trim().toLowerCase();
  return {
    status: act === ref ? "MATCH" : "MISMATCH",
    normalizedActual: act,
    normalizedReference: ref,
  };
}

export function buildArtifactFactorySe33Frame(
  store: FactoryStoreState,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array; payloadText: string } {
  const latest = store.products[0] ?? null;
  const payloadObj = {
    module: NEBULA_FACTORY_GOVERNANCE.moduleId,
    cell_id: NEBULA_FACTORY_GOVERNANCE.cellId,
    project_id: NEBULA_FACTORY_GOVERNANCE.projectId,
    product_type: NEBULA_FACTORY_GOVERNANCE.productType,
    totalProducts: store.products.length,
    totalRegistryEvents: store.registryEvents.length,
    blockedOverwrites: store.blockedOverwrites,
    lastProductId: latest?.productId ?? null,
    lastSha256: latest?.verification.digest ?? null,
    noExternalAccess: true,
    appendOnly: true,
  };
  const payloadText = JSON.stringify(payloadObj);
  const rawBytes = encodeSE33Frame({
    sequenceId: seqId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x01,
    payload: new TextEncoder().encode(payloadText),
  });
  const frame = decodeSE33Frame(rawBytes);
  return { frame, rawBytes, payloadText };
}

function computeFactoryEntryHash(entry: {
  index: number;
  timestampIso: string;
  category: FactoryLedgerEntry["category"];
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
}): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialFactoryLedger(): FactoryLedgerEntry[] {
  const genesis: Omit<FactoryLedgerEntry, "entryHash"> = {
    index: 0,
    timestampIso: "2026-12-27T00:00:00.000Z",
    category: "FACTORY_INIT",
    targetRef: NEBULA_FACTORY_GOVERNANCE.moduleId,
    dedupKey: "NEBULA_FACTORY:GENESIS_V1",
    summary:
      "Module 58 initialized — MC-001..MC-012 defensive artifact factory (APPEND_ONLY, NO_OVERWRITE, NO_EXTERNAL_ACCESS)",
    prevHash: "0".repeat(64),
  };
  return [{ ...genesis, entryHash: computeFactoryEntryHash(genesis) }];
}

export function appendFactoryLedgerEntry(
  ledger: FactoryLedgerEntry[],
  input: {
    category: FactoryLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
    timestampIso?: string;
  }
): {
  ledger: FactoryLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry: FactoryLedgerEntry | null;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true, entry: null };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<FactoryLedgerEntry, "entryHash"> = {
    index: ledger.length,
    timestampIso: input.timestampIso ?? new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.entryHash : "0".repeat(64),
  };
  const entry: FactoryLedgerEntry = {
    ...base,
    entryHash: computeFactoryEntryHash(base),
  };
  return {
    ledger: [...ledger, entry].slice(-120),
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyFactoryLedger(
  ledger: FactoryLedgerEntry[]
): { valid: boolean; brokenIndex: number | null; headHash: string } {
  if (!Array.isArray(ledger) || ledger.length === 0) {
    return { valid: false, brokenIndex: 0, headHash: "0".repeat(64) };
  }
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i];
    const expectedPrev = i === 0 ? "0".repeat(64) : ledger[i - 1].entryHash;
    if (row.prevHash !== expectedPrev) {
      return { valid: false, brokenIndex: i, headHash: row.entryHash };
    }
    const recomputed = computeFactoryEntryHash({
      index: row.index,
      timestampIso: row.timestampIso,
      category: row.category,
      targetRef: row.targetRef,
      dedupKey: row.dedupKey,
      summary: row.summary,
      prevHash: row.prevHash,
    });
    if (recomputed !== row.entryHash) {
      return { valid: false, brokenIndex: i, headHash: row.entryHash };
    }
  }
  return {
    valid: true,
    brokenIndex: null,
    headHash: ledger[ledger.length - 1].entryHash,
  };
}

export function summarizeFactoryForExport(
  store: FactoryStoreState,
  ledger: FactoryLedgerEntry[],
  referenceSha256: string = USER_REFERENCE_SHA256
): NebulaFactoryExportSummary {
  const verify = verifyFactoryLedger(ledger);
  const latest = store.products[0] ?? null;
  const cmp = compareSha256WithReference(
    latest?.verification.digest ?? null,
    referenceSha256
  );
  return {
    moduleId: NEBULA_FACTORY_GOVERNANCE.moduleId,
    totalProducts: store.products.length,
    totalRegistryEvents: store.registryEvents.length,
    blockedOverwrites: store.blockedOverwrites,
    lastProductId: latest?.productId ?? null,
    lastProductSha256: latest?.verification.digest ?? null,
    referenceAnchorSha256: referenceSha256,
    referenceMatchesLatest: cmp.status === "MATCH",
    noExternalAccess: true,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedNebulaFactoryBundle(): PersistedNebulaFactoryBundle {
  const fallbackStore = createInitialFactoryStore();
  const fallbackLedger = createInitialFactoryLedger();
  const fallbackSummary = summarizeFactoryForExport(fallbackStore, fallbackLedger);
  try {
    if (typeof localStorage === "undefined") {
      return { store: fallbackStore, ledger: fallbackLedger, summary: fallbackSummary };
    }
    const raw = localStorage.getItem(NEBULA_FACTORY_STORAGE_KEY);
    if (!raw) {
      return { store: fallbackStore, ledger: fallbackLedger, summary: fallbackSummary };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedNebulaFactoryBundle>;
    const store = parsed.store
      ? {
          ...fallbackStore,
          ...parsed.store,
          products: Array.isArray(parsed.store.products)
            ? parsed.store.products.slice(0, 60)
            : [],
          registryEvents: Array.isArray(parsed.store.registryEvents)
            ? parsed.store.registryEvents.slice(-120)
            : [],
        }
      : fallbackStore;
    const ledger =
      Array.isArray(parsed.ledger) && parsed.ledger.length > 0
        ? parsed.ledger
        : fallbackLedger;
    return {
      store,
      ledger,
      summary: summarizeFactoryForExport(store, ledger),
    };
  } catch {
    return { store: fallbackStore, ledger: fallbackLedger, summary: fallbackSummary };
  }
}

export function savePersistedNebulaFactoryBundle(
  bundle: PersistedNebulaFactoryBundle
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(NEBULA_FACTORY_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function readPersistedNebulaFactoryExportSummary(): NebulaFactoryExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(NEBULA_FACTORY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedNebulaFactoryBundle>;
    return parsed.summary ?? null;
  } catch {
    return null;
  }
}

export function runAllArtifactFactorySelfTests(): FactorySelfTestReport {
  const results: FactorySelfTestResult[] = [];

  // MCF_01: Genome, strain, assembly, and record-only behavior schema
  const g = buildGenomeCore();
  const s = generateStrain("MASTER", 1, "00000000-0000-4000-8000-000000000001");
  const a = assembleArtifact(g, s);
  const allRecordOnly = Object.values(a.behavior).every(
    (b) =>
      b.action === "CREATE_MARKER_ONLY" ||
      b.action === "RECORD_ONLY" ||
      b.action === "LOCAL_RECORD_ONLY"
  );
  results.push({
    id: "MCF_01",
    name: "MC-001..MC-008 genome & record-only behavior schema",
    passed:
      g.product_type === "DEFENSIVE_TEST_ARTIFACT" &&
      a.modules.length === 5 &&
      allRecordOnly,
    detail: `modules=${a.modules.length} | recordOnly=${allRecordOnly}`,
  });

  // MCF_02: Canonical sorted-key JSON & deterministic SHA-256
  const j1 = buildCanonicalArtifactJson(a);
  const j2 = buildCanonicalArtifactJson(a);
  const v1 = verifyArtifactBytes(j1);
  results.push({
    id: "MCF_02",
    name: "MC-009/MC-010 canonical JSON & SHA-256 determinism",
    passed:
      j1 === j2 &&
      j1.indexOf('"behavior"') < j1.indexOf('"genome"') &&
      j1.indexOf('"genome"') < j1.indexOf('"modules"') &&
      v1.algorithm === "SHA-256" &&
      isValidSha256Hex(v1.digest) &&
      v1.size_bytes > 100,
    detail: `bytes=${v1.size_bytes} | sha256=${v1.digest.slice(0, 14)}...`,
  });

  // MCF_03: MC-012 Export Gate refuses overwrite
  const run1 = manufactureArtifact(createInitialFactoryStore(), {
    explicitProductId: "NEBULA-UNIT-FIXED-001",
    explicitStrainId: "00000000-0000-4000-8000-000000000001",
    timestampIso: "2026-12-27T00:00:00.000Z",
  });
  const dupRun = manufactureArtifact(run1.store, {
    explicitProductId: "NEBULA-UNIT-FIXED-001",
    explicitStrainId: "00000000-0000-4000-8000-000000000002",
    timestampIso: "2026-12-27T00:00:01.000Z",
  });
  results.push({
    id: "MCF_03",
    name: "MC-012 Export Gate append-only overwrite block",
    passed:
      run1.ok &&
      !dupRun.ok &&
      dupRun.overwriteBlocked &&
      dupRun.store.blockedOverwrites === 1 &&
      dupRun.store.products.length === 1,
    detail: `first=${run1.ok} | dupBlocked=${dupRun.overwriteBlocked}`,
  });

  // MCF_04: MC-011 registry/events.jsonl serialization round-trip
  const jsonl = formatRegistryJsonl(run1.store.registryEvents);
  const parsed = jsonl
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as FactoryRegistryEvent);
  results.push({
    id: "MCF_04",
    name: "MC-011 registry/events.jsonl sorted-key round-trip",
    passed:
      parsed.length === 1 &&
      parsed[0].event_type === "PRODUCT_CREATED" &&
      parsed[0].product_id === "NEBULA-UNIT-FIXED-001",
    detail: `events=${parsed.length} | bytes=${jsonl.length}`,
  });

  // MCF_05: Reference SHA-256 verifier honesty
  const mHit = compareSha256WithReference(v1.digest, v1.digest.toUpperCase());
  const mMiss = compareSha256WithReference(v1.digest, USER_REFERENCE_SHA256);
  const mBad = compareSha256WithReference(v1.digest, "not-a-hash");
  results.push({
    id: "MCF_05",
    name: "Reference SHA-256 anchor verification honesty",
    passed:
      isValidSha256Hex(USER_REFERENCE_SHA256) &&
      mHit.status === "MATCH" &&
      mMiss.status === "MISMATCH" &&
      mBad.status === "INVALID_REFERENCE",
    detail: `match=${mHit.status} | refCheck=${mMiss.status} | bad=${mBad.status}`,
  });

  // MCF_06: S.E.33 frame round-trip & SHA-256 ledger dedup guard
  const built = buildArtifactFactorySe33Frame(run1.store, 98001n);
  const l0 = createInitialFactoryLedger();
  const dupLog = appendFactoryLedgerEntry(l0, {
    category: "FACTORY_INIT",
    targetRef: NEBULA_FACTORY_GOVERNANCE.moduleId,
    dedupKey: "NEBULA_FACTORY:GENESIS_V1",
    summary: "dup",
  });
  const l1 = appendFactoryLedgerEntry(l0, {
    category: "FACTORY_PRODUCE",
    targetRef: "NEBULA-UNIT-FIXED-001",
    dedupKey: `NEBULA_FACTORY:PRODUCT:${v1.digest}`,
    summary: "unit product",
  });
  results.push({
    id: "MCF_06",
    name: "S.E.33 binary frame & SHA-256 ledger integrity",
    passed:
      built.frame.isValid &&
      built.frame.header.magic === 0x33 &&
      verifyFactoryLedger(l0).valid &&
      dupLog.duplicateBlocked &&
      l1.appended &&
      verifyFactoryLedger(l1.ledger).valid,
    detail: `bytes=${built.rawBytes.length} | entries=${l1.ledger.length} | dupBlocked=${dupLog.duplicateBlocked}`,
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    allPassed: passedCount === results.length,
    passedCount,
    totalCount: results.length,
    results,
  };
}
