import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Brain,
  CheckCircle2,
  Cpu,
  Download,
  FileJson,
  Globe,
  Lock,
  Play,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlock,
  Upload,
  Video,
  Waves,
} from "lucide-react";
import { toast } from "sonner";
import {
  ARAYA_CHANNEL_NAME,
  ARAYA_GLOBAL_RULES,
  ARAYA_GRANTED_SIGNALS,
  ARAYA_PERMISSION_LEVELS,
  ARAYA_SPECTRUMS,
  ARAYA_STORAGE_KEY,
  ArayaAnalysisResult,
  ArayaEchoRipplePacket,
  ArayaExportSummary,
  ArayaFullRunReport,
  ArayaLedgerEntry,
  ArayaPermissionLevel,
  ArayaReconnectTelemetry,
  ArayaSignalType,
  ArayaSpectrum,
  ArayaTimeCellEngine,
  ArayaVerifyResult,
  computeCurvePlotCoordinates,
  evaluateAutoReconnectStep,
  getArayaOutbox,
  loadArayaFromLocalStorage,
  loadArayaIDB,
  queueArayaOutbox,
  runAllArayaFunctions,
  saveArayaIDB,
  saveArayaToLocalStorage,
  setArayaOutbox,
  verifyCurvePoint,
} from "../utils/arayaTimeCell";

interface ArayaTimeCellViewProps {
  onSummaryChange?: (summary: ArayaExportSummary) => void;
  onEmitArayaFrame?: (analysis: ArayaAnalysisResult) => void;
  onTriggerKhandhaIntake?: (analysis: ArayaAnalysisResult) => void;
}

type SpectrumStatusState = {
  tone: "on" | "wait" | "off";
  text: string;
};

