/**
 * PreExamSystemCheck.tsx — Pre-examination system readiness check & informed consent.
 * Explains local-first processing, privacy/retention policy, and accessibility accommodations.
 */
import { useState, useEffect, useRef } from 'react';
import {
  Camera,
  Mic,
  Wifi,
  Maximize2,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  ArrowRight,
  Info,
} from 'lucide-react';
import {
  acquireProctoringMedia,
  checkMediaDevicesAvailability,
  stopMediaStream,
  type MediaDeviceStatus,
} from '@/services/proctoring/cameraService';

export interface SystemCheckResult {
  consentGiven: boolean;
  stream: MediaStream | null;
  cameraStatus: MediaDeviceStatus;
  micStatus: MediaDeviceStatus;
  accommodationRequested: boolean;
  accommodationNotes: string;
  systemMetadata: Record<string, unknown>;
}

interface PreExamSystemCheckProps {
  assessmentTitle: string;
  onReady: (result: SystemCheckResult) => void;
  onCancel?: () => void;
}

export default function PreExamSystemCheck({
  assessmentTitle,
  onReady,
  onCancel,
}: PreExamSystemCheckProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handedOffRef = useRef(false);

  const [checking, setChecking] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<MediaDeviceStatus>('NOT_STARTED');
  const [micStatus, setMicStatus] = useState<MediaDeviceStatus>('NOT_STARTED');
  const [hardwareError, setHardwareError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [fullscreenSupported] = useState(
    typeof document !== 'undefined' ? !!document.fullscreenEnabled : false
  );

  const [consentChecked, setConsentChecked] = useState(false);
  const [accommodationRequested, setAccommodationRequested] = useState(false);
  const [accommodationNotes, setAccommodationNotes] = useState('');

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    runSystemCheck();

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      // Only stop stream on unmount if we didn't hand it off to the active exam session
      if (!handedOffRef.current) {
        stopMediaStream(streamRef.current);
      }
    };
  }, []);

  const runSystemCheck = async () => {
    setChecking(true);
    setHardwareError(null);
    stopMediaStream(streamRef.current);
    streamRef.current = null;

    await checkMediaDevicesAvailability();
    const res = await acquireProctoringMedia({ video: true, audio: true });
    streamRef.current = res.stream;
    setCameraStatus(res.cameraStatus);
    setMicStatus(res.micStatus);
    if (res.errorMessage) {
      setHardwareError(res.errorMessage);
    }

    if (videoRef.current && res.stream) {
      videoRef.current.srcObject = res.stream;
      videoRef.current.play().catch(() => {});
    }
    setChecking(false);
  };

  const handleProceed = () => {
    if (!consentChecked) return;
    handedOffRef.current = true;
    onReady({
      consentGiven: true,
      stream: streamRef.current,
      cameraStatus,
      micStatus,
      accommodationRequested,
      accommodationNotes: accommodationNotes.trim(),
      systemMetadata: {
        userAgent: navigator.userAgent,
        fullscreenSupported,
        isOnline,
        checkedAt: new Date().toISOString(),
      },
    });
  };

  const renderStatusIcon = (ok: boolean, warn = false) => {
    if (checking) return <Loader2 size={15} className="animate-spin text-accent" />;
    if (ok) return <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400" />;
    if (warn) return <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400" />;
    return <XCircle size={15} className="text-red-600 dark:text-red-400" />;
  };

  return (
    <div className="min-h-screen bg-background text-primary flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-3xl w-full bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-border bg-secondary/40 flex items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-accent">
              Pre-Examination Readiness &amp; Privacy Notice
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-primary mt-0.5">
              {assessmentTitle}
            </h1>
          </div>
          <div className="w-10 h-10 rounded-lg bg-accent-soft border border-accent/25 flex items-center justify-center text-accent shrink-0">
            <ShieldCheck size={20} />
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Top Grid: Camera Preview + System Checks */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Webcam Preview */}
            <div className="md:col-span-5 space-y-2">
              <div className="aspect-video rounded-lg bg-secondary border border-border overflow-hidden relative flex items-center justify-center">
                {cameraStatus === 'ACTIVE' ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                ) : (
                  <div className="text-center p-4 space-y-1.5">
                    <Camera size={24} className="mx-auto text-muted-text" />
                    <div className="text-xs font-medium text-secondary-text">
                      {checking ? 'Requesting camera...' : 'Camera preview unavailable'}
                    </div>
                  </div>
                )}
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-medium">
                  Local Preview Only
                </span>
              </div>

              <button
                type="button"
                onClick={runSystemCheck}
                disabled={checking}
                className="w-full py-1.5 px-3 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-primary transition-colors"
              >
                {checking ? 'Checking Devices...' : 'Re-check Camera & Microphone'}
              </button>
            </div>

            {/* Readiness Checklist */}
            <div className="md:col-span-7 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-secondary-text">
                System Compatibility Check
              </div>

              <div className="divide-y divide-border border border-border rounded-lg bg-secondary/20">
                <div className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-medium">
                    <Camera size={14} className="text-accent" />
                    <span>Webcam &amp; Local Face Detection</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-secondary-text">{cameraStatus}</span>
                    {renderStatusIcon(cameraStatus === 'ACTIVE', cameraStatus !== 'ACTIVE')}
                  </div>
                </div>

                <div className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-medium">
                    <Mic size={14} className="text-accent" />
                    <span>Microphone Voice Activity Check</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-secondary-text">{micStatus}</span>
                    {renderStatusIcon(micStatus === 'ACTIVE', micStatus !== 'ACTIVE')}
                  </div>
                </div>

                <div className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-medium">
                    <Maximize2 size={14} className="text-accent" />
                    <span>Fullscreen Assessment Mode</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-secondary-text">
                      {fullscreenSupported ? 'Supported' : 'Limited'}
                    </span>
                    {renderStatusIcon(fullscreenSupported, !fullscreenSupported)}
                  </div>
                </div>

                <div className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-medium">
                    <Wifi size={14} className="text-accent" />
                    <span>Network Connectivity</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-secondary-text">{isOnline ? 'Connected' : 'Offline'}</span>
                    {renderStatusIcon(isOnline)}
                  </div>
                </div>
              </div>

              {hardwareError && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>{hardwareError} Your device status will be noted for your trainer.</span>
                </div>
              )}
            </div>
          </div>

          {/* Privacy & Local Processing Disclosure */}
          <div className="p-4 rounded-lg bg-secondary/40 border border-border space-y-2 text-xs text-secondary-text leading-relaxed">
            <div className="font-semibold text-primary flex items-center gap-1.5">
              <Info size={14} className="text-accent" />
              <span>Privacy-First Proctoring Disclosure</span>
            </div>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Local Processing:</strong> Webcam frames and microphone audio are analyzed locally in your browser. Continuous raw video and audio are <strong>not</strong> recorded or uploaded.
              </li>
              <li>
                <strong>Metadata Stored:</strong> Only structured monitoring signals (timestamps, durations, confidence, device status, and browser focus events) are sent to CareerForge AI.
              </li>
              <li>
                <strong>No Automated Punishment:</strong> Automated signals generate a review-priority indicator for your authorized trainer. No facial recognition or emotion analysis is performed, and trainers review all flagged events with full appeal rights.
              </li>
            </ul>
          </div>

          {/* Accessibility Accommodation Option */}
          <div className="border border-border rounded-lg p-3.5 space-y-2">
            <label className="flex items-center gap-2.5 text-xs font-medium text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={accommodationRequested}
                onChange={(e) => setAccommodationRequested(e.target.checked)}
                className="rounded border-border text-accent focus:ring-accent"
              />
              <span>Request accessibility accommodation or note a hardware/environment condition</span>
            </label>
            {accommodationRequested && (
              <textarea
                value={accommodationNotes}
                onChange={(e) => setAccommodationNotes(e.target.value)}
                rows={2}
                placeholder="Optional note for your trainer (e.g., screen reader use, shared study space, lighting condition)..."
                className="w-full rounded-lg bg-secondary/40 border border-border px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
              />
            )}
          </div>

          {/* Explicit Informed Consent */}
          <label className="flex items-start gap-2.5 p-3.5 rounded-lg bg-accent-soft/60 border border-accent/25 cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 rounded border-border text-accent focus:ring-accent"
            />
            <span className="text-xs text-primary leading-relaxed">
              I have read the proctoring privacy notice and explicitly consent to local browser-based camera, microphone, and assessment integrity monitoring during this examination.
            </span>
          </label>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-border">
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-secondary-text"
              >
                Cancel &amp; Return
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={handleProceed}
              disabled={!consentChecked || checking}
              className="px-5 py-2.5 rounded-lg bg-accent hover:bg-accent/90 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition-colors"
            >
              <span>Enter Proctored Assessment</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
