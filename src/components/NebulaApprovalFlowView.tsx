import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  GitBranch,
  PauseCircle,
  Play,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
  StepForward,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import {
  advanceNebulaFlowStep,
  appendNebulaFlowEntry,
  approveNebulaFlowGate,
  buildNebulaFlowSe33Frame,
  confirmManualIntegration,
  createInitialNebulaFlowState,
  FLOW_NODES,
  FlowNodeId,
  holdNebulaFlowGate,
  loadPersistedNebulaFlowBundle,
  NEBULA_FLOW_GOVERNANCE,
  NebulaFlowExportSummary,
  NebulaFlowLedgerEntry,
  NebulaFlowState,
  runAllNebulaFlowSelfTests,
  runNebulaFlowToGateJ,
  savePersistedNebulaFlowBundle,
  summarizeNebulaFlowForExport,
  verifyNebulaFlowLedger,
} from "../utils/nebulaApprovalFlow";

interface NebulaApprovalFlowViewProps {
  onSummaryChange?: (summary: NebulaFlowExportSummary) => void;
  onEmitFrame?: (frame: SE33FrameData, flow: NebulaFlowState) => void;
  onTriggerKhandhaIntake?: (
    ledger: NebulaFlowLedgerEntry[],
    flow: NebulaFlowState,
    label: string
  ) => void;
  onTriggerMasterExport?: () => void;
  onNavigateTab?: (
    tab:
      | "nebula_unified_core"
      | "unified_all_port_circuit"
      | "stella_self_discovery"
      | "self_improvement_loop"
      | "system_circuit_bus"
      | "external_system_circuit"
  ) => void;
}

const NODE_META = Object.fromEntries(FLOW_NODES.map((n) => [n.id, n])) as Record<
  FlowNodeId,
  (typeof FLOW_NODES)[number]
>;

