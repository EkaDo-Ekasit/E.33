import { PayloadType, SE33FrameData } from "../types/se33";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";
import { fnv1a64Hex } from "./exportHelper";
import { encodeBase24 } from "./khandhaLoop";
import { computePartnerSha256 } from "./partnerRegistry";

export const TRADE_BRIDGE_STORAGE_KEY = "ekadonis_trade_bridge_v1";

export type TradeCurrency = "THB" | "CNY" | "USD";
export type TradeIncoterm = "FOB" | "CIF" | "DDP" | "EXW";
export type TradeCategory =
  | "CULTURAL_EXCHANGE"
  | "BIO_RESEARCH_EQUIP"
  | "AGRI_COMMODITY"
  | "DIGITAL_LICENSE";
export type TradeComplianceStatus = "CLEARED_SIM_LEDGER" | "HOLD_WISDOM_GATE";

export interface TradeTransactionRecord {
  id: string;
  seq: number;
  tradeCode: string;
  exporterNode: string;
  importerNode: string;
  coordinatorCode: string;
  category: TradeCategory;
  incoterm: TradeIncoterm;
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  currency: TradeCurrency;
  totalAmount: number;
  thbEquivalent: number;
  cnyEquivalent: number;
  complianceStatus: TradeComplianceStatus;
  epistemicGuard: string;
  createdAtIso: string;
  b24Stamp: string;
  fnv1a64Digest: string;
  sha256Digest: string;
  prevHash: string;
  recordHash: string;
}

export interface CreateTradeOrderInput {
  tradeCode?: string;
  exporterNode: string;
  importerNode: string;
  coordinatorCode: string;
  category: TradeCategory;
  incoterm: TradeIncoterm;
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  currency: TradeCurrency;
  complianceCleared: boolean;
  nowMs?: number;
}

export const TRADE_GENESIS_HASH = "0".repeat(64);

/**
 * Deterministic reference simulation FX rates (SIM_ONLY — not a live market quote).
 */
export const SIM_FX_TO_THB: Record<TradeCurrency, number> = {
  THB: 1.0,
  CNY: 4.85,
  USD: 34.5,
};

export function convertTradeAmounts(
  totalAmount: number,
  currency: TradeCurrency
): { thbEquivalent: number; cnyEquivalent: number } {
  const safeTotal = Number.isFinite(totalAmount) && totalAmount > 0 ? totalAmount : 0;
  const thb = Math.round(safeTotal * SIM_FX_TO_THB[currency] * 100) / 100;
  const cny = Math.round((thb / SIM_FX_TO_THB.CNY) * 100) / 100;
  return { thbEquivalent: thb, cnyEquivalent: cny };
}

function buildCanonicalTradeString(
  seq: number,
  tradeCode: string,
  exporterNode: string,
  importerNode: string,
  coordinatorCode: string,
  totalAmount: number,
  currency: TradeCurrency,
  complianceStatus: TradeComplianceStatus,
  createdAtIso: string,
  prevHash: string
): string {
  return [
    `SEQ=${seq}`,
    `CODE=${tradeCode}`,
    `EXP=${exporterNode}`,
    `IMP=${importerNode}`,
    `COORD=${coordinatorCode}`,
    `AMT=${totalAmount.toFixed(2)}`,
    `CCY=${currency}`,
    `STATUS=${complianceStatus}`,
    `AT=${createdAtIso}`,
    `PREV=${prevHash}`,
    "RULE=ADD_MORE_NEVER_ERASE|SIM=TRUE|NO_FAKE_BTC",
  ].join("|");
}

