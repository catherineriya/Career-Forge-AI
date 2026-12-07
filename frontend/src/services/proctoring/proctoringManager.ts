/**
 * proctoringManager.ts — Unified Client-Side Multimodal Proctoring Orchestrator.
 *
 * Coordinates:
 * - Local MediaPipe vision analysis (Face, Gaze, Head Pose)
 * - Local Web Audio VAD (Speech activity)
 * - Browser behavioral monitoring (Tab switch, blur, clipboard, network)
 * - Throttled/batched event ingestion & periodic heartbeats to FastAPI
 * - Complete media & listener cleanup when the assessment ends
 */
import api from '@/services/api';
import type { MultimodalEventPayload } from '@/types';
import {
  attachTrackMonitors,
  stopMediaStream,
  type MediaDeviceStatus,
} from './cameraService';
import { LocalVisionAnalyzer, type VisionStateSnapshot, type Point2D } from './visionAnalyzer';
import { LocalAudioAnalyzer } from './audioAnalyzer';
import {
  predictScreenGaze,
  type GazeCalibrationModel,
  type CalibrationStatus,
} from './gazeCalibration';
import { GazeGridTracker, type GazeZoneId } from './gazeGridTracker';

export interface ProctoringStatusSnapshot {
  sessionId: number | null;
  cameraStatus: MediaDeviceStatus;
  micStatus: MediaDeviceStatus;
  faceStatus: VisionStateSnapshot['faceStatus'];
  gazeDirection: VisionStateSnapshot['gazeDirection'];
  headPose: VisionStateSnapshot['headPose'];
  engineMode: VisionStateSnapshot['engineMode'];
  screenPoint: { x: number; y: number; calibrated: boolean };
  gazeZone: GazeZoneId;
  landmarks: Point2D[] | null;
  fps: number;
  confidence: number;
  calibrationStatus: CalibrationStatus;
  calibrationQuality: number | null;
  recalibrationRecommended: boolean;
  recalibrationReason: string | null;
  audioLevel: number;
  isSpeechActive: boolean;
  isOnline: boolean;
  lastWarning: string | null;
}

export interface ProctoringManagerConfig {
  sessionId: number;
  stream: MediaStream | null;
  videoElement?: HTMLVideoElement | null;
  cameraStatus: MediaDeviceStatus;
  micStatus: MediaDeviceStatus;
  calibrationModel?: GazeCalibrationModel | null;
  fps?: number;
  onStatusChange?: (status: ProctoringStatusSnapshot) => void;
  onViolationCountIncrement?: () => void;
}

export class MultimodalProctoringManager {
  private sessionId: number;
  private stream: MediaStream | null;
  private internalVideoEl: HTMLVideoElement | null = null;
  private vision: LocalVisionAnalyzer | null = null;
  private audio: LocalAudioAnalyzer | null = null;
  private calibrationModel: GazeCalibrationModel | null = null;
  private gazeGrid: GazeGridTracker = new GazeGridTracker();
  private baseFps: number = 2;
  private trackCleanup: (() => void) | null = null;
  private browserCleanup: (() => void) | null = null;

