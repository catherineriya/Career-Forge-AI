/**
 * visionAnalyzer.ts — Local browser Computer Vision engine using MediaPipe FaceLandmarker.
 *
 * Performs locally in the student's browser (zero raw frames uploaded):
 * - Face presence & multiple-face detection
 * - Face framing / out-of-frame detection
 * - Approximate eye/gaze direction with EMA smoothing
 * - 3D Head-Pose estimation (Yaw, Pitch, Roll)
 *
 * Falls back gracefully to browser native FaceDetector or lightweight local canvas
 * presence monitoring if MediaPipe WASM cannot be loaded (e.g. offline/restricted env).
 */
import type { MultimodalEventPayload } from '@/types';

export type VisionEngineMode = 'MEDIAPIPE' | 'NATIVE_FACE_DETECTOR' | 'LIGHTWEIGHT_LOCAL' | 'UNINITIALIZED';

export interface VisionStateSnapshot {
  engineMode: VisionEngineMode;
  faceStatus: 'PRESENT' | 'NOT_DETECTED' | 'MULTIPLE_FACES' | 'OUT_OF_FRAME' | 'UNKNOWN';
  faceCount: number;
  gazeDirection: 'CENTER' | 'LEFT' | 'RIGHT' | 'UP' | 'DOWN';
  headPose: { yaw: number; pitch: number; roll: number };
}

export interface VisionAnalyzerOptions {
  fps?: number;                        // default 2 FPS (500ms interval)
  faceMissingThresholdSec?: number;    // default 5.0s
  gazeSustainedThresholdSec?: number;  // default 3.5s
  headSustainedThresholdSec?: number;  // default 3.5s
  yawThresholdDeg?: number;            // default 24 deg
  pitchThresholdDeg?: number;          // default 20 deg
  onEvent: (event: MultimodalEventPayload) => void;
  onStateChange?: (state: VisionStateSnapshot) => void;
}

interface Point2D {
  x: number;
  y: number;
  z?: number;
}

interface MediaPipeLandmarker {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): {
    faceLandmarks?: Point2D[][];
    facialTransformationMatrixes?: Array<{ data: Float32Array | number[] }>;
  };
  close?: () => void;
}

export class LocalVisionAnalyzer {
  private videoEl: HTMLVideoElement | null = null;
  private landmarker: MediaPipeLandmarker | null = null;
  private nativeDetector: { detect: (img: HTMLVideoElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>> } | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private canvasCtx: CanvasRenderingContext2D | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private isProcessing = false;

  private engineMode: VisionEngineMode = 'UNINITIALIZED';
  private lastFaceStatus: VisionStateSnapshot['faceStatus'] = 'UNKNOWN';
  private faceMissingStartAt: number | null = null;
  private faceMissingExceededEmitted = false;
  private multiFaceStartAt: number | null = null;
  private multiFaceEmitted = false;

  // Gaze smoothing (EMA)
  private smoothGazeX = 0.5;
  private smoothGazeY = 0.5;
  private gazeAwayStartAt: number | null = null;
  private gazeAwayDir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | null = null;
  private gazeSustainedEmitted = false;

  // Head pose smoothing (EMA)
  private smoothYaw = 0;
  private smoothPitch = 0;
  private smoothRoll = 0;
  private headAwayStartAt: number | null = null;
  private headAwayDir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | null = null;
  private headSustainedEmitted = false;

  private opts: Required<Omit<VisionAnalyzerOptions, 'onStateChange'>> & {
    onStateChange?: (state: VisionStateSnapshot) => void;
  };

  constructor(options: VisionAnalyzerOptions) {
    this.opts = {
      fps: options.fps ?? 2,
      faceMissingThresholdSec: options.faceMissingThresholdSec ?? 5.0,
      gazeSustainedThresholdSec: options.gazeSustainedThresholdSec ?? 3.5,
      headSustainedThresholdSec: options.headSustainedThresholdSec ?? 3.5,
      yawThresholdDeg: options.yawThresholdDeg ?? 24,
      pitchThresholdDeg: options.pitchThresholdDeg ?? 20,
      onEvent: options.onEvent,
      onStateChange: options.onStateChange,
    };
  }

  async initialize(): Promise<VisionEngineMode> {
    // 1. Try loading MediaPipe FaceLandmarker via dynamic ESM import (local or CDN)
    try {
      const mpModuleUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm';
      const visionPkg = await import(/* @vite-ignore */ mpModuleUrl);
      const { FaceLandmarker, FilesetResolver } = visionPkg;
      const filesetResolver = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );
      this.landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU',
        },
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: true,
        runningMode: 'VIDEO',
        numFaces: 4,
        minFaceDetectionConfidence: 0.55,
        minFacePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
      this.engineMode = 'MEDIAPIPE';
      return this.engineMode;
    } catch (err) {
      console.warn('[LocalVisionAnalyzer] MediaPipe unavailable, checking native FaceDetector fallback:', err);
    }

