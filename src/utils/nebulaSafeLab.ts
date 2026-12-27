import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 57 — NEBULA SAFE SANDBOX LAB]
// Faithful in-browser virtual-filesystem simulator of the user's benign
// Python simulation script (`NEBULA_MALWARE_LAB`).
//
// Strictly isolated:
//   - ZERO network / external requests (NO_EXTERNAL_ACCESS=TRUE)
//   - Virtual paths locked inside `NEBULA_MALWARE_LAB/sandbox/`
//   - Append-only JSONL event log (`NEBULA_MALWARE_LAB/events.jsonl`)
//   - Real SHA-256 digest & tamper-integrity verification
//   - Zero host filesystem writes, zero executable code injection
// ============================================================================

export const NEBULA_LAB_STORAGE_KEY =
  "ekadonis_ns_tc_000001_nebula_safe_lab_v1";

export const NEBULA_LAB_ROOT = "NEBULA_MALWARE_LAB";
export const NEBULA_LAB_SANDBOX_DIR = "NEBULA_MALWARE_LAB/sandbox";
export const NEBULA_LAB_SAMPLE_PATH = "NEBULA_MALWARE_LAB/sandbox/sample.txt";
export const NEBULA_LAB_EVENTS_PATH = "NEBULA_MALWARE_LAB/events.jsonl";
export const NEBULA_LAB_DEFAULT_SAMPLE_CONTENT =
  "NEBULA SAFE MALWARE SIMULATION";

export const NEBULA_LAB_GOVERNANCE = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  moduleId: "NEBULA_SAFE_SANDBOX_LAB",
  labName: "NEBULA_MALWARE_LAB",
  noExternalAccess: true,
  isolatedVirtualFs: true,
  appendOnlyJsonl: true,
  autoMerge: false,
  autoDeploy: false,
  storage: "APPEND_ONLY",
} as const;

export const NEBULA_LAB_PYTHON_SOURCE = `from pathlib import Path
from datetime import datetime
import hashlib
import json

LAB = Path("NEBULA_MALWARE_LAB")
SANDBOX = LAB / "sandbox"
LOG = LAB / "events.jsonl"

SANDBOX.mkdir(parents=True, exist_ok=True)

def record(event, details):
    data = {
        "time": datetime.now().isoformat(),
        "event": event,
        "details": details
    }
    with LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps(data) + "\\n")
    print(event, details)

def loader():
    record("LOADER_START", "Simulation started")
    return payload

def payload():
    sample = SANDBOX / "sample.txt"
    sample.write_text(
        "NEBULA SAFE MALWARE SIMULATION",
        encoding="utf-8"
    )
    digest = hashlib.sha256(
        sample.read_bytes()
    ).hexdigest()

    record("PAYLOAD_EXECUTED", {
        "file": str(sample),
        "sha256": digest
    })

def main():
    record("LAB_INITIALIZED", "NEBULA")
    task = loader()
    task()
    record("SIMULATION_COMPLETE", "No external access")

if __name__ == "__main__":
    main()`;

export type NebulaLabEventName =
  | "LAB_INITIALIZED"
  | "LOADER_START"
  | "PAYLOAD_EXECUTED"
  | "SIMULATION_COMPLETE";

export type NebulaLabStage =
  | "IDLE"
  | "LAB_INITIALIZED"
  | "LOADER_START"
  | "PAYLOAD_EXECUTED"
  | "SIMULATION_COMPLETE";

export interface NebulaLabEventRecord {
  seq: number;
  runId: number;
  time: string;
  event: NebulaLabEventName;
  details: string | { file: string; sha256: string };
}

export interface NebulaLabState {
  stage: NebulaLabStage;
  runCount: number;
  virtualFileExists: boolean;
  virtualFilePath: string;
  virtualFileContent: string;
  lastRecordedSha256: string | null;
  currentSha256: string | null;
  blockedTraversalAttempts: number;
  events: NebulaLabEventRecord[];
  lastRunAtIso: string | null;
}

export interface NebulaLabLedgerEntry {
  index: number;
  timestampIso: string;
  category:
    | "LAB_INIT"
    | "LAB_RUN"
    | "LAB_STEP"
    | "LAB_TAMPER_CHECK"
    | "LAB_GUARD_BLOCK"
    | "LAB_RESET";
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
  entryHash: string;
}

