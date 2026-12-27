import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Calculator,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Unlock,
  Download,
  Upload,
  Plus,
  Trash2,
  ArrowRight,
  FlaskConical,
  Link2,
  FileCheck2,
} from "lucide-react";
import { toast } from "sonner";

type AstNode =
  | { type: "num"; value: number }
  | { type: "bin"; op: "+" | "-" | "*" | "/"; left: AstNode; right: AstNode };

interface ChainRecord {
  id: string;
  expr: string;
  result: number;
  domain: "OPTICAL_OD" | "CALC";
  provenance: "USER_PROVIDED" | "SYSTEM_DERIVED";
  verification: "USER_PROVIDED" | "VERIFIED";
  ts: string;
  prevHash: string;
  recordHash: string;
}

interface AuditEntry {
  auditId: string;
  recordId: string;
  recordHash: string;
  evidence: string;
  ts: string;
  prevAudit: string;
  auditHash: string;
}

const FROZEN_PROTOCOL_CONFIG = Object.freeze({
  module: "PEANYA_OPTICAL_OD_DUAL_TRUST",
  equilibrium: 1.21,
  goldenRatio: 1.618,
  lambdaMicron: 11.61,
  rule: "USER_PROVIDED_NOT_EQUAL_VERIFIED",
});

const OD_REGEX = /^OD\(\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*\/\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*\)$/;

function roundClean(num: number): number {
  return Math.round((num + Number.EPSILON) * 1e6) / 1e6;
}

async function computeSha256(text: string): Promise<string> {
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ("00000000" + (h >>> 0).toString(16)).slice(-8);
}

// Safe recursive-descent arithmetic tokenizer + parser (zero eval)
function tokenizeExpr(expr: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ("+-*/()".includes(ch)) {
      // Handle unary minus at start or after operator / '('
      if (
        ch === "-" &&
        (tokens.length === 0 || "+-*/(".includes(tokens[tokens.length - 1]))
      ) {
        let num = "-";
        i++;
        while (i < expr.length && /[\d.]/.test(expr[i])) {
          num += expr[i++];
        }
        if (num === "-") throw new Error("SYNTAX_ERROR");
        tokens.push(num);
        continue;
      }
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[\d.]/.test(ch)) {
      let num = "";
      while (i < expr.length && /[\d.]/.test(expr[i])) {
        num += expr[i++];
      }
      if (Number.isNaN(Number(num))) throw new Error("SYNTAX_ERROR");
      tokens.push(num);
      continue;
    }
    throw new Error("SYNTAX_ERROR");
  }
  return tokens;
}

function parseTokens(tokens: string[]): AstNode {
  let pos = 0;

  function parseExpression(): AstNode {
    let node = parseTerm();
    while (pos < tokens.length && (tokens[pos] === "+" || tokens[pos] === "-")) {
      const op = tokens[pos++] as "+" | "-";
      const right = parseTerm();
      node = { type: "bin", op, left: node, right };
    }
    return node;
  }

  function parseTerm(): AstNode {
    let node = parseFactor();
    while (pos < tokens.length && (tokens[pos] === "*" || tokens[pos] === "/")) {
      const op = tokens[pos++] as "*" | "/";
      const right = parseFactor();
      node = { type: "bin", op, left: node, right };
    }
    return node;
  }

  function parseFactor(): AstNode {
    const tok = tokens[pos];
    if (tok === "(") {
      pos++;
      const inner = parseExpression();
      if (tokens[pos] !== ")") throw new Error("SYNTAX_ERROR");
      pos++;
      return inner;
    }
    if (tok !== undefined && !"+-*/()".includes(tok)) {
      pos++;
      const val = Number(tok);
      if (!Number.isFinite(val)) throw new Error("SYNTAX_ERROR");
      return { type: "num", value: val };
    }
    throw new Error("SYNTAX_ERROR");
  }

  const root = parseExpression();
  if (pos !== tokens.length) throw new Error("SYNTAX_ERROR");
  return root;
}