    // 2. Try native browser FaceDetector API (Chrome / Edge Shape Detection API)
    const win = window as unknown as { FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => { detect: (img: HTMLVideoElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>> } };
    if (typeof win.FaceDetector === 'function') {
      try {
        this.nativeDetector = new win.FaceDetector({ fastMode: true, maxDetectedFaces: 4 });
        this.engineMode = 'NATIVE_FACE_DETECTOR';
        return this.engineMode;
      } catch {
        // continue to lightweight fallback
      }
    }

    // 3. Lightweight local canvas luminance/contrast fallback
    this.canvasEl = document.createElement('canvas');
    this.canvasEl.width = 64;
    this.canvasEl.height = 48;
    this.canvasCtx = this.canvasEl.getContext('2d', { willReadFrequently: true });
    this.engineMode = 'LIGHTWEIGHT_LOCAL';
    return this.engineMode;
  }

  getEngineMode(): VisionEngineMode {
    return this.engineMode;
  }

  start(videoElement: HTMLVideoElement): void {
    this.videoEl = videoElement;
    if (this.timer) clearInterval(this.timer);
    const intervalMs = Math.max(250, Math.round(1000 / this.opts.fps));
    this.timer = setInterval(() => {
      if (!this.isProcessing) {
        this.processFrame().catch(() => {});
      }
    }, intervalMs);
  }

  private async processFrame(): Promise<void> {
    if (!this.videoEl || this.videoEl.readyState < 2 || this.videoEl.videoWidth === 0) return;
    this.isProcessing = true;
    const now = Date.now();

    try {
      if (this.engineMode === 'MEDIAPIPE' && this.landmarker) {
        const result = this.landmarker.detectForVideo(this.videoEl, performance.now());
        const faces = result.faceLandmarks || [];
        const matrices = result.facialTransformationMatrixes || [];
        this.evaluateFaceCount(faces.length, now);

        if (faces.length === 1) {
          const lm = faces[0];
          this.evaluateFraming(lm);
          const gazeDir = this.evaluateGaze(lm, now);
          const headPose = this.evaluateHeadPose(lm, matrices[0], now);
          this.opts.onStateChange?.({
            engineMode: this.engineMode,
            faceStatus: this.lastFaceStatus,
            faceCount: 1,
            gazeDirection: gazeDir,
            headPose,
          });
        } else {
          this.opts.onStateChange?.({
            engineMode: this.engineMode,
            faceStatus: this.lastFaceStatus,
            faceCount: faces.length,
            gazeDirection: 'CENTER',
            headPose: { yaw: 0, pitch: 0, roll: 0 },
          });
        }
      } else if (this.engineMode === 'NATIVE_FACE_DETECTOR' && this.nativeDetector) {
        const detected = await this.nativeDetector.detect(this.videoEl);
        this.evaluateFaceCount(detected.length, now);
        this.opts.onStateChange?.({
          engineMode: this.engineMode,
          faceStatus: this.lastFaceStatus,
          faceCount: detected.length,
          gazeDirection: 'CENTER',
          headPose: { yaw: 0, pitch: 0, roll: 0 },
        });
      } else if (this.engineMode === 'LIGHTWEIGHT_LOCAL' && this.canvasCtx && this.canvasEl) {
        // Basic check that camera feed is non-black/unobstructed
        this.canvasCtx.drawImage(this.videoEl, 0, 0, 64, 48);
        const frame = this.canvasCtx.getImageData(0, 0, 64, 48).data;
        let lumaSum = 0;
        for (let i = 0; i < frame.length; i += 4) {
          lumaSum += 0.299 * frame[i] + 0.587 * frame[i + 1] + 0.114 * frame[i + 2];
        }
        const avgLuma = lumaSum / (64 * 48);
        const present = avgLuma > 12;
        this.evaluateFaceCount(present ? 1 : 0, now);
        this.opts.onStateChange?.({
          engineMode: this.engineMode,
          faceStatus: this.lastFaceStatus,
          faceCount: present ? 1 : 0,
          gazeDirection: 'CENTER',
          headPose: { yaw: 0, pitch: 0, roll: 0 },
        });
      }
    } finally {
      this.isProcessing = false;
    }
  }