export interface NebulaLabExportSummary {
  moduleId: string;
  stage: NebulaLabStage;
  runCount: number;
  totalJsonlEvents: number;
  sampleExists: boolean;
  sampleSha256: string | null;
  integrityStatus: "INTACT" | "MODIFIED" | "NO_SAMPLE";
  blockedTraversalAttempts: number;
  noExternalAccess: boolean;
  totalEntries: number;
  valid: boolean;
  headHash: string;
  updatedAtIso: string;
}

export interface NebulaLabSelfTestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface NebulaLabSelfTestReport {
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  results: NebulaLabSelfTestResult[];
}

export interface PersistedNebulaLabBundle {
  state: NebulaLabState;
  ledger: NebulaLabLedgerEntry[];
  summary: NebulaLabExportSummary;
}

export function createInitialNebulaLabState(): NebulaLabState {
  return {
    stage: "IDLE",
    runCount: 0,
    virtualFileExists: false,
    virtualFilePath: NEBULA_LAB_SAMPLE_PATH,
    virtualFileContent: "",
    lastRecordedSha256: null,
    currentSha256: null,
    blockedTraversalAttempts: 0,
    events: [],
    lastRunAtIso: null,
  };
}

/**
 * Confinement guard ensuring virtual file paths can never escape
 * `NEBULA_MALWARE_LAB/sandbox/`.
 */
export function resolveSandboxPath(rawRelativePath: string): {
  allowed: boolean;
  resolvedPath: string;
  reason: string;
} {
  const cleaned = String(rawRelativePath ?? "").trim();
  if (!cleaned) {
    return {
      allowed: false,
      resolvedPath: "",
      reason: "Empty sandbox path blocked",
    };
  }
  if (cleaned.startsWith("/") || cleaned.startsWith("\\") || /^[a-zA-Z]:/.test(cleaned)) {
    return {
      allowed: false,
      resolvedPath: "",
      reason: "Absolute host path blocked",
    };
  }
  if (cleaned.includes("\\") || cleaned.includes("\0")) {
    return {
      allowed: false,
      resolvedPath: "",
      reason: "Disallowed separator or null byte blocked",
    };
  }
  const parts = cleaned.split("/").filter(Boolean);
  if (parts.some((p) => p === ".." || p === ".")) {
    return {
      allowed: false,
      resolvedPath: "",
      reason: "Directory traversal segment blocked",
    };
  }
  const normalized = `${NEBULA_LAB_SANDBOX_DIR}/${parts.join("/")}`;
  if (!normalized.startsWith(`${NEBULA_LAB_SANDBOX_DIR}/`)) {
    return {
      allowed: false,
      resolvedPath: "",
      reason: "Path escaped virtual sandbox root",
    };
  }
  return {
    allowed: true,
    resolvedPath: normalized,
    reason: "Confined inside NEBULA_MALWARE_LAB/sandbox/",
  };
}

export function computeSampleSha256(content: string): string {
  return sha256Hex(content);
}

export function verifySampleIntegrity(state: NebulaLabState): {
  status: "INTACT" | "MODIFIED" | "NO_SAMPLE";
  currentHash: string | null;
  expectedHash: string | null;
} {
  if (!state.virtualFileExists || !state.lastRecordedSha256) {
    return {
      status: "NO_SAMPLE",
      currentHash: null,
      expectedHash: state.lastRecordedSha256,
    };
  }
  const currentHash = computeSampleSha256(state.virtualFileContent);
  return {
    status: currentHash === state.lastRecordedSha256 ? "INTACT" : "MODIFIED",
    currentHash,
    expectedHash: state.lastRecordedSha256,
  };
}

