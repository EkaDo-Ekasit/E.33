import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  GitBranch,
  Network,
  PlusCircle,
  Radio,
  Route,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  analyzeEntityGraph,
  appendEntityGraphEntry,
  ENTITY_GRAPH_EDGES,
  ENTITY_GRAPH_GOVERNANCE,
  ENTITY_GRAPH_NODES,
  ENTITY_GRAPH_REVISION_DELTAS,
  EntityEdge,
  EntityGraphExportSummary,
  EntityGraphLedgerEntry,
  EntityNode,
  EntityNodeId,
  findShortestEntityPath,
  getEntityNodeById,
  getIncidentEdges,
  loadPersistedEntityGraphBundle,
  RAW_MERMAID_SOURCE,
  runAllEntityGraphSelfTests,
  savePersistedEntityGraphBundle,
  summarizeEntityGraphForExport,
  VerificationStatus,
  verifyEntityGraphLedger,
} from "../utils/entityRelationshipGraph";

interface EntityRelationshipGraphViewProps {
  onSummaryChange?: (summary: EntityGraphExportSummary) => void;
  onEmitEntityGraphFrame?: (ledger: EntityGraphLedgerEntry[]) => void;
  onTriggerKhandhaIntake?: (
    ledger: EntityGraphLedgerEntry[],
    label: string
  ) => void;
}

type StatusFilter = "ALL" | VerificationStatus;

function getNodeColors(category: EntityNode["category"], isSelected: boolean, isOnPath: boolean) {
  if (isSelected) {
    return {
      fill: "#164e63",
      stroke: "#22d3ee",
      strokeWidth: 2.5,
      badgeBg: "#0891b2",
    };
  }
  if (isOnPath) {
    return {
      fill: "#1e3a5f",
      stroke: "#fbbf24",
      strokeWidth: 2.2,
      badgeBg: "#d97706",
    };
  }
  switch (category) {
    case "ASSOCIATION":
      return { fill: "#0f2942", stroke: "#38bdf8", strokeWidth: 1.5, badgeBg: "#0284c7" };
    case "PERSON":
      return { fill: "#2e1065", stroke: "#a78bfa", strokeWidth: 1.5, badgeBg: "#7c3aed" };
    case "CORPORATE_GROUP":
      return { fill: "#0c4a6e", stroke: "#22d3ee", strokeWidth: 1.5, badgeBg: "#0891b2" };
    case "CLINICAL_BRAND":
      return { fill: "#064e3b", stroke: "#34d399", strokeWidth: 1.5, badgeBg: "#059669" };
    case "RND_ENTITY":
      return { fill: "#451a03", stroke: "#fbbf24", strokeWidth: 1.5, badgeBg: "#d97706" };
    case "PUBLIC_COMPANY":
      return { fill: "#4c0519", stroke: "#fb7185", strokeWidth: 1.5, badgeBg: "#e11d48" };
    case "HOLDING_ENTITY":
      return { fill: "#3b0764", stroke: "#e879f9", strokeWidth: 1.5, badgeBg: "#c026d3" };
  }
}

function getEdgeStyle(edge: EntityEdge, highlighted: boolean) {
  if (edge.status === "TERMINATED_PROPOSAL") {
    return {
      stroke: highlighted ? "#fb7185" : "#f43f5e",
      strokeDasharray: "6 5",
      strokeWidth: highlighted ? 2.6 : 1.9,
      marker: "arrow-rose",
      pillClass: "bg-rose-500/20 text-rose-200 border-rose-400/50",
    };
  }
  if (edge.kind === "DOTTED_REQUIRES_VERIFICATION") {
    return {
      stroke: highlighted ? "#fde047" : "#f59e0b",
      strokeDasharray: "6 4",
      strokeWidth: highlighted ? 2.6 : 1.8,
      marker: "arrow-amber",
      pillClass: "bg-amber-500/20 text-amber-200 border-amber-400/50",
    };
  }
  if (edge.kind === "SOLID_DIRECTED") {
    return {
      stroke: highlighted ? "#6ee7b7" : "#34d399",
      strokeDasharray: undefined,
      strokeWidth: highlighted ? 2.8 : 2.1,
      marker: "arrow-emerald",
      pillClass: "bg-emerald-500/20 text-emerald-200 border-emerald-400/50",
    };
  }
  return {
    stroke: highlighted ? "#7dd3fc" : "#38bdf8",
    strokeDasharray: undefined,
    strokeWidth: highlighted ? 2.6 : 1.8,
    marker: undefined,
    pillClass: "bg-sky-500/20 text-sky-200 border-sky-400/50",
  };
}

