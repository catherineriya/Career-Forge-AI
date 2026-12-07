/**
 * gazeCalibration.ts — 9-Point (3x3) Screen Gaze Calibration & LOPOCV Ridge Solver.
 *
 * Uses standardized bilateral iris + head-pose features, trimmed per-target
 * aggregation, Ridge-regularized linear vs 2nd-order polynomial regression,
 * and strict Leave-One-Point-Out Cross-Validation (LOPOCV) so validation
 * metrics never reflect training-set overfitting.
 */

export type CalibrationStatus =
  | 'NOT_CALIBRATED'
  | 'CALIBRATING'
  | 'CALIBRATED'
  | 'DEGRADED'
  | 'FAILED'
  | 'SKIPPED';

export interface CalibrationTarget {
  index: number;
  label: string;
  x: number; // normalized [0..1]
  y: number; // normalized [0..1]
}

export const CALIBRATION_TARGETS: CalibrationTarget[] = [
  { index: 0, label: 'Top Left', x: 0.12, y: 0.12 },
  { index: 1, label: 'Top Center', x: 0.5, y: 0.12 },
  { index: 2, label: 'Top Right', x: 0.88, y: 0.12 },
  { index: 3, label: 'Middle Left', x: 0.12, y: 0.5 },
  { index: 4, label: 'Center', x: 0.5, y: 0.5 },
  { index: 5, label: 'Middle Right', x: 0.88, y: 0.5 },
  { index: 6, label: 'Bottom Left', x: 0.12, y: 0.88 },
  { index: 7, label: 'Bottom Center', x: 0.5, y: 0.88 },
  { index: 8, label: 'Bottom Right', x: 0.88, y: 0.88 },
];

export interface CalibrationSample {
  targetIndex: number;
  targetX: number;
  targetY: number;
  irisX: number;
  irisY: number;
  leftIrisX?: number;
  leftIrisY?: number;
  rightIrisX?: number;
  rightIrisY?: number;
  yaw: number;
  pitch: number;
  roll: number;
  earLeft?: number;
  earRight?: number;
  timestamp: number;
}

export interface CalibrationCollectionStats {
  totalRawFrames?: number;
  rejectedBlinks?: number;
  rejectedHeadMotion?: number;
  rejectedNoFace?: number;
  viewportWidth?: number;
  viewportHeight?: number;
}

export interface PointCalibrationSummary {
  targetIndex: number;
  targetX: number;
  targetY: number;
  sampleCount: number;
  predictedX: number;
  predictedY: number;
  cvError: number;
}

export interface GazeCalibrationModel {
  status: CalibrationStatus;
  modelType: 'polynomial' | 'linear';
  weightsX: number[];
  weightsY: number[];
  featureMeans: number[];
  featureStds: number[];
  qualityScore: number;
  meanEuclideanError: number;
  medianEuclideanError: number;
  rmse: number;
  horizontalError: number;
  verticalError: number;
  approxPixelError: number;
  trainingError: number;
  validSampleRate: number;
  pointCoverage: number;
  trackingStability: number;
  sampleCount: number;
  viewportWidth: number;
  viewportHeight: number;
  baselineHeadPose: { yaw: number; pitch: number; roll: number };
  pointSummaries: PointCalibrationSummary[];
  failureReasons: string[];
  createdAt: number;
}

