/**
 * ProctoringStatusWidget.tsx — Compact, distraction-free student webcam preview & status bar.
 */
import { useEffect, useRef } from 'react';
import { Camera, CameraOff, Mic, MicOff, ShieldCheck } from 'lucide-react';
import type { ProctoringStatusSnapshot } from '@/services/proctoring/proctoringManager';

interface ProctoringStatusWidgetProps {
  stream: MediaStream | null;
  status: ProctoringStatusSnapshot | null;
  onVideoRef?: (el: HTMLVideoElement | null) => void;
}

export default function ProctoringStatusWidget({
  stream,
  status,
  onVideoRef,
}: ProctoringStatusWidgetProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (el && stream) {
      el.srcObject = stream;
      el.play().catch(() => {});
    }
    onVideoRef?.(el);
  }, [stream, onVideoRef]);

  const camActive = status?.cameraStatus === 'ACTIVE';
  const micActive = status?.micStatus === 'ACTIVE';

  return (
    <div className="bg-card border border-border rounded-xl p-3 space-y-2.5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary">
          <ShieldCheck size={13} className="text-accent" />
          <span>Proctoring Active</span>
        </div>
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

      {/* Mini Webcam Preview */}
      <div className="aspect-video w-full rounded-lg bg-secondary border border-border overflow-hidden relative flex items-center justify-center">
        {stream && camActive ? (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover scale-x-[-1]"
          />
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

      {status?.lastWarning && (
        <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded px-2 py-1 truncate">
          {status.lastWarning}
        </div>
      )}
    </div>
  );
}
