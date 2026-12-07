/**
 * ProctoringStatusWidget.tsx — Clean student webcam preview + optional Developer/Debug CV View.
 * Normal student mode remains unobtrusive; Debug View toggles green triangulated facial mesh,
 * iris tracking, head pose (yaw/pitch/roll), screen gaze point, 9-zone grid, FPS, & calibration.
 */
import { useState, useEffect, useRef } from 'react';
import { Camera, CameraOff, Mic, MicOff, ShieldCheck, Eye } from 'lucide-react';
import type { ProctoringStatusSnapshot } from '@/services/proctoring/proctoringManager';
import FacialMeshCanvas from './FacialMeshCanvas';

interface ProctoringStatusWidgetProps {
  stream: MediaStream | null;
  status: ProctoringStatusSnapshot | null;
  onVideoRef?: (el: HTMLVideoElement | null) => void;
  onToggleDebug?: (enabled: boolean) => void;
  onRequestRecalibrate?: () => void;
}

export default function ProctoringStatusWidget({
  stream,
  status,
  onVideoRef,
  onToggleDebug,
  onRequestRecalibrate,
}: ProctoringStatusWidgetProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [debugOpen, setDebugOpen] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (el && stream) {
      el.srcObject = stream;
      el.play().catch(() => {});
    }
    onVideoRef?.(el);
  }, [stream, onVideoRef]);

  const toggleDebug = () => {
    const next = !debugOpen;
    setDebugOpen(next);
    onToggleDebug?.(next);
  };

  const camActive = status?.cameraStatus === 'ACTIVE';
  const micActive = status?.micStatus === 'ACTIVE';

  return (
    <div className="bg-card border border-border rounded-xl p-3 space-y-2.5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary">
          <ShieldCheck size={13} className="text-accent" />
          <span>Proctoring Active</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleDebug}
            title="Toggle Live CV Mesh & Gaze Debug View"
            className={`text-[10px] px-1.5 py-0.5 rounded border font-medium flex items-center gap-1 transition-colors ${
              debugOpen
                ? 'bg-accent text-white border-accent'
                : 'bg-secondary text-secondary-text border-border hover:text-primary'
            }`}
          >
            <Eye size={10} />
            <span>{debugOpen ? 'CV Debug On' : 'CV Debug'}</span>
          </button>

          <span
            className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
              status?.faceStatus === 'PRESENT'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : status?.faceStatus === 'MULTIPLE_FACES' || status?.faceStatus === 'NOT_DETECTED'
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'bg-secondary text-secondary-text'
            }`}
          >
            {status?.faceStatus === 'PRESENT'
              ? 'Face OK'
              : status?.faceStatus === 'MULTIPLE_FACES'
              ? 'Multiple Faces'
              : status?.faceStatus === 'NOT_DETECTED'
              ? 'Face Missing'
              : 'Monitoring'}
          </span>
        </div>
      </div>

      {/* Mini Webcam Preview + Optional Green Facial Mesh Overlay */}
      <div className="aspect-video w-full rounded-lg bg-secondary border border-border overflow-hidden relative flex items-center justify-center">
        {stream && camActive ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover scale-x-[-1]"
            />
            {debugOpen && (
              <FacialMeshCanvas
                landmarks={status?.landmarks || null}
                videoElement={videoRef.current}
                mirrored={true}
                gazeDirection={status?.gazeDirection}
                className="absolute inset-0 w-full h-full"
              />
            )}
          </>
        ) : (
          <div className="text-[11px] text-muted-text flex flex-col items-center gap-1">
            <CameraOff size={18} />
            <span>Camera {status?.cameraStatus || 'Off'}</span>
          </div>
        )}
      </div>

      {/* Device Status Pills */}
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <div
          className={`flex items-center gap-1 px-2 py-1 rounded border ${
            camActive
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              : 'bg-secondary border-border text-secondary-text'
          }`}
        >
          {camActive ? <Camera size={11} /> : <CameraOff size={11} />}
          <span>Cam: {camActive ? 'On' : status?.cameraStatus || 'Off'}</span>
        </div>

        <div
          className={`flex items-center gap-1 px-2 py-1 rounded border ${
            micActive
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              : 'bg-secondary border-border text-secondary-text'
          }`}
        >
          {micActive ? <Mic size={11} /> : <MicOff size={11} />}
          <span>Mic: {micActive ? 'On' : status?.micStatus || 'Off'}</span>
        </div>
      </div>

      {/* Developer / Debug CV Telemetry Panel */}
      {debugOpen && status && (
        <div className="p-2.5 rounded-lg bg-secondary/60 border border-border text-[10px] font-mono space-y-1 text-secondary-text">
          <div className="flex justify-between">
            <span>Engine / FPS:</span>
            <span className="text-primary font-semibold">
              {status.engineMode} ({status.fps} fps)
            </span>
          </div>
          <div className="flex justify-between">
            <span>Confidence / Calib:</span>
            <span className="text-primary font-semibold">
              {Math.round(status.confidence * 100)}% &bull; {status.calibrationStatus}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Head (Y / P / R):</span>
            <span className="text-primary font-semibold">
              {status.headPose.yaw}° / {status.headPose.pitch}° / {status.headPose.roll}°
            </span>
          </div>
          <div className="flex justify-between">
            <span>Gaze Dir / Zone:</span>
            <span className="text-primary font-semibold">
              {status.gazeDirection} &bull; {status.gazeZone}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Screen Point:</span>
            <span className="text-primary font-semibold">
              ({status.screenPoint.x.toFixed(2)}, {status.screenPoint.y.toFixed(2)})
              {status.screenPoint.calibrated ? ' [Cal]' : ' [Dir]'}
            </span>
          </div>
        </div>
      )}

      {status?.recalibrationRecommended && (
        <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded px-2 py-1 flex items-center justify-between gap-2">
          <span className="truncate" title={status.recalibrationReason || undefined}>
            {status.recalibrationReason || 'Gaze accuracy degraded — consider recalibrating.'}
          </span>
          {onRequestRecalibrate && (
            <button
              type="button"
              onClick={onRequestRecalibrate}
              className="shrink-0 underline font-semibold hover:opacity-80"
            >
              Recalibrate
            </button>
          )}
        </div>
      )}

      {status?.lastWarning && (
        <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded px-2 py-1 truncate">
          {status.lastWarning}
        </div>
      )}
    </div>
  );
}
