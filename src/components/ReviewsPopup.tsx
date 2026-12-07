import React from 'react';
import { MessageSquareHeart, Star, TrendingDown, TrendingUp, X } from 'lucide-react';
import { CustomerReview } from '../game/types';

interface ReviewsPopupProps {
  rating: number;
  reviews: CustomerReview[];
  onClose: () => void;
}

export const ReviewsPopup: React.FC<ReviewsPopupProps> = ({ rating, reviews, onClose }) => {
  const isHigh = rating >= 4.5;
  const isLow = rating <= 3.2;

  return (
    <div
      dir="rtl"
      data-reviews-modal="true"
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
        className="animate-modal-pop w-full max-w-[380px] sm:max-w-[580px] landscape:max-w-[620px] [[data-rotated-90='true']_&]:max-w-[600px] max-h-[90%] flex flex-col rounded-3xl border-[3px] border-[#f5b82e] shadow-[inset_0_1px_0_rgba(255,244,204,0.22),0_22px_52px_rgba(0,0,0,0.82)] overflow-hidden"
        style={{ background: 'linear-gradient(180deg, #351c10 0%, #1c0e07 100%)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#f5b82e]/30 bg-[#3f2112] shrink-0">
          <div className="flex items-center gap-2">
            <MessageSquareHeart className="w-5 h-5 text-[#ffd966]" />
            <h2
              className="text-lg font-black text-[#fff7e6]"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              تقييمات الزباين ⭐
            </h2>
          </div>

          <button
            type="button"
            data-reviews-close="true"
            aria-label="إغلاق التقييمات"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#2a150b] border border-[#f5b82e]/55 flex items-center justify-center text-[#ffd966] cursor-pointer active:scale-95 transition-transform"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Star Summary & Traffic Effect */}
        <div className="px-4 py-3 bg-[#24130a] border-b border-[#f5b82e]/20 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-12 h-12 rounded-2xl bg-[#4d2814] border-2 border-[#f5b82e] flex flex-col items-center justify-center shadow">
              <span dir="ltr" className="text-base font-black text-[#fde047] tabular-nums leading-none">
                {rating.toFixed(1)}
              </span>
              <span className="text-[10px] leading-none mt-0.5">⭐</span>
            </div>
            <div>
              <div className="text-xs font-black text-[#fff5df]">تقييم عربيتك الحالي</div>
              <div className="text-[11px] font-bold text-[#d8b484]">
                التقييم العالي بيزود الزباين بسرعة!
              </div>
            </div>
          </div>

          <div
            className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-black flex items-center gap-1 whitespace-nowrap ${
              isHigh
                ? 'bg-[#14532d] border-[#4ade80] text-[#dcfce7]'
                : isLow
                  ? 'bg-[#7f1d1d] border-[#f87171] text-[#fee2e2]'
                  : 'bg-[#3b2012] border-[#f5b82e]/55 text-[#fde68a]'
            }`}
          >
            {isHigh ? (
              <>
                <TrendingUp className="w-3.5 h-3.5 text-[#4ade80]" />
                <span>زباين +15%</span>
              </>
            ) : isLow ? (
              <>
                <TrendingDown className="w-3.5 h-3.5 text-[#f87171]" />
                <span>زباين -22%</span>
              </>
            ) : (
              <span>إقبال عادي</span>
            )}
          </div>
        </div>

        {/* Scrollable Reviews List */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-2 kebda-scroll"
          style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
        >
          {reviews.length === 0 ? (
            <p className="text-xs font-bold text-[#c7a278] text-center py-6">
              لسه مفيش تعليقات جديدة.. ابدأ الشغل وشوف رأي الزباين!
            </p>
          ) : (
            reviews.map((rev) => {
              const positive = rev.stars >= 4;
              return (
                <div
                  key={rev.id}
                  data-review-item="true"
                  className={`rounded-2xl p-3 border ${
                    positive
                      ? 'bg-[#2a180d] border-[#f5b82e]/40'
                      : 'bg-[#351414] border-[#ef4444]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-[#fff5df]">{rev.author}</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-bold text-[#bfa07a]">يوم {rev.day}</span>
                      <span
                        dir="ltr"
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                          positive
                            ? 'bg-[#4d2814] text-[#fde047]'
                            : 'bg-[#5c1616] text-[#fca5a5]'
                        }`}
                      >
                        <Star className="w-2.5 h-2.5 fill-current" />
                        {rev.stars}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-[#f3d8b0] leading-snug">
                    {rev.text}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
