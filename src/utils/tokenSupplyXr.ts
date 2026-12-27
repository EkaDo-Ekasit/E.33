import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// [NS-TC-000001 / MODULE 39 — TokenSupplyXR MINT & BURN AUTHORIZATION ENGINE]
// SYMBOL=XR | MAX_SUPPLY=1,000,000,000 | DECIMALS=6 | MAX_MINT=50,000,000
// APPEND_ONLY_EVENT_LOG | DUPLICATE_BURN_GUARD=ENABLED | SHA-256 TX_HASH
// ============================================================================

export const TOKEN_SUPPLY_XR_STORAGE_KEY =
  "ekadonis_ns_tc_000001_token_supply_xr_v1";

export enum RiskLevel {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  CRITICAL = "critical",
}

export const ALLOWED_BURN_REASONS = [
  "redemption",
  "penalty",
  "expiration",
  "compliance",
  "user_request",
  "liquidity_removal",
  "buyback",
] as const;

export type BurnReason = (typeof ALLOWED_BURN_REASONS)[number];

export interface TokenPolicy {
  symbol: string;
  name: string;
  maxSupply: number;
  decimals: number;
  minMintAmount: number;
  maxMintAmount: number;
  allowedBurnReasons: ReadonlyArray<string>;
  requireOriginEvent: boolean;
  riskApprovalThreshold: Record<RiskLevel, boolean>;
}

export const DEFAULT_XR_POLICY: TokenPolicy = {
  symbol: "XR",
  name: "XR Token",
  maxSupply: 1_000_000_000,
  decimals: 6,
  minMintAmount: 1,
  maxMintAmount: 50_000_000,
  allowedBurnReasons: [...ALLOWED_BURN_REASONS],
  requireOriginEvent: true,
  riskApprovalThreshold: {
    [RiskLevel.LOW]: true,
    [RiskLevel.MEDIUM]: true,
    [RiskLevel.HIGH]: false,
    [RiskLevel.CRITICAL]: false,
  },
};

export interface OriginEvent {
  eventId: string;
  source: string;
  timestamp: number;
  dataHash: string;
  verified: boolean;
}

export interface MintRequest {
  requestId: string;
  amount: number;
  recipient: string;
  originEvent: OriginEvent | null;
  riskLevel: RiskLevel;
  approved: boolean;
}

export interface MintEventRecord {
  requestId: string;
  amount: number;
  recipient: string;
  txHash: string;
  timestamp: number;
}

export interface BurnEventRecord {
  requestId: string;
  holder: string;
  amount: number;
  reason: string;
  txHash: string;
  timestamp: number;
  newTotalSupply: number;
}

export interface TokenEventLogEntry {
  timestamp: number;
  type: string;
  token: string;
  details: Record<string, unknown>;
}

export interface TokenSupplyInfo {
  token: string;
  name: string;
  totalSupply: number;
  maxSupply: number;
  circulatingSupply: number;
  remainingMintable: number;
  holders: number;
  decimals: number;
  mintEvents: number;
  burnEvents: number;
}

export type MintAuthorizationResult =
  | {
      success: true;
      token: string;
      txHash: string;
      minted: number;
      newTotalSupply: number;
      recipientBalance: number;
    }
  | {
      success: false;
      error: string;
    };

export type BurnAuthorizationResult =
  | {
      success: true;
      token: string;
      txHash: string;
      burned: number;
      newTotalSupply: number;
      holderRemaining: number;
    }
  | {
      success: false;
      error: string;
    };

export class TokenSupplyXR {
  public policy: TokenPolicy;
  public symbol: string;
  public totalSupply: number;
  public balances: Record<string, number> = {};
  public mintEvents: MintEventRecord[] = [];
  public burnEvents: BurnEventRecord[] = [];
  public processedBurnIds: Set<string> = new Set();
  public pendingMints: Map<string, MintRequest> = new Map();
  public eventLog: TokenEventLogEntry[] = [];
  private seqCounter = 0;

