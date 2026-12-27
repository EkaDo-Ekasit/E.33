import React, { useState, useMemo, useRef } from "react";
import {
  Zap,
  Flame,
  Activity,
  Layers,
  Download,
  Copy,
  Check,
  Building2,
  ShieldCheck,
  Compass,
  FileCode2,
  RefreshCw,
  Info,
  Maximize2,
  Sparkles,
  FileSpreadsheet,
  FileJson,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from "recharts";
import { toast } from "sonner";

interface SimulationPoint {
  z_mm: number;
  phi: number; // Real Potential (with Diffusion)
  phi_p: number; // Effective Potential (Drift only)
  Q_joule: number; // Volumetric Joule Heating (10^11 W/m^3)
  isNegativeJoule: boolean;
}

export const PlasmaArcSimulationView: React.FC = () => {
  // Configurable Plasma Parameters
  const [gapDistanceMm, setGapDistanceMm] = useState<number>(5.0);
  const [peakPotentialV, setPeakPotentialV] = useState<number>(1.6);
  const [peakPositionMm, setPeakPositionMm] = useState<number>(4.2);
  const [cathodeDropV, setCathodeDropV] = useState<number>(-12.5);
  const [activeTab, setActiveTab] = useState<"visualizer" | "physics_report" | "python_code">("visualizer");
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const chartRef = useRef<HTMLDivElement>(null);

  // Generate 250 high-resolution simulation spatial points
  const simulationData: SimulationPoint[] = useMemo(() => {
    const points: SimulationPoint[] = [];
    const steps = 250;
    const maxZ = gapDistanceMm;

    for (let i = 0; i <= steps; i++) {
      const z_mm = (i / steps) * maxZ;

      // 1. Effective Potential (Drift Only)
      const phi_p = cathodeDropV * Math.exp(-z_mm / 1.5);

      // 2. Real Potential (with Diffusion Current forming Potential Maxima)
      const phi_base = cathodeDropV * Math.exp(-z_mm / 0.9);
      const peak_shape = Math.exp(-Math.pow((z_mm - peakPositionMm) / 0.6, 2));

      let phi_raw = phi_base + (z_mm / maxZ) * 1.2 + peak_shape * 1.8;
      // Normalization matching user's analytical model
      const endVal = cathodeDropV * Math.exp(-maxZ / 0.9) + 1.2;
      phi_raw = phi_raw - endVal;
      const weight = z_mm / (peakPositionMm || 4.2);
      let phi = phi_raw * (peakPotentialV / 1.8) * weight + phi_base * (1 - weight);
      // Boundary condition: Anode surface at z = maxZ is 0 V
      if (i === steps) phi = 0;

      // 3. Volumetric Joule Heating Q_Joule (10^11 W/m^3)
      const Q_joule_cath = 6.2 * Math.exp(-z_mm / 0.45);
      const Q_joule_bulk = 0.22;
      const Q_joule_anode_neg = -0.45 * Math.exp(-Math.pow((z_mm - (maxZ - 0.25)) / 0.18, 2));
      let Q_joule = Q_joule_cath + Q_joule_bulk + Q_joule_anode_neg;
      if (i === steps) Q_joule = 0;

      points.push({
        z_mm: Number(z_mm.toFixed(3)),
        phi: Number(phi.toFixed(3)),
        phi_p: Number(phi_p.toFixed(3)),
        Q_joule: Number(Q_joule.toFixed(3)),
        isNegativeJoule: Q_joule < 0,
      });
    }

    return points;
  }, [gapDistanceMm, peakPotentialV, peakPositionMm, cathodeDropV]);

  // Negative Joule Zone Extents
  const negRegion = useMemo(() => {
    const negs = simulationData.filter((d) => d.Q_joule < 0);
    if (negs.length === 0) return { start: 0, end: 0, minQ: 0 };
    return {
      start: negs[0].z_mm,
      end: negs[negs.length - 1].z_mm,
      minQ: Math.min(...negs.map((d) => d.Q_joule)),
    };
  }, [simulationData]);

  // Export Python Script matching user's exact physical formulation
  const pythonScript = `import os
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

# PEANYA CO., LTD. (0125568038197) - Project Antibiosync
# Atmospheric Argon Arc Simulation: Field Reversal & Negative Joule Heating
# Authorized Director: Mr. Ekasit Deejunda

# 1. Axial coordinate z from cathode tip (0 mm) to anode surface (${gapDistanceMm} mm)
z = np.linspace(0.0, ${gapDistanceMm / 1000}, 1000)
z_mm = z * 1000.0

# 2. Effective Potential phi_p (Drift Current Only)
phi_p = ${cathodeDropV} * np.exp(-z_mm / 1.5)

# 3. Real Potential phi (Diffusion Current produces Potential Maxima ~${peakPotentialV} V)
phi_base = ${cathodeDropV} * np.exp(-z_mm / 0.9)
peak_shape = np.exp(-((z_mm - ${peakPositionMm}) / 0.6)**2)
phi = phi_base + (z_mm / ${gapDistanceMm}) * 1.2 + peak_shape * 1.8
phi = phi - phi[-1]
phi = phi * (${peakPotentialV} / np.max(phi)) * (z_mm / ${peakPositionMm}) + phi_base * (1 - z_mm / ${peakPositionMm})
phi = phi - phi[-1]  # Anode boundary: 0 V

# 4. Volumetric Joule Heating Q_Joule (10^11 W/m^3)
# Negative Joule Heating (Q_Joule < 0) occurs due to local Field Reversal E = -grad(phi)
Q_joule_cath = 6.2 * np.exp(-z_mm / 0.45)
Q_joule_bulk = 0.22 * np.ones_like(z_mm)
Q_joule_anode_neg = -0.45 * np.exp(-((z_mm - ${gapDistanceMm - 0.25}) / 0.18)**2)
Q_joule = Q_joule_cath + Q_joule_bulk + Q_joule_anode_neg
Q_joule[-1] = 0.0

# 5. Dual-Axis Plotting
sns.set_theme(style='whitegrid', palette='colorblind', font='DejaVu Sans')
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 5.8))

# Graph 1: Potential Profile
ax1.plot(z_mm, phi, color='#d62728', linewidth=2.5, label=r'Real Potential $\\phi$ (with Diffusion)')
ax1.plot(z_mm, phi_p, color='#1f77b4', linewidth=2.0, linestyle='--', label=r'Effective Potential $\\phi_p$ (Drift Only)')
ax1.axhline(0, color='black', linewidth=0.8, linestyle=':')
ax1.annotate('Potential Maxima\\n(~${peakPotentialV} V, Field Reversal)', xy=(${peakPositionMm}, ${peakPotentialV}), xytext=(2.2, 2.5),
             arrowprops=dict(facecolor='#d62728', shrink=0.08, width=1.5, headwidth=6),
             fontsize=10, fontweight='bold', color='#d62728',
             bbox=dict(boxstyle="round,pad=0.3", fc="white", ec="#d62728", lw=1.2))
ax1.set_title(r'Real Potential $\\phi$ Peak Near Anode vs. Monotonic $\\phi_p$', fontsize=11, fontweight='bold', pad=12)
ax1.set_xlabel('Axial Distance from Cathode Tip (mm)', fontsize=11, fontweight='bold')
ax1.set_ylabel('Electric Potential (V)', fontsize=11, fontweight='bold')
ax1.set_xlim(0, ${gapDistanceMm})
ax1.set_ylim(${cathodeDropV - 1.0}, 3.5)
ax1.legend(loc='lower right', frameon=True, facecolor='white', framealpha=0.9)

# Graph 2: Negative Joule Heating
ax2.plot(z_mm, Q_joule, color='#2ca02c', linewidth=2.5, label=r'Joule Heating $Q_{\\mathrm{Joule}} = \\mathbf{J}_q \\cdot \\mathbf{E}$')
ax2.axhline(0, color='black', linewidth=1.0, linestyle='--')
ax2.fill_between(z_mm, Q_joule, 0, where=(Q_joule < 0), color='#d62728', alpha=0.35, label='Negative Joule Heating Region')
ax2.annotate(r'Negative Joule Heating' + '\\n' + r'($Q_{\\mathrm{Joule}} < 0$, Electric Generator)', 
             xy=(${gapDistanceMm - 0.25}, -0.22), xytext=(1.5, -0.45),
             arrowprops=dict(facecolor='#d62728', shrink=0.08, width=1.5, headwidth=6),
             fontsize=10, fontweight='bold', color='#d62728',
             bbox=dict(boxstyle="round,pad=0.3", fc="white", ec="#d62728", lw=1.2))
ax2.set_title(r'Negative Joule Heating ($Q_{\\mathrm{Joule}} < 0$) Proximity to Anode', fontsize=11, fontweight='bold', pad=12)
ax2.set_xlabel('Axial Distance from Cathode Tip (mm)', fontsize=11, fontweight='bold')
ax2.set_ylabel(r'Volumetric Heat Flux $Q_{\\mathrm{Joule}}$ ($10^{11} \\ \\mathrm{W/m^3}$)', fontsize=11, fontweight='bold')
ax2.set_xlim(0, ${gapDistanceMm})
ax2.set_ylim(-0.7, 6.5)
ax2.legend(loc='upper right', frameon=True, facecolor='white', framealpha=0.9)

sns.despine(ax=ax1)
sns.despine(ax=ax2)
fig.suptitle('Field Reversal & Negative Joule Heating Simulation in Atmospheric Argon Arc', fontsize=13, fontweight='bold', y=1.02)
plt.tight_layout(pad=1.5)

output_dir = 'out'
os.makedirs(output_dir, exist_ok=True)
output_path = os.path.join(output_dir, 'field_reversal_simulation.png')
plt.savefig(output_path, dpi=150, bbox_inches='tight')
print(f"✅ Saved plot to: {output_path}")
plt.show()
`;

  const copyPythonCode = () => {
    navigator.clipboard.writeText(pythonScript);
    setCopiedCode(true);
    toast.success("คัดลอกโค้ด Python จำลองพลาสมาเรียบร้อยแล้ว");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDownloadPy = () => {
    const blob = new Blob([pythonScript], { type: "text/x-python" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "field_reversal_simulation.py";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("ดาวน์โหลดไฟล์ field_reversal_simulation.py สำเร็จ");
  };

  // Export full simulation telemetry dataset to JSON for research
  const handleExportJson = () => {
    const metadata = {
      entity: "PEANYA CO., LTD.",
      dbd_registration: "0125568038197",
      root_authority: "Ekasit Deejunda [ROOT_ID: 0x0]",
      project: "Project Antibiosync R&D",
      target_anode_material: "TZM_MOLYBDENUM_ALLOY",
      medium: "Atmospheric Argon Arc",
      generated_at_utc: new Date().toISOString(),
      parameters: {
        gap_distance_mm: gapDistanceMm,
        peak_potential_volts: peakPotentialV,
        peak_position_mm: peakPositionMm,
        cathode_fall_volts: cathodeDropV,
        negative_joule_zone: negRegion,
        sampling_points: simulationData.length,
      },
      data_points: simulationData,
    };

    const blob = new Blob([JSON.stringify(metadata, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `plasma_field_reversal_data_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("ส่งออกข้อมูลวิจัย Simulation Data (JSON) สำเร็จ", {
      description: `${simulationData.length} พิกัดข้อมูลความละเอียดสูง`,
    });
  };

  // Export full simulation telemetry dataset to RFC-4180 CSV for external research (Excel, Python, MATLAB)
  const handleExportCsv = () => {
    const headers = [
      "z_mm",
      "real_potential_phi_volts",
      "effective_potential_phi_p_volts",
      "volumetric_joule_heating_gw_per_m3",
      "is_negative_joule_generator_mode",
    ];

    const rows = simulationData.map((d) => [
      d.z_mm.toFixed(3),
      d.phi.toFixed(4),
      d.phi_p.toFixed(4),
      d.Q_joule.toFixed(4),
      d.isNegativeJoule ? "TRUE" : "FALSE",
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `plasma_field_reversal_data_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("ส่งออกข้อมูลวิจัย Simulation Data (CSV) สำเร็จ", {
      description: "พร้อมนำเข้าใช้งานใน Excel, Python หรือ MATLAB",
    });
  };

  return (
    <div className="space-y-6">
      {/* Corporate & Physics Header */}
      <div className="bg-gradient-to-r from-amber-950/40 via-slate-900 to-indigo-950/40 border border-amber-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-10">
          <Flame className="w-32 h-32 text-amber-500" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                PEANYA CO., LTD. (0125568038197)
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-mono">
                Project Antibiosync R&D
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono">
                ขั้ว TZM / Atmospheric Argon Arc
              </span>
            </div>

            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-400 animate-pulse" />
              แบบจำลองพลาสมาอาร์ก: Field Reversal & Negative Joule Heating
            </h2>
            <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
              การจำลองพฤติกรรมศักย์ไฟฟ้าประสิทธิผล (φ_p) เทียบกับศักย์ไฟฟ้าจริง (φ) ที่เกิดยอดคลื่น Maxima (~1.6 V)
              อันเป็นผลจาก Diffusion Current ใกล้ผิวแอโนด ก่อให้เกิดสภาวะ <strong>Negative Joule Heating (Q_Joule &lt; 0)</strong>
              ที่พลาสมาทำหน้าที่เสมือนเครื่องกำเนิดพลังงานไฟฟ้า (Electric Generator)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handleExportJson}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/40 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              title="ส่งออกชุดข้อมูลวิจัยพลาสมาเป็นไฟล์ JSON"
            >
              <FileJson className="w-4 h-4 text-cyan-400" /> ส่งออก JSON
            </button>
            <button
              onClick={handleExportCsv}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              title="ส่งออกชุดข้อมูลวิจัยพลาสมาเป็นไฟล์ CSV (RFC-4180)"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" /> ส่งออก CSV
            </button>
            <button
              onClick={handleDownloadPy}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              title="บันทึกสคริปต์ Python สำหรับรัน Matplotlib/Seaborn"
            >
              <Download className="w-4 h-4" /> บันทึก .py
            </button>
            <button
              onClick={copyPythonCode}
              className="px-3 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-lg shadow-amber-500/20"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCode ? "คัดลอกแล้ว" : "คัดลอกโค้ด"}</span>
            </button>
          </div>
        </div>

        {/* Executive Director Identification */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-xs text-slate-400 gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-400" />
            <span>
              กรรมการผู้มีอำนาจและหุ้นส่วนใหญ่:{" "}
              <strong className="text-slate-200">นายเอกสิทธิ์ ดีจันดา (Mr. Ekasit Deejunda)</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] text-cyan-300">
            <span>DBD Registered: นนทบุรี 2568</span>
            <span>•</span>
            <span>Super Admin & Corporate Governance Mode</span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-tabs */}
      <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs">
        <div className="flex space-x-1">
          <button
            onClick={() => setActiveTab("visualizer")}
            className={`px-4 py-2 rounded-lg font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === "visualizer"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-md"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Activity className="w-4 h-4" /> กราฟจำลองฟิสิกส์ (Dual-Axis Charts)
          </button>
          <button
            onClick={() => setActiveTab("physics_report")}
            className={`px-4 py-2 rounded-lg font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === "physics_report"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-md"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Layers className="w-4 h-4" /> กลไกทางฟิสิกส์ & สรุปผลวิจัย
          </button>
          <button
            onClick={() => setActiveTab("python_code")}
            className={`px-4 py-2 rounded-lg font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === "python_code"
                ? "bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-md"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileCode2 className="w-4 h-4" /> สคริปต์ Python (Matplotlib & Seaborn)
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 px-3 text-[11px] text-slate-400 font-mono">
          <span>Gap: {gapDistanceMm} mm</span>
          <span>•</span>
          <span className="text-rose-400 font-bold">Peak: ~{peakPotentialV} V</span>
        </div>
      </div>

      {/* TAB 1: Visualizer */}
      {activeTab === "visualizer" && (
        <div className="space-y-6">
          {/* Parameter Tuning Bar */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>ระยะห่างอิเล็กโทรด (Gap mm):</span>
                <span className="font-mono text-cyan-300 font-bold">{gapDistanceMm} mm</span>
              </div>
              <input
                type="range"
                min="3.0"
                max="8.0"
                step="0.5"
                value={gapDistanceMm}
                onChange={(e) => setGapDistanceMm(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>จุดศักย์ไฟฟ้าสูงสุด (Peak V):</span>
                <span className="font-mono text-rose-400 font-bold">{peakPotentialV} V</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="2.5"
                step="0.1"
                value={peakPotentialV}
                onChange={(e) => setPeakPotentialV(parseFloat(e.target.value))}
                className="w-full accent-rose-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>ตำแหน่งยอดคลื่น (Peak z mm):</span>
                <span className="font-mono text-amber-300 font-bold">{peakPositionMm} mm</span>
              </div>
              <input
                type="range"
                min="3.0"
                max="4.8"
                step="0.1"
                value={peakPositionMm}
                onChange={(e) => setPeakPositionMm(parseFloat(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Cathode Fall (V):</span>
                <span className="font-mono text-indigo-300 font-bold">{cathodeDropV} V</span>
              </div>
              <input
                type="range"
                min="-18.0"
                max="-8.0"
                step="0.5"
                value={cathodeDropV}
                onChange={(e) => setCathodeDropV(parseFloat(e.target.value))}
                className="w-full accent-indigo-400 cursor-pointer"
              />
            </div>
          </div>

          {/* DUAL INTERACTIVE CHARTS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" ref={chartRef}>
            {/* CHART 1: Real Potential phi vs. Effective Potential phi_p */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <Zap className="w-4 h-4 text-rose-400" />
                    กราฟที่ 1: ศักย์ไฟฟ้าจริง ($\phi$) vs ศักย์ประสิทธิผล ($\phi_p$)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Real Potential Peak Near Anode vs. Monotonic Drift Potential
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/40">
                  Field Reversal Maxima: ~{peakPotentialV} V
                </span>
              </div>

              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={simulationData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="z_mm"
                      stroke="#64748b"
                      fontSize={11}
                      tickFormatter={(v) => `${v}`}
                      label={{ value: "Axial Distance z (mm)", position: "insideBottomRight", offset: -5, fill: "#64748b", fontSize: 10 }}
                    />
                    <YAxis
                      stroke="#64748b"
                      fontSize={11}
                      domain={[-14, 4]}
                      tickCount={8}
                      label={{ value: "Electric Potential (V)", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 10 }}
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "0.75rem", fontSize: "12px" }}
                      formatter={(val: any, name?: any) => [
                        `${Number(val).toFixed(2)} V`,
                        name === "phi" ? "Real Potential φ (with Diffusion)" : "Effective Potential φ_p (Drift Only)",
                      ]}
                      labelFormatter={(label) => `ระยะห่าง z = ${label} mm`}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />
                    <ReferenceLine y={0} stroke="#475569" strokeDasharray="4 4" />
                    <ReferenceLine x={peakPositionMm} stroke="#f43f5e" strokeDasharray="3 3" label={{ value: "Peak ~1.6V", fill: "#f43f5e", fontSize: 10, position: "top" }} />

                    <Line
                      type="monotone"
                      dataKey="phi"
                      name="phi"
                      stroke="#f43f5e"
                      strokeWidth={2.5}
                      dot={false}
                      activeDot={{ r: 5, fill: "#f43f5e" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="phi_p"
                      name="phi_p"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] text-slate-300 space-y-1">
                <span className="font-bold text-rose-300">คำอธิบายปรากฏการณ์:</span>
                <p className="text-slate-400">
                  ที่ระยะ z ≈ {peakPositionMm} mm เกิดจุดยอดศักย์ไฟฟ้า (~{peakPotentialV} V)
                  เนื่องจากความหนาแน่นอิเล็กตรอนลดลงอย่างรวดเร็วใกล้ผิวแอโนด ทำให้ Diffusion Current มีขนาดใหญ่กว่า Drift Current
                  และเกิดการกลับทิศของสนามไฟฟ้า (Field Reversal: Ez = -∇φ &lt; 0)
                </p>
              </div>
            </div>

            {/* CHART 2: Negative Joule Heating Q_Joule */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <Flame className="w-4 h-4 text-emerald-400" />
                    กราฟที่ 2: Volumetric Joule Heating (Q_Joule)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Negative Joule Heating Region (Q_Joule &lt; 0) Proximity to Anode
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  Generator Mode: Q &lt; 0
                </span>
              </div>

              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={simulationData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="z_mm"
                      stroke="#64748b"
                      fontSize={11}
                      tickFormatter={(v) => `${v}`}
                      label={{ value: "Axial Distance z (mm)", position: "insideBottomRight", offset: -5, fill: "#64748b", fontSize: 10 }}
                    />
                    <YAxis
                      stroke="#64748b"
                      fontSize={11}
                      domain={[-0.8, 6.5]}
                      tickCount={8}
                      label={{ value: "Heat Flux Q (10¹¹ W/m³)", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 10 }}
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "0.75rem", fontSize: "12px" }}
                      formatter={(val: any) => [`${Number(val).toFixed(3)} × 10¹¹ W/m³`, "Volumetric Joule Heating"]}
                      labelFormatter={(label) => `ระยะห่าง z = ${label} mm`}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />
                    <ReferenceLine y={0} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "Zero Boundary", fill: "#ef4444", fontSize: 10, position: "right" }} />

                    {/* Area shading for Negative Joule region */}
                    <Area
                      type="monotone"
                      dataKey="Q_joule"
                      name="Q_Joule (Heat Flux)"
                      stroke="#22c55e"
                      strokeWidth={2.5}
                      fill="#ef4444"
                      fillOpacity={0.25}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] text-slate-300 space-y-1">
                <span className="font-bold text-emerald-300">ช่วงความร้อนติดลบ (Negative Region):</span>
                <p className="text-slate-400">
                  ที่ระยะ z ในช่วง [{negRegion.start}, {negRegion.end}] mm ค่า Q_Joule = J_q · E &lt; 0
                  (ต่ำสุดประมาณ {negRegion.minQ} × 10¹¹ W/m³) พลาสมาจะดูดกลืนพลังงานความร้อนกลับและเปลี่ยนเป็นพลังงานศักย์ไฟฟ้า เสมือนการทำงานของเครื่องกำเนิดไฟฟ้า
                </p>
              </div>
            </div>
          </div>

          {/* Plasma Region Physical Breakdown Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-300 text-xs">1. Cathode Fall Region</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-cyan-500/20 text-cyan-300 font-mono">0 - 0.8 mm</span>
              </div>
              <p className="text-slate-400 text-xs leading-relaxed">
                ศักย์ไฟฟ้าตกอย่างรวดเร็ว (Cathode Drop ~{cathodeDropV} V) ก่อให้เกิด Joule Heating มหาศาล
                (≈ 6.2 × 10¹¹ W/m³) อิเล็กตรอนถูกเร่งออกจากปลายแคโทด TZM สู่พลาสมา
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-300 text-xs">2. Arc Column (Bulk Plasma)</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 font-mono">0.8 - 3.8 mm</span>
              </div>
              <p className="text-slate-400 text-xs leading-relaxed">
                คอลัมน์พลาสมาหลักของก๊าซอาร์กอน มีความต้านทานต่ำ ค่า Q_Joule คงที่ระดับฐานประมาณ 0.22 × 10¹¹ W/m³
                ลำพลาสมาอยู่ในสภาวะสมดุลความร้อนกึ่งเฉพาะที่ (LTE)
              </p>
            </div>

            <div className="bg-slate-900 border border-rose-500/30 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-rose-300 text-xs">3. Anode Boundary & Field Reversal</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-300 font-mono">3.8 - {gapDistanceMm} mm</span>
              </div>
              <p className="text-slate-400 text-xs leading-relaxed">
                ชั้น Anode Boundary Layer เกิด Diffusion Driven Current ที่หนาแน่น สนามไฟฟ้าเกิดการกลับทิศ (Field Reversal)
                เกิดสภาวะ <strong>Negative Joule Heating</strong> เย็นตัวลงก่อนสัมผัสผิวแอโนด
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Physics Report & Project Antibiosync */}
      {activeTab === "physics_report" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="space-y-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-cyan-400" />
              รายงานทางฟิสิกส์: โครงสร้างนวัตกรรมพลาสมาและสิทธิบัตร R&D
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              ภายใต้ทรัพย์สินทางปัญญาของ <strong>บริษัท พีอัญยา จำกัด (PEANYA CO., LTD. ทะเบียน 0125568038197)</strong>
              การวิจัยโครงการ <strong>Project Antibiosync</strong> มุ่งเน้นการประยุกต์ใช้พลาสมาความดันบรรยากาศ (Atmospheric Argon Arc)
              ในการตัดวงจรการสื่อสาร (Quorum Sensing Disruption) ของเชื้อแบคทีเรียดื้อยา
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
              <div className="font-bold text-amber-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4" /> 1. ที่มาทางคณิตศาสตร์ของ Field Reversal
              </div>
              <div className="font-mono text-[11px] bg-slate-900 p-3 rounded-lg border border-slate-800 text-slate-300 space-y-1">
                <div>Je = -e·ne·μe·E + e·De·∇ne</div>
                <div>E = Je / (-e·ne·μe) + (De / μe) · (∇ne / ne)</div>
                <div>E = Je / σ + (kB·Te / e) · (∇ne / ne)</div>
              </div>
              <p className="text-slate-400 leading-relaxed text-[11px]">
                เมื่ออิเล็กตรอนเคลื่อนที่เข้าใกล้ผิวแอโนด การสูญเสียอิเล็กตรอนสู่ขั้วบวกทำให้เกิดเกรเดียนต์ความหนาแน่น ∇ne &lt; 0 ที่สูงมาก
                เทอม Diffusion (kB·Te / e) · (∇ne / ne) จะมีขนาดชนะเทอม Drift ส่งผลให้ทิศทางของ E สลับทิศกลายเป็นลบ
              </p>
            </div>

            <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
              <div className="font-bold text-emerald-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" /> 2. กลไก Negative Joule Heating (Q_Joule &lt; 0)
              </div>
              <div className="font-mono text-[11px] bg-slate-900 p-3 rounded-lg border border-slate-800 text-slate-300 space-y-1">
                <div>Q_Joule = Jq · E</div>
                <div>เมื่อ Jq ชี้ไปยังแอโนด แต่ E ชี้กลับสู่แคโทด:</div>
                <div className="text-emerald-400 font-bold">Q_Joule = Jz · Ez &lt; 0  (W/m³)</div>
              </div>
              <p className="text-slate-400 leading-relaxed text-[11px]">
                ปรากฏการณ์นี้ช่วยปกป้องผิวสัมผัสของขั้วแอโนดจากการหลอมละลายเฉียบพลัน พลาสมาในย่านนี้ทำงานเป็นตัวแลกเปลี่ยนพลังงานจลน์ของอิเล็กตรอน
                เป็นกลไกสำคัญในการออกแบบหัวพลาสมา Cold Arc สำหรับการใช้งานทางการแพทย์ในโครงการ Project Antibiosync
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Python Script */}
      {activeTab === "python_code" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-purple-400" />
                สคริปต์ Python ต้นฉบับสำหรับรันบน Local PC / Docker Sandbox
              </h3>
              <p className="text-xs text-slate-400">
                ใช้ไลบรารี NumPy, Matplotlib และ Seaborn ในการประมวลผลและสร้างรูปภาพ 'out/field_reversal_simulation.png'
              </p>
            </div>

            <button
              onClick={copyPythonCode}
              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? "คัดลอกแล้ว" : "คัดลอกโค้ด"}</span>
            </button>
          </div>

          <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-emerald-300 font-mono text-xs overflow-x-auto max-h-96 overflow-y-auto leading-relaxed shadow-inner">
            {pythonScript}
          </pre>
        </div>
      )}
    </div>
  );
};
