/**
 * GazeCalibrationModal.tsx — 9-Point (3x3) Pre-Exam Gaze Calibration Workflow.
 *
 * Guides the student through 9 screen targets with saccade settling delays,
 * unique-frame deduplication, EAR blink rejection, head-stability filtering,
 * per-point retry on insufficient samples, LOPOCV validation reporting,
 * and an optional Developer Calibration Diagnostics overlay.
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  CALIBRATION_TARGETS,
  buildGazeCalibrationModel,
  predictScreenGaze,
  type CalibrationSample,
  type GazeCalibrationModel,
} from '@/services/proctoring/gazeCalibration';
import {
  LocalVisionAnalyzer,
  type VisionStateSnapshot,
} from '@/services/proctoring/visionAnalyzer';
import FacialMeshCanvas from '@/components/proctoring/FacialMeshCanvas';
import {
  Crosshair,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ArrowRight,
  Activity,
  Eye,
  Sun,
  UserCheck,
} from 'lucide-react';

interface GazeCalibrationModalProps {
  stream: MediaStream | null;
  onComplete: (model: GazeCalibrationModel) => void;
  onSkip: () => void;
}

type Phase = 'READY' | 'COLLECTING' | 'RESULT';
type PointSubPhase = 'SETTLING' | 'SAMPLING';

const TARGET_SAMPLES_PER_POINT = 8;
const MIN_SAMPLES_PER_POINT = 5;
const SETTLING_MS = 650;
const POINT_TIMEOUT_MS = 2600;
const MAX_RETRIES_PER_POINT = 2;

export default function GazeCalibrationModal({
  stream,
  onComplete,
  onSkip,
}: GazeCalibrationModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const analyzerRef = useRef<LocalVisionAnalyzer | null>(null);
  const latestStateRef = useRef<VisionStateSnapshot | null>(null);

  const [phase, setPhase] = useState<Phase>('READY');
  const [targetIdx, setTargetIdx] = useState(0);
  const [subPhase, setSubPhase] = useState<PointSubPhase>('SETTLING');
  const [pointProgress, setPointProgress] = useState(0);
  const [statusHint, setStatusHint] = useState<string | null>(null);
  const [model, setModel] = useState<GazeCalibrationModel | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [liveVision, setLiveVision] = useState<VisionStateSnapshot | null>(null);
  const [diagStats, setDiagStats] = useState({
    collected: 0,
    totalFrames: 0,
    rejectedBlinks: 0,
    rejectedHead: 0,
    rejectedNoFace: 0,
    retries: 0,
  });

  const samplesRef = useRef<CalibrationSample[]>([]);
  const statsRef = useRef({
    totalRawFrames: 0,
    rejectedBlinks: 0,
    rejectedHeadMotion: 0,
    rejectedNoFace: 0,
  });

  // Initialize local vision analyzer for calibration
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;

    video.srcObject = stream;
    video.play().catch(() => {});

    const analyzer = new LocalVisionAnalyzer({
      fps: 12,
      onEvent: () => {},
      onStateChange: (state: VisionStateSnapshot) => {
        latestStateRef.current = state;
        setLiveVision(state);
      },
    });
    analyzerRef.current = analyzer;

    let cancelled = false;
    analyzer.initialize().then(() => {
      if (!cancelled && videoRef.current) {
        analyzer.start(videoRef.current);
      }
    });

    return () => {
      cancelled = true;
      analyzer.stop();
      analyzerRef.current = null;
    };
  }, [stream]);

  // 9-point collection loop with settling delay, frameId deduplication, blink/head rejection, and retry
  useEffect(() => {
    if (phase !== 'COLLECTING') return;

    let active = true;
    let currentIdx = 0;
    let retriesForPoint = 0;
    let lastProcessedFrameId = -1;
    let baselineYaw: number | null = null;
    let baselinePitch: number | null = null;
    let prevYaw: number | null = null;
    let prevPitch: number | null = null;

    samplesRef.current = [];
    statsRef.current = {
      totalRawFrames: 0,
      rejectedBlinks: 0,
      rejectedHeadMotion: 0,
      rejectedNoFace: 0,
    };

    setTargetIdx(0);
    setSubPhase('SETTLING');
    setPointProgress(0);
    setStatusHint('Look directly at the glowing dot...');

    let phaseStartedAt = performance.now();
    let currentSubPhase: PointSubPhase = 'SETTLING';
    let pointSamples: CalibrationSample[] = [];

    const tick = () => {
      if (!active) return;
      const now = performance.now();
      const target = CALIBRATION_TARGETS[currentIdx];

      if (currentSubPhase === 'SETTLING') {
        if (now - phaseStartedAt >= SETTLING_MS) {
          currentSubPhase = 'SAMPLING';
          setSubPhase('SAMPLING');
          phaseStartedAt = now;
          pointSamples = [];
          setPointProgress(0);
          setStatusHint(null);
        }
        return;
      }

      const v = latestStateRef.current;
      if (v && v.frameId !== lastProcessedFrameId) {
        lastProcessedFrameId = v.frameId;
        statsRef.current.totalRawFrames += 1;

        if (v.faceStatus !== 'PRESENT') {
          statsRef.current.rejectedNoFace += 1;
          setStatusHint('Keep your face centered and well-lit.');
        } else if (v.isBlinking || v.earLeft < 0.16 || v.earRight < 0.16) {
          statsRef.current.rejectedBlinks += 1;
          setStatusHint('Keep both eyes open while focusing on the dot.');
        } else {
          if (baselineYaw === null || baselinePitch === null) {
            baselineYaw = v.headPose.yaw;
            baselinePitch = v.headPose.pitch;
          }
          const driftYaw = Math.abs(v.headPose.yaw - baselineYaw);
          const driftPitch = Math.abs(v.headPose.pitch - baselinePitch);
          const jumpYaw = prevYaw !== null ? Math.abs(v.headPose.yaw - prevYaw) : 0;
          const jumpPitch = prevPitch !== null ? Math.abs(v.headPose.pitch - prevPitch) : 0;

          if (driftYaw > 18 || driftPitch > 15 || jumpYaw > 6 || jumpPitch > 6) {
            statsRef.current.rejectedHeadMotion += 1;
            setStatusHint('Keep your head steady — move only your eyes.');
          } else {
            prevYaw = v.headPose.yaw;
            prevPitch = v.headPose.pitch;

            pointSamples.push({
              targetIndex: target.index,
              targetX: target.x,
              targetY: target.y,
              irisX: v.irisRatio.x,
              irisY: v.irisRatio.y,
              leftIrisX: v.leftIrisNorm?.x,
              leftIrisY: v.leftIrisNorm?.y,
              rightIrisX: v.rightIrisNorm?.x,
              rightIrisY: v.rightIrisNorm?.y,
              yaw: v.headPose.yaw,
              pitch: v.headPose.pitch,
              roll: v.headPose.roll,
              earLeft: v.earLeft,
              earRight: v.earRight,
              timestamp: Date.now(),
            });
            setPointProgress(
              Math.min(100, Math.round((pointSamples.length / TARGET_SAMPLES_PER_POINT) * 100)),
            );
            setStatusHint(null);
          }
        }

        setDiagStats((prev) => ({
          ...prev,
          collected: samplesRef.current.length + pointSamples.length,
          totalFrames: statsRef.current.totalRawFrames,
          rejectedBlinks: statsRef.current.rejectedBlinks,
          rejectedHead: statsRef.current.rejectedHeadMotion,
          rejectedNoFace: statsRef.current.rejectedNoFace,
        }));
      }

      const timedOut = now - phaseStartedAt >= POINT_TIMEOUT_MS;
      const reachedTarget = pointSamples.length >= TARGET_SAMPLES_PER_POINT;

      if (reachedTarget || timedOut) {
        if (!reachedTarget && pointSamples.length < MIN_SAMPLES_PER_POINT && retriesForPoint < MAX_RETRIES_PER_POINT) {
          retriesForPoint += 1;
          pointSamples = [];
          currentSubPhase = 'SETTLING';
          phaseStartedAt = now;
          setSubPhase('SETTLING');
          setPointProgress(0);
          setStatusHint(`Retrying point ${currentIdx + 1}/9 — keep head still & eyes open.`);
          setDiagStats((prev) => ({ ...prev, retries: prev.retries + 1 }));
          return;
        }

        samplesRef.current.push(...pointSamples);
        currentIdx += 1;
        retriesForPoint = 0;

        if (currentIdx >= CALIBRATION_TARGETS.length) {
          active = false;
          const built = buildGazeCalibrationModel(samplesRef.current, {
            ...statsRef.current,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
          });
          setModel(built);
          setPhase('RESULT');
          return;
        }

        setTargetIdx(currentIdx);
        currentSubPhase = 'SETTLING';
        phaseStartedAt = now;
        pointSamples = [];
        setSubPhase('SETTLING');
        setPointProgress(0);
        setStatusHint('Look directly at the next dot...');
      }
    };

    const interval = window.setInterval(tick, 50);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [phase]);

  const handleStart = useCallback(() => {
    setModel(null);
    setDiagStats({
      collected: 0,
      totalFrames: 0,
      rejectedBlinks: 0,
      rejectedHead: 0,
      rejectedNoFace: 0,
      retries: 0,
    });
    setPhase('COLLECTING');
  }, []);

  const currentTarget = CALIBRATION_TARGETS[targetIdx] || CALIBRATION_TARGETS[0];
  const livePred =
    liveVision && liveVision.faceStatus === 'PRESENT'
      ? predictScreenGaze(
          model,
          liveVision.irisRatio.x,
          liveVision.irisRatio.y,
          liveVision.headPose.yaw,
          liveVision.headPose.pitch,
        )
      : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex items-center justify-center text-white select-none">
      {/* Hidden or Diagnostic Video + Mesh */}
      <div
        className={
          showDiagnostics
            ? 'fixed bottom-4 right-4 z-[60] w-80 bg-slate-900/95 border border-slate-700 rounded-xl p-3 shadow-2xl space-y-2'
            : 'fixed bottom-0 right-0 w-40 h-30 opacity-0 pointer-events-none'
        }
      >
        <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden border border-slate-800">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover -scale-x-100"
          />
          {showDiagnostics && (
            <FacialMeshCanvas
              landmarks={liveVision?.landmarks ?? null}
              videoElement={videoRef.current}
              mirrored
              showMesh
              showEyeTracking
              gazeDirection={liveVision?.gazeDirection ?? 'CENTER'}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
          )}
        </div>
        {showDiagnostics && (
          <div className="text-[11px] font-mono text-slate-300 space-y-1">
            <div className="flex justify-between">
              <span>Engine: {liveVision?.engineMode ?? 'INIT'}</span>
              <span>FPS: {liveVision?.fps ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span>
                Iris: {liveVision ? `${liveVision.irisRatio.x.toFixed(3)}, ${liveVision.irisRatio.y.toFixed(3)}` : '--'}
              </span>
              <span>Blink: {liveVision?.isBlinking ? 'YES' : 'NO'}</span>
            </div>
            <div className="flex justify-between">
              <span>
                L/R EAR: {liveVision ? `${liveVision.earLeft.toFixed(2)} / ${liveVision.earRight.toFixed(2)}` : '--'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>
                Pose Y/P/R:{' '}
                {liveVision
                  ? `${Math.round(liveVision.headPose.yaw)}° / ${Math.round(liveVision.headPose.pitch)}° / ${Math.round(liveVision.headPose.roll)}°`
                  : '--'}
              </span>
            </div>
            <div className="flex justify-between text-slate-400 pt-1 border-t border-slate-800">
              <span>Valid: {diagStats.collected}</span>
              <span>BlinkRej: {diagStats.rejectedBlinks}</span>
              <span>HeadRej: {diagStats.rejectedHead}</span>
            </div>
          </div>
        )}
      </div>

      {/* Top-right Developer Diagnostics Toggle */}
      <button
        type="button"
        onClick={() => setShowDiagnostics((v) => !v)}
        className={`fixed top-4 right-4 z-[60] flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
          showDiagnostics
            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
            : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-white'
        }`}
      >
        <Activity className="w-3.5 h-3.5" />
        {showDiagnostics ? 'Hide Diagnostics' : 'Calibration Diagnostics'}
      </button>

      {/* Live Predicted Gaze Dot in Diagnostics Mode */}
      {showDiagnostics && livePred && phase !== 'COLLECTING' && (
        <div
          className="fixed z-[55] pointer-events-none -translate-x-1/2 -translate-y-1/2 transition-all duration-75"
          style={{ left: `${livePred.x * 100}%`, top: `${livePred.y * 100}%` }}
        >
          <div className="w-4 h-4 rounded-full bg-cyan-400/80 border-2 border-white shadow-[0_0_12px_rgba(34,211,238,0.9)]" />
        </div>
      )}

      {phase === 'READY' && (
        <div className="max-w-lg w-full mx-4 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/15 text-blue-400">
              <Crosshair className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold">9-Point Eye-Tracking Calibration</h2>
              <p className="text-xs text-slate-400">
                Improves screen gaze accuracy locally in your browser.
              </p>
            </div>
          </div>

          {/* Live face readiness pill */}
          <div
            className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs ${
              liveVision?.faceStatus === 'PRESENT'
                ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300'
                : 'bg-amber-950/40 border-amber-700/50 text-amber-300'
            }`}
          >
            <span className="font-medium">
              {liveVision?.faceStatus === 'PRESENT'
                ? 'Face & eye landmarks locked — ready to calibrate'
                : 'Position your face in front of the webcam before starting'}
            </span>
            <span className="font-mono text-[11px] opacity-80">
              {liveVision?.fps ? `${liveVision.fps} FPS` : 'Starting...'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 text-xs text-slate-300 bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
            <div className="flex items-start gap-2.5">
              <UserCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>Sit 45–65 cm from your screen with your webcam near eye level.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Sun className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>Ensure even front lighting (avoid strong backlight behind you).</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Eye className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Keep your head steady and move <strong>only your eyes</strong> to focus on each of the 9 glowing dots.
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onSkip}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white transition"
            >
              Skip (Use Directional Mode)
            </button>
            <button
              type="button"
              onClick={handleStart}
              disabled={!stream}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold transition"
            >
              Start Calibration <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {phase === 'COLLECTING' && (
        <div className="relative w-full h-full">
          {/* Top center status */}
          <div className="absolute top-6 left-1/2 -translate-x-1/2 text-center space-y-1.5 z-10">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Target {targetIdx + 1} of {CALIBRATION_TARGETS.length} — {currentTarget.label}
            </div>
            <div className="text-sm font-medium text-white">
              {subPhase === 'SETTLING'
                ? 'Focus on the dot...'
                : 'Hold gaze steady on the dot'}
            </div>
            {statusHint && (
              <div className="text-xs text-amber-300 bg-amber-950/60 border border-amber-700/50 px-3 py-1 rounded-full inline-block">
                {statusHint}
              </div>
            )}
          </div>

          {/* 9-point grid markers */}
          {CALIBRATION_TARGETS.map((pt, idx) => {
            const isCurrent = idx === targetIdx;
            const isDone = idx < targetIdx;
            return (
              <div
                key={pt.index}
                className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
                style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
              >
                {isCurrent ? (
                  <div className="relative flex items-center justify-center">
                    <div
                      className={`w-12 h-12 rounded-full border-2 flex items-center justify-center ${
                        subPhase === 'SETTLING'
                          ? 'border-amber-400/70 bg-amber-500/15 animate-pulse'
                          : 'border-blue-400 bg-blue-500/20'
                      }`}
                    >
                      <div className="w-4 h-4 rounded-full bg-white shadow-[0_0_16px_rgba(255,255,255,0.95)]" />
                    </div>
                    <div className="absolute -bottom-6 text-[11px] font-mono text-blue-300 whitespace-nowrap">
                      {subPhase === 'SETTLING' ? 'Focusing...' : `${pointProgress}%`}
                    </div>
                  </div>
                ) : (
                  <div
                    className={`w-3 h-3 rounded-full ${
                      isDone ? 'bg-emerald-500/70' : 'bg-slate-700/60'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {phase === 'RESULT' && model && (
        <div className="max-w-xl w-full mx-4 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {model.status === 'FAILED' ? (
                <div className="p-2.5 rounded-xl bg-red-500/15 text-red-400">
                  <AlertTriangle className="w-6 h-6" />
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              )}
              <div>
                <h2 className="text-lg font-bold">
                  {model.status === 'CALIBRATED'
                    ? 'Calibration Complete'
                    : model.status === 'DEGRADED'
                    ? 'Calibration Completed (Moderate Accuracy)'
                    : 'Calibration Quality Insufficient'}
                </h2>
                <p className="text-xs text-slate-400">
                  Evaluated with 9-fold Leave-One-Point-Out Cross-Validation ({model.modelType} Ridge)
                </p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                model.status === 'CALIBRATED'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : model.status === 'DEGRADED'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-red-500/20 text-red-300'
              }`}
            >
              {model.status}
            </span>
          </div>

          {/* Genuine Cross-Validation Metrics */}
          <div className="grid grid-cols-4 gap-2.5 text-center">
            <div className="bg-slate-800/70 rounded-xl p-3">
              <div className="text-[11px] text-slate-400">Validation Score</div>
              <div className="text-xl font-bold text-white">{model.qualityScore}%</div>
            </div>
            <div className="bg-slate-800/70 rounded-xl p-3">
              <div className="text-[11px] text-slate-400">Mean CV Error</div>
              <div className="text-lg font-bold text-white">
                {Math.round(model.meanEuclideanError * 100)}%
              </div>
              <div className="text-[10px] text-slate-400">~{model.approxPixelError}px</div>
            </div>
            <div className="bg-slate-800/70 rounded-xl p-3">
              <div className="text-[11px] text-slate-400">Point Coverage</div>
              <div className="text-xl font-bold text-white">{model.pointCoverage}/9</div>
            </div>
            <div className="bg-slate-800/70 rounded-xl p-3">
              <div className="text-[11px] text-slate-400">Stability</div>
              <div className="text-xl font-bold text-white">{model.trackingStability}%</div>
            </div>
          </div>

          {showDiagnostics && (
            <div className="grid grid-cols-3 gap-2 text-[11px] font-mono bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-slate-300">
              <div>Median Err: {(model.medianEuclideanError * 100).toFixed(1)}%</div>
              <div>RMSE: {(model.rmse * 100).toFixed(1)}%</div>
              <div>Train Err: {(model.trainingError * 100).toFixed(1)}%</div>
              <div>Horiz Err: {(model.horizontalError * 100).toFixed(1)}%</div>
              <div>Vert Err: {(model.verticalError * 100).toFixed(1)}%</div>
              <div>Valid Rate: {Math.round(model.validSampleRate * 100)}%</div>
            </div>
          )}

          {/* Target vs Cross-Validated Prediction Map */}
          {model.pointSummaries.length > 0 && (
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
                <span>Cross-Validation Target (white) vs Predicted Gaze (cyan)</span>
                <span>{model.sampleCount} valid samples</span>
              </div>
              <svg viewBox="0 0 100 56" className="w-full h-36 bg-slate-900 rounded-lg border border-slate-800">
                {model.pointSummaries.map((pt) => {
                  const tx = pt.targetX * 100;
                  const ty = pt.targetY * 56;
                  const px = pt.predictedX * 100;
                  const py = pt.predictedY * 56;
                  return (
                    <g key={pt.targetIndex}>
                      <line
                        x1={tx}
                        y1={ty}
                        x2={px}
                        y2={py}
                        stroke={pt.cvError > 0.2 ? '#f87171' : '#38bdf8'}
                        strokeWidth="0.6"
                        strokeDasharray="1.5 1"
                        opacity="0.8"
                      />
                      <circle cx={tx} cy={ty} r="1.6" fill="#ffffff" />
                      <circle
                        cx={px}
                        cy={py}
                        r="1.4"
                        fill={pt.cvError > 0.2 ? '#f87171' : '#22d3ee'}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Specific Failure / Degradation Diagnostics */}
          {model.failureReasons.length > 0 && (
            <div
              className={`border rounded-xl p-3 text-xs space-y-1.5 ${
                model.status === 'FAILED'
                  ? 'bg-red-950/40 border-red-800/60 text-red-200'
                  : 'bg-amber-950/40 border-amber-800/60 text-amber-200'
              }`}
            >
              <div className="font-semibold">Diagnostic Findings:</div>
              <ul className="list-disc pl-4 space-y-1">
                {model.failureReasons.map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={handleStart}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-medium transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Recalibrate
            </button>
            <button
              type="button"
              onClick={() => onComplete(model)}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl text-sm font-semibold transition"
            >
              {model.status === 'FAILED'
                ? 'Continue with Directional Fallback'
                : 'Continue to Assessment'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
