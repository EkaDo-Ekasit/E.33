import { describe, expect, it } from "vitest";
import { sha256Hex } from "../utils/arayaTimeCell";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import {
  appendRun097ALedgerEntry,
  auditMemoryHistoryDeduplication,
  buildRun097ASe33Frame,
  createInitialCancerBoundaryState,
  createInitialRun097ALedger,
  evaluatePersonAgentSeparationGuard,
  evaluateRun097AGate,
  RUN097A_CANCER_BOUNDARY,
  RUN097A_CANCER_COMMANDS,
  RUN097A_CANONICAL_MEMORY,
  RUN097A_DUPLICATE_AFFECTED_FILES,
  RUN097A_FUTURE_APPROVAL_STEPS,
  RUN097A_METADATA,
  RUN097A_METADATA_GAPS,
  RUN097A_OBJECTIVES,
  RUN097A_PERSON_AGENT_SEPARATION,
  RUN097A_REPOSITORIES,
  RUN097A_REQUIRED_CONTRACT_FIELDS,
  RUN097A_ROOM_POLICIES,
  RUN097A_SOURCE_METRICS,
  RUN097A_STATUS,
  RUN097A_VALIDATION_LIMITS,
  Run097AGatedAction,
  runAllRun097ASelfTests,
  stepCancerSimulationSandbox,
  validateFileMemoryContract,
  verifyRun097ALedger,
} from "../utils/run097MemoryReconciliation";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 / RUN097-A — Memory Reconciliation Addendum", () => {
  it("preserves document metadata, 8 objectives, canonical RUN096 memory, 4 repos, and RUN096 findings", () => {
    expect(RUN097A_METADATA.documentId).toBe("NS-TC-000001-RUN097-A");
    expect(RUN097A_METADATA.masterBoard).toBe("NS-TC-000001");
    expect(RUN097A_METADATA.cellId).toBe("NS-TC-000001");
    expect(RUN097A_METADATA.engine).toBe("PULSAR");
    expect(RUN097A_METADATA.currentRun).toBe("RUN097");
    expect(RUN097A_METADATA.parentRun).toBe("RUN096");
    expect(RUN097A_METADATA.sourceRun).toBe("RUN087");
    expect(RUN097A_METADATA.status).toBe("DRAFT_FOR_REVIEW");
    expect(RUN097A_METADATA.executionMode).toBe("READ_ONLY");
    expect(RUN097A_METADATA.writeLocks.GITHUB_WRITE).toBe("DISABLED");

    expect(RUN097A_OBJECTIVES).toHaveLength(8);
    expect(RUN097A_CANONICAL_MEMORY.memoryId).toBe("NS-TC-000001-MEMORY-RUN096");
    expect(RUN097A_CANONICAL_MEMORY.repository).toBe("EkaDo-Ekasit/ekadonis-api");
    expect(RUN097A_CANONICAL_MEMORY.path).toBe(
      "NEBULA/MEMORY/NS-TC-000001_CONTINUITY_MEMORY_RUN096.json"
    );
    expect(RUN097A_CANONICAL_MEMORY.cellCount).toBe(1);
    expect(RUN097A_CANONICAL_MEMORY.immutableHistory).toBe(true);
    expect(RUN097A_CANONICAL_MEMORY.rewriteExistingMemory).toBe(false);

    expect(RUN097A_SOURCE_METRICS.run087.filesRead).toBe(4);
    expect(RUN097A_SOURCE_METRICS.run096.repositories).toBe(4);
    expect(RUN097A_SOURCE_METRICS.run096.filesRead).toBe(12);
    expect(RUN097A_SOURCE_METRICS.run096.jsonFilesParsed).toBe(8);
    expect(RUN097A_REPOSITORIES).toHaveLength(4);
    expect(RUN097A_DUPLICATE_AFFECTED_FILES).toHaveLength(6);
    expect(RUN097A_METADATA_GAPS).toHaveLength(2);
    expect(RUN097A_VALIDATION_LIMITS.JSON_PARSE).toBe("8/8 SUCCESS");
    expect(RUN097A_VALIDATION_LIMITS.UNIT_TESTS).toBe("NOT_VERIFIED");
  });

  it("enforces the 15-field File-Level Memory Contract and non-destructive deduplication audit", () => {
    expect(RUN097A_REQUIRED_CONTRACT_FIELDS).toHaveLength(15);

    const payload = '{"canonical":"NS-TC-000001-MEMORY-RUN096"}';
    const ok = validateFileMemoryContract(
      {
        MASTER_BOARD: "NS-TC-000001",
        CELL_ID: "NS-TC-000001",
        CURRENT_RUN: "RUN097",
        EVENT_ID: "EVT-RUN097-01",
        SEQUENCE: 1,
        TIMESTAMP_UTC: "2026-12-13T04:11:39.000Z",
        REPOSITORY: "EkaDo-Ekasit/ekadonis-api",
        FILE_PATH: "NEBULA/MEMORY/NS-TC-000001_CONTINUITY_MEMORY_RUN096.json",
        MEMORY_ID: "NS-TC-000001-MEMORY-RUN096",
        MEMORY_ROLE: "CANONICAL",
        SOURCE_PROVENANCE: "RUN096_CONTINUITY",
        CONTENT_HASH: sha256Hex(payload),
        STORAGE: "APPEND_ONLY",
        NO_FABRICATED_DATA: true,
        BIO_SIMULATION_ONLY: true,
      },
      payload
    );
    expect(ok.valid).toBe(true);

    const bad = validateFileMemoryContract({
      MASTER_BOARD: "NS-TC-000001",
      MEMORY_ID: "TODO",
      NO_FABRICATED_DATA: false,
    });
    expect(bad.valid).toBe(false);
    expect(bad.missingFields.length).toBeGreaterThan(5);

    const dedup = auditMemoryHistoryDeduplication([
      {
        memoryId: "NS-TC-000001-MEMORY-RUN096",
        eventId: "E1",
        contentHash: "h1",
        sourceFile: "f1.json",
        summary: "Event 1",
      },
      {
        memoryId: "NS-TC-000001-MEMORY-RUN096",
        eventId: "E1",
        contentHash: "h1",
        sourceFile: "f1.json#dup",
        summary: "Duplicate E1",
      },
      {
        memoryId: "NS-TC-000001-MEMORY-RUN096",
        eventId: "E2",
        contentHash: "h2",
        sourceFile: "f2.json",
        summary: "Distinct Event 2 sharing MEMORY_ID",
      },
    ]);
    expect(dedup.preservedOriginalCount).toBe(3);
    expect(dedup.exactDuplicateEvents).toHaveLength(1);
    expect(dedup.distinctEventsSharingMemoryId).toHaveLength(1);
    expect(dedup.reconciliationStatus.RUN097_CORRECTION).toBe("NOT_APPLIED");
  });

  it("enforces 7 room policies, Woranuch Agent/Person separation, and Cancer boundary invariants", () => {
    expect(RUN097A_ROOM_POLICIES).toHaveLength(7);
    expect(RUN097A_PERSON_AGENT_SEPARATION.agentId).toBe("NEBULA-AGENT-WORANUCH-000001");
    expect(RUN097A_PERSON_AGENT_SEPARATION.publicPersonReferenceId).toBe(
      "NEBULA-PERSON-REF-WORANUCH-000001"
    );
    expect(RUN097A_PERSON_AGENT_SEPARATION.agentStatus).toBe("PROPOSED_NOT_DEPLOYED");
    expect(RUN097A_PERSON_AGENT_SEPARATION.aiAgentAndPublicPersonAreDistinct).toBe(true);
    expect(RUN097A_PERSON_AGENT_SEPARATION.endorsementClaim).toBe("DISABLED");

    expect(
      evaluatePersonAgentSeparationGuard({
        claimsRealPersonOperatesOrEndorses: false,
        includesPrivatePersonalData: false,
        copiesFullPersonalMemoryToSatelliteRepo: false,
      }).compliant
    ).toBe(true);
    expect(
      evaluatePersonAgentSeparationGuard({
        claimsRealPersonOperatesOrEndorses: true,
        includesPrivatePersonalData: false,
        copiesFullPersonalMemoryToSatelliteRepo: false,
      }).compliant
    ).toBe(false);

    expect(RUN097A_CANCER_BOUNDARY.extractId).toBe("NEBULA-CC-EX-000001");
    expect(RUN097A_CANCER_BOUNDARY.maxCells).toBe(128);
    expect(RUN097A_CANCER_COMMANDS).toHaveLength(9);

    let c = createInitialCancerBoundaryState();
    for (let i = 0; i < 8; i++) {
      c = stepCancerSimulationSandbox(c, "CELL.DIVIDE");
    }
    expect(c.syntheticPopulation).toBe(32);
    expect(c.syntheticPopulation).toBeLessThanOrEqual(RUN097A_CANCER_BOUNDARY.maxCells);
    expect(c.generation).toBe(5);
    expect(c.stopped).toBe(true);
    expect(c.masterTimeCellCount).toBe(1);
  });

  it("blocks all write/merge/rewrite gates in READ_ONLY mode, runs ledger + S.E.33 + Master Export + Self-Tests", () => {
    expect(RUN097A_FUTURE_APPROVAL_STEPS).toHaveLength(8);
    expect(RUN097A_STATUS.RUN097_A_FILE_CREATED).toBe(false);
    expect(RUN097A_STATUS.RUN097_A_GITHUB_WRITE).toBe(false);
    expect(RUN097A_STATUS.RUN097_A_PULL_REQUEST).toBe(false);

    const blocked: Run097AGatedAction[] = [
      "FILE_CREATION",
      "BRANCH_CREATION",
      "COMMIT",
      "PULL_REQUEST",
      "MERGE",
      "DEPLOY",
      "CONNECTOR_ACTIVATION",
      "REWRITE_RUN096_MEMORY",
    ];
    for (const act of blocked) {
      expect(evaluateRun097AGate(act).allowed).toBe(false);
    }
    expect(evaluateRun097AGate("READ_ONLY_AUDIT").allowed).toBe(true);

    const l0 = createInitialRun097ALedger();
    expect(verifyRun097ALedger(l0).valid).toBe(true);
    const dup = appendRun097ALedgerEntry(l0, {
      category: "CANONICAL",
      dedupKey: "RUN097A:CANONICAL_MEMORY_RUN096",
      summary: "Duplicate canonical",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const added = appendRun097ALedgerEntry(l0, {
      category: "REVIEW_NOTE",
      dedupKey: "RUN097A:TEST_REVIEW_01",
      summary: "Confirmed 6 affected files without altering RUN096 records.",
    });
    expect(added.appended).toBe(true);
    expect(verifyRun097ALedger(added.ledger).valid).toBe(true);

    const frame = buildRun097ASe33Frame(added.ledger, 9902n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "run097_memory_reconciliation",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 205,
      integrityPercentage: "100.0",
      avgResonanceIndex: 1.0,
    });
    expect(md).toContain(
      "[33. NS-TC-000001 / RUN097-A MEMORY RECONCILIATION ADDENDUM (READ_ONLY | DRAFT_FOR_REVIEW)]"
    );
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllRun097ASelfTests().allPassed).toBe(true);
  });
});