  private eventQueue: MultimodalEventPayload[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;
  private headShiftStreak = 0;
  private faceMissingStreak = 0;

  private snapshot: ProctoringStatusSnapshot;
  private onStatusChange?: (status: ProctoringStatusSnapshot) => void;
  private onViolationCountIncrement?: () => void;

  constructor(config: ProctoringManagerConfig) {
    this.sessionId = config.sessionId;
    this.stream = config.stream;
    this.calibrationModel = config.calibrationModel || null;
    this.baseFps = config.fps ?? 2;
    this.onStatusChange = config.onStatusChange;
    this.onViolationCountIncrement = config.onViolationCountIncrement;

    this.snapshot = {
      sessionId: config.sessionId,
      cameraStatus: config.cameraStatus,
      micStatus: config.micStatus,
      faceStatus: 'UNKNOWN',
      gazeDirection: 'CENTER',
      headPose: { yaw: 0, pitch: 0, roll: 0 },
      engineMode: 'UNINITIALIZED',
      screenPoint: { x: 0.5, y: 0.5, calibrated: false },
      gazeZone: 'center',
      landmarks: null,
      fps: 0,
      confidence: 0,
      calibrationStatus: this.calibrationModel?.status || 'NOT_CALIBRATED',
      calibrationQuality: this.calibrationModel?.qualityScore ?? null,
      recalibrationRecommended: false,
      recalibrationReason: null,
      audioLevel: 0,
      isSpeechActive: false,
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      lastWarning: null,
    };

    if (config.stream) {
      let targetVideoEl = config.videoElement || null;
      if (!targetVideoEl && config.stream.getVideoTracks().length > 0 && typeof document !== 'undefined') {
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.autoplay = true;
        v.srcObject = config.stream;
        v.play().catch(() => {});
        this.internalVideoEl = v;
        targetVideoEl = v;
      }
      this.initLocalAnalyzers(config.stream, targetVideoEl, config.fps ?? 2);
    }
    this.initBrowserListeners();

    this.flushTimer = setInterval(() => {
      this.flushEvents().catch(() => {});
    }, 4000);

    this.heartbeatTimer = setInterval(() => {
      api.sendProctoringHeartbeat(this.sessionId, {
        camera_status: this.snapshot.cameraStatus,
        mic_status: this.snapshot.micStatus,
        face_status: this.snapshot.faceStatus,
      }).catch(() => {});
      this.syncGazeSummary().catch(() => {});
    }, 15000);
  }

  setDebugMode(enabled: boolean): void {
    this.vision?.setFps(enabled ? 6 : this.baseFps);
  }

  async syncGazeSummary(): Promise<void> {
    const summary = this.gazeGrid.getSummary();
    await api.sendGazeSummary(this.sessionId, {
      calibration_status: this.snapshot.calibrationStatus,
      calibration_quality: this.snapshot.calibrationQuality ?? undefined,
      total_valid_tracking_seconds: summary.total_valid_tracking_seconds,
      gaze_change_count: summary.gaze_change_count,
      sustained_deviation_count: summary.sustained_deviation_count,
      zones: summary.zones,
    });
  }

  private async initLocalAnalyzers(
    stream: MediaStream,
    videoEl: HTMLVideoElement | null,
    fps: number
  ): Promise<void> {
    // 1. Track disconnection monitors
    this.trackCleanup = attachTrackMonitors(stream, {
      onCameraInterrupted: () => {
        this.snapshot.cameraStatus = 'DISCONNECTED';
        this.snapshot.lastWarning = 'Camera feed disconnected';
        this.enqueueEvent({
          event_type: 'CAMERA_DISCONNECTED',
          category: 'SYSTEM',
          severity: 'HIGH',
          duration_seconds: 0,
          confidence: 1.0,
          description: 'Webcam media track ended unexpectedly.',
        });
        this.emitStatus();
      },
      onMicInterrupted: () => {
        this.snapshot.micStatus = 'DISCONNECTED';
        this.snapshot.lastWarning = 'Microphone disconnected';
        this.enqueueEvent({
          event_type: 'MICROPHONE_INTERRUPTED',
          category: 'AUDIO',
          severity: 'MEDIUM',
          duration_seconds: 0,
          confidence: 1.0,
          description: 'Microphone media track ended unexpectedly.',
        });
        this.emitStatus();
      },
    });

    // 2. Local Computer Vision (MediaPipe + fallbacks)
    if (stream.getVideoTracks().length > 0 && videoEl) {
      this.vision = new LocalVisionAnalyzer({
        fps,
        onEvent: (ev) => {
          if (ev.event_type === 'SUSTAINED_GAZE_DEVIATION') {
            this.gazeGrid.incrementSustainedDeviation();
          }
          this.enqueueEvent(ev);
        },
        onStateChange: (vState) => {
          this.snapshot.faceStatus = vState.faceStatus;
          this.snapshot.gazeDirection = vState.gazeDirection;
          this.snapshot.headPose = vState.headPose;
          this.snapshot.engineMode = vState.engineMode;
          this.snapshot.landmarks = vState.landmarks;
          this.snapshot.fps = vState.fps;
          this.snapshot.confidence = vState.confidence;

          if (vState.faceStatus === 'PRESENT' || vState.faceStatus === 'OUT_OF_FRAME') {
            this.faceMissingStreak = 0;
            const pt = predictScreenGaze(
              this.calibrationModel,
              vState.irisRatio.x,
              vState.irisRatio.y,
              vState.headPose.yaw,
              vState.headPose.pitch
            );
            this.snapshot.screenPoint = pt;
            this.snapshot.gazeZone = this.gazeGrid.recordSample(pt.x, pt.y);

            if (this.calibrationModel && this.calibrationModel.status !== 'FAILED') {
              const basePose = this.calibrationModel.baselineHeadPose;
              const yawDrift = Math.abs(vState.headPose.yaw - basePose.yaw);
              const pitchDrift = Math.abs(vState.headPose.pitch - basePose.pitch);
              if (yawDrift > 22 || pitchDrift > 18) {
                this.headShiftStreak += 1;
              } else {
                this.headShiftStreak = Math.max(0, this.headShiftStreak - 1);
              }
              this.evaluateRecalibrationNeed();
            }
          } else {
            this.faceMissingStreak += 1;
            this.evaluateRecalibrationNeed();
          }
          this.emitStatus();
        },
      });
      const mode = await this.vision.initialize();
      if (!this.stopped) {
        this.snapshot.engineMode = mode;
        this.vision.start(videoEl);
        this.emitStatus();
      }
    }

    // 3. Local Audio VAD
    if (stream.getAudioTracks().length > 0) {
      this.audio = new LocalAudioAnalyzer({
        onEvent: (ev) => this.enqueueEvent(ev),
        onLevelUpdate: (rms, isSpeech) => {
          this.snapshot.audioLevel = rms;
          this.snapshot.isSpeechActive = isSpeech;
        },
      });
      this.audio.start(stream);
    }
  }

  private initBrowserListeners(): void {
    const onOffline = () => {
      this.snapshot.isOnline = false;
      this.snapshot.lastWarning = 'Network connection lost';
      this.enqueueEvent({
        event_type: 'NETWORK_INTERRUPTION',
        category: 'SYSTEM',
        severity: 'LOW',
        duration_seconds: 0,
        confidence: 1.0,
        description: 'Browser went offline during assessment.',
      });
      this.emitStatus();
    };

    const onOnline = () => {
      this.snapshot.isOnline = true;
      this.emitStatus();
      this.flushEvents().catch(() => {});
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    const onResize = () => {
      this.evaluateRecalibrationNeed();
      this.emitStatus();
    };
    window.addEventListener('resize', onResize);

    this.browserCleanup = () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('resize', onResize);
    };
  }

  private evaluateRecalibrationNeed(): void {
    if (!this.calibrationModel || this.calibrationModel.status === 'FAILED') {
      return;
    }
    const vw = typeof window !== 'undefined' ? window.innerWidth : this.calibrationModel.viewportWidth;
    const vh = typeof window !== 'undefined' ? window.innerHeight : this.calibrationModel.viewportHeight;
    const wShift = Math.abs(vw - this.calibrationModel.viewportWidth) / Math.max(1, this.calibrationModel.viewportWidth);
    const hShift = Math.abs(vh - this.calibrationModel.viewportHeight) / Math.max(1, this.calibrationModel.viewportHeight);

    if (wShift > 0.25 || hShift > 0.25) {
      this.snapshot.recalibrationRecommended = true;
      this.snapshot.recalibrationReason = 'Window size changed significantly since calibration.';
    } else if (this.headShiftStreak >= 12) {
      this.snapshot.recalibrationRecommended = true;
      this.snapshot.recalibrationReason = 'Sustained posture shift detected relative to calibration.';
    } else if (this.faceMissingStreak >= 15) {
      this.snapshot.recalibrationRecommended = true;
      this.snapshot.recalibrationReason = 'Prolonged face/eye tracking loss.';
    } else {
      this.snapshot.recalibrationRecommended = false;
      this.snapshot.recalibrationReason = null;
    }
  }

  enqueueEvent(ev: MultimodalEventPayload): void {
    if (this.stopped) return;
    const item: MultimodalEventPayload = {
      ...ev,
      client_event_id: ev.client_event_id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      occurred_at: ev.occurred_at || new Date().toISOString(),
    };
    this.eventQueue.push(item);

    if (
      ev.severity === 'HIGH' ||
      (ev.severity === 'MEDIUM' && !['FACE_PRESENT', 'MICROPHONE_ACTIVE'].includes(ev.event_type))
    ) {
      this.snapshot.lastWarning = ev.description || ev.event_type;
      this.onViolationCountIncrement?.();
      this.emitStatus();
    }

    // Flush immediately on HIGH severity or if queue reaches 8 items
    if (ev.severity === 'HIGH' || this.eventQueue.length >= 8) {
      this.flushEvents().catch(() => {});
    }
  }

  async flushEvents(): Promise<void> {
    if (this.eventQueue.length === 0) return;
    const batch = this.eventQueue.splice(0, 50);
    try {
      await api.sendProctoringEvents(this.sessionId, {
        events: batch as unknown as Array<Record<string, unknown>>,
        camera_status: this.snapshot.cameraStatus,
        mic_status: this.snapshot.micStatus,
        face_status: this.snapshot.faceStatus,
      });
    } catch {
      // Re-queue on transient network failure (cap queue to prevent memory growth)
      if (!this.stopped && this.eventQueue.length < 100) {
        this.eventQueue.unshift(...batch);
      }
    }
  }

  private emitStatus(): void {
    this.onStatusChange?.({ ...this.snapshot });
  }

  async stop(reason = 'ASSESSMENT_COMPLETED'): Promise<void> {
    if (this.stopped) return;

    // 1. Stop new event collection & timers first
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    this.vision?.stop();
    this.audio?.stop();
    this.trackCleanup?.();
    this.browserCleanup?.();

    // 2. Flush any pending event batches BEFORE marking stopped or tearing down
    for (let attempt = 0; attempt < 2 && this.eventQueue.length > 0; attempt++) {
      await this.flushEvents();
    }
    this.stopped = true;

    // 3. Release media devices after pending batches are safely handled
    if (this.internalVideoEl) {
      this.internalVideoEl.srcObject = null;
      this.internalVideoEl = null;
    }
    stopMediaStream(this.stream);
    this.stream = null;

    await this.syncGazeSummary().catch(() => {});

    // 4. Finalize session on backend with 1 retry on transient error
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await api.endProctoringSession(this.sessionId, {
          reason,
          camera_status: 'STOPPED',
          mic_status: 'STOPPED',
        });
        break;
      } catch {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 250));
        }
      }
    }
  }
}