function shortenEdgeLabel(label: string, maxLen: number = 28): string {
  if (label.length <= maxLen) return label;
  return `${label.slice(0, maxLen - 1)}…`;
}

export const EntityRelationshipGraphView: React.FC<
  EntityRelationshipGraphViewProps
> = ({ onSummaryChange, onEmitEntityGraphFrame, onTriggerKhandhaIntake }) => {
  const [selectedNodeId, setSelectedNodeId] = useState<EntityNodeId>("C");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [pathStart, setPathStart] = useState<EntityNodeId>("A");
  const [pathEnd, setPathEnd] = useState<EntityNodeId>("K");
  const [ledger, setLedger] = useState<EntityGraphLedgerEntry[]>(
    () => loadPersistedEntityGraphBundle().ledger
  );
  const [noteInput, setNoteInput] = useState("");
  const [selfTestReport, setSelfTestReport] = useState(() =>
    runAllEntityGraphSelfTests()
  );
  const [showMermaid, setShowMermaid] = useState(false);

  const analysis = useMemo(() => analyzeEntityGraph(), []);
  const verify = useMemo(() => verifyEntityGraphLedger(ledger), [ledger]);
  const exportSummary = useMemo(
    () => summarizeEntityGraphForExport(ledger),
    [ledger]
  );

  const selectedNode = useMemo(
    () => getEntityNodeById(selectedNodeId) ?? ENTITY_GRAPH_NODES[0],
    [selectedNodeId]
  );
  const incidentEdges = useMemo(
    () => getIncidentEdges(selectedNodeId),
    [selectedNodeId]
  );
  const pathResult = useMemo(
    () => findShortestEntityPath(pathStart, pathEnd),
    [pathStart, pathEnd]
  );
  const filteredEdges = useMemo(() => {
    if (statusFilter === "ALL") return ENTITY_GRAPH_EDGES;
    return ENTITY_GRAPH_EDGES.filter((e) => e.status === statusFilter);
  }, [statusFilter]);

  useEffect(() => {
    savePersistedEntityGraphBundle(ledger, exportSummary);
    onSummaryChange?.(exportSummary);
  }, [ledger, exportSummary, onSummaryChange]);

  const handleRunSelfTests = () => {
    const res = runAllEntityGraphSelfTests();
    setSelfTestReport(res);
    if (res.allPassed) {
      toast.success(
        `Entity Graph Self-Tests Passed (${res.passedCount}/${res.totalChecks})`
      );
    } else {
      toast.error(
        `Entity Graph Self-Tests Failed (${res.passedCount}/${res.totalChecks})`
      );
    }
  };

  const handleCopyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(RAW_MERMAID_SOURCE);
      toast.success("คัดลอกโค้ด Mermaid Flowchart เรียบร้อยแล้ว");
    } catch {
      toast.error("ไม่สามารถคัดลอกลงคลิปบอร์ดได้");
    }
  };

  const handleAppendNote = (e: React.FormEvent) => {
    e.preventDefault();
    const res = appendEntityGraphEntry(ledger, {
      category: "VERIFICATION_NOTE",
      targetRef: selectedNodeId,
      summary: noteInput,
    });
    if (!res.appended) {
      toast.error(
        res.duplicateBlocked
          ? "Duplicate Blocked (DUPLICATE_CHECK=ENABLED)"
          : "Append Rejected",
        { description: res.reason }
      );
      return;
    }
    setLedger(res.ledger);
    setNoteInput("");
    toast.success("บันทึกหมายเหตุการตรวจสอบ (Append-Only SHA-256)", {
      description: res.reason,
    });
  };

  const nodeW = 196;
  const nodeH = 62;
  const pathNodeSet = useMemo(
    () => new Set<EntityNodeId>(pathResult.nodePath),
    [pathResult.nodePath]
  );
  const pathEdgeSet = useMemo(
    () => new Set<string>(pathResult.edgeIds),
    [pathResult.edgeIds]
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-amber-500/40 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                {ENTITY_GRAPH_GOVERNANCE.moduleId}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                NODES={analysis.totalNodes} (A..K) · EDGES={analysis.totalEdges}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40">
                LEGAL_OWNERSHIP_ASSERTION=DISABLED
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                NO_FABRICATED_DATA=TRUE
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-violet-500/20 text-violet-300 border border-violet-400/40">
                REV={ENTITY_GRAPH_GOVERNANCE.revision} · APPEND_ONLY
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              แผนผังความสัมพันธ์นิติบุคคลและองค์กรวิจัย (A4M · EWBG · STELLA · NIVF)
            </h2>
            <p className="text-sm text-slate-400 mt-1 font-mono">
              แยกเส้นยืนยัน/ไดเรกทอรีสาธารณะ (ทึบ) ออกจากเส้นที่ต้องตรวจสอบนิติบุคคล/เอกสารผู้ถือหุ้น (ประ) และข้อเสนอที่ยุติแล้ว (31 มี.ค. 2025)
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRunSelfTests}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              Run {selfTestReport.passedCount}/{selfTestReport.totalChecks}{" "}
              Self-Tests
            </button>
            <button
              onClick={handleCopyMermaid}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition cursor-pointer flex items-center gap-1.5"
            >
              <Clipboard className="w-4 h-4" />
              Copy Mermaid
            </button>
            <button
              onClick={() => onEmitEntityGraphFrame?.(ledger)}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <Radio className="w-4 h-4" />
              Emit S.E.33 Frame
            </button>
            <button
              onClick={() =>
                onTriggerKhandhaIntake?.(
                  ledger,
                  `NODE_${selectedNodeId}_E${analysis.totalEdges}`
                )
              }
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 transition cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Khandha Intake
            </button>
          </div>
        </div>

        {/* Self-Test Strip */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {selfTestReport.checks.map((c) => (
            <div
              key={c.id}
              className={`px-3 py-2 rounded-lg border text-xs font-mono ${
                c.passed
                  ? "bg-emerald-950/30 border-emerald-500/30 text-emerald-200"
                  : "bg-rose-950/30 border-rose-500/40 text-rose-200"
              }`}
            >
              <div className="font-bold">
                [{c.passed ? "PASS" : "FAIL"}] {c.id}
              </div>
              <div className="text-[11px] opacity-80">{c.detail}</div>
            </div>
          ))}
        </div>

        {/* Append-Only Revision v2 Delta Strip */}
        <div className="mt-3 bg-slate-950/70 border border-violet-500/30 rounded-xl px-3.5 py-2.5 text-xs">
          <div className="font-mono font-bold text-violet-300 mb-1">
            REVISION V2 (APPEND_ONLY — เก็บประวัติ v1 ไว้ใน Audit Ledger):
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-300">
            {ENTITY_GRAPH_REVISION_DELTAS.map((item) => (
              <span key={item} className="text-[11px]">
                • {item}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">TOTAL_NODES</div>
          <div className="text-lg font-bold text-cyan-300 mt-1">
            {analysis.totalNodes}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">SOLID_OWNED (→)</div>
          <div className="text-lg font-bold text-emerald-300 mt-1">
            {analysis.solidDirectedCount}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">ASSOCIATION (—)</div>
          <div className="text-lg font-bold text-sky-300 mt-1">
            {analysis.solidAssociationCount}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">NEEDS_VERIFY (⇢)</div>
          <div className="text-lg font-bold text-amber-300 mt-1">
            {analysis.requiresVerificationCount}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">TERMINATED_DEAL</div>
          <div className="text-lg font-bold text-rose-300 mt-1">
            {analysis.terminatedProposalCount}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-slate-400">SOURCE_SHA256</div>
          <div className="text-xs font-bold text-violet-300 mt-2 truncate" title={analysis.sourceMermaidSha256}>
            {analysis.sourceMermaidSha256.slice(0, 12)}…
          </div>
        </div>
      </div>

      {/* Interactive SVG Flowchart Canvas + Node Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <Network className="w-4 h-4" /> แผนผังโต้ตอบ (คลิกที่โหนด A–K เพื่อตรวจสอบ)
            </h3>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
              {(
                [
                  { id: "ALL", label: "ทั้งหมด" },
                  { id: "PUBLIC_DIRECTORY_OR_ACTIVITY", label: "A4M/สาธารณะ" },
                  { id: "DOCUMENTED_OR_OWNED", label: "ความเป็นเจ้าของ/ธุรกิจ" },
                  { id: "REQUIRES_VERIFICATION", label: "ต้องตรวจสอบ" },
                  { id: "TERMINATED_PROPOSAL", label: "ยุติแล้ว" },
                ] as Array<{ id: StatusFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2 py-1 rounded border cursor-pointer transition ${
                    statusFilter === f.id
                      ? "bg-cyan-500/25 text-cyan-200 border-cyan-400/60"
                      : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-2 overflow-x-auto">
            <svg
              viewBox="0 0 960 630"
              className="w-full min-w-[740px] h-auto"
              role="img"
              aria-label="Entity Relationship Graph A4M EWBG STELLA NIVF"
            >
              <defs>
                <marker
                  id="arrow-emerald"
                  markerWidth="10"
                  markerHeight="8"
                  refX="8"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,0 L10,4 L0,8 Z" fill="#34d399" />
                </marker>
                <marker
                  id="arrow-amber"
                  markerWidth="10"
                  markerHeight="8"
                  refX="8"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,0 L10,4 L0,8 Z" fill="#f59e0b" />
                </marker>
                <marker
                  id="arrow-rose"
                  markerWidth="10"
                  markerHeight="8"
                  refX="8"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,0 L10,4 L0,8 Z" fill="#f43f5e" />
                </marker>
              </defs>

              {/* Edges */}
              {ENTITY_GRAPH_EDGES.map((edge) => {
                const src = getEntityNodeById(edge.from);
                const dst = getEntityNodeById(edge.to);
                if (!src || !dst) return null;

                const isVisible =
                  statusFilter === "ALL" || edge.status === statusFilter;
                const isIncident =
                  edge.from === selectedNodeId || edge.to === selectedNodeId;
                const isPathEdge = pathEdgeSet.has(edge.id);
                const style = getEdgeStyle(edge, isIncident || isPathEdge);

                // Compute start/end anchor adjusted toward node border
                const dx = dst.x - src.x;
                const dy = dst.y - src.y;
                const dist = Math.hypot(dx, dy) || 1;
                const padStart = Math.abs(dy) > Math.abs(dx) ? nodeH / 2 + 4 : nodeW / 2 - 4;
                const padEnd = Math.abs(dy) > Math.abs(dx) ? nodeH / 2 + 8 : nodeW / 2 + 6;
                const x1 = src.x + (dx / dist) * Math.min(padStart, dist * 0.35);
                const y1 = src.y + (dy / dist) * Math.min(padStart, dist * 0.35);
                const x2 = dst.x - (dx / dist) * Math.min(padEnd, dist * 0.35);
                const y2 = dst.y - (dy / dist) * Math.min(padEnd, dist * 0.35);
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;

                return (
                  <g
                    key={edge.id}
                    opacity={isVisible ? 1 : 0.16}
                    style={{ transition: "opacity 180ms ease" }}
                  >
                    <title>{`${edge.from} ${edge.mermaidOperator} ${edge.to}: ${edge.labelTh} [${edge.status}]`}</title>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={style.stroke}
                      strokeWidth={style.strokeWidth}
                      strokeDasharray={style.strokeDasharray}
                      markerEnd={style.marker ? `url(#${style.marker})` : undefined}
                    />
                    <rect
                      x={mx - 74}
                      y={my - 11}
                      width={148}
                      height={22}
                      rx={6}
                      fill="#020617"
                      fillOpacity={0.92}
                      stroke={style.stroke}
                      strokeWidth={isPathEdge || isIncident ? 1.2 : 0.6}
                    />
                    <text
                      x={mx}
                      y={my + 3.5}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill="#e2e8f0"
                      fontFamily="sans-serif"
                    >
                      {shortenEdgeLabel(edge.labelTh, 24)}
                    </text>
                  </g>
                );
              })}

              {/* Nodes */}
              {ENTITY_GRAPH_NODES.map((node) => {
                const isSelected = node.id === selectedNodeId;
                const isOnPath = pathNodeSet.has(node.id);
                const colors = getNodeColors(node.category, isSelected, isOnPath);
                const left = node.x - nodeW / 2;
                const top = node.y - nodeH / 2;

                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    style={{ cursor: "pointer" }}
                  >
                    <title>{`[${node.id}] ${node.title} (${node.subtitle})`}</title>
                    <rect
                      x={left}
                      y={top}
                      width={nodeW}
                      height={nodeH}
                      rx={10}
                      fill={colors.fill}
                      stroke={colors.stroke}
                      strokeWidth={colors.strokeWidth}
                    />
                    <rect
                      x={left + 8}
                      y={top + 8}
                      width={20}
                      height={18}
                      rx={4}
                      fill={colors.badgeBg}
                    />
                    <text
                      x={left + 18}
                      y={top + 20.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fill="#ffffff"
                      fontFamily="monospace"
                    >
                      {node.id}
                    </text>
                    {node.ticker && (
                      <text
                        x={left + nodeW - 8}
                        y={top + 20}
                        textAnchor="end"
                        fontSize="9"
                        fontWeight="bold"
                        fill="#fde68a"
                        fontFamily="monospace"
                      >
                        {node.ticker}
                      </text>
                    )}
                    <text
                      x={left + 10}
                      y={top + 38}
                      fontSize="10.5"
                      fontWeight="bold"
                      fill="#f8fafc"
                      fontFamily="sans-serif"
                    >
                      {shortenEdgeLabel(node.title, 26)}
                    </text>
                    <text
                      x={left + 10}
                      y={top + 52}
                      fontSize="9"
                      fill="#94a3b8"
                      fontFamily="sans-serif"
                    >
                      {shortenEdgeLabel(node.subtitle, 30)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap gap-3 text-[11px] font-mono text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-5 h-0.5 bg-sky-400" /> --- กิจกรรม/ไดเรกทอรี
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-5 h-0.5 bg-emerald-400" /> --&gt; ผู้ก่อตั้ง/เจ้าของแบรนด์/บริษัทย่อย
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-5 border-t-2 border-dashed border-amber-400" /> -.-&gt; ต้องตรวจสอบนิติบุคคล/ผู้ถือหุ้น
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-5 border-t-2 border-dashed border-rose-400" /> -.-&gt; ข้อเสนอที่ยุติแล้ว (31 มี.ค. 2025)
            </span>
          </div>
        </div>

        {/* Node Inspector & Path Tracer */}
        <div className="space-y-4">
          <div className="bg-slate-900/80 border border-cyan-500/30 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
                <GitBranch className="w-4 h-4" /> รายละเอียดโหนด [{selectedNode.id}]
              </h3>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300">
                Degree: {analysis.nodeDegrees[selectedNode.id]}
              </span>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="text-base font-bold text-slate-100">
                {selectedNode.title}
              </div>
              <div className="text-xs text-slate-300">{selectedNode.subtitle}</div>
              <div className="text-[11px] font-mono text-slate-400 pt-1">
                Category={selectedNode.category} · Jurisdiction={selectedNode.jurisdiction}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-mono text-slate-400">
                ความสัมพันธ์ที่เชื่อมต่อ ({incidentEdges.length} เส้น)
              </div>
              {incidentEdges.map((edge) => {
                const style = getEdgeStyle(edge, false);
                return (
                  <div
                    key={edge.id}
                    className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <span className="text-slate-100 font-bold">
                        {edge.from} {edge.mermaidOperator} {edge.to}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] ${style.pillClass}`}
                      >
                        {edge.status}
                      </span>
                    </div>
                    <div className="text-slate-300">{edge.labelTh}</div>
                    {edge.note && (
                      <div className="text-[11px] text-amber-300">{edge.note}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Shortest Path Tracer */}
          <div className="bg-slate-900/80 border border-amber-500/30 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-amber-300 flex items-center gap-2">
              <Route className="w-4 h-4" /> ตัวตามรอยเส้นทาง (Shortest Path)
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <label className="space-y-1">
                <span className="text-slate-400 block">ต้นทาง (Start)</span>
                <select
                  value={pathStart}
                  onChange={(e) => setPathStart(e.target.value as EntityNodeId)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200"
                >
                  {ENTITY_GRAPH_NODES.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id} — {n.title.slice(0, 18)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">ปลายทาง (End)</span>
                <select
                  value={pathEnd}
                  onChange={(e) => setPathEnd(e.target.value as EntityNodeId)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200"
                >
                  {ENTITY_GRAPH_NODES.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id} — {n.title.slice(0, 18)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs font-mono space-y-1">
              {pathResult.found ? (
                <>
                  <div className="text-amber-300 font-bold">
                    {pathResult.nodePath.join(" → ")}
                  </div>
                  <div className="text-slate-400">
                    Hops={pathResult.edgeIds.length} · Dotted/Unverified Hops=
                    {pathResult.dottedEdgesInPath}
                  </div>
                </>
              ) : (
                <div className="text-rose-300">ไม่พบเส้นทางเชื่อมโยง</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edge Verification Register Table & Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> ทะเบียนความสัมพันธ์ทั้งหมด ({filteredEdges.length}/10)
            </h3>
            <button
              onClick={() => setShowMermaid((v) => !v)}
              className="px-2.5 py-1 rounded text-xs font-mono bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
            >
              {showMermaid ? "ซ่อน Mermaid" : "ดู Mermaid ต้นฉบับ"}
            </button>
          </div>

          {showMermaid && (
            <pre className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] font-mono text-cyan-200 overflow-x-auto">
              {RAW_MERMAID_SOURCE}
            </pre>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono">
                  <th className="py-2 pr-3">LINK</th>
                  <th className="py-2 pr-3">คำอธิบายความสัมพันธ์</th>
                  <th className="py-2">สถานะการตรวจสอบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredEdges.map((edge) => {
                  const style = getEdgeStyle(edge, false);
                  return (
                    <tr key={edge.id} className="text-slate-200">
                      <td className="py-2 pr-3 font-mono font-bold whitespace-nowrap text-cyan-300">
                        {edge.from} {edge.mermaidOperator} {edge.to}
                      </td>
                      <td className="py-2 pr-3">{edge.labelTh}</td>
                      <td className="py-2 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono ${style.pillClass}`}
                        >
                          {edge.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Append-Only SHA-256 Verification Ledger */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300">
              Audit Ledger ({verify.totalEntries})
            </h3>
            <span className="text-xs font-mono text-emerald-300">
              {verify.valid ? "VALID" : "INVALID"}
            </span>
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {ledger.map((item) => (
              <div
                key={item.seq}
                className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 text-xs font-mono space-y-1"
              >
                <div className="flex items-center justify-between text-amber-300">
                  <span>
                    #{item.seq} [{item.targetRef}]
                  </span>
                  <span className="text-slate-500">
                    {item.recordedAtUtc.slice(0, 19)}Z
                  </span>
                </div>
                <div className="text-slate-200 font-sans">{item.summary}</div>
                <div className="text-[10px] text-slate-500 break-all">
                  SHA-256: {item.hash}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAppendNote} className="space-y-2 pt-2 border-t border-slate-800">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={`บันทึกหลักฐานเพิ่มเติมสำหรับโหนด ${selectedNodeId}...`}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200"
            />
            <button
              type="submit"
              className="w-full px-3 py-1.5 rounded text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              บันทึกหมายเหตุ ({selectedNodeId})
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