  private evaluateFaceCount(count: number, now: number): void {
    if (count === 0) {
      if (this.multiFaceEmitted) {
        this.multiFaceEmitted = false;
        this.opts.onEvent({
          event_type: 'ADDITIONAL_FACE_DISAPPEARED',
          category: 'FACE',
          severity: 'LOW',
          duration_seconds: 0,
          confidence: 0.85,
          description: 'Additional face is no longer visible.',
        });
      }
      this.multiFaceStartAt = null;

      if (this.faceMissingStartAt === null) {
        this.faceMissingStartAt = now;
        this.faceMissingExceededEmitted = false;
      } else {
        const missingSec = (now - this.faceMissingStartAt) / 1000;
        if (missingSec >= 1.5 && this.lastFaceStatus !== 'NOT_DETECTED') {
          this.lastFaceStatus = 'NOT_DETECTED';
          this.opts.onEvent({
            event_type: 'FACE_NOT_DETECTED',
            category: 'FACE',
            severity: 'MEDIUM',
            duration_seconds: Number(missingSec.toFixed(1)),
            confidence: 0.9,
            description: 'Student face not detected in camera frame.',
          });
        }
        if (missingSec >= this.opts.faceMissingThresholdSec && !this.faceMissingExceededEmitted) {
          this.faceMissingExceededEmitted = true;
          this.opts.onEvent({
            event_type: 'FACE_MISSING_DURATION_EXCEEDED',
            category: 'FACE',
            severity: 'HIGH',
            duration_seconds: Number(missingSec.toFixed(1)),
            confidence: 0.92,
            description: `Face absent from camera frame for ${missingSec.toFixed(1)}s.`,
          });
        }
      }
      return;
    }

    // Face(s) detected: clear missing timer
    this.faceMissingStartAt = null;
    this.faceMissingExceededEmitted = false;

    if (count > 1) {
      if (this.multiFaceStartAt === null) {
        this.multiFaceStartAt = now;
      } else if ((now - this.multiFaceStartAt) / 1000 >= 1.5 && !this.multiFaceEmitted) {
        this.multiFaceEmitted = true;
        this.lastFaceStatus = 'MULTIPLE_FACES';
        this.opts.onEvent({
          event_type: 'MULTIPLE_FACES_DETECTED',
          category: 'FACE',
          severity: 'HIGH',
          duration_seconds: Number(((now - this.multiFaceStartAt) / 1000).toFixed(1)),
          confidence: 0.9,
          description: `${count} faces detected simultaneously in webcam view.`,
          event_metadata: { face_count: count },
        });
      }
      return;
    }

    // Exactly 1 face
    if (this.multiFaceEmitted) {
      this.multiFaceEmitted = false;
      this.opts.onEvent({
        event_type: 'ADDITIONAL_FACE_DISAPPEARED',
        category: 'FACE',
        severity: 'LOW',
        duration_seconds: 0,
        confidence: 0.88,
        description: 'Only primary face remains in camera frame.',
      });
    }
    this.multiFaceStartAt = null;

    if (this.lastFaceStatus !== 'PRESENT') {
      this.lastFaceStatus = 'PRESENT';
      this.opts.onEvent({
        event_type: 'FACE_PRESENT',
        category: 'FACE',
        severity: 'LOW',
        duration_seconds: 0,
        confidence: 0.95,
        description: 'Single face detected in frame.',
      });
    }
  }