export const NebulaApprovalFlowView: React.FC<NebulaApprovalFlowViewProps> = ({
  onSummaryChange,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
  onNavigateTab,
}) => {
  const initialBundle = useMemo(() => loadPersistedNebulaFlowBundle(), []);
  const [flow, setFlow] = useState<NebulaFlowState>(initialBundle.flow);
  const [ledger, setLedger] = useState<NebulaFlowLedgerEntry[]>(
    initialBundle.ledger
  );
  const [selectedNodeId, setSelectedNodeId] = useState<FlowNodeId>(
    initialBundle.flow.currentNode
  );
  const [decisionNote, setDecisionNote] = useState<string>("");
  const [noteInput, setNoteInput] = useState<string>("");
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllNebulaFlowSelfTests()
  );
  const seqRef = useRef<bigint>(93000n);

  const verify = useMemo(() => verifyNebulaFlowLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeNebulaFlowForExport(ledger, flow),
    [ledger, flow]
  );

  useEffect(() => {
    savePersistedNebulaFlowBundle(ledger, flow, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, flow, exportSummary, onSummaryChange]);

  const appendLog = (
    category: NebulaFlowLedgerEntry["category"],
    targetRef: string,
    dedupKey: string,
    summary: string
  ) => {
    setLedger((prev) => {
      const res = appendNebulaFlowEntry(prev, {
        category,
        targetRef,
        dedupKey,
        summary,
      });
      return res.appended ? res.ledger : prev;
    });
  };

  const handleStep = () => {
    const next = advanceNebulaFlowStep(flow);
    setFlow(next);
    setSelectedNodeId(next.currentNode);
    if (next.currentNode === "J") {
      toast.info("ถึงด่าน OWNER APPROVAL (J) แล้ว — รอคำตัดสินจากเจ้าของระบบ");
    } else if (next !== flow) {
      toast.success(`รันโหนด ${flow.currentNode} → ถัดไป ${next.currentNode}`);
    }
  };

  const handleRunToGateJ = () => {
    const next = runNebulaFlowToGateJ(flow);
    setFlow(next);
    setSelectedNodeId("J");
    appendLog(
      "FLOW_RUN",
      `ROUND_${next.round}`,
      `NF_GATE_J:${next.round}:${next.receipts.I?.digestSha256.slice(0, 10) ?? "x"}`,
      `Executed A..I real checks -> halted at Gate J (Test=${next.receipts.I?.metric ?? "N/A"})`
    );
    toast.success("รันครบ A → I แล้ว และหยุดรอที่ด่าน OWNER APPROVAL (J)");
  };

  const handleApprove = () => {
    const reason = decisionNote.trim() || "Approved after simulation & test check";
    const res = approveNebulaFlowGate(flow, reason);
    if (!res.ok) {
      toast.error("ต้องอยู่บนด่าน OWNER APPROVAL (J) ก่อนจึงจะอนุมัติได้");
      return;
    }
    setFlow(res.state);
    setSelectedNodeId("K");
    setDecisionNote("");
    appendLog(
      "APPROVED",
      "GATE_J->K",
      `NF_APP:${res.state.round}:${res.state.stagedDigest?.slice(0, 12) ?? ""}`,
      `Owner APPROVED -> STAGED CHANGE (${res.state.stagedDigest?.slice(0, 10) ?? ""}) | ${reason}`
    );
    toast.success("อนุมัติแล้ว → STAGED CHANGE (K) รอการกด Manual Integration (M)");
  };

  const handleHold = () => {
    const reason = decisionNote.trim() || "Held by owner review";
    const res = holdNebulaFlowGate(flow, reason);
    if (!res.ok) {
      toast.error("ต้องอยู่บนด่าน OWNER APPROVAL (J) ก่อนจึงจะ Hold ได้");
      return;
    }
    setFlow(res.state);
    setSelectedNodeId("L");
    setDecisionNote("");
    appendLog(
      "HOLD",
      "GATE_J->L",
      `NF_HOLD:${res.state.round}:${res.state.totalHolds}`,
      `Owner NOT APPROVED -> HOLD (${reason})`
    );
    toast.warning("บันทึกสถานะ HOLD (L) แล้ว — ไม่มีการ merge หรือ deploy");
  };

  const handleManualIntegrate = () => {
    const res = confirmManualIntegration(flow);
    if (!res.ok) {
      toast.error("ต้องผ่านสถานะ STAGED CHANGE (K) ก่อนเท่านั้น");
      return;
    }
    setFlow(res.state);
    setSelectedNodeId("A");
    const { frame } = buildNebulaFlowSe33Frame(res.state, seqRef.current++);
    onEmitFrame?.(frame, res.state);
    appendLog(
      "INTEGRATED",
      "K->M->A",
      `NF_INTG:${res.state.totalIntegrations}:${res.state.round}`,
      `Manual Integration #${res.state.totalIntegrations} confirmed -> looped back to A (Round ${res.state.round})`
    );
    toast.success(
      `ยืนยัน Manual Integration #${res.state.totalIntegrations} สำเร็จ — วนกลับไปที่โหนด A (รอบ #${res.state.round})`
    );
  };

  const handleResetRound = () => {
    const next: NebulaFlowState = {
      ...createInitialNebulaFlowState(),
      round: flow.round + (flow.currentNode === "L" ? 1 : 0),
      totalIntegrations: flow.totalIntegrations,
      totalHolds: flow.totalHolds,
    };
    setFlow(next);
    setSelectedNodeId("A");
    toast.info("เริ่มรอบใหม่ที่โหนด A แล้ว");
  };

  const handleEmitSe33 = () => {
    const { frame } = buildNebulaFlowSe33Frame(flow, seqRef.current++);
    onEmitFrame?.(frame, flow);
    toast.success("ส่งเฟรม S.E.33 สำหรับ Governance Flowchart แล้ว");
  };

  const handleCommitNote = () => {
    const text = noteInput.trim();
    if (!text) return;
    const res = appendNebulaFlowEntry(ledger, {
      category: "NOTE",
      targetRef: `NODE_${selectedNodeId}`,
      dedupKey: `NF_NOTE:${selectedNodeId}:${text.toLowerCase().slice(0, 56)}`,
      summary: text,
    });
    if (res.appended) {
      setLedger(res.ledger);
      setNoteInput("");
      toast.success("บันทึกหมายเหตุลง Ledger แล้ว");
    } else {
      toast.info("ข้อความนี้ถูกบันทึกไปแล้ว (Dup Guard)");
    }
  };

  const nodeColor = (id: FlowNodeId): { fill: string; stroke: string; text: string } => {
    if (id === flow.currentNode) {
      if (id === "L") return { fill: "#3a2507", stroke: "#fbbf24", text: "#fde68a" };
      if (id === "J") return { fill: "#3b1d5e", stroke: "#c084fc", text: "#f3e8ff" };
      return { fill: "#083344", stroke: "#22d3ee", text: "#ecfeff" };
    }
    if (flow.completedNodes.includes(id)) {
      if (id === "L") return { fill: "#3a2507", stroke: "#f59e0b", text: "#fde68a" };
      return { fill: "#062c22", stroke: "#34d399", text: "#d1fae5" };
    }
    return { fill: "#0f172a", stroke: "#334155", text: "#cbd5e1" };
  };

  const selectedMeta = NODE_META[selectedNodeId];
  const selectedReceipt = flow.receipts[selectedNodeId];
  const linearIds: FlowNodeId[] = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];

  return (
    <div className="space-y-5">
      {/* Header Control Bar */}
      <div className="rounded-2xl border border-violet-500/40 bg-slate-900/90 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/60 bg-violet-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-violet-200">
                <GitBranch className="h-3 w-3" />
                FLOWCHART TD · A → M
              </span>
              <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] text-amber-200">
                OWNER_APPROVAL=REQUIRED
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                AUTO_MERGE=FALSE · AUTO_DEPLOY=FALSE
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">
              ผังควบคุมการอนุมัติและพัฒนาตนเอง (NEBULA Approval Flowchart Orchestrator)
            </h2>
            <p className="text-sm text-slate-300">
              ทุกโหนด A → I รันการตรวจสอบจริงจากโมดูลในระบบและหยุดรอที่ด่าน OWNER APPROVAL (J) เสมอ
              ก่อนแยกไป STAGED CHANGE (K) → MANUAL INTEGRATION (M) ↺ A หรือ HOLD (L)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleRunToGateJ}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
            >
              <Play className="h-3.5 w-3.5" /> รัน A → I (หยุดที่ J)
            </button>
            <button
              onClick={handleStep}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/30"
            >
              <StepForward className="h-3.5 w-3.5" /> ก้าวถัดไป
            </button>
            <button
              onClick={handleResetRound}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" /> รีเซ็ตรอบ
            </button>
            <button
              onClick={handleEmitSe33}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
            >
              <Zap className="h-3.5 w-3.5" /> S.E.33
            </button>
            {onTriggerMasterExport && (
              <button
                onClick={onTriggerMasterExport}
                className="flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-3 py-2 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/30"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
            )}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">ROUND</div>
            <div className="text-xl font-bold text-white">#{flow.round}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">CURRENT NODE</div>
            <div className="text-xl font-bold text-cyan-300">{flow.currentNode}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">DECISION</div>
            <div
              className={`text-sm font-bold ${
                flow.decision === "APPROVED"
                  ? "text-emerald-300"
                  : flow.decision === "HOLD"
                  ? "text-amber-300"
                  : "text-violet-300"
              }`}
            >
              {flow.decision}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">INTEGRATED / HOLD</div>
            <div className="text-lg font-bold text-emerald-300">
              {flow.totalIntegrations} <span className="text-slate-500">/</span>{" "}
              <span className="text-amber-300">{flow.totalHolds}</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="font-mono text-[10px] text-slate-400">SELF-TEST</div>
            <div className="text-sm font-bold text-emerald-300">
              {selfTestReport.passedCount}/{selfTestReport.totalChecks}
            </div>
          </div>
        </div>
      </div>

      {/* Main Flowchart SVG + Right Action & Inspector Panel */}
      <div className="grid gap-4 xl:grid-cols-3">
        {/* Exact Top-Down Flowchart SVG */}
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/90 p-4 xl:col-span-2">
          <div className="mb-2 font-mono text-xs font-bold text-slate-200">
            Interactive Flowchart TD (คลิกแต่ละโหนดเพื่อดูผลตรวจสอบจริง)
          </div>
          <svg viewBox="0 0 640 760" className="mx-auto w-full max-w-[620px] select-none">
            <defs>
              <marker id="arrowCyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
              </marker>
              <marker id="arrowGreen" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399" />
              </marker>
              <marker id="arrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
              </marker>
            </defs>

            {/* Linear nodes A..I */}
            {linearIds.map((id, idx) => {
              const meta = NODE_META[id];
              const y = 18 + idx * 50;
              const col = nodeColor(id);
              const isSel = selectedNodeId === id;
              return (
                <g key={id} onClick={() => setSelectedNodeId(id)} className="cursor-pointer">
                  <rect
                    x="190"
                    y={y}
                    width="260"
                    height="36"
                    rx="8"
                    fill={col.fill}
                    stroke={isSel ? "#ffffff" : col.stroke}
                    strokeWidth={isSel ? 2.5 : 1.5}
                  />
                  <text
                    x="320"
                    y={y + 22}
                    textAnchor="middle"
                    fill={col.text}
                    fontSize="11.5"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {id}: {meta.label}
                  </text>
                  <line
                    x1="320"
                    y1={y + 36}
                    x2="320"
                    y2={y + 50}
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                    markerEnd="url(#arrowCyan)"
                  />
                </g>
              );
            })}

            {/* Decision Diamond J: OWNER APPROVAL */}
            {(() => {
              const col = nodeColor("J");
              const isSel = selectedNodeId === "J";
              return (
                <g onClick={() => setSelectedNodeId("J")} className="cursor-pointer">
                  <polygon
                    points="320,468 432,516 320,564 208,516"
                    fill={col.fill}
                    stroke={isSel ? "#ffffff" : col.stroke}
                    strokeWidth={isSel ? 2.5 : 2}
                  />
                  <text
                    x="320"
                    y="512"
                    textAnchor="middle"
                    fill={col.text}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    J: OWNER
                  </text>
                  <text
                    x="320"
                    y="527"
                    textAnchor="middle"
                    fill={col.text}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    APPROVAL
                  </text>
                </g>
              );
            })()}

            {/* Branch J -> K (Approved) */}
            <path
              d="M 250 538 L 155 588"
              fill="none"
              stroke="#34d399"
              strokeWidth="2"
              markerEnd="url(#arrowGreen)"
            />
            <text x="172" y="560" fill="#34d399" fontSize="10" fontWeight="700" fontFamily="monospace">
              Approved
            </text>

            {/* Branch J -> L (Not approved) */}
            <path
              d="M 390 538 L 485 588"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2"
              markerEnd="url(#arrowAmber)"
            />
            <text x="412" y="560" fill="#fbbf24" fontSize="10" fontWeight="700" fontFamily="monospace">
              Not approved
            </text>

            {/* Node K: STAGED CHANGE */}
            {(() => {
              const col = nodeColor("K");
              const isSel = selectedNodeId === "K";
              return (
                <g onClick={() => setSelectedNodeId("K")} className="cursor-pointer">
                  <rect
                    x="55"
                    y="590"
                    width="200"
                    height="44"
                    rx="8"
                    fill={col.fill}
                    stroke={isSel ? "#ffffff" : col.stroke}
                    strokeWidth={isSel ? 2.5 : 1.8}
                  />
                  <text x="155" y="616" textAnchor="middle" fill={col.text} fontSize="11.5" fontWeight="700" fontFamily="monospace">
                    K: STAGED CHANGE
                  </text>
                </g>
              );
            })()}

            {/* Node L: HOLD */}
            {(() => {
              const col = nodeColor("L");
              const isSel = selectedNodeId === "L";
              return (
                <g onClick={() => setSelectedNodeId("L")} className="cursor-pointer">
                  <rect
                    x="385"
                    y="590"
                    width="200"
                    height="44"
                    rx="8"
                    fill={col.fill}
                    stroke={isSel ? "#ffffff" : col.stroke}
                    strokeWidth={isSel ? 2.5 : 1.8}
                  />
                  <text x="485" y="616" textAnchor="middle" fill={col.text} fontSize="11.5" fontWeight="700" fontFamily="monospace">
                    L: HOLD
                  </text>
                </g>
              );
            })()}

            {/* K -> M */}
            <line
              x1="155"
              y1="634"
              x2="155"
              y2="674"
              stroke="#34d399"
              strokeWidth="2"
              markerEnd="url(#arrowGreen)"
            />

            {/* Node M: MANUAL INTEGRATION */}
            {(() => {
              const col = nodeColor("M");
              const isSel = selectedNodeId === "M";
              return (
                <g onClick={() => setSelectedNodeId("M")} className="cursor-pointer">
                  <rect
                    x="45"
                    y="676"
                    width="220"
                    height="46"
                    rx="8"
                    fill={col.fill}
                    stroke={isSel ? "#ffffff" : col.stroke}
                    strokeWidth={isSel ? 2.5 : 1.8}
                  />
                  <text x="155" y="703" textAnchor="middle" fill={col.text} fontSize="11" fontWeight="700" fontFamily="monospace">
                    M: MANUAL INTEGRATION
                  </text>
                </g>
              );
            })()}

            {/* Return Loop M -> A */}
            <path
              d="M 45 699 L 18 699 L 18 36 L 188 36"
              fill="none"
              stroke="#34d399"
              strokeWidth="2"
              strokeDasharray="6 5"
              markerEnd="url(#arrowGreen)"
            />
            <text x="26" y="365" fill="#34d399" fontSize="9.5" fontWeight="700" fontFamily="monospace" transform="rotate(-90 26 365)">
              LOOP BACK TO A (ROUND {flow.round + 1})
            </text>
          </svg>
        </div>

        {/* Right Controls: Gate J Decision + Node Receipt */}
        <div className="flex flex-col gap-4">
          {/* Mandatory Owner Approval Gate Box */}
          <div className="rounded-2xl border border-violet-500/40 bg-slate-900/90 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                ด่านตัดสินใจ: J → K / L / M
              </h3>
              <span className="rounded-full border border-violet-400/50 bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] text-violet-200">
                {flow.currentNode}
              </span>
            </div>

            <input
              type="text"
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder="เหตุผล/หมายเหตุประกอบการอนุมัติหรือ Hold..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleApprove}
                disabled={flow.currentNode !== "J"}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve (→ K)
              </button>
              <button
                onClick={handleHold}
                disabled={flow.currentNode !== "J"}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-100 hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <PauseCircle className="h-3.5 w-3.5" /> Hold (→ L)
              </button>
            </div>

            <button
              onClick={handleManualIntegrate}
              disabled={flow.currentNode !== "K"}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Confirm Manual Integration (K → M ↺ A)
            </button>

            {flow.stagedDigest && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-1.5 font-mono text-[10px] text-emerald-200">
                STAGED SHA-256: {flow.stagedDigest.slice(0, 24)}…
              </div>
            )}
          </div>

          {/* Selected Node Receipt Inspector */}
          <div className="flex-1 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
            <div>
              <div className="font-mono text-[11px] text-cyan-400">
                NODE {selectedMeta.id} · {selectedMeta.shape.toUpperCase()}
              </div>
              <h3 className="text-base font-bold text-white">{selectedMeta.label}</h3>
              <p className="text-xs text-slate-400">{selectedMeta.subtitle}</p>
            </div>

            {selectedReceipt ? (
              <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Metric</span>
                  <span className="font-bold text-emerald-300">{selectedReceipt.metric}</span>
                </div>
                <div className="border-t border-slate-800 pt-1.5 text-slate-200">
                  {selectedReceipt.detail}
                </div>
                <div className="text-[10px] text-slate-500">
                  SHA-256: {selectedReceipt.digestSha256.slice(0, 22)}…
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-3 text-center font-mono text-xs text-slate-500">
                โหนดนี้ยังไม่ได้รันในรอบนี้ — กด “รัน A → I” หรือ “ก้าวถัดไป”
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {onNavigateTab && (
                <button
                  onClick={() => onNavigateTab(selectedMeta.targetTab)}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
                >
                  เปิดโมดูลจริง <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
              {onTriggerKhandhaIntake && (
                <button
                  onClick={() =>
                    onTriggerKhandhaIntake(ledger, flow, `NODE_${selectedMeta.id}_R${flow.round}`)
                  }
                  className="cursor-pointer rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-100"
                >
                  Khandha
                </button>
              )}
            </div>

            <button
              onClick={() => {
                const res = runAllNebulaFlowSelfTests();
                setSelfTestReport(res);
                toast.success(`Self-Test: ${res.passedCount}/${res.totalChecks}`);
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
            >
              {selfTestReport.allPassed ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              )}
              Re-run Self-Test ({selfTestReport.passedCount}/{selfTestReport.totalChecks})
            </button>
          </div>
        </div>
      </div>

      {/* Append-Only Audit Ledger */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Governance Flow Append-Only SHA-256 Ledger ({ledger.length})
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Valid={String(verify.valid).toUpperCase()} · {NEBULA_FLOW_GOVERNANCE.project} · Head={verify.headHash.slice(0, 14)}…
          </span>
        </div>
        <div className="mb-2.5 flex gap-2">
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={`บันทึกหมายเหตุโหนด ${selectedNodeId}...`}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            onClick={handleCommitNote}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
          >
            <PlusCircle className="h-3.5 w-3.5" /> บันทึก
          </button>
        </div>
        <div className="max-h-36 space-y-1.5 overflow-auto font-mono text-[11px]">
          {[...ledger].reverse().map((e) => (
            <div
              key={e.hash}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5"
            >
              <div className="truncate text-slate-200">
                <span className="mr-2 text-cyan-400">#{e.index}</span>
                <span className="mr-2 text-emerald-300">[{e.category}]</span>
                {e.summary}
              </div>
              <span className="text-[10px] text-slate-500">{e.hash.slice(0, 12)}…</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
