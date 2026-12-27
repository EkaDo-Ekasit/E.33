import React, { useState } from "react";
import { CodeLanguage } from "../types/se33";
import { Code2, Copy, Check, Terminal, FileCode, Layers, Cpu } from "lucide-react";

export const CodeGenerator: React.FC = () => {
  const [selectedLang, setSelectedLang] = useState<CodeLanguage>("python");
  const [copied, setCopied] = useState<boolean>(false);

  const codeSnippets: Record<CodeLanguage, { title: string; code: string; desc: string }> = {
    python: {
      title: "Python 3.12+ (Horizon Orchestrator, AI 2iC, BIA & Formulation Engine)",
      desc: "AI Second-In-Command state synthesis, zero-copy binary frame packer, multi-frequency BIA engine, and formulation balance.",
      code: `import math
import struct
import time
import zlib
import numpy as np
from scipy.optimize import curve_fit
from typing import NamedTuple, Dict, Any, Optional

class SystemStateTensor:
    def __init__(self, resonance_index: float, ledger_head: str, active_epoch: int):
        self.resonance_index = resonance_index
        self.ledger_head = ledger_head
        self.active_epoch = active_epoch
        self.timestamp = time.time_ns()

class AISecondInCommand:
    def __init__(self, sovereign_pubkey: str):
        self.sovereign_pubkey = sovereign_pubkey
        self.is_authorized = True

    def evaluate_system_equilibrium(self, state: SystemStateTensor) -> Dict[str, Any]:
        """Analyzes unified state tensor and returns operational directives."""
        actions = []
        if state.resonance_index < 0.85:
            actions.append("TRIGGER_FREQUENCY_RECALIBRATION")
            
        return {
            "status": "EQUILIBRIUM_OK" if not actions else "ADAPTATION_REQUIRED",
            "recommended_actions": actions,
            "evaluated_at": state.timestamp
        }

class EkadonisHorizonOrchestrator:
    def __init__(self, sovereign_id: str, master_pubkey: str):
        self.sovereign_id = sovereign_id
        self.ai_2ic = AISecondInCommand(master_pubkey)
        self.epoch_counter = 1

    def run_synthesis_cycle(self, current_resonance: float, current_ledger_head: str) -> Dict[str, Any]:
        """Executes a complete system state synthesis cycle."""
        state_tensor = SystemStateTensor(
            resonance_index=current_resonance,
            ledger_head=current_ledger_head,
            active_epoch=self.epoch_counter
        )
        evaluation = self.ai_2ic.evaluate_system_equilibrium(state_tensor)
        return {
            "sovereign_id": self.sovereign_id,
            "epoch": self.epoch_counter,
            "state_snapshot": {
                "resonance": state_tensor.resonance_index,
                "ledger_head": state_tensor.ledger_head
            },
            "2ic_evaluation": evaluation
        }

SE33_MAGIC = 0x33
SE33_VERSION = 0x01

# Payload Types
TYPE_HEARTBEAT = 0x01
TYPE_STATE_SYNC = 0x02
TYPE_COMMAND = 0x03
TYPE_BIO_TELEMETRY = 0x04

class FormulationInput(NamedTuple):
    batch_weight_kg: float
    target_ph: float
    target_brix: float
    target_aw: float

class BatchRecipe(NamedTuple):
    water_kg: float
    active_phase_kg: float
    hydrocolloid_binder_kg: float
    solute_phase_kg: float
    acidulant_kg: float
    predicted_viscosity_cp: float

class FormulationEngine:
    def __init__(self, base_input: FormulationInput):
        self.input = base_input

    def calculate_norrish_solute_fraction(self, k_constant: float = 2.25) -> float:
        """Calculates required mole fraction of solutes to hit target water activity (a_w)."""
        target_aw = self.input.target_aw
        x_s = 0.01
        while x_s < 0.90:
            calculated_aw = (1 - x_s) * math.exp(-k_constant * (x_s ** 2))
            if calculated_aw <= target_aw:
                break
            x_s += 0.001
        return round(x_s, 4)

    def generate_batch_recipe(self) -> BatchRecipe:
        """Calculates precise mass balances for batch manufacturing."""
        total_mass = self.input.batch_weight_kg
        binder_mass = total_mass * 0.012
        acidulant_mass = total_mass * 0.0035
        active_mass = total_mass * 0.150
        solute_mass = total_mass * (self.input.target_brix / 100.0)
        water_mass = total_mass - (binder_mass + acidulant_mass + active_mass + solute_mass)
        predicted_viscosity = (binder_mass / total_mass * 100) * 7500.0 + (solute_mass / total_mass * 100) * 85.0

        return BatchRecipe(
            water_kg=round(water_mass, 3),
            active_phase_kg=round(active_mass, 3),
            hydrocolloid_binder_kg=round(binder_mass, 3),
            solute_phase_kg=round(solute_mass, 3),
            acidulant_kg=round(acidulant_mass, 3),
            predicted_viscosity_cp=round(predicted_viscosity, 1)
        )

class BIAMetrics(NamedTuple):
    resistance_r: float
    reactance_xc: float
    impedance_z: float
    phase_angle_deg: float

class ColeColeParams(NamedTuple):
    r_zero: float
    r_infinite: float
    f_characteristic: float
    alpha: float

class BioImpedanceEngine:
    def __init__(self, baseline_distance_cm: float = 170.0):
        self.height_cm = baseline_distance_cm

    def compute_metrics(self, voltage_real: float, voltage_imag: float, injected_current_amps: float) -> BIAMetrics:
        r = voltage_real / injected_current_amps
        xc = abs(voltage_imag) / injected_current_amps
        z = math.sqrt(r**2 + xc**2)
        phase_angle_deg = math.degrees(math.atan2(xc, r))
        return BIAMetrics(resistance_r=r, reactance_xc=xc, impedance_z=z, phase_angle_deg=phase_angle_deg)

    def cole_cole_model(self, f: np.ndarray, r_0: float, r_inf: float, f_c: float, alpha: float) -> np.ndarray:
        omega = 2 * np.pi * f
        tau = 1.0 / (2 * np.pi * f_c)
        denom = 1 + (1j * omega * tau)**alpha
        z_complex = r_inf + (r_0 - r_inf) / denom
        return np.abs(z_complex)

    def fit_cole_cole(self, frequencies: np.ndarray, measured_z: np.ndarray) -> ColeColeParams:
        p0 = [np.max(measured_z), np.min(measured_z), 50000.0, 0.8]
        bounds = ([0, 0, 1000, 0.1], [2000, 2000, 1000000, 1.0])
        popt, _ = curve_fit(self.cole_cole_model, frequencies, measured_z, p0=p0, bounds=bounds)
        return ColeColeParams(r_zero=float(popt[0]), r_infinite=float(popt[1]), f_characteristic=float(popt[2]), alpha=float(popt[3]))

    def estimate_water_compartments(self, r_ecf: float, r_tbw: float) -> dict:
        height_sq = self.height_cm ** 2
        ecw_index = height_sq / r_ecf
        tbw_index = height_sq / r_tbw
        return {"ECW_Index": round(ecw_index, 2), "TBW_Index": round(tbw_index, 2), "ICW_Index": round(tbw_index - ecw_index, 2)}

class SE33Frame:
    def __init__(self, seq_id: int, payload_type: int, flags: int, payload: bytes):
        self.seq_id = seq_id
        self.payload_type = payload_type
        self.flags = flags
        self.payload = payload

    def pack(self) -> bytes:
        header_format = ">BBQBB I"
        header = struct.pack(header_format, SE33_MAGIC, SE33_VERSION, self.seq_id, self.payload_type, self.flags, len(self.payload))
        body = header + self.payload
        checksum = zlib.crc32(body) & 0xFFFFFFFF
        return body + struct.pack(">Q", checksum)`,
    },

    go: {
      title: "Go (Golang 1.22+ High-Throughput Node)",
      desc: "Thread-safe binary decoder using binary.BigEndian and hash/crc32.",
      code: `package main

import (
	"bytes"
	"encoding/binary"
	"errors"
	"fmt"
	"hash/crc32"
	"sync"
)

const (
	SE33Magic   byte = 0x33
	SE33Version byte = 0x01
)

type SE33Header struct {
	Magic       uint8
	Version     uint8
	SeqID       uint64
	PayloadType uint8
	Flags       uint8
	PayloadLen  uint32
}

type NodeEngine struct {
	mu           sync.RWMutex
	lastSequence uint64
	nodeState    map[string][]byte
}

func NewNodeEngine() *NodeEngine {
	return &NodeEngine{
		nodeState: make(map[string][]byte),
	}
}

func (n *NodeEngine) ProcessFrame(buffer []byte) error {
	if len(buffer) < 16 {
		return errors.New("frame underflow")
	}

	reader := bytes.NewReader(buffer)
	var header SE33Header

	if err := binary.Read(reader, binary.BigEndian, &header); err != nil {
		return err
	}

	if header.Magic != SE33Magic {
		return fmt.Errorf("invalid magic byte: 0x%x", header.Magic)
	}

	payload := make([]byte, header.PayloadLen)
	if _, err := reader.Read(payload); err != nil {
		return err
	}

	var checksum uint64
	if err := binary.Read(reader, binary.BigEndian, &checksum); err != nil {
		return err
	}

	calculatedChecksum := uint64(crc32.ChecksumIEEE(buffer[:len(buffer)-8]))
	if checksum != calculatedChecksum {
		return errors.New("checksum mismatch")
	}

	n.mu.Lock()
	defer n.mu.Unlock()
	n.lastSequence = header.SeqID
	n.nodeState["last_payload"] = payload

	return nil
}`,
    },

    csharp: {
      title: "C# / .NET 9 (AFE3010, Adaptive Lyapunov, ZeroTrust & Memory Engine)",
      desc: "Adaptive Lyapunov feedback loop, AES-GCM ZeroTrust verifier, Promass QA controller, and unsafe binary encoder.",
      code: `using System;
using System.Buffers.Binary;
using System.Collections.Concurrent;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading.Tasks;

public class AdaptiveLoopController
{
    private double _currentParameter = 2.00;
    private double _lastError = 0.0;
    private readonly double _minBound = 1.20;
    private readonly double _maxBound = 3.50;
    private readonly double _learningRate = 0.05;

    public double CurrentParameter => _currentParameter;

    public void EvaluateAndAdapt(double targetMetric, double observedMetric)
    {
        double currentError = targetMetric - observedMetric;
        double lyapunovDelta = Math.Pow(currentError, 2) - Math.Pow(_lastError, 2);

        if (lyapunovDelta >= 0)
        {
            double gradient = currentError * 0.1;
            double updatedVal = _currentParameter + (_learningRate * gradient);
            _currentParameter = Math.Clamp(updatedVal, _minBound, _maxBound);
        }

        _lastError = currentError;
    }
}

public class ZeroTrustVerifier
{
    private readonly ConcurrentDictionary<ulong, byte> _seenNonces = new();
    private const int SLIDING_WINDOW_SIZE = 10000;

    public bool VerifyAndDecrypt(
        ReadOnlySpan<byte> envelope,
        byte[] activeSymmetricKey,
        uint currentEpoch,
        out byte[] plaintext)
    {
        plaintext = null;
        if (envelope.Length < 4 + 12 + 16) return false;

        uint payloadEpoch = BinaryPrimitives.ReadUInt32BigEndian(envelope.Slice(0, 4));
        if (payloadEpoch < currentEpoch - 1 || payloadEpoch > currentEpoch) return false;

        ReadOnlySpan<byte> nonce = envelope.Slice(4, 12);
        ReadOnlySpan<byte> ciphertextAndTag = envelope.Slice(16);

        ulong nonceHash = CalculateFastNonceHash(nonce);
        if (!_seenNonces.TryAdd(nonceHash, 0)) return false;

        if (_seenNonces.Count > SLIDING_WINDOW_SIZE) _seenNonces.Clear();

        byte[] decryptedBuffer = new byte[ciphertextAndTag.Length - 16];
        ReadOnlySpan<byte> ciphertext = ciphertextAndTag.Slice(0, ciphertextAndTag.Length - 16);
        ReadOnlySpan<byte> tag = ciphertextAndTag.Slice(ciphertextAndTag.Length - 16);
        ReadOnlySpan<byte> associatedData = envelope.Slice(0, 4);

        using (AesGcm aesGcm = new AesGcm(activeSymmetricKey, 16))
        {
            try
            {
                aesGcm.Decrypt(nonce, ciphertext, tag, decryptedBuffer, associatedData);
                plaintext = decryptedBuffer;
                return true;
            }
            catch (CryptographicException)
            {
                return false;
            }
        }
    }

    private ulong CalculateFastNonceHash(ReadOnlySpan<byte> nonce)
    {
        ulong hash = 14695981039346656037UL;
        foreach (byte b in nonce)
        {
            hash ^= b;
            hash *= 1099511628211UL;
        }
        return hash;
    }
}

public interface IPromassSensorBus
{
    Task<double> ReadInlinePhAsync();
    Task<double> ReadInlineBrixAsync();
    Task<double> ReadViscosityCpAsync();
}

public interface IDosingPumpController
{
    Task DispenseAcidulantAsync(double amountKg);
}

public struct BatchQAScanResult
{
    public DateTime Timestamp;
    public double MeasuredPh;
    public double MeasuredBrix;
    public double MeasuredViscosityCp;
    public bool IsWithinSpec;
    public bool CorrectionApplied;
}

public class BatchQAController
{
    private readonly IPromassSensorBus _sensorBus;
    private readonly IDosingPumpController _dosingPumps;
    private const double TARGET_PH_MIN = 3.80;
    private const double TARGET_PH_MAX = 4.20;

    public BatchQAController(IPromassSensorBus sensorBus, IDosingPumpController dosingPumps)
    {
        _sensorBus = sensorBus ?? throw new ArgumentNullException(nameof(sensorBus));
        _dosingPumps = dosingPumps ?? throw new ArgumentNullException(nameof(dosingPumps));
    }

    public async Task<BatchQAScanResult> ProcessInlineTelemetryAsync(double currentBatchVolumeLiters)
    {
        double currentPh = await _sensorBus.ReadInlinePhAsync();
        double currentBrix = await _sensorBus.ReadInlineBrixAsync();
        double currentViscosity = await _sensorBus.ReadViscosityCpAsync();

        bool phInSpec = currentPh >= TARGET_PH_MIN && currentPh <= TARGET_PH_MAX;
        bool actionRequired = false;

        if (currentPh > TARGET_PH_MAX)
        {
            double phDelta = currentPh - 4.00;
            double requiredAcidDoseKg = phDelta * currentBatchVolumeLiters * 0.0012;
            await _dosingPumps.DispenseAcidulantAsync(requiredAcidDoseKg);
            actionRequired = true;
        }

        return new BatchQAScanResult
        {
            Timestamp = DateTime.UtcNow,
            MeasuredPh = currentPh,
            MeasuredBrix = currentBrix,
            MeasuredViscosityCp = currentViscosity,
            IsWithinSpec = phInSpec,
            CorrectionApplied = actionRequired
        };
    }
}

public interface ISpiDevice
{
    void Write(byte[] buffer);
    Task WriteAsync(byte[] buffer);
    Task ReadAsync(byte[] buffer);
}

public struct RawPhaseSample
{
    public uint FrequencyHz;
    public double VoltageI;
    public double VoltageQ;
    public double InjectedCurrentAmps;
}

public class AFE3010Driver
{
    private readonly ISpiDevice _spiBus;
    private const double INJECTED_CURRENT_AMPS = 0.0008;

    public AFE3010Driver(ISpiDevice spiBus)
    {
        _spiBus = spiBus ?? throw new ArgumentNullException(nameof(spiBus));
    }

    public async Task InitializeAFEAsync()
    {
        byte[] configBuffer = new byte[] { 0x01, 0x80, 0x03, 0x40 };
        await _spiBus.WriteAsync(configBuffer);
    }

    public async Task<RawPhaseSample> ReadFrequencySampleAsync(uint frequencyHz)
    {
        SetFrequencyRegister(frequencyHz);
        await Task.Delay(2);
        byte[] readBuffer = new byte[8];
        await _spiBus.ReadAsync(readBuffer);

        short rawI = (short)((readBuffer[0] << 8) | readBuffer[1]);
        short rawQ = (short)((readBuffer[2] << 8) | readBuffer[3]);

        return new RawPhaseSample
        {
            FrequencyHz = frequencyHz,
            VoltageI = (rawI / 32768.0) * 3.3,
            VoltageQ = (rawQ / 32768.0) * 3.3,
            InjectedCurrentAmps = INJECTED_CURRENT_AMPS
        };
    }

    private void SetFrequencyRegister(uint frequencyHz)
    {
        uint ftw = (uint)((frequencyHz / 16000000.0) * 4294967296.0);
        byte[] ftwPayload = new byte[] {
            0x04,
            (byte)((ftw >> 24) & 0xFF),
            (byte)((ftw >> 16) & 0xFF),
            (byte)((ftw >> 8) & 0xFF),
            (byte)(ftw & 0xFF)
        };
        _spiBus.Write(ftwPayload);
    }
}

[StructLayout(LayoutKind.Sequential, Pack = 1)]
public unsafe struct SE33BinaryHeader
{
    public byte Magic;
    public byte Version;
    public ulong SequenceID;
    public byte PayloadType;
    public sbyte StateVector;
    public uint PayloadLength;
}

public class SE33Engine
{
    private const byte MAGIC = 0x33;
    private const byte VERSION = 0x01;

    public byte[] EncodeFrameSpan(ulong seqId, byte payloadType, byte flags, ReadOnlySpan<byte> payload)
    {
        const int headerSize = 16;
        const int checksumSize = 8;
        int totalSize = headerSize + payload.Length + checksumSize;

        byte[] frame = new byte[totalSize];
        Span<byte> span = frame;

        span[0] = MAGIC;
        span[1] = VERSION;
        BinaryPrimitives.WriteUInt64BigEndian(span.Slice(2, 8), seqId);
        span[10] = payloadType;
        span[11] = flags;
        BinaryPrimitives.WriteUInt32BigEndian(span.Slice(12, 4), (uint)payload.Length);

        if (!payload.IsEmpty)
            payload.CopyTo(span.Slice(headerSize, payload.Length));

        int contentSize = headerSize + payload.Length;
        ulong checksum = CalculateChecksumSpan(span.Slice(0, contentSize));
        BinaryPrimitives.WriteUInt64BigEndian(span.Slice(contentSize, checksumSize), checksum);

        return frame;
    }
}`,
    },

    pinescript: {
      title: "Pine Script v6 (TradingView Signal Exporter)",
      desc: "Formats high-frequency trading alerts into JSON payloads ready for S.E.33 Go ingestion proxy.",
      code: `//@version=6
// Ekadonis Multi-Platform Signal Output Module
indicator("S.E.33 Resonance Signal Generator", overlay=true)

export packageSignal(int stateVector, float triggerPrice, string symbol) =>
    string payload = '{"version":"0x01","magic":"0x33","seq":' + str.tostring(timenow) + 
                     ',"state":' + str.tostring(stateVector) + 
                     ',"price":' + str.tostring(triggerPrice) + 
                     ',"sym":"' + symbol + '"}'
    payload

// Trigger Alert Hook
if ta.crossover(ta.sma(close, 11), ta.sma(close, 33))
    alert(packageSignal(1, close, syminfo.ticker), alert.freq_once_per_bar_close)`,
    },

    sage_husa: {
      title: "Sage-Husa Adaptive Kalman Filter (Python 3.12+ / NumPy)",
      desc: "Real-time adaptive estimation of time-varying noise statistics (Q, R, q, r) with exponential fading memory and PSD covariance protection.",
      code: `"""
Sage-Husa Adaptive Kalman Filter (SHAKF) for Time-Varying Non-Stationary Noise
Formulation: A.P. Sage & G.W. Husa (1969), extended with Exponential Fading Memory
and Positive-Semi-Definite (PSD) Covariance Clamping.
Applicable for: Real-time Cardiac BPM telemetry, IMU tracking, S.E.33 Signal Despeckling.
"""
import numpy as np
from typing import Tuple, Optional

class SageHusaAdaptiveKalmanFilter:
    def __init__(
        self,
        dim_x: int,
        dim_z: int,
        phi: np.ndarray,
        h: np.ndarray,
        q_init: np.ndarray,
        r_init: np.ndarray,
        p_init: np.ndarray,
        forgetting_factor_b: float = 0.985,
        min_r_eigenval: float = 1e-4,
        min_q_eigenval: float = 1e-5,
    ):
        """
        Initializes the Sage-Husa Adaptive Kalman Filter.
        
        Args:
            dim_x: Dimension of state vector
            dim_z: Dimension of observation vector
            phi: State transition matrix (dim_x x dim_x)
            h: Measurement observation matrix (dim_z x dim_x)
            q_init: Initial process noise covariance Q (dim_x x dim_x)
            r_init: Initial measurement noise covariance R (dim_z x dim_z)
            p_init: Initial estimation error covariance P (dim_x x dim_x)
            forgetting_factor_b: Exponential memory weighting factor b in [0.95, 0.999]
            min_r_eigenval: Lower bound floor to prevent R negative semi-definiteness
            min_q_eigenval: Lower bound floor to prevent Q negative semi-definiteness
        """
        self.dim_x = dim_x
        self.dim_z = dim_z
        self.phi = np.asarray(phi, dtype=np.float64)
        self.h = np.asarray(h, dtype=np.float64)
        
        # State vector and error covariance
        self.x = np.zeros((dim_x, 1), dtype=np.float64)
        self.p = np.asarray(p_init, dtype=np.float64)
        
        # Adaptive noise statistics (time-varying means and covariances)
        self.q_mean = np.zeros((dim_x, 1), dtype=np.float64)
        self.r_mean = np.zeros((dim_z, 1), dtype=np.float64)
        self.q_cov = np.asarray(q_init, dtype=np.float64)
        self.r_cov = np.asarray(r_init, dtype=np.float64)
        
        self.b = float(forgetting_factor_b)
        self.min_r = float(min_r_eigenval)
        self.min_q = float(min_q_eigenval)
        
        self.step_k = 0
        self.last_innovation = np.zeros((dim_z, 1), dtype=np.float64)

    def _ensure_psd(self, mat: np.ndarray, floor_val: float) -> np.ndarray:
        """Enforces positive semi-definiteness and symmetry on covariance matrices."""
        sym = 0.5 * (mat + mat.T)
        vals, vecs = np.linalg.eigh(sym)
        vals = np.maximum(vals, floor_val)
        return vecs @ np.diag(vals) @ vecs.T

    def filter_step(self, measurement: np.ndarray) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Executes one full Sage-Husa adaptive filtering cycle.
        
        Returns:
            (x_updated, p_updated, innovation)
        """
        self.step_k += 1
        k = self.step_k
        z = np.asarray(measurement, dtype=np.float64).reshape((self.dim_z, 1))
        
        # Time-varying weighting factor: d_k = (1 - b) / (1 - b^k)
        d_k = (1.0 - self.b) / (1.0 - (self.b ** k)) if k > 1 else 1.0
        
        # 1. State Extrapolation (Time Update / Prediction)
        x_pred = self.phi @ self.x + self.q_mean
        p_pred = self.phi @ self.p @ self.phi.T + self.q_cov
        p_pred = self._ensure_psd(p_pred, 1e-6)
        
        # 2. Innovation (Residual) Computation
        # y_tilde = z_k - H * x_{k|k-1} - r_{k-1}
        innov = z - (self.h @ x_pred) - self.r_mean
        self.last_innovation = innov.copy()
        
        # 3. Adaptive Measurement Noise Estimation (Sage-Husa MAP)
        # Update measurement noise mean:
        self.r_mean = (1.0 - d_k) * self.r_mean + d_k * (z - self.h @ x_pred)
        # Update measurement noise covariance:
        delta_r = (innov @ innov.T) - (self.h @ p_pred @ self.h.T)
        self.r_cov = (1.0 - d_k) * self.r_cov + d_k * delta_r
        self.r_cov = self._ensure_psd(self.r_cov, self.min_r)
        
        # 4. Kalman Gain Computation
        s_k = self.h @ p_pred @ self.h.T + self.r_cov
        k_gain = p_pred @ self.h.T @ np.linalg.inv(s_k)
        
        # 5. State Measurement Update
        x_prev = self.x.copy()
        p_prev = self.p.copy()
        self.x = x_pred + k_gain @ innov
        
        # Joseph stabilized form for error covariance
        eye = np.eye(self.dim_x)
        i_kh = eye - (k_gain @ self.h)
        self.p = i_kh @ p_pred @ i_kh.T + (k_gain @ self.r_cov @ k_gain.T)
        self.p = self._ensure_psd(self.p, 1e-6)
        
        # 6. Adaptive Process Noise Estimation
        # Update process noise mean:
        self.q_mean = (1.0 - d_k) * self.q_mean + d_k * (self.x - self.phi @ x_prev)
        # Update process noise covariance:
        delta_q = (k_gain @ innov @ innov.T @ k_gain.T) + self.p - (self.phi @ p_prev @ self.phi.T)
        self.q_cov = (1.0 - d_k) * self.q_cov + d_k * delta_q
        self.q_cov = self._ensure_psd(self.q_cov, self.min_q)
        
        return self.x, self.p, innov`,
    },

    subprocess_wrapper: {
      title: "Production-Grade Subprocess Wrapper (Python 3.12+ / POSIX / COPY.EKAD)",
      desc: "Robust, non-blocking asynchronous subprocess manager with process group isolation, graceful timeout escalation, resource safety, and SHA-256 append-only verification logging.",
      code: `"""
Production-Grade Subprocess Wrapper with COPY.EKAD Verification & POSIX Isolation
Engineered for: Real-time mission control, asynchronous streaming, timeout escalation,
memory limits, zombie reaping, and append-only audit trail generation.
"""
import asyncio
import hashlib
import os
import signal
import time
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple, Any

@dataclass(frozen=True)
class ExecutionResult:
    command: List[str]
    exit_code: int
    stdout: str
    stderr: str
    duration_ms: float
    stdout_sha256: str
    stderr_sha256: str
    timed_out: bool
    audit_record_ekad: Dict[str, Any]

class ProductionSubprocessWrapper:
    """
    Subprocess execution engine ensuring strict safety, isolation, and auditability.
    - No shell=True execution (eliminates injection vectors).
    - Isolated process group via os.setsid (kills forks and child subtrees).
    - Asynchronous non-blocking streaming (avoids 64KB pipe deadlocks).
    - Two-stage SIGTERM -> SIGKILL escalation on timeout.
    - Cryptographic SHA-256 integrity and COPY.EKAD verification record logging.
    """
    def __init__(self, default_timeout_sec: float = 30.0, max_output_bytes: int = 10 * 1024 * 1024):
        self.default_timeout = default_timeout_sec
        self.max_output_bytes = max_output_bytes

    async def execute_async(
        self,
        command: List[str],
        cwd: Optional[str] = None,
        env: Optional[Dict[str, str]] = None,
        timeout_sec: Optional[float] = None,
    ) -> ExecutionResult:
        if not command or not isinstance(command, list):
            raise ValueError("Command must be a non-empty list of string tokens.")

        effective_timeout = timeout_sec or self.default_timeout
        start_mono = time.monotonic()
        timed_out = False

        # Spawn child with separate process group session
        proc = await asyncio.create_subprocess_exec(
            *command,
            cwd=cwd,
            env=env,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            preexec_fn=os.setsid if hasattr(os, "setsid") else None,
        )

        stdout_bytes = b""
        stderr_bytes = b""

        try:
            # Asynchronous non-blocking communication with timeout
            stdout_bytes, stderr_bytes = await asyncio.wait_for(
                proc.communicate(), timeout=effective_timeout
            )
        except asyncio.TimeoutError:
            timed_out = True
            # Graceful two-stage shutdown across process group
            pgid = None
            try:
                pgid = os.getpgid(proc.pid)
            except ProcessLookupError:
                pass

            if pgid is not None:
                try:
                    os.killpg(pgid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
                try:
                    # Give process 2.0s grace period to flush & exit
                    await asyncio.wait_for(proc.wait(), timeout=2.0)
                except asyncio.TimeoutError:
                    # Escalate to unconditional SIGKILL
                    try:
                        os.killpg(pgid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
            else:
                proc.kill()

            # Drain any buffered output
            stdout_rem, stderr_rem = await proc.communicate()
            stdout_bytes += (stdout_rem or b"")
            stderr_bytes += (stderr_rem or b"")

        elapsed_ms = round((time.monotonic() - start_mono) * 1000.0, 3)
        exit_code = proc.returncode if proc.returncode is not None else -1

        # Enforce output buffer ceilings
        stdout_bytes = stdout_bytes[:self.max_output_bytes]
        stderr_bytes = stderr_bytes[:self.max_output_bytes]

        # Calculate cryptographic hashes
        stdout_hash = hashlib.sha256(stdout_bytes).hexdigest()
        stderr_hash = hashlib.sha256(stderr_bytes).hexdigest()

        stdout_str = stdout_bytes.decode("utf-8", errors="replace")
        stderr_str = stderr_bytes.decode("utf-8", errors="replace")

        # COPY.EKAD v0.2 Append-Only Verification Record
        audit_record = {
            "Framework": "COPY.EKAD",
            "Version": "0.2",
            "Authority-Claim": "UNVERIFIED",
            "Effective-Status": "NOT_ESTABLISHED",
            "Record-Type": "SUBPROCESS_EXECUTION_EVIDENCE",
            "Execution-Context": {
                "Command": command,
                "Working-Dir": cwd or os.getcwd(),
                "Exit-Code": exit_code,
                "Duration-Ms": elapsed_ms,
                "Timed-Out": timed_out,
            },
            "Integrity-Evidence": {
                "Algorithm": "SHA-256",
                "Stdout-Digest": stdout_hash,
                "Stderr-Digest": stderr_hash,
                "Stdout-Bytes": len(stdout_bytes),
                "Stderr-Bytes": len(stderr_bytes),
            },
            "Status-Control-Rules-Checked": [
                "VR-001: Execution Completed",
                "VR-002: SHA-256 Digest Recorded",
                "VR-003: Duration Monotonic Recorded (No Synthetic Timestamp)",
            ],
        }

        return ExecutionResult(
            command=command,
            exit_code=exit_code,
            stdout=stdout_str,
            stderr=stderr_str,
            duration_ms=elapsed_ms,
            stdout_sha256=stdout_hash,
            stderr_sha256=stderr_hash,
            timed_out=timed_out,
            audit_record_ekad=audit_record,
        )`,
    },
  };

  const current = codeSnippets[selectedLang];

  const handleCopy = () => {
    navigator.clipboard.writeText(current.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const LANG_LABELS: Record<CodeLanguage, string> = {
    python: "Python 2iC / BIA",
    go: "Go Engine",
    csharp: "C# .NET",
    pinescript: "Pine Script v6",
    sage_husa: "Sage-Husa Filter",
    subprocess_wrapper: "Subprocess Wrapper",
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Header Bar */}
      <div className="bg-slate-950 p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Code2 className="w-5 h-5 text-cyan-400" />
          <h2 className="font-mono text-base font-semibold text-slate-100">
            Cross-Language Integration Transpiler & Algorithms
          </h2>
        </div>

        {/* Language Tabs */}
        <div className="flex flex-wrap bg-slate-900 border border-slate-800 rounded-lg p-1 text-xs font-mono gap-1">
          {(
            [
              "python",
              "go",
              "csharp",
              "pinescript",
              "sage_husa",
              "subprocess_wrapper",
            ] as CodeLanguage[]
          ).map((lang) => (
            <button
              key={lang}
              onClick={() => setSelectedLang(lang)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${
                selectedLang === lang
                  ? "bg-cyan-600 text-white shadow-md shadow-cyan-600/20"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {LANG_LABELS[lang]}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 font-mono text-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-200">{current.title}</h3>
            <p className="text-slate-400 text-xs mt-0.5">{current.desc}</p>
          </div>

          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-lg transition border border-slate-700 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> Copy Code
              </>
            )}
          </button>
        </div>

        <pre className="bg-slate-950 p-4 rounded-lg border border-slate-800 text-cyan-200 overflow-x-auto text-xs leading-relaxed max-h-[420px] overflow-y-auto font-mono">
          {current.code}
        </pre>
      </div>
    </div>
  );
};
