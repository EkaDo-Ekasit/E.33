import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Compass,
  Crosshair,
  Download,
  FileSpreadsheet,
  Lock,
  MapPin,
  Navigation,
  PauseCircle,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Target,
  Trash2,
  Zap,
} from "lucide-react";
import {
  applyMagneticDeclination,
  classifyCompassAccuracy,
  CompassBookmark,
  CompassLedgerEntry,
  CompassReading,
  CompassStatus,
  CompassWaypoint,
  computeBackAzimuth,
  computeCompassDistanceMeters,
  computeForwardBearingDeg,
  computeHeadingStability,
  computeSignedTurnGuidance,
  computeSolarPosition,
  formatCompassHistoryCsv,
  formatDistanceLabel,
  headingToCardinal16,
  LIVE_COMPASS_GOVERNANCE,
  loadPersistedCompassBookmarks,
  loadPersistedCompassWaypoints,
  normalizeHeadingDeg,
  runAllLiveCompassSelfTests,
  savePersistedCompassBookmarks,
  savePersistedCompassWaypoints,
  verifyLiveCompassLedger,
} from "../utils/liveCompassCircuit";

interface LiveCompassCircuitViewProps {
  status: CompassStatus;
  reading: CompassReading | null;
  history: CompassReading[];
  ledger: CompassLedgerEntry[];
  isListening: boolean;
  smoothingEnabled: boolean;
  gpsHeadingDeg: number | null;
  gpsLat?: number | null;
  gpsLng?: number | null;
  bgWorkerTicks: number;
  errorMessage: string | null;
  onEnableCompass: () => void;
  onPauseCompass: () => void;
  onToggleSmoothing: (next: boolean) => void;
  onEmitFrame: () => void;
  onTriggerKhandhaIntake: () => void;
  onTriggerMasterExport?: () => void;
  onClearHistory: () => void;
}

const DIAL_TICKS = Array.from({ length: 72 }, (_, i) => i * 5);
const DEGREE_LABELS = [30, 60, 120, 150, 210, 240, 300, 330];
const INTERCARDINALS: ReadonlyArray<{ deg: number; label: string }> = [
  { deg: 45, label: "NE" },
  { deg: 135, label: "SE" },
  { deg: 225, label: "SW" },
  { deg: 315, label: "NW" },
];

