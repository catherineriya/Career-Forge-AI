/**
 * FullscreenBlocker — Full-screen overlay that blocks the test UI when the student
 * exits fullscreen mode during a proctored session.
 *
 * Renders a modal urging the student to re-enter fullscreen.
 * Parent pages trigger this via the `exitBlocked` state from `useFullscreen`.
 */
import { Maximize2, ShieldAlert } from 'lucide-react';

interface FullscreenBlockerProps {
  onReenter: () => void;
  warningNumber?: number;
}

export default function FullscreenBlocker({ onReenter, warningNumber = 1 }: FullscreenBlockerProps) {
  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/90 backdrop-blur-md"
      style={{ userSelect: 'none' }}
    >
      {/* Warning shield */}
      <div className="relative mb-8">
        <div className="w-24 h-24 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500/40 flex items-center justify-center">
            <ShieldAlert size={34} className="text-red-400" />
          </div>
        </div>
        {/* Warning badge */}
        <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-red-600 border-2 border-background flex items-center justify-center text-xs font-bold text-white">
          {warningNumber}
        </div>
      </div>

      <h1 className="text-2xl font-bold text-white mb-2 tracking-tight">
        Fullscreen Mode Required
      </h1>
      <p className="text-slate-400 text-xs sm:text-sm text-center max-w-sm mb-2 leading-relaxed">
        You exited fullscreen mode. This event has been recorded in the proctoring audit log.
      </p>
      <p className="text-red-400 text-xs font-semibold mb-6 text-center">
        Your test session is suspended until you re-enter fullscreen mode.
      </p>

      {/* Proctoring violation count */}
      <div className="mb-6 px-3.5 py-1.5 rounded-full bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-semibold">
        Warning #{warningNumber} logged in proctoring telemetry
      </div>

      <button
        onClick={onReenter}
        className="px-6 py-2.5 rounded-lg bg-accent hover:bg-accent/90 text-white font-semibold text-xs flex items-center gap-2 shadow-sm transition-colors"
      >
        <Maximize2 size={16} />
        Return to Fullscreen
      </button>

      <p className="mt-6 text-slate-500 text-xs text-center">
        Repeated violations may be flagged for academic review.
      </p>
    </div>
  );
}