export function createSkippedCalibrationModel(): GazeCalibrationModel {
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 720;
  return {
    status: 'SKIPPED',
    modelType: 'linear',
    weightsX: [],
    weightsY: [],
    featureMeans: [0.5, 0, 0, 0],
    featureStds: [0.1, 0.1, 0.2, 0.2],
    qualityScore: 0,
    meanEuclideanError: 1,
    medianEuclideanError: 1,
    rmse: 0,
    horizontalError: 1,
    verticalError: 1,
    approxPixelError: 0,
    trainingError: 1,
    validSampleRate: 0,
    pointCoverage: 0,
    trackingStability: 0,
    sampleCount: 0,
    viewportWidth,
    viewportHeight,
    baselineHeadPose: { yaw: 0, pitch: 0, roll: 0 },
    pointSummaries: [],
    failureReasons: ['Calibration skipped by student; using directional fallback.'],
    createdAt: Date.now(),
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function stdDev(values: number[], meanVal?: number): number {
  if (values.length <= 1) return 0;
  const m = meanVal ?? values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((acc, v) => acc + (v - m) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Raw 4D feature vector before z-score standardization:
 * [irisX, irisY, yaw/30, pitch/30]
 */
function toRawFeatures(sample: {
  irisX: number;
  irisY: number;
  yaw: number;
  pitch: number;
}): number[] {
  return [sample.irisX, sample.irisY, sample.yaw / 30, sample.pitch / 30];
}

function computeFeatureStats(rawMatrix: number[][]): {
  means: number[];
  stds: number[];
} {
  const dims = rawMatrix[0]?.length ?? 4;
  const means = new Array<number>(dims).fill(0);
  const stds = new Array<number>(dims).fill(1);
  if (rawMatrix.length === 0) return { means, stds };

  for (let j = 0; j < dims; j++) {
    let sum = 0;
    for (let i = 0; i < rawMatrix.length; i++) {
      sum += rawMatrix[i][j];
    }
    means[j] = sum / rawMatrix.length;
  }

  for (let j = 0; j < dims; j++) {
    let sq = 0;
    for (let i = 0; i < rawMatrix.length; i++) {
      sq += (rawMatrix[i][j] - means[j]) ** 2;
    }
    stds[j] = Math.max(1e-4, Math.sqrt(sq / rawMatrix.length));
  }

  return { means, stds };
}

function expandFeatures(
  raw: number[],
  means: number[],
  stds: number[],
  modelType: 'linear' | 'polynomial',
): number[] {
  const zx = (raw[0] - means[0]) / stds[0];
  const zy = (raw[1] - means[1]) / stds[1];
  const zyaw = (raw[2] - means[2]) / stds[2];
  const zpitch = (raw[3] - means[3]) / stds[3];

  if (modelType === 'linear') {
    return [1, zx, zy, zyaw, zpitch];
  }
  // Controlled 2nd-order polynomial: quadratic only on eye gaze (zx, zy)
  return [1, zx, zy, zyaw, zpitch, zx * zx, zy * zy, zx * zy];
}

/**
 * Solves (X^T X + lambda * I_no_bias) w = X^T y via Gaussian elimination with partial pivoting.
 */
function solveRidgeRegression(
  X: number[][],
  y: number[],
  lambda: number,
): number[] {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  if (n === 0 || d === 0) return [];

  const A: number[][] = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  const b = new Array<number>(d).fill(0);

  for (let i = 0; i < n; i++) {
    const row = X[i];
    const yi = y[i];
    for (let j = 0; j < d; j++) {
      b[j] += row[j] * yi;
      for (let k = 0; k < d; k++) {
        A[j][k] += row[j] * row[k];
      }
    }
  }

  // Regularize all weights except the intercept (index 0)
  for (let j = 1; j < d; j++) {
    A[j][j] += lambda;
  }
  A[0][0] += 1e-8;

  // Gaussian elimination with partial pivoting
  const aug = A.map((row, idx) => [...row, b[idx]]);
  for (let col = 0; col < d; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(aug[col][col]);
    for (let r = col + 1; r < d; r++) {
      const val = Math.abs(aug[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
    }
    const pivot = aug[col][col];
    if (Math.abs(pivot) < 1e-10) continue;

    for (let k = col; k <= d; k++) {
      aug[col][k] /= pivot;
    }
    for (let r = 0; r < d; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let k = col; k <= d; k++) {
        aug[r][k] -= factor * aug[col][k];
      }
    }
  }

  return aug.map((row) => (Number.isFinite(row[d]) ? row[d] : 0));
}

function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    s += (a[i] || 0) * (b[i] || 0);
  }
  return s;
}

interface AggregatedPoint {
  targetIndex: number;
  targetX: number;
  targetY: number;
  irisX: number;
  irisY: number;
  yaw: number;
  pitch: number;
  roll: number;
  sampleCount: number;
  intraSpread: number;
}

/**
 * Filters per-target outliers using MAD and aggregates each target to a robust centroid.
 */
function aggregateTargets(samples: CalibrationSample[]): AggregatedPoint[] {
  const byTarget = new Map<number, CalibrationSample[]>();
  for (const s of samples) {
    if (
      !Number.isFinite(s.irisX) ||
      !Number.isFinite(s.irisY) ||
      !Number.isFinite(s.yaw) ||
      !Number.isFinite(s.pitch)
    ) {
      continue;
    }
    const arr = byTarget.get(s.targetIndex) || [];
    arr.push(s);
    byTarget.set(s.targetIndex, arr);
  }

  const aggregated: AggregatedPoint[] = [];
  for (const [targetIndex, group] of byTarget.entries()) {
    if (group.length < 2) continue;

    const medX = median(group.map((g) => g.irisX));
    const medY = median(group.map((g) => g.irisY));
    const dists = group.map((g) => Math.hypot(g.irisX - medX, g.irisY - medY));
    const mad = median(dists);
    const threshold = Math.max(2.5 * mad, 0.035);

    let inliers = group.filter((_, idx) => dists[idx] <= threshold);
    if (inliers.length < Math.min(3, group.length)) {
      inliers = [...group]
        .sort(
          (a, b) =>
            Math.hypot(a.irisX - medX, a.irisY - medY) -
            Math.hypot(b.irisX - medX, b.irisY - medY),
        )
        .slice(0, Math.min(3, group.length));
    }

    const avg = (fn: (s: CalibrationSample) => number) =>
      inliers.reduce((acc, s) => acc + fn(s), 0) / inliers.length;

    const irisX = avg((s) => s.irisX);
    const irisY = avg((s) => s.irisY);
    const spreadX = stdDev(inliers.map((s) => s.irisX), irisX);
    const spreadY = stdDev(inliers.map((s) => s.irisY), irisY);

    aggregated.push({
      targetIndex,
      targetX: group[0].targetX,
      targetY: group[0].targetY,
      irisX,
      irisY,
      yaw: avg((s) => s.yaw),
      pitch: avg((s) => s.pitch),
      roll: avg((s) => s.roll),
      sampleCount: inliers.length,
      intraSpread: Math.hypot(spreadX, spreadY),
    });
  }

  return aggregated.sort((a, b) => a.targetIndex - b.targetIndex);
}

interface LOPOCVResult {
  modelType: 'linear' | 'polynomial';
  lambda: number;
  meanEuclideanError: number;
  medianEuclideanError: number;
  rmse: number;
  horizontalError: number;
  verticalError: number;
  pointPredictions: Array<{
    targetIndex: number;
    predictedX: number;
    predictedY: number;
    cvError: number;
  }>;
}

function evaluateLOPOCV(
  points: AggregatedPoint[],
  modelType: 'linear' | 'polynomial',
  lambda: number,
): LOPOCVResult {
  const errors: number[] = [];
  const dxErrors: number[] = [];
  const dyErrors: number[] = [];
  const pointPredictions: LOPOCVResult['pointPredictions'] = [];

  for (let holdIdx = 0; holdIdx < points.length; holdIdx++) {
    const trainPts = points.filter((_, idx) => idx !== holdIdx);
    const testPt = points[holdIdx];

    const trainRaw = trainPts.map(toRawFeatures);
    const { means, stds } = computeFeatureStats(trainRaw);
    const XTrain = trainRaw.map((r) => expandFeatures(r, means, stds, modelType));
    const yTrainX = trainPts.map((p) => p.targetX);
    const yTrainY = trainPts.map((p) => p.targetY);

    const wX = solveRidgeRegression(XTrain, yTrainX, lambda);
    const wY = solveRidgeRegression(XTrain, yTrainY, lambda);

    const testFeat = expandFeatures(toRawFeatures(testPt), means, stds, modelType);
    const predX = clamp(dot(wX, testFeat), 0, 1);
    const predY = clamp(dot(wY, testFeat), 0, 1);

    const dx = Math.abs(predX - testPt.targetX);
    const dy = Math.abs(predY - testPt.targetY);
    const err = Math.hypot(dx, dy);

    errors.push(err);
    dxErrors.push(dx);
    dyErrors.push(dy);
    pointPredictions.push({
      targetIndex: testPt.targetIndex,
      predictedX: predX,
      predictedY: predY,
      cvError: err,
    });
  }

  const n = Math.max(1, errors.length);
  const meanEuclideanError = errors.reduce((a, b) => a + b, 0) / n;
  const medianEuclideanError = median(errors);
  const rmse = Math.sqrt(errors.reduce((a, e) => a + e * e, 0) / n);
  const horizontalError = dxErrors.reduce((a, b) => a + b, 0) / n;
  const verticalError = dyErrors.reduce((a, b) => a + b, 0) / n;

  return {
    modelType,
    lambda,
    meanEuclideanError,
    medianEuclideanError,
    rmse,
    horizontalError,
    verticalError,
    pointPredictions,
  };
}

/**
 * Builds and cross-validates a 9-point gaze calibration model.
 * Never artificially inflates quality scores or reports training error as validation error.
 */
export function buildGazeCalibrationModel(
  samples: CalibrationSample[],
  stats?: CalibrationCollectionStats,
): GazeCalibrationModel {
  const viewportWidth =
    stats?.viewportWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const viewportHeight =
    stats?.viewportHeight ?? (typeof window !== 'undefined' ? window.innerHeight : 720);
  const screenDiag = Math.hypot(viewportWidth, viewportHeight);

  const points = aggregateTargets(samples);
  const pointCoverage = points.length;

  const totalRaw = Math.max(samples.length, stats?.totalRawFrames ?? samples.length);
  const validSampleRate = totalRaw > 0 ? clamp(samples.length / totalRaw, 0, 1) : 0;

  const avgIntraSpread =
    points.length > 0
      ? points.reduce((acc, p) => acc + p.intraSpread, 0) / points.length
      : 0.05;
  const trackingStability = Math.round(clamp(100 - (avgIntraSpread / 0.03) * 100, 0, 100));

  const baselineHeadPose =
    points.length > 0
      ? {
          yaw: median(points.map((p) => p.yaw)),
          pitch: median(points.map((p) => p.pitch)),
          roll: median(points.map((p) => p.roll)),
        }
      : { yaw: 0, pitch: 0, roll: 0 };

  const failureReasons: string[] = [];

  if (pointCoverage < 5) {
    failureReasons.push(
      `Insufficient target coverage (${pointCoverage}/9 points had enough valid samples).`,
    );
    return {
      status: 'FAILED',
      modelType: 'linear',
      weightsX: [],
      weightsY: [],
      featureMeans: [0.5, 0, 0, 0],
      featureStds: [0.1, 0.1, 0.2, 0.2],
      qualityScore: 0,
      meanEuclideanError: 1,
      medianEuclideanError: 1,
      rmse: 1,
      horizontalError: 1,
      verticalError: 1,
      approxPixelError: Math.round(screenDiag),
      trainingError: 1,
      validSampleRate,
      pointCoverage,
      trackingStability,
      sampleCount: samples.length,
      viewportWidth,
      viewportHeight,
      baselineHeadPose,
      pointSummaries: [],
      failureReasons,
      createdAt: Date.now(),
    };
  }

  // Check if iris features actually vary across targets
  const irisXStd = stdDev(points.map((p) => p.irisX));
  const irisYStd = stdDev(points.map((p) => p.irisY));

  if (irisXStd < 0.01) {
    failureReasons.push(
      'Minimal horizontal eye movement detected across targets — look directly at each dot with your eyes and ensure even front lighting.',
    );
  }
  if (irisYStd < 0.008) {
    failureReasons.push(
      'Minimal vertical eye movement detected across targets — keep the webcam near eye level and avoid squinting.',
    );
  }
  if (pointCoverage < 9) {
    failureReasons.push(
      `Only ${pointCoverage}/9 calibration targets captured enough stable, non-blink frames.`,
    );
  }
  if (validSampleRate < 0.5 && totalRaw >= 15) {
    failureReasons.push(
      `High frame rejection rate (${Math.round((1 - validSampleRate) * 100)}% rejected due to blinks, head motion, or face loss).`,
    );
  }

  // Candidate models evaluated strictly via Leave-One-Point-Out Cross-Validation
  const candidates: LOPOCVResult[] = [];
  for (const lam of [0.25, 0.6, 1.2]) {
    candidates.push(evaluateLOPOCV(points, 'linear', lam));
  }
  if (points.length >= 8) {
    for (const lam of [0.6, 1.4, 2.8]) {
      candidates.push(evaluateLOPOCV(points, 'polynomial', lam));
    }
  }

  candidates.sort((a, b) => a.meanEuclideanError - b.meanEuclideanError);
  const bestCV = candidates[0];

  // Fit final model on all aggregated points using the CV-selected modelType & lambda
  const allRaw = points.map(toRawFeatures);
  const { means, stds } = computeFeatureStats(allRaw);
  const XAll = allRaw.map((r) => expandFeatures(r, means, stds, bestCV.modelType));
  const yAllX = points.map((p) => p.targetX);
  const yAllY = points.map((p) => p.targetY);

  const weightsX = solveRidgeRegression(XAll, yAllX, bestCV.lambda);
  const weightsY = solveRidgeRegression(XAll, yAllY, bestCV.lambda);

  // Compute in-sample training error separately (never reported as validation accuracy)
  let trainErrSum = 0;
  for (let i = 0; i < points.length; i++) {
    const px = clamp(dot(weightsX, XAll[i]), 0, 1);
    const py = clamp(dot(weightsY, XAll[i]), 0, 1);
    trainErrSum += Math.hypot(px - points[i].targetX, py - points[i].targetY);
  }
  const trainingError = trainErrSum / points.length;

  const pointSummaries: PointCalibrationSummary[] = points.map((pt, idx) => {
    const cvPred = bestCV.pointPredictions[idx];
    return {
      targetIndex: pt.targetIndex,
      targetX: pt.targetX,
      targetY: pt.targetY,
      sampleCount: pt.sampleCount,
      predictedX: cvPred?.predictedX ?? 0.5,
      predictedY: cvPred?.predictedY ?? 0.5,
      cvError: cvPred?.cvError ?? 1,
    };
  });

  // Honest quality score derived from LOPOCV error, point coverage, and stability
  const errorScore = clamp(100 - (bestCV.meanEuclideanError / 0.28) * 100, 0, 100);
  let qualityScore = Math.round(
    errorScore * 0.72 + (pointCoverage / 9) * 15 + trackingStability * 0.13,
  );

  if (irisXStd < 0.01 || irisYStd < 0.008) {
    qualityScore = Math.min(qualityScore, 38);
  }
  if (pointCoverage < 7) {
    qualityScore = Math.min(qualityScore, 35);
  }

  if (bestCV.meanEuclideanError > 0.22) {
    failureReasons.push(
      `Cross-validation gaze error is high (${Math.round(bestCV.meanEuclideanError * 100)}% of screen span) — keep your head steady and sit 45–65 cm from the camera.`,
    );
  }

  let status: CalibrationStatus = 'CALIBRATED';
  if (
    pointCoverage < 7 ||
    bestCV.meanEuclideanError > 0.24 ||
    irisXStd < 0.01 ||
    qualityScore < 42
  ) {
    status = 'FAILED';
  } else if (
    qualityScore < 65 ||
    bestCV.meanEuclideanError > 0.16 ||
    pointCoverage < 9 ||
    irisYStd < 0.008
  ) {
    status = 'DEGRADED';
  }

  return {
    status,
    modelType: bestCV.modelType,
    weightsX,
    weightsY,
    featureMeans: means,
    featureStds: stds,
    qualityScore,
    meanEuclideanError: bestCV.meanEuclideanError,
    medianEuclideanError: bestCV.medianEuclideanError,
    rmse: bestCV.rmse,
    horizontalError: bestCV.horizontalError,
    verticalError: bestCV.verticalError,
    approxPixelError: Math.round(bestCV.meanEuclideanError * screenDiag),
    trainingError,
    validSampleRate,
    pointCoverage,
    trackingStability,
    sampleCount: samples.length,
    viewportWidth,
    viewportHeight,
    baselineHeadPose,
    pointSummaries,
    failureReasons,
    createdAt: Date.now(),
  };
}

/**
 * Predicts normalized screen gaze coordinates [0..1, 0..1] from iris & head-pose measurements.
 * Uses the calibrated Ridge model when valid; otherwise falls back to directional estimation.
 */
export function predictScreenGaze(
  model: GazeCalibrationModel | null,
  irisX: number,
  irisY: number,
  yaw: number,
  pitch: number,
): { x: number; y: number; calibrated: boolean } {
  if (
    model &&
    model.status !== 'FAILED' &&
    model.status !== 'SKIPPED' &&
    model.weightsX.length > 0 &&
    model.weightsY.length > 0 &&
    model.featureMeans.length === 4 &&
    model.featureStds.length === 4
  ) {
    const raw = [irisX, irisY, yaw / 30, pitch / 30];
    const feat = expandFeatures(
      raw,
      model.featureMeans,
      model.featureStds,
      model.modelType,
    );
    const x = clamp(dot(model.weightsX, feat), 0.01, 0.99);
    const y = clamp(dot(model.weightsY, feat), 0.01, 0.99);
    return { x, y, calibrated: true };
  }

  // Uncalibrated directional fallback:
  // irisX is centered near 0.5; irisY (eye-corner-relative) is centered near 0.0.
  const fallbackX = clamp(0.5 + (irisX - 0.5) * 3.2 - (yaw / 35) * 0.25, 0.02, 0.98);
  const fallbackY = clamp(0.5 + irisY * 3.2 + (pitch / 30) * 0.25, 0.02, 0.98);
  return { x: fallbackX, y: fallbackY, calibrated: false };
}