export function stepNebulaLabSimulation(
  state: NebulaLabState,
  options?: {
    timestampIso?: string;
    sampleContent?: string;
  }
): {
  state: NebulaLabState;
  emittedEvent: NebulaLabEventRecord;
} {
  const time = options?.timestampIso ?? new Date().toISOString();
  const content =
    options?.sampleContent ?? NEBULA_LAB_DEFAULT_SAMPLE_CONTENT;

  let nextStage: NebulaLabStage;
  let nextRunCount = state.runCount;
  let eventName: NebulaLabEventName;
  let details: NebulaLabEventRecord["details"];
  let virtualFileExists = state.virtualFileExists;
  let virtualFileContent = state.virtualFileContent;
  let lastRecordedSha256 = state.lastRecordedSha256;
  let currentSha256 = state.currentSha256;

  if (state.stage === "IDLE" || state.stage === "SIMULATION_COMPLETE") {
    nextRunCount = state.runCount + 1;
    nextStage = "LAB_INITIALIZED";
    eventName = "LAB_INITIALIZED";
    details = "NEBULA";
  } else if (state.stage === "LAB_INITIALIZED") {
    nextStage = "LOADER_START";
    eventName = "LOADER_START";
    details = "Simulation started";
  } else if (state.stage === "LOADER_START") {
    nextStage = "PAYLOAD_EXECUTED";
    eventName = "PAYLOAD_EXECUTED";
    virtualFileExists = true;
    virtualFileContent = content;
    const digest = computeSampleSha256(content);
    lastRecordedSha256 = digest;
    currentSha256 = digest;
    details = {
      file: NEBULA_LAB_SAMPLE_PATH,
      sha256: digest,
    };
  } else {
    nextStage = "SIMULATION_COMPLETE";
    eventName = "SIMULATION_COMPLETE";
    details = "No external access";
  }

  const emittedEvent: NebulaLabEventRecord = {
    seq: state.events.length + 1,
    runId: nextRunCount,
    time,
    event: eventName,
    details,
  };

  return {
    state: {
      ...state,
      stage: nextStage,
      runCount: nextRunCount,
      virtualFileExists,
      virtualFilePath: NEBULA_LAB_SAMPLE_PATH,
      virtualFileContent,
      lastRecordedSha256,
      currentSha256,
      events: [...state.events, emittedEvent].slice(-200),
      lastRunAtIso: time,
    },
    emittedEvent,
  };
}

export function runFullNebulaLabSimulation(
  prevState: NebulaLabState,
  options?: {
    timestampIso?: string;
    sampleContent?: string;
  }
): {
  state: NebulaLabState;
  newEvents: NebulaLabEventRecord[];
  digest: string;
} {
  const baseMs = options?.timestampIso
    ? Date.parse(options.timestampIso)
    : Date.now();
  const safeBaseMs = Number.isFinite(baseMs) ? baseMs : Date.now();
  let cur: NebulaLabState = {
    ...prevState,
    stage: "IDLE",
  };
  const newEvents: NebulaLabEventRecord[] = [];
  for (let i = 0; i < 4; i++) {
    const stepped = stepNebulaLabSimulation(cur, {
      timestampIso: new Date(safeBaseMs + i).toISOString(),
      sampleContent: options?.sampleContent,
    });
    cur = stepped.state;
    newEvents.push(stepped.emittedEvent);
  }
  return {
    state: cur,
    newEvents,
    digest: cur.lastRecordedSha256 ?? "",
  };
}

export function formatEventsJsonl(events: NebulaLabEventRecord[]): string {
  return events
    .map((e) =>
      JSON.stringify({
        time: e.time,
        event: e.event,
        details: e.details,
      })
    )
    .join("\n");
}

