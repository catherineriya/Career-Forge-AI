/**
 * cameraService.ts — Browser MediaDevices lifecycle manager for webcam & microphone.
 * Enforces explicit permission handling, device disconnection detection, and full cleanup.
 */

export type MediaDeviceStatus =
  | 'NOT_STARTED'
  | 'ACTIVE'
  | 'DENIED'
  | 'DISCONNECTED'
  | 'UNAVAILABLE';

export interface MediaAcquireResult {
  stream: MediaStream | null;
  cameraStatus: MediaDeviceStatus;
  micStatus: MediaDeviceStatus;
  errorMessage?: string;
}

export async function checkMediaDevicesAvailability(): Promise<{
  hasCamera: boolean;
  hasMicrophone: boolean;
  supported: boolean;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return { hasCamera: false, hasMicrophone: false, supported: false };
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return {
      hasCamera: devices.some((d) => d.kind === 'videoinput'),
      hasMicrophone: devices.some((d) => d.kind === 'audioinput'),
      supported: true,
    };
  } catch {
    return { hasCamera: false, hasMicrophone: false, supported: true };
  }
}

export async function acquireProctoringMedia(options?: {
  video?: boolean;
  audio?: boolean;
}): Promise<MediaAcquireResult> {
  const wantVideo = options?.video ?? true;
  const wantAudio = options?.audio ?? true;

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      cameraStatus: wantVideo ? 'UNAVAILABLE' : 'NOT_STARTED',
      micStatus: wantAudio ? 'UNAVAILABLE' : 'NOT_STARTED',
      errorMessage: 'MediaDevices API is not supported in this browser.',
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: wantVideo
        ? {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 15, max: 24 },
            facingMode: 'user',
          }
        : false,
      audio: wantAudio
        ? {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          }
        : false,
    });

    const videoTracks = stream.getVideoTracks();
    const audioTracks = stream.getAudioTracks();

    return {
      stream,
      cameraStatus: videoTracks.length > 0 && videoTracks[0].readyState === 'live' ? 'ACTIVE' : 'UNAVAILABLE',
      micStatus: audioTracks.length > 0 && audioTracks[0].readyState === 'live' ? 'ACTIVE' : 'UNAVAILABLE',
    };
  } catch (err: unknown) {
    const domErr = err as { name?: string; message?: string };
    const name = domErr?.name || '';

    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return {
        stream: null,
        cameraStatus: wantVideo ? 'DENIED' : 'NOT_STARTED',
        micStatus: wantAudio ? 'DENIED' : 'NOT_STARTED',
        errorMessage: 'Camera or microphone permission was denied. Please allow access in your browser settings.',
      };
    }

    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      // Attempt video-only fallback if microphone is missing
      if (wantVideo && wantAudio) {
        const videoOnly = await acquireProctoringMedia({ video: true, audio: false });
        if (videoOnly.stream) {
          return {
            ...videoOnly,
            micStatus: 'UNAVAILABLE',
            errorMessage: 'Microphone not found; camera is active.',
          };
        }
      }
      return {
        stream: null,
        cameraStatus: wantVideo ? 'UNAVAILABLE' : 'NOT_STARTED',
        micStatus: wantAudio ? 'UNAVAILABLE' : 'NOT_STARTED',
        errorMessage: 'No camera or microphone hardware was detected.',
      };
    }

    return {
      stream: null,
      cameraStatus: wantVideo ? 'UNAVAILABLE' : 'NOT_STARTED',
      micStatus: wantAudio ? 'UNAVAILABLE' : 'NOT_STARTED',
      errorMessage: domErr?.message || 'Unable to access camera/microphone.',
    };
  }
}

export function attachTrackMonitors(
  stream: MediaStream,
  callbacks: {
    onCameraInterrupted?: () => void;
    onMicInterrupted?: () => void;
  }
): () => void {
  const cleanups: Array<() => void> = [];

  stream.getVideoTracks().forEach((track) => {
    const onEnded = () => callbacks.onCameraInterrupted?.();
    track.addEventListener('ended', onEnded);
    cleanups.push(() => track.removeEventListener('ended', onEnded));
  });

  stream.getAudioTracks().forEach((track) => {
    const onEnded = () => callbacks.onMicInterrupted?.();
    track.addEventListener('ended', onEnded);
    cleanups.push(() => track.removeEventListener('ended', onEnded));
  });

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // ignore cleanup errors
    }
  });
}