function syncTradeDigest(
  seq: number,
  tradeCode: string,
  exporterNode: string,
  importerNode: string,
  coordinatorCode: string,
  totalAmount: number,
  currency: TradeCurrency,
  complianceStatus: TradeComplianceStatus,
  createdAtIso: string,
  prevHash: string
): { fnv1a64Digest: string; syncRecordHash: string } {
  const canonical = buildCanonicalTradeString(
    seq,
    tradeCode,
    exporterNode,
    importerNode,
    coordinatorCode,
    totalAmount,
    currency,
    complianceStatus,
    createdAtIso,
    prevHash
  );
  const fnv1a64Digest = fnv1a64Hex(canonical);
  const syncRecordHash = [0, 1, 2, 3]
    .map((round) => fnv1a64Hex(`TRADE_CHAIN_${round}|${canonical}|${fnv1a64Digest}`))
    .join("");
  return { fnv1a64Digest, syncRecordHash };
}

export function createInitialTradeLedger(): TradeTransactionRecord[] {
  const t1 = "2026-12-02T09:08:00.000Z";
  const b24_1 = encodeBase24(Math.floor(Date.parse(t1) / 1000));
  const amt1 = 485000;
  const fx1 = convertTradeAmounts(amt1, "THB");
  const d1 = syncTradeDigest(
    1,
    "TRD-CNTH-0001",
    "PEANYA-ANCHOR-00",
    "UNESCO-CN-001",
    "OP-MID-CNTH-001",
    amt1,
    "THB",
    "CLEARED_SIM_LEDGER",
    t1,
    TRADE_GENESIS_HASH
  );

  const rec1: TradeTransactionRecord = {
    id: "trade-seq-0001",
    seq: 1,
    tradeCode: "TRD-CNTH-0001",
    exporterNode: "PEANYA-ANCHOR-00",
    importerNode: "UNESCO-CN-001",
    coordinatorCode: "OP-MID-CNTH-001",
    category: "CULTURAL_EXCHANGE",
    incoterm: "CIF",
    itemDescription:
      "TH–CN Bilingual Heritage Telemetry Kit & Open Archive Documentation Package",
    quantity: 10,
    unitPrice: 48500,
    currency: "THB",
    totalAmount: amt1,
    thbEquivalent: fx1.thbEquivalent,
    cnyEquivalent: fx1.cnyEquivalent,
    complianceStatus: "CLEARED_SIM_LEDGER",
    epistemicGuard:
      "SIM=TRUE | SIMULATED_SETTLEMENT_ONLY | NO_REAL_BANKING_OR_CUSTOMS | PII_ZERO_STORE=true",
    createdAtIso: t1,
    b24Stamp: b24_1,
    fnv1a64Digest: d1.fnv1a64Digest,
    sha256Digest: d1.syncRecordHash,
    prevHash: TRADE_GENESIS_HASH,
    recordHash: d1.syncRecordHash,
  };

  const t2 = "2026-12-02T09:09:09.000Z";
  const b24_2 = encodeBase24(Math.floor(Date.parse(t2) / 1000));
  const amt2 = 120000;
  const fx2 = convertTradeAmounts(amt2, "CNY");
  const d2 = syncTradeDigest(
    2,
    "TRD-CNTH-0002",
    "UNESCO-CN-001",
    "PEANYA-ANCHOR-00",
    "OP-MID-CNTH-002",
    amt2,
    "CNY",
    "CLEARED_SIM_LEDGER",
    t2,
    rec1.recordHash
  );

  const rec2: TradeTransactionRecord = {
    id: "trade-seq-0002",
    seq: 2,
    tradeCode: "TRD-CNTH-0002",
    exporterNode: "UNESCO-CN-001",
    importerNode: "PEANYA-ANCHOR-00",
    coordinatorCode: "OP-MID-CNTH-002",
    category: "BIO_RESEARCH_EQUIP",
    incoterm: "FOB",
    itemDescription:
      "Non-Clinical Optical Calibration Reference Set & Educational Lab Nodes",
    quantity: 4,
    unitPrice: 30000,
    currency: "CNY",
    totalAmount: amt2,
    thbEquivalent: fx2.thbEquivalent,
    cnyEquivalent: fx2.cnyEquivalent,
    complianceStatus: "CLEARED_SIM_LEDGER",
    epistemicGuard:
      "SIM=TRUE | SIMULATED_SETTLEMENT_ONLY | NO_REAL_BANKING_OR_CUSTOMS | PII_ZERO_STORE=true",
    createdAtIso: t2,
    b24Stamp: b24_2,
    fnv1a64Digest: d2.fnv1a64Digest,
    sha256Digest: d2.syncRecordHash,
    prevHash: rec1.recordHash,
    recordHash: d2.syncRecordHash,
  };

  return [rec1, rec2];
}