  constructor(policy: TokenPolicy = DEFAULT_XR_POLICY, initialSupply: number = 0) {
    this.policy = {
      ...policy,
      allowedBurnReasons: [...policy.allowedBurnReasons],
      riskApprovalThreshold: { ...policy.riskApprovalThreshold },
    };
    this.symbol = this.policy.symbol;
    this.totalSupply = initialSupply;
  }

  private nextId(prefix: string): string {
    this.seqCounter += 1;
    return `${prefix}-${this.seqCounter.toString().padStart(4, "0")}`;
  }

  private hash(data: string): string {
    return sha256Hex(data);
  }

  private log(eventType: string, details: Record<string, unknown>): TokenEventLogEntry {
    const entry: TokenEventLogEntry = {
      timestamp: Date.now(),
      type: eventType,
      token: this.symbol,
      details,
    };
    this.eventLog.push(entry);
    return entry;
  }

  public createMintRequest(
    amount: number,
    recipient: string,
    originEvent: OriginEvent | null = null,
    riskLevel: RiskLevel = RiskLevel.LOW
  ): MintRequest {
    const req: MintRequest = {
      requestId: this.nextId("mint-req"),
      amount,
      recipient: recipient.trim(),
      originEvent,
      riskLevel,
      approved: false,
    };
    this.pendingMints.set(req.requestId, req);
    return req;
  }

  public authorizeMint(
    requestId: string,
    forceApprove: boolean = false
  ): MintAuthorizationResult {
    const req = this.pendingMints.get(requestId);
    if (!req) {
      return { success: false, error: "Mint request not found" };
    }

    // 1. Origin Event check
    if (this.policy.requireOriginEvent) {
      if (!req.originEvent || !req.originEvent.verified) {
        return { success: false, error: "Origin event missing or not verified" };
      }
    }

    // 2. Token Policy bounds check
    if (
      !Number.isInteger(req.amount) ||
      req.amount < this.policy.minMintAmount ||
      req.amount > this.policy.maxMintAmount
    ) {
      return { success: false, error: "Amount outside Token Policy limits" };
    }

    if (!req.recipient) {
      return { success: false, error: "Recipient address is required" };
    }

    // 3. Supply Cap check
    if (this.totalSupply + req.amount > this.policy.maxSupply) {
      return {
        success: false,
        error: `Exceeds XR Supply Cap (${(this.totalSupply + req.amount).toLocaleString("en-US")} > ${this.policy.maxSupply.toLocaleString("en-US")})`,
      };
    }

    // 4. Risk Level check
    const autoAllowed = this.policy.riskApprovalThreshold[req.riskLevel] ?? false;
    if (!forceApprove && !autoAllowed) {
      return {
        success: false,
        error: `Risk level '${req.riskLevel}' requires additional approval`,
      };
    }

    // 5. Log before executing
    this.log("MINT_AUTHORIZED", {
      requestId: req.requestId,
      amount: req.amount,
      recipient: req.recipient,
      riskLevel: req.riskLevel,
      forceApprove,
    });

    // Execute
    this.totalSupply += req.amount;
    this.balances[req.recipient] = (this.balances[req.recipient] ?? 0) + req.amount;
    const now = Date.now();
    const txHash = this.hash(`XR:mint:${req.requestId}:${this.mintEvents.length}:${now}`);

    this.mintEvents.push({
      requestId: req.requestId,
      amount: req.amount,
      recipient: req.recipient,
      txHash,
      timestamp: now,
    });
    this.pendingMints.delete(requestId);

    return {
      success: true,
      token: this.symbol,
      txHash,
      minted: req.amount,
      newTotalSupply: this.totalSupply,
      recipientBalance: this.balances[req.recipient],
    };
  }

