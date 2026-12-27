import { describe, it, expect } from "vitest";
import {
  SageHusaAdaptiveKalmanFilter,
  processCardiacTelemetryWithSageHusa,
} from "../utils/sageHusaFilter";

describe("SageHusaAdaptiveKalmanFilter Unit Tests", () => {
  // Test Case 1: Fading memory factor implementation (d_k)
  describe("Fading Memory Factor (d_k)", () => {
    it("should compute d_k = 1.0 at step k = 1", () => {
      const filter = new SageHusaAdaptiveKalmanFilter(
        1,
        1,
        [[1.0]],
        [[1.0]],
        [[0.1]],
        [[0.5]],
        [[1.0]],
        { forgettingFactorR: 0.98, forgettingFactorQ: 0.995 }
      );

      const d1_r = filter.fadingFactor(0.98, 1);
      const d1_q = filter.fadingFactor(0.995, 1);

      expect(d1_r).toBe(1.0);
      expect(d1_q).toBe(1.0);
    });

    it("should follow the geometric convergence formula d_k = (1 - b) / (1 - b^k)", () => {
      const filter = new SageHusaAdaptiveKalmanFilter(
        1,
        1,
        [[1.0]],
        [[1.0]],
        [[0.1]],
        [[0.5]],
        [[1.0]]
      );

      const b = 0.98;
      const k = 10;
      const expectedD10 = (1.0 - b) / (1.0 - Math.pow(b, k));
      const actualD10 = filter.fadingFactor(b, k);

      expect(actualD10).toBeCloseTo(expectedD10, 6);
    });

    it("should asymptotically approach (1 - b) for large k without numerical underflow", () => {
      const filter = new SageHusaAdaptiveKalmanFilter(
        1,
        1,
        [[1.0]],
        [[1.0]],
        [[0.1]],
        [[0.5]],
        [[1.0]]
      );

      const b = 0.95;
      const dLarge = filter.fadingFactor(b, 1000);
      expect(dLarge).toBeCloseTo(1.0 - b, 6);
    });
  });

  // Test Case 2: Efficacy of PSD projection and eigenvalue clamping
  describe("Positive-Semi-Definite (PSD) Projection & Eigenvalue Clamping", () => {
    it("should clamp non-positive or negative diagonal values to the minimum floor", () => {
      const filter = new SageHusaAdaptiveKalmanFilter(
        1,
        1,
        [[1.0]],
        [[1.0]],
        [[0.05]],
        [[0.8]],
        [[1.0]],
        { minR: 0.001, maxR: 100.0 }
      );

      // Attempt to project a negative covariance matrix
      const negativeCov = [[-5.2]];
      const projected = filter.projectPsd(negativeCov, 0.001, 100.0);

      expect(projected[0][0]).toBeGreaterThanOrEqual(0.001);
      expect(projected[0][0]).toBe(0.001);
    });

    it("should respect upper bound ceilings (maxR / maxQ) to prevent explosive divergence", () => {
      const filter = new SageHusaAdaptiveKalmanFilter(
        1,
        1,
        [[1.0]],
        [[1.0]],
        [[0.05]],
        [[0.8]],
        [[1.0]],
        { maxR: 50.0 }
      );

      const massiveCov = [[9999.0]];
      const projected = filter.projectPsd(massiveCov, 0.001, 50.0);

      expect(projected[0][0]).toBeLessThanOrEqual(50.0);
      expect(projected[0][0]).toBe(50.0);
    });

    it("should preserve symmetry across 2x2 covariance matrices", () => {
      const filter = new SageHusaAdaptiveKalmanFilter(
        2,
        1,
        [
          [1.0, 0.1],
          [0.0, 1.0],
        ],
        [[1.0, 0.0]],
        [
          [0.1, 0.0],
          [0.0, 0.1],
        ],
        [[0.5]],
        [
          [1.0, 0.0],
          [0.0, 1.0],
        ]
      );

      const asymmetric = [
        [2.0, 0.8],
        [0.2, 3.0],
      ];
      const projected = filter.projectPsd(asymmetric, 0.001);

      expect(projected[0][1]).toBeCloseTo(projected[1][0], 8);
      expect(projected[0][1]).toBeCloseTo(0.5, 8);
    });
  });

  // Test Case 3: Numerical Stability with Constant Velocity Model
  describe("Numerical Stability (Constant Velocity Dynamic Model)", () => {
    it("should stably track constant velocity without NaN or numerical blowup over 50 steps", () => {
      const dt = 0.1;
      const phi = [
        [1.0, dt],
        [0.0, 1.0],
      ];
      const h = [[1.0, 0.0]];
      const qInit = [
        [0.01, 0.0],
        [0.0, 0.01],
      ];
      const rInit = [[0.5]];
      const pInit = [
        [2.0, 0.0],
        [0.0, 2.0],
      ];

      const kf = new SageHusaAdaptiveKalmanFilter(2, 1, phi, h, qInit, rInit, pInit, {
        forgettingFactorR: 0.98,
        forgettingFactorQ: 0.995,
        minR: 0.001,
        maxR: 1000.0,
        minQ: 0.0001,
        maxQ: 50.0,
      });

      let truePos = 0.0;
      const trueVel = 2.5;

      for (let i = 0; i < 50; i++) {
        truePos += trueVel * dt;
        // Pseudo-random noise
        const noise = (Math.sin(i * 1.7) + Math.cos(i * 0.9)) * 0.3;
        const measurement = truePos + noise;

        const res = kf.filterStep([measurement]);

        expect(res.isStable).toBe(true);
        expect(isNaN(res.state[0])).toBe(false);
        expect(isNaN(res.state[1])).toBe(false);
        expect(res.qCov).toBeGreaterThan(0);
        expect(res.rCov).toBeGreaterThan(0);
      }

      // Check that position estimate tracks the true position closely
      expect(kf.x[0]).toBeCloseTo(truePos, 0); // Within reasonable tracking threshold
    });
  });

  // Test Case 4: Cardiac Telemetry Pipeline
  describe("Cardiac Telemetry Pipeline with Sage-Husa", () => {
    it("should process cardiac BPM records and output adaptive Q_cov and R_cov metrics", () => {
      const sampleHeartRate = [
        { bpm: 72, timestamp: "10:00:00" },
        { bpm: 74, timestamp: "10:00:01" },
        { bpm: 75, timestamp: "10:00:02" },
        { bpm: 110, timestamp: "10:00:03", note: "Transient spike" },
        { bpm: 73, timestamp: "10:00:04" },
      ];

      const results = processCardiacTelemetryWithSageHusa(sampleHeartRate);

      expect(results.length).toBe(5);
      expect(results[0]).toHaveProperty("qCov");
      expect(results[0]).toHaveProperty("rCov");
      expect(results[0]).toHaveProperty("filteredBpm");
      expect(results[0]).toHaveProperty("convergenceRatio");
      expect(results[0].isStable).toBe(true);
    });
  });
});
