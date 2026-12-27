import { describe, expect, it } from "vitest";
import {
  appendPlacentaKnowledgeEvent,
  attemptReleaseGateTransition,
  buildPlacentaSe33Frame,
  computeBayesTheorem,
  computeConservationBalance,
  computeDynamicSystemEuler,
  computeExpectedValue,
  computeRiskFunction,
  computeShannonEntropy,
  createInitialPlacentaLedger,
  CROSS_DISCIPLINARY_DOMAINS,
  DEFAULT_MATERNAL_FETAL_BOUNDARY,
  INTEGRATION_RULES,
  KNOWLEDGE_CONTROL_PLANE_FUNCTIONS,
  NOBEL_DISCIPLINE_MAP,
  NOBEL_MATHEMATICS_NOTES,
  PIPELINE_STAGES,
  PLACENTA_CONTROL_PLANE_SPEC,
  RELEASE_GATES,
  runAllPlacentaSelfTests,
  verifyPlacentaLedger,
} from "../utils/globalPlacentaKnowledgeEngine";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("NS-TC-000001 Global Placenta Control Plane (Interdisciplinary Knowledge Engine)", () => {
  it("preserves identity, Nobel map, 12 domains, 10 stages, 12 integration rules, and biological/clinical boundaries", () => {
    expect(PLACENTA_CONTROL_PLANE_SPEC.masterBoard).toBe("NS-TC-000001");
    expect(PLACENTA_CONTROL_PLANE_SPEC.cellId).toBe("NS-TC-000001");
    expect(PLACENTA_CONTROL_PLANE_SPEC.cellCount).toBe(1);
    expect(PLACENTA_CONTROL_PLANE_SPEC.biologicalMapping).toBe("ANALOGY_ONLY");
    expect(PLACENTA_CONTROL_PLANE_SPEC.biologicalOrganCreated).toBe(false);
    expect(PLACENTA_CONTROL_PLANE_SPEC.clinicalValidation).toBe("NOT_COMPLETE");
    expect(PLACENTA_CONTROL_PLANE_SPEC.productionDeployment).toBe("NOT_AUTHORIZED");
    expect(PLACENTA_CONTROL_PLANE_SPEC.hashChainBoundary).toBe("LOCAL_TAMPER_EVIDENCE_ONLY");

    expect(KNOWLEDGE_CONTROL_PLANE_FUNCTIONS).toHaveLength(10);
    expect(NOBEL_DISCIPLINE_MAP).toHaveLength(6);
    expect(NOBEL_MATHEMATICS_NOTES).toContain("MATHEMATICS_IS_NOT_AN_OFFICIAL_NOBEL_PRIZE_CATEGORY");
    expect(CROSS_DISCIPLINARY_DOMAINS).toHaveLength(12);
    expect(PIPELINE_STAGES).toHaveLength(10);
    expect(INTEGRATION_RULES).toHaveLength(12);
    expect(DEFAULT_MATERNAL_FETAL_BOUNDARY.multipleFetusSupport).toBe(true);
    expect(DEFAULT_MATERNAL_FETAL_BOUNDARY.fetalIdentities.length).toBeGreaterThanOrEqual(2);
    expect(DEFAULT_MATERNAL_FETAL_BOUNDARY.productionRelease).toBe("BLOCKED");
  });

  it("executes all 6 mathematical reference models accurately with mandatory assumptions and uncertainty", () => {
    const cons = computeConservationBalance({
      input: 100,
      output: 72,
      sources: 15,
      sinks: 8,
      uncertaintyAbs: 0.5,
      assumptions: ["Control volume"],
    });
    expect(cons.result.deltaStock).toBe(35);
    expect(cons.notAClinicalDecisionModel).toBe(true);

    const bayes = computeBayesTheorem({
      priorH: 0.2,
      likelihoodDGivenH: 0.8,
      evidencePD: 0.4,
      uncertaintyAbs: 0.05,
      assumptions: ["Bayes benchmark"],
    });
    expect(bayes.result.posteriorHGivenD).toBe(0.4);

    const ent = computeShannonEntropy({
      probabilities: [0.5, 0.5],
      assumptions: ["Fair coin"],
    });
    expect(ent.result.entropyBits).toBe(1);

    const dyn = computeDynamicSystemEuler({
      x0: 0,
      controlU: 1,
      decayRate: 0.5,
      dt: 0.1,
      steps: 4,
      assumptions: ["Euler test"],
    });
    expect(dyn.result.trajectory).toHaveLength(5);

    const ev = computeExpectedValue({
      scenarios: [
        { probability: 0.25, value: 10 },
        { probability: 0.75, value: 30 },
      ],
      assumptions: ["Discrete scenarios"],
    });
    expect(ev.result.expectedValue).toBe(25);

    const risk = computeRiskFunction({
      likelihood: 0.5,
      impact: 0.8,
      exposure: 0.5,
      uncertaintyRelPct: 10,
      assumptions: ["Bounded score"],
    });
    expect(risk.result.riskScore).toBe(0.2);
    expect(risk.result.band).toBe("MODERATE");
  });

  it("enforces evidence contract guards, blocks automatic promotion/unknown coercion/auto gate pass, and detects SHA-256 tamper", () => {
    const l0 = createInitialPlacentaLedger();
    expect(verifyPlacentaLedger(l0).valid).toBe(true);

    // Block NO_UNKNOWN_TO_ZERO
    expect(
      appendPlacentaKnowledgeEvent(l0, {
        ...l0[0].record,
        eventId: "PKC-ERR-ZERO",
        coercedUnknownToZero: true,
      }).ok
    ).toBe(false);

    // Block NO_AUTOMATIC_FACT_PROMOTION
    expect(
      appendPlacentaKnowledgeEvent(l0, {
        ...l0[0].record,
        eventId: "PKC-ERR-PROMO",
        promotedToFactAutomatically: true,
      }).ok
    ).toBe(false);

    // Block timestamp without ISO-8601 offset
    expect(
      appendPlacentaKnowledgeEvent(l0, {
        ...l0[0].record,
        eventId: "PKC-ERR-TS",
        sourceTimestamp: "2026-12-11T10:00:00",
      }).ok
    ).toBe(false);

    // Block duplicate eventId overwrite
    expect(
      appendPlacentaKnowledgeEvent(l0, {
        ...l0[0].record,
      }).ok
    ).toBe(false);

    // Block automated gate bypass across 9 release gates
    expect(RELEASE_GATES).toHaveLength(9);
    expect(
      attemptReleaseGateTransition({
        gateId: "GATE_09",
        ownerName: "Admin",
        reviewerName: "Reviewer",
        evidenceReference: "DOC-9",
        automaticBypass: true,
      }).allowed
    ).toBe(false);

    // Valid append + tamper detection
    const next = appendPlacentaKnowledgeEvent(l0, {
      ...l0[0].record,
      eventId: "PKC-0003",
      domainId: "DOMAIN_01_MATHEMATICS",
      sourceTitle: "Traceable Conservation Balance Verification",
    });
    expect(next.ok).toBe(true);
    expect(verifyPlacentaLedger(next.nextLedger).valid).toBe(true);

    const tampered = next.nextLedger.map((e, i) =>
      i === 0 ? { ...e, record: { ...e.record, sourceTitle: "TAMPERED" } } : e
    );
    expect(verifyPlacentaLedger(tampered).valid).toBe(false);
    expect(verifyPlacentaLedger(tampered).failedSeq).toBe(1);
  });

  it("emits valid S.E.33 frame, renders Master Export Section 24, and passes 8/8 self-tests", () => {
    const l0 = createInitialPlacentaLedger();
    const frame = buildPlacentaSe33Frame(l0, 99951n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "placenta_knowledge",
      isStreaming: false,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 82,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.99,
      placentaKnowledge: {
        systemName: PLACENTA_CONTROL_PLANE_SPEC.systemName,
        masterBoard: PLACENTA_CONTROL_PLANE_SPEC.masterBoard,
        moduleStatus: PLACENTA_CONTROL_PLANE_SPEC.moduleStatus,
        domainsCount: 12,
        mathModelsCount: 6,
        totalEvents: l0.length,
        releaseStatus: PLACENTA_CONTROL_PLANE_SPEC.releaseStatus,
        biologicalMapping: PLACENTA_CONTROL_PLANE_SPEC.biologicalMapping,
        clinicalValidation: PLACENTA_CONTROL_PLANE_SPEC.clinicalValidation,
        latestEventId: l0[l0.length - 1].record.eventId,
        headHash: l0[l0.length - 1].entryHash,
        valid: true,
      },
    });

    expect(md).toContain("[24. NS-TC-000001 GLOBAL PLACENTA CONTROL PLANE (INTERDISCIPLINARY KNOWLEDGE ENGINE)]");
    expect(md).toContain("BIOLOGICAL_MAPPING=ANALOGY_ONLY");
    expect(md).toContain("SCOPE NOTICE]");

    const report = runAllPlacentaSelfTests();
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(8);
  });
});
