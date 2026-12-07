import React from 'react';
import { Check, Trophy, X } from 'lucide-react';
import { ACHIEVEMENTS, isAchievementCompleted } from '../game/achievements';
import { PlayerProgress } from '../game/types';
import { CoinIcon } from './FoodIcons';

interface AchievementsModalProps {
  progress: PlayerProgress;
  onClaim: (achievementId: string) => void;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  progress,
  onClaim,
  onClose,
}) => {
  const claimedCount = progress.claimedAchievements.length;

  return (
    <div
      dir="rtl"
      data-achievements-modal="true"
      data-modal-root="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-0 z-40 flex items-center justify-center px-3 sm:px-4"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingBottom: 'var(--safe-bottom)',
        backgroundColor: 'rgba(14, 7, 3, 0.86)',
      }}
    >
      <div
        className="animate-modal-pop w-full max-w-[380px] sm:max-w-[680px] landscape:max-w-[720px] [[data-rotated-90='true']_&]:max-w-[700px] max-h-[90%] flex flex-col rounded-3xl border-[3px] border-[#f5b82e] shadow-[inset_0_1px_0_rgba(255,244,204,0.24),0_22px_52px_rgba(0,0,0,0.82)] overflow-hidden"
        style={{ background: 'linear-gradient(180deg, #311a0f 0%, #1c0e07 100%)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#f5b82e]/30 bg-[#3d2012] shrink-0">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#ffd966]" />
            <div>
              <h2
                className="text-lg font-black text-[#fff5df] leading-tight"
                style={{ fontFamily: "'Cairo', sans-serif" }}
              >
                الإنجازات والجوائز
              </h2>
              <p className="text-[11px] font-bold text-[#d4a872] tabular-nums">
                مكتمل {claimedCount} / {ACHIEVEMENTS.length}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإنجازات"
            className="w-9 h-9 rounded-xl bg-[#4d2717] border border-[#f5b82e]/55 flex items-center justify-center text-[#fff5df] cursor-pointer active:scale-95 transition-transform"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Milestones List */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 kebda-scroll"
          style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 landscape:grid-cols-2 gap-2.5">
          {ACHIEVEMENTS.map((ach) => {
            const current = Math.min(ach.target, ach.getCurrent(progress));
            const completed = isAchievementCompleted(ach, progress);
            const claimed = progress.claimedAchievements.includes(ach.id);
            const pct = Math.min(100, Math.round((current / Math.max(1, ach.target)) * 100));

            return (
              <div
                key={ach.id}
                data-achievement-item={ach.id}
                className={`rounded-2xl p-3 border-2 flex items-center gap-2.5 ${
                  claimed
                    ? 'bg-[#2a3b27]/50 border-[#4ade80]/55'
                    : completed
                      ? 'bg-[#452812] border-[#fde047] shadow-[0_0_14px_rgba(250,204,21,0.28)]'
                      : 'bg-[#27150d] border-[#593a29]/70'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-[#1a0d07] border border-[#f5b82e]/35 flex items-center justify-center text-2xl shrink-0">
                  {ach.icon}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black text-[#fff5df] truncate">{ach.title}</h3>
                    <span className="text-[10px] font-black text-[#ffd966] tabular-nums shrink-0">
                      {current}/{ach.target}
                    </span>
                  </div>
                  <p className="text-[10.5px] font-semibold text-[#e6c8a0] leading-snug">
                    {ach.description}
                  </p>
                  <div className="w-full h-1.5 rounded-full bg-[#3b2013] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${pct}%`,
                        background: claimed || completed
                          ? 'linear-gradient(90deg, #16a34a 0%, #4ade80 100%)'
                          : 'linear-gradient(90deg, #d97706 0%, #fcd34d 100%)',
                      }}
                    />
                  </div>
                </div>

                <div className="shrink-0">
                  {claimed ? (
                    <div className="px-2.5 py-1.5 rounded-xl bg-[#166534] border border-[#4ade80] text-[#dcfce7] text-[11px] font-black flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>تم</span>
                    </div>
                  ) : completed ? (
                    <button
                      type="button"
                      data-claim-achievement={ach.id}
                      onClick={() => onClaim(ach.id)}
                      className="px-2.5 py-2 rounded-xl bg-[#f5b82e] border-2 border-[#fff3c4] text-[#351406] text-[11px] font-black flex items-center gap-1 shadow cursor-pointer active:scale-95 transition-transform animate-pulse"
                    >
                      <CoinIcon size={13} />
                      <span>+{ach.reward}</span>
                    </button>
                  ) : (
                    <div className="px-2 py-1.5 rounded-xl bg-[#1e0f08] border border-[#f5b82e]/30 text-[#d4a872] text-[11px] font-bold flex items-center gap-1 tabular-nums">
                      <CoinIcon size={13} />
                      <span>+{ach.reward}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
};
