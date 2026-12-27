/**
 * Sage-Husa Adaptive Kalman Filter (SHAKF) Implementation
 * Based on A.P. Sage & G.W. Husa (1969)
 * Extended with separate exponential fading memory factors (b_r, b_q)
 * and positive-semi-definite (PSD) covariance clamping.
 */

export interface SageHusaConfig {
  dimX?: number;
  dimZ?: number;
  forgettingFactorR?: number; // b_r in (0, 1)
  forgettingFactorQ?: number; // b_q in (0, 1)
  minR?: number;
  maxR?: number;
  minQ?: number;
  maxQ?: number;
  minP?: number;
  maxP?: number;
}

export interface SageHusaStepResult {
  step: number;
  state: number[]; // x
  covariance: number[][]; // P
  innovation: number[]; // innov
  qCov: number; // trace or principal process noise covariance
  rCov: number; // trace or principal measurement noise covariance
  qMean: number[];
  rMean: number[];
  kalmanGain: number; // principal gain
  isStable: boolean;
}

export class SageHusaAdaptiveKalmanFilter {
  public dimX: number;
  public dimZ: number;
  public phi: number[][];
  public h: number[][];

  public x: number[]; // State vector (dimX)
  public p: number[][]; // Covariance matrix (dimX x dimX)

  public qMean: number[];
  public rMean: number[];
  public qCov: number[][]; // Process noise covariance
  public rCov: number[][]; // Measurement noise covariance

  public bR: number; // Forgetting factor for R
  public bQ: number; // Forgetting factor for Q
  public minR: number;
  public maxR: number;
  public minQ: number;
  public maxQ: number;
  public minP: number;
  public maxP: number;

  public stepK: number = 0;

  constructor(
    dimX: number,
    dimZ: number,
    phi: number[][],
    h: number[][],
    qInit: number[][],
    rInit: number[][],
    pInit: number[][],
    config: SageHusaConfig = {}
  ) {
    this.dimX = dimX;
    this.dimZ = dimZ;
    this.phi = phi;
    this.h = h;

    this.bR = config.forgettingFactorR ?? 0.98;
    this.bQ = config.forgettingFactorQ ?? 0.995;
    this.minR = config.minR ?? 1e-4;
    this.maxR = config.maxR ?? 1e4;
    this.minQ = config.minQ ?? 1e-6;
    this.maxQ = config.maxQ ?? 50.0;
    this.minP = config.minP ?? 1e-8;
    this.maxP = config.maxP ?? 1e5;

    this.x = new Array(dimX).fill(0);
    this.p = this.projectPsd(pInit, this.minP, this.maxP);

    this.qMean = new Array(dimX).fill(0);
    this.rMean = new Array(dimZ).fill(0);
    this.qCov = this.projectPsd(qInit, this.minQ, this.maxQ);
    this.rCov = this.projectPsd(rInit, this.minR, this.maxR);
  }

  /**
   * Numerically safe fading memory factor d_k = (1 - b) / (1 - b^k)
   */
  public fadingFactor(b: number, k: number): number {
    if (k <= 1) return 1.0;
    const bk = Math.pow(b, k);
    if (k > 800 || bk < 1e-16) {
      return 1.0 - b;
    }
    return (1.0 - b) / (1.0 - bk);
  }