function evalAstExplain(node: AstNode, steps: string[]): number {
  if (node.type === "num") return node.value;
  const lv = evalAstExplain(node.left, steps);
  const rv = evalAstExplain(node.right, steps);
  let res = 0;
  if (node.op === "+") res = roundClean(lv + rv);
  else if (node.op === "-") res = roundClean(lv - rv);
  else if (node.op === "*") res = roundClean(lv * rv);
  else {
    if (rv === 0) throw new Error("DIV_ZERO");
    res = roundClean(lv / rv);
  }
  steps.push(`${lv} ${node.op} ${rv} = ${res}`);
  return res;
}

function invertAstToLeftmost(
  node: AstNode,
  target: number
): { baseValue: number; originalBase: number; steps: string[] } {
  if (node.type === "num") {
    return { baseValue: roundClean(target), originalBase: node.value, steps: [] };
  }
  const rightVal = evalAstExplain(node.right, []);
  let nextTarget = 0;
  let stepDesc = "";
  if (node.op === "+") {
    nextTarget = roundClean(target - rightVal);
    stepDesc = `${target} - ${rightVal} = ${nextTarget}`;
  } else if (node.op === "-") {
    nextTarget = roundClean(target + rightVal);
    stepDesc = `${target} + ${rightVal} = ${nextTarget}`;
  } else if (node.op === "*") {
    if (rightVal === 0) throw new Error("MUL_ZERO");
    nextTarget = roundClean(target / rightVal);
    stepDesc = `${target} / ${rightVal} = ${nextTarget}`;
  } else {
    nextTarget = roundClean(target * rightVal);
    stepDesc = `${target} * ${rightVal} = ${nextTarget}`;
  }
  const inner = invertAstToLeftmost(node.left, nextTarget);
  return {
    baseValue: inner.baseValue,
    originalBase: inner.originalBase,
    steps: [stepDesc, ...inner.steps],
  };
}

function replaceLeftmostLeaf(node: AstNode, newValue: number): string {
  if (node.type === "num") return String(newValue);
  return `(${replaceLeftmostLeaf(node.left, newValue)} ${node.op} ${astToExpr(node.right)})`;
}

function astToExpr(node: AstNode): string {
  if (node.type === "num") return String(node.value);
  return `${astToExpr(node.left)} ${node.op} ${astToExpr(node.right)}`;
}

async function verifyDataChain(list: ChainRecord[]): Promise<boolean> {
  // Stored newest-first; oldest record is at list.length - 1 with prevHash === "DATA_GENESIS"
  for (let i = list.length - 1; i >= 0; i--) {
    const r = list[i];
    const expectedPrev = i === list.length - 1 ? "DATA_GENESIS" : list[i + 1].recordHash;
    if (r.prevHash !== expectedPrev) return false;
    const expectedHash = await computeSha256(
      [r.id, r.expr, r.result, r.domain, r.provenance, r.ts, expectedPrev].join("|")
    );
    if (r.recordHash !== expectedHash) return false;
  }
  return true;
}

async function verifyAuditChain(list: AuditEntry[]): Promise<boolean> {
  for (let i = list.length - 1; i >= 0; i--) {
    const a = list[i];
    const expectedPrev = i === list.length - 1 ? "AUDIT_GENESIS" : list[i + 1].auditHash;
    if (a.prevAudit !== expectedPrev) return false;
    const expectedHash = await computeSha256(
      [a.recordId, a.recordHash, a.evidence, a.ts, expectedPrev].join("|")
    );
    if (a.auditHash !== expectedHash) return false;
  }
  return true;
}

