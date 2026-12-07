import React from 'react';
import { Flame } from 'lucide-react';

interface BootLoadingOverlayProps {
  progress: number;
  fading: boolean;
}

function getLoadingStageLabel(progress: number): string {
  if (progress < 36) return 'جاري تحميل ملفات اللعبة... 🛒';
  if (progress < 72) return 'جاري تحميل ملفات اللعبة... 🔥';
  if (progress < 95) return 'بنرص العيش والطحينة وبنشغّل الراديو... 📻';
  return 'كل حاجة جاهزة.. أهلاً يا معلم! ✨';
}

/**
 * Initial Cairo-themed loading splash shown on app startup while 3D main-menu
 * assets (Egyptian street, Tuk-Tuk, Fino bread, SFX & voice blips) preload smoothly.
 */
export const BootLoadingOverlay: React.FC<BootLoadingOverlayProps> = ({ progress, fading }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      dir="rtl"
      data-boot-loading={fading ? 'fading' : 'loading'}
      className={`absolute inset-0 z-[60] flex flex-col items-center justify-between px-6 py-10 select-none transition-all duration-400 ease-out ${
        fading ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100 pointer-events-auto'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 34%, #572310 0%, #2a1008 56%, #140703 100%)',
      }}
    >
      {/* Subtle golden Cairo stripe pattern */}
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage:
            'repeating-linear-gradient(135deg, rgba(245,184,46,0.22) 0px, rgba(245,184,46,0.22) 2px, transparent 2px, transparent 24px)',
        }}
      />

      {/* Top badge */}
      <div className="relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#3a160a]/90 border border-[#f5b82e]/50 text-[11px] font-black text-[#ffd966] shadow-md">
        <span>🇪🇬</span>
        <span>شوارع القاهرة • عربية الكبدة</span>
      </div>

      {/* Center Emblem + Brand Title */}
      <div className="relative z-10 flex flex-col items-center gap-5 w-full max-w-[300px]">
        <div className="relative flex items-center justify-center">
          <div className="w-24 h-24 rounded-[26px] overflow-hidden border-[3.5px] border-[#ffd966] shadow-[0_0_34px_rgba(245,184,46,0.52)] bg-[#a8241d]">
            <img
              src="./app-icon.png"
              alt="عربية الكبدة - ملك الكبدة"
              className="w-full h-full object-cover"
              draggable={false}
            />
          </div>
          <span className="absolute -bottom-2 -right-2 w-9 h-9 rounded-full bg-[#ea580c] border-2 border-[#fef08a] flex items-center justify-center shadow-lg animate-bounce">
            <Flame className="w-4.5 h-4.5 text-[#fef08a] fill-[#fef08a]" />
          </span>
        </div>

        <div className="text-center space-y-1">
          <h1
            className="text-3xl font-black text-[#fff7e6] tracking-tight drop-shadow-[0_3px_10px_rgba(0,0,0,0.65)]"
            style={{ fontFamily: "'Cairo', sans-serif" }}
          >
            عربية الكبدة
          </h1>
          <p className="text-xs font-extrabold text-[#f5b82e] tracking-wide">
            KEBDA MASTER • ملك الكبدة
          </p>
        </div>

        {/* Loading Card + Progress Bar */}
        <div
          className="w-full rounded-2xl border-2 border-[#f5b82e]/55 px-4 py-4 shadow-[0_16px_38px_rgba(0,0,0,0.6)] space-y-2.5"
          style={{
            background: 'linear-gradient(180deg, rgba(58,23,11,0.92) 0%, rgba(28,11,5,0.95) 100%)',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="text-[#fff4dc] truncate">{getLoadingStageLabel(clamped)}</span>
            <span
              data-boot-progress={clamped}
              className="text-[#ffd966] font-black tabular-nums shrink-0"
            >
              {clamped}%
            </span>
          </div>

          <div className="w-full h-3 rounded-full bg-[#160904] border border-[#f5b82e]/45 overflow-hidden p-[1.5px]">
            <div
              className="h-full rounded-full transition-[width] duration-150 ease-out"
              style={{
                width: `${clamped}%`,
                background: 'linear-gradient(90deg, #ea580c 0%, #f5b82e 55%, #fef08a 100%)',
                boxShadow: '0 0 12px rgba(245,184,46,0.75)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Bottom Chef Tip */}
      <div className="relative z-10 text-center max-w-[290px]">
        <p className="text-[11px] font-bold text-[#f3d2a4]/85 leading-relaxed">
          نصيحة المعلم: ابدأ بهدوء في اليوم الأول، ومن اليوم التاني استعد لطوابير الحتة! 🔥
        </p>
      </div>
    </div>
  );
};