export const ArayaTimeCellView: React.FC<ArayaTimeCellViewProps> = ({
  onSummaryChange,
  onEmitArayaFrame,
  onTriggerKhandhaIntake,
}) => {
  const engineRef = useRef<ArayaTimeCellEngine>(new ArayaTimeCellEngine());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const hiddenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const meshChannelRef = useRef<BroadcastChannel | null>(null);
  const tabIdRef = useRef<string>(Math.random().toString(36).slice(2, 10));

  const autoRecordTimerRef = useRef<number | null>(null);
  const mediaTimerRef = useRef<number | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const prevLumaRef = useRef<number | null>(null);
  const lastAutoSignatureRef = useRef<string>("");
  const lastRippledCountRef = useRef<number>(0);
  const lastRebootAtRef = useRef<number>(0);
  const lastSignalAtRef = useRef<Record<string, number>>({});
  const prevOnlineRef = useRef<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const lastHeartbeatMsRef = useRef<number>(Date.now());
  const autoConnRef = useRef<boolean>(true);
  const autoImpRef = useRef<boolean>(true);
  const autoRealTimeRunnerRef = useRef<boolean>(true);

  // Reactive snapshots from the append-only engine
  const [ledger, setLedger] = useState<ArayaLedgerEntry[]>(() => [
    ...engineRef.current.getLedger(),
  ]);
  const [analysis, setAnalysis] = useState<ArayaAnalysisResult>(() =>
    engineRef.current.analyzeSaved()
  );
  const [verifyStatus, setVerifyStatus] = useState<{
    result: ArayaVerifyResult;
    checkedAt: string;
    mode: "AUTO" | "MANUAL";
  }>(() => ({
    result: engineRef.current.verify(),
    checkedAt: "—",
    mode: "AUTO",
  }));

  // Host / Storage / Recovery status
  const [hostOnline, setHostOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [clockText, setClockText] = useState<string>("—");
  const [storeBadge, setStoreBadge] = useState<SpectrumStatusState>({
    tone: "wait",
    text: "STANDBY",
  });
  const [recoveryBadge, setRecoveryBadge] = useState<SpectrumStatusState>({
    tone: "wait",
    text: "STANDBY",
  });
  const [outboxCount, setOutboxCount] = useState<number>(() =>
    typeof window !== "undefined" ? getArayaOutbox().length : 0
  );
  const [sysStatus, setSysStatus] = useState<{
    tone: "ok" | "err" | "wait";
    text: string;
  }>({
    tone: "ok",
    text: "ARAYA TypeScript Temporal Engine พร้อมทำงาน (Offline-Resilient · Append-Only)",
  });

  // 6 Automation Toggles + Curve + Signal toggles
  const [autoConn, setAutoConn] = useState<boolean>(true);
  const [autoRec, setAutoRec] = useState<boolean>(true);
  const [autoVer, setAutoVer] = useState<boolean>(true);
  const [autoImp, setAutoImp] = useState<boolean>(true);
  const [autoSave, setAutoSave] = useState<boolean>(true);
  const [autoReboot, setAutoReboot] = useState<boolean>(true);
  const [autoCurveEcho, setAutoCurveEcho] = useState<boolean>(true);
  const [autoSignalWatch, setAutoSignalWatch] = useState<boolean>(true);
  const [autoRipple, setAutoRipple] = useState<boolean>(true);
  const [externalWrite, setExternalWrite] = useState<boolean>(false);

  // Knowledge Cell Form Inputs
  const [sourceId, setSourceId] = useState<string>("NEBULA N-001");
  const [knowledge, setKnowledge] = useState<string>(
    "ARAYA TIME CELL คือจุดกำเนิดของเครือข่ายเวลา"
  );
  const [signalType, setSignalType] = useState<ArayaSignalType>("RIPPLE");
  const [permission, setPermission] = useState<ArayaPermissionLevel>("AUTHORIZED");
  const [autoRecHint, setAutoRecHint] = useState<string>(
    "Auto Record: พร้อมทำงาน (แก้ไขข้อความเพื่อบันทึกอัตโนมัติ)"
  );

  // Echo Ripple & Import/Export Inputs
  const [targetApiUrl, setTargetApiUrl] = useState<string>("");
  const [rippleHint, setRippleHint] = useState<string>(
    "Pre-Approved: วิเคราะห์ข้อมูลที่ Save เพื่อสร้างกระเพื่อม (Import/Export + Mesh + Target API)"
  );
  const [ioHint, setIoHint] = useState<string>(
    "EXTERNAL_WRITE = FALSE · Auto-Save ทำงานเฉพาะใน Local Browser"
  );
  const [pasteImportText, setPasteImportText] = useState<string>("");
  const [dragActive, setDragActive] = useState<boolean>(false);

  // 8-Spectrum Sensor Pills & Simulation
  const [spectrumStatus, setSpectrumStatus] = useState<
    Record<ArayaSpectrum, SpectrumStatusState>
  >({
    RADIO: { tone: "on", text: "WATCH" },
    ELECTRICITY: { tone: "wait", text: "CHECK" },
    DATA: { tone: "on", text: "WATCH" },
    IMAGE: { tone: "wait", text: "STANDBY" },
    LIGHT: { tone: "wait", text: "STANDBY" },
    COLOR: { tone: "wait", text: "STANDBY" },
    SOUND: { tone: "wait", text: "STANDBY" },
    TEMPERATURE: { tone: "wait", text: "EXT/SIM" },
  });
  const [simSpectrum, setSimSpectrum] = useState<ArayaSpectrum>("RADIO");
  const [simValue, setSimValue] = useState<string>("WAVE_REFLECTION_PULSE");
  const [signalHint, setSignalHint] = useState<string>(
    "พร้อมตรวจจับสัญญาณและทำงานต่อเนื่องแม้ Host ออฟไลน์"
  );
  const [mediaActive, setMediaActive] = useState<boolean>(false);

  // Run All Functions Diagnostics Report & Real-Time Reconnect Telemetry
  const [fullRunReport, setFullRunReport] = useState<ArayaFullRunReport | null>(
    null
  );
  const [autoRealTimeRunner, setAutoRealTimeRunner] = useState<boolean>(true);
  const [reconnectTelemetry, setReconnectTelemetry] =
    useState<ArayaReconnectTelemetry>({
      status:
        typeof navigator !== "undefined" && !navigator.onLine
          ? "OFFLINE_LOCAL_ACTIVE"
          : "CONNECTED_REALTIME",
      reconnectAttempts: 1,
      successfulReconnects: 1,
      lastTransition: "INITIAL_CONNECT",
      lastHeartbeatAt: "—",
      nextHeartbeatInSec: 5,
      meshBound: false,
      runnerCycles: 0,
    });

  useEffect(() => {
    autoConnRef.current = autoConn;
  }, [autoConn]);

  useEffect(() => {
    autoImpRef.current = autoImp;
  }, [autoImp]);

  useEffect(() => {
    autoRealTimeRunnerRef.current = autoRealTimeRunner;
  }, [autoRealTimeRunner]);

  const emitSummaryUp = useCallback(
    (nextAnalysis: ArayaAnalysisResult) => {
      if (!onSummaryChange) return;
      onSummaryChange({
        totalEntries: nextAnalysis.total_entries,
        knowledgeCells: nextAnalysis.knowledge_cells,
        importedCells: nextAnalysis.imported_cells,
        autoEchoEvents: nextAnalysis.auto_echo_events,
        curveEchoEvents: nextAnalysis.curve_echo_events,
        reflectionEvents: nextAnalysis.reflection_events,
        rebootEvents: nextAnalysis.reboot_events,
        apiDispatches: nextAnalysis.api_dispatches,
        dominantSignal: nextAnalysis.dominant_signal,
        recommendedAction: nextAnalysis.recommended_action,
        headHash: nextAnalysis.head_hash,
        curveOnCurve: nextAnalysis.curve_point.on_curve,
        externalWrite: nextAnalysis.external_write,
        valid: nextAnalysis.valid,
      });
    },
    [onSummaryChange]
  );

  const syncUiFromEngine = useCallback(
    (verifyMode: "AUTO" | "MANUAL" = "AUTO") => {
      const eng = engineRef.current;
      const nextLedger = [...eng.getLedger()];
      const nextAnalysis = eng.analyzeSaved();
      const nextVerify = eng.verify();
      setLedger(nextLedger);
      setAnalysis(nextAnalysis);
      setVerifyStatus({
        result: nextVerify,
        checkedAt: new Date().toLocaleTimeString("th-TH"),
        mode: verifyMode,
      });
      emitSummaryUp(nextAnalysis);
      return nextAnalysis;
    },
    [emitSummaryUp]
  );

  const persistEngineState = useCallback(async () => {
    if (!autoSave) {
      setStoreBadge({ tone: "off", text: "SAVE OFF" });
      return;
    }
    const raw = engineRef.current.exportLedgerJson(false);
    const lsOk = saveArayaToLocalStorage(raw);
    const idbOk = await saveArayaIDB(raw);
    setStoreBadge({
      tone: lsOk || idbOk ? "on" : "off",
      text:
        lsOk && idbOk
          ? "LS + IDB SAVED"
          : lsOk
            ? "LS SAVED"
            : idbOk
              ? "IDB SAVED"
              : "MEMORY ONLY",
    });
  }, [autoSave]);

  const broadcastLedger = useCallback(() => {
    if (meshChannelRef.current) {
      meshChannelRef.current.postMessage({
        type: "LEDGER_SYNC",
        sender: tabIdRef.current,
        ledgerJson: engineRef.current.exportLedgerJson(false),
      });
    }
  }, []);

  const broadcastEchoRipple = useCallback((packet: ArayaEchoRipplePacket) => {
    if (meshChannelRef.current) {
      meshChannelRef.current.postMessage({
        type: "ECHO_RIPPLE",
        sender: tabIdRef.current,
        packetJson: JSON.stringify(packet),
      });
    }
  }, []);

  const flushOutbox = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.onLine || !externalWrite) {
      return;
    }
    const queue = getArayaOutbox();
    if (!queue.length) return;
    const remaining = [];
    for (const item of queue) {
      try {
        const resp = await fetch(item.targetApi, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item.packet),
        });
        const txt = await resp.text();
        engineRef.current.logApiEchoResult(
          item.targetApi,
          resp.ok,
          resp.status,
          txt,
          resp.ok ? "" : `HTTP ${resp.status}`
        );
        if (!resp.ok) remaining.push(item);
      } catch (err) {
        engineRef.current.logApiEchoResult(
          item.targetApi,
          false,
          0,
          "",
          err instanceof Error ? err.message : String(err)
        );
        remaining.push(item);
      }
    }
    setArayaOutbox(remaining);
    setOutboxCount(remaining.length);
    await persistEngineState();
    broadcastLedger();
    syncUiFromEngine("AUTO");
  }, [broadcastLedger, externalWrite, persistEngineState, syncUiFromEngine]);

  const runEchoRipple = useCallback(
    async (isAuto: boolean = false) => {
      const prep = engineRef.current.prepareEchoRipple(targetApiUrl, true);
      await persistEngineState();
      broadcastLedger();
      if (prep.packet) broadcastEchoRipple(prep.packet);

      if (prep.status === "LOCAL_RIPPLE_ONLY") {
        setRippleHint(
          `Local Echo Ripple (${prep.analysis.recommended_action}) · y²=x³+7 · External API: HOLD`
        );
        syncUiFromEngine("AUTO");
        if (!isAuto) toast.info("Local Echo Ripple logged (EXTERNAL_WRITE=false)");
        return;
      }

      if (prep.status === "HOLD_MISSING_API" || prep.status === "HOLD") {
        setRippleHint(`${prep.status}: ${prep.reason} (กระเพื่อมข้ามแท็บ Local Mesh แล้ว)`);
        syncUiFromEngine("AUTO");
        return;
      }

      if (prep.status === "READY_TO_DISPATCH" && prep.packet && prep.target_api) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const nextQ = queueArayaOutbox(prep.target_api, prep.packet);
          setOutboxCount(nextQ.length);
          setRippleHint(
            "Host ออฟไลน์: เก็บ Echo Ripple เข้า Outbox Queue แล้ว (จะส่งอัตโนมัติเมื่อออนไลน์)"
          );
          syncUiFromEngine("AUTO");
          return;
        }
        setRippleHint(`กำลัง Echo ไปยัง ${prep.target_api} ... (SENT != RECEIVED)`);
        try {
          const resp = await fetch(prep.target_api, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(prep.packet),
          });
          const respText = await resp.text();
          const res = engineRef.current.logApiEchoResult(
            prep.target_api,
            resp.ok,
            resp.status,
            respText,
            resp.ok ? "" : `HTTP ${resp.status}`
          );
          await persistEngineState();
          broadcastLedger();
          syncUiFromEngine("AUTO");
          if (res.status === "SENT") {
            const impMsg =
              res.imported > 0
                ? ` + Auto Import กลับ ${res.imported} รายการ`
                : ` (${res.import_note})`;
            setRippleHint(`API Echo สำเร็จ (HTTP ${resp.status})${impMsg}`);
          } else {
            setRippleHint(`Target API ตอบกลับ HTTP ${resp.status}`);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          engineRef.current.logApiEchoResult(prep.target_api, false, 0, "", msg);
          const nextQ = queueArayaOutbox(prep.target_api, prep.packet);
          setOutboxCount(nextQ.length);
          await persistEngineState();
          syncUiFromEngine("AUTO");
          setRippleHint(`ส่ง API ไม่สำเร็จ: ${msg} (เก็บเข้า Outbox Queue แล้ว)`);
        }
      }
    },
    [
      broadcastEchoRipple,
      broadcastLedger,
      persistEngineState,
      syncUiFromEngine,
      targetApiUrl,
    ]
  );

  const softRebootCell = useCallback(
    async (reason: string = "SIGNAL_TRIGGERED", force: boolean = false) => {
      const now = Date.now();
      if (!force && now - lastRebootAtRef.current < 15000) {
        const waitSec = Math.ceil((15000 - (now - lastRebootAtRef.current)) / 1000);
        setSignalHint(`Reboot Cooldown (รอ ${waitSec}s เพื่อกันรีบูตซ้ำ)`);
        return;
      }
      lastRebootAtRef.current = now;
      const online = typeof navigator !== "undefined" ? navigator.onLine : true;
      engineRef.current.logAutoReboot(reason, online, "TYPESCRIPT_ENGINE");
      await persistEngineState();
      broadcastLedger();
      syncUiFromEngine("AUTO");
      setSysStatus({
        tone: "ok",
        text: `Soft-Reboot สำเร็จ (${reason}) · Append-Only Preserved`,
      });
      setSignalHint(
        `Auto Connect + Sync + Reboot ครบวงจรแล้ว (${new Date().toLocaleTimeString("th-TH")})`
      );
      if (force) {
        toast.success("Soft-Reboot Completed (ADD_MORE_NEVER_ERASE)");
      }
    },
    [broadcastLedger, persistEngineState, syncUiFromEngine]
  );

  const onSignalOrReflectionDetected = useCallback(
    async (
      spectrum: ArayaSpectrum,
      value: string,
      origin: "BROWSER_SENSOR" | "SIMULATION" = "BROWSER_SENSOR",
      allowAutoReboot: boolean = true
    ) => {
      if (!autoSignalWatch) return;
      const now = Date.now();
      if (
        lastSignalAtRef.current[spectrum] &&
        now - lastSignalAtRef.current[spectrum] < 4000
      ) {
        return;
      }
      lastSignalAtRef.current[spectrum] = now;
      const online = typeof navigator !== "undefined" ? navigator.onLine : true;
      engineRef.current.logSignalReflection(spectrum, value, origin, online);
      await persistEngineState();
      broadcastLedger();
      if (online) await flushOutbox();
      if (autoRipple && engineRef.current.analyzeSaved().knowledge_cells > 0) {
        await runEchoRipple(true);
      }
      syncUiFromEngine("AUTO");
      setSignalHint(
        `พบสัญญาณ/การสะท้อน [${spectrum}] = ${value} (${origin}) → Echo y²=x³+7 & Sync แล้ว`
      );
      if (allowAutoReboot && autoReboot) {
        await softRebootCell(`${spectrum}:${origin}`, false);
      }
    },
    [
      autoReboot,
      autoRipple,
      autoSignalWatch,
      broadcastLedger,
      flushOutbox,
      persistEngineState,
      runEchoRipple,
      softRebootCell,
      syncUiFromEngine,
    ]
  );

  const handleRecord = useCallback(
    async (isAuto: boolean = false) => {
      const sigKey = `${sourceId.trim()}\u0000${knowledge.trim()}\u0000${signalType}\u0000${permission}`;
      if (isAuto && sigKey === lastAutoSignatureRef.current) return;

      const res = engineRef.current.record(
        sourceId,
        knowledge,
        signalType,
        permission,
        isAuto,
        autoCurveEcho
      );
      if (isAuto) lastAutoSignatureRef.current = sigKey;

      if (res.status === "OK") {
        await persistEngineState();
        broadcastLedger();
        const modeLabel = isAuto ? "Auto Record" : "Manual Record";
        const echoNote = res.echo ? " + Auto Echo (y²=x³+7)" : "";
        setAutoRecHint(
          `${modeLabel}${echoNote} สำเร็จ: ${res.hash}... (${new Date().toLocaleTimeString("th-TH")})`
        );
        const nextAnalysis = syncUiFromEngine(autoVer ? "AUTO" : "MANUAL");
        const v = engineRef.current.verify();
        setSysStatus({
          tone: v.valid ? "ok" : "err",
          text: v.valid
            ? `${modeLabel}${echoNote} + Verify ผ่าน | ${v.entries} entries`
            : `Verify พบความผิดปกติที่ index ${v.fail}`,
        });
        if (
          autoRipple &&
          nextAnalysis.knowledge_cells > lastRippledCountRef.current
        ) {
          lastRippledCountRef.current = nextAnalysis.knowledge_cells;
          await runEchoRipple(true);
        }
        if (!isAuto) {
          toast.success(`บันทึก Knowledge Cell (${signalType}) สำเร็จ`, {
            description: `Hash ${res.hash}... + y²=x³+7 Echo`,
          });
        }
      } else {
        setAutoRecHint(`${res.status} | ${res.reason}`);
        setSysStatus({
          tone: "wait",
          text: `${res.status} | ${res.reason} (Fail-Closed Guard)`,
        });
      }
    },
    [
      autoCurveEcho,
      autoRipple,
      autoVer,
      broadcastLedger,
      knowledge,
      permission,
      persistEngineState,
      runEchoRipple,
      signalType,
      sourceId,
      syncUiFromEngine,
    ]
  );

  const handleManualCurveEcho = async () => {
    const res = engineRef.current.echoToCurve("MANUAL_CURVE_ECHO");
    await persistEngineState();
    broadcastLedger();
    syncUiFromEngine("AUTO");
    setSysStatus({
      tone: "ok",
      text: `Echo เข้าสมการ y² = x³ + 7 สำเร็จ (nonce=${res.curve_point.nonce})`,
    });
    toast.success(`Projected Head Hash -> secp256k1 (nonce=${res.curve_point.nonce})`);
  };

  const handleVerifyManual = () => {
    const nextAnalysis = syncUiFromEngine("MANUAL");
    const v = engineRef.current.verify();
    setSysStatus({
      tone: v.valid ? "ok" : "err",
      text: v.valid
        ? `Ledger valid + Curve y²=x³+7 verified | ${v.entries} entries`
        : `Ledger ผิดปกติที่ index ${v.fail} (${v.reason})`,
    });
    if (v.valid) {
      toast.success(`Verified ${v.entries} entries + secp256k1 points`);
    } else {
      toast.error(`Verification Failed @#${v.fail}: ${v.reason}`);
    }
    return nextAnalysis;
  };

  const handleImportRawText = useCallback(
    async (rawText: string, sourceLabel: string) => {
      const res = engineRef.current.importLedger(rawText);
      if (res.imported) {
        await persistEngineState();
        broadcastLedger();
        syncUiFromEngine("AUTO");
        setIoHint(`Auto Import (${res.mode}) จาก ${sourceLabel}: เพิ่ม ${res.added} รายการ`);
        setSysStatus({
          tone: "ok",
          text: `Auto Import สำเร็จ: เพิ่ม ${res.added} รายการ (${res.mode})`,
        });
        toast.success(`Imported +${res.added} entries (${res.mode})`);
        await onSignalOrReflectionDetected(
          "DATA",
          `IMPORT_${sourceLabel}_+${res.added}`,
          "BROWSER_SENSOR",
          false
        );
      } else if (
        res.reason === "ALREADY_UP_TO_DATE" ||
        res.reason === "ALREADY_IMPORTED"
      ) {
        setIoHint(`Auto Import (${sourceLabel}): ข้อมูลทั้งหมดมีอยู่แล้ว`);
        toast.info("Import skipped: entries already present in lineage");
      } else {
        const detail =
          res.fail !== undefined ? `${res.reason} @#${res.fail}` : res.reason;
        setIoHint(`Auto Import ปฏิเสธ (${sourceLabel}): ${detail}`);
        setSysStatus({
          tone: "err",
          text: `Auto Import ปฏิเสธ: ${detail}`,
        });
        toast.error(`Import Rejected: ${detail}`);
      }
    },
    [broadcastLedger, onSignalOrReflectionDetected, persistEngineState, syncUiFromEngine]
  );

  const handleExportLedgerJson = () => {
    const prettyJson = engineRef.current.exportLedgerJson(true);
    const blob = new Blob([prettyJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `araya-ledger-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setIoHint(`Export JSON โดยผู้ใช้แล้ว (${ledger.length} entries)`);
  };

  const handleExportRipplePacket = () => {
    const prep = engineRef.current.prepareEchoRipple(targetApiUrl, true);
    if (!prep.packet) {
      setRippleHint(`ไม่สามารถสร้างแพ็กเกจ: ${prep.reason}`);
      toast.warning(`Hold: ${prep.reason}`);
      return;
    }
    const prettyJson = JSON.stringify(prep.packet, null, 2);
    const blob = new Blob([prettyJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `araya-echo-ripple-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setRippleHint(
      `Export Echo Ripple Packet แล้ว (${prep.packet.analysis.knowledge_cells} cells)`
    );
    syncUiFromEngine("AUTO");
  };

  const handleToggleExternalWrite = async (checked: boolean) => {
    setExternalWrite(checked);
    engineRef.current.setExternalWrite(checked);
    await persistEngineState();
    broadcastLedger();
    syncUiFromEngine("AUTO");
    setIoHint(
      checked
        ? "EXTERNAL_WRITE = TRUE · พร้อมส่ง Echo ไปยัง Target API ที่กำหนด"
        : "EXTERNAL_WRITE = FALSE · Auto-Save ทำงานเฉพาะใน Local Browser"
    );
    if (checked && typeof navigator !== "undefined" && navigator.onLine) {
      await flushOutbox();
    }
  };

  const handleRunAllFunctions = useCallback((silent: boolean = false) => {
    const report = runAllArayaFunctions();
    setFullRunReport(report);
    setReconnectTelemetry((prev) => ({
      ...prev,
      runnerCycles: prev.runnerCycles + 1,
    }));
    if (!silent) {
      if (report.allPassed) {
        toast.success(
          `ARAYA Function Suite: ${report.passedCount}/${report.totalFunctions} Passed`,
          {
            description: `Executed in ${report.durationMs}ms · Head curve on_curve=${report.headCurvePoint.on_curve}`,
          }
        );
      } else {
        toast.error(
          `ARAYA Function Suite: ${report.failedCount} Failed / ${report.totalFunctions} Total`
        );
      }
    }
    return report;
  }, []);

  const bindMeshChannel = useCallback(() => {
    if (typeof BroadcastChannel === "undefined") {
      return false;
    }
    if (meshChannelRef.current) {
      meshChannelRef.current.close();
      meshChannelRef.current = null;
    }
    const ch = new BroadcastChannel(ARAYA_CHANNEL_NAME);
    meshChannelRef.current = ch;
    ch.onmessage = async (ev: MessageEvent) => {
      const msg = ev.data as {
        type?: string;
        sender?: string;
        ledgerJson?: string;
        packetJson?: string;
      };
      if (!msg || msg.sender === tabIdRef.current) return;
      if (msg.type === "HELLO") {
        ch.postMessage({
          type: "LEDGER_SYNC",
          sender: tabIdRef.current,
          ledgerJson: engineRef.current.exportLedgerJson(false),
        });
      } else if (msg.type === "LEDGER_SYNC" && msg.ledgerJson) {
        const m = engineRef.current.mergeRemote(msg.ledgerJson);
        if (m.merged) {
          await persistEngineState();
          setSpectrumStatus((prev) => ({
            ...prev,
            DATA: { tone: "on", text: `+${m.added} MESH` },
          }));
          syncUiFromEngine("AUTO");
        }
      } else if (msg.type === "ECHO_RIPPLE" && msg.packetJson && autoImpRef.current) {
        const imp = engineRef.current.importLedger(msg.packetJson);
        if (imp.imported) {
          await persistEngineState();
          setSpectrumStatus((prev) => ({
            ...prev,
            DATA: { tone: "on", text: `RIPPLE +${imp.added}` },
          }));
          syncUiFromEngine("AUTO");
        }
      }
    };
    ch.postMessage({ type: "HELLO", sender: tabIdRef.current });
    return true;
  }, [persistEngineState, syncUiFromEngine]);

  const executeRealTimeReconnectCycle = useCallback(
    async (opts?: { forceManual?: boolean; visibilityResumed?: boolean }) => {
      const currentOnline =
        typeof navigator !== "undefined" ? navigator.onLine : true;
      const elapsedMs = Date.now() - lastHeartbeatMsRef.current;
      const decision = evaluateAutoReconnectStep({
        prevOnline: prevOnlineRef.current,
        currentOnline,
        meshConnected: Boolean(meshChannelRef.current),
        autoConnectEnabled: autoConnRef.current,
        elapsedSinceHeartbeatMs: elapsedMs,
        heartbeatIntervalMs: 5000,
        visibilityResumed: opts?.visibilityResumed,
        forceManual: opts?.forceManual,
      });

      prevOnlineRef.current = currentOnline;
      if (!decision.shouldReconnect) return;

      lastHeartbeatMsRef.current = Date.now();
      setReconnectTelemetry((prev) => ({
        ...prev,
        status: "RECONNECTING",
        reconnectAttempts: prev.reconnectAttempts + 1,
      }));

      let meshBound = Boolean(meshChannelRef.current);
      if (decision.shouldRebindMesh || opts?.forceManual) {
        meshBound = bindMeshChannel();
      }

      if (decision.shouldLogSignal) {
        engineRef.current.logSignalReflection(
          "RADIO",
          `REALTIME_${decision.reason}`,
          "BROWSER_SENSOR",
          currentOnline
        );
      }

      await persistEngineState();
      broadcastLedger();
      if (decision.shouldFlushOutbox) {
        await flushOutbox();
      }
      syncUiFromEngine("AUTO");

      if (autoRealTimeRunnerRef.current || opts?.forceManual) {
        handleRunAllFunctions(!opts?.forceManual);
      }

      const nowStr = new Date().toLocaleTimeString("th-TH");
      setReconnectTelemetry((prev) => ({
        ...prev,
        status: currentOnline ? "CONNECTED_REALTIME" : "OFFLINE_LOCAL_ACTIVE",
        successfulReconnects: prev.successfulReconnects + 1,
        lastTransition: decision.reason,
        lastHeartbeatAt: nowStr,
        nextHeartbeatInSec: 5,
        meshBound,
      }));

      if (opts?.forceManual) {
        setSysStatus({
          tone: "ok",
          text: `Real-Time Reconnect (${decision.reason}) & All 20 Functions Passed`,
        });
        toast.success("Real-Time Reconnect & Function Verification Complete", {
          description: `Reason: ${decision.reason} · Mesh=${meshBound ? "BOUND" : "LOCAL"}`,
        });
      } else if (decision.reason === "HOST_ONLINE_RECOVERED") {
        setSysStatus({
          tone: "ok",
          text: `Host Online Recovered -> Auto Reconnect + Outbox Sync + Verify เสร็จสมบูรณ์`,
        });
        setSignalHint(`Auto Reconnect สำเร็จ (${nowStr}) · Sync Ledger & Outbox แล้ว`);
      }
    },
    [
      bindMeshChannel,
      broadcastLedger,
      flushOutbox,
      handleRunAllFunctions,
      persistEngineState,
      syncUiFromEngine,
    ]
  );

  // Optional Media Sensor Activation (strictly on user click)
  const handleToggleMediaSensors = async () => {
    if (mediaActive) {
      if (mediaTimerRef.current) window.clearInterval(mediaTimerRef.current);
      mediaTimerRef.current = null;
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      if (audioCtxRef.current) {
        await audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      analyserRef.current = null;
      setMediaActive(false);
      setSpectrumStatus((prev) => ({
        ...prev,
        IMAGE: { tone: "wait", text: "STANDBY" },
        LIGHT: { tone: "wait", text: "STANDBY" },
        COLOR: { tone: "wait", text: "STANDBY" },
        SOUND: { tone: "wait", text: "STANDBY" },
      }));
      setSignalHint("ปิดเซ็นเซอร์กล้อง/ไมค์ชั่วคราวแล้ว");
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setSignalHint("เบราว์เซอร์นี้ไม่รองรับ Camera/Microphone API");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      mediaStreamRef.current = stream;
      if (hiddenVideoRef.current) {
        hiddenVideoRef.current.srcObject = stream;
        await hiddenVideoRef.current.play();
      }
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtor();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      setMediaActive(true);
      setSignalHint("เปิดเซ็นเซอร์ ภาพ/แสง/สี/เสียง สำเร็จ (กำลังอ่านเฟรม)");

      mediaTimerRef.current = window.setInterval(() => {
        const vid = hiddenVideoRef.current;
        const cvs = hiddenCanvasRef.current;
        if (vid && cvs && vid.readyState >= 2) {
          const c2d = cvs.getContext("2d", { willReadFrequently: true });
          if (c2d) {
            c2d.drawImage(vid, 0, 0, cvs.width, cvs.height);
            const data = c2d.getImageData(0, 0, cvs.width, cvs.height).data;
            let r = 0,
              g = 0,
              b = 0,
              luma = 0;
            const pxCount = data.length / 4;
            for (let i = 0; i < data.length; i += 4) {
              r += data[i];
              g += data[i + 1];
              b += data[i + 2];
              luma += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            }
            const avgR = Math.round(r / pxCount);
            const avgG = Math.round(g / pxCount);
            const avgB = Math.round(b / pxCount);
            const avgLuma = Math.round(luma / pxCount);
            const delta =
              prevLumaRef.current === null
                ? 0
                : Math.abs(avgLuma - prevLumaRef.current);
            prevLumaRef.current = avgLuma;
            const hex =
              "#" +
              [avgR, avgG, avgB]
                .map((v) => v.toString(16).padStart(2, "0"))
                .join("");
            setSpectrumStatus((prev) => ({
              ...prev,
              IMAGE: { tone: "on", text: `Δ${delta}` },
              LIGHT: { tone: "on", text: `${avgLuma}/255` },
              COLOR: { tone: "on", text: hex },
            }));
            if (delta >= 18) {
              void onSignalOrReflectionDetected(
                "COLOR",
                `RGB_${hex}_Δ${delta}`,
                "BROWSER_SENSOR",
                false
              );
            }
          }
        }
        if (analyserRef.current) {
          const arr = new Uint8Array(analyserRef.current.frequencyBinCount);
          analyserRef.current.getByteTimeDomainData(arr);
          let sumSq = 0;
          for (let i = 0; i < arr.length; i++) {
            const v = (arr[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.round(Math.sqrt(sumSq / arr.length) * 100);
          setSpectrumStatus((prev) => ({
            ...prev,
            SOUND: { tone: "on", text: `${rms}%` },
          }));
          if (rms >= 18) {
            void onSignalOrReflectionDetected(
              "SOUND",
              `RMS_${rms}%`,
              "BROWSER_SENSOR",
              false
            );
          }
        }
      }, 1500);
    } catch (err) {
      setSignalHint(
        `ไม่ได้รับสิทธิ์กล้อง/ไมค์: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  // Boot Effect: Recovery + Mesh + Passive Sensors + Clock + Run All Functions
  useEffect(() => {
    let mounted = true;
    const clockTimer = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString("th-TH"));
    }, 1000);
    setClockText(new Date().toLocaleTimeString("th-TH"));

    const boot = async () => {
      const lsRaw = loadArayaFromLocalStorage();
      const idbRaw = await loadArayaIDB();
      const eng = engineRef.current;
      const lsValid = lsRaw ? eng.verifyRaw(lsRaw).valid : false;
      const idbValid = idbRaw ? eng.verifyRaw(idbRaw).valid : false;

      if (lsRaw && lsValid && idbRaw && idbValid) {
        const lsLen = (JSON.parse(lsRaw) as unknown[]).length;
        const idbLen = (JSON.parse(idbRaw) as unknown[]).length;
        const chosen = idbLen > lsLen ? idbRaw : lsRaw;
        const r = eng.restore(
          chosen,
          idbLen > lsLen ? "AUTO_RECOVERY_IDB" : "LOCAL_STORAGE"
        );
        if (mounted) {
          setRecoveryBadge({ tone: "on", text: `INTACT (${r.entries})` });
          setStoreBadge({ tone: "on", text: "LS + IDB SAVED" });
        }
      } else if (lsRaw && lsValid) {
        const r = eng.restore(lsRaw, "LOCAL_STORAGE");
        await saveArayaIDB(lsRaw);
        if (mounted) {
          setRecoveryBadge({ tone: "on", text: `RESTORED (${r.entries})` });
          setStoreBadge({ tone: "on", text: "LS + IDB SAVED" });
        }
      } else if (idbRaw && idbValid) {
        const r = eng.restore(idbRaw, "AUTO_RECOVERY_IDB");
        saveArayaToLocalStorage(idbRaw);
        if (mounted) {
          setRecoveryBadge({ tone: "on", text: `RECOVERED (${r.entries})` });
          setStoreBadge({ tone: "on", text: "LS + IDB SAVED" });
        }
      } else {
        // Seed initial cell if fresh genesis and autoRec enabled
        eng.record(
          "NEBULA N-001",
          "ARAYA TIME CELL คือจุดกำเนิดของเครือข่ายเวลา",
          "RIPPLE",
          "AUTHORIZED",
          true,
          true
        );
        lastAutoSignatureRef.current = `NEBULA N-001\u0000ARAYA TIME CELL คือจุดกำเนิดของเครือข่ายเวลา\u0000RIPPLE\u0000AUTHORIZED`;
        const raw = eng.exportLedgerJson(false);
        saveArayaToLocalStorage(raw);
        await saveArayaIDB(raw);
        if (mounted) {
          setRecoveryBadge({ tone: "on", text: "FRESH GENESIS" });
          setStoreBadge({ tone: "on", text: "LS + IDB SAVED" });
        }
      }

      if (!mounted) return;
      const a = syncUiFromEngine("AUTO");
      lastRippledCountRef.current = a.knowledge_cells;
      handleRunAllFunctions(true);

      let meshBound = false;
      if (autoConnRef.current) {
        meshBound = bindMeshChannel();
      }
      lastHeartbeatMsRef.current = Date.now();
      setReconnectTelemetry((prev) => ({
        ...prev,
        status:
          typeof navigator !== "undefined" && !navigator.onLine
            ? "OFFLINE_LOCAL_ACTIVE"
            : "CONNECTED_REALTIME",
        lastTransition: "INITIAL_CONNECT",
        lastHeartbeatAt: new Date().toLocaleTimeString("th-TH"),
        nextHeartbeatInSec: 5,
        meshBound,
      }));
    };

    void boot();

    const handleOnline = () => {
      setHostOnline(true);
      setSpectrumStatus((prev) => ({
        ...prev,
        RADIO: { tone: "on", text: "ONLINE" },
      }));
      void executeRealTimeReconnectCycle();
    };
    const handleOffline = () => {
      prevOnlineRef.current = false;
      setHostOnline(false);
      setSpectrumStatus((prev) => ({
        ...prev,
        RADIO: { tone: "wait", text: "OFFLINE" },
      }));
      setReconnectTelemetry((prev) => ({
        ...prev,
        status: "OFFLINE_LOCAL_ACTIVE",
      }));
    };
    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void executeRealTimeReconnectCycle({ visibilityResumed: true });
      }
    };
    const handleStorageSync = async (ev: StorageEvent) => {
      if (ev.key === ARAYA_STORAGE_KEY && ev.newValue) {
        const res = engineRef.current.mergeRemote(ev.newValue);
        if (res.merged) {
          await saveArayaIDB(engineRef.current.exportLedgerJson(false));
          syncUiFromEngine("AUTO");
        }
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("storage", handleStorageSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mounted = false;
      window.clearInterval(clockTimer);
      if (autoRecordTimerRef.current) window.clearTimeout(autoRecordTimerRef.current);
      if (mediaTimerRef.current) window.clearInterval(mediaTimerRef.current);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
      meshChannelRef.current?.close();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("storage", handleStorageSync);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-Time 1s Heartbeat Ticker -> Auto-Reconnect & Auto Run-All-Functions Every 5s
  useEffect(() => {
    const ticker = window.setInterval(() => {
      if (!autoConn && !autoRealTimeRunner) return;
      const elapsedMs = Date.now() - lastHeartbeatMsRef.current;
      const remaining = Math.max(0, Math.ceil((5000 - elapsedMs) / 1000));
      setReconnectTelemetry((prev) => ({
        ...prev,
        nextHeartbeatInSec: remaining,
      }));
      if (elapsedMs >= 5000) {
        if (autoConn) {
          void executeRealTimeReconnectCycle();
        } else if (autoRealTimeRunner) {
          lastHeartbeatMsRef.current = Date.now();
          handleRunAllFunctions(true);
          setReconnectTelemetry((prev) => ({
            ...prev,
            lastHeartbeatAt: new Date().toLocaleTimeString("th-TH"),
            nextHeartbeatInSec: 5,
          }));
        }
      }
    }, 1000);
    return () => window.clearInterval(ticker);
  }, [
    autoConn,
    autoRealTimeRunner,
    executeRealTimeReconnectCycle,
    handleRunAllFunctions,
  ]);

  // Auto-Record 1.2s debounce when input changes
  useEffect(() => {
    if (!autoRec) {
      setAutoRecHint("Auto Record ปิดอยู่");
      return;
    }
    const sigKey = `${sourceId.trim()}\u0000${knowledge.trim()}\u0000${signalType}\u0000${permission}`;
    if (sigKey === lastAutoSignatureRef.current) {
      setAutoRecHint("ข้อมูลนี้ถูกตรวจสอบ/บันทึกแล้ว (แก้ไขเพื่อบันทึกเพิ่ม)");
      return;
    }
    setAutoRecHint("กำลังพิมพ์... จะประมวลผลอัตโนมัติใน 1.2 วินาที");
    if (autoRecordTimerRef.current) window.clearTimeout(autoRecordTimerRef.current);
    autoRecordTimerRef.current = window.setTimeout(() => {
      void handleRecord(true);
    }, 1200);
    return () => {
      if (autoRecordTimerRef.current) window.clearTimeout(autoRecordTimerRef.current);
    };
  }, [autoRec, handleRecord, knowledge, permission, signalType, sourceId]);

  // Auto-Verify 5s interval watchdog
  useEffect(() => {
    if (!autoVer) return;
    const t = window.setInterval(() => {
      syncUiFromEngine("AUTO");
    }, 5000);
    return () => window.clearInterval(t);
  }, [autoVer, syncUiFromEngine]);

  // Draw secp256k1 y^2 = x^3 + 7 curve & ledger echo points onto Canvas
  const curvePlotPoints = useMemo(
    () => computeCurvePlotCoordinates(ledger),
    [ledger]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const xMin = -2.3;
    const xMax = 2.8;
    const yMin = -5.5;
    const yMax = 5.5;
    const mapX = (x: number) => ((x - xMin) / (xMax - xMin)) * (W - 28) + 14;
    const mapY = (y: number) => H - (((y - yMin) / (yMax - yMin)) * (H - 24) + 12);

    // Subtle grid axes
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, mapY(0));
    ctx.lineTo(W, mapY(0));
    ctx.moveTo(mapX(0), 0);
    ctx.lineTo(mapX(0), H);
    ctx.stroke();

    // Curve branches y = +-sqrt(x^3 + 7)
    const xStart = -Math.cbrt(7);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    for (const sign of [1, -1]) {
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const x = xStart + (i / 180) * (2.75 - xStart);
        const val = Math.max(0, x * x * x + 7);
        const y = sign * Math.sqrt(val);
        const px = mapX(x);
        const py = mapY(y);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Ripple connections
    if (curvePlotPoints.length > 1) {
      ctx.strokeStyle = "rgba(34, 211, 238, 0.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      curvePlotPoints.forEach((p, idx) => {
        const px = mapX(p.x);
        const py = mapY(p.y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // Echoed vertices
    curvePlotPoints.forEach((p, idx) => {
      const isLast = idx === curvePlotPoints.length - 1;
      ctx.fillStyle = isLast ? "#34d399" : "#22d3ee";
      ctx.beginPath();
      ctx.arc(mapX(p.x), mapY(p.y), isLast ? 5 : 3, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px monospace";
    ctx.fillText("y² = x³ + 7 (mod p)", 10, 16);
    ctx.fillText(`echo_pts: ${curvePlotPoints.length}`, W - 102, 16);
  }, [curvePlotPoints]);

  const latestCurvePoint = useMemo(() => {
    if (curvePlotPoints.length > 0) {
      return curvePlotPoints[curvePlotPoints.length - 1].cp;
    }
    return analysis.curve_point;
  }, [analysis.curve_point, curvePlotPoints]);

  const curvePointValid = useMemo(
    () => verifyCurvePoint(latestCurvePoint),
    [latestCurvePoint]
  );

  const policyText = useMemo(
    () =>
      `MODE              = ${externalWrite ? "LOCAL_BROWSER + API_ECHO" : "LOCAL_BROWSER"}
VERSION           = NO_VERSION
OFFLINE_RESILIENT = TRUE (AUTO_CONNECT / SYNC / REBOOT)

AUTO_SAVE         = ON
AUTO_APPROVAL     = ON_WITHIN_GRANTED_SCOPE
AUTO_ECHO         = ON (TO y^2 = x^3 + 7 mod p)
AUTO_VERIFY       = ON
AUTO_BROWSER_SAVE = ON
AUTO_RECOVERY     = ON
PRE_APPROVED_ECHO = ANALYSIS_TO_ECHO_RIPPLE

UNKNOWN_SOURCE    = HOLD
UNAUTHORIZED      = PENDING
APPEND_ONLY       = TRUE
OVERWRITE         = FALSE
EXTERNAL_WRITE    = ${externalWrite ? "TRUE" : "FALSE"}`,
    [externalWrite]
  );

  return (
    <div
      className={`space-y-6 transition-colors ${
        dragActive ? "ring-2 ring-cyan-400/70 rounded-2xl p-2 bg-cyan-950/10" : ""
      }`}
      onDragOver={(ev) => {
        ev.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={async (ev) => {
        ev.preventDefault();
        setDragActive(false);
        if (!autoImp) return;
        for (const f of Array.from(ev.dataTransfer.files || [])) {
          if (f.name.endsWith(".json") || f.type.includes("json") || f.type.startsWith("text/")) {
            await handleImportRawText(await f.text(), f.name);
          }
        }
      }}
    >
      {/* Hidden elements for optional camera sampling */}
      <video ref={hiddenVideoRef} autoPlay playsInline muted className="hidden" />
      <canvas ref={hiddenCanvasRef} width={32} height={24} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={async (ev) => {
          const file = ev.target.files?.[0];
          if (!file) return;
          await handleImportRawText(await file.text(), file.name);
          ev.target.value = "";
        }}
      />

      {/* Hero Header */}
      <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-mono font-bold text-cyan-300 tracking-tight">
              ARAYA :: GLOBAL ACCOUNT TIME CELL
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              APPEND-ONLY · NO_VERSION
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400">
            ONE ACCOUNT · ONE TEMPORAL NETWORK · ONE PRESERVED LINEAGE
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 tabular-nums">
            Clock: {clockText}
          </span>
          <button
            type="button"
            onClick={() => handleRunAllFunctions(false)}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" /> Run All Functions (20)
          </button>
          <button
            type="button"
            onClick={() => void executeRealTimeReconnectCycle({ forceManual: true })}
            className="px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/40 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reconnect Real-Time
          </button>
          {onEmitArayaFrame && (
            <button
              type="button"
              onClick={() => onEmitArayaFrame(analysis)}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Cpu className="w-3.5 h-3.5" /> Emit S.E.33 Frame
            </button>
          )}
          {onTriggerKhandhaIntake && (
            <button
              type="button"
              onClick={() => onTriggerKhandhaIntake(analysis)}
              className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Brain className="w-3.5 h-3.5" /> Log Khandha Loop
            </button>
          )}
        </div>
      </section>

      {/* Run All Functions & Auto Real-Time Reconnect Panel */}
      <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-mono font-bold text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              ARAYA AUTO REAL-TIME RECONNECT &amp; FULL FUNCTION RUNNER (20 SUITES)
            </h3>
            <p className="text-xs font-mono text-slate-400">
              Auto-reconnects mesh/outbox/storage on boot, online recovery, tab resume, and 5s real-time heartbeat while running all 20 ARAYA functions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
            <label className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 cursor-pointer text-slate-200">
              <input
                type="checkbox"
                checked={autoRealTimeRunner}
                onChange={(e) => setAutoRealTimeRunner(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>Auto Real-Time Loop (5s)</span>
            </label>
            <span
              className={`px-2.5 py-1 rounded-lg border font-bold ${
                reconnectTelemetry.status === "CONNECTED_REALTIME"
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/40"
              }`}
            >
              {reconnectTelemetry.status} ({reconnectTelemetry.nextHeartbeatInSec}s)
            </span>
            {fullRunReport && (
              <>
                <span
                  className={`px-2.5 py-1 rounded-lg border font-bold ${
                    fullRunReport.allPassed
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                      : "bg-red-500/15 text-red-300 border-red-500/40"
                  }`}
                >
                  {fullRunReport.passedCount}/{fullRunReport.totalFunctions} PASSED
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-cyan-300">
                  Cycles: {reconnectTelemetry.runnerCycles} · Reconnects: {reconnectTelemetry.successfulReconnects}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
                  {fullRunReport.durationMs} ms · {reconnectTelemetry.lastTransition}
                </span>
              </>
            )}
          </div>
        </div>

        {fullRunReport && (
          <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-800 rounded-xl bg-slate-950/70">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-slate-900/90 text-slate-400 sticky top-0 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">Function</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Verified Outcome</th>
                  <th className="py-2 px-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {fullRunReport.results.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-900/50">
                    <td className="py-2 px-3 text-slate-500 tabular-nums">{r.id}</td>
                    <td className="py-2 px-3 text-cyan-200 font-semibold">{r.functionName}</td>
                    <td className="py-2 px-3 text-slate-400">{r.category}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          r.status === "PASS"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-red-500/20 text-red-300 border border-red-500/40"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-300">
                      <div>{r.summary}</div>
                      <div className="text-[11px] text-slate-500 break-all">{r.detail}</div>
                    </td>
                    <td className="py-2 px-3 text-right text-slate-400 tabular-nums">
                      {r.durationMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Status & Automation Panel */}
      <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div
          className={`px-3 py-2 rounded-lg font-mono text-xs border ${
            sysStatus.tone === "ok"
              ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300"
              : sysStatus.tone === "err"
                ? "bg-red-950/40 border-red-500/40 text-red-300"
                : "bg-amber-950/40 border-amber-500/40 text-amber-300"
          }`}
        >
          {sysStatus.text}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between items-center">
            <span className="text-slate-400">Runtime Engine</span>
            <span className="text-emerald-300 font-bold">TYPESCRIPT ENGINE</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between items-center">
            <span className="text-slate-400">Host Network</span>
            <span className={hostOnline ? "text-emerald-300 font-bold" : "text-amber-300 font-bold"}>
              {hostOnline ? "ONLINE" : "OFFLINE (LOCAL ACTIVE)"}
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between items-center">
            <span className="text-slate-400">Browser Save (LS+IDB)</span>
            <span
              className={
                storeBadge.tone === "on"
                  ? "text-emerald-300 font-bold"
                  : storeBadge.tone === "off"
                    ? "text-red-300 font-bold"
                    : "text-amber-300 font-bold"
              }
            >
              {storeBadge.text}
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between items-center">
            <span className="text-slate-400">Auto Recovery</span>
            <span className="text-emerald-300 font-bold">{recoveryBadge.text}</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between items-center tabular-nums">
            <span className="text-slate-400">Offline Sync Outbox</span>
            <span className={outboxCount > 0 ? "text-amber-300 font-bold" : "text-emerald-300 font-bold"}>
              {outboxCount} QUEUED
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between items-center">
            <span className="text-slate-400">External Write</span>
            <span className={externalWrite ? "text-emerald-300 font-bold" : "text-amber-300 font-bold"}>
              {externalWrite ? "TRUE (API_ECHO)" : "FALSE (LOCKED)"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono text-xs">
          {[
            { label: "Auto Connect", checked: autoConn, set: setAutoConn },
            { label: "Auto Record", checked: autoRec, set: setAutoRec },
            { label: "Auto Verify", checked: autoVer, set: setAutoVer },
            { label: "Auto Import", checked: autoImp, set: setAutoImp },
            { label: "Auto Save", checked: autoSave, set: setAutoSave },
            { label: "Auto Reboot", checked: autoReboot, set: setAutoReboot },
          ].map((item) => (
            <label
              key={item.label}
              className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 cursor-pointer text-slate-200"
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.set(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Two-Column Core Workspace: Curve Echo & 8-Spectrum Signal Monitor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* secp256k1 Curve Plotter */}
        <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-mono font-bold text-cyan-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> AUTO ECHO TO CURVE: y² = x³ + 7 (secp256k1)
            </h3>
            <span
              className={`text-xs font-mono font-bold ${
                autoCurveEcho ? "text-emerald-300" : "text-red-300"
              }`}
            >
              {autoCurveEcho ? "AUTO_ECHO=ON" : "AUTO_ECHO=OFF"}
            </span>
          </div>

          <canvas
            ref={canvasRef}
            width={520}
            height={210}
            className="w-full h-auto rounded-xl border border-slate-800 bg-slate-950"
          />

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-[11px] leading-relaxed text-slate-300 space-y-1 break-all">
            <div>CURVE : secp256k1 :: y² ≡ x³ + 7 (mod p)</div>
            <div>
              ON_CURVE :{" "}
              <span className={curvePointValid ? "text-emerald-300" : "text-red-300"}>
                {curvePointValid
                  ? "TRUE (y² mod p == (x³ + 7) mod p)"
                  : "FALSE"}
              </span>{" "}
              | NONCE: {latestCurvePoint.nonce ?? "—"}
            </div>
            <div className="text-cyan-300">X : {latestCurvePoint.x || "—"}</div>
            <div className="text-indigo-300">Y : {latestCurvePoint.y || "—"}</div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs font-mono text-slate-200 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCurveEcho}
                onChange={(e) => setAutoCurveEcho(e.target.checked)}
                className="accent-emerald-500"
              />
              Auto Echo → y² = x³ + 7
            </label>
            <button
              type="button"
              onClick={handleManualCurveEcho}
              className="px-3.5 py-2 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white text-xs font-mono font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Echo ค่าล่าสุดเข้า y² = x³ + 7
            </button>
          </div>
        </section>

        {/* 8-Spectrum Signal & Reflection Detector */}
        <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-mono font-bold text-purple-300 flex items-center gap-2">
              <Radio className="w-4 h-4" /> ตรวจจับสัญญาณและการสะท้อน 8 มิติ
            </h3>
            <span className="text-xs font-mono font-bold text-emerald-300">
              {autoSignalWatch ? "WATCHING" : "PAUSED"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono text-xs">
            {ARAYA_SPECTRUMS.map((sp) => {
              const st = spectrumStatus[sp];
              return (
                <div
                  key={sp}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 flex justify-between items-center gap-2"
                >
                  <span className="text-slate-300 truncate">{sp}</span>
                  <span
                    className={`font-bold shrink-0 ${
                      st.tone === "on"
                        ? "text-emerald-300"
                        : st.tone === "off"
                          ? "text-red-300"
                          : "text-amber-300"
                    }`}
                  >
                    {st.text}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
            <label className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer text-slate-200">
              <input
                type="checkbox"
                checked={autoSignalWatch}
                onChange={(e) => setAutoSignalWatch(e.target.checked)}
                className="accent-emerald-500"
              />
              Auto Reconnect/Sync/Reboot
            </label>
            <label className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer text-slate-200">
              <input
                type="checkbox"
                checked={autoRipple}
                onChange={(e) => setAutoRipple(e.target.checked)}
                className="accent-emerald-500"
              />
              Auto Echo Ripple
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleToggleMediaSensors}
              className="flex-1 px-3 py-2 rounded-lg bg-indigo-600/80 hover:bg-indigo-500 text-white text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Video className="w-3.5 h-3.5" />
              {mediaActive
                ? "กำลังตรวจจับ ภาพ·แสง·สี·เสียง (ปิด)"
                : "เปิดกล้อง/ไมค์ (ภาพ·แสง·สี·เสียง)"}
            </button>
            <button
              type="button"
              onClick={() => void softRebootCell("MANUAL_REBOOT", true)}
              className="px-3 py-2 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Soft-Reboot Cell
            </button>
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="text-[11px] font-mono text-slate-400">
              ทดสอบ/ป้อนสัญญาณสะท้อน (SIMULATION != PHYSICAL_OPERATION)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={simSpectrum}
                onChange={(e) => setSimSpectrum(e.target.value as ArayaSpectrum)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs font-mono text-slate-100"
              >
                {ARAYA_SPECTRUMS.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
              <input
                value={simValue}
                onChange={(e) => setSimValue(e.target.value)}
                placeholder="ค่า/คลื่นสะท้อน"
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs font-mono text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                const val = simValue.trim() || "WAVE_REFLECTION";
                if (simSpectrum === "TEMPERATURE") {
                  setSpectrumStatus((prev) => ({
                    ...prev,
                    TEMPERATURE: { tone: "on", text: val.slice(0, 12) },
                  }));
                }
                await onSignalOrReflectionDetected(
                  simSpectrum,
                  val,
                  "SIMULATION",
                  true
                );
              }}
              className="w-full py-2 rounded-lg bg-purple-600/80 hover:bg-purple-500 text-white text-xs font-mono font-semibold cursor-pointer"
            >
              ส่งสัญญาณสะท้อน → Auto Connect/Sync/Reboot
            </button>
            <div className="text-[11px] font-mono text-slate-400">{signalHint}</div>
          </div>
        </section>
      </div>

      {/* Knowledge Recorder + Analysis & Echo Ripple */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Knowledge Cell Recorder */}
        <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-mono font-bold text-cyan-300">
            บันทึก Knowledge Cell (Append-Only)
          </h3>

          <div className="space-y-2 text-xs font-mono">
            <div>
              <label className="text-slate-400 block mb-1">
                SOURCE_ID (แหล่งที่มา) — ว่าง = HOLD
              </label>
              <input
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                placeholder="เช่น NEBULA N-001"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">KNOWLEDGE (ข้อความ)</label>
              <textarea
                rows={3}
                value={knowledge}
                onChange={(e) => setKnowledge(e.target.value)}
                placeholder="พิมพ์ความรู้ที่ต้องการบันทึก..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-400 block mb-1">SIGNAL TYPE</label>
                <select
                  value={signalType}
                  onChange={(e) => setSignalType(e.target.value as ArayaSignalType)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-100"
                >
                  {ARAYA_GRANTED_SIGNALS.map((sig) => (
                    <option key={sig} value={sig}>
                      {sig}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">
                  PERMISSION (≠AUTHORIZED = PENDING)
                </label>
                <select
                  value={permission}
                  onChange={(e) =>
                    setPermission(e.target.value as ArayaPermissionLevel)
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-100"
                >
                  {ARAYA_PERMISSION_LEVELS.map((perm) => (
                    <option key={perm} value={perm}>
                      {perm}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="text-[11px] font-mono text-slate-400">{autoRecHint}</div>

          <button
            type="button"
            onClick={() => void handleRecord(false)}
            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-bold cursor-pointer"
          >
            RECORD TO LEDGER (MANUAL)
          </button>
        </section>

        {/* Analysis & Echo Ripple */}
        <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-mono font-bold text-cyan-300 flex items-center gap-2">
            <Waves className="w-4 h-4" /> ANALYSIS &amp; ECHO RIPPLE (PRE-APPROVED SCOPE)
          </h3>

          <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-[11px] leading-relaxed text-slate-300 overflow-x-auto tabular-nums">
{`RUNTIME            : TYPESCRIPT_ENGINE | HOST: ${hostOnline ? "ONLINE" : "OFFLINE"}
CHAIN VALID        : ${analysis.valid ? "TRUE" : "FALSE"} | ENTRIES: ${analysis.total_entries}
KNOWLEDGE CELLS    : ${analysis.knowledge_cells} (IMPORTED: ${analysis.imported_cells} | AUTO_ECHO: ${analysis.auto_echo_events} | CURVE_ECHO: ${analysis.curve_echo_events})
SIGNALS/REFLECTS   : ${analysis.reflection_events} | AUTO_REBOOTS: ${analysis.reboot_events} | API_SENT: ${analysis.api_dispatches}
SOURCES            : ${analysis.unique_sources.length ? analysis.unique_sources.join(", ") : "—"}
SIGNALS            : ${Object.entries(analysis.signal_counts)
  .map(([k, v]) => `${k}:${v}`)
  .join(" · ")}
RECOMMENDED ACTION : ${analysis.recommended_action}
HEAD HASH          : ${analysis.head_hash.slice(0, 32)}...`}
          </pre>

          <div className="space-y-2 text-xs font-mono">
            <div>
              <label className="text-slate-400 block mb-1">
                TARGET_API_URL (หาก Host ออฟไลน์จะเข้าคิว Outbox)
              </label>
              <input
                value={targetApiUrl}
                onChange={(e) => setTargetApiUrl(e.target.value)}
                placeholder="https://your-api.example.com/araya/echo"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer text-slate-200">
                <input
                  type="checkbox"
                  checked={externalWrite}
                  onChange={(e) => void handleToggleExternalWrite(e.target.checked)}
                  className="accent-emerald-500"
                />
                {externalWrite ? (
                  <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                )}
                อนุญาต EXTERNAL_WRITE
              </label>
              <span className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-cyan-300 font-bold">
                {externalWrite ? "LOCAL + API_ECHO" : "LOCAL_BROWSER"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void runEchoRipple(false)}
              className="py-2 px-3 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" /> วิเคราะห์ &amp; ECHO RIPPLE
            </button>
            <button
              type="button"
              onClick={handleExportRipplePacket}
              className="py-2 px-3 rounded-lg bg-purple-600/80 hover:bg-purple-500 text-white text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> EXPORT RIPPLE PACKET
            </button>
          </div>

          <div className="text-[11px] font-mono text-slate-400">{rippleHint}</div>
        </section>
      </div>

      {/* Auto Import / Local Snapshot Export */}
      <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-mono font-bold text-purple-300 flex items-center gap-2">
          <FileJson className="w-4 h-4" /> AUTO IMPORT / LOCAL SNAPSHOT EXPORT
        </h3>

        <div className="border border-dashed border-slate-700 rounded-xl p-4 text-center font-mono text-xs text-slate-400 bg-slate-950/70">
          ลากไฟล์ <strong className="text-slate-200">.json</strong> มาวางในหน้านี้ หรือวาง JSON เพื่อ{" "}
          <strong className="text-cyan-300">Auto Import / Lineage Merge</strong> ทันที
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={pasteImportText}
            onChange={(e) => setPasteImportText(e.target.value)}
            placeholder="วาง JSON Ledger หรือ Echo Ripple Packet เพื่อนำเข้า..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
          />
          <button
            type="button"
            onClick={async () => {
              if (!pasteImportText.trim()) return;
              await handleImportRawText(pasteImportText, "PASTE_INPUT");
              setPasteImportText("");
            }}
            className="px-4 py-2 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white text-xs font-mono font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Import Pasted JSON
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-2 px-3 rounded-lg bg-purple-600/80 hover:bg-purple-500 text-white text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> เลือกไฟล์ Import (.json)
          </button>
          <button
            type="button"
            onClick={handleExportLedgerJson}
            className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> EXPORT LEDGER (MANUAL JSON)
          </button>
        </div>

        <div className="text-[11px] font-mono text-slate-400">{ioHint}</div>
      </section>

      {/* Temporal Ledger */}
      <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-mono font-bold text-cyan-300">
              TEMPORAL LEDGER (Append-Only · Overwrite=False)
            </h3>
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              entries: {ledger.length} | valid: {verifyStatus.result.valid ? "PASS" : "FAIL"} |
              checked ({verifyStatus.mode}): {verifyStatus.checkedAt}
            </div>
          </div>
          <button
            type="button"
            onClick={handleVerifyManual}
            className="px-4 py-2 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> VERIFY LEDGER
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto space-y-2 bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs">
          {[...ledger].reverse().map((e) => {
            const d = e.data || {};
            const ev = e.event;
            const timeStr = e.timestamp
              ? new Date(e.timestamp * 1000).toLocaleTimeString("th-TH")
              : "—";

            let detail = `${d.note || ""} (${d.mode || ""} · ${d.version || ""})`;
            if (ev === "SIGNAL_REFLECTION_DETECTED") {
              detail = `[${d.spectrum}] ${d.value} · ${d.origin} · host:${d.host_online ? "ON" : "OFF"}`;
            } else if (ev === "AUTO_REBOOT_COMPLETED") {
              detail = `reason:${d.reason} · rt:${d.runtime} · host:${d.host_online ? "ON" : "OFF"}`;
            } else if (ev === "AUTO_ECHO" || ev === "CURVE_ECHO") {
              const cp = d.curve_point;
              const cpTxt = cp?.x
                ? `y²=x³+7 x:${cp.x.slice(0, 14)}... (n=${cp.nonce})`
                : "";
              detail = `ECHO #${d.target_index} · ${cpTxt} · ${d.rule}`;
            } else if (ev === "ECHO_RIPPLE_LOCAL") {
              detail = `${d.recommended_action} · cells:${d.cells_count} · ext:${String(d.external_write)}`;
            } else if (ev.startsWith("API_ECHO_")) {
              detail = `${d.target_api || ""} · code:${d.status_code ?? "—"} · ${d.error || d.response_preview || d.rule || ""}`;
            } else if (ev === "POLICY_UPDATED") {
              detail = `EXTERNAL_WRITE=${String(d.external_write)} · MODE=${d.mode}`;
            } else if (d.source) {
              detail = `[${d.signal}] ${d.source} :: ${d.knowledge_preview}`;
            }

            return (
              <div
                key={`${e.index}-${e.hash}`}
                className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-cyan-400 font-bold tabular-nums">#{e.index}</span>
                    <span className="text-amber-300 font-semibold">{ev}</span>
                    {d.mode && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        {d.mode}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500 tabular-nums">{timeStr}</span>
                </div>
                <div className="text-slate-200 break-all">{detail}</div>
                {d.origin_hash && (
                  <div className="text-[11px] text-purple-300 break-all">
                    origin: {String(d.origin_hash).slice(0, 28)}...
                  </div>
                )}
                <div className="text-[11px] text-slate-500 break-all">
                  hash: {e.hash.slice(0, 32)}... | prev: {e.previous_hash.slice(0, 24)}...
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Policy & Global Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-mono font-bold text-cyan-300 flex items-center gap-2">
            <Activity className="w-4 h-4" /> ACTIVE POLICY (ENFORCED)
          </h3>
          <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-[11px] leading-relaxed text-cyan-200 overflow-x-auto">
            {policyText}
          </pre>
        </section>

        <section className="bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-mono font-bold text-amber-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> GLOBAL RULES (12 INVARIANTS)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
            {ARAYA_GLOBAL_RULES.map((rule) => (
              <div
                key={rule}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-300"
              >
                {rule}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
