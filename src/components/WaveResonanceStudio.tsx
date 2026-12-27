import React, { useState, useEffect, useRef, useMemo } from "react";
import * as d3 from "d3";
import {
  Zap,
  Activity,
  Cpu,
  Sliders,
  Play,
  Pause,
  RefreshCw,
  AlertTriangle,
  TrendingUp,
  BarChart2,
  Gauge,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import { SE33FrameData } from "../types/se33";

interface WaveResonanceStudioProps {
  streamRateHz?: number;
  isStreaming?: boolean;
  frames?: SE33FrameData[];
}

interface FrameRatePoint {
  timestamp: string;
  frameRateHz: number;
  targetHz: number;
  bottleneckThreshold: number;
}

export const WaveResonanceStudio: React.FC<WaveResonanceStudioProps> = ({
  streamRateHz = 2,
  isStreaming = true,
  frames = [],
}) => {
  const [frequencyThz, setFrequencyThz] = useState<number>(1.2); // Beta Band default (1.2 THz)
  const [phaseShiftRad, setPhaseShiftRad] = useState<number>(0.0);
  const [bandwidthGhz, setBandwidthGhz] = useState<number>(50);
  const [isAnimating, setIsAnimating] = useState<boolean>(true);
  const [resonanceIndex, setResonanceIndex] = useState<number>(0.985);

  // Frame rate history state for Recharts line chart
  const [rateHistory, setRateHistory] = useState<FrameRatePoint[]>(() => {
    const now = new Date();
    return Array.from({ length: 15 }).map((_, i) => {
      const pastTime = new Date(now.getTime() - (15 - i) * 1000);
      const timeStr = pastTime.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const base = isStreaming ? streamRateHz : 0;
      const noise = isStreaming ? (Math.random() * 0.4 - 0.2) : 0;
      return {
        timestamp: timeStr,
        frameRateHz: Math.max(0, Number((base + noise).toFixed(2))),
        targetHz: streamRateHz,
        bottleneckThreshold: 15, // 15 Hz bottleneck threshold warning line
      };
    });
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const d3SvgRef = useRef<SVGSVGElement | null>(null);
  const [probePoint, setProbePoint] = useState<{ timeFs: number; amplitude: number } | null>(null);

  // Record frame rate history every 1000ms
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const baseHz = isStreaming ? streamRateHz : 0;
      // Add realistic micro-burst jitter when streaming
      const jitter = isStreaming ? (Math.random() * 0.5 - 0.25) : 0;
      const currentRate = Math.max(0, Number((baseHz + jitter).toFixed(2)));

      setRateHistory((prev) => [
        ...prev.slice(-24), // Keep last 25 samples
        {
          timestamp: timeStr,
          frameRateHz: currentRate,
          targetHz: streamRateHz,
          bottleneckThreshold: 15,
        },
      ]);
    }, 1000);

    return () => clearInterval(timer);
  }, [streamRateHz, isStreaming]);

  // Derived metrics for throughput analytics
  const latestPoint = rateHistory[rateHistory.length - 1] || { frameRateHz: 0 };
  const currentHz = latestPoint.frameRateHz;
  const maxHzInHistory = Math.max(...rateHistory.map((p) => p.frameRateHz), 0);
  const avgHzInHistory = Number(
    (rateHistory.reduce((acc, p) => acc + p.frameRateHz, 0) / (rateHistory.length || 1)).toFixed(2)
  );
  const isNearBottleneck = currentHz >= 12;
  const isBottlenecked = currentHz >= 15;

  // Band designation determination
  const getBandInfo = (freq: number) => {
    if (freq >= 0.1 && freq < 0.5) {
      return {
        name: "ALPHA (Bio-Sync)",
        range: "0.1 THz - 0.5 THz",
        desc: "Bioelectrical Impedance & BIA Telemetry Calibration",
        color: "text-rose-400 border-rose-500/40 bg-rose-500/10",
        badge: "bg-rose-500/20 text-rose-300",
      };
    }
    if (freq >= 0.5 && freq < 1.5) {
      return {
        name: "BETA (Data-Core)",
        range: "0.5 THz - 1.5 THz",
        desc: "S.E.33 Node State Transport & Binary Ring Buffer Streams",
        color: "text-cyan-400 border-cyan-500/40 bg-cyan-500/10",
        badge: "bg-cyan-500/20 text-cyan-300",
      };
    }
    return {
      name: "GAMMA (Resonance)",
      range: "1.5 THz - 3.0 THz",
      desc: "Hardware Resonant Execution & High-Frequency Carrier Alignment",
      color: "text-purple-400 border-purple-500/40 bg-purple-500/10",
      badge: "bg-purple-500/20 text-purple-300",
    };
  };

  const band = getBandInfo(frequencyThz);

  // Energy Calculation (E = h * f) & Coordinate Wavelength / Period
  const speedOfLight = 2.99792458e8;
  const freqHz = frequencyThz * 1e12;
  const wavelengthUm = (speedOfLight / freqHz) * 1e6;
  const periodFs = (1 / freqHz) * 1e15;
  const energyJoules = 6.62607015e-34 * freqHz;
  const energyEV = energyJoules / 1.602176634e-19;
  const ekadonisEnergy = 11.675 * frequencyThz;

  const d3WavePoints = useMemo(() => {
    const windowFs = Math.max(100, periodFs * 4);
    const numPoints = 180;
    return Array.from({ length: numPoints + 1 }, (_, idx) => {
      const tFs = (idx / numPoints) * windowFs;
      const angle = (2 * Math.PI * tFs) / periodFs + phaseShiftRad;
      return {
        timeFs: tFs,
        amplitude: Math.sin(angle),
        refAmplitude: Math.sin((2 * Math.PI * tFs) / periodFs),
      };
    });
  }, [periodFs, phaseShiftRad]);

  // Render D3.js THz Sine Wave Oscilloscope with interactive crosshair probe
  useEffect(() => {
    const svgEl = d3SvgRef.current;
    if (!svgEl) return;

    const width = 760;
    const height = 210;
    const margin = { top: 16, right: 20, bottom: 30, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const maxTimeFs = d3WavePoints[d3WavePoints.length - 1]?.timeFs || 160;
    const xScale = d3.scaleLinear().domain([0, maxTimeFs]).range([0, innerW]);
    const yScale = d3.scaleLinear().domain([-1.15, 1.15]).range([innerH, 0]);

    // Grid lines
    g.append("g")
      .attr("stroke", "#1e293b")
      .attr("stroke-dasharray", "3,3")
      .call(
        d3.axisLeft(yScale).ticks(5).tickSize(-innerW).tickFormat(() => "")
      )
      .select(".domain")
      .remove();

    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(8).tickFormat((d) => `${Number(d).toFixed(0)} fs`))
      .attr("color", "#64748b")
      .attr("font-size", "10px");

    g.append("g")
      .call(d3.axisLeft(yScale).ticks(5))
      .attr("color", "#64748b")
      .attr("font-size", "10px");

    // Zero baseline
    g.append("line")
      .attr("x1", 0)
      .attr("x2", innerW)
      .attr("y1", yScale(0))
      .attr("y2", yScale(0))
      .attr("stroke", "#334155")
      .attr("stroke-width", 1);

    // Reference wave
    const refLine = d3
      .line<{ timeFs: number; refAmplitude: number }>()
      .x((d) => xScale(d.timeFs))
      .y((d) => yScale(d.refAmplitude));

    g.append("path")
      .datum(d3WavePoints)
      .attr("fill", "none")
      .attr("stroke", "#06b6d4")
      .attr("stroke-width", 1.5)
      .attr("stroke-dasharray", "4,4")
      .attr("opacity", 0.7)
      .attr("d", refLine);

    // Primary THz sine wave
    const mainLine = d3
      .line<{ timeFs: number; amplitude: number }>()
      .x((d) => xScale(d.timeFs))
      .y((d) => yScale(d.amplitude));

    g.append("path")
      .datum(d3WavePoints)
      .attr("fill", "none")
      .attr("stroke", "#c084fc")
      .attr("stroke-width", 2.2)
      .attr("d", mainLine);

    // Crosshair group
    const crosshair = g.append("g").style("display", "none");
    crosshair
      .append("line")
      .attr("class", "x-line")
      .attr("y1", 0)
      .attr("y2", innerH)
      .attr("stroke", "#22d3ee")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "3,3");
    crosshair
      .append("line")
      .attr("class", "y-line")
      .attr("x1", 0)
      .attr("x2", innerW)
      .attr("stroke", "#22d3ee")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "3,3");
    crosshair
      .append("circle")
      .attr("r", 4)
      .attr("fill", "#22d3ee")
      .attr("stroke", "#020617")
      .attr("stroke-width", 1.5);

    const bisect = d3.bisector<{ timeFs: number; amplitude: number }, number>(
      (d) => d.timeFs
    ).left;

    g.append("rect")
      .attr("width", innerW)
      .attr("height", innerH)
      .attr("fill", "transparent")
      .style("cursor", "crosshair")
      .on("mouseenter", () => crosshair.style("display", null))
      .on("mouseleave", () => {
        crosshair.style("display", "none");
        setProbePoint(null);
      })
      .on("mousemove", (event) => {
        const [mx] = d3.pointer(event);
        const tVal = xScale.invert(Math.max(0, Math.min(innerW, mx)));
        const idx = Math.min(d3WavePoints.length - 1, Math.max(0, bisect(d3WavePoints, tVal)));
        const pt = d3WavePoints[idx];
        const cx = xScale(pt.timeFs);
        const cy = yScale(pt.amplitude);
        crosshair.select(".x-line").attr("x1", cx).attr("x2", cx);
        crosshair.select(".y-line").attr("y1", cy).attr("y2", cy);
        crosshair.select("circle").attr("cx", cx).attr("cy", cy);
        setProbePoint({ timeFs: pt.timeFs, amplitude: pt.amplitude });
      });
  }, [d3WavePoints]);

  // Canvas wave animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let t = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Background grid
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1;
      const step = 30;
      for (let x = 0; x < canvas.width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      const centerY = canvas.height / 2;
      const amp = canvas.height * 0.35;
      const omega = frequencyThz * 0.08;

      // 1. Reference Baseline Wave (Cyan)
      ctx.beginPath();
      ctx.strokeStyle = "#06b6d4";
      ctx.lineWidth = 2;
      for (let x = 0; x < canvas.width; x++) {
        const y = centerY + Math.sin(x * omega + t) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 2. Target Phase-Shifted Wave (Purple)
      ctx.beginPath();
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 2;
      for (let x = 0; x < canvas.width; x++) {
        const y = centerY + Math.sin(x * omega + t + phaseShiftRad) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 3. Envelope / Intersecting Resonance Line
      ctx.beginPath();
      ctx.strokeStyle = "rgba(244, 63, 94, 0.4)";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      for (let x = 0; x < canvas.width; x++) {
        const y1 = Math.sin(x * omega + t);
        const y2 = Math.sin(x * omega + t + phaseShiftRad);
        const interference = centerY + ((y1 + y2) / 2) * amp;
        if (x === 0) ctx.moveTo(x, interference);
        else ctx.lineTo(x, interference);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      if (isAnimating) {
        t += 0.08;
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [frequencyThz, phaseShiftRad, isAnimating]);

  // Compute resonance index when phase changes
  useEffect(() => {
    const phaseMod = Math.abs(phaseShiftRad % (2 * Math.PI));
    const alignment = Math.cos(phaseMod / 2);
    setResonanceIndex(Math.max(0.01, Math.abs(alignment)));
  }, [phaseShiftRad]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-purple-500/10 border border-purple-500/30 rounded-xl text-purple-400">
            <Zap className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="font-mono text-base font-bold text-slate-100 flex items-center gap-2">
              S.E.33 Wave Resonant Dynamics & Terahertz Spectrum
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Hilbert Transform Complex Analytical Carrier Signals & Throughput Bottleneck Monitoring
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsAnimating(!isAnimating)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-mono transition border border-slate-700 cursor-pointer"
        >
          {isAnimating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {isAnimating ? "Pause Carrier Wave" : "Play Wave"}
        </button>
      </div>

      {/* Terahertz Spectrum Band Selector */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 font-mono text-xs">
        <button
          onClick={() => setFrequencyThz(0.3)}
          className={`p-3 rounded-lg border text-left transition cursor-pointer ${
            frequencyThz >= 0.1 && frequencyThz < 0.5
              ? "bg-rose-950/40 border-rose-500 text-rose-200 ring-1 ring-rose-500"
              : "bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-400"
          }`}
        >
          <div className="font-bold text-rose-300">ALPHA Band (Bio-Sync)</div>
          <div className="text-[11px] text-slate-400">0.1 THz - 0.5 THz</div>
          <div className="text-[10px] text-slate-500 mt-1">Bioelectrical Impedance & BIA</div>
        </button>

        <button
          onClick={() => setFrequencyThz(1.0)}
          className={`p-3 rounded-lg border text-left transition cursor-pointer ${
            frequencyThz >= 0.5 && frequencyThz < 1.5
              ? "bg-cyan-950/40 border-cyan-500 text-cyan-200 ring-1 ring-cyan-500"
              : "bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-400"
          }`}
        >
          <div className="font-bold text-cyan-300">BETA Band (Data-Core)</div>
          <div className="text-[11px] text-slate-400">0.5 THz - 1.5 THz</div>
          <div className="text-[10px] text-slate-500 mt-1">S.E.33 Node State Transport</div>
        </button>

        <button
          onClick={() => setFrequencyThz(2.2)}
          className={`p-3 rounded-lg border text-left transition cursor-pointer ${
            frequencyThz >= 1.5 && frequencyThz < 10
              ? "bg-purple-950/40 border-purple-500 text-purple-200 ring-1 ring-purple-500"
              : "bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-400"
          }`}
        >
          <div className="font-bold text-purple-300">GAMMA Band (Resonance)</div>
          <div className="text-[11px] text-slate-400">1.5 THz - 3.0 THz</div>
          <div className="text-[10px] text-slate-500 mt-1">Hardware Resonant Execution</div>
        </button>

        <button
          onClick={() => setFrequencyThz(25.8219)}
          className={`p-3 rounded-lg border text-left transition cursor-pointer ${
            Math.abs(frequencyThz - 25.8219) < 0.05
              ? "bg-amber-950/40 border-amber-500 text-amber-200 ring-1 ring-amber-500"
              : "bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-400"
          }`}
        >
          <div className="font-bold text-amber-300">25.8219 THz Coordinate</div>
          <div className="text-[11px] text-slate-400">λ = 11.61 µm · T = 38.727 fs</div>
          <div className="text-[10px] text-slate-500 mt-1">E = h·f ({(energyEV * 1000).toFixed(2)} meV)</div>
        </button>
      </div>

      {/* D3.js THz Sine Wave Oscilloscope with Crosshair Probe */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-slate-200">
              D3.js THz Sine Wave Oscilloscope (Crosshair Probe)
            </span>
            <span className="text-slate-400">
              f = <strong className="text-cyan-300">{frequencyThz.toFixed(4)} THz</strong> · λ ={" "}
              <strong className="text-amber-300">{wavelengthUm.toFixed(2)} µm</strong> · T ={" "}
              <strong className="text-purple-300">{periodFs.toFixed(3)} fs</strong> · E = h·f ={" "}
              <strong className="text-emerald-300">{energyEV.toFixed(5)} eV</strong>
            </span>
          </div>
          <div className="text-xs text-cyan-300 tabular-nums">
            {probePoint
              ? `Probe: t = ${probePoint.timeFs.toFixed(2)} fs · A = ${probePoint.amplitude.toFixed(4)}`
              : "Hover waveform to inspect (t fs, amplitude)"}
          </div>
        </div>
        <svg
          ref={d3SvgRef}
          viewBox="0 0 760 210"
          className="w-full h-52 bg-slate-950 rounded-lg border border-slate-800/80 block"
        />
      </div>

      {/* Live Waveform Canvas */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 font-mono">
        <div className="flex flex-wrap items-center justify-between text-xs gap-2">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-cyan-400 font-bold">
              <span className="w-3 h-0.5 bg-cyan-400" /> Reference Signal (A)
            </span>
            <span className="flex items-center gap-1.5 text-purple-400 font-bold">
              <span className="w-3 h-0.5 bg-purple-400" /> Target Signal (B)
            </span>
            <span className="flex items-center gap-1.5 text-rose-400 font-bold">
              <span className="w-3 h-0.5 bg-rose-400 border-t border-dashed" /> Envelope Interference
            </span>
          </div>

          <div className="text-slate-400 text-xs">
            Normalized Resonance Index:{" "}
            <span className={`font-bold ${resonanceIndex > 0.8 ? "text-emerald-400" : "text-amber-400"}`}>
              {(resonanceIndex * 100).toFixed(1)}% ({resonanceIndex.toFixed(3)})
            </span>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          width={800}
          height={200}
          className="w-full h-48 bg-slate-950 rounded-lg border border-slate-800/80 block"
        />
      </div>

      {/* Visual Intensity Heatmap: Frame Resonance & Signal Instability Clusters */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-4 font-mono text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-purple-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              Frame Resonance Visual Intensity Heatmap
            </h3>
            <span className="px-2 py-0.5 bg-purple-500/10 border border-purple-500/30 text-purple-300 text-[10px] rounded font-bold">
              CLUSTER ANOMALY MATRIX
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1 text-emerald-400">
              <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" /> Resonant (&ge;0.85)
            </span>
            <span className="flex items-center gap-1 text-cyan-400">
              <span className="w-2.5 h-2.5 rounded bg-cyan-500 inline-block" /> Moderate
            </span>
            <span className="flex items-center gap-1 text-amber-400">
              <span className="w-2.5 h-2.5 rounded bg-amber-500 inline-block" /> Drift
            </span>
            <span className="flex items-center gap-1 text-red-400 font-bold">
              <span className="w-2.5 h-2.5 rounded bg-red-500 inline-block animate-pulse" /> Instability (&lt;0.55)
            </span>
          </div>
        </div>

        <p className="text-slate-400 text-[11px]">
          Color-coded frame resonance matrix mapping individual received stream frames across THz frequency channels. Instability clusters highlight potential phase disruptions or corrupted payloads.
        </p>

        {/* Heatmap Cell Grid */}
        <div className="grid grid-cols-8 sm:grid-cols-16 md:grid-cols-24 lg:grid-cols-32 gap-1.5 p-3 bg-slate-900 border border-slate-800 rounded-lg">
          {(frames.length > 0 ? frames.slice(0, 64) : Array.from({ length: 64 })).map((item, idx) => {
            const frameObj = typeof item === "object" && item !== null ? (item as SE33FrameData) : null;
            
            // Determine resonance value
            let resScore = 0.95;
            if (frameObj) {
              if (!frameObj.isValid || frameObj.flagsParsed?.emergency) resScore = 0.35;
              else if (frameObj.flagsParsed?.resonant) resScore = 0.96;
              else resScore = 0.78;
            } else {
              // Simulated gradient pattern with occasional noise dip
              const base = 0.85 + Math.sin(idx * 0.3) * 0.12;
              resScore = idx % 11 === 0 ? 0.42 : base;
            }

            // Cell color determination
            let cellBg = "bg-emerald-500 shadow-emerald-500/20";
            let borderCol = "border-emerald-400/50";
            if (resScore < 0.55) {
              cellBg = "bg-red-500 animate-pulse shadow-red-500/40";
              borderCol = "border-red-400";
            } else if (resScore < 0.75) {
              cellBg = "bg-amber-500 shadow-amber-500/20";
              borderCol = "border-amber-400/50";
            } else if (resScore < 0.85) {
              cellBg = "bg-cyan-500 shadow-cyan-500/20";
              borderCol = "border-cyan-400/50";
            }

            const seqLabel = frameObj ? `#${frameObj.header.sequenceId.toString()}` : `#${2000 + idx}`;

            return (
              <div
                key={idx}
                className={`group relative h-8 rounded border ${borderCol} ${cellBg} flex items-center justify-center cursor-pointer transition transform hover:scale-110 hover:z-20`}
                title={`Frame ${seqLabel}: Resonance ${(resScore * 100).toFixed(1)}%`}
              >
                <span className="text-[9px] font-bold text-slate-950 font-mono select-none">
                  {Math.round(resScore * 99)}
                </span>

                {/* Hover Tooltip */}
                <div className="hidden group-hover:block absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-900 border border-slate-700 text-slate-200 p-2.5 rounded-lg shadow-2xl font-mono text-[11px] whitespace-nowrap z-30 pointer-events-none">
                  <div className="font-bold text-cyan-300">Frame {seqLabel}</div>
                  <div>Resonance Score: <strong className="text-white">{(resScore * 100).toFixed(1)}%</strong></div>
                  <div>Status: {resScore < 0.55 ? <span className="text-red-400 font-bold">INSTABILITY ANOMALY</span> : <span className="text-emerald-400">NORMAL RESONANCE</span>}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recharts Line Chart: Incoming Frame Rate (Hz) Throughput Analytics */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-4 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              Incoming Frame Rate (Hz) Throughput Monitor
            </h3>
            <span className="px-2 py-0.5 bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[10px] rounded font-bold">
              RECHARTS TELEMETRY
            </span>
          </div>

          {/* Metric Summary Badges */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg flex items-center gap-1.5">
              <span className="text-slate-400">Current:</span>
              <span className="text-cyan-300 font-bold">{currentHz} Hz</span>
            </div>

            <div className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg flex items-center gap-1.5">
              <span className="text-slate-400">Avg:</span>
              <span className="text-indigo-300 font-bold">{avgHzInHistory} Hz</span>
            </div>

            <div className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg flex items-center gap-1.5">
              <span className="text-slate-400">Peak:</span>
              <span className="text-purple-300 font-bold">{maxHzInHistory} Hz</span>
            </div>

            {/* Bottleneck Warning Indicator */}
            {isBottlenecked ? (
              <div className="px-2.5 py-1 bg-red-950/80 border border-red-500/80 text-red-300 font-bold rounded-lg flex items-center gap-1 animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                <span>BOTTLENECK DETECTED (&ge;15Hz)</span>
              </div>
            ) : isNearBottleneck ? (
              <div className="px-2.5 py-1 bg-amber-950/60 border border-amber-500/60 text-amber-300 font-bold rounded-lg flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>HIGH LOAD (&ge;12Hz)</span>
              </div>
            ) : (
              <div className="px-2.5 py-1 bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 font-bold rounded-lg flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-emerald-400" />
                <span>THROUGHPUT STABLE</span>
              </div>
            )}
          </div>
        </div>

        {/* Recharts Container */}
        <div className="h-56 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rateHistory} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="timestamp"
                stroke="#64748b"
                fontSize={10}
                tickLine={false}
              />
              <YAxis
                stroke="#64748b"
                fontSize={10}
                domain={[0, (dataMax: number) => Math.max(20, Math.ceil(dataMax + 2))]}
                unit="Hz"
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const hzVal = payload[0].value as number;
                    const targetVal = payload[1]?.value as number;
                    return (
                      <div className="bg-slate-900 border border-slate-700 p-2.5 rounded-lg shadow-xl font-mono text-xs space-y-1">
                        <div className="text-slate-400 font-bold border-b border-slate-800 pb-1">{label}</div>
                        <div className="text-cyan-300 flex justify-between gap-4">
                          <span>Frame Rate:</span>
                          <span className="font-bold">{hzVal} Hz</span>
                        </div>
                        <div className="text-indigo-300 flex justify-between gap-4">
                          <span>Target Config:</span>
                          <span>{targetVal} Hz</span>
                        </div>
                        <div className="text-slate-500 text-[10px] pt-0.5">
                          {hzVal >= 15 ? "⚠️ Potential Throughput Bottleneck" : "✓ Optimal Bandwidth"}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }}
                formatter={(value) => <span className="text-slate-300">{value}</span>}
              />
              {/* Reference line for throughput bottleneck threshold */}
              <ReferenceLine
                y={15}
                label={{
                  value: "Bottleneck Threshold (15 Hz)",
                  fill: "#f43f5e",
                  fontSize: 10,
                  position: "top",
                }}
                stroke="#f43f5e"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <Line
                type="monotone"
                dataKey="frameRateHz"
                name="Incoming Frame Rate (Hz)"
                stroke="#06b6d4"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#06b6d4" }}
                activeDot={{ r: 6, fill: "#38bdf8", stroke: "#0284c7" }}
                isAnimationActive={false}
              />
              <Line
                type="stepAfter"
                dataKey="targetHz"
                name="Configured Stream Target (Hz)"
                stroke="#818cf8"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Controls & Energy Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
        {/* Sliders */}
        <div className="bg-slate-950 p-4 border border-slate-800 rounded-lg space-y-4">
          <h3 className="text-slate-300 font-bold uppercase tracking-wider text-[11px] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" /> Signal Controls & Phase Alignment
          </h3>

          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>Carrier Frequency (THz):</span>
              <span className="text-cyan-300 font-bold">{frequencyThz.toFixed(2)} THz</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="3.0"
              step="0.05"
              value={frequencyThz}
              onChange={(e) => setFrequencyThz(parseFloat(e.target.value))}
              className="w-full accent-cyan-500 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>Target Phase Delta (Radians):</span>
              <span className="text-purple-300 font-bold">{phaseShiftRad.toFixed(2)} rad</span>
            </div>
            <input
              type="range"
              min="0"
              max={2 * Math.PI}
              step="0.05"
              value={phaseShiftRad}
              onChange={(e) => setPhaseShiftRad(parseFloat(e.target.value))}
              className="w-full accent-purple-500 cursor-pointer"
            />
          </div>

          <button
            onClick={() => setPhaseShiftRad(0.0)}
            className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-800 rounded-lg transition text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Auto-Align Phase (Phase Lock Delta = 0.0)
          </button>
        </div>

        {/* Energy & Physics Calculations */}
        <div className="bg-slate-950 p-4 border border-slate-800 rounded-lg space-y-3">
          <h3 className="text-slate-300 font-bold uppercase tracking-wider text-[11px] flex items-center gap-2">
            <Cpu className="w-4 h-4 text-purple-400" /> Planck Quantum Energy Metrics (E = h · f)
          </h3>

          <div className="space-y-2">
            <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-between">
              <span className="text-slate-400">Active Frequency Band:</span>
              <span className={`px-2 py-0.5 rounded font-bold text-[11px] ${band.badge}`}>
                {band.name}
              </span>
            </div>

            <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-between">
              <span className="text-slate-400">Joules Energy (E = h · f):</span>
              <span className="text-purple-300 font-bold">{energyJoules.toExponential(4)} J</span>
            </div>

            <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-between">
              <span className="text-slate-400">Photon Energy (meV):</span>
              <span className="text-cyan-300 font-bold">{(energyEV * 1000).toFixed(3)} meV</span>
            </div>

            <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-between">
              <span className="text-slate-400">Ekadonis Relative Metric:</span>
              <span className="text-emerald-300 font-bold">{ekadonisEnergy.toFixed(3)} E_ekad</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