export const LiveCompassCircuitView: React.FC<LiveCompassCircuitViewProps> = ({
  status,
  reading,
  history,
  ledger,
  isListening,
  smoothingEnabled,
  gpsHeadingDeg,
  gpsLat = null,
  gpsLng = null,
  bgWorkerTicks,
  errorMessage,
  onEnableCompass,
  onPauseCompass,
  onToggleSmoothing,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
  onClearHistory,
}) => {
  const [declinationDeg, setDeclinationDeg] = useState<number>(0);
  const [targetBearingDeg, setTargetBearingDeg] = useState<number | null>(null);
  const [manualTargetInput, setManualTargetInput] = useState<string>("");
  const [activeWaypointId, setActiveWaypointId] = useState<string | null>(null);

  const [waypoints, setWaypoints] = useState<CompassWaypoint[]>([]);
  const [wpName, setWpName] = useState("");
  const [wpLat, setWpLat] = useState("");
  const [wpLng, setWpLng] = useState("");
  const [wpFormError, setWpFormError] = useState<string | null>(null);

  const [bookmarks, setBookmarks] = useState<CompassBookmark[]>([]);
  const [bmLabel, setBmLabel] = useState("");
  const [bmNote, setBmNote] = useState("");
  const [bmFormError, setBmFormError] = useState<string | null>(null);

  const [solarClockMs, setSolarClockMs] = useState<number | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);

  useEffect(() => {
    setWaypoints(loadPersistedCompassWaypoints());
    setBookmarks(loadPersistedCompassBookmarks());
    setSolarClockMs(Date.now());
    const timer = window.setInterval(() => {
      setSolarClockMs(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const ledgerVerify = useMemo(() => verifyLiveCompassLedger(ledger), [ledger]);
  const selfTests = useMemo(() => runAllLiveCompassSelfTests(), []);
  const accuracyMeta = classifyCompassAccuracy(reading?.accuracyDeg ?? null);

  const hasRealGps =
    typeof gpsLat === "number" &&
    Number.isFinite(gpsLat) &&
    typeof gpsLng === "number" &&
    Number.isFinite(gpsLng);

  const adjustedHeadingDeg = useMemo(() => {
    if (!reading) return null;
    return applyMagneticDeclination(reading.headingDeg, declinationDeg);
  }, [reading, declinationDeg]);

  const cardinal16 = useMemo(
    () => headingToCardinal16(adjustedHeadingDeg),
    [adjustedHeadingDeg]
  );

  const backAzimuthDeg = useMemo(() => {
    if (adjustedHeadingDeg === null) return null;
    return computeBackAzimuth(adjustedHeadingDeg);
  }, [adjustedHeadingDeg]);

  const stability = useMemo(
    () => computeHeadingStability(history.slice(0, 20)),
    [history]
  );

  const solarPosition = useMemo(() => {
    if (!hasRealGps || solarClockMs === null) return null;
    return computeSolarPosition(gpsLat as number, gpsLng as number, new Date(solarClockMs));
  }, [hasRealGps, gpsLat, gpsLng, solarClockMs]);

  const activeWaypoint = useMemo(
    () => waypoints.find((w) => w.id === activeWaypointId) ?? null,
    [waypoints, activeWaypointId]
  );

  const activeWaypointMetrics = useMemo(() => {
    if (!activeWaypoint || !hasRealGps) return null;
    const bearingDeg = computeForwardBearingDeg(
      gpsLat as number,
      gpsLng as number,
      activeWaypoint.lat,
      activeWaypoint.lng
    );
    const distanceM = computeCompassDistanceMeters(
      gpsLat as number,
      gpsLng as number,
      activeWaypoint.lat,
      activeWaypoint.lng
    );
    return { bearingDeg, distanceM };
  }, [activeWaypoint, hasRealGps, gpsLat, gpsLng]);

  const effectiveTargetBearingDeg =
    activeWaypointMetrics?.bearingDeg ?? targetBearingDeg;

  const turnGuidance = useMemo(() => {
    if (adjustedHeadingDeg === null || effectiveTargetBearingDeg === null) {
      return null;
    }
    return computeSignedTurnGuidance(adjustedHeadingDeg, effectiveTargetBearingDeg, 2);
  }, [adjustedHeadingDeg, effectiveTargetBearingDeg]);

  const dialRotation = adjustedHeadingDeg !== null ? -adjustedHeadingDeg : 0;
  const bubbleX = reading?.rollGammaDeg
    ? Math.max(-28, Math.min(28, (reading.rollGammaDeg / 45) * 28))
    : 0;
  const bubbleY = reading?.pitchBetaDeg
    ? Math.max(-28, Math.min(28, (reading.pitchBetaDeg / 45) * 28))
    : 0;

  const handleLockCurrentHeading = () => {
    if (adjustedHeadingDeg === null) return;
    setActiveWaypointId(null);
    setTargetBearingDeg(adjustedHeadingDeg);
    setManualTargetInput(String(Math.round(adjustedHeadingDeg)));
  };

  const handleFlipBackAzimuth = () => {
    const base = effectiveTargetBearingDeg ?? adjustedHeadingDeg;
    if (base === null) return;
    const flipped = computeBackAzimuth(base);
    setActiveWaypointId(null);
    setTargetBearingDeg(flipped);
    setManualTargetInput(String(Math.round(flipped)));
  };

  const handleApplyManualTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(manualTargetInput);
    if (!Number.isFinite(num)) return;
    const norm = normalizeHeadingDeg(num);
    setActiveWaypointId(null);
    setTargetBearingDeg(norm);
    setManualTargetInput(String(norm));
  };

  const handleClearTarget = () => {
    setActiveWaypointId(null);
    setTargetBearingDeg(null);
    setManualTargetInput("");
  };

  const handleUseCurrentGpsForWaypoint = () => {
    if (!hasRealGps) return;
    setWpLat((gpsLat as number).toFixed(6));
    setWpLng((gpsLng as number).toFixed(6));
    setWpFormError(null);
  };

  const handleAddWaypoint = (e: React.FormEvent) => {
    e.preventDefault();
    const name = wpName.trim();
    const lat = Number(wpLat);
    const lng = Number(wpLng);
    if (!name) {
      setWpFormError("กรุณาตั้งชื่อจุดหมาย");
      return;
    }
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setWpFormError("พิกัดละติจูด/ลองจิจูดไม่ถูกต้อง (-90..90, -180..180)");
      return;
    }
    const nextWp: CompassWaypoint = {
      id: `WP-${Date.now().toString(36).toUpperCase()}`,
      name,
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
      createdAtIso: new Date().toISOString(),
    };
    const nextList = [nextWp, ...waypoints].slice(0, 30);
    setWaypoints(nextList);
    savePersistedCompassWaypoints(nextList);
    setActiveWaypointId(nextWp.id);
    setWpName("");
    setWpLat("");
    setWpLng("");
    setWpFormError(null);
  };

  const handleDeleteWaypoint = (id: string) => {
    const nextList = waypoints.filter((w) => w.id !== id);
    setWaypoints(nextList);
    savePersistedCompassWaypoints(nextList);
    if (activeWaypointId === id) {
      setActiveWaypointId(null);
    }
  };

  const handleAddBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    const bearingToSave = adjustedHeadingDeg ?? effectiveTargetBearingDeg;
    if (bearingToSave === null) {
      setBmFormError("ยังไม่มีค่ามุมจริงหรือเป้าหมายที่ตั้งไว้ให้บันทึก");
      return;
    }
    const label = bmLabel.trim() || `Bearing ${bearingToSave.toFixed(1)}°`;
    const c16 = headingToCardinal16(bearingToSave);
    const nextBm: CompassBookmark = {
      id: `BM-${Date.now().toString(36).toUpperCase()}`,
      label,
      headingDeg: bearingToSave,
      cardinalCode: c16.code,
      backAzimuthDeg: computeBackAzimuth(bearingToSave),
      source: adjustedHeadingDeg !== null && reading ? reading.source : "NONE",
      note: bmNote.trim(),
      capturedAtIso: new Date().toISOString(),
    };
    const nextList = [nextBm, ...bookmarks].slice(0, 50);
    setBookmarks(nextList);
    savePersistedCompassBookmarks(nextList);
    setBmLabel("");
    setBmNote("");
    setBmFormError(null);
  };

  const handleDeleteBookmark = (id: string) => {
    const nextList = bookmarks.filter((b) => b.id !== id);
    setBookmarks(nextList);
    savePersistedCompassBookmarks(nextList);
  };

  const handleDownloadFile = (kind: "csv" | "json") => {
    try {
      const content =
        kind === "csv"
          ? formatCompassHistoryCsv(history)
          : JSON.stringify(
              {
                exportedAtIso: new Date().toISOString(),
                governance: LIVE_COMPASS_GOVERNANCE,
                status,
                declinationDeg,
                activeTargetBearingDeg: effectiveTargetBearingDeg,
                waypoints,
                bookmarks,
                history,
                ledgerVerify,
              },
              null,
              2
            );
      const mime = kind === "csv" ? "text/csv;charset=utf-8" : "application/json";
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `compass-telemetry-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${kind}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDownloadFeedback(`ดาวน์โหลด ${kind.toUpperCase()} สำเร็จ`);
      window.setTimeout(() => setDownloadFeedback(null), 2500);
    } catch {
      setDownloadFeedback("ไม่สามารถดาวน์โหลดไฟล์ได้");
    }
  };

  const statusBadgeStyle = (() => {
    switch (status) {
      case "LIVE_TRUE_NORTH":
        return "bg-emerald-500/20 text-emerald-200 border-emerald-400/50";
      case "LIVE_RELATIVE":
      case "LIVE_GPS_COURSE":
        return "bg-cyan-500/20 text-cyan-200 border-cyan-400/50";
      case "LISTENING":
      case "PERMISSION_REQUIRED_IOS":
        return "bg-amber-500/20 text-amber-200 border-amber-400/50";
      case "PERMISSION_DENIED":
      case "UNSUPPORTED":
        return "bg-rose-500/20 text-rose-200 border-rose-400/50";
      default:
        return "bg-slate-800 text-slate-300 border-slate-700";
    }
  })();

  const statusLabelTh = (() => {
    switch (status) {
      case "LIVE_TRUE_NORTH":
        return "ทิศเหนือจริงทำงานสด (TRUE NORTH)";
      case "LIVE_RELATIVE":
        return "อ่านมุมสัมพัทธ์จากเซ็นเซอร์ (RELATIVE)";
      case "LIVE_GPS_COURSE":
        return "ใช้ทิศทางเคลื่อนที่จาก GPS (M54)";
      case "PERMISSION_REQUIRED_IOS":
        return "รอผู้ใช้แตะอนุญาตเซ็นเซอร์ (iOS)";
      case "PERMISSION_DENIED":
        return "ถูกปฏิเสธสิทธิ์เซ็นเซอร์";
      case "NO_SENSOR_DATA":
        return "อุปกรณ์นี้ไม่มีข้อมูลเซ็นเซอร์เข็มทิศ";
      case "LISTENING":
        return "เชื่อมต่อแล้ว — รอสัญญาณเซ็นเซอร์";
      case "UNSUPPORTED":
        return "เบราว์เซอร์ไม่รองรับ DeviceOrientation";
      default:
        return "รอเริ่มทำงาน";
    }
  })();

  const stabilityTone =
    stability.quality === "STEADY"
      ? "text-emerald-300 bg-emerald-500/20 border-emerald-400/40"
      : stability.quality === "MODERATE"
        ? "text-cyan-300 bg-cyan-500/20 border-cyan-400/40"
        : stability.quality === "UNSTABLE"
          ? "text-amber-300 bg-amber-500/20 border-amber-400/40"
          : "text-slate-400 bg-slate-800 border-slate-700";

  const stabilityLabelTh =
    stability.quality === "STEADY"
      ? "นิ่งแม่นยำ"
      : stability.quality === "MODERATE"
        ? "แกว่งเล็กน้อย"
        : stability.quality === "UNSTABLE"
          ? "สัญญาณสั่น / รบกวน"
          : "รอข้อมูลเพิ่ม";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-indigo-950/40 border border-indigo-500/30 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-400/40">
                MODULE 56 • PRECISION COMPASS SUITE
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${statusBadgeStyle}`}
              >
                {statusLabelTh}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-950/80 text-cyan-300 border border-slate-700">
                BG Worker: {bgWorkerTicks} ticks
              </span>
              {hasRealGps && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-emerald-950/60 text-emerald-300 border border-emerald-500/40">
                  M54 GPS Linked
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <Compass className="w-6 h-6 text-indigo-400" />
              ระบบเข็มทิศนำทางความละเอียดสูง (16-Point &amp; Waypoint Suite)
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">
              เชื่อมต่อเซ็นเซอร์ทิศทางจริง (<code className="text-cyan-300 font-mono">deviceorientationabsolute</code> /{" "}
              <code className="text-cyan-300 font-mono">webkitCompassHeading</code> / GPS Course) พร้อมชดเชยมุมเบี่ยงเบนแม่เหล็ก,
              ล็อคทิศเป้าหมาย, นำทางจุดหมาย (Waypoint Bearing), เทียบตำแหน่งดวงอาทิตย์, บันทึกจุดอ้างอิง และวัดความนิ่งสัญญาณ
              (Zero Fabricated Heading)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isListening ? (
              <button
                type="button"
                onClick={onPauseCompass}
                className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 border border-amber-400/50 transition flex items-center gap-1.5 cursor-pointer"
              >
                <PauseCircle className="w-3.5 h-3.5" /> พักเข็มทิศ
              </button>
            ) : (
              <button
                type="button"
                onClick={onEnableCompass}
                className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-400/50 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> เปิดเข็มทิศ / ขอสิทธิ์
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleSmoothing(!smoothingEnabled)}
              className={`px-3 py-2 rounded-xl text-xs font-mono font-semibold border transition cursor-pointer ${
                smoothingEnabled
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/50"
                  : "bg-slate-800 text-slate-300 border-slate-700"
              }`}
            >
              Smoothing: {smoothingEnabled ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => handleDownloadFile("csv")}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 cursor-pointer"
              title="ดาวน์โหลดประวัติเข็มทิศเป็น CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> CSV
            </button>
            <button
              type="button"
              onClick={() => handleDownloadFile("json")}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 cursor-pointer"
              title="ดาวน์โหลดข้อมูลเข็มทิศครบชุดเป็น JSON"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" /> JSON
            </button>
          </div>
        </div>

        {downloadFeedback && (
          <div className="mt-3 text-xs font-mono text-emerald-300">
            {downloadFeedback}
          </div>
        )}

        {errorMessage && (
          <div className="mt-4 bg-amber-950/45 border border-amber-500/40 rounded-xl p-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-100">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* Main Grid: Precision Compass Rose + Readouts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Live SVG Compass Dial & Target Lock Bar */}
        <div className="xl:col-span-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-6 flex flex-col items-center justify-between gap-5 shadow-lg">
          <div className="relative w-72 h-72 sm:w-[360px] sm:h-[360px]">
            {/* Fixed Lubber Line at Top (0°) */}
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[15px] border-t-rose-500 drop-shadow" />

            <svg
              viewBox="0 0 340 340"
              className="w-full h-full"
              role="img"
              aria-label="Precision 16-point compass rose dial"
            >
              {/* Outer Bezel */}
              <circle
                cx="170"
                cy="170"
                r="158"
                fill="#020617"
                stroke={reading ? "#6366f1" : "#334155"}
                strokeWidth="3"
              />
              <circle
                cx="170"
                cy="170"
                r="146"
                fill="none"
                stroke="#1e293b"
                strokeWidth="1.5"
              />
              <circle
                cx="170"
                cy="170"
                r="102"
                fill="none"
                stroke="#0f172a"
                strokeWidth="2"
              />

              {/* Rotating Dial */}
              <g
                style={{
                  transform: `rotate(${dialRotation}deg)`,
                  transformOrigin: "170px 170px",
                  transition: reading ? "transform 160ms linear" : "none",
                }}
              >
                {DIAL_TICKS.map((deg) => {
                  const isMajor = deg % 30 === 0;
                  const isMid = deg % 15 === 0 && !isMajor;
                  const rOuter = 144;
                  const rInner = isMajor ? 126 : isMid ? 132 : 138;
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const x1 = 170 + rInner * Math.cos(rad);
                  const y1 = 170 + rInner * Math.sin(rad);
                  const x2 = 170 + rOuter * Math.cos(rad);
                  const y2 = 170 + rOuter * Math.sin(rad);
                  return (
                    <line
                      key={deg}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={deg === 0 ? "#f43f5e" : isMajor ? "#e2e8f0" : "#475569"}
                      strokeWidth={deg === 0 ? 3 : isMajor ? 2 : 1}
                    />
                  );
                })}

                {/* Degree Numbers every 30° */}
                {DEGREE_LABELS.map((deg) => {
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const tx = 170 + 112 * Math.cos(rad);
                  const ty = 170 + 112 * Math.sin(rad);
                  return (
                    <text
                      key={`deg-${deg}`}
                      x={tx}
                      y={ty}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#94a3b8"
                      fontSize="10"
                      fontWeight="600"
                      fontFamily="ui-monospace, monospace"
                    >
                      {deg}
                    </text>
                  );
                })}

                {/* Intercardinal Markers (NE/SE/SW/NW) */}
                {INTERCARDINALS.map((ic) => {
                  const rad = ((ic.deg - 90) * Math.PI) / 180;
                  const tx = 170 + 92 * Math.cos(rad);
                  const ty = 170 + 92 * Math.sin(rad);
                  return (
                    <text
                      key={ic.label}
                      x={tx}
                      y={ty}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#64748b"
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="ui-monospace, monospace"
                    >
                      {ic.label}
                    </text>
                  );
                })}

                {/* Cardinal Labels */}
                <text x="170" y="62" textAnchor="middle" fill="#fb7185" fontSize="22" fontWeight="800" fontFamily="ui-monospace, monospace">
                  N
                </text>
                <text x="280" y="177" textAnchor="middle" fill="#e2e8f0" fontSize="18" fontWeight="700" fontFamily="ui-monospace, monospace">
                  E
                </text>
                <text x="170" y="294" textAnchor="middle" fill="#94a3b8" fontSize="18" fontWeight="700" fontFamily="ui-monospace, monospace">
                  S
                </text>
                <text x="60" y="177" textAnchor="middle" fill="#e2e8f0" fontSize="18" fontWeight="700" fontFamily="ui-monospace, monospace">
                  W
                </text>

                {/* North Pointer Triangle */}
                <polygon points="170,71 162,88 178,88" fill="#f43f5e" />

                {/* Solar Azimuth Bug (only rendered when real M54 GPS coords exist) */}
                {solarPosition && (() => {
                  const rad = ((solarPosition.azimuthDeg - 90) * Math.PI) / 180;
                  const sx = 170 + 148 * Math.cos(rad);
                  const sy = 170 + 148 * Math.sin(rad);
                  return (
                    <g>
                      <circle
                        cx={sx}
                        cy={sy}
                        r="8"
                        fill={solarPosition.isDaylight ? "#f59e0b" : "#334155"}
                        stroke={solarPosition.isDaylight ? "#fef08a" : "#64748b"}
                        strokeWidth="2"
                      />
                      <circle
                        cx={sx}
                        cy={sy}
                        r="3"
                        fill={solarPosition.isDaylight ? "#fef9c3" : "#94a3b8"}
                      />
                    </g>
                  );
                })()}

                {/* Target Bearing / Active Waypoint Bug */}
                {effectiveTargetBearingDeg !== null && (() => {
                  const rad = ((effectiveTargetBearingDeg - 90) * Math.PI) / 180;
                  const xTip = 170 + 136 * Math.cos(rad);
                  const yTip = 170 + 136 * Math.sin(rad);
                  const xL = 170 + 154 * Math.cos(rad - 0.065);
                  const yL = 170 + 154 * Math.sin(rad - 0.065);
                  const xR = 170 + 154 * Math.cos(rad + 0.065);
                  const yR = 170 + 154 * Math.sin(rad + 0.065);
                  return (
                    <g>
                      <line
                        x1={170 + 54 * Math.cos(rad)}
                        y1={170 + 54 * Math.sin(rad)}
                        x2={xTip}
                        y2={yTip}
                        stroke="#fbbf24"
                        strokeWidth="2"
                        strokeDasharray="4 4"
                      />
                      <polygon
                        points={`${xTip},${yTip} ${xL},${yL} ${xR},${yR}`}
                        fill="#f59e0b"
                        stroke="#fef3c7"
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                })()}
              </g>

              {/* Center Level Ring & Tilt Bubble */}
              <circle
                cx="170"
                cy="170"
                r="46"
                fill="#0f172a"
                stroke="#334155"
                strokeWidth="1.5"
              />
              <circle
                cx="170"
                cy="170"
                r="22"
                fill="none"
                stroke="#1e293b"
                strokeWidth="1"
              />
              <line x1="130" y1="170" x2="210" y2="170" stroke="#1e293b" strokeWidth="1" />
              <line x1="170" y1="130" x2="170" y2="210" stroke="#1e293b" strokeWidth="1" />
              <circle
                cx={170 + bubbleX}
                cy={170 + bubbleY}
                r="7.5"
                fill={reading ? "#10b981" : "#475569"}
                fillOpacity="0.88"
                stroke={reading ? "#6ee7b7" : "#94a3b8"}
                strokeWidth="1"
              />
            </svg>
          </div>

          {/* Primary Readout */}
          <div className="text-center space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-center gap-3">
              <div className="font-mono text-4xl sm:text-5xl font-bold text-white tracking-tight">
                {adjustedHeadingDeg !== null ? `${adjustedHeadingDeg.toFixed(1)}°` : "--°"}
              </div>
              <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/20 border border-indigo-400/40 font-mono text-sm font-bold text-indigo-200">
                {cardinal16.code}
              </span>
            </div>
            <div className="font-mono text-sm text-indigo-300 font-semibold">
              {adjustedHeadingDeg !== null
                ? cardinal16.th
                : "ยังไม่มีข้อมูลเซ็นเซอร์ทิศทางจากอุปกรณ์นี้"}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-400">
              <span>
                กลับทิศ (+180°):{" "}
                <strong className="text-slate-200">
                  {backAzimuthDeg !== null ? `${backAzimuthDeg.toFixed(1)}°` : "--°"}
                </strong>
              </span>
              {declinationDeg !== 0 && reading && (
                <span className="text-amber-300">
                  Raw: {reading.headingDeg.toFixed(1)}° ({declinationDeg > 0 ? "+" : ""}
                  {declinationDeg}° Decl.)
                </span>
              )}
              <span>
                Source: {reading ? reading.source : "NONE"} •{" "}
                {reading
                  ? reading.isTrueNorth
                    ? "TRUE NORTH"
                    : "RELATIVE / ESTIMATED"
                  : "NO_FABRICATED_HEADING=TRUE"}
              </span>
            </div>

            {/* Dial Marker Legend */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[10px] font-mono text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> ทิศเหนือ (N)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block rotate-45" /> เป้าหมาย / Waypoint
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 border border-yellow-200 inline-block" /> ตำแหน่งดวงอาทิตย์ (เมื่อมี GPS)
              </span>
            </div>
          </div>

          {/* Target Bearing Lock & Turn-Guidance Bar */}
          <div className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-300 uppercase tracking-wider">
                <Target className="w-4 h-4" />
                ล็อคทิศเป้าหมาย &amp; นำทาง (Turn Guidance)
              </div>
              {effectiveTargetBearingDeg !== null && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/20 text-amber-200 border border-amber-400/40">
                  Target: {effectiveTargetBearingDeg.toFixed(1)}° (
                  {headingToCardinal16(effectiveTargetBearingDeg).code})
                  {activeWaypoint ? ` • ${activeWaypoint.name}` : ""}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLockCurrentHeading}
                disabled={adjustedHeadingDeg === null}
                className="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 text-amber-100 border border-amber-400/40 flex items-center gap-1.5 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" /> ล็อคทิศปัจจุบัน
              </button>
              <button
                type="button"
                onClick={handleFlipBackAzimuth}
                disabled={adjustedHeadingDeg === null && effectiveTargetBearingDeg === null}
                className="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-40 text-indigo-100 border border-indigo-400/40 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> กลับทิศ (+180°)
              </button>
              <form onSubmit={handleApplyManualTarget} className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={359.9}
                  step="0.5"
                  value={manualTargetInput}
                  onChange={(e) => setManualTargetInput(e.target.value)}
                  placeholder="0–359°"
                  className="w-24 px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-900 text-white border border-slate-700 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
                >
                  ตั้งมุม
                </button>
              </form>
              {(effectiveTargetBearingDeg !== null || activeWaypointId !== null) && (
                <button
                  type="button"
                  onClick={handleClearTarget}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/40 cursor-pointer"
                >
                  ล้างเป้าหมาย
                </button>
              )}
            </div>

            {effectiveTargetBearingDeg !== null ? (
              <div className="space-y-2 pt-1">
                {turnGuidance ? (
                  <>
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span
                        className={
                          turnGuidance.direction === "ON_TARGET"
                            ? "text-emerald-300 font-bold"
                            : "text-amber-200 font-bold"
                        }
                      >
                        {turnGuidance.labelTh}
                      </span>
                      {activeWaypointMetrics && (
                        <span className="text-cyan-300">
                          ระยะทาง: {formatDistanceLabel(activeWaypointMetrics.distanceM)}
                        </span>
                      )}
                    </div>
                    <div className="relative h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-emerald-400/80 z-10" />
                      <div
                        className={`absolute top-0 bottom-0 w-3 rounded-full transition-all duration-150 ${
                          turnGuidance.direction === "ON_TARGET"
                            ? "bg-emerald-400"
                            : "bg-amber-400"
                        }`}
                        style={{
                          left: `calc(${Math.max(
                            2,
                            Math.min(98, 50 + (turnGuidance.deltaDeg / 180) * 48)
                          )}% - 6px)`,
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="text-xs font-mono text-slate-400">
                    ตั้งเป้าไว้ที่ {effectiveTargetBearingDeg.toFixed(1)}° แล้ว — รอสัญญาณเข็มทิศจริงเพื่อคำนวณทิศทางเลี้ยวซ้าย/ขวา
                    {activeWaypointMetrics && (
                      <span className="text-cyan-300 ml-2">
                        (ระยะทาง {formatDistanceLabel(activeWaypointMetrics.distanceM)})
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[11px] font-mono text-slate-500">
                ระบุมุมเป้าหมาย (0–359°), กดล็อคทิศปัจจุบัน หรือเลือก Waypoint ด้านล่างเพื่อแสดงเข็มนำทางสีเหลืองบนหน้าปัด
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Sensor Metrics, Declination, Stability, Solar, History */}
        <div className="space-y-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Navigation className="w-4 h-4 text-cyan-400" />
              ค่าเซ็นเซอร์และวงจรเชื่อมต่อ
            </h3>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
                <div className="text-slate-400">Pitch (Beta)</div>
                <div className="text-white font-bold mt-0.5">
                  {reading?.pitchBetaDeg !== null && reading?.pitchBetaDeg !== undefined
                    ? `${reading.pitchBetaDeg}°`
                    : "-"}
                </div>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
                <div className="text-slate-400">Roll (Gamma)</div>
                <div className="text-white font-bold mt-0.5">
                  {reading?.rollGammaDeg !== null && reading?.rollGammaDeg !== undefined
                    ? `${reading.rollGammaDeg}°`
                    : "-"}
                </div>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
                <div className="text-slate-400">Accuracy</div>
                <div
                  className={`font-bold mt-0.5 ${
                    accuracyMeta.tone === "emerald"
                      ? "text-emerald-300"
                      : accuracyMeta.tone === "cyan"
                        ? "text-cyan-300"
                        : accuracyMeta.tone === "amber"
                          ? "text-amber-300"
                          : "text-slate-400"
                  }`}
                >
                  {accuracyMeta.label}
                </div>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5">
                <div className="text-slate-400">M54 GPS Course</div>
                <div className="text-emerald-300 font-bold mt-0.5">
                  {gpsHeadingDeg !== null ? `${gpsHeadingDeg.toFixed(1)}°` : "NONE"}
                </div>
              </div>
            </div>

            {/* Magnetic Declination Slider */}
            <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-slate-300">ชดเชยมุมเบี่ยงเบนแม่เหล็ก (Declination)</span>
                <span className="text-amber-300 font-bold">
                  {declinationDeg > 0 ? `+${declinationDeg.toFixed(1)}°` : `${declinationDeg.toFixed(1)}°`}
                </span>
              </div>
              <input
                type="range"
                min={-30}
                max={30}
                step={0.5}
                value={declinationDeg}
                onChange={(e) => setDeclinationDeg(Number(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>-30° (W)</span>
                <button
                  type="button"
                  onClick={() => setDeclinationDeg(0)}
                  className="text-indigo-300 hover:underline cursor-pointer"
                >
                  รีเซ็ต 0°
                </button>
                <span>+30° (E)</span>
              </div>
            </div>

            {/* Heading Stability Meter */}
            <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-slate-300">ความนิ่งสัญญาณ (20 ตัวอย่างล่าสุด)</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] border ${stabilityTone}`}>
                  {stabilityLabelTh}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    stability.quality === "STEADY"
                      ? "bg-emerald-400"
                      : stability.quality === "MODERATE"
                        ? "bg-cyan-400"
                        : stability.quality === "UNSTABLE"
                          ? "bg-amber-400"
                          : "bg-slate-600"
                  }`}
                  style={{ width: `${stability.stabilityPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>Stability: {stability.stabilityPct.toFixed(1)}%</span>
                <span>Jitter: ±{stability.jitterDeg.toFixed(1)}°</span>
                <span>N={stability.sampleCount}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onEmitFrame}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" /> ส่ง S.E.33
              </button>
              <button
                type="button"
                onClick={onTriggerKhandhaIntake}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-400/40 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> เข้า Khandha
              </button>
              <button
                type="button"
                onClick={onTriggerMasterExport}
                disabled={!onTriggerMasterExport}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-200 border border-emerald-400/40 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export
              </button>
              <button
                type="button"
                onClick={onClearHistory}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/40 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> ล้างประวัติ
              </button>
            </div>
          </div>

          {/* Solar Azimuth Cross-Check */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-400" />
              เทียบทิศดวงอาทิตย์ (Solar Azimuth Cross-Check)
            </h3>
            {solarPosition ? (
              <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2">
                  <div className="text-slate-400 text-[10px]">Azimuth</div>
                  <div className="text-amber-300 font-bold">
                    {solarPosition.azimuthDeg.toFixed(1)}° {solarPosition.cardinalCode}
                  </div>
                </div>
                <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2">
                  <div className="text-slate-400 text-[10px]">Altitude</div>
                  <div className="text-white font-bold">
                    {solarPosition.altitudeDeg.toFixed(1)}°
                  </div>
                </div>
                <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2">
                  <div className="text-slate-400 text-[10px]">ช่วงเวลา</div>
                  <div
                    className={`font-bold ${
                      solarPosition.isDaylight ? "text-emerald-300" : "text-slate-400"
                    }`}
                  >
                    {solarPosition.isDaylight ? "กลางวัน" : "กลางคืน"}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-[11px] font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded-xl p-3">
                {hasRealGps
                  ? "กำลังคำนวณตำแหน่งดวงอาทิตย์..."
                  : "รอพิกัด GPS จริงจาก Module 54 เพื่อคำนวณมุมดวงอาทิตย์จริง (ไม่จำลองพิกัด)"}
              </div>
            )}
          </div>

          {/* Recent Samples */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2.5">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-indigo-400" />
              ตัวอย่างทิศทางล่าสุด ({history.length})
            </h3>
            {history.length === 0 ? (
              <div className="text-xs font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-center">
                ยังไม่มีค่าองศาจริงถูกบันทึก
              </div>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {history.slice(0, 15).map((item) => (
                  <div
                    key={item.readingId + item.capturedAtIso}
                    className="bg-slate-950/75 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-mono flex items-center justify-between"
                  >
                    <span className="text-white font-bold">
                      {item.headingDeg.toFixed(1)}° {headingToCardinal16(item.headingDeg).code}
                    </span>
                    <span className="text-slate-400">
                      {item.source === "WEBKIT_COMPASS"
                        ? "iOS"
                        : item.source === "ABSOLUTE_ORIENTATION"
                          ? "ABS"
                          : item.source === "GPS_COURSE"
                            ? "GPS"
                            : "REL"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Waypoint Navigation & Bearing Bookmarks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Waypoints */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-400" />
              นำทางจุดหมาย (Waypoints • {waypoints.length})
            </h3>
            <button
              type="button"
              onClick={handleUseCurrentGpsForWaypoint}
              disabled={!hasRealGps}
              className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-200 border border-emerald-400/40 cursor-pointer"
            >
              ใช้พิกัดปัจจุบัน (M54)
            </button>
          </div>

          <form onSubmit={handleAddWaypoint} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={wpName}
              onChange={(e) => setWpName(e.target.value)}
              placeholder="ชื่อจุดหมาย"
              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-950 text-white border border-slate-700 focus:outline-none focus:border-emerald-400"
            />
            <input
              type="number"
              step="any"
              value={wpLat}
              onChange={(e) => setWpLat(e.target.value)}
              placeholder="Lat"
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-950 text-white border border-slate-700 focus:outline-none focus:border-emerald-400"
            />
            <input
              type="number"
              step="any"
              value={wpLng}
              onChange={(e) => setWpLng(e.target.value)}
              placeholder="Lng"
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-950 text-white border border-slate-700 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              className="sm:col-span-4 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-400/40 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> เพิ่มจุดหมายนำทาง
            </button>
          </form>
          {wpFormError && (
            <div className="text-[11px] font-mono text-rose-300">{wpFormError}</div>
          )}

          {waypoints.length === 0 ? (
            <div className="text-xs font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded-xl p-4 text-center">
              ยังไม่มีจุดหมาย — เพิ่มพิกัดหรือใช้พิกัดปัจจุบันเพื่อคำนวณทิศทางและระยะทางจริง
            </div>
          ) : (
            <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
              {waypoints.map((wp) => {
                const isSelected = wp.id === activeWaypointId;
                const brg = hasRealGps
                  ? computeForwardBearingDeg(gpsLat as number, gpsLng as number, wp.lat, wp.lng)
                  : null;
                const dist = hasRealGps
                  ? computeCompassDistanceMeters(gpsLat as number, gpsLng as number, wp.lat, wp.lng)
                  : null;
                return (
                  <div
                    key={wp.id}
                    className={`rounded-xl px-3 py-2 text-[11px] font-mono border flex items-center justify-between gap-2 transition ${
                      isSelected
                        ? "bg-amber-500/15 border-amber-400/50 text-amber-100"
                        : "bg-slate-950/75 border-slate-800 text-slate-200"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveWaypointId(isSelected ? null : wp.id)}
                      className="text-left flex-1 cursor-pointer"
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        {wp.name}
                        {isSelected && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {wp.lat.toFixed(5)}, {wp.lng.toFixed(5)}
                        {brg !== null && dist !== null
                          ? ` • ${brg.toFixed(1)}° (${headingToCardinal16(brg).code}) • ${formatDistanceLabel(dist)}`
                          : " • รอพิกัด M54"}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWaypoint(wp.id)}
                      className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                      aria-label={`ลบจุดหมาย ${wp.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bearing Bookmarks */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-cyan-400" />
            สมุดบันทึกทิศทางอ้างอิง (Bearing Bookmarks • {bookmarks.length})
          </h3>

          <form onSubmit={handleAddBookmark} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={bmLabel}
              onChange={(e) => setBmLabel(e.target.value)}
              placeholder="ชื่อจุดอ้างอิง (เช่น ยอดเขาด้านหน้า)"
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-950 text-white border border-slate-700 focus:outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              value={bmNote}
              onChange={(e) => setBmNote(e.target.value)}
              placeholder="หมายเหตุ (ไม่บังคับ)"
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-950 text-white border border-slate-700 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="sm:col-span-2 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 border border-cyan-400/40 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" /> บันทึกทิศปัจจุบัน / เป้าหมายปัจจุบัน
            </button>
          </form>
          {bmFormError && (
            <div className="text-[11px] font-mono text-rose-300">{bmFormError}</div>
          )}

          {bookmarks.length === 0 ? (
            <div className="text-xs font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded-xl p-4 text-center">
              ยังไม่มีทิศทางที่บันทึกไว้ — เก็บมุมสำคัญพร้อมมุมกลับทิศ (+180°) ได้ที่นี่
            </div>
          ) : (
            <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
              {bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="bg-slate-950/75 border border-slate-800 rounded-xl px-3 py-2 text-[11px] font-mono flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveWaypointId(null);
                      setTargetBearingDeg(bm.headingDeg);
                      setManualTargetInput(String(bm.headingDeg));
                    }}
                    className="text-left flex-1 cursor-pointer"
                    title="แตะเพื่อตั้งเป็นเป้าหมายบนเข็มทิศ"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-cyan-300 font-bold">
                        {bm.headingDeg.toFixed(1)}° {bm.cardinalCode}
                      </span>
                      <span className="text-slate-200 font-semibold">{bm.label}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      กลับทิศ: {bm.backAzimuthDeg.toFixed(1)}° • Source: {bm.source}
                      {bm.note ? ` • ${bm.note}` : ""}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteBookmark(bm.id)}
                    className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                    aria-label={`ลบ ${bm.label}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Note on Honest Sensor Handling */}
      <div className="text-[11px] font-mono text-slate-400 bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-start gap-2">
        <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
        <span>
          iOS Safari ต้องกดปุ่ม &quot;เปิดเข็มทิศ / ขอสิทธิ์&quot; หนึ่งครั้งเพื่ออนุญาตเซ็นเซอร์ •
          อุปกรณ์ที่ไม่มี magnetometer จะแสดงสถานะรอเซ็นเซอร์ตามจริง ({LIVE_COMPASS_GOVERNANCE.noFabricatedHeading ? "NO_FABRICATED_HEADING=TRUE" : ""})
          • ค่าชดเชย Declination เป็นการปรับมุมโดยผู้ใช้และแสดงแยกจากค่า raw อย่างโปร่งใส
        </span>
      </div>

      {/* Bottom Row: Self-Tests & SHA-256 Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Compass Circuit Self-Tests (CMP_01..CMP_10)
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
              {selfTests.passedCount}/{selfTests.totalCount} PASS
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
            {selfTests.results.map((r) => (
              <div
                key={r.id}
                className="flex items-start justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 text-[11px] font-mono"
              >
                <div>
                  <span className="text-cyan-300 font-bold">{r.id}</span>{" "}
                  <span className="text-slate-200">{r.name}</span>
                  <div className="text-[10px] text-slate-500">{r.detail}</div>
                </div>
                <span
                  className={
                    r.passed ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"
                  }
                >
                  {r.passed ? "PASS" : "FAIL"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-violet-400" />
              SHA-256 Compass Audit Ledger
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {LIVE_COMPASS_GOVERNANCE.storage} • {ledgerVerify.headHash.slice(0, 10)}
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
            {[...ledger].reverse().slice(0, 20).map((row) => (
              <div
                key={`${row.index}-${row.entryHash}`}
                className="bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 text-[11px] font-mono space-y-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-violet-300 font-bold">
                    #{row.index} {row.category}
                  </span>
                  <span className="text-slate-500">
                    {row.entryHash.slice(0, 10)}
                  </span>
                </div>
                <div className="text-slate-200">{row.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
