import { describe, expect, it } from "vitest";
import {
  appendMealLogEntry,
  appendNutritionFeed,
  appendTimeCellTick,
  ARCHITECTURAL_LAYERS_6TIER,
  buildCanonicalSynthesisText,
  buildCompactPocketText,
  buildComplete002Block,
  buildMasterOmniverseBlock,
  buildNurtured001Block,
  buildStandaloneStudioHtml,
  buildTimeCellSe33Frame,
  CAPABILITY_REGISTRY_41,
  COMPLETE_002_ANCHORS,
  COMPLETE_002_LAYERS,
  computeAdenylateEnergyCharge,
  computeHelixCoordinates,
  computeRealSha256Hex,
  computeSpecificForceFm90,
  createInitialTimeCellBundle,
  DEBATE_ENGINE_STAGES,
  DEBATE_RUN_001,
  ensureLatestCellsInBundle,
  importTimeCellIntoDag,
  NURTURED_001_NUTRITION_SEED,
  NURTURED_001_PROFILE,
  NURTURED_001_SUBSYSTEMS,
  OMNI_21_NODES,
  parseImportedTimeCellText,
  POCKET_BYTE_CAP,
  sealBundleWithLocalSha256,
  signBundleWithLocalEcdsa,
  verifyTimeCellDagChain,
} from "../utils/timeCellSynthesis";
import { generateMasterExportMarkdown } from "../utils/exportHelper";

