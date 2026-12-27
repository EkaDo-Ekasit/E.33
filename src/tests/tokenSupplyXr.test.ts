import { describe, expect, it } from "vitest";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";
import {
  ALLOWED_BURN_REASONS,
  buildTokenSupplyXrSe33Frame,
  createReferenceXrEngine,
  DEFAULT_XR_POLICY,
  OriginEvent,
  RiskLevel,
  runAllTokenSupplyXrSelfTests,
  TokenSupplyXR,
} from "../utils/tokenSupplyXr";

describe("NS-TC-000001 / Module 39 — TokenSupplyXR Governance Engine", () => {
  it("executes reference Mint 5,000,000 and Burn 1,200,000 (buyback) yielding 3,800,000 XR", () => {
    const { engine, mintResult, burnResult } = createReferenceXrEngine();
    expect(mintResult.success).toBe(true);
    expect(burnResult.success).toBe(true);

    const info = engine.getSupplyInfo();
    expect(info.token).toBe("XR");
    expect(info.name).toBe("XR Token");
    expect(info.totalSupply).toBe(3_800_000);
    expect(info.maxSupply).toBe(1_000_000_000);
    expect(info.remainingMintable).toBe(996_200_000);
    expect(info.decimals).toBe(6);
    expect(info.holders).toBe(1);
    expect(info.mintEvents).toBe(1);
    expect(info.burnEvents).toBe(1);
    expect(engine.getBalance("0xTreasury")).toBe(3_800_000);
  });

  it("enforces OriginEvent verification, min/max mint limits, supply cap, and RiskLevel threshold", () => {
    const xr = new TokenSupplyXR(DEFAULT_XR_POLICY, 990_000_000);
    const verified: OriginEvent = {
      eventId: "orig-1",
      source: "oracle",
      timestamp: Date.now(),
      dataHash: "abc123",
      verified: true,
    };
    const unverified: OriginEvent = { ...verified, verified: false };

    const missing = xr.createMintRequest(100, "0xA", null, RiskLevel.LOW);
    expect(xr.authorizeMint(missing.requestId).success).toBe(false);

    const unv = xr.createMintRequest(100, "0xA", unverified, RiskLevel.LOW);
    expect(xr.authorizeMint(unv.requestId).success).toBe(false);

    const overMint = xr.createMintRequest(50_000_001, "0xA", verified, RiskLevel.LOW);
    expect(xr.authorizeMint(overMint.requestId).success).toBe(false);

    const overCap = xr.createMintRequest(15_000_000, "0xA", verified, RiskLevel.LOW);
    expect(xr.authorizeMint(overCap.requestId).success).toBe(false);

    const highRisk = xr.createMintRequest(1_000, "0xA", verified, RiskLevel.CRITICAL);
    expect(xr.authorizeMint(highRisk.requestId, false).success).toBe(false);
    expect(xr.authorizeMint(highRisk.requestId, true).success).toBe(true);
  });

  it("enforces burn reason allowlist, sufficient balance, duplicate burn idempotency, and 0-balance cleanup", () => {
    expect(ALLOWED_BURN_REASONS).toHaveLength(7);
    const xr = new TokenSupplyXR();
    const verified: OriginEvent = {
      eventId: "orig-2",
      source: "oracle",
      timestamp: Date.now(),
      dataHash: "def456",
      verified: true,
    };
    const m = xr.createMintRequest(5_000, "0xHolder", verified, RiskLevel.MEDIUM);
    expect(xr.authorizeMint(m.requestId).success).toBe(true);

    expect(xr.authorizeBurn("0xHolder", 0, "redemption").success).toBe(false);
    expect(xr.authorizeBurn("0xHolder", 6_000, "redemption").success).toBe(false);
    expect(xr.authorizeBurn("0xHolder", 500, "not_allowed").success).toBe(false);

    const ok = xr.authorizeBurn("0xHolder", 5_000, "compliance", "burn-idem-1");
    expect(ok.success).toBe(true);
    expect(xr.getBalance("0xHolder")).toBe(0);
    expect(xr.getSupplyInfo().holders).toBe(0);

    const dup = xr.authorizeBurn("0xHolder", 100, "compliance", "burn-idem-1");
    expect(dup.success).toBe(false);
  });

  it("emits valid S.E.33 frame, renders Master Export Section 35 + Scope Notice, and passes 6/6 self-tests", () => {
    const ref = createReferenceXrEngine();
    const frame = buildTokenSupplyXrSe33Frame(ref.engine.snapshot(), 9962n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    const md = generateMasterExportMarkdown({
      activeMainTab: "token_supply_xr",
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
    expect(md).toContain("[35. NS-TC-000001 TokenSupplyXR — MINT & BURN GOVERNANCE]");
    expect(md).toContain("SCOPE NOTICE]");
    expect(md).toContain(":: STATE: S_26 CONSOLIDATION LOCKED ::");

    expect(runAllTokenSupplyXrSelfTests().allPassed).toBe(true);
  });
});