  public authorizeBurn(
    holder: string,
    amount: number,
    reason: string,
    requestId?: string
  ): BurnAuthorizationResult {
    const cleanHolder = holder.trim();
    const burnId = requestId?.trim() || this.nextId("burn-req");

    // 3. Duplicate burn guard
    if (this.processedBurnIds.has(burnId)) {
      return { success: false, error: "Duplicate burn request" };
    }

    // 1. Holder & amount checks
    const balance = this.balances[cleanHolder] ?? 0;
    if (!Number.isInteger(amount) || amount <= 0) {
      return { success: false, error: "Burn amount must be positive" };
    }
    if (balance < amount) {
      return {
        success: false,
        error: `Insufficient balance (has ${balance.toLocaleString("en-US")})`,
      };
    }

    // 2. Allowed burn reason check
    if (!this.policy.allowedBurnReasons.includes(reason)) {
      return {
        success: false,
        error: `Invalid burn reason. Allowed: ${[...this.policy.allowedBurnReasons].sort().join(", ")}`,
      };
    }

    // Execute
    const nextBalance = balance - amount;
    if (nextBalance === 0) {
      delete this.balances[cleanHolder];
    } else {
      this.balances[cleanHolder] = nextBalance;
    }
    this.totalSupply -= amount;

    const now = Date.now();
    const txHash = this.hash(
      `XR:burn:${burnId}:${cleanHolder}:${amount}:${this.burnEvents.length}:${now}`
    );

    const record: BurnEventRecord = {
      requestId: burnId,
      holder: cleanHolder,
      amount,
      reason,
      txHash,
      timestamp: now,
      newTotalSupply: this.totalSupply,
    };
    this.burnEvents.push(record);
    this.processedBurnIds.add(burnId);
    this.log("BURN_COMPLETED", { ...record });

    return {
      success: true,
      token: this.symbol,
      txHash,
      burned: amount,
      newTotalSupply: this.totalSupply,
      holderRemaining: this.balances[cleanHolder] ?? 0,
    };
  }

  public getSupplyInfo(): TokenSupplyInfo {
    return {
      token: this.symbol,
      name: this.policy.name,
      totalSupply: this.totalSupply,
      maxSupply: this.policy.maxSupply,
      circulatingSupply: this.totalSupply,
      remainingMintable: this.policy.maxSupply - this.totalSupply,
      holders: Object.keys(this.balances).length,
      decimals: this.policy.decimals,
      mintEvents: this.mintEvents.length,
      burnEvents: this.burnEvents.length,
    };
  }

  public getBalance(address: string): number {
    return this.balances[address] ?? 0;
  }

  public snapshot(): TokenSupplyXRSnapshot {
    return {
      totalSupply: this.totalSupply,
      balances: { ...this.balances },
      mintEvents: [...this.mintEvents],
      burnEvents: [...this.burnEvents],
      processedBurnIds: Array.from(this.processedBurnIds),
      pendingMints: Array.from(this.pendingMints.values()),
      eventLog: [...this.eventLog],
      supplyInfo: this.getSupplyInfo(),
    };
  }
}

export interface TokenSupplyXRSnapshot {
  totalSupply: number;
  balances: Record<string, number>;
  mintEvents: MintEventRecord[];
  burnEvents: BurnEventRecord[];
  processedBurnIds: string[];
  pendingMints: MintRequest[];
  eventLog: TokenEventLogEntry[];
  supplyInfo: TokenSupplyInfo;
}

export function createReferenceXrEngine(): {
  engine: TokenSupplyXR;
  mintResult: MintAuthorizationResult;
  burnResult: BurnAuthorizationResult;
} {
  const engine = new TokenSupplyXR();
  const origin: OriginEvent = {
    eventId: "xr-origin-001",
    source: "treasury_oracle",
    timestamp: Date.now(),
    dataHash: "a1b2c3d4",
    verified: true,
  };
  const req = engine.createMintRequest(
    5_000_000,
    "0xTreasury",
    origin,
    RiskLevel.LOW
  );
  const mintResult = engine.authorizeMint(req.requestId);
  const burnResult = engine.authorizeBurn("0xTreasury", 1_200_000, "buyback");
  return { engine, mintResult, burnResult };
}

