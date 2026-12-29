import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#0A0A0A] text-white hover:bg-[#232329] text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full border border-black/[0.16] bg-white text-[#0A0A0A] hover:bg-[#F5F5F4] text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0D10]/50 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install Foliar Studio on iOS"
          >
            <div className="w-full max-w-sm rounded-[24px] bg-white text-[#0A0A0A] p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg font-bold tracking-tight">
                  Install Foliar Studio
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="h-8 w-8 rounded-full bg-[#F5F5F4] hover:bg-[#E7E9ED] flex items-center justify-center cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-sm text-[#5A5A5A] leading-relaxed">
                1. Tap the <strong className="text-[#0A0A0A]">Share</strong> button in Safari.
                <br />
                2. Scroll down and tap{' '}
                <strong className="text-[#0A0A0A]">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-full bg-[#0A0A0A] text-white text-sm font-semibold cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
