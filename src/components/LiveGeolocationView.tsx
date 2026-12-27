import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
} from "@vis.gl/react-google-maps";
import {
  AlertTriangle,
  CheckCircle2,
  CloudSun,
  Compass,
  Copy,
  Crosshair,
  Download,
  Lock,
  MapPin,
  Navigation,
  PauseCircle,
  Play,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { SE33FrameData } from "../types/se33";
import {
  BrowserPermissionState,
  DEFAULT_OVERVIEW_CENTER,
  formatAccuracyLabel,
  formatCoordinates,
  GeoFixRecord,
  GeolocationAccessStatus,
  LIVE_GEOLOCATION_GOVERNANCE,
  LiveGeolocationLedgerEntry,
  LocalWeatherSnapshot,
  runAllLiveGeolocationSelfTests,
  verifyLiveGeolocationLedger,
} from "../utils/liveGeolocation";

interface LiveGeolocationViewProps {
  status: GeolocationAccessStatus;
  permissionState: BrowserPermissionState;
  errorMessage: string | null;
  fixes: GeoFixRecord[];
  weather: LocalWeatherSnapshot | null;
  ledger: LiveGeolocationLedgerEntry[];
  isWatching: boolean;
  highAccuracy: boolean;
  weatherLoading: boolean;
  onToggleHighAccuracy: (next: boolean) => void;
  onRequestLocation: () => void;
  onToggleWatch: () => void;
  onFetchWeather: () => void;
  onEmitFrame: () => void;
  onTriggerKhandhaIntake: () => void;
  onTriggerMasterExport?: () => void;
  onClearHistory: () => void;
  onEmitDirectFrame?: (frame: SE33FrameData) => void;
}

interface GoogleCircleInstance {
  setCenter: (center: { lat: number; lng: number }) => void;
  setRadius: (radius: number) => void;
  setMap: (map: unknown) => void;
}

interface GoogleMapsGlobal {
  maps?: {
    Circle?: new (options: {
      map: unknown;
      strokeColor: string;
      strokeOpacity: number;
      strokeWeight: number;
      fillColor: string;
      fillOpacity: number;
      clickable: boolean;
    }) => GoogleCircleInstance;
  };
}

const AccuracyCircleOverlay: React.FC<{
  lat: number;
  lng: number;
  radiusMeters: number;
}> = ({ lat, lng, radiusMeters }) => {
  const map = useMap();
  const circleRef = useRef<GoogleCircleInstance | null>(null);

  useEffect(() => {
    const g =
      typeof window !== "undefined"
        ? (window as unknown as { google?: GoogleMapsGlobal }).google
        : undefined;
    const CircleCtor = g?.maps?.Circle;
    if (!map || !CircleCtor) return;
    if (!circleRef.current) {
      circleRef.current = new CircleCtor({
        map,
        strokeColor: "#06b6d4",
        strokeOpacity: 0.75,
        strokeWeight: 1.5,
        fillColor: "#06b6d4",
        fillOpacity: 0.14,
        clickable: false,
      });
    }
    circleRef.current.setCenter({ lat, lng });
    circleRef.current.setRadius(Math.max(5, Math.min(radiusMeters, 50000)));
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, [map, lat, lng, radiusMeters]);

  return null;
};

export const LiveGeolocationView: React.FC<LiveGeolocationViewProps> = ({
  status,
  permissionState,
  errorMessage,
  fixes,
  weather,
  ledger,
  isWatching,
  highAccuracy,
  weatherLoading,
  onToggleHighAccuracy,
  onRequestLocation,
  onToggleWatch,
  onFetchWeather,
  onEmitFrame,
  onTriggerKhandhaIntake,
  onTriggerMasterExport,
  onClearHistory,
}) => {
  const isBrowser = typeof window !== "undefined";
  const mapsApiKey =
    (import.meta as unknown as { env?: Record<string, string | undefined> })
      .env?.VITE_GOOGLE_MAPS_API_KEY ?? "";

  const latestFix = fixes[0] ?? null;
  const accuracyMeta = formatAccuracyLabel(latestFix?.accuracyMeters ?? null);
  const ledgerVerify = useMemo(
    () => verifyLiveGeolocationLedger(ledger),
    [ledger]
  );
  const selfTestReport = useMemo(() => runAllLiveGeolocationSelfTests(), []);

  const [cameraCenter, setCameraCenter] = useState<{ lat: number; lng: number }>(
    () =>
      latestFix
        ? { lat: latestFix.lat, lng: latestFix.lng }
        : { lat: DEFAULT_OVERVIEW_CENTER.lat, lng: DEFAULT_OVERVIEW_CENTER.lng }
  );
  const [cameraZoom, setCameraZoom] = useState<number>(() =>
    latestFix ? 16 : 6
  );
  const [infoOpen, setInfoOpen] = useState<boolean>(true);
  const lastCenteredFixIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!latestFix) return;
    if (lastCenteredFixIdRef.current !== latestFix.fixId) {
      lastCenteredFixIdRef.current = latestFix.fixId;
      setCameraCenter({ lat: latestFix.lat, lng: latestFix.lng });
      setCameraZoom((prev) => (prev < 13 ? 16 : prev));
    }
  }, [latestFix]);

  const handleRecenter = () => {
    if (latestFix) {
      setCameraCenter({ lat: latestFix.lat, lng: latestFix.lng });
      setCameraZoom(16);
      setInfoOpen(true);
      toast.info("จัดกึ่งกลางแผนที่ไปที่ตำแหน่งปัจจุบันแล้ว");
    } else {
      setCameraCenter({
        lat: DEFAULT_OVERVIEW_CENTER.lat,
        lng: DEFAULT_OVERVIEW_CENTER.lng,
      });
      setCameraZoom(6);
    }
  };

  const handleCopyCoords = async () => {
    if (!latestFix) {
      toast.error("ยังไม่มีพิกัดจริงให้คัดลอก");
      return;
    }
    const text = `${latestFix.lat}, ${latestFix.lng}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("คัดลอกพิกัดแล้ว", { description: text });
    } catch {
      toast.error("ไม่สามารถคัดลอกลงคลิปบอร์ดได้");
    }
  };

  const statusBadgeStyle = (() => {
    switch (status) {
      case "GRANTED":
      case "WATCHING":
        return "bg-emerald-500/20 text-emerald-200 border-emerald-400/60";
      case "REQUESTING":
        return "bg-cyan-500/20 text-cyan-200 border-cyan-400/60";
      case "PERMISSION_DENIED":
      case "UNSUPPORTED":
      case "ERROR":
        return "bg-rose-500/20 text-rose-200 border-rose-400/60";
      case "TIMEOUT":
      case "POSITION_UNAVAILABLE":
        return "bg-amber-500/20 text-amber-200 border-amber-400/60";
      default:
        return "bg-slate-800 text-slate-300 border-slate-700";
    }
  })();

  const statusLabelTh = (() => {
    switch (status) {
      case "WATCHING":
        return "ติดตามตำแหน่งสด (WATCHING)";
      case "GRANTED":
        return "ได้รับตำแหน่งปัจจุบันแล้ว";
      case "REQUESTING":
        return "กำลังขอสิทธิ์เข้าถึงตำแหน่ง...";
      case "PERMISSION_DENIED":
        return "ถูกปฏิเสธสิทธิ์ตำแหน่ง";
      case "POSITION_UNAVAILABLE":
        return "ไม่พบสัญญาณตำแหน่ง";
      case "TIMEOUT":
        return "หมดเวลารอพิกัด";
      case "UNSUPPORTED":
        return "อุปกรณ์/บริบทไม่รองรับ";
      case "ERROR":
        return "เกิดข้อผิดพลาด";
      default:
        return "รอขอสิทธิ์เข้าถึงตำแหน่ง";
    }
  })();

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-emerald-950/35 border border-emerald-500/30 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                MODULE 54 • LIVE GEOLOCATION
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${statusBadgeStyle}`}>
                {statusLabelTh}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-950/80 text-slate-300 border border-slate-700">
                Permission: {permissionState.toUpperCase()}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <Compass className="w-6 h-6 text-emerald-400" />
              ระบบเข้าถึงตำแหน่งปัจจุบันขณะเข้าแอพพลิเคชัน
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">
              ดึงพิกัดจริงอัตโนมัติทันทีเมื่อเปิดแอพผ่าน{" "}
              <code className="text-cyan-300 font-mono">navigator.geolocation</code>{" "}
              แสดงตำแหน่งพร้อมวงรัศมีความแม่นยำบน Google Maps (Zero Fake Coordinates —
              ไม่สร้างพิกัดจำลองหากผู้ใช้ปฏิเสธสิทธิ์หรืออุปกรณ์ไม่พร้อม)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRequestLocation}
              disabled={status === "REQUESTING"}
              className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-50 text-emerald-100 border border-emerald-400/50 transition flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${status === "REQUESTING" ? "animate-spin" : ""}`}
              />
              ขอตำแหน่งปัจจุบัน
            </button>

            <button
              type="button"
              onClick={onToggleWatch}
              className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                isWatching
                  ? "bg-amber-500/25 hover:bg-amber-500/35 text-amber-100 border-amber-400/60"
                  : "bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border-cyan-400/40"
              }`}
            >
              {isWatching ? (
                <>
                  <PauseCircle className="w-3.5 h-3.5" /> หยุดติดตามสด
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> ติดตามต่อเนื่อง
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleRecenter}
              className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-cyan-300" /> กึ่งกลาง
            </button>
          </div>
        </div>

        {/* Permission / Error Notice */}
        {errorMessage && (
          <div className="mt-4 bg-rose-950/50 border border-rose-500/40 rounded-xl p-3.5 flex items-start gap-3 text-sm text-rose-100">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-mono text-xs font-bold text-rose-300">
                {status}
              </div>
              <p className="text-xs sm:text-sm text-rose-100/95">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>พิกัดปัจจุบัน (REAL GPS)</span>
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="mt-1.5 font-mono text-sm font-bold text-white break-all">
              {latestFix
                ? `${latestFix.lat.toFixed(6)}, ${latestFix.lng.toFixed(6)}`
                : "ยังไม่ได้รับพิกัด"}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400">
              {formatCoordinates(latestFix?.lat ?? null, latestFix?.lng ?? null, 4)}
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>ความแม่นยำ (ACCURACY)</span>
              <Navigation className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <div
              className={`mt-1.5 font-mono text-sm font-bold ${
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
            <div className="mt-1 text-[11px] font-mono text-slate-400">
              โหมด:{" "}
              <button
                type="button"
                onClick={() => onToggleHighAccuracy(!highAccuracy)}
                className="underline text-cyan-300 hover:text-cyan-200 cursor-pointer"
              >
                {highAccuracy ? "High Accuracy (GPS)" : "Balanced (Network)"}
              </button>
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>สภาพอากาศ ณ พิกัดจริง</span>
              <CloudSun className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="mt-1.5 font-mono text-sm font-bold text-white">
              {weather && weather.temperatureC !== null
                ? `${weather.temperatureC.toFixed(1)} °C`
                : "ยังไม่ได้ดึงข้อมูล"}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400">
              {weather
                ? `RH ${weather.humidityPct ?? "-"}% • ${weather.windSpeedKmh ?? "-"} km/h`
                : "Open-Meteo (ดึงตามพิกัดจริง)"}
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>บันทึกในอุปกรณ์ (LEDGER)</span>
              <ShieldCheck className="w-3.5 h-3.5 text-violet-400" />
            </div>
            <div className="mt-1.5 font-mono text-sm font-bold text-white">
              {fixes.length} พิกัด / {ledger.length} รายการ
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400 flex items-center gap-1">
              {ledgerVerify.valid ? (
                <span className="text-emerald-300">SHA-256 Chain OK</span>
              ) : (
                <span className="text-rose-300">Chain Broken</span>
              )}
              <span>• Local Only</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Map + Controls / History */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Interactive Google Map */}
        <div className="xl:col-span-2 bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-lg flex flex-col">
          <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-950/60">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-200">
              <MapPin className="w-4 h-4 text-emerald-400" />
              <span>
                {latestFix
                  ? `แผนที่ตำแหน่งจริง (${latestFix.fixId})`
                  : "Default Overview Viewport — ยังไม่ได้รับตำแหน่งจริงจากอุปกรณ์"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCoords}
                disabled={!latestFix}
                className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> คัดลอกพิกัด
              </button>
              <button
                type="button"
                onClick={onFetchWeather}
                disabled={!latestFix || weatherLoading}
                className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-200 border border-amber-400/40 flex items-center gap-1 cursor-pointer"
              >
                <CloudSun className="w-3 h-3" />{" "}
                {weatherLoading ? "กำลังดึง..." : "อากาศ ณ จุดนี้"}
              </button>
            </div>
          </div>

          <div className="relative h-[440px] w-full bg-slate-950">
            {!isBrowser ? (
              <div className="h-full w-full flex flex-col items-center justify-center text-slate-400 font-mono text-xs gap-2 p-6 text-center">
                <Compass className="w-8 h-8 text-slate-600" />
                <span>Map canvas initializes on client browser.</span>
              </div>
            ) : !mapsApiKey ? (
              <div className="h-full w-full flex flex-col items-center justify-center text-amber-200 font-mono text-xs gap-2 p-6 text-center">
                <AlertTriangle className="w-8 h-8 text-amber-400" />
                <span>ไม่พบ VITE_GOOGLE_MAPS_API_KEY ในสภาพแวดล้อมนี้</span>
                <span className="text-slate-400">
                  พิกัดจริงจากอุปกรณ์ยังอ่านและบันทึกผ่าน Geolocation API ได้ตามปกติ
                </span>
              </div>
            ) : (
              <APIProvider apiKey={mapsApiKey} language="th" region="TH">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={[
                    LIVE_GEOLOCATION_GOVERNANCE.internalAttributionId,
                  ]}
                  center={cameraCenter}
                  zoom={cameraZoom}
                  gestureHandling="greedy"
                  className="h-[440px] w-full"
                  onCameraChanged={(ev) => {
                    const c = ev.detail?.center;
                    if (c && Number.isFinite(c.lat) && Number.isFinite(c.lng)) {
                      setCameraCenter({ lat: c.lat, lng: c.lng });
                    }
                    if (typeof ev.detail?.zoom === "number") {
                      setCameraZoom(ev.detail.zoom);
                    }
                  }}
                >
                  {latestFix && (
                    <>
                      <AccuracyCircleOverlay
                        lat={latestFix.lat}
                        lng={latestFix.lng}
                        radiusMeters={latestFix.accuracyMeters}
                      />
                      <AdvancedMarker
                        position={{ lat: latestFix.lat, lng: latestFix.lng }}
                        title={`Current Location (${latestFix.lat}, ${latestFix.lng})`}
                        onClick={() => setInfoOpen((prev) => !prev)}
                      >
                        <Pin
                          background="#10b981"
                          glyphColor="#ffffff"
                          borderColor="#064e3b"
                        />
                      </AdvancedMarker>
                      {infoOpen && (
                        <InfoWindow
                          position={{ lat: latestFix.lat, lng: latestFix.lng }}
                          onCloseClick={() => setInfoOpen(false)}
                        >
                          <div className="text-slate-900 font-mono text-xs space-y-1 p-1">
                            <div className="font-bold text-emerald-700">
                              ตำแหน่งปัจจุบันของคุณ
                            </div>
                            <div>
                              Lat/Lng: {latestFix.lat.toFixed(6)},{" "}
                              {latestFix.lng.toFixed(6)}
                            </div>
                            <div>
                              ความแม่นยำ: ±{Math.round(latestFix.accuracyMeters)} ม.
                            </div>
                            <div className="text-[10px] text-slate-600">
                              เวลา: {new Date(latestFix.capturedAtIso).toLocaleTimeString("th-TH")}
                            </div>
                          </div>
                        </InfoWindow>
                      )}
                    </>
                  )}
                </GoogleMap>
              </APIProvider>
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-slate-800 bg-slate-950/75 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ข้อมูลตำแหน่งใช้สิทธิ์ที่ผู้ใช้กดอนุญาตและเพิกถอนได้ตลอดเวลา • ไม่ส่งใช้ฝึกโมเดล AI
            </span>
            <span className="font-mono">
              Google Maps Terms:{" "}
              <a
                href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-cyan-400 hover:text-cyan-300"
              >
                End User Terms
              </a>
              {" · "}
              <a
                href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-cyan-400 hover:text-cyan-300"
              >
                Privacy
              </a>
            </span>
          </div>
        </div>

        {/* Right Panel: Telemetry Actions & Trail */}
        <div className="space-y-4">
          {/* Action Bridge */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400" />
              เชื่อมต่อวงจรโปรโตคอล (S.E.33 / Khandha)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onEmitFrame}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" /> ส่งเฟรม S.E.33
              </button>
              <button
                type="button"
                onClick={onTriggerKhandhaIntake}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-400/40 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> บันทึกเข้า Khandha
              </button>
              <button
                type="button"
                onClick={onTriggerMasterExport}
                disabled={!onTriggerMasterExport}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-200 border border-emerald-400/40 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export Master
              </button>
              <button
                type="button"
                onClick={onClearHistory}
                className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/40 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> ลบประวัติพิกัด
              </button>
            </div>
            <div className="text-[11px] font-mono text-slate-400 leading-relaxed bg-slate-950/70 border border-slate-800 rounded-xl p-2.5">
              <div>
                Altitude:{" "}
                <span className="text-slate-200">
                  {latestFix?.altitudeMeters !== null && latestFix?.altitudeMeters !== undefined
                    ? `${latestFix.altitudeMeters} ม.`
                    : "-"}
                </span>
                {" · "}Heading:{" "}
                <span className="text-slate-200">
                  {latestFix?.headingDeg !== null && latestFix?.headingDeg !== undefined
                    ? `${latestFix.headingDeg}°`
                    : "-"}
                </span>
              </div>
              <div>
                Speed:{" "}
                <span className="text-slate-200">
                  {latestFix?.speedMps !== null && latestFix?.speedMps !== undefined
                    ? `${latestFix.speedMps} m/s`
                    : "-"}
                </span>
                {" · "}Source:{" "}
                <span className="text-emerald-300">
                  {latestFix ? latestFix.source : "NONE"}
                </span>
              </div>
              <div className="mt-1 text-[10px] text-slate-500">
                Retention: Local browser storage (clearable anytime; max 30d geospatial note). Not for emergency dispatch / aviation / autonomous routing.
              </div>
            </div>
          </div>

          {/* Fix Trail */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
              ประวัติพิกัดล่าสุด ({fixes.length})
            </h3>
            {fixes.length === 0 ? (
              <div className="text-xs font-mono text-slate-500 bg-slate-950/60 border border-slate-800 rounded-xl p-4 text-center">
                ยังไม่มีพิกัดจริงถูกบันทึก — กดอนุญาตตำแหน่งจากเบราว์เซอร์
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {fixes.slice(0, 15).map((fix) => (
                  <div
                    key={fix.fixId + fix.capturedAtIso}
                    className="bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 text-[11px] font-mono space-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-emerald-300 font-bold">
                        {fix.fixId}
                      </span>
                      <span className="text-slate-400">
                        {new Date(fix.capturedAtIso).toLocaleTimeString("th-TH")}
                      </span>
                    </div>
                    <div className="text-white">
                      {fix.lat.toFixed(6)}, {fix.lng.toFixed(6)}
                    </div>
                    <div className="text-slate-400 flex items-center justify-between">
                      <span>±{Math.round(fix.accuracyMeters)} ม.</span>
                      <span>Δ {fix.distanceFromPrevMeters} ม.</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Self-Tests & SHA-256 Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Geolocation Self-Tests (GEO_01..GEO_06)
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
              {selfTestReport.passedCount}/{selfTestReport.totalCount} PASS
            </span>
          </div>
          <div className="space-y-1.5">
            {selfTestReport.results.map((r) => (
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
              SHA-256 Append-Only Location Ledger
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              Head: {ledgerVerify.headHash.slice(0, 12)}
            </span>
          </div>
          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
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
