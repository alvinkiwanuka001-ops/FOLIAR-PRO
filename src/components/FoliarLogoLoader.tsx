import { type ReactNode, useEffect, useState } from 'react';

const SESSION_KEY = 'foliar_loader_seen';

interface FoliarLogoLoaderProps {
  logoSrc: string;
  children?: ReactNode;
  minDuration?: number;
  maxWait?: number;
  oncePerSession?: boolean;
}

function hasSeenLoader(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markLoaderSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // ignore storage errors in private/restricted contexts
  }
}

export function FoliarLogoLoader({
  logoSrc,
  children,
  minDuration = 1100,
  maxWait = 2200,
  oncePerSession = true,
}: FoliarLogoLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [removed, setRemoved] = useState(() => {
    if (!oncePerSession || typeof window === 'undefined') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return true;
    }
    return hasSeenLoader();
  });

  useEffect(() => {
    if (removed) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      if (oncePerSession) markLoaderSeen();
      setRemoved(true);
      return;
    }

    let rafId = 0;
    let exitTimer: number | undefined;
    let removeTimer: number | undefined;
    let finished = false;
    const start = performance.now();

    const triggerExit = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(rafId);
      setProgress(100);
      if (oncePerSession) markLoaderSeen();
      exitTimer = window.setTimeout(() => setExiting(true), 100);
      removeTimer = window.setTimeout(() => setRemoved(true), 640);
    };

    const tick = (now: number) => {
      if (finished) return;
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / minDuration) * 100));
      setProgress(pct);

      if (elapsed < minDuration && elapsed < maxWait) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        triggerExit();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    // Hard failsafe in case rAF is throttled in a background tab
    const failsafeTimer = window.setTimeout(triggerExit, maxWait);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(failsafeTimer);
      if (exitTimer !== undefined) window.clearTimeout(exitTimer);
      if (removeTimer !== undefined) window.clearTimeout(removeTimer);
    };
  }, [removed, minDuration, maxWait, oncePerSession]);

  if (removed) return null;

  return (
    <div
      role="status"
      aria-label="Loading Foliar"
      aria-hidden={exiting}
      className={`fixed inset-0 z-[9999] bg-white flex flex-col items-center justify-center gap-6 transition-[opacity,transform] duration-[520ms] ease-[cubic-bezier(.2,.7,.2,1)] ${
        exiting
          ? 'opacity-0 scale-[1.02] pointer-events-none'
          : 'opacity-100 scale-100 pointer-events-auto'
      }`}
    >
      {/* Logo wrapper with spring drop-in + angled glass sheen */}
      <div className="relative overflow-hidden px-4 py-2 animate-foliar-drop-in">
        {children ? (
          children
        ) : (
          <img
            src={logoSrc}
            alt="Foliar"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-[min(280px,68vw)] h-auto block object-contain select-none"
          />
        )}

        {/* Specular chrome sheen sweep */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[45%] pointer-events-none animate-foliar-sheen bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.78)_50%,transparent_100%)]"
        />
      </div>

      {/* Minimal pill progress bar */}
      <div className="w-[min(220px,65vw)] h-[3px] bg-[#ECECEC] rounded-full overflow-hidden">
        <div
          className="h-full bg-[#0A0A0A] rounded-full transition-[width] duration-100 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export default FoliarLogoLoader;