// ---------- Export Summary, Persistence & S.E.33 Telemetry ----------
export interface TokenSupplyXrExportSummary {
  token: string;
  name: string;
  totalSupply: number;
  maxSupply: number;
  remainingMintable: number;
  decimals: number;
  holders: number;
  mintEvents: number;
  burnEvents: number;
  eventLogCount: number;
  lastTxHash: string;
}

export function summarizeXrForExport(
  snapshot: TokenSupplyXRSnapshot
): TokenSupplyXrExportSummary {
  const lastMint = snapshot.mintEvents[snapshot.mintEvents.length - 1];
  const lastBurn = snapshot.burnEvents[snapshot.burnEvents.length - 1];
  const lastTx =
    (lastBurn?.timestamp ?? 0) >= (lastMint?.timestamp ?? 0)
      ? lastBurn?.txHash ?? lastMint?.txHash ?? "NONE"
      : lastMint?.txHash ?? "NONE";

  return {
    token: snapshot.supplyInfo.token,
    name: snapshot.supplyInfo.name,
    totalSupply: snapshot.supplyInfo.totalSupply,
    maxSupply: snapshot.supplyInfo.maxSupply,
    remainingMintable: snapshot.supplyInfo.remainingMintable,
    decimals: snapshot.supplyInfo.decimals,
    holders: snapshot.supplyInfo.holders,
    mintEvents: snapshot.supplyInfo.mintEvents,
    burnEvents: snapshot.supplyInfo.burnEvents,
    eventLogCount: snapshot.eventLog.length,
    lastTxHash: lastTx,
  };
}

export function savePersistedXrSummary(summary: TokenSupplyXrExportSummary): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(TOKEN_SUPPLY_XR_STORAGE_KEY, JSON.stringify(summary));
    }
  } catch {
    // ignore
  }
}

export function readPersistedXrExportSummary(): TokenSupplyXrExportSummary | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(TOKEN_SUPPLY_XR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TokenSupplyXrExportSummary;
    return parsed && parsed.token === "XR" ? parsed : null;
  } catch {
    return null;
  }
}