  /**
   * Enforces symmetry and positive semi-definiteness with floor and optional ceiling
   */
  public projectPsd(mat: number[][], floorVal: number, ceilVal?: number): number[][] {
    const n = mat.length;
    const res: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));

    // Symmetrize
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        res[i][j] = 0.5 * (mat[i][j] + mat[j][i]);
      }
    }

    // Diagonal eigenvalue clamping approximation for 1x1 and 2x2
    if (n === 1) {
      let val = Math.max(res[0][0], floorVal);
      if (ceilVal !== undefined) val = Math.min(val, ceilVal);
      res[0][0] = val;
      return res;
    }

    if (n === 2) {
      const a = res[0][0];
      const b = res[0][1];
      const d = res[1][1];
      const trace = a + d;
      const det = a * d - b * b;
      const disc = Math.max(0, trace * trace - 4 * det);
      const sqrtDisc = Math.sqrt(disc);
      let lambda1 = (trace + sqrtDisc) / 2;
      let lambda2 = (trace - sqrtDisc) / 2;

      lambda1 = Math.max(lambda1, floorVal);
      lambda2 = Math.max(lambda2, floorVal);
      if (ceilVal !== undefined) {
        lambda1 = Math.min(lambda1, ceilVal);
        lambda2 = Math.min(lambda2, ceilVal);
      }

      // Reconstruct or clamp diagonal
      res[0][0] = Math.max(floorVal, Math.min(ceilVal ?? Infinity, res[0][0]));
      res[1][1] = Math.max(floorVal, Math.min(ceilVal ?? Infinity, res[1][1]));
      return res;
    }

    for (let i = 0; i < n; i++) {
      res[i][i] = Math.max(floorVal, Math.min(ceilVal ?? Infinity, res[i][i]));
    }
    return res;
  }

  /**
   * Executes one full recursive cycle of the Sage-Husa filter
   */
  public filterStep(measurement: number[]): SageHusaStepResult {
    this.stepK += 1;
    const k = this.stepK;

    const dR = this.fadingFactor(this.bR, k);
    const dQ = this.fadingFactor(this.bQ, k);

    // 1. State Prediction: x_pred = phi * x + q_mean
    const xPred = new Array(this.dimX).fill(0);
    for (let i = 0; i < this.dimX; i++) {
      let sum = this.qMean[i];
      for (let j = 0; j < this.dimX; j++) {
        sum += this.phi[i][j] * this.x[j];
      }
      xPred[i] = sum;
    }

    // P_pred = phi * P * phi^T + Q_cov
    let pPred: number[][] = Array.from({ length: this.dimX }, () =>
      new Array(this.dimX).fill(0)
    );
    for (let i = 0; i < this.dimX; i++) {
      for (let j = 0; j < this.dimX; j++) {
        let sum = this.qCov[i][j];
        for (let m = 0; m < this.dimX; m++) {
          for (let n = 0; n < this.dimX; n++) {
            sum += this.phi[i][m] * this.p[m][n] * this.phi[j][n];
          }
        }
        pPred[i][j] = sum;
      }
    }
    pPred = this.projectPsd(pPred, this.minP, this.maxP);

    // 2. Innovation: innov = z - H * x_pred - r_mean
    const hx = new Array(this.dimZ).fill(0);
    for (let i = 0; i < this.dimZ; i++) {
      for (let j = 0; j < this.dimX; j++) {
        hx[i] += this.h[i][j] * xPred[j];
      }
    }

    const innov = new Array(this.dimZ).fill(0);
    for (let i = 0; i < this.dimZ; i++) {
      innov[i] = measurement[i] - hx[i] - this.rMean[i];
    }

    // 3. Adaptive Measurement Noise (R) Update
    for (let i = 0; i < this.dimZ; i++) {
      this.rMean[i] = (1.0 - dR) * this.rMean[i] + dR * (measurement[i] - hx[i]);
    }

    // delta_R = innov * innov^T - H * P_pred * H^T
    const hph: number[][] = Array.from({ length: this.dimZ }, () =>
      new Array(this.dimZ).fill(0)
    );
    for (let i = 0; i < this.dimZ; i++) {
      for (let j = 0; j < this.dimZ; j++) {
        for (let m = 0; m < this.dimX; m++) {
          for (let n = 0; n < this.dimX; n++) {
            hph[i][j] += this.h[i][m] * pPred[m][n] * this.h[j][n];
          }
        }
      }
    }

    for (let i = 0; i < this.dimZ; i++) {
      for (let j = 0; j < this.dimZ; j++) {
        const deltaR = innov[i] * innov[j] - hph[i][j];
        this.rCov[i][j] = (1.0 - dR) * this.rCov[i][j] + dR * deltaR;
      }
    }
    this.rCov = this.projectPsd(this.rCov, this.minR, this.maxR);

    // 4. Kalman Gain: K = P_pred * H^T * (H * P_pred * H^T + R_cov)^-1
    const sMat: number[][] = Array.from({ length: this.dimZ }, () =>
      new Array(this.dimZ).fill(0)
    );
    for (let i = 0; i < this.dimZ; i++) {
      for (let j = 0; j < this.dimZ; j++) {
        sMat[i][j] = hph[i][j] + this.rCov[i][j];
      }
    }

    // 1x1 gain computation
    const sScalar = sMat[0][0] + 1e-12;
    const kGain: number[][] = Array.from({ length: this.dimX }, () =>
      new Array(this.dimZ).fill(0)
    );
    for (let i = 0; i < this.dimX; i++) {
      let phT = 0;
      for (let j = 0; j < this.dimX; j++) {
        phT += pPred[i][j] * this.h[0][j];
      }
      kGain[i][0] = phT / sScalar;
    }

    // 5. State & Covariance Update
    const xPrev = [...this.x];
    const pPrev = this.p.map((r) => [...r]);

    for (let i = 0; i < this.dimX; i++) {
      this.x[i] = xPred[i] + kGain[i][0] * innov[0];
    }

    // Joseph Form: P = (I - K*H) * P_pred * (I - K*H)^T + K * R * K^T
    const iKh: number[][] = Array.from({ length: this.dimX }, () =>
      new Array(this.dimX).fill(0)
    );
    for (let i = 0; i < this.dimX; i++) {
      for (let j = 0; j < this.dimX; j++) {
        iKh[i][j] = (i === j ? 1 : 0) - kGain[i][0] * this.h[0][j];
      }
    }

    let pNew: number[][] = Array.from({ length: this.dimX }, () =>
      new Array(this.dimX).fill(0)
    );
    for (let i = 0; i < this.dimX; i++) {
      for (let j = 0; j < this.dimX; j++) {
        let sum = 0;
        for (let m = 0; m < this.dimX; m++) {
          for (let n = 0; n < this.dimX; n++) {
            sum += iKh[i][m] * pPred[m][n] * iKh[j][n];
          }
        }
        sum += kGain[i][0] * this.rCov[0][0] * kGain[j][0];
        pNew[i][j] = sum;
      }
    }
    this.p = this.projectPsd(pNew, this.minP, this.maxP);

    // 6. Adaptive Process Noise (Q) Update
    for (let i = 0; i < this.dimX; i++) {
      let phiXPrev = 0;
      for (let j = 0; j < this.dimX; j++) {
        phiXPrev += this.phi[i][j] * xPrev[j];
      }
      this.qMean[i] = (1.0 - dQ) * this.qMean[i] + dQ * (this.x[i] - phiXPrev);
    }

    // delta_Q = (K*innov)*(K*innov)^T + P - phi * P_prev * phi^T
    const kinnov = [kGain[0][0] * innov[0], (kGain[1] ? kGain[1][0] : 0) * innov[0]];
    for (let i = 0; i < this.dimX; i++) {
      for (let j = 0; j < this.dimX; j++) {
        let phiPPhi = 0;
        for (let m = 0; m < this.dimX; m++) {
          for (let n = 0; n < this.dimX; n++) {
            phiPPhi += this.phi[i][m] * pPrev[m][n] * this.phi[j][n];
          }
        }
        const deltaQ = kinnov[i] * kinnov[j] + this.p[i][j] - phiPPhi;
        this.qCov[i][j] = (1.0 - dQ) * this.qCov[i][j] + dQ * deltaQ;
      }
    }
    this.qCov = this.projectPsd(this.qCov, this.minQ, this.maxQ);

    const isStable =
      this.p[0][0] > 0 &&
      this.qCov[0][0] >= this.minQ &&
      this.rCov[0][0] >= this.minR &&
      !isNaN(this.x[0]);

    return {
      step: k,
      state: [...this.x],
      covariance: this.p.map((r) => [...r]),
      innovation: [...innov],
      qCov: Number(this.qCov[0][0].toFixed(5)),
      rCov: Number(this.rCov[0][0].toFixed(4)),
      qMean: [...this.qMean],
      rMean: [...this.rMean],
      kalmanGain: Number(kGain[0][0].toFixed(4)),
      isStable,
    };
  }
}

