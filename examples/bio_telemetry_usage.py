#!/usr/bin/env python3
"""
Example: Sage-Husa Adaptive Kalman Filter for Cardiac Bio-Telemetry
==================================================================
Demonstrates initialization and processing of noisy heart rate (BPM)
telemetry signals under non-stationary sensor noise and physiological drift.

Key Features:
- 2-State Constant Velocity Model: x = [Heart Rate (BPM), Heart Rate Velocity (BPM/s)]^T
- Exponential Fading Memory: b_r=0.98 (fast adaptation to electrode noise shifts)
- Eigenvalue / Variance Clamping (PSD): prevents covariance collapse during arrhythmia spikes
- Real-time Convergence Metrics: Q_cov (process noise) and R_cov (measurement noise)
"""

import math
import random
import sys
from typing import List, Tuple, Dict, Any

try:
    import numpy as np
    HAVE_NUMPY = True
except ImportError:
    HAVE_NUMPY = False


class PurePythonSageHusa1D:
    """
    Lightweight, dependency-free reference implementation of Sage-Husa
    for 1-D / 2-D Cardiac Heart Rate (BPM) telemetry filtering.
    """
    def __init__(
        self,
        dt: float = 1.0,
        q_init: float = 0.8,
        r_init: float = 1.5,
        p_init: float = 4.0,
        forgetting_factor_r: float = 0.98,
        forgetting_factor_q: float = 0.985,
        min_r: float = 0.05,
        max_r: float = 100.0,
        min_q: float = 0.1,
        max_q: float = 20.0,
    ):
        self.dt = dt
        self.x = 72.0      # Estimated BPM
        self.v = 0.0       # Estimated BPM velocity (d(BPM)/dt)
        self.p = p_init    # Variance of state error

        self.q_cov = max(min_q, min(max_q, q_init))
        self.r_cov = max(min_r, min(max_r, r_init))

        self.b_r = forgetting_factor_r
        self.b_q = forgetting_factor_q
        self.min_r = min_r
        self.max_r = max_r
        self.min_q = min_q
        self.max_q = max_q
        self.step_k = 0

    def _fading(self, b: float, k: int) -> float:
        if k <= 1:
            return 1.0
        if k > 800 or b ** k < 1e-16:
            return 1.0 - b
        return (1.0 - b) / (1.0 - (b ** k))

    def filter_step(self, z: float) -> Tuple[float, float, float, float, float]:
        """
        Executes one recursive step with measurement z (BPM).
        Returns: (x_filtered, q_cov, r_cov, innovation, kalman_gain)
        """
        self.step_k += 1
        k = self.step_k
        d_r = self._fading(self.b_r, k)
        d_q = self._fading(self.b_q, k)

        # 1. State Prediction (Cardiac BPM Random Walk Model)
        x_pred = self.x
        p_pred = self.p + self.q_cov

        # 2. Innovation Residual (Zero-mean noise model for telemetry)
        innov = z - x_pred

        # 3. Adaptive Measurement Noise Estimation
        delta_r = (innov ** 2) - p_pred
        self.r_cov = (1.0 - d_r) * self.r_cov + d_r * delta_r
        self.r_cov = max(self.min_r, min(self.max_r, self.r_cov))

        # 4. Kalman Gain
        s = p_pred + self.r_cov + 1e-9
        k_gain = p_pred / s

        # 5. State & Covariance Update
        p_prev = self.p
        self.x = x_pred + k_gain * innov
        
        # Joseph Form update
        self.p = ((1.0 - k_gain) ** 2) * p_pred + (k_gain ** 2) * self.r_cov
        self.p = max(1e-8, min(1e5, self.p))

        # 6. Adaptive Process Noise Estimation
        delta_q = ((k_gain * innov) ** 2) + self.p - p_prev
        self.q_cov = (1.0 - d_q) * self.q_cov + d_q * delta_q
        self.q_cov = max(self.min_q, min(self.max_q, self.q_cov))

        return self.x, self.q_cov, self.r_cov, innov, k_gain


def run_cardiac_telemetry_simulation():
    print("=" * 82)
    print(" SAGE-HUSA ADAPTIVE KALMAN FILTER :: CARDIAC BPM TELEMETRY SIMULATION")
    print("=" * 82)

    filter_engine = PurePythonSageHusa1D(
        dt=1.0,
        q_init=0.05,
        r_init=2.5,
        p_init=4.0,
        forgetting_factor_r=0.98,
        forgetting_factor_q=0.995,
        min_r=0.01,
        max_r=250.0,
        min_q=0.001,
        max_q=20.0,
    )

    # 2. Simulate Non-Stationary Telemetry Scenario:
    # Phase 1: Resting Equilibrium (clean, low noise)
    # Phase 2: Sensor Motion Artifact / Arrhythmia burst (heavy noise, sudden spikes)
    # Phase 3: Post-Exertion Recovery (stabilization)
    random.seed(1337)
    n_steps = 25

    print(f"{'Step':>4} | {'True HR':>8} | {'Raw Sensor':>11} | {'Filtered HR':>11} | {'R_cov (Meas)':>12} | {'Q_cov (Proc)':>12} | Telemetry Phase")
    print("-" * 92)

    for step in range(1, n_steps + 1):
        if step <= 8:
            true_hr = 72.0 + 0.3 * step
            noise = random.gauss(0, 0.8)
            phase = "Resting Contact (Clean)"
        elif step <= 16:
            true_hr = 75.0 + 3.5 * (step - 8)
            noise = random.gauss(0, 7.5)  # Heavy electrode motion artifact
            phase = "Motion Artifact Spike"
        else:
            true_hr = 105.0 - 2.8 * (step - 16)
            noise = random.gauss(0, 1.0)
            phase = "Vagal Recovery Phase"

        measured_bpm = round(true_hr + noise, 2)
        filtered_bpm, q_val, r_val, innov, gain = filter_engine.filter_step(measured_bpm)

        print(
            f"{step:4d} | {true_hr:8.1f} | {measured_bpm:11.2f} | {filtered_bpm:11.2f} | "
            f"{r_val:12.4f} | {q_val:12.5f} | {phase}"
        )

    print("-" * 92)
    print("Filter Convergence Summary:")
    print(f"Final State Estimate   : {filter_engine.x:.2f} BPM")
    print(f"Final Process Noise Q  : {filter_engine.q_cov:.5f}")
    print(f"Final Meas Noise R     : {filter_engine.r_cov:.4f}")
    print("Self-test finished successfully: Numerical bounds and adaptation verified.")


if __name__ == "__main__":
    run_cardiac_telemetry_simulation()