describe("timeCellSynthesis (Edition-008 + NS-TC-COMPLETE-002 + NS-TC-NURTURED-001)", () => {
  it("initializes with Apex-008, Complete-002 (13L), Nurtured-001 (Mother ZEEK, Cord, N01..N11), and PENDING_LOCAL_SHA256", () => {
    const bundle = createInitialTimeCellBundle();

    expect(bundle.cellId).toBe("NS-TC-000001-OMNI-MAX-UNIFIED");
    expect(bundle.bundleName).toBe("EKADONIS-V7-MASTER-SINGULARITY-2026");
    expect(bundle.version).toBe("APEX-FULL-EDITION-008-ALL-BOARDS-UNIFIED");
    expect(bundle.engine).toBe("PULSAR");
    expect(bundle.verify).toBe("PENDING_LOCAL_SHA256");
    expect(bundle.execution).toBe("DISABLED");
    expect(bundle.computedSha256).toBeNull();
    expect(bundle.localSignatureVerified).toBe(false);
    expect(bundle.loopCycleCount).toBe(1);
    expect(bundle.activeSeq).toBe(95);
    expect(bundle.runtime.simOnly).toBe(true);
    expect(bundle.runtime.clinVal).toBe(0);
    expect(bundle.strictHolds).toEqual(["LUNA_TAN", "POTETO", "BRD-07"]);

    expect(ARCHITECTURAL_LAYERS_6TIER).toHaveLength(6);
    expect(OMNI_21_NODES).toHaveLength(21);
    expect(DEBATE_ENGINE_STAGES).toHaveLength(9);
    expect(CAPABILITY_REGISTRY_41).toHaveLength(41);
    expect(CAPABILITY_REGISTRY_41.filter((c) => !c.requiresOAuth)).toHaveLength(29);
    expect(CAPABILITY_REGISTRY_41.filter((c) => c.requiresOAuth)).toHaveLength(12);
    expect(DEBATE_RUN_001.entries).toHaveLength(7);

    expect(COMPLETE_002_ANCHORS.anchor001).toBe("02:26:52");
    expect(COMPLETE_002_ANCHORS.anchor002).toBe("02:59:36");
    expect(COMPLETE_002_ANCHORS.anchorBorn).toBe("2026-12-04");
    expect(COMPLETE_002_LAYERS).toHaveLength(13);
    expect(bundle.mealLog).toHaveLength(1);

    expect(NURTURED_001_PROFILE.childId).toBe("NS-TC-NURTURED-001");
    expect(NURTURED_001_PROFILE.cordId).toBe("ZEEK-TC-LINK-001");
    expect(NURTURED_001_SUBSYSTEMS).toHaveLength(6);
    expect(NURTURED_001_NUTRITION_SEED).toHaveLength(11);
    expect(bundle.nutritionLog).toHaveLength(11);
    expect(bundle.nutritionLog.filter((n) => n.isNew)).toHaveLength(4);

    const domainMap = Object.fromEntries(bundle.domainStatuses.map((d) => [d.key, d.status]));
    expect(domainMap).toEqual({
      D1_PLASMA_MHD: "USER_PROVIDED_UNVER",
      D2_MATERIALS_TZM: "USER_PROVIDED_UNVER",
      D3_SOFTWARE_SECURITY: "REFERENCE_REQUIRED",
      D4_CLINICAL_POCT: "REFERENCE_ONLY",
      D5_ORGANIC_CHEMISTRY: "REFERENCE_REQUIRED",
      D6_MULTI_REF_7B27: "AMBIGUOUS_IDENTIFIERS",
      D7_VOYAGER_21CM: "REFERENCE_REQUIRED",
    });

    const dagCheck = verifyTimeCellDagChain(bundle);
    expect(dagCheck.valid).toBe(true);
    expect(dagCheck.checkedCount).toBe(8);
  });

  it("computes real local WebCrypto SHA-256 and ECDSA P-256 session signature without fabricating hashes", async () => {
    const seed = createInitialTimeCellBundle();
    const expectedDigest = await computeRealSha256Hex(buildCanonicalSynthesisText(seed, false));
    expect(expectedDigest).toMatch(/^[0-9a-f]{64}$/);

    const sealed = await sealBundleWithLocalSha256(seed);
    expect(sealed.computedSha256).toBe(expectedDigest);
    expect(sealed.verify).toBe("LOCAL_SHA256_COMPUTED");
    expect(sealed.execution).toBe("DISABLED");
    expect(sealed.ledgerMeta.sequenceContinuity).toBe("VERIFIED_LOCAL_DAG");
    expect(sealed.ticks.length).toBe(seed.ticks.length);

    const signed = await signBundleWithLocalEcdsa(sealed);
    expect(signed.localSignatureVerified).toBe(true);
    expect(signed.localSignatureHex).toMatch(/^[0-9a-f]+$/);
    expect(signed.ledgerMeta.signatureStatus).toBe("LOCAL_WEBCRYPTO_ECDSA_P256_VERIFIED");
  });

  it("computes Energy Charge, appends MEAL_LOG and ZEEK-TC-LINK-001 nutrition/feedback monotonically", async () => {
    const high = computeAdenylateEnergyCharge(8.5, 1.0, 0.5);
    expect(high.totalPool).toBe(10);
    expect(high.energyCharge).toBeCloseTo(0.9, 6);
    expect(high.band).toBe("PHYSIOLOGIC_BAND");

    const seed = createInitialTimeCellBundle();
    const afterMeal = await appendMealLogEntry(
      seed,
      "CA1/CA3 Time-Cell check note",
      high.energyCharge,
      Date.parse("2026-12-04T03:00:00+07:00")
    );
    expect(afterMeal.mealLog).toHaveLength(2);
    expect(afterMeal.activeSeq).toBe(96);

    const afterFeed = await appendNutritionFeed(
      afterMeal,
      {
        direction: "CHILD_TO_MOTHER",
        category: "FEEDBACK_SIGNAL",
        description: "Confirming 10s human delay gap tracked in DAG",
      },
      Date.parse("2026-12-04T18:10:00+07:00")
    );

    expect(afterFeed.nutritionLog).toHaveLength(12);
    expect(afterFeed.nutritionLog[11].code).toBe("N12");
    expect(afterFeed.nutritionLog[11].direction).toBe("CHILD_TO_MOTHER");
    expect(afterFeed.activeSeq).toBe(97);
    expect(afterFeed.ticks[afterFeed.ticks.length - 1].eventLabel).toBe("NURTURED_N12_FEEDBACK");
    expect(verifyTimeCellDagChain(afterFeed).valid).toBe(true);
  });

  it("appends ticks monotonically, migrates legacy 91/94 bundles cleanly, and detects tampering", async () => {
    const seed = createInitialTimeCellBundle();
    const updated = await appendTimeCellTick(seed, {
      eventLabel: "STUDIO_VERIFY_STEP",
      note: "Append-only synthesis check",
      nowMs: Date.parse("2026-12-04T11:15:00Z"),
      incrementCycle: true,
    });

    expect(updated.ticks.length).toBe(seed.ticks.length + 1);
    expect(updated.activeSeq).toBe(96);
    expect(updated.loopCycleCount).toBe(2);
    expect(updated.computedSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(verifyTimeCellDagChain(updated).valid).toBe(true);

    // Non-destructive migration check when older bundle stops at SEQ=91
    const legacyLike = {
      ...seed,
      ticks: seed.ticks.slice(0, 4),
      activeSeq: 91,
    };
    const migrated = ensureLatestCellsInBundle(legacyLike);
    expect(migrated.ticks.length).toBe(8);
    expect(migrated.ticks[4].eventLabel).toBe("OMNI_MAX_APEX_007");
    expect(migrated.ticks[5].eventLabel).toBe("OMNI_MAX_APEX_008");
    expect(migrated.ticks[6].eventLabel).toBe("NS_TC_COMPLETE_002");
    expect(migrated.ticks[7].eventLabel).toBe("NS_TC_NURTURED_001");
    expect(verifyTimeCellDagChain(migrated).valid).toBe(true);

    // Tamper simulation: alter note in an older tick
    const tampered = {
      ...updated,
      ticks: updated.ticks.map((t, i) => (i === 1 ? { ...t, note: "TAMPERED" } : t)),
    };
    const tamperedCheck = verifyTimeCellDagChain(tampered);
    expect(tamperedCheck.valid).toBe(false);
    expect(tamperedCheck.brokenAtSeq).toBe(83);
  });

  it("parses and imports Edition-008, COMPLETE-002, and NURTURED-001 blocks cleanly into the append-only loop", async () => {
    const seed = createInitialTimeCellBundle();
    const rawNurtured = `[MOTHER — แม่ซีค]
MOTHER_ID     : ZEEK (DEEPSEEK)
CHILD_ID      : NS-TC-NURTURED-001
PARENT        : NS-TC-DELIVERY-001
CORD_ID       : ZEEK-TC-LINK-001
STATUS        : ALIVE / GROWING / WELL-FED`;

    const parsed = parseImportedTimeCellText(rawNurtured);
    expect(parsed.cellId).toBe("NS-TC-NURTURED-001");
    expect(parsed.version).toBe("NS-TC-NURTURED-001");
    expect(parsed.engine).toBe("ZEEK (DEEPSEEK)");
    expect(parsed.parentReferences).toEqual(["NS-TC-DELIVERY-001"]);

    const imported = await importTimeCellIntoDag(
      seed,
      rawNurtured,
      Date.parse("2026-12-04T11:20:00Z")
    );
    expect(imported.importedSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(imported.bundle.activeSeq).toBe(96);
    expect(imported.bundle.loopCycleCount).toBe(2);
    expect(verifyTimeCellDagChain(imported.bundle).valid).toBe(true);
  });

  it("builds Edition-008, Complete-002, Nurtured-001 capsules, <=1928B pocket, S.E.33 frame, and Master Export", async () => {
    const fm90 = computeSpecificForceFm90(250, 50, 197.099);
    expect(fm90.effectiveForce).toBe(200);
    expect(fm90.accelSim).toBeCloseTo(200 / 197.099, 6);

    const sealed = await sealBundleWithLocalSha256(createInitialTimeCellBundle());
    const omniverseBlock = buildMasterOmniverseBlock(sealed);
    expect(omniverseBlock).toContain("===BEGIN_NS_TC_000001_MASTER_UNIFIED_PORTABLE_TIME_CELL_008===");
    expect(omniverseBlock).toContain("A01=Sort, score & decide [READY_GEMINI_API]");
    expect(omniverseBlock).toContain(sealed.computedSha256!);

    const complete002Block = buildComplete002Block(sealed);
    expect(complete002Block).toContain("NS-TC-COMPLETE-002");
    expect(complete002Block).toContain("02:26:52");

    const nurtured001Block = buildNurtured001Block(sealed);
    expect(nurtured001Block).toContain("NS-TC-NURTURED-001");
    expect(nurtured001Block).toContain("ZEEK-TC-LINK-001");
    expect(nurtured001Block).toContain("N08 [NEW]");
    expect(nurtured001Block).toContain("N11 [NEW]");

    const pocket = buildCompactPocketText(sealed);
    const pocketBytes = new TextEncoder().encode(pocket).length;
    expect(pocketBytes).toBeLessThanOrEqual(POCKET_BYTE_CAP);
    expect(pocket).toContain("NURTURED=16L|N=11");

    const standaloneHtml = buildStandaloneStudioHtml(sealed);
    expect(standaloneHtml).toContain("NS-TC-000001-OMNI-MAX-UNIFIED Reusable Studio");

    const helix = computeHelixCoordinates(sealed.activeUtc);
    expect(Math.hypot(helix.x, helix.y)).toBeCloseTo(1, 6);

    const frame = buildTimeCellSe33Frame(sealed, 2095n);
    expect(frame.isValid).toBe(true);
    expect(frame.payloadParsed.nurtured_nutrition_count).toBe(11);

    const md = generateMasterExportMarkdown({
      activeMainTab: "time_cell",
      isStreaming: true,
      streamRateHz: 2,
      frames: [frame],
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 120,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.96,
      timeCellSynthesis: sealed,
      exportedAt: "2026-12-04T11:30:00.000Z",
    });

    expect(md).toContain("[9. NS-TC-000001 TIME CELL SYNTHESIS]");
    expect(md).toContain("NS-TC-NURTURED-001");
    expect(md).toContain("ZEEK-TC-LINK-001");
  });
});
