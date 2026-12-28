import { type ReactNode, useEffect, useState } from 'react';

const SESSION_KEY = 'foliar_3d_loader_seen';

const DEPTH_LAYERS = [
  { zClass: '[transform:translateZ(-18px)]', opacityClass: 'opacity-[0.12]' },
  { zClass: '[transform:translateZ(-12px)]', opacityClass: 'opacity-[0.18]' },
  { zClass: '[transform:translateZ(-6px)]', opacityClass: 'opacity-[0.24]' },
] as const;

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
  minDuration = 1250,
  maxWait = 2400,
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
      window.cancelAnimationFrame(rafId);
      setProgress(100);
      if (oncePerSession) markLoaderSeen();
      exitTimer = window.setTimeout(() => setExiting(true), 120);
      removeTimer = window.setTimeout(() => setRemoved(true), 680);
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
    const failsafeTimer = window.setTimeout(triggerExit, maxWait);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(failsafeTimer);
      if (exitTimer !== undefined) window.clearTimeout(exitTimer);
      if (removeTimer !== undefined) window.clearTimeout(removeTimer);
    };
  }, [removed, minDuration, maxWait, oncePerSession]);

  if (removed) return null;

  const renderLogoNode = (className = '') =>
    children ? (
      <div className={className}>{children}</div>
    ) : (
      <img
        src={logoSrc}
        alt="Foliar"
        referrerPolicy="no-referrer"
        draggable={false}
        className={`w-[min(290px,70vw)] h-auto block object-contain select-none ${className}`}
      />
    );

  return (
    <div
      role="status"
      aria-label="Loading Foliar"
      aria-hidden={exiting}
      className={`fixed inset-0 z-[9999] bg-white flex flex-col items-center justify-center gap-[26px] [perspective:1100px] transition-[opacity,transform] duration-500 ease-[cubic-bezier(.2,.7,.2,1)] ${
        exiting
          ? 'opacity-0 scale-[1.02] pointer-events-none'
          : 'opacity-100 scale-100 pointer-events-auto'
      }`}
    >
      {/* 3D Logo Stage */}
      <div className="relative px-[18px] py-[10px] [transform-style:preserve-3d] animate-foliar-3d-orbit will-change-transform">
        {/* Offset depth/shadow back-layers for physical thickness */}
        {DEPTH_LAYERS.map(({ zClass, opacityClass }) => (
          <div
            key={zClass}
            aria-hidden="true"
            className={`absolute inset-x-[18px] inset-y-[10px] pointer-events-none brightness-[0.45] contrast-[1.1] ${zClass} ${opacityClass}`}
          >
            {renderLogoNode('w-full h-full')}
          </div>
        ))}

        {/* Front chrome logo + diagonal specular sheen */}
        <div className="relative [transform:translateZ(0px)]">
          {renderLogoNode()}

          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl"
          >
            <div className="w-[42%] h-full animate-foliar-3d-sheen bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.85)_50%,transparent_100%)]" />
          </div>
        </div>
      </div>

      {/* Hairline progress pill */}
      <div className="w-[min(210px,62vw)] h-[3px] bg-[#ECECEC] rounded-full overflow-hidden">
        <div
          className="h-full bg-[#0A0A0A] rounded-full transition-[width] duration-[90ms] ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export default FoliarLogoLoader;