export async function appendTradeOrder(
  existing: TradeTransactionRecord[],
  input: CreateTradeOrderInput
): Promise<TradeTransactionRecord[]> {
  const exporterNode = input.exporterNode.trim();
  const importerNode = input.importerNode.trim();
  const coordinatorCode = input.coordinatorCode.trim();
  const itemDescription = input.itemDescription.trim();

  if (!exporterNode || !importerNode) {
    throw new Error("Exporter and importer nodes are required");
  }
  if (exporterNode === importerNode) {
    throw new Error("Exporter and importer nodes must be distinct");
  }
  if (!coordinatorCode) {
    throw new Error("Bilingual coordinator code is required");
  }
  if (!itemDescription) {
    throw new Error("Trade item description is required");
  }
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new Error("Quantity must be greater than zero");
  }
  if (!Number.isFinite(input.unitPrice) || input.unitPrice <= 0) {
    throw new Error("Unit price must be greater than zero");
  }

  const last = existing[existing.length - 1];
  const nextSeq = last ? last.seq + 1 : 1;
  const prevHash = last ? last.recordHash : TRADE_GENESIS_HASH;
  const tradeCode =
    input.tradeCode?.trim().toUpperCase() ||
    `TRD-CNTH-${String(nextSeq).padStart(4, "0")}`;

  if (existing.some((r) => r.tradeCode.toUpperCase() === tradeCode)) {
    throw new Error(`Trade code ${tradeCode} already exists (ADD_MORE_NEVER_ERASE)`);
  }

  const nowMs = input.nowMs ?? Date.now();
  const createdAtIso = new Date(nowMs).toISOString();
  const b24Stamp = encodeBase24(Math.floor(nowMs / 1000));
  const totalAmount = Math.round(input.quantity * input.unitPrice * 100) / 100;
  const { thbEquivalent, cnyEquivalent } = convertTradeAmounts(
    totalAmount,
    input.currency
  );
  const complianceStatus: TradeComplianceStatus = input.complianceCleared
    ? "CLEARED_SIM_LEDGER"
    : "HOLD_WISDOM_GATE";

  const canonical = buildCanonicalTradeString(
    nextSeq,
    tradeCode,
    exporterNode,
    importerNode,
    coordinatorCode,
    totalAmount,
    input.currency,
    complianceStatus,
    createdAtIso,
    prevHash
  );
  const sha256Digest = await computePartnerSha256(canonical);
  const sync = syncTradeDigest(
    nextSeq,
    tradeCode,
    exporterNode,
    importerNode,
    coordinatorCode,
    totalAmount,
    input.currency,
    complianceStatus,
    createdAtIso,
    prevHash
  );

  const nextRecord: TradeTransactionRecord = {
    id: `trade-seq-${String(nextSeq).padStart(4, "0")}`,
    seq: nextSeq,
    tradeCode,
    exporterNode,
    importerNode,
    coordinatorCode,
    category: input.category,
    incoterm: input.incoterm,
    itemDescription,
    quantity: input.quantity,
    unitPrice: input.unitPrice,
    currency: input.currency,
    totalAmount,
    thbEquivalent,
    cnyEquivalent,
    complianceStatus,
    epistemicGuard:
      "SIM=TRUE | SIMULATED_SETTLEMENT_ONLY | NO_REAL_BANKING_OR_CUSTOMS | PII_ZERO_STORE=true",
    createdAtIso,
    b24Stamp,
    fnv1a64Digest: sync.fnv1a64Digest,
    sha256Digest,
    prevHash,
    recordHash: sync.syncRecordHash,
  };

  const next = [...existing, nextRecord];
  saveTradeLedger(next);
  return next;
}

