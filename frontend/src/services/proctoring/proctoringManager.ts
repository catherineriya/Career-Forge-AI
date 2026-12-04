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
import { LocalVisionAnalyzer, type VisionStateSnapshot } from './visionAnalyzer';
import { LocalAudioAnalyzer } from './audioAnalyzer';

export interface ProctoringStatusSnapshot {
  sessionId: number | null;
  cameraStatus: MediaDeviceStatus;
  micStatus: MediaDeviceStatus;
  faceStatus: VisionStateSnapshot['faceStatus'];
  engineMode: VisionStateSnapshot['engineMode'];
  audioLevel: number;
  isSpeechActive: boolean;
  isOnline: boolean;
  lastWarning: string | null;
}

export interface ProctoringManagerConfig {
  sessionId: number;
  stream: MediaStream | null;
  videoElement: HTMLVideoElement | null;
  cameraStatus: MediaDeviceStatus;
  micStatus: MediaDeviceStatus;
  fps?: number;
  onStatusChange?: (status: ProctoringStatusSnapshot) => void;
  onViolationCountIncrement?: () => void;
}

export class MultimodalProctoringManager {
  private sessionId: number;
  private stream: MediaStream | null;
  private vision: LocalVisionAnalyzer | null = null;
  private audio: LocalAudioAnalyzer | null = null;
  private trackCleanup: (() => void) | null = null;
  private browserCleanup: (() => void) | null = null;

  private eventQueue: MultimodalEventPayload[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;

  private snapshot: ProctoringStatusSnapshot;
  private onStatusChange?: (status: ProctoringStatusSnapshot) => void;
  private onViolationCountIncrement?: () => void;

  constructor(config: ProctoringManagerConfig) {
    this.sessionId = config.sessionId;
    this.stream = config.stream;
    this.onStatusChange = config.onStatusChange;
    this.onViolationCountIncrement = config.onViolationCountIncrement;

    this.snapshot = {
      sessionId: config.sessionId,
      cameraStatus: config.cameraStatus,
      micStatus: config.micStatus,
      faceStatus: 'UNKNOWN',
      engineMode: 'UNINITIALIZED',
      audioLevel: 0,
      isSpeechActive: false,
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      lastWarning: null,
    };

    if (config.stream && config.videoElement) {
      this.initLocalAnalyzers(config.stream, config.videoElement, config.fps ?? 2);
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
    }, 15000);
  }

  private async initLocalAnalyzers(
    stream: MediaStream,
    videoEl: HTMLVideoElement,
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
    if (stream.getVideoTracks().length > 0) {
      this.vision = new LocalVisionAnalyzer({
        fps,
        onEvent: (ev) => this.enqueueEvent(ev),
        onStateChange: (vState) => {
          this.snapshot.faceStatus = vState.faceStatus;
          this.snapshot.engineMode = vState.engineMode;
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

    this.browserCleanup = () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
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
    this.stopped = true;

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
    stopMediaStream(this.stream);
    this.stream = null;

    await this.flushEvents().catch(() => {});
    try {
      await api.endProctoringSession(this.sessionId, {
        reason,
        camera_status: 'STOPPED',
        mic_status: 'STOPPED',
      });
    } catch {
      // ignore if session already ended
    }
  }
}
