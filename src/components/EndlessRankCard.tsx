import React, { useState } from 'react';
import { Camera, Check, Crown, Flame, Home, RotateCcw, Store } from 'lucide-react';
import { getEgyptianStreetRank } from '../game/achievements';
import { DaySummary } from '../game/types';
import { CoinIcon } from './FoodIcons';

interface EndlessRankCardProps {
  cartName: string;
  summary: DaySummary;
  highScore: number;
  totalMoney: number;
  onRetryEndless: () => void;
  onOpenShop: () => void;
  onReturnTitle: () => void;
}

export const EndlessRankCard: React.FC<EndlessRankCardProps> = ({
  cartName,
  summary,
  highScore,
  totalMoney,
  onRetryEndless,
  onOpenShop,
  onReturnTitle,
}) => {
  const [savedNotice, setSavedNotice] = useState(false);

  const sandwiches = summary.sandwichesServed ?? summary.servedCount;
  const rank = getEgyptianStreetRank(sandwiches);
  const isNewRecord = sandwiches >= highScore && sandwiches > 0;

  const handleDownloadScoreCard = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 960;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Rich Cairo evening gradient background
      const bg = ctx.createLinearGradient(0, 0, 0, 960);
      bg.addColorStop(0, '#3a1b0e');
      bg.addColorStop(0.5, '#200f08');
      bg.addColorStop(1, '#120704');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 720, 960);

      // Ornate gold double frame
      ctx.strokeStyle = '#f5b82e';
      ctx.lineWidth = 10;
      ctx.strokeRect(24, 24, 672, 912);
      ctx.strokeStyle = 'rgba(255, 224, 130, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(40, 40, 640, 880);

      ctx.textAlign = 'center';
      ctx.direction = 'rtl';

      // Header tag
      ctx.fillStyle = '#fde047';
      ctx.font = '900 28px Cairo, sans-serif';
      ctx.fillText('🔥 كارت نتيجة الشيفت المفتوح 🔥', 360, 110);

      // Custom Cart Name signboard
      ctx.fillStyle = '#871a14';
      ctx.fillRect(100, 145, 520, 96);
      ctx.strokeStyle = '#f5b82e';
      ctx.lineWidth = 5;
      ctx.strokeRect(100, 145, 520, 96);

      ctx.fillStyle = '#fff8e7';
      ctx.font = '900 44px Cairo, sans-serif';
      ctx.fillText(cartName || 'كبدة المعلم', 360, 208);

      // Rank Emblem
      ctx.fillStyle = rank.accentHex;
      ctx.font = '900 52px Cairo, sans-serif';
      ctx.fillText(rank.title, 360, 326);

      if (isNewRecord) {
        ctx.fillStyle = '#22c55e';
        ctx.font = '900 26px Cairo, sans-serif';
        ctx.fillText('★ رقم قياسي جديد! ★', 360, 372);
      }

      // Stats grid cards
      const stats = [
        { label: 'الساندوتشات المقدمة', value: `${sandwiches}` },
        { label: 'أرباح الشيفت', value: `${summary.dayEarnings.toLocaleString('en-US')} ج.م` },
        { label: 'أعلى كومبو', value: `x${summary.bestCombo}` },
        { label: 'الرقم القياسي', value: `${Math.max(highScore, sandwiches)} ساندوتش` },
      ];

      stats.forEach((st, idx) => {
        const y = 425 + idx * 102;
        ctx.fillStyle = 'rgba(54, 29, 17, 0.92)';
        ctx.fillRect(92, y, 536, 82);
        ctx.strokeStyle = 'rgba(245, 184, 46, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(92, y, 536, 82);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#e6c8a0';
        ctx.font = '700 26px Cairo, sans-serif';
        ctx.fillText(st.label, 595, y + 50);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffd966';
        ctx.font = '900 32px Cairo, sans-serif';
        ctx.fillText(st.value, 125, y + 52);
      });

      // Footer
      ctx.textAlign = 'center';
      ctx.fillStyle = '#d4a872';
      ctx.font = '800 24px Cairo, sans-serif';
      ctx.fillText('لعبة ملك الكبدة — KEBDA KING', 360, 888);

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `kebda-king-rank-${sandwiches}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2200);
    } catch {
      // ignore export errors in restricted environments
    }
  };

  return (
    <div
      dir="rtl"
      data-endless-rank-card="true"
      data-modal-root="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-0 z-30 flex items-center justify-center px-4"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingBottom: 'var(--safe-bottom)',
        backgroundColor: 'rgba(14, 7, 3, 0.88)',
      }}
    >
      <div
        className="animate-modal-pop w-full max-w-[360px] max-h-[90%] overflow-y-auto overscroll-contain kebda-scroll rounded-3xl border-[3px] border-[#f5b82e] p-5 flex flex-col items-center gap-3.5 shadow-[inset_0_1px_0_rgba(255,244,204,0.24),0_22px_52px_rgba(0,0,0,0.82)]"
        style={{
          background: 'linear-gradient(180deg, #3b1c0e 0%, #1a0b05 100%)',
          touchAction: 'pan-y',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {/* Top Tag + Cart Sign */}
        <div className="flex flex-col items-center gap-1.5 text-center w-full">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#7f1d1d] border border-[#fca5a5] text-[#fef2f2] text-[11px] font-black">
            <Flame className="w-3.5 h-3.5 text-[#fde047]" />
            <span>نهاية الشيفت المفتوح</span>
          </div>

          <div className="w-full py-2 px-3 rounded-2xl bg-[#871a14] border-2 border-[#f5b82e] shadow-md">
            <div
              className="text-lg font-black text-[#fff8e7] truncate"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              {cartName || 'كبدة المعلم'}
            </div>
          </div>
        </div>

        {/* Egyptian Street Rank Badge */}
        <div className="w-full rounded-2xl bg-[#24120a] border-2 border-[#f5b82e]/70 p-3 flex flex-col items-center gap-1 text-center">
          <span className="text-[11px] font-bold text-[#d4a872]">رتبتك في الشارع</span>
          <div
            className="text-2xl font-black tracking-tight"
            style={{ color: rank.accentHex, fontFamily: "'Cairo', sans-serif" }}
          >
            {rank.title}
          </div>
          {isNewRecord && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#166534] border border-[#4ade80] text-[#dcfce7] text-[10px] font-black">
              <Crown className="w-3 h-3 text-[#fde047]" />
              <span>رقم قياسي جديد!</span>
            </span>
          )}
        </div>

        {/* Score Breakdown */}
        <div className="w-full grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-[#22120a] border border-[#f5b82e]/35 p-2.5 text-center">
            <div className="text-[10px] font-bold text-[#d4a872]">الساندوتشات</div>
            <div className="text-xl font-black text-[#fff7e6] tabular-nums mt-0.5">{sandwiches}</div>
          </div>
          <div className="rounded-2xl bg-[#22120a] border border-[#f5b82e]/35 p-2.5 text-center">
            <div className="text-[10px] font-bold text-[#d4a872]">أرباح الشيفت</div>
            <div className="flex items-center justify-center gap-1 text-lg font-black text-[#ffd966] tabular-nums mt-0.5">
              <CoinIcon size={15} />
              <span>{summary.dayEarnings}</span>
            </div>
          </div>
          <div className="rounded-2xl bg-[#22120a] border border-[#f5b82e]/35 p-2.5 text-center">
            <div className="text-[10px] font-bold text-[#d4a872]">أعلى كومبو</div>
            <div className="text-lg font-black text-[#fb923c] tabular-nums mt-0.5">
              x{summary.bestCombo}
            </div>
          </div>
          <div className="rounded-2xl bg-[#22120a] border border-[#f5b82e]/35 p-2.5 text-center">
            <div className="text-[10px] font-bold text-[#d4a872]">أعلى رقم قياسي</div>
            <div className="text-lg font-black text-[#4ade80] tabular-nums mt-0.5">
              {Math.max(highScore, sandwiches)}
            </div>
          </div>
        </div>

        <div className="w-full px-3 py-2 rounded-xl bg-[#1a0d07] border border-[#f5b82e]/25 flex items-center justify-between text-xs">
          <span className="font-bold text-[#f7c873]">إجمالي رصيدك</span>
          <span className="font-black text-[#ffd966] tabular-nums">
            {totalMoney.toLocaleString('en-US')} ج.م
          </span>
        </div>

        {/* Save Shareable PNG Score Card */}
        <button
          type="button"
          data-save-score-card="true"
          onClick={handleDownloadScoreCard}
          className="w-full py-2.5 rounded-2xl font-black text-sm text-[#fff7ed] bg-[#0f766e] hover:bg-[#115e59] border-2 border-[#5eead4] shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform"
        >
          {savedNotice ? (
            <>
              <Check className="w-4 h-4 text-[#bbf7d0]" />
              <span>تم حفظ كارت النتيجة!</span>
            </>
          ) : (
            <>
              <Camera className="w-4 h-4" />
              <span>حفظ كارت النتيجة 📸</span>
            </>
          )}
        </button>

        {/* Retry / Shop / Home */}
        <div className="w-full flex flex-col gap-2">
          <button
            type="button"
            data-retry-endless="true"
            onClick={onRetryEndless}
            className="w-full py-3 rounded-2xl font-black text-base text-[#351406] border-2 border-[#fff3c4] shadow-[inset_0_2px_0_rgba(255,255,255,0.5),0_5px_0_#9a5b08] flex items-center justify-center gap-2 cursor-pointer active:translate-y-0.5 transition-transform"
            style={{ background: 'linear-gradient(180deg, #ffe066 0%, #f09c1a 100%)' }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>العب شيفت مفتوح تاني</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenShop}
              className="py-2.5 rounded-2xl font-extrabold text-sm text-[#fff5df] bg-[#4a2615] border border-[#f5b82e]/70 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <Store className="w-4 h-4 text-[#ffd966]" />
              <span>المتجر</span>
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="py-2.5 rounded-2xl font-extrabold text-sm text-[#e6c8a0] bg-[#2a160c] border border-[#f5b82e]/35 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <Home className="w-4 h-4" />
              <span>الرئيسية</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
