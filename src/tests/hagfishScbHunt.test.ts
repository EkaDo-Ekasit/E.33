import { describe, expect, it } from "vitest";
import {
  appendHagfishScbEntry,
  buildHagfishScbSe33Frame,
  checkScbHuntSafetyBoundary,
  computeDigitalRoot,
  createInitialHagfishScbLedger,
  decodeHagfishTimeValue,
  evaluateScbElectronTimeGuard,
  evaluateThreeDigitTreasureLock,
  HAGFISH_SCB_SPEC,
  RUN084_OBJECTIVES,
  runAllHagfishScbSelfTests,
  SCB_MONTH_STATUSES,
  SCENT_TYPES,
  SCENT_WORDS,
  verifyHagfishScbLedger,
} from "../utils/hagfishScbHunt";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 HAGFISH: THE SCB HUNT (RUN083)", () => {
  it("preserves game identity, GitHub PR #73 OPEN_DRAFT deployment, scent words, and RUN084 protocol", () => {
    expect(HAGFISH_SCB_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(HAGFISH_SCB_SPEC.project).toBe("HAGFISH");
    expect(HAGFISH_SCB_SPEC.gameTitle).toBe("HAGFISH: THE SCB HUNT");
    expect(HAGFISH_SCB_SPEC.parentRun).toBe("RUN082");
    expect(HAGFISH_SCB_SPEC.currentRun).toBe("RUN083");
    expect(HAGFISH_SCB_SPEC.nextRun).toBe("RUN084");
    expect(HAGFISH_SCB_SPEC.githubDeployment.repository).toBe("EkaDo-Ekasit/Update-Hub");
    expect(HAGFISH_SCB_SPEC.githubDeployment.pullRequest).toBe(73);
    expect(HAGFISH_SCB_SPEC.githubDeployment.prStatus).toBe("OPEN_DRAFT");
    expect(HAGFISH_SCB_SPEC.githubDeployment.merged).toBe(false);
    expect(HAGFISH_SCB_SPEC.githubDeployment.files).toHaveLength(4);
    expect(SCENT_TYPES).toHaveLength(10);
    expect(SCENT_WORDS.MOLT).toBe("METRIC_ORDER_CLUE");
    expect(SCENT_WORDS.SALINITY).toBe("ARITHMETIC_RULE_CLUE");
    expect(RUN084_OBJECTIVES).toHaveLength(8);
  });

  it("enforces SCB C.B.1.1 captured/pending perimeter and player-proof 3-digit digital-root lock", () => {
    const captured = SCB_MONTH_STATUSES.filter((m) => m.status === "CAPTURED").map((m) => m.month);
    const pending = SCB_MONTH_STATUSES.filter((m) => m.status === "PENDING").map((m) => m.month);
    expect(captured).toEqual(["2026-03", "2026-09"]);
    expect(pending).toHaveLength(8);

    // Incomplete proof is rejected (NO_ESTIMATION=TRUE)
    const missing = evaluateThreeDigitTreasureLock({
      march2026: { DEPOSITS: 100, TOTAL_ASSETS: null, TOTAL_EQUITY: 50 },
      september2026: { DEPOSITS: 112, TOTAL_ASSETS: 181, TOTAL_EQUITY: 50 },
      unit: "THB_THOUSAND",
      sourceRef: "SCB_C.B.1.1_MONTHLY_PDF",
      cluePath: "GAMES/WORLD_TIME_HUNT/RUN083_SCb_HAGFISH_FIELD_HUNT.md",
    });
    expect(missing.valid).toBe(false);

    // Wrong unit is rejected (NO_UNIT_MIXING=TRUE)
    const wrongUnit = evaluateThreeDigitTreasureLock({
      march2026: { DEPOSITS: 100, TOTAL_ASSETS: 200, TOTAL_EQUITY: 50 },
      september2026: { DEPOSITS: 112, TOTAL_ASSETS: 181, TOTAL_EQUITY: 50 },
      unit: "USD",
      sourceRef: "SCB_C.B.1.1_MONTHLY_PDF",
      cluePath: "GAMES/WORLD_TIME_HUNT/RUN083_SCb_HAGFISH_FIELD_HUNT.md",
    });
    expect(wrongUnit.valid).toBe(false);

    // Valid proof yields exact digital roots in order 01=DEPOSITS, 02=TOTAL_ASSETS, 03=TOTAL_EQUITY
    expect(computeDigitalRoot(999)).toBe(9);
    const ok = evaluateThreeDigitTreasureLock({
      march2026: { DEPOSITS: 100, TOTAL_ASSETS: 200, TOTAL_EQUITY: 50 },
      september2026: { DEPOSITS: 112, TOTAL_ASSETS: 181, TOTAL_EQUITY: 50 },
      unit: "THB_THOUSAND",
      sourceRef: "SCB_C.B.1.1_MONTHLY_PDF",
      cluePath: "GAMES/WORLD_TIME_HUNT/RUN083_SCb_HAGFISH_FIELD_HUNT.md",
    });
    expect(ok.valid).toBe(true);
    expect(ok.finalLock).toBe("310");
  });

  it("decodes HEX/BINARY/DECIMAL/TIMESTAMP preserving provenance and enforces Electron Time Guard & Safety", () => {
    const hex = decodeHagfishTimeValue({
      rawValue: "0x53",
      unit: "THB_THOUSAND",
      source: ".github/workflows/ledger-sentinel.yml",
      timestamp: "2026-12-12T19:48:00Z",
    });
    expect(hex.valid).toBe(true);
    expect(hex.detectedFormat).toBe("HEX");
    expect(hex.decodedDecimal).toBe(83);
    expect(hex.originalValue).toBe("0x53");

    const ts = decodeHagfishTimeValue({
      rawValue: "2026-12-12T19:48:00Z",
      unit: "UTC_ISO",
      source: ".github/ISSUE_TEMPLATE/field-report.yml",
      timestamp: "2026-12-12T19:48:00Z",
    });
    expect(ts.valid).toBe(true);
    expect(ts.detectedFormat).toBe("TIMESTAMP");
    expect(ts.decodedIsoUtc).toBe("2026-12-12T19:48:00.000Z");

    const gCaptured = evaluateScbElectronTimeGuard("2026-03");
    const gPending = evaluateScbElectronTimeGuard("2026-04");
    expect(gCaptured.guardState).toBe("HAGFISH_DIGESTION");
    expect(gPending.guardState).toBe("OVERDUE");
    expect(gPending.provenDisappearance).toBe(false);

    expect(checkScbHuntSafetyBoundary("PRIVATE_ACCOUNT access").allowed).toBe(false);
    expect(checkScbHuntSafetyBoundary("CREDENTIAL search").allowed).toBe(false);
    expect(checkScbHuntSafetyBoundary("BIOLOGICAL_ACTION enable").allowed).toBe(false);
    expect(checkScbHuntSafetyBoundary("Public SCB C.B.1.1 in THB_THOUSAND").allowed).toBe(true);
  });

  it("enforces DUPLICATE_BLOCK, S.E.33 frame, Export Section 31, and passes 6/6 self-tests", () => {
    const l0 = createInitialHagfishScbLedger();
    const dup = appendHagfishScbEntry(l0, {
      category: "DEPLOYMENT",
      dedupKey: "RUN083:GITHUB_PR73_OPEN_DRAFT",
      summary: "Duplicate PR73",
    });
    expect(dup.appended).toBe(false);
    expect(dup.duplicateBlocked).toBe(true);

    const added = appendHagfishScbEntry(l0, {
      category: "PLAYER_PROOF",
      dedupKey: "RUN083:PROOF_TEST_01",
      summary: "Verified path GAMES/WORLD_TIME_HUNT/RUN083_SCb_HAGFISH_FIELD_HUNT.md",
    });
    expect(added.appended).toBe(true);
    expect(verifyHagfishScbLedger(added.ledger).valid).toBe(true);

    const frame = buildHagfishScbSe33Frame(added.ledger, 9701n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "hagfish_scb_hunt",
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
    expect(md).toContain("[31. NS-TC-000001 HAGFISH: THE SCB HUNT (RUN083 | PR #73 OPEN_DRAFT)]");
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllHagfishScbSelfTests().allPassed).toBe(true);
  });
});
