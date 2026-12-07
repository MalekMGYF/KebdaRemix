import React, { useEffect, useState } from 'react';
import { Flame, Loader2 } from 'lucide-react';

export type TransitionPhase = 'closing' | 'loading' | 'opening';

interface DayTransitionOverlayProps {
  phase: TransitionPhase;
  subtitle: string;
  loadingLabel?: string;
}

/**
 * 3-step GPU-accelerated Sliding-Door Loading Transition between days:
 * 1. Doors Close (~350ms): Stylized Egyptian shop shutters with cart awning stripes slide shut.
 * 2. Loading Pause (~1000ms): Spinner + center logo + "جاري تجهيز اليوم X..." while scene resets cleanly.
 * 3. Doors Open (~450ms): Panels slide apart smoothly with pointer-events: none so gameplay taps never block.
 */
export const DayTransitionOverlay: React.FC<DayTransitionOverlayProps> = ({
  phase,
  subtitle,
  loadingLabel = 'جاري تجهيز اليوم...',
}) => {
  // Trigger initial CSS slide-in transition via micro timer (never stalled by WebGL rAF)
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setEntered(true);
    }, 16);
    return () => window.clearTimeout(id);
  }, []);

  const doorsClosed = phase === 'loading' || (phase === 'closing' && entered);
  const showCenterCard = phase === 'loading' || (phase === 'closing' && entered);
  const progressPct = phase === 'opening' ? 100 : phase === 'loading' ? 94 : 24;
  const doorDurationMs = phase === 'opening' ? 450 : 350;

  return (
    <div
      dir="rtl"
      data-day-transition={phase}
      className={`absolute inset-0 z-[55] overflow-hidden select-none ${
        phase === 'opening' ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* LEFT SLIDING SHUTTER DOOR */}
      <div
        className="absolute inset-y-0 left-0 w-1/2 border-r-[3px] border-[#f5b82e] shadow-[8px_0_30px_rgba(0,0,0,0.7)] transition-transform ease-in-out will-change-transform overflow-hidden"
        style={{
          transitionDuration: `${doorDurationMs}ms`,
          transform: doorsClosed ? 'translateX(0%)' : 'translateX(-105%)',
          background:
            'linear-gradient(135deg, #281109 0%, #4d1e0e 50%, #7c1f16 100%)',
        }}
      >
        {/* Top Egyptian Cart Awning Stripes */}
        <div
          className="absolute top-0 inset-x-0 h-5 border-b-2 border-[#f5b82e]/70"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #b91c1c 0px, #b91c1c 18px, #fef3c7 18px, #fef3c7 36px)',
          }}
        />
        {/* Corrugated Shop Shutter Slats */}
        <div
          className="absolute inset-0 opacity-22"
          style={{
            backgroundImage:
              'repeating-linear-gradient(180deg, rgba(245,184,46,0.3) 0px, rgba(245,184,46,0.3) 2px, transparent 2px, transparent 20px)',
          }}
        />
        <div className="absolute inset-y-6 right-2 w-[3px] rounded-full bg-[#ffd966]/55" />
      </div>

      {/* RIGHT SLIDING SHUTTER DOOR */}
      <div
        className="absolute inset-y-0 right-0 w-1/2 border-l-[3px] border-[#f5b82e] shadow-[-8px_0_30px_rgba(0,0,0,0.7)] transition-transform ease-in-out will-change-transform overflow-hidden"
        style={{
          transitionDuration: `${doorDurationMs}ms`,
          transform: doorsClosed ? 'translateX(0%)' : 'translateX(105%)',
          background:
            'linear-gradient(225deg, #281109 0%, #4d1e0e 50%, #7c1f16 100%)',
        }}
      >
        {/* Top Egyptian Cart Awning Stripes */}
        <div
          className="absolute top-0 inset-x-0 h-5 border-b-2 border-[#f5b82e]/70"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #b91c1c 0px, #b91c1c 18px, #fef3c7 18px, #fef3c7 36px)',
          }}
        />
        {/* Corrugated Shop Shutter Slats */}
        <div
          className="absolute inset-0 opacity-22"
          style={{
            backgroundImage:
              'repeating-linear-gradient(180deg, rgba(245,184,46,0.3) 0px, rgba(245,184,46,0.3) 2px, transparent 2px, transparent 20px)',
          }}
        />
        <div className="absolute inset-y-6 left-2 w-[3px] rounded-full bg-[#ffd966]/55" />
      </div>

      {/* CENTER LOGO + SPINNER LOADER MEETING AT THE DOOR SEAM */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center px-6 transition-all duration-300 ${
          phase === 'opening'
            ? 'opacity-0 scale-95'
            : showCenterCard
              ? 'opacity-100 scale-100'
              : 'opacity-0 scale-95'
        }`}
      >
        <div
          className="flex flex-col items-center gap-3.5 px-7 py-6 rounded-3xl border-[3px] border-[#f5b82e] shadow-[0_22px_54px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,244,204,0.3)] max-w-[306px] w-full"
          style={{
            background: 'linear-gradient(180deg, #3c190d 0%, #200d06 100%)',
          }}
        >
          {/* Logo Emblem */}
          <div className="relative flex items-center justify-center">
            <div className="w-20 h-20 rounded-[22px] overflow-hidden border-[3px] border-[#ffd966] shadow-[0_0_28px_rgba(245,184,46,0.55)] bg-[#a8241d]">
              <img
                src="/app-icon.png"
                alt="ملك الكبدة"
                className="w-full h-full object-cover"
                draggable={false}
              />
            </div>
            <span className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#ea580c] border-2 border-[#fef08a] flex items-center justify-center shadow-lg">
              <Flame className="w-4 h-4 text-[#fef08a] fill-[#fef08a]" />
            </span>
          </div>

          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#5a2510] border border-[#f5b82e]/50 text-[11px] font-black text-[#ffd966]">
              {subtitle}
            </div>
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="w-4.5 h-4.5 text-[#ffd966] animate-spin shrink-0" />
              <p
                data-transition-text="true"
                className="text-lg font-black text-[#fff7e6] tracking-tight"
                style={{ fontFamily: "'Cairo', sans-serif" }}
              >
                {loadingLabel}
              </p>
            </div>
          </div>

          {/* Smooth Heated Griddle Progress Bar */}
          <div className="w-full h-2.5 rounded-full bg-[#160904] border border-[#f5b82e]/45 overflow-hidden p-[1px]">
            <div
              className="h-full rounded-full transition-[width] ease-out"
              style={{
                width: `${progressPct}%`,
                transitionDuration: phase === 'loading' ? '920ms' : '280ms',
                background: 'linear-gradient(90deg, #ea580c 0%, #f5b82e 55%, #fef08a 100%)',
                boxShadow: '0 0 12px rgba(245,184,46,0.8)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
