/**
 * audioAnalyzer.ts — Local Web Audio API Voice Activity Detection (VAD).
 * Processes microphone audio locally in the browser using AnalyserNode;
 * emits only structured speech-activity metadata (zero raw audio uploaded).
 */
import type { MultimodalEventPayload } from '@/types';

export interface AudioAnalyzerOptions {
  sampleIntervalMs?: number;       // default 250ms
  speechRmsThreshold?: number;     // default 0.028
  sustainedSeconds?: number;       // default 4.0s
  repeatedBurstWindowSec?: number; // default 45s
  repeatedBurstCount?: number;     // default 3
  onEvent: (event: MultimodalEventPayload) => void;
  onLevelUpdate?: (rmsLevel: number, isSpeech: boolean) => void;
}

export class LocalAudioAnalyzer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private timeData: Float32Array | null = null;
  private freqData: Uint8Array | null = null;

  private speechStartAt: number | null = null;
  private sustainedEmitted = false;
  private burstTimestamps: number[] = [];
  private lastRepeatedAt = 0;

  private opts: Required<Omit<AudioAnalyzerOptions, 'onLevelUpdate'>> & {
    onLevelUpdate?: (rmsLevel: number, isSpeech: boolean) => void;
  };

  constructor(options: AudioAnalyzerOptions) {
    this.opts = {
      sampleIntervalMs: options.sampleIntervalMs ?? 250,
      speechRmsThreshold: options.speechRmsThreshold ?? 0.028,
      sustainedSeconds: options.sustainedSeconds ?? 4.0,
      repeatedBurstWindowSec: options.repeatedBurstWindowSec ?? 45,
      repeatedBurstCount: options.repeatedBurstCount ?? 3,
      onEvent: options.onEvent,
      onLevelUpdate: options.onLevelUpdate,
    };
  }

  start(stream: MediaStream): boolean {
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0 || audioTracks[0].readyState !== 'live') {
      this.opts.onEvent({
        event_type: 'MICROPHONE_UNAVAILABLE',
        category: 'AUDIO',
        severity: 'MEDIUM',
        duration_seconds: 0,
        confidence: 1.0,
        description: 'No live microphone track available for local audio monitoring.',
      });
      return false;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.6;

      this.source = this.ctx.createMediaStreamSource(stream);
      this.source.connect(this.analyser);

      this.timeData = new Float32Array(this.analyser.fftSize);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.opts.onEvent({
        event_type: 'MICROPHONE_ACTIVE',
        category: 'AUDIO',
        severity: 'LOW',
        duration_seconds: 0,
        confidence: 1.0,
        description: 'Local microphone voice activity detection initialized.',
      });

      this.timer = setInterval(() => this.sample(), this.opts.sampleIntervalMs);
      return true;
    } catch (err) {
      console.warn('[LocalAudioAnalyzer] Web Audio init failed:', err);
      return false;
    }
  }

  private sample() {
    if (!this.analyser || !this.timeData || !this.freqData || !this.ctx) return;

    this.analyser.getFloatTimeDomainData(this.timeData);
    this.analyser.getByteFrequencyData(this.freqData);

    // 1. RMS energy
    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const v = this.timeData[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);

    // 2. Speech-band energy ratio (300Hz - 3400Hz)
    const nyquist = this.ctx.sampleRate / 2;
    const binHz = nyquist / this.freqData.length;
    const lowBin = Math.max(1, Math.floor(300 / binHz));
    const highBin = Math.min(this.freqData.length - 1, Math.ceil(3400 / binHz));

    let speechBandSum = 0;
    let totalBandSum = 0;
    for (let i = 0; i < this.freqData.length; i++) {
      totalBandSum += this.freqData[i];
      if (i >= lowBin && i <= highBin) {
        speechBandSum += this.freqData[i];
      }
    }
    const speechRatio = totalBandSum > 0 ? speechBandSum / totalBandSum : 0;
    const isSpeech = rms >= this.opts.speechRmsThreshold && speechRatio >= 0.38;

    this.opts.onLevelUpdate?.(rms, isSpeech);

    const now = Date.now();
    if (isSpeech) {
      if (this.speechStartAt === null) {
        this.speechStartAt = now;
        this.sustainedEmitted = false;
      } else {
        const durSec = (now - this.speechStartAt) / 1000;
        if (durSec >= this.opts.sustainedSeconds && !this.sustainedEmitted) {
          this.sustainedEmitted = true;
          this.opts.onEvent({
            event_type: 'SUSTAINED_SPEECH_ACTIVITY',
            category: 'AUDIO',
            severity: 'MEDIUM',
            duration_seconds: Number(durSec.toFixed(1)),
            confidence: Number(Math.min(0.95, 0.55 + speechRatio * 0.4).toFixed(2)),
            description: `Sustained speech-band audio activity detected locally (${durSec.toFixed(1)}s).`,
            event_metadata: { rms: Number(rms.toFixed(4)), speech_band_ratio: Number(speechRatio.toFixed(2)) },
          });
        }
      }
    } else if (this.speechStartAt !== null) {
      const durSec = (now - this.speechStartAt) / 1000;
      this.speechStartAt = null;
      if (durSec >= 1.2 && !this.sustainedEmitted) {
        this.opts.onEvent({
          event_type: 'SPEECH_ACTIVITY_DETECTED',
          category: 'AUDIO',
          severity: 'LOW',
          duration_seconds: Number(durSec.toFixed(1)),
          confidence: Number(Math.min(0.9, 0.5 + speechRatio * 0.4).toFixed(2)),
          description: `Short speech-band audio activity detected (${durSec.toFixed(1)}s).`,
          event_metadata: { rms: Number(rms.toFixed(4)) },
        });
      }
      if (durSec >= 1.0) {
        this.burstTimestamps = this.burstTimestamps.filter(
          (ts) => now - ts <= this.opts.repeatedBurstWindowSec * 1000
        );
        this.burstTimestamps.push(now);
        if (
          this.burstTimestamps.length >= this.opts.repeatedBurstCount &&
          now - this.lastRepeatedAt > 20000
        ) {
          this.lastRepeatedAt = now;
          this.opts.onEvent({
            event_type: 'REPEATED_AUDIO_ACTIVITY',
            category: 'AUDIO',
            severity: 'MEDIUM',
            duration_seconds: Number(durSec.toFixed(1)),
            confidence: 0.8,
            description: `${this.burstTimestamps.length} speech bursts detected within ${this.opts.repeatedBurstWindowSec}s.`,
            event_metadata: { burst_count: this.burstTimestamps.length },
          });
        }
      }
    }
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    try {
      this.source?.disconnect();
    } catch {
      // ignore
    }
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.analyser = null;
    this.source = null;
  }
}