export function buildTokenSupplyXrSe33Frame(
  snapshot: TokenSupplyXRSnapshot,
  sequenceId: bigint
): SE33FrameData {
  const summary = summarizeXrForExport(snapshot);
  const payload = JSON.stringify({
    token: summary.token,
    total: summary.totalSupply,
    max: summary.maxSupply,
    holders: summary.holders,
    mints: summary.mintEvents,
    burns: summary.burnEvents,
    tx: summary.lastTxHash.slice(0, 16),
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_TOKEN_SUPPLY_XR");
}

export function runAllTokenSupplyXrSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];

  // 1. Reference Example Flow (Mint 5M -> Burn 1.2M = 3.8M)
  const ref = createReferenceXrEngine();
  const info = ref.engine.getSupplyInfo();
  checks.push({
    id: "XR_01_REFERENCE_FLOW",
    label: "Mint 5,000,000 -> Burn 1,200,000 (buyback) yields 3,800,000 XR supply",
    passed:
      ref.mintResult.success &&
      ref.burnResult.success &&
      info.totalSupply === 3_800_000 &&
      info.remainingMintable === 996_200_000 &&
      ref.engine.getBalance("0xTreasury") === 3_800_000,
    detail: `supply=${info.totalSupply.toLocaleString("en-US")}, holders=${info.holders}`,
  });

  // 2. Origin Event Verification Guard
  const xr2 = new TokenSupplyXR();
  const unverifiedOrigin: OriginEvent = {
    eventId: "xr-unverified",
    source: "oracle",
    timestamp: Date.now(),
    dataHash: "deadbeef",
    verified: false,
  };
  const rNoOrigin = xr2.createMintRequest(1000, "0xAlice", null, RiskLevel.LOW);
  const rUnverified = xr2.createMintRequest(1000, "0xAlice", unverifiedOrigin, RiskLevel.LOW);
  const resNoOrigin = xr2.authorizeMint(rNoOrigin.requestId);
  const resUnverified = xr2.authorizeMint(rUnverified.requestId);
  checks.push({
    id: "XR_02_ORIGIN_EVENT_GUARD",
    label: "Rejects mint requests missing verified origin event",
    passed: !resNoOrigin.success && !resUnverified.success,
    detail: `blockedMissing=${!resNoOrigin.success}, blockedUnverified=${!resUnverified.success}`,
  });

  // 3. Policy Mint Bounds & Max Supply Cap
  const xr3 = new TokenSupplyXR(DEFAULT_XR_POLICY, 995_000_000);
  const verifiedOrigin: OriginEvent = {
    eventId: "xr-ok",
    source: "oracle",
    timestamp: Date.now(),
    dataHash: "a1b2",
    verified: true,
  };
  const rOverMintLimit = xr3.createMintRequest(50_000_001, "0xBob", verifiedOrigin, RiskLevel.LOW);
  const rOverCap = xr3.createMintRequest(10_000_000, "0xBob", verifiedOrigin, RiskLevel.LOW);
  const resOverMint = xr3.authorizeMint(rOverMintLimit.requestId);
  const resOverCap = xr3.authorizeMint(rOverCap.requestId);
  checks.push({
    id: "XR_03_MINT_LIMIT_AND_CAP",
    label: "Rejects mint > 50,000,000 policy limit and mint exceeding 1B supply cap",
    passed: !resOverMint.success && !resOverCap.success,
    detail: `blockedLimit=${!resOverMint.success}, blockedCap=${!resOverCap.success}`,
  });

  // 4. Risk Level Threshold & forceApprove
  const xr4 = new TokenSupplyXR();
  const rHigh = xr4.createMintRequest(10_000, "0xVault", verifiedOrigin, RiskLevel.HIGH);
  const blockedHigh = xr4.authorizeMint(rHigh.requestId, false);
  const forcedHigh = xr4.authorizeMint(rHigh.requestId, true);
  checks.push({
    id: "XR_04_RISK_THRESHOLD_AND_OVERRIDE",
    label: "Blocks HIGH/CRITICAL risk without forceApprove; permits explicit override",
    passed: !blockedHigh.success && forcedHigh.success,
    detail: `blockedHigh=${!blockedHigh.success}, forcedHigh=${forcedHigh.success}`,
  });

  // 5. Burn Guard: Duplicate requestId, Invalid Reason, Insufficient Balance, Zero Cleanup
  const xr5 = new TokenSupplyXR();
  const m5 = xr5.createMintRequest(1000, "0xHolder", verifiedOrigin, RiskLevel.LOW);
  xr5.authorizeMint(m5.requestId);
  const badReason = xr5.authorizeBurn("0xHolder", 100, "arbitrary_reason", "burn-bad");
  const overBal = xr5.authorizeBurn("0xHolder", 5000, "redemption", "burn-over");
  const burnOk = xr5.authorizeBurn("0xHolder", 1000, "redemption", "burn-1");
  const dupBurn = xr5.authorizeBurn("0xHolder", 100, "redemption", "burn-1");
  checks.push({
    id: "XR_05_BURN_IDEMPOTENCY_AND_GUARDS",
    label: "Enforces burn reason, balance check, duplicate burn guard, and 0-balance cleanup",
    passed:
      !badReason.success &&
      !overBal.success &&
      burnOk.success &&
      !dupBurn.success &&
      xr5.getSupplyInfo().holders === 0,
    detail: `dupBlocked=${!dupBurn.success}, zeroCleanupHolders=${xr5.getSupplyInfo().holders}`,
  });

  // 6. S.E.33 Frame build & validation
  const frame = buildTokenSupplyXrSe33Frame(ref.engine.snapshot(), 9961n);
  checks.push({
    id: "XR_06_SE33_FRAME",
    label: "Builds valid S.E.33 frame (magic 0x33) for TokenSupplyXR state",
    passed: frame.isValid && frame.header.magic === 0x33,
    detail: `valid=${frame.isValid}, magic=0x${frame.header.magic.toString(16)}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