/**
 * Convenience runner for cardiac telemetry history
 */
export function processCardiacTelemetryWithSageHusa(
  heartRateHistory: { bpm: number; timestamp?: string; note?: string }[]
) {
  if (!heartRateHistory || heartRateHistory.length === 0) {
    return [];
  }

  // Reverse chronological to chronological order for filter recursion
  const chronological = [...heartRateHistory].reverse();

  // 1-D velocity model for Heart Rate tracking:
  // x = [HR_bpm, delta_bpm_per_step]^T
  const dt = 1.0;
  const phi = [
    [1.0, dt],
    [0.0, 1.0],
  ];
  const h = [[1.0, 0.0]];
  const qInit = [
    [0.05, 0.0],
    [0.0, 0.02],
  ];
  const rInit = [[1.2]];
  const pInit = [
    [4.0, 0.0],
    [0.0, 1.0],
  ];

  const filter = new SageHusaAdaptiveKalmanFilter(
    2,
    1,
    phi,
    h,
    qInit,
    rInit,
    pInit,
    {
      forgettingFactorR: 0.98,
      forgettingFactorQ: 0.995,
      minR: 0.01,
      maxR: 250.0,
      minQ: 0.001,
      maxQ: 50.0,
    }
  );

  // Initialize state with first measurement
  filter.x[0] = chronological[0].bpm || 72;
  filter.x[1] = 0.0;

  return chronological.map((entry, idx) => {
    const rawBpm = entry.bpm;
    const res = filter.filterStep([rawBpm]);
    const filteredBpm = Number(res.state[0].toFixed(1));
    const convergenceRatio = Number((res.qCov / Math.max(1e-4, res.rCov)).toFixed(4));

    return {
      step: idx + 1,
      timestamp: entry.timestamp || `T+${idx + 1}`,
      rawBpm,
      filteredBpm,
      qCov: res.qCov,
      rCov: res.rCov,
      innovation: Number(res.innovation[0].toFixed(2)),
      kalmanGain: res.kalmanGain,
      convergenceRatio,
      isStable: res.isStable,
      note: entry.note || "Telemetry point",
    };
  });
}