export function verifyTradeChain(records: TradeTransactionRecord[]): {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string;
} {
  if (records.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtSeq: null,
      reason: "Trade ledger empty",
    };
  }
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    if (rec.seq !== i + 1) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: rec.seq,
        reason: `Sequence gap at index ${i}: expected SEQ=${i + 1}, got SEQ=${rec.seq}`,
      };
    }
    const expectedPrev = i === 0 ? TRADE_GENESIS_HASH : records[i - 1].recordHash;
    if (rec.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: rec.seq,
        reason: `Previous hash mismatch at SEQ=${rec.seq}`,
      };
    }
    const recomputed = syncTradeDigest(
      rec.seq,
      rec.tradeCode,
      rec.exporterNode,
      rec.importerNode,
      rec.coordinatorCode,
      rec.totalAmount,
      rec.currency,
      rec.complianceStatus,
      rec.createdAtIso,
      rec.prevHash
    );
    if (
      rec.fnv1a64Digest !== recomputed.fnv1a64Digest ||
      rec.recordHash !== recomputed.syncRecordHash
    ) {
      return {
        valid: false,
        checkedCount: i,
        brokenAtSeq: rec.seq,
        reason: `Digest mismatch at SEQ=${rec.seq} (${rec.tradeCode})`,
      };
    }
  }
  return {
    valid: true,
    checkedCount: records.length,
    brokenAtSeq: null,
    reason: `All ${records.length} TH–CN trade records verified (ADD_MORE_NEVER_ERASE).`,
  };
}

export function computeTradeCorridorMetrics(records: TradeTransactionRecord[]): {
  totalThb: number;
  totalCny: number;
  clearedCount: number;
  holdCount: number;
} {
  return records.reduce(
    (acc, r) => ({
      totalThb: Math.round((acc.totalThb + r.thbEquivalent) * 100) / 100,
      totalCny: Math.round((acc.totalCny + r.cnyEquivalent) * 100) / 100,
      clearedCount:
        acc.clearedCount + (r.complianceStatus === "CLEARED_SIM_LEDGER" ? 1 : 0),
      holdCount:
        acc.holdCount + (r.complianceStatus === "HOLD_WISDOM_GATE" ? 1 : 0),
    }),
    { totalThb: 0, totalCny: 0, clearedCount: 0, holdCount: 0 }
  );
}

export function loadTradeLedger(): TradeTransactionRecord[] {
  try {
    if (typeof localStorage === "undefined") {
      return createInitialTradeLedger();
    }
    const raw = localStorage.getItem(TRADE_BRIDGE_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialTradeLedger();
      localStorage.setItem(TRADE_BRIDGE_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const initial = createInitialTradeLedger();
      localStorage.setItem(TRADE_BRIDGE_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return parsed as TradeTransactionRecord[];
  } catch {
    return createInitialTradeLedger();
  }
}

export function saveTradeLedger(records: TradeTransactionRecord[]): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(TRADE_BRIDGE_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota issues
  }
}

export function buildTradeSe33Frame(
  rec: TradeTransactionRecord,
  sequenceId: bigint
): SE33FrameData {
  const payloadObj = {
    event: "TH_CN_TRADE_LEDGER_SYNC",
    trade_code: rec.tradeCode,
    exporter: rec.exporterNode,
    importer: rec.importerNode,
    coordinator: rec.coordinatorCode,
    incoterm: rec.incoterm,
    amount: rec.totalAmount,
    currency: rec.currency,
    thb_eq: rec.thbEquivalent,
    cny_eq: rec.cnyEquivalent,
    status: rec.complianceStatus,
    sim: true,
  };
  const payload = new TextEncoder().encode(JSON.stringify(payloadObj));
  const rawBuffer = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload,
  });
  return decodeSE33Frame(rawBuffer, rec.tradeCode);
}