export const DualTrustOpticalLab: React.FC = () => {
  const [exprInput, setExprInput] = useState<string>("OD(100/25)");
  const [calcExplain, setCalcExplain] = useState<string>(
    "Enter OD(I0/I) for spectrophotometric absorbance or any arithmetic formula."
  );
  const [calcResult, setCalcResult] = useState<string>("0.60206");

  const [records, setRecords] = useState<ChainRecord[]>([]);
  const [auditTrail, setAuditTrail] = useState<AuditEntry[]>([]);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);

  const [reverseTarget, setReverseTarget] = useState<string>("0.30103");
  const [reverseSummary, setReverseSummary] = useState<string[]>([]);
  const [reversedNewExpr, setReversedNewExpr] = useState<string | null>(null);

  const [evidenceNote, setEvidenceNote] = useState<string>("");
  const [policyMode, setPolicyMode] = useState<"APPEND_ONLY" | "STRICT_LOCK">("APPEND_ONLY");
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);
  const [clearConfirmInput, setClearConfirmInput] = useState<string>("");

  const [verificationStatus, setVerificationStatus] = useState<{
    dataOk: boolean;
    auditOk: boolean;
    configDigest: string;
    checkedAt: string;
  }>({
    dataOk: true,
    auditOk: true,
    configDigest: "pending...",
    checkedAt: "Not yet run",
  });

  const appendRecord = useCallback(
    async (
      expr: string,
      result: number,
      domain: "OPTICAL_OD" | "CALC",
      provenance: "USER_PROVIDED" | "SYSTEM_DERIVED" = "USER_PROVIDED"
    ) => {
      const ts = new Date().toISOString();
      const id = `REC-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;
      const prevHash = records.length > 0 ? records[0].recordHash : "DATA_GENESIS";
      const recordHash = await computeSha256(
        [id, expr, result, domain, provenance, ts, prevHash].join("|")
      );
      const next: ChainRecord = {
        id,
        expr,
        result,
        domain,
        provenance,
        verification: "USER_PROVIDED",
        ts,
        prevHash,
        recordHash,
      };
      setRecords((prev) => [next, ...prev]);
      setActiveRecordId(id);
      return next;
    },
    [records]
  );

  // Seed initial verifiable baseline sample once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ts = new Date().toISOString();
      const id = "REC-INIT-OD340";
      const expr = "OD(100/25)";
      const result = roundClean(-Math.log10(25 / 100));
      const domain = "OPTICAL_OD";
      const provenance = "USER_PROVIDED";
      const prevHash = "DATA_GENESIS";
      const recordHash = await computeSha256(
        [id, expr, result, domain, provenance, ts, prevHash].join("|")
      );
      const cfgHash = await computeSha256(JSON.stringify(FROZEN_PROTOCOL_CONFIG));
      if (!cancelled) {
        setRecords([
          {
            id,
            expr,
            result,
            domain,
            provenance,
            verification: "USER_PROVIDED",
            ts,
            prevHash,
            recordHash,
          },
        ]);
        setActiveRecordId(id);
        setVerificationStatus({
          dataOk: true,
          auditOk: true,
          configDigest: cfgHash.slice(0, 16),
          checkedAt: new Date().toLocaleTimeString(),
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleEvaluate = async (saveRecord: boolean) => {
    const trimmed = exprInput.trim();
    if (!trimmed) return;

    if (trimmed.toUpperCase().startsWith("OD(")) {
      const m = OD_REGEX.exec(trimmed);
      if (!m) {
        setCalcResult("Error");
        setCalcExplain("Format must be OD(I0/I), e.g. OD(100/25)");
        return;
      }
      const i0 = parseFloat(m[1]);
      const i1 = parseFloat(m[2]);
      if (i0 <= 0 || i1 <= 0) {
        setCalcResult("Error");
        setCalcExplain("Both reference intensity (I0) and sample intensity (I) must be > 0.");
        return;
      }
      const od = roundClean(-Math.log10(i1 / i0));
      const pctT = roundClean((i1 / i0) * 100);
      setCalcResult(String(od));
      setCalcExplain(`OD = -log10(${i1}/${i0}) = ${od} | %T = ${pctT}%`);
      if (saveRecord) {
        await appendRecord(`OD(${i0}/${i1})`, od, "OPTICAL_OD", "USER_PROVIDED");
        toast.success(`Recorded OD(${i0}/${i1}) = ${od} as USER_PROVIDED`);
      }
      return;
    }

    try {
      const ast = parseTokens(tokenizeExpr(trimmed));
      const steps: string[] = [];
      const res = evalAstExplain(ast, steps);
      setCalcResult(String(res));
      setCalcExplain(
        steps.length > 0 ? `Steps: ${steps.join(" -> ")} | Result = ${res}` : `Constant = ${res}`
      );
      if (saveRecord) {
        await appendRecord(trimmed, res, "CALC", "USER_PROVIDED");
        toast.success(`Recorded calculation (${res}) as USER_PROVIDED`);
      }
    } catch (err: any) {
      setCalcResult(err?.message === "DIV_ZERO" ? "Error (÷0)" : "Error");
      setCalcExplain(
        err?.message === "DIV_ZERO"
          ? "Cannot divide by zero."
          : "Invalid expression syntax. Allowed: numbers, +, -, *, /, parentheses, or OD(I0/I)."
      );
    }
  };

  const activeRecord = records.find((r) => r.id === activeRecordId) || null;

  const handleSolveReverse = () => {
    setReversedNewExpr(null);
    if (!activeRecord) {
      setReverseSummary(["Select a recorded entry first."]);
      return;
    }
    const tv = parseFloat(reverseTarget);
    if (!Number.isFinite(tv)) {
      setReverseSummary(["Enter a finite numeric target result."]);
      return;
    }

    const om = OD_REGEX.exec(activeRecord.expr);
    if (om) {
      const i0 = parseFloat(om[1]);
      if (i0 <= 0) {
        setReverseSummary(["Reference intensity I0 must be > 0."]);
        return;
      }
      const solvedSample = roundClean(i0 * Math.pow(10, -tv));
      const newFormula = `OD(${i0}/${solvedSample})`;
      setReverseSummary([
        `Reverse Beer-Lambert OD: Sample intensity (I) = ${i0} × 10^(-${tv}) = ${solvedSample}`,
        `Derived expression: ${newFormula}`,
      ]);
      setReversedNewExpr(newFormula);
      return;
    }

    try {
      const ast = parseTokens(tokenizeExpr(activeRecord.expr));
      if (ast.type === "num") {
        setReverseSummary([`Single constant (${ast.value}) cannot be inverted.`]);
        return;
      }
      const inv = invertAstToLeftmost(ast, tv);
      const lines = [
        `Solved left-hand base: ${inv.baseValue} (original: ${inv.originalBase})`,
        `Inversion sequence: ${inv.steps.join(" -> ")}`,
      ];
      if (ast.type === "bin" && ast.right.type === "num") {
        const lv = evalAstExplain(ast.left, []);
        let rv: number | null = null;
        if (ast.op === "+") rv = roundClean(tv - lv);
        else if (ast.op === "-") rv = roundClean(lv - tv);
        else if (ast.op === "*" && lv !== 0) rv = roundClean(tv / lv);
        else if (ast.op === "/" && tv !== 0) rv = roundClean(lv / tv);
        if (rv !== null) {
          lines.push(`Alternative right-operand (${ast.right.value}) solution: ${rv}`);
        }
      }
      setReverseSummary(lines);
      setReversedNewExpr(replaceLeftmostLeaf(ast, inv.baseValue));
    } catch (err: any) {
      setReverseSummary([
        err?.message === "MUL_ZERO"
          ? "Cannot invert multiplication by zero."
          : "Expression could not be inverted.",
      ]);
    }
  };

  const handleApplyReversed = async () => {
    if (!reversedNewExpr) return;
    setExprInput(reversedNewExpr);
    const tv = parseFloat(reverseTarget);
    const domain = reversedNewExpr.startsWith("OD(") ? "OPTICAL_OD" : "CALC";
    if (Number.isFinite(tv)) {
      await appendRecord(reversedNewExpr, tv, domain, "SYSTEM_DERIVED");
      toast.success("Appended inverted expression to Data Trust Chain");
    }
  };

  const handleVerifyDualTrust = async () => {
    const [dOk, aOk, cfgHash] = await Promise.all([
      verifyDataChain(records),
      verifyAuditChain(auditTrail),
      computeSha256(JSON.stringify(FROZEN_PROTOCOL_CONFIG)),
    ]);
    setVerificationStatus({
      dataOk: dOk,
      auditOk: aOk,
      configDigest: cfgHash.slice(0, 16),
      checkedAt: new Date().toLocaleTimeString(),
    });
    if (dOk && aOk) {
      toast.success("Dual Trust Chain Verification Passed");
    } else {
      toast.error("Dual Trust Integrity Mismatch Detected");
    }
  };

  const handlePromoteToVerified = async (rec: ChainRecord) => {
    const trimmedEvidence = evidenceNote.trim();
    if (!trimmedEvidence) {
      toast.error("Evidence Note Required", {
        description:
          "USER_PROVIDED cannot transition to VERIFIED without an explicit Evidence Workflow entry.",
      });
      return;
    }

    const ts = new Date().toISOString();
    const prevAudit = auditTrail.length > 0 ? auditTrail[0].auditHash : "AUDIT_GENESIS";
    const auditHash = await computeSha256(
      [rec.id, rec.recordHash, trimmedEvidence, ts, prevAudit].join("|")
    );
    const newAudit: AuditEntry = {
      auditId: `AUD-${Date.now().toString(36).toUpperCase()}`,
      recordId: rec.id,
      recordHash: rec.recordHash,
      evidence: trimmedEvidence,
      ts,
      prevAudit,
      auditHash,
    };

    setAuditTrail((prev) => [newAudit, ...prev]);
    setRecords((prev) =>
      prev.map((item) =>
        item.id === rec.id ? { ...item, verification: "VERIFIED" } : item
      )
    );
    setEvidenceNote("");
    toast.success(`Record ${rec.id} verified with immutable Audit Trail entry.`);
  };

  const handleExportBundle = () => {
    const payload = {
      protocol: FROZEN_PROTOCOL_CONFIG,
      exportedAt: new Date().toISOString(),
      records,
      auditTrail,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `peanya_dual_trust_bundle_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Exported Dual Trust JSON bundle");
  };

  const handleImportBundle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.records)) {
        toast.error("Cell-Wall Reject: Invalid bundle structure");
        return;
      }
      const dataOk = await verifyDataChain(parsed.records);
      if (!dataOk) {
        toast.error("Cell-Wall Reject: Data Hash Chain mismatch");
        return;
      }
      if (parsed.auditTrail !== undefined) {
        const auditOk = await verifyAuditChain(parsed.auditTrail);
        if (!auditOk) {
          toast.error("Cell-Wall Reject: Audit Hash Chain mismatch");
          return;
        }
      }
      setRecords(parsed.records);
      setAuditTrail(Array.isArray(parsed.auditTrail) ? parsed.auditTrail : []);
      setActiveRecordId(parsed.records[0]?.id ?? null);
      toast.success(`Imported ${parsed.records.length} verified-chain records`);
    } catch {
      toast.error("Cell-Wall Reject: Could not parse JSON file");
    } finally {
      e.target.value = "";
    }
  };

  const handleConfirmClear = () => {
    if (policyMode !== "APPEND_ONLY") {
      toast.error(`Policy Lock: Clear forbidden in ${policyMode} mode`);
      return;
    }
    if (clearConfirmInput.trim() !== "CLEAR") {
      toast.error("Type CLEAR to confirm resetting sandbox history");
      return;
    }
    setRecords([]);
    setActiveRecordId(null);
    setReversedNewExpr(null);
    setReverseSummary([]);
    setClearConfirmInput("");
    setShowClearConfirm(false);
    toast.info("Cleared record history (Audit trail preserved)");
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Dual Trust Status Header */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-cyan-500/10 border border-cyan-500/30 rounded-xl text-cyan-400">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-100">
                Optical Density OD(I₀/I), Reverse Solver & Dual Trust Chain Audit
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                USER_PROVIDED ≠ VERIFIED
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Beer-Lambert spectrophotometry, step-by-step AST inversion, and separated Data / Audit SHA-256 hash chains.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setPolicyMode((prev) =>
                prev === "APPEND_ONLY" ? "STRICT_LOCK" : "APPEND_ONLY"
              )
            }
            className={`px-2.5 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 cursor-pointer transition ${
              policyMode === "STRICT_LOCK"
                ? "bg-amber-500/20 text-amber-200 border-amber-500/50"
                : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
            }`}
          >
            {policyMode === "STRICT_LOCK" ? (
              <Lock className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Unlock className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span>{policyMode}</span>
          </button>

          <button
            type="button"
            onClick={handleVerifyDualTrust}
            className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verify Dual Trust</span>
          </button>
        </div>
      </div>

      {/* Dual Trust Verification Summary Bar */}
      <div
        className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
          verificationStatus.dataOk && verificationStatus.auditOk
            ? "bg-emerald-950/20 border-emerald-500/30 text-emerald-200"
            : "bg-red-950/30 border-red-500/50 text-red-200"
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          {verificationStatus.dataOk && verificationStatus.auditOk ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>
            <strong>Data Chain:</strong>{" "}
            {verificationStatus.dataOk ? "PASS" : "MISMATCH"} ({records.length})
          </span>
          <span className="text-slate-600">|</span>
          <span>
            <strong>Audit Chain:</strong>{" "}
            {verificationStatus.auditOk ? "PASS" : "MISMATCH"} ({auditTrail.length})
          </span>
          <span className="text-slate-600">|</span>
          <span>
            <strong>Config Seal:</strong> {verificationStatus.configDigest}
          </span>
        </div>
        <span className="text-[10px] text-slate-400">
          Last verified: {verificationStatus.checkedAt}
        </span>
      </div>

      {/* Top Grid: Calculator + Reverse Solver */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Optical OD & AST Calculator */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-cyan-400" />
              Optical OD(I₀/I) & Arithmetic Calculator
            </span>
            <span className="text-[10px] text-slate-500">Zero-Eval AST</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["OD(100/25)", "OD(1.0/0.316)", "(45 + 15) * 1.618", "500 / 8"].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setExprInput(preset)}
                className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer text-[11px]"
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={exprInput}
              onChange={(e) => setExprInput(e.target.value)}
              placeholder="e.g. OD(100/25) or (12+8)*3"
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
            />
            <button
              type="button"
              onClick={() => handleEvaluate(false)}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-bold cursor-pointer"
            >
              Eval
            </button>
            <button
              type="button"
              onClick={() => handleEvaluate(true)}
              className="px-3 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Record
            </button>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px]">Output:</span>
              <span className="text-base font-bold text-cyan-300">{calcResult}</span>
            </div>
            <div className="text-[11px] text-slate-400">{calcExplain}</div>
          </div>
        </div>

        {/* Right: Reverse Equation & OD Solver */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <RotateCcw className="w-4 h-4 text-purple-400" />
              Reverse Equation & Sample Intensity Solver
            </span>
            <span className="text-[10px] text-purple-300">
              {activeRecord ? activeRecord.expr : "No record selected"}
            </span>
          </div>

          <div className="flex gap-2 items-center">
            <label className="text-slate-400 shrink-0">Target Value:</label>
            <input
              type="number"
              step="any"
              value={reverseTarget}
              onChange={(e) => setReverseTarget(e.target.value)}
              className="w-32 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-purple-500"
            />
            <button
              type="button"
              onClick={handleSolveReverse}
              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-bold cursor-pointer"
            >
              Solve Reverse
            </button>
            {reversedNewExpr && (
              <button
                type="button"
                onClick={handleApplyReversed}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" /> Append
              </button>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-1 min-h-[68px]">
            {reverseSummary.length > 0 ? (
              reverseSummary.map((line, i) => (
                <div
                  key={i}
                  className={i === 0 ? "text-purple-200 font-semibold" : "text-slate-400 text-[11px]"}
                >
                  {line}
                </div>
              ))
            ) : (
              <div className="text-slate-500 text-[11px]">
                Select any record below and click "Solve Reverse" to invert the formula or compute sample intensity I = I₀ × 10^(-OD).
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Data Trust Chain + Evidence Verification Workflow */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-emerald-400" />
            <span className="font-bold text-slate-100 uppercase tracking-wider">
              Data Trust Chain ({records.length} records)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBundle}
              className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>

            <label className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-purple-300 border border-slate-700 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Import (Cell-Wall)</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportBundle}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowClearConfirm((v) => !v)}
              disabled={records.length === 0 || policyMode !== "APPEND_ONLY"}
              className="px-2.5 py-1.5 bg-slate-900 hover:bg-red-950/50 text-red-300 border border-slate-700 hover:border-red-500/40 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Data
            </button>
          </div>
        </div>

        {/* Inline Clear Confirmation (iframe safe, no window.prompt) */}
        {showClearConfirm && (
          <div className="p-3 bg-red-950/30 border border-red-500/40 rounded-lg flex flex-wrap items-center justify-between gap-2">
            <span className="text-red-200">
              APPEND_ONLY Guard: Type <strong>CLEAR</strong> to reset recorded items (audit trail stays immutable).
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={clearConfirmInput}
                onChange={(e) => setClearConfirmInput(e.target.value)}
                placeholder="Type CLEAR"
                className="bg-slate-900 border border-red-500/40 rounded px-2 py-1 text-slate-100 w-28"
              />
              <button
                type="button"
                onClick={handleConfirmClear}
                className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white rounded font-bold cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowClearConfirm(false);
                  setClearConfirmInput("");
                }}
                className="px-2 py-1 bg-slate-800 text-slate-300 rounded cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Evidence Input for Verification Workflow */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-900/70 p-2.5 rounded-lg border border-slate-800">
          <FileCheck2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <input
            type="text"
            value={evidenceNote}
            onChange={(e) => setEvidenceNote(e.target.value)}
            placeholder="Enter Evidence Reference (e.g. Cuvette Blank Calibrated @ 340nm, Lab Notebook #12) to promote USER_PROVIDED -> VERIFIED..."
            className="flex-1 min-w-[240px] bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Records List */}
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {records.length === 0 ? (
            <div className="text-center py-6 text-slate-500">
              No records in Data Trust Chain. Evaluate and click Record above.
            </div>
          ) : (
            records.map((rec) => {
              const isSelected = rec.id === activeRecordId;
              return (
                <div
                  key={rec.id}
                  onClick={() => setActiveRecordId(rec.id)}
                  className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-3 cursor-pointer transition ${
                    isSelected
                      ? "bg-slate-900 border-cyan-500/60"
                      : "bg-slate-900/40 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-100 text-sm">{rec.expr}</span>
                      <span className="text-cyan-300 font-bold">= {rec.result}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                        {rec.domain}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-amber-300 border border-amber-500/30">
                        {rec.provenance}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Hash: <span className="text-slate-400">{rec.recordHash.slice(0, 20)}...</span> · Prev:{" "}
                      <span className="text-slate-400">
                        {rec.prevHash === "DATA_GENESIS" ? "DATA_GENESIS" : `${rec.prevHash.slice(0, 12)}...`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {rec.verification === "VERIFIED" ? (
                      <span className="px-2 py-1 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> VERIFIED
                      </span>
                    ) : (
                      <>
                        <span className="px-2 py-1 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> USER_PROVIDED
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePromoteToVerified(rec);
                          }}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-bold cursor-pointer"
                        >
                          Verify w/ Evidence
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Append-Only Audit Trail */}
      {auditTrail.length > 0 && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-slate-200 uppercase tracking-wider">
              Immutable Audit Trail ({auditTrail.length})
            </span>
            <span className="text-[10px] text-emerald-400">Append-Only SHA-256 Chain</span>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {auditTrail.map((a) => (
              <div
                key={a.auditId}
                className="p-2.5 bg-slate-900/70 border border-slate-800 rounded-lg flex flex-wrap items-center justify-between gap-2 text-[11px]"
              >
                <div>
                  <span className="text-emerald-300 font-bold">{a.recordId}</span>{" "}
                  <span className="text-slate-300">— {a.evidence}</span>
                </div>
                <span className="text-[10px] text-slate-500">
                  AuditHash: {a.auditHash.slice(0, 16)}...
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