  private evaluateFraming(lm: Point2D[]): void {
    const nose = lm[1];
    if (!nose) return;
    if (nose.x < 0.12 || nose.x > 0.88 || nose.y < 0.12 || nose.y > 0.9) {
      if (this.lastFaceStatus !== 'OUT_OF_FRAME') {
        this.lastFaceStatus = 'OUT_OF_FRAME';
        this.opts.onEvent({
          event_type: 'FACE_OUT_OF_FRAME',
          category: 'FACE',
          severity: 'LOW',
          duration_seconds: 1.0,
          confidence: 0.82,
          description: 'Face positioned near edge of camera frame.',
          event_metadata: { nose_x: Number(nose.x.toFixed(2)), nose_y: Number(nose.y.toFixed(2)) },
        });
      }
    }
  }

  private evaluateGaze(lm: Point2D[], now: number): 'CENTER' | 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' {
    // Requires iris landmarks (468..477) from MediaPipe FaceLandmarker
    if (lm.length < 478) return 'CENTER';

    const leftOuter = lm[33];
    const leftInner = lm[133];
    const leftIris = lm[468];
    const leftTop = lm[159];
    const leftBot = lm[145];

    const rightInner = lm[362];
    const rightOuter = lm[263];
    const rightIris = lm[473];

    if (!leftOuter || !leftInner || !leftIris || !rightInner || !rightOuter || !rightIris || !leftTop || !leftBot) {
      return 'CENTER';
    }

    const leftWidth = Math.max(0.001, Math.abs(leftInner.x - leftOuter.x));
    const rightWidth = Math.max(0.001, Math.abs(rightOuter.x - rightInner.x));

    const leftRatioX = (leftIris.x - leftOuter.x) / leftWidth;
    const rightRatioX = (rightIris.x - rightInner.x) / rightWidth;
    const rawX = (leftRatioX + rightRatioX) / 2;

    const eyeHeight = Math.max(0.001, Math.abs(leftBot.y - leftTop.y));
    const rawY = (leftIris.y - leftTop.y) / eyeHeight;

    // Exponential Moving Average smoothing to filter blinks & micro-saccades
    const alpha = 0.35;
    this.smoothGazeX = alpha * rawX + (1 - alpha) * this.smoothGazeX;
    this.smoothGazeY = alpha * rawY + (1 - alpha) * this.smoothGazeY;

    let dir: 'CENTER' | 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' = 'CENTER';
    if (this.smoothGazeX < 0.34) dir = 'RIGHT'; // mirrored webcam coordinates
    else if (this.smoothGazeX > 0.66) dir = 'LEFT';
    else if (this.smoothGazeY < 0.28) dir = 'UP';
    else if (this.smoothGazeY > 0.72) dir = 'DOWN';

    if (dir === 'CENTER') {
      this.gazeAwayStartAt = null;
      this.gazeAwayDir = null;
      this.gazeSustainedEmitted = false;
      return 'CENTER';
    }

    if (this.gazeAwayDir !== dir) {
      this.gazeAwayDir = dir;
      this.gazeAwayStartAt = now;
      this.gazeSustainedEmitted = false;
    } else if (this.gazeAwayStartAt !== null) {
      const durSec = (now - this.gazeAwayStartAt) / 1000;
      if (durSec >= this.opts.gazeSustainedThresholdSec && !this.gazeSustainedEmitted) {
        this.gazeSustainedEmitted = true;
        this.opts.onEvent({
          event_type: `GAZE_AWAY_${dir}`,
          category: 'GAZE',
          severity: 'LOW',
          duration_seconds: Number(durSec.toFixed(1)),
          confidence: 0.72,
          description: `Approximate gaze oriented ${dir.toLowerCase()} for ${durSec.toFixed(1)}s.`,
          event_metadata: { gaze_x: Number(this.smoothGazeX.toFixed(2)), gaze_y: Number(this.smoothGazeY.toFixed(2)) },
        });
        if (durSec >= 5.0) {
          this.opts.onEvent({
            event_type: 'SUSTAINED_GAZE_DEVIATION',
            category: 'GAZE',
            severity: 'MEDIUM',
            duration_seconds: Number(durSec.toFixed(1)),
            confidence: 0.75,
            description: `Sustained gaze deviation (${dir.toLowerCase()}) detected for ${durSec.toFixed(1)}s.`,
          });
        }
      }
    }

