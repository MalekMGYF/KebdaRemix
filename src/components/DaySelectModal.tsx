import React, { useEffect, useRef } from 'react';
import { CalendarDays, Lock, X } from 'lucide-react';
import { getTotalEarnedStars, MAX_TOTAL_STARS } from '../game/rules';
import { MAX_DAYS } from '../game/storage';
import { PlayerProgress } from '../game/types';
import { StarIcon } from './FoodIcons';

interface DaySelectModalProps {
  progress: PlayerProgress;
  onSelectDay: (day: number) => void;
  onClose: () => void;
}

const ALL_DAYS = Array.from({ length: MAX_DAYS }, (_, idx) => idx + 1);

export const DaySelectModal: React.FC<DaySelectModalProps> = ({
  progress,
  onSelectDay,
  onClose,
}) => {
  const currentCardRef = useRef<HTMLButtonElement | null>(null);
  const totalStars = getTotalEarnedStars(progress);
  const highestUnlocked = progress.highestUnlockedDay;

  useEffect(() => {
    currentCardRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, []);

  return (
    <div
      dir="rtl"
      data-day-select-modal="true"
      data-modal-root="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-0 z-40 flex items-center justify-center px-3 sm:px-4"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingBottom: 'var(--safe-bottom)',
        backgroundColor: 'rgba(14, 7, 3, 0.85)',
      }}
    >
      <div
        className="animate-modal-pop w-full max-w-[380px] sm:max-w-[640px] landscape:max-w-[680px] [[data-rotated-90='true']_&]:max-w-[660px] max-h-[90%] flex flex-col rounded-3xl border-[3px] border-[#f5b82e] shadow-[inset_0_1px_0_rgba(255,244,204,0.22),0_22px_52px_rgba(0,0,0,0.78)] overflow-hidden"
        style={{ background: 'linear-gradient(180deg, #311a0f 0%, #1c0e07 100%)' }}
      >
        {/* Header: Title + Total Stars (X / 300) + Close */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#f5b82e]/30 bg-[#3d2012] shrink-0">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-[#ffd966]" />
            <h2
              className="text-lg font-black text-[#fff5df]"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              خريطة الأيام
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div
              data-total-stars={`${totalStars}/${MAX_TOTAL_STARS}`}
              className="flex items-center gap-1 bg-[#1e0f08] border border-[#f5b82e]/65 rounded-xl px-2.5 py-1"
            >
              <StarIcon filled size={16} />
              <span dir="ltr" className="text-xs font-black text-[#ffd966] tabular-nums">
                {totalStars} / {MAX_TOTAL_STARS}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق خريطة الأيام"
              className="w-9 h-9 rounded-xl bg-[#4d2717] border border-[#f5b82e]/55 flex items-center justify-center text-[#fff5df] cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable 100-Day Grid (4 columns portrait, 6 columns landscape/tablet) */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 kebda-scroll"
          style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
        >
          <div className="grid grid-cols-4 sm:grid-cols-6 landscape:grid-cols-6 gap-2" data-days-grid="true">
            {ALL_DAYS.map((day) => {
              const earnedStars = progress.dayStars[day] ?? 0;
              const isLocked = day > highestUnlocked;
              const isCurrent = day === highestUnlocked;
              const isCompleted = !isLocked && !isCurrent && earnedStars > 0;
              const stateTag = isLocked ? 'locked' : isCurrent ? 'current' : 'completed';

              if (isLocked) {
                return (
                  <button
                    key={day}
                    type="button"
                    disabled
                    aria-label={`اليوم ${day} مقفول`}
                    data-day-card={day}
                    data-day-state={stateTag}
                    className="relative flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-2xl bg-[#1a0e08]/90 border border-[#4a2d1d]/60 opacity-60 cursor-not-allowed"
                  >
                    <span className="text-sm font-black text-[#8f7159] tabular-nums leading-none">
                      {day}
                    </span>
                    <Lock className="w-3.5 h-3.5 text-[#7d604a]" />
                  </button>
                );
              }

              if (isCurrent) {
                return (
                  <button
                    key={day}
                    ref={currentCardRef}
                    type="button"
                    aria-label={`ابدأ اليوم ${day}`}
                    data-day-card={day}
                    data-day-state={stateTag}
                    onClick={() => onSelectDay(day)}
                    className="relative flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-2xl border-[2.5px] border-[#fef08a] shadow-[0_0_16px_rgba(250,204,21,0.65)] cursor-pointer active:scale-95 transition-transform"
                    style={{
                      background: 'linear-gradient(180deg, #b85d19 0%, #6e2f0a 100%)',
                    }}
                  >
                    <span className="absolute -top-1.5 px-1.5 py-[1px] rounded-md bg-[#fde047] text-[#351406] text-[9px] font-black leading-tight shadow animate-pulse">
                      الحالي
                    </span>
                    <span className="text-base font-black text-[#fffbeb] tabular-nums leading-none mt-0.5">
                      {day}
                    </span>
                    <div className="flex items-center justify-center gap-0.5">
                      {[1, 2, 3].map((n) => (
                        <StarIcon key={n} filled={earnedStars >= n} size={13} />
                      ))}
                    </div>
                  </button>
                );
              }

              // Completed (or unlocked earlier) day — warm bright card with exact saved star rating
              return (
                <button
                  key={day}
                  type="button"
                  aria-label={`إعادة اليوم ${day} (${earnedStars} نجوم)`}
                  data-day-card={day}
                  data-day-state={isCompleted ? 'completed' : 'unlocked'}
                  onClick={() => onSelectDay(day)}
                  className="relative flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-2xl border-2 border-[#f5b82e]/80 shadow-[0_4px_10px_rgba(0,0,0,0.35)] cursor-pointer active:scale-95 transition-transform"
                  style={{
                    background: 'linear-gradient(180deg, #5c2e14 0%, #3b1c0b 100%)',
                  }}
                >
                  <span className="text-base font-black text-[#fff5df] tabular-nums leading-none">
                    {day}
                  </span>
                  <div className="flex items-center justify-center gap-0.5">
                    {[1, 2, 3].map((n) => (
                      <StarIcon key={n} filled={earnedStars >= n} size={13} />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Subtle Footer Guidance */}
        <div className="px-4 py-2 border-t border-[#f5b82e]/20 bg-[#23120a] text-center shrink-0">
          <p className="text-[11px] font-bold text-[#e6c8a0]">
            دوس على أي يوم مفتوح للعب أو الإعادة وجمع فلوس ونجوم أكتر
          </p>
        </div>
      </div>
    </div>
  );
};
