import React from 'react';
import { Home, Play, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
import { MAX_DAYS } from '../game/storage';
import { DaySummary, GamePhase } from '../game/types';
import { EndlessRankCard } from './EndlessRankCard';
import { CoinIcon, StarIcon } from './FoodIcons';

interface StatusModalProps {
  phase: GamePhase;
  day: number;
  endlessMode?: boolean;
  cartName: string;
  endlessHighScore: number;
  dayEarnings: number;
  targetEarnings: number;
  servedCount: number;
  muted: boolean;
  summary: DaySummary | null;
  totalMoney: number;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onResume: () => void;
  onEndEndlessShift?: () => void;
  onNextOrRetryDay: () => void;
  onOpenShop: () => void;
  onReturnTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  phase,
  day,
  endlessMode = false,
  cartName,
  endlessHighScore,
  dayEarnings,
  targetEarnings,
  servedCount,
  muted,
  summary,
  totalMoney,
  onToggleMute,
  onOpenSettings,
  onResume,
  onEndEndlessShift,
  onNextOrRetryDay,
  onOpenShop,
  onReturnTitle,
}) => {
  if (phase !== 'paused' && phase !== 'day_end') return null;

  if (phase === 'paused') {
    const pct = Math.min(100, Math.round((dayEarnings / Math.max(1, targetEarnings)) * 100));
    return (
      <div
        data-modal-root="true"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute inset-0 z-30 flex items-center justify-center px-4"
        style={{
          paddingTop: 'var(--safe-top)',
          paddingBottom: 'var(--safe-bottom)',
          backgroundColor: 'rgba(14, 7, 3, 0.82)',
        }}
      >
        <div
          className="animate-modal-pop w-full max-w-[340px] max-h-[90%] overflow-y-auto overscroll-contain kebda-scroll rounded-3xl border-[3px] border-[#f5b82e] p-5 flex flex-col items-center gap-3.5 shadow-[inset_0_1px_0_rgba(255,244,204,0.24),0_22px_48px_rgba(0,0,0,0.75)]"
          style={{
            background: 'linear-gradient(180deg, #361d11 0%, #1f1008 100%)',
            touchAction: 'pan-y',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          <div className="text-center">
            <div className="text-xs font-extrabold text-[#f7c873] tabular-nums">
              {endlessMode ? 'الشيفت المفتوح 🔥' : `اليوم ${day} / ${MAX_DAYS}`}
            </div>
            <h2
              className="text-2xl font-black text-[#fff7e6] mt-0.5"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              اللعبة متوقفة
            </h2>
          </div>

          {/* Live Shift Mini-Summary */}
          <div className="w-full rounded-2xl bg-[#22120a] border border-[#f5b82e]/35 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <div className="flex flex-col gap-0.5">
              <span className="font-bold text-[#d4a872]">
                {endlessMode ? 'أرباح الشيفت' : 'إيراد اليوم'}
              </span>
              <div className="flex items-center gap-1 font-black text-[#ffd966] tabular-nums">
                <CoinIcon size={14} />
                <span>{dayEarnings}</span>
                {!endlessMode && <span className="text-[#c59a69]">/ {targetEarnings} ج.م</span>}
              </div>
            </div>
            <div className="h-7 w-[1px] bg-[#f5b82e]/25" />
            <div className="flex flex-col items-end gap-0.5">
              <span className="font-bold text-[#d4a872]">الطلبات</span>
              <span className="font-black text-[#fff7e6] tabular-nums">
                {endlessMode ? servedCount : `${servedCount} (${pct}%)`}
              </span>
            </div>
          </div>

          {endlessMode && (
            <p className="text-[11px] font-bold text-[#e6c8a0] text-center leading-relaxed -mt-1">
              الشيفت المفتوح بيخلص لما الـ 3 قلوب ❤️ تخلص، أو لما تدوس إنهاء الشيفت وتحفظ أرباحك.
            </p>
          )}

          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-2xl font-black text-lg text-[#351406] border-2 border-[#fff3c4] shadow-[inset_0_2px_0_rgba(255,255,255,0.5),0_5px_0_#9a5b08] flex items-center justify-center gap-2 cursor-pointer active:translate-y-0.5 transition-transform"
            style={{ background: 'linear-gradient(180deg, #ffe066 0%, #f09c1a 100%)' }}
          >
            <Play className="w-5 h-5 fill-current" />
            <span>كمل الشغل</span>
          </button>

          {endlessMode && onEndEndlessShift && (
            <button
              type="button"
              data-end-endless="true"
              onClick={onEndEndlessShift}
              className="w-full py-2.5 rounded-2xl font-black text-sm text-[#f0fdf4] bg-[#15803d] hover:bg-[#16a34a] border-2 border-[#86efac] shadow-[0_4px_12px_rgba(22,163,74,0.4)] flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <span>إنهاء الشيفت وحفظ الأرباح 🏁</span>
            </button>
          )}

          <div className="w-full grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onNextOrRetryDay}
              className="py-2.5 px-2 rounded-2xl font-extrabold text-sm text-[#fff5df] bg-[#4a2615] border border-[#f5b82e]/65 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <RotateCcw className="w-4 h-4 text-[#ffd966]" />
              <span>{endlessMode ? 'شيفت جديد' : 'إعادة اليوم'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="py-2.5 px-2 rounded-2xl font-extrabold text-sm text-[#fff5df] bg-[#4a2615] border border-[#f5b82e]/65 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              {muted ? (
                <>
                  <VolumeX className="w-4 h-4 text-[#fca5a5]" />
                  <span>الصوت مقفول</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-[#ffd966]" />
                  <span>الصوت شغال</span>
                </>
              )}
            </button>
          </div>

          <div className="w-full grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-pause-settings="true"
              onClick={onOpenSettings}
              className="py-2.5 px-2 rounded-2xl font-extrabold text-sm text-[#fff5df] bg-[#4a2615] border border-[#f5b82e]/65 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <Settings className="w-4 h-4 text-[#ffd966]" />
              <span>الإعدادات</span>
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className="py-2.5 px-2 rounded-2xl font-extrabold text-sm text-[#e6c8a0] bg-[#2a160c] border border-[#f5b82e]/35 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <Home className="w-4 h-4" />
              <span>الرئيسية</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // End-of-Day Summary Modal with 0..3 Star Rating (or Endless Rank Card / Instant Reputation Fail)
  if (!summary) return null;

  if (summary.isEndless) {
    return (
      <EndlessRankCard
        cartName={cartName}
        summary={summary}
        highScore={endlessHighScore}
        totalMoney={totalMoney}
        onRetryEndless={onNextOrRetryDay}
        onOpenShop={onOpenShop}
        onReturnTitle={onReturnTitle}
      />
    );
  }

  const isReputationFail = Boolean(summary.failedByReputation);
  const pct = Math.round((summary.dayEarnings / Math.max(1, summary.targetEarnings)) * 100);
  const barPct = Math.min(100, pct);
  const totalTips = summary.tipsEarned ?? summary.waiterTips ?? 0;

  const headerText = isReputationFail
    ? 'سمعة المحل باظت! ❌'
    : summary.passed
      ? `عاش يا معلم! خلصت اليوم ${summary.day} 🎉`
      : 'اليوم خلص! حاول تاني 😅';

  const starSubtitle = isReputationFail
    ? `خسرت كل قلوب السمعة — اليوم ${summary.day}`
    : summary.stars === 3
      ? 'أداء أسطوري! 3 نجوم كاملة (160%+)'
      : summary.stars === 2
        ? 'شغل عالي يا معلم! نجمتين (130%+)'
        : summary.stars === 1
          ? 'حققت التارجت! نجمة واحدة (100%+)'
          : `لسه ناقصك ${Math.max(0, summary.targetEarnings - summary.dayEarnings)} ج.م عشان تعدّي اليوم`;

  return (
    <div
      dir="rtl"
      data-modal-root="true"
      data-day-end-modal={isReputationFail ? 'reputation_fail' : summary.passed ? 'passed' : 'failed'}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-0 z-40 flex items-center justify-center px-4 backdrop-blur-sm"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingBottom: 'var(--safe-bottom)',
        backgroundColor: isReputationFail ? 'rgba(30, 5, 5, 0.84)' : 'rgba(12, 6, 2, 0.80)',
      }}
    >
      <div
        className={`animate-modal-pop w-full max-w-[366px] max-h-[90%] overflow-y-auto overscroll-contain kebda-scroll rounded-3xl border-[3px] p-4 sm:p-5 flex flex-col items-center gap-3 shadow-[inset_0_1px_0_rgba(255,244,204,0.26),0_24px_60px_rgba(0,0,0,0.82)] ${
          isReputationFail ? 'border-[#ef4444]' : 'border-[#f5b82e]'
        }`}
        style={{
          background: isReputationFail
            ? 'linear-gradient(180deg, #451212 0%, #1f0808 100%)'
            : 'linear-gradient(180deg, #3b1e10 0%, #1d0e07 100%)',
          touchAction: 'pan-y',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {/* Header */}
        <div className="text-center space-y-1">
          <div
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black tabular-nums border ${
              isReputationFail
                ? 'bg-[#5c1616]/80 border-[#ef4444]/50 text-[#fecaca]'
                : 'bg-[#2a1308] border-[#f5b82e]/45 text-[#ffd966]'
            }`}
          >
            <span>اليوم {summary.day} / {MAX_DAYS}</span>
          </div>
          <h2
            className="text-[20px] leading-snug font-black text-[#fff7e6]"
            style={{ fontFamily: "'Cairo', sans-serif" }}
          >
            {headerText}
          </h2>
          <p
            className={`text-[11.5px] font-bold ${
              isReputationFail ? 'text-[#fecaca]/90' : 'text-[#f3d2a4]'
            }`}
          >
            {starSubtitle}
          </p>
        </div>

        {/* Animated Sequential 1–3 Golden Star Rating OR 3 Broken Hearts */}
        {isReputationFail ? (
          <div className="flex items-center justify-center gap-3 py-1">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="w-12 h-12 rounded-2xl bg-[#2a0a0a] border-2 border-[#ef4444]/60 flex items-center justify-center text-2xl opacity-90"
              >
                💔
              </div>
            ))}
          </div>
        ) : (
          <div
            data-star-rating={summary.stars}
            className="flex items-center justify-center gap-3.5 py-1.5"
          >
            {[1, 2, 3].map((n) => {
              const earned = summary.stars >= n;
              return (
                <div
                  key={n}
                  className={`animate-star-pop ${n === 2 ? '-mt-3' : ''} ${
                    earned ? 'drop-shadow-[0_0_14px_rgba(245,184,46,0.75)]' : 'opacity-45'
                  }`}
                  style={{ animationDelay: `${140 + (n - 1) * 180}ms` }}
                >
                  <StarIcon filled={earned} size={n === 2 ? 56 : 46} />
                </div>
              );
            })}
          </div>
        )}

        {/* Clean Stats Summary Card */}
        <div
          className={`w-full rounded-2xl bg-[#22120a] border p-3.5 space-y-2.5 ${
            isReputationFail ? 'border-[#ef4444]/40' : 'border-[#f5b82e]/45'
          }`}
        >
          {/* Total Cash Earned + Target Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#e6c8a0]">إجمالي الفلوس</span>
              <div className="flex items-center gap-1 font-black text-[#ffd966] tabular-nums">
                <CoinIcon size={15} />
                <span className="text-sm">{summary.dayEarnings}</span>
                <span className="text-[11px] text-[#d4a872]">
                  / {summary.targetEarnings} ج.م ({pct}%)
                </span>
              </div>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#3b2013] overflow-hidden p-[1px]">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-out"
                style={{
                  width: `${barPct}%`,
                  background: summary.passed
                    ? 'linear-gradient(90deg, #16a34a 0%, #4ade80 100%)'
                    : 'linear-gradient(90deg, #dc2626 0%, #f59e0b 100%)',
                }}
              />
            </div>
          </div>

          {/* 2-Column Highlights: Tips / Best Combo & Orders Served */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <div className="rounded-xl bg-[#2c170d] border border-[#f5b82e]/25 px-2.5 py-2 text-center">
              <div className="text-[10px] font-bold text-[#d4a872]">البقشيش / أعلى كومبو</div>
              <div className="mt-0.5 text-xs font-black text-[#86efac] tabular-nums">
                +{totalTips} ج.م • x{Math.max(1, summary.bestCombo)} 🔥
              </div>
            </div>

            <div className="rounded-xl bg-[#2c170d] border border-[#f5b82e]/25 px-2.5 py-2 text-center">
              <div className="text-[10px] font-bold text-[#d4a872]">الأوردرات المكتملة</div>
              <div className="mt-0.5 text-xs font-black text-[#fff5df] tabular-nums">
                {summary.servedCount} ({summary.perfectCount} ممتاز)
              </div>
            </div>
          </div>

          {/* Current Balance */}
          <div className="pt-2 border-t border-[#f5b82e]/25 flex items-center justify-between text-xs">
            <span className="font-bold text-[#f7c873]">الرصيد الحالي</span>
            <span className="font-black text-[#ffd966] text-sm tabular-nums">
              {totalMoney.toLocaleString('en-US')} ج.م
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="w-full flex flex-col gap-2.5">
          <button
            type="button"
            data-next-day="true"
            onClick={onNextOrRetryDay}
            className="w-full py-3 rounded-2xl font-black text-lg text-[#351406] border-2 border-[#fff3c4] shadow-[inset_0_2px_0_rgba(255,255,255,0.55),0_5px_0_#9a5b08] cursor-pointer active:translate-y-0.5 transition-transform"
            style={{
              background: 'linear-gradient(180deg, #ffe066 0%, #f09c1a 100%)',
              fontFamily: "'Cairo', sans-serif",
            }}
          >
            {summary.passed && summary.day < MAX_DAYS ? 'اليوم التالي ➡️' : 'إعادة اليوم 🔄'}
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenShop}
              className="py-2.5 rounded-2xl font-extrabold text-sm text-[#fff5df] bg-[#4a2615] border border-[#f5b82e]/70 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <span>المتجر 🛒</span>
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className="py-2.5 rounded-2xl font-extrabold text-sm text-[#e6c8a0] bg-[#2a160c] border border-[#f5b82e]/35 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <span>القائمة 🏠</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