    return dir;
  }

  private evaluateHeadPose(
    lm: Point2D[],
    matrixObj: { data: Float32Array | number[] } | undefined,
    now: number
  ): { yaw: number; pitch: number; roll: number } {
    let yaw = 0;
    let pitch = 0;
    let roll = 0;

    if (matrixObj && matrixObj.data && matrixObj.data.length >= 16) {
      const m = matrixObj.data;
      // Extract Euler angles from 4x4 column-major rotation matrix
      const sy = Math.sqrt(m[0] * m[0] + m[4] * m[4]);
      if (sy > 1e-6) {
        pitch = Math.atan2(m[9], m[10]) * (180 / Math.PI);
        yaw = Math.atan2(-m[8], sy) * (180 / Math.PI);
        roll = Math.atan2(m[4], m[0]) * (180 / Math.PI);
      }
    } else {
      // Lightweight geometric fallback from nose tip (1), left eye (33), right eye (263), chin (152)
      const nose = lm[1];
      const leftEye = lm[33];
      const rightEye = lm[263];
      const chin = lm[152];
      if (nose && leftEye && rightEye && chin) {
        const eyeMidX = (leftEye.x + rightEye.x) / 2;
        const eyeMidY = (leftEye.y + rightEye.y) / 2;
        const eyeSpan = Math.max(0.01, Math.abs(rightEye.x - leftEye.x));
        yaw = ((nose.x - eyeMidX) / eyeSpan) * 60;
        pitch = ((nose.y - eyeMidY) / eyeSpan - 0.35) * 55;
        roll = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * (180 / Math.PI);
      }
    }

    const alpha = 0.35;
    this.smoothYaw = alpha * yaw + (1 - alpha) * this.smoothYaw;
    this.smoothPitch = alpha * pitch + (1 - alpha) * this.smoothPitch;
    this.smoothRoll = alpha * roll + (1 - alpha) * this.smoothRoll;

    let dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | null = null;
    if (this.smoothYaw > this.opts.yawThresholdDeg) dir = 'LEFT';
    else if (this.smoothYaw < -this.opts.yawThresholdDeg) dir = 'RIGHT';
    else if (this.smoothPitch > this.opts.pitchThresholdDeg) dir = 'DOWN';
    else if (this.smoothPitch < -this.opts.pitchThresholdDeg) dir = 'UP';

    if (!dir) {
      this.headAwayStartAt = null;
      this.headAwayDir = null;
      this.headSustainedEmitted = false;
    } else {
      if (this.headAwayDir !== dir) {
        this.headAwayDir = dir;
        this.headAwayStartAt = now;
        this.headSustainedEmitted = false;
      } else if (this.headAwayStartAt !== null) {
        const durSec = (now - this.headAwayStartAt) / 1000;
        if (durSec >= this.opts.headSustainedThresholdSec && !this.headSustainedEmitted) {
          this.headSustainedEmitted = true;
          const etype = dir === 'LEFT' || dir === 'RIGHT' ? `HEAD_TURNED_${dir}` : `HEAD_LOOKING_${dir}`;
          this.opts.onEvent({
            event_type: etype,
            category: 'HEAD_POSE',
            severity: 'LOW',
            duration_seconds: Number(durSec.toFixed(1)),
            confidence: 0.78,
            description: `Sustained head orientation (${dir.toLowerCase()}) for ${durSec.toFixed(1)}s.`,
            event_metadata: {
              yaw: Math.round(this.smoothYaw),
              pitch: Math.round(this.smoothPitch),
              roll: Math.round(this.smoothRoll),
            },
          });
          if (durSec >= 5.5) {
            this.opts.onEvent({
              event_type: 'SUSTAINED_HEAD_DEVIATION',
              category: 'HEAD_POSE',
              severity: 'MEDIUM',
              duration_seconds: Number(durSec.toFixed(1)),
              confidence: 0.8,
              description: `Sustained head pose deviation (${dir.toLowerCase()}) for ${durSec.toFixed(1)}s.`,
            });
          }
        }
      }
    }

    return {
      yaw: Math.round(this.smoothYaw),
      pitch: Math.round(this.smoothPitch),
      roll: Math.round(this.smoothRoll),
    };
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    try {
      this.landmarker?.close?.();
    } catch {
      // ignore
    }
    this.landmarker = null;
    this.nativeDetector = null;
    this.videoEl = null;
    this.canvasEl = null;
    this.canvasCtx = null;
  }
}
