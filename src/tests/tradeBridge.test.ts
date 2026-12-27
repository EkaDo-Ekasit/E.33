import { describe, expect, it } from "vitest";
import {
  appendTradeOrder,
  buildTradeSe33Frame,
  computeTradeCorridorMetrics,
  convertTradeAmounts,
  createInitialTradeLedger,
  verifyTradeChain,
} from "../utils/tradeBridge";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("tradeBridge (TH-CN Trade Corridor & Append-Only Ledger)", () => {
  it("seeds initial TH-CN trade orders between PEANYA and UNESCO China with valid chain", () => {
    const ledger = createInitialTradeLedger();
    expect(ledger.length).toBe(2);
    expect(ledger[0].exporterNode).toBe("PEANYA-ANCHOR-00");
    expect(ledger[0].importerNode).toBe("UNESCO-CN-001");
    expect(ledger[1].exporterNode).toBe("UNESCO-CN-001");
    expect(ledger[1].importerNode).toBe("PEANYA-ANCHOR-00");

    const check = verifyTradeChain(ledger);
    expect(check.valid).toBe(true);
    expect(check.checkedCount).toBe(2);
  });

  it("converts simulated THB/CNY/USD amounts deterministically", () => {
    const fx = convertTradeAmounts(10000, "CNY");
    expect(fx.cnyEquivalent).toBe(10000);
    expect(fx.thbEquivalent).toBe(48500);
  });

  it("appends new trade orders with Wisdom Gate hold support and preserves chain", async () => {
    const initial = createInitialTradeLedger();
    const updated = await appendTradeOrder(initial, {
      exporterNode: "PEANYA-ANCHOR-00",
      importerNode: "UNESCO-CN-001",
      coordinatorCode: "OP-MID-CNTH-001",
      category: "AGRI_COMMODITY",
      incoterm: "DDP",
      itemDescription: "Sustainable Botanical Archive Samples",
      quantity: 20,
      unitPrice: 1500,
      currency: "USD",
      complianceCleared: false,
      nowMs: 1796250000000,
    });

    expect(updated.length).toBe(3);
    expect(updated[2].tradeCode).toBe("TRD-CNTH-0003");
    expect(updated[2].totalAmount).toBe(30000);
    expect(updated[2].complianceStatus).toBe("HOLD_WISDOM_GATE");
    expect(verifyTradeChain(updated).valid).toBe(true);

    const metrics = computeTradeCorridorMetrics(updated);
    expect(metrics.clearedCount).toBe(2);
    expect(metrics.holdCount).toBe(1);
    expect(metrics.totalThb).toBeGreaterThan(1000000);
  });

  it("rejects orders with identical exporter and importer nodes", async () => {
    const initial = createInitialTradeLedger();
    await expect(
      appendTradeOrder(initial, {
        exporterNode: "UNESCO-CN-001",
        importerNode: "UNESCO-CN-001",
        coordinatorCode: "OP-MID-CNTH-001",
        category: "CULTURAL_EXCHANGE",
        incoterm: "CIF",
        itemDescription: "Self-loop test",
        quantity: 1,
        unitPrice: 100,
        currency: "THB",
        complianceCleared: true,
      })
    ).rejects.toThrow(/distinct/i);
  });

  it("emits valid S.E.33 STATE_SYNC frames and exports trade ledger in consolidated Markdown", () => {
    const ledger = createInitialTradeLedger();
    const frame = buildTradeSe33Frame(ledger[0], 9901n);
    expect(frame.isValid).toBe(true);
    expect(frame.sourceNode).toBe("TRD-CNTH-0001");
    expect(frame.payloadText).toContain("TH_CN_TRADE_LEDGER_SYNC");

    const md = generateMasterExportMarkdown({
      activeMainTab: "trade",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 185,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.95,
      tradeLedger: ledger,
      exportedAt: "2026-12-02T09:09:09.000Z",
    });

    expect(md).toContain("[8. TH-CN TRADE BRIDGE LEDGER (SIMULATED)]");
    expect(md).toContain("TRD-CNTH-0001");
  });
});