export function buildNebulaLabSe33Frame(
  state: NebulaLabState,
  seqId: bigint
): { frame: SE33FrameData; rawBytes: Uint8Array; payloadText: string } {
  const integrity = verifySampleIntegrity(state);
  const payloadObj = {
    module: NEBULA_LAB_GOVERNANCE.moduleId,
    lab: NEBULA_LAB_ROOT,
    stage: state.stage,
    runCount: state.runCount,
    events: state.events.length,
    sampleSha256: state.lastRecordedSha256,
    integrity: integrity.status,
    noExternalAccess: true,
    isolatedVirtualFs: true,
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

function computeLabEntryHash(entry: {
  index: number;
  timestampIso: string;
  category: NebulaLabLedgerEntry["category"];
  targetRef: string;
  dedupKey: string;
  summary: string;
  prevHash: string;
}): string {
  return sha256Hex(
    `${entry.index}|${entry.timestampIso}|${entry.category}|${entry.targetRef}|${entry.dedupKey}|${entry.summary}|${entry.prevHash}`
  );
}

export function createInitialNebulaLabLedger(): NebulaLabLedgerEntry[] {
  const genesis: Omit<NebulaLabLedgerEntry, "entryHash"> = {
    index: 0,
    timestampIso: "2026-12-22T00:00:00.000Z",
    category: "LAB_INIT",
    targetRef: NEBULA_LAB_ROOT,
    dedupKey: "NEBULA_LAB:GENESIS_V1",
    summary:
      "Module 57 initialized — Isolated virtual sandbox (NO_EXTERNAL_ACCESS=TRUE, APPEND_ONLY JSONL)",
    prevHash: "0".repeat(64),
  };
  return [{ ...genesis, entryHash: computeLabEntryHash(genesis) }];
}

export function appendNebulaLabLedgerEntry(
  ledger: NebulaLabLedgerEntry[],
  input: {
    category: NebulaLabLedgerEntry["category"];
    targetRef: string;
    dedupKey: string;
    summary: string;
    timestampIso?: string;
  }
): {
  ledger: NebulaLabLedgerEntry[];
  appended: boolean;
  duplicateBlocked: boolean;
  entry: NebulaLabLedgerEntry | null;
} {
  if (ledger.some((e) => e.dedupKey === input.dedupKey)) {
    return { ledger, appended: false, duplicateBlocked: true, entry: null };
  }
  const prev = ledger[ledger.length - 1];
  const base: Omit<NebulaLabLedgerEntry, "entryHash"> = {
    index: ledger.length,
    timestampIso: input.timestampIso ?? new Date().toISOString(),
    category: input.category,
    targetRef: input.targetRef,
    dedupKey: input.dedupKey,
    summary: input.summary,
    prevHash: prev ? prev.entryHash : "0".repeat(64),
  };
  const entry: NebulaLabLedgerEntry = {
    ...base,
    entryHash: computeLabEntryHash(base),
  };
  return {
    ledger: [...ledger, entry].slice(-120),
    appended: true,
    duplicateBlocked: false,
    entry,
  };
}

export function verifyNebulaLabLedger(
  ledger: NebulaLabLedgerEntry[]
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
    const recomputed = computeLabEntryHash({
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

export function summarizeNebulaLabForExport(
  state: NebulaLabState,
  ledger: NebulaLabLedgerEntry[]
): NebulaLabExportSummary {
  const verify = verifyNebulaLabLedger(ledger);
  const integrity = verifySampleIntegrity(state);
  return {
    moduleId: NEBULA_LAB_GOVERNANCE.moduleId,
    stage: state.stage,
    runCount: state.runCount,
    totalJsonlEvents: state.events.length,
    sampleExists: state.virtualFileExists,
    sampleSha256: state.lastRecordedSha256,
    integrityStatus: integrity.status,
    blockedTraversalAttempts: state.blockedTraversalAttempts,
    noExternalAccess: true,
    totalEntries: ledger.length,
    valid: verify.valid,
    headHash: verify.headHash,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPersistedNebulaLabBundle(): PersistedNebulaLabBundle {
  const fallbackState = createInitialNebulaLabState();
  const fallbackLedger = createInitialNebulaLabLedger();
  const fallbackSummary = summarizeNebulaLabForExport(
    fallbackState,
    fallbackLedger
  );
  try {
    if (typeof localStorage === "undefined") {
      return {
        state: fallbackState,
        ledger: fallbackLedger,
        summary: fallbackSummary,
      };
    }
    const raw = localStorage.getItem(NEBULA_LAB_STORAGE_KEY);
    if (!raw) {
      return {
        state: fallbackState,
        ledger: fallbackLedger,
        summary: fallbackSummary,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedNebulaLabBundle>;
    const state = parsed.state
      ? {
          ...fallbackState,
          ...parsed.state,
          events: Array.isArray(parsed.state.events)
            ? parsed.state.events.slice(-200)
            : [],
        }
      : fallbackState;
    const ledger =
      Array.isArray(parsed.ledger) && parsed.ledger.length > 0
        ? parsed.ledger
        : fallbackLedger;
    return {
      state,
      ledger,
      summary: summarizeNebulaLabForExport(state, ledger),
    };
  } catch {
    return {
      state: fallbackState,
      ledger: fallbackLedger,
      summary: fallbackSummary,
    };
  }
}

export function savePersistedNebulaLabBundle(
  bundle: PersistedNebulaLabBundle
): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(NEBULA_LAB_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function readPersistedNebulaLabExportSummary(): NebulaLabExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(NEBULA_LAB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedNebulaLabBundle>;
    return parsed.summary ?? null;
  } catch {
    return null;
  }
}

export function runAllNebulaLabSelfTests(): NebulaLabSelfTestReport {
  const results: NebulaLabSelfTestResult[] = [];

  // NML_01: Default payload SHA-256 digest determinism
  const expectedDigest = computeSampleSha256(NEBULA_LAB_DEFAULT_SAMPLE_CONTENT);
  results.push({
    id: "NML_01",
    name: "Deterministic SHA-256 digest for default payload",
    passed:
      expectedDigest.length === 64 &&
      /^[0-9a-f]{64}$/.test(expectedDigest) &&
      computeSampleSha256(NEBULA_LAB_DEFAULT_SAMPLE_CONTENT) === expectedDigest,
    detail: `sha256=${expectedDigest.slice(0, 16)}...`,
  });

  // NML_02: Full 4-stage lifecycle sequence
  const run = runFullNebulaLabSimulation(createInitialNebulaLabState(), {
    timestampIso: "2026-12-22T00:00:00.000Z",
  });
  const seqNames = run.newEvents.map((e) => e.event).join("->");
  results.push({
    id: "NML_02",
    name: "Exact 4-stage Python lifecycle order",
    passed:
      seqNames ===
        "LAB_INITIALIZED->LOADER_START->PAYLOAD_EXECUTED->SIMULATION_COMPLETE" &&
      run.state.runCount === 1 &&
      run.digest === expectedDigest,
    detail: seqNames,
  });

  // NML_03: Virtual sandbox path traversal confinement
  const okPath = resolveSandboxPath("sample.txt");
  const badRel = resolveSandboxPath("../events.jsonl");
  const badAbs = resolveSandboxPath("/etc/passwd");
  const badWin = resolveSandboxPath("sub\\file.txt");
  results.push({
    id: "NML_03",
    name: "Sandbox path traversal guard",
    passed:
      okPath.allowed &&
      okPath.resolvedPath === NEBULA_LAB_SAMPLE_PATH &&
      !badRel.allowed &&
      !badAbs.allowed &&
      !badWin.allowed,
    detail: `ok=${okPath.allowed} | ../=${badRel.allowed} | abs=${badAbs.allowed} | \\=${badWin.allowed}`,
  });

  // NML_04: JSONL serialization round-trip
  const jsonl = formatEventsJsonl(run.state.events);
  const parsedLines = jsonl
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { time: string; event: string; details: unknown });
  results.push({
    id: "NML_04",
    name: "Virtual events.jsonl serialization round-trip",
    passed:
      parsedLines.length === 4 &&
      parsedLines[0].event === "LAB_INITIALIZED" &&
      parsedLines[3].event === "SIMULATION_COMPLETE" &&
      parsedLines[3].details === "No external access",
    detail: `lines=${parsedLines.length} | bytes=${jsonl.length}`,
  });

  // NML_05: Tamper detection when virtual sample.txt changes
  const intact = verifySampleIntegrity(run.state);
  const tampered = verifySampleIntegrity({
    ...run.state,
    virtualFileContent: "TAMPERED CONTENT",
  });
  results.push({
    id: "NML_05",
    name: "SHA-256 tamper detection on virtual sample.txt",
    passed: intact.status === "INTACT" && tampered.status === "MODIFIED",
    detail: `original=${intact.status} | edited=${tampered.status}`,
  });

  // NML_06: S.E.33 binary frame round-trip & SHA-256 ledger dedup guard
  const built = buildNebulaLabSe33Frame(run.state, 97001n);
  const l0 = createInitialNebulaLabLedger();
  const dup = appendNebulaLabLedgerEntry(l0, {
    category: "LAB_INIT",
    targetRef: NEBULA_LAB_ROOT,
    dedupKey: "NEBULA_LAB:GENESIS_V1",
    summary: "dup",
  });
  const l1 = appendNebulaLabLedgerEntry(l0, {
    category: "LAB_RUN",
    targetRef: NEBULA_LAB_SAMPLE_PATH,
    dedupKey: `NEBULA_LAB:RUN:${run.digest}`,
    summary: "unit run",
  });
  results.push({
    id: "NML_06",
    name: "S.E.33 frame round-trip & SHA-256 ledger integrity",
    passed:
      built.frame.isValid &&
      built.frame.header.magic === 0x33 &&
      verifyNebulaLabLedger(l0).valid &&
      dup.duplicateBlocked &&
      l1.appended &&
      verifyNebulaLabLedger(l1.ledger).valid,
    detail: `bytes=${built.rawBytes.length} | entries=${l1.ledger.length} | dupBlocked=${dup.duplicateBlocked}`,
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    allPassed: passedCount === results.length,
    passedCount,
    totalCount: results.length,
    results,
  };
}
