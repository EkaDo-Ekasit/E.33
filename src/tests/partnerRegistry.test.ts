import { describe, expect, it } from "vitest";
import {
  appendPartnerNode,
  buildPartnerReceiptText,
  buildPartnerSe33Frame,
  createInitialPartnerRegistry,
  ensureUnescoChinaPresent,
  verifyPartnerChain,
} from "../utils/partnerRegistry";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("partnerRegistry (UNESCO China Onboarding & Append-Only Chain)", () => {
  it("seeds registry with PEANYA anchor and onboarded UNESCO China node", () => {
    const initial = createInitialPartnerRegistry();
    expect(initial.length).toBe(2);

    const unescoChina = initial.find((n) => n.nodeCode === "UNESCO-CN-001");
    expect(unescoChina).toBeDefined();
    expect(unescoChina?.organizationName).toContain("UNESCO China");
    expect(unescoChina?.countryCode).toBe("CN");
    expect(unescoChina?.status).toBe("ONBOARDED_LOCAL_LEDGER");
    expect(unescoChina?.b24Stamp.length).toBeGreaterThan(0);

    const verification = verifyPartnerChain(initial);
    expect(verification.valid).toBe(true);
    expect(verification.checkedCount).toBe(2);
  });

  it("appends new partner nodes without erasing UNESCO China (ADD_MORE_NEVER_ERASE)", async () => {
    const initial = createInitialPartnerRegistry();
    const updated = await appendPartnerNode(initial, {
      nodeCode: "UNESCO-TH-002",
      organizationName: "UNESCO Bangkok Office",
      thaiLabel: "สำนักงานยูเนสโก กรุงเทพฯ",
      countryCode: "TH",
      category: "UNESCO_NODE",
      scopeSummary: "Regional education & cultural heritage telemetry node.",
      nowMs: 1796200000000,
    });

    expect(updated.length).toBe(3);
    expect(updated[1].nodeCode).toBe("UNESCO-CN-001");
    expect(updated[2].nodeCode).toBe("UNESCO-TH-002");
    expect(updated[2].prevHash).toBe(updated[1].recordHash);

    const verification = verifyPartnerChain(updated);
    expect(verification.valid).toBe(true);
    expect(verification.checkedCount).toBe(3);
  });

  it("rejects duplicate node codes to preserve append-only uniqueness", async () => {
    const initial = createInitialPartnerRegistry();
    await expect(
      appendPartnerNode(initial, {
        nodeCode: "UNESCO-CN-001",
        organizationName: "Duplicate UNESCO China",
        thaiLabel: "ซ้ำ",
        countryCode: "CN",
        category: "UNESCO_NODE",
        scopeSummary: "Duplicate test",
      })
    ).rejects.toThrow(/already exists/i);
  });

  it("detects chain tampering if a record is modified after onboarding", () => {
    const initial = createInitialPartnerRegistry();
    const tampered = initial.map((n) =>
      n.nodeCode === "UNESCO-CN-001" ? { ...n, countryCode: "XX" } : n
    );
    const verification = verifyPartnerChain(tampered);
    expect(verification.valid).toBe(false);
    expect(verification.brokenAtSeq).toBe(2);
  });

  it("ensures UNESCO China is idempotently appended when upgrading older registries", () => {
    const anchorOnly = [createInitialPartnerRegistry()[0]];
    const upgraded = ensureUnescoChinaPresent(anchorOnly);
    expect(upgraded.length).toBe(2);
    expect(upgraded[1].nodeCode).toBe("UNESCO-CN-001");
    expect(verifyPartnerChain(upgraded).valid).toBe(true);
  });

  it("encodes valid S.E.33 STATE_SYNC frames and receipts for UNESCO China", () => {
    const unescoChina = createInitialPartnerRegistry()[1];
    const frame = buildPartnerSe33Frame(unescoChina, 9001n);
    expect(frame.isValid).toBe(true);
    expect(frame.sourceNode).toBe("UNESCO-CN-001");
    expect(frame.header.sequenceId).toBe(9001n);
    expect(frame.payloadText).toContain("UNESCO-CN-001");

    const receipt = buildPartnerReceiptText(unescoChina);
    expect(receipt).toContain("UNESCO-CN-001");
    expect(receipt).toContain("ADD_MORE_NEVER_ERASE");

    const md = generateMasterExportMarkdown({
      activeMainTab: "partners",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 180,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.95,
      partnerNodes: createInitialPartnerRegistry(),
      exportedAt: "2026-12-02T08:53:51.000Z",
    });
    expect(md).toContain("[5. INSTITUTIONAL PARTNER REGISTRY]");
    expect(md).toContain("UNESCO-CN-001");
  });
});
