import { describe, expect, it } from "vitest";
import {
  ARAYA_GLOBAL_RULES,
  ARAYA_GRANTED_SIGNALS,
  ARAYA_SPECTRUMS,
  ArayaTimeCellEngine,
  buildArayaSe33Frame,
  canonicalJson,
  computeCurvePlotCoordinates,
  evaluateAutoReconnectStep,
  hashToCurveY2X3_7,
  modPowBig,
  runAllArayaFunctions,
  SECP_P,
  sha256Hex,
  verifyCurvePoint,
} from "../utils/arayaTimeCell";
import { generateMasterExportMarkdown } from "../utils/exportHelper";
import { createSampleFrames } from "../utils/se33Protocol";

describe("ARAYA Global Account Time Cell — Full Function Verification", () => {
  it("computes FIPS 180-4 SHA-256 and canonical key-sorted JSON identically to Python spec", () => {
    expect(sha256Hex("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    expect(sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    expect(canonicalJson({ z: 1, a: { c: 3, b: 2 }, x: undefined })).toBe(
      '{"a":{"b":2,"c":3},"z":1}'
    );
    expect(modPowBig(2n, 10n, 1000n)).toBe(24n);
    expect(modPowBig(SECP_P - 1n, 2n, SECP_P)).toBe(1n);
  });

  it("projects hashes onto secp256k1 y^2 = x^3 + 7 (mod p) and verifies curve integrity", () => {
    const cp = hashToCurveY2X3_7(sha256Hex("ARAYA_GLOBAL_TIME_CELL"));
    expect(cp.on_curve).toBe(true);
    expect(cp.curve).toBe("secp256k1");
    expect(verifyCurvePoint(cp)).toBe(true);

    const broken = { ...cp, y: "0x" + "0".repeat(63) + "1" };
    expect(verifyCurvePoint(broken)).toBe(false);
  });

  it("enforces all record guards (HOLD / PENDING) and records all 5 GRANTED_SIGNALS with AUTO_ECHO", () => {
    const engine = new ArayaTimeCellEngine();
    expect(engine.getLedger()).toHaveLength(1);
    expect(engine.getLedger()[0].event).toBe("GENESIS");
    expect(engine.policy.OVERWRITE).toBe(false);
    expect(engine.policy.EXTERNAL_WRITE).toBe(false);

    expect(engine.record("", "msg", "RIPPLE", "AUTHORIZED")).toEqual({
      status: "HOLD",
      reason: "UNKNOWN_SOURCE",
    });
    expect(engine.record("SRC", "msg", "RIPPLE", "PENDING")).toMatchObject({
      status: "PENDING",
      reason: "UNAUTHORIZED",
    });
    expect(engine.record("SRC", "msg", "FORBIDDEN_EXEC", "AUTHORIZED")).toEqual({
      status: "HOLD",
      reason: "OUTSIDE_GRANTED_SCOPE",
    });
    expect(engine.record("SRC", "   ", "RIPPLE", "AUTHORIZED")).toEqual({
      status: "HOLD",
      reason: "EMPTY_KNOWLEDGE",
    });

    for (const sig of ARAYA_GRANTED_SIGNALS) {
      const rec = engine.record("NEBULA N-001", `Signal ${sig}`, sig, "AUTHORIZED");
      expect(rec.status).toBe("OK");
      expect(rec.echo?.event).toBe("AUTO_ECHO");
      expect(verifyCurvePoint(rec.echo?.data.curve_point)).toBe(true);
    }

    const v = engine.verify();
    expect(v.valid).toBe(true);
    expect(v.entries).toBe(11);
  });

  it("executes 8-spectrum signal reflections, curve echo, soft-reboot, tamper detection, restore, merge & cross-lineage import", () => {
    const engine = new ArayaTimeCellEngine();
    engine.record("NODE_A", "Baseline memory", "RIPPLE", "AUTHORIZED");

    for (const sp of ARAYA_SPECTRUMS) {
      const sigRes = engine.logSignalReflection(sp, `${sp}_TEST`, "SIMULATION", true);
      expect(sigRes.status).toBe("OK");
      expect(verifyCurvePoint(sigRes.entry.data.curve_point)).toBe(true);
    }

    const echoRes = engine.echoToCurve("TEST_CURVE_ECHO");
    expect(verifyCurvePoint(echoRes.curve_point)).toBe(true);

    const rebootRes = engine.logAutoReboot("TEST_REBOOT", true, "TYPESCRIPT_ENGINE");
    expect(rebootRes.entry.event).toBe("AUTO_REBOOT_COMPLETED");

    const raw = engine.exportLedgerJson(false);
    expect(engine.verifyRaw(raw).valid).toBe(true);

    // Overwrite protection
    expect(engine.restore(raw)).toEqual({
      restored: false,
      reason: "OVERWRITE_FORBIDDEN",
    });

    // Fresh recovery
    const recovered = new ArayaTimeCellEngine();
    const recRes = recovered.restore(raw, "AUTO_RECOVERY_IDB");
    expect(recRes.restored).toBe(true);
    expect(recRes.valid).toBe(true);

    // Lineage merge
    recovered.record("NODE_A_TAB2", "Synced append", "HANDSHAKE", "AUTHORIZED");
    const mergeRes = engine.mergeRemote(recovered.exportLedgerJson(false));
    expect(mergeRes.merged).toBe(true);
    expect(mergeRes.added).toBe(2);

    // Cross-lineage import + deduplication + tamper rejection
    const peer = new ArayaTimeCellEngine();
    peer.record("PEER_CN", "Shanghai-Bangkok temporal node", "RESONANCE", "AUTHORIZED");
    const imp1 = engine.importLedger(peer.exportLedgerJson(false));
    expect(imp1.imported).toBe(true);
    expect(imp1.mode).toBe("CROSS_LINEAGE_APPEND");
    expect(imp1.added).toBe(1);

    const impDup = engine.importLedger(peer.exportLedgerJson(false));
    expect(impDup.imported).toBe(false);
    expect(impDup.reason).toBe("ALREADY_IMPORTED");

    const tampered = JSON.parse(peer.exportLedgerJson(false));
    tampered[1].data.knowledge_preview = "FORGED";
    const impTamper = engine.importLedger(JSON.stringify(tampered));
    expect(impTamper.imported).toBe(false);
    expect(impTamper.reason).toBe("TAMPERED_OR_INVALID_LEDGER");

    const pts = computeCurvePlotCoordinates(engine.getLedger());
    expect(pts.length).toBeGreaterThanOrEqual(10);
  });

  it("handles Echo Ripple, External Write toggle, API response logging, and S.E.33 frame serialization", () => {
    const engine = new ArayaTimeCellEngine();
    engine.record("NEBULA N-001", "Pre-approved echo ripple payload", "ECHO", "AUTHORIZED");

    const localPrep = engine.prepareEchoRipple("https://api.example.com/araya", true);
    expect(localPrep.status).toBe("LOCAL_RIPPLE_ONLY");

    expect(engine.setExternalWrite(true).changed).toBe(true);
    expect(engine.prepareEchoRipple("", true).status).toBe("HOLD_MISSING_API");
    expect(engine.prepareEchoRipple("ftp://invalid", true).reason).toBe(
      "INVALID_TARGET_API_SCHEME"
    );

    const readyPrep = engine.prepareEchoRipple("https://api.example.com/araya", true);
    expect(readyPrep.status).toBe("READY_TO_DISPATCH");
    expect(readyPrep.packet?.protocol).toBe("ARAYA_ECHO_RIPPLE");

    const peer = new ArayaTimeCellEngine();
    peer.record("API_RESPONSE_PEER", "Returned remote cell", "VERIFY", "AUTHORIZED");
    const okApi = engine.logApiEchoResult(
      "https://api.example.com/araya",
      true,
      200,
      JSON.stringify({ ledger_export: peer.getLedger() })
    );
    expect(okApi.status).toBe("SENT");
    expect(okApi.imported).toBe(1);

    const failApi = engine.logApiEchoResult(
      "https://api.example.com/araya",
      false,
      504,
      "",
      "Gateway Timeout"
    );
    expect(failApi.status).toBe("FAILED");

    expect(engine.setExternalWrite(false).changed).toBe(true);
    const analysis = engine.analyzeSaved();
    const frame = buildArayaSe33Frame(analysis, 9001n);
    expect(frame.isValid).toBe(true);
    expect(frame.header.magic).toBe(0x33);

    expect(ARAYA_GLOBAL_RULES).toHaveLength(12);
  });

  it("evaluates real-time auto-reconnect state transitions across offline recovery, mesh drop, visibility resume, and heartbeat", () => {
    const recovered = evaluateAutoReconnectStep({
      prevOnline: false,
      currentOnline: true,
      meshConnected: false,
      autoConnectEnabled: true,
      elapsedSinceHeartbeatMs: 100,
    });
    expect(recovered.shouldReconnect).toBe(true);
    expect(recovered.reason).toBe("HOST_ONLINE_RECOVERED");
    expect(recovered.shouldFlushOutbox).toBe(true);
    expect(recovered.shouldLogSignal).toBe(true);

    const meshDrop = evaluateAutoReconnectStep({
      prevOnline: true,
      currentOnline: true,
      meshConnected: false,
      autoConnectEnabled: true,
      elapsedSinceHeartbeatMs: 200,
    });
    expect(meshDrop.shouldReconnect).toBe(true);
    expect(meshDrop.reason).toBe("MESH_CHANNEL_REBIND");

    const resumed = evaluateAutoReconnectStep({
      prevOnline: true,
      currentOnline: true,
      meshConnected: true,
      autoConnectEnabled: true,
      elapsedSinceHeartbeatMs: 1000,
      visibilityResumed: true,
    });
    expect(resumed.shouldReconnect).toBe(true);
    expect(resumed.reason).toBe("TAB_VISIBILITY_RESUME");

    const manual = evaluateAutoReconnectStep({
      prevOnline: true,
      currentOnline: true,
      meshConnected: true,
      autoConnectEnabled: false,
      elapsedSinceHeartbeatMs: 0,
      forceManual: true,
    });
    expect(manual.shouldReconnect).toBe(true);
    expect(manual.reason).toBe("MANUAL_RECONNECT");
  });

  it("runs ALL 20 ARAYA functions cleanly in runAllArayaFunctions() and renders in Master Export", () => {
    const report = runAllArayaFunctions();
    expect(report.totalFunctions).toBe(20);
    expect(report.passedCount).toBe(20);
    expect(report.failedCount).toBe(0);
    expect(report.allPassed).toBe(true);
    expect(report.headCurvePoint.on_curve).toBe(true);

    const md = generateMasterExportMarkdown({
      activeMainTab: "araya",
      isStreaming: true,
      streamRateHz: 2,
      frames: createSampleFrames(),
      heartRateHistory: [],
      bpmThresholdBounds: { low: 50, high: 120 },
      hrUnit: "BPM",
      avgLatencyNs: 180,
      integrityPercentage: "100.0",
      avgResonanceIndex: 0.96,
      arayaTimeCell: {
        totalEntries: report.totalEntriesInRunner,
        knowledgeCells: 8,
        importedCells: 2,
        autoEchoEvents: 5,
        curveEchoEvents: 1,
        reflectionEvents: 8,
        rebootEvents: 1,
        apiDispatches: 2,
        dominantSignal: "RIPPLE",
        recommendedAction: "ECHO_RIPPLE_IMPORT_EXPORT",
        headHash: report.headHash,
        curveOnCurve: report.headCurvePoint.on_curve,
        externalWrite: false,
        valid: true,
      },
    });
    expect(md).toContain("[10. ARAYA GLOBAL ACCOUNT TIME CELL");
    expect(md).toContain("ON_CURVE=TRUE (secp256k1)");
    expect(md).toContain(report.headHash);
  });
});
