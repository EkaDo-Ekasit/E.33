import React, { useState, useMemo } from "react";
import {
  ShieldCheck,
  ClipboardCheck,
  AlertTriangle,
  PlusCircle,
  Download,
  EyeOff,
  CheckCircle2,
  Gauge,
  FileText,
  FileSpreadsheet,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { toast } from "sonner";
import { computeAnalyticalSixSigma } from "../utils/populationGenetics";

interface CapaIncident {
  id: string;
  title: string;
  assayOrModule: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  rootCause: string;
  correctiveAction: string;
  owner: string;
  status: "OPEN" | "IN_REVIEW" | "VERIFIED_CLOSED";
  createdAt: string;
}

interface IsoChecklistItem {
  id: string;
  clause: string;
  requirement: string;
  verified: boolean;
}

const INITIAL_CAPA_LIST: CapaIncident[] = [
  {
    id: "CAPA-2026-001",
    title: "Thermal drift above 0.4 °C in Bio-Telemetry optical channel",
    assayOrModule: "Optical OD Dual-Trust Channel",
    severity: "MEDIUM",
    rootCause: "Ambient baseline calibration interval exceeded 12h cycle",
    correctiveAction: "Automated pre-run blank verification & drift alert threshold",
    owner: "Dr. Kittisak P.",
    status: "VERIFIED_CLOSED",
    createdAt: "2026-11-12",
  },
  {
    id: "CAPA-2026-002",
    title: "Westgard 1-3s QC rule flag on Glucose Hexokinase run",
    assayOrModule: "Clinical Chemistry Analyzer #2",
    severity: "HIGH",
    rootCause: "Reagent lot transition without re-centered mean bias offset",
    correctiveAction: "Recalibrate control target mean and verify σ ≥ 5.0 before release",
    owner: "Waranya P.",
    status: "IN_REVIEW",
    createdAt: "2026-11-14",
  },
];

const INITIAL_ISO_15189: IsoChecklistItem[] = [
  {
    id: "iso-4-2",
    clause: "ISO 15189 §5.3",
    requirement: "Equipment calibration, metrological traceability & preventative maintenance records",
    verified: true,
  },
  {
    id: "iso-5-6",
    clause: "ISO 15189 §7.3.7",
    requirement: "Internal Quality Control (IQC) & Analytical Six Sigma performance monitoring",
    verified: true,
  },
  {
    id: "iso-8-7",
    clause: "ISO 15189 §8.7",
    requirement: "Nonconformity identification, Root Cause Analysis (RCA) & CAPA effectiveness check",
    verified: true,
  },
  {
    id: "iso-8-4",
    clause: "ISO 15189 §8.4",
    requirement: "Append-only audit trail integrity & operator anonymization on external exports",
    verified: false,
  },
  {
    id: "iso-7-4",
    clause: "ISO 15189 §7.4",
    requirement: "Post-examination reporting bounds, biological reference intervals & critical alerts",
    verified: true,
  },
];

export const QualityCapaManager: React.FC = () => {
  const [teaPct, setTeaPct] = useState<number>(10.0);
  const [biasPct, setBiasPct] = useState<number>(1.2);
  const [cvPct, setCvPct] = useState<number>(1.4);
  const [assayName, setAssayName] = useState<string>("HbA1c / Cardiac Bio-Assay");

  const [anonymizeExport, setAnonymizeExport] = useState<boolean>(false);
  const [capaList, setCapaList] = useState<CapaIncident[]>(INITIAL_CAPA_LIST);
  const [isoChecklist, setIsoChecklist] = useState<IsoChecklistItem[]>(INITIAL_ISO_15189);

  // New CAPA form state
  const [newTitle, setNewTitle] = useState<string>("");
  const [newModule, setNewModule] = useState<string>("Bio-Telemetry QC");
  const [newSeverity, setNewSeverity] = useState<CapaIncident["severity"]>("MEDIUM");
  const [newRootCause, setNewRootCause] = useState<string>("");
  const [newAction, setNewAction] = useState<string>("");
  const [newOwner, setNewOwner] = useState<string>("Ekasit D.");

  const sixSigma = useMemo(
    () => computeAnalyticalSixSigma(teaPct, biasPct, cvPct),
    [teaPct, biasPct, cvPct]
  );

  // Normalized Westgard Method Decision Chart curves: %Bias/TEa = 1 - sigma * (%CV/TEa)
  const decisionChartData = useMemo(() => {
    const xPoints = [0, 0.05, 0.1, 0.1667, 0.2, 0.25, 0.3333, 0.5];
    return xPoints.map((x) => ({
      cvNorm: Number((x * 100).toFixed(2)),
      s6: Math.max(0, Number(((1 - 6 * x) * 100).toFixed(2))),
      s5: Math.max(0, Number(((1 - 5 * x) * 100).toFixed(2))),
      s4: Math.max(0, Number(((1 - 4 * x) * 100).toFixed(2))),
      s3: Math.max(0, Number(((1 - 3 * x) * 100).toFixed(2))),
      s2: Math.max(0, Number(((1 - 2 * x) * 100).toFixed(2))),
    }));
  }, []);

  const operatingPointData = useMemo(
    () => [
      {
        cvNorm: Number(Math.min(50, sixSigma.normalizedCv * 100).toFixed(2)),
        biasNorm: Number(Math.min(100, sixSigma.normalizedBias * 100).toFixed(2)),
      },
    ],
    [sixSigma]
  );

  const isoVerifiedCount = isoChecklist.filter((i) => i.verified).length;
  const isoCompliancePct = Math.round((isoVerifiedCount / isoChecklist.length) * 100);

  const maskOwner = (owner: string, idx: number) =>
    anonymizeExport ? `ANON-STAFF-${String(idx + 1).padStart(2, "0")}` : owner;

  const handleAddCapa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newRootCause.trim()) {
      toast.error("Please enter both Incident Title and Root Cause");
      return;
    }
    const nextItem: CapaIncident = {
      id: `CAPA-2026-${String(capaList.length + 1).padStart(3, "0")}`,
      title: newTitle.trim(),
      assayOrModule: newModule.trim() || "Laboratory QC",
      severity: newSeverity,
      rootCause: newRootCause.trim(),
      correctiveAction: newAction.trim() || "Pending corrective verification",
      owner: newOwner.trim() || "Lab Supervisor",
      status: "OPEN",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setCapaList((prev) => [nextItem, ...prev]);
    setNewTitle("");
    setNewRootCause("");
    setNewAction("");
    toast.success(`Logged ${nextItem.id} to CAPA Register`);
  };

  const handleCycleCapaStatus = (id: string) => {
    setCapaList((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextStatus: CapaIncident["status"] =
          item.status === "OPEN"
            ? "IN_REVIEW"
            : item.status === "IN_REVIEW"
              ? "VERIFIED_CLOSED"
              : "OPEN";
        return { ...item, status: nextStatus };
      })
    );
  };

  const handleToggleIsoItem = (id: string) => {
    setIsoChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, verified: !item.verified } : item
      )
    );
  };

  const handleExportCapaCsv = () => {
    const header = "ID,Date,Module,Severity,Title,RootCause,CorrectiveAction,Owner,Status";
    const rows = capaList.map((c, idx) =>
      [
        c.id,
        c.createdAt,
        `"${c.assayOrModule.replace(/"/g, '""')}"`,
        c.severity,
        `"${c.title.replace(/"/g, '""')}"`,
        `"${c.rootCause.replace(/"/g, '""')}"`,
        `"${c.correctiveAction.replace(/"/g, '""')}"`,
        `"${maskOwner(c.owner, idx).replace(/"/g, '""')}"`,
        c.status,
      ].join(",")
    );
    const csv = [
      `# SixSigma_Assay: ${assayName} | Sigma: ${sixSigma.sigmaMetric.toFixed(2)} | ISO_15189: ${isoCompliancePct}% | Anonymized: ${anonymizeExport ? "YES" : "NO"}`,
      header,
      ...rows,
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `quality_capa_register_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Exported CAPA register to CSV");
  };

  const handleExportCapaMarkdown = () => {
    const lines = [
      `# Quality & CAPA RCA Report (${new Date().toISOString().slice(0, 10)})`,
      "",
      `- **Assay**: ${assayName}`,
      `- **Analytical Six Sigma**: \`σ = (TEa - |Bias|) / CV = (${teaPct.toFixed(2)} - ${biasPct.toFixed(2)}) / ${cvPct.toFixed(2)} = ${sixSigma.sigmaMetric.toFixed(2)}σ\` (${sixSigma.tier})`,
      `- **ISO 15189 Readiness**: ${isoVerifiedCount}/${isoChecklist.length} (${isoCompliancePct}%)`,
      `- **Privacy Mode**: ${anonymizeExport ? "Anonymized Export Enabled" : "Standard"}`,
      "",
      "## Incident & CAPA RCA Register",
      "",
      ...capaList.map(
        (c, idx) =>
          `### ${c.id} · ${c.title}\n- **Module**: ${c.assayOrModule} | **Severity**: ${c.severity} | **Status**: ${c.status}\n- **Owner**: ${maskOwner(c.owner, idx)}\n- **Root Cause**: ${c.rootCause}\n- **Corrective Action**: ${c.correctiveAction}\n`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `quality_capa_report_${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Exported Quality & CAPA RCA report to Markdown");
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-xl font-sans text-slate-100">
      {/* Header */}
      <div className="border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-emerald-400">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100 tracking-tight">
              Quality &amp; CAPA Manager · ISO 15189 &amp; Analytical Six Sigma
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              σ = (TEa − |Bias|) / CV · Normalized Method Decision Chart · Incident RCA Register
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAnonymizeExport((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
              anonymizeExport
                ? "bg-amber-500/20 border-amber-500/50 text-amber-200"
                : "bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300"
            }`}
          >
            <EyeOff className="w-3.5 h-3.5 text-amber-400" />
            <span>{anonymizeExport ? "Anonymize: ON" : "Anonymize Export"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCapaCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportCapaMarkdown}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export MD</span>
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Top Six Sigma QC Calculator + Normalized Method Decision Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Gauge className="w-4 h-4 text-cyan-400" />
                <span>Analytical Six Sigma QC</span>
              </div>
              <span
                className={`text-xs font-mono font-semibold ${
                  sixSigma.sigmaMetric >= 5
                    ? "text-emerald-400"
                    : sixSigma.sigmaMetric >= 3
                      ? "text-amber-300"
                      : "text-rose-400"
                }`}
              >
                {sixSigma.tier}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Assay / Channel</label>
                <input
                  type="text"
                  value={assayName}
                  onChange={(e) => setAssayName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-md px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">TEa (%)</label>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    value={teaPct}
                    onChange={(e) => setTeaPct(Math.max(0.5, Number(e.target.value) || 10))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-md px-2 py-1.5 text-xs font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">|Bias| (%)</label>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    value={biasPct}
                    onChange={(e) => setBiasPct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-md px-2 py-1.5 text-xs font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">CV (%)</label>
                  <input
                    type="number"
                    step={0.1}
                    min={0.1}
                    value={cvPct}
                    onChange={(e) => setCvPct(Math.max(0.05, Number(e.target.value) || 1))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-md px-2 py-1.5 text-xs font-mono tabular-nums text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-800 font-mono tabular-nums">
              <div>
                <div className="text-[11px] text-slate-400">Sigma (σ)</div>
                <div className="text-2xl font-bold text-cyan-300">
                  {sixSigma.sigmaMetric.toFixed(2)}σ
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">%CV / TEa</div>
                <div className="text-lg font-semibold text-slate-200">
                  {(sixSigma.normalizedCv * 100).toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">%Bias / TEa</div>
                <div className="text-lg font-semibold text-slate-200">
                  {(sixSigma.normalizedBias * 100).toFixed(1)}%
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                Normalized Method Decision Chart (%CV/TEa vs %Bias/TEa)
              </h3>
              <span className="text-xs font-mono text-slate-400">
                Point: ({(sixSigma.normalizedCv * 100).toFixed(1)}%, {(sixSigma.normalizedBias * 100).toFixed(1)}%)
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={decisionChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="cvNorm"
                    type="number"
                    domain={[0, 50]}
                    stroke="#94a3b8"
                    fontSize={11}
                    tickFormatter={(v) => `${v}%`}
                    label={{ value: "%CV / TEa", position: "insideBottom", offset: -3, fill: "#94a3b8", fontSize: 11 }}
                  />
                  <YAxis
                    type="number"
                    domain={[0, 100]}
                    stroke="#94a3b8"
                    fontSize={11}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#020617",
                      borderColor: "#334155",
                      fontSize: "11px",
                      fontFamily: "monospace",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Line type="linear" dataKey="s6" name="6σ World Class" stroke="#10b981" strokeWidth={1.5} dot={false} />
                  <Line type="linear" dataKey="s5" name="5σ Excellent" stroke="#06b6d4" strokeWidth={1.5} dot={false} />
                  <Line type="linear" dataKey="s4" name="4σ Good" stroke="#f59e0b" strokeWidth={1.5} dot={false} />
                  <Line type="linear" dataKey="s3" name="3σ Marginal" stroke="#f43f5e" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
                  <Scatter
                    data={operatingPointData}
                    dataKey="biasNorm"
                    name={`Current (${sixSigma.sigmaMetric.toFixed(2)}σ)`}
                    fill="#ffffff"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* ISO 15189 Checklist + Incident / CAPA RCA Register */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* ISO 15189 Checklist */}
          <div className="lg:col-span-4 bg-slate-950 border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>ISO 15189 Checklist</span>
              </div>
              <span className="font-mono tabular-nums text-xs font-bold text-emerald-300">
                {isoVerifiedCount}/{isoChecklist.length} ({isoCompliancePct}%)
              </span>
            </div>

            <div className="space-y-2.5">
              {isoChecklist.map((item) => (
                <label
                  key={item.id}
                  className="flex items-start gap-2.5 p-2.5 rounded-md bg-slate-900/70 border border-slate-800 cursor-pointer hover:border-slate-700 transition"
                >
                  <input
                    type="checkbox"
                    checked={item.verified}
                    onChange={() => handleToggleIsoItem(item.id)}
                    className="mt-0.5 w-4 h-4 accent-emerald-400 rounded cursor-pointer"
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="font-mono font-semibold text-cyan-300">{item.clause}</div>
                    <div className="text-slate-300 leading-relaxed">{item.requirement}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* CAPA RCA Register & Entry Form */}
          <div className="lg:col-span-8 bg-slate-950 border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Incident &amp; CAPA RCA Register</span>
              </div>
              <span className="text-xs font-mono text-slate-400">
                Click status label to cycle OPEN → IN_REVIEW → VERIFIED_CLOSED
              </span>
            </div>

            <form onSubmit={handleAddCapa} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-slate-900/50 p-3 rounded-lg border border-slate-800">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Incident summary..."
                className="sm:col-span-5 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-100"
              />
              <input
                type="text"
                value={newModule}
                onChange={(e) => setNewModule(e.target.value)}
                placeholder="Assay / Module"
                className="sm:col-span-3 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-100"
              />
              <select
                value={newSeverity}
                onChange={(e) => setNewSeverity(e.target.value as CapaIncident["severity"])}
                className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
              <input
                type="text"
                value={newOwner}
                onChange={(e) => setNewOwner(e.target.value)}
                placeholder="Owner"
                className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-100"
              />
              <input
                type="text"
                value={newRootCause}
                onChange={(e) => setNewRootCause(e.target.value)}
                placeholder="Root Cause Analysis (RCA)..."
                className="sm:col-span-5 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-100"
              />
              <input
                type="text"
                value={newAction}
                onChange={(e) => setNewAction(e.target.value)}
                placeholder="Corrective & Preventive Action..."
                className="sm:col-span-5 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-100"
              />
              <button
                type="submit"
                className="sm:col-span-2 flex items-center justify-center gap-1 px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 rounded text-xs font-semibold text-emerald-200 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Log CAPA</span>
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead className="bg-slate-900/70 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-3 py-2 font-medium">ID</th>
                    <th className="px-3 py-2 font-medium">Incident &amp; RCA</th>
                    <th className="px-3 py-2 font-medium">Owner</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-slate-200">
                  {capaList.map((c, idx) => (
                    <tr key={c.id} className="hover:bg-slate-900/40 align-top">
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="text-cyan-300 font-semibold">{c.id}</div>
                        <div className="text-[10px] text-slate-500">{c.createdAt}</div>
                      </td>
                      <td className="px-3 py-2.5 font-sans space-y-1">
                        <div className="font-semibold text-slate-100">
                          {c.title} <span className="text-xs font-mono text-slate-400">· {c.assayOrModule} · {c.severity}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          RCA: {c.rootCause}
                        </div>
                        <div className="text-[11px] text-emerald-300/90">
                          CAPA: {c.correctiveAction}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-300">
                        {maskOwner(c.owner, idx)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleCycleCapaStatus(c.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                            c.status === "VERIFIED_CLOSED"
                              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                              : c.status === "IN_REVIEW"
                                ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                                : "bg-rose-500/15 border-rose-500/40 text-rose-300"
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{c.status}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
