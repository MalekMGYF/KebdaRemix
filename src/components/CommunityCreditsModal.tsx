import React from 'react';
import { ExternalLink, Sparkles, X } from 'lucide-react';
import {
  COMMUNITY_CONTRIBUTORS,
  CREATOR_INSTAGRAM_HANDLE,
  getInstagramUrl,
} from '../game/community';
import { CommunityContributorId, CommunityFeatureToggles } from '../game/types';

interface CommunityCreditsModalProps {
  toggles: CommunityFeatureToggles;
  onToggleFeature: (id: CommunityContributorId) => void;
  onClose: () => void;
}

export const CommunityCreditsModal: React.FC<CommunityCreditsModalProps> = ({
  toggles,
  onToggleFeature,
  onClose,
}) => {
  return (
    <div
      dir="rtl"
      data-credits-modal="true"
      data-modal-root="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-0 z-50 flex items-center justify-center px-3 sm:px-4"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingBottom: 'var(--safe-bottom)',
        backgroundColor: 'rgba(14, 7, 3, 0.88)',
      }}
    >
      <div
        className="animate-modal-pop w-full max-w-[380px] sm:max-w-[680px] landscape:max-w-[720px] [[data-rotated-90='true']_&]:max-w-[700px] max-h-[90%] flex flex-col rounded-3xl border-[3px] border-[#f5b82e] shadow-[inset_0_1px_0_rgba(255,244,204,0.24),0_24px_56px_rgba(0,0,0,0.85)] overflow-hidden"
        style={{ background: 'linear-gradient(180deg, #361d11 0%, #1a0d07 100%)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#f5b82e]/30 bg-[#402213] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#5e3116] border border-[#ffd966]/75 flex items-center justify-center text-[#fde047] shadow-inner">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2
                className="text-xl font-black text-[#fff7e6] leading-tight"
                style={{ fontFamily: "'Cairo', sans-serif" }}
              >
                التحية ✨
              </h2>
              <p className="text-[11px] font-bold text-[#e5be8a]">
                شكر خاص لأبطال المجتمع وأفكارهم الجامدة في اللعبة
              </p>
            </div>
          </div>

          <button
            type="button"
            data-credits-close="true"
            aria-label="إغلاق التحية"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#2a150b] border border-[#f5b82e]/55 flex items-center justify-center text-[#ffd966] cursor-pointer active:scale-95 transition-transform"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Contributors List */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-2.5 kebda-scroll"
          style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
        >
          <p className="text-[11px] font-bold text-[#d8b484] text-center bg-[#23120a] border border-[#f5b82e]/25 rounded-xl px-3 py-2 leading-relaxed">
            تقدر تشغّل أو توقف أي فكرة من أفكار المتابعين في أي وقت حسب مزاجك!
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 landscape:grid-cols-2 gap-2.5">
          {COMMUNITY_CONTRIBUTORS.map((contributor) => {
            const toggleKey = contributor.toggleId;
            const enabled = toggleKey ? toggles[toggleKey] : true;
            return (
              <div
                key={contributor.id}
                data-contributor-card={contributor.id}
                className={`rounded-2xl p-3 border-2 transition-colors ${
                  enabled
                    ? 'bg-[#2c170d] border-[#f5b82e]/70 shadow-[0_6px_16px_rgba(0,0,0,0.35)]'
                    : 'bg-[#1c100a] border-[#593a29]/60 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border-2 border-white/20 shadow-inner"
                      style={{ backgroundColor: `${contributor.accentHex}2a` }}
                    >
                      {contributor.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-black text-[#fff7e6] leading-tight">
                          {contributor.name}
                        </h3>
                        {contributor.handle && (
                          <a
                            href={getInstagramUrl(contributor.handle)}
                            target="_blank"
                            rel="noopener noreferrer"
                            dir="ltr"
                            data-contributor-instagram={contributor.id}
                            aria-label={`افتح حساب ${contributor.name} على انستجرام ${contributor.handle}`}
                            className="inline-flex items-center gap-1 text-[10.5px] font-black px-2 py-0.5 rounded-lg text-white border border-[#fbcfe8]/55 shadow-sm hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                            style={{
                              background:
                                'linear-gradient(135deg, #f58529 0%, #dd2a7b 55%, #8134af 100%)',
                            }}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="w-3 h-3 shrink-0"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
                              <circle cx="12" cy="12" r="4.2" />
                              <circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none" />
                            </svg>
                            <span>{contributor.handle}</span>
                            <ExternalLink className="w-2.5 h-2.5 opacity-85 shrink-0" />
                          </a>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11.5px] font-black text-[#ffd966] leading-snug">
                        {contributor.featureTitle}
                      </div>
                    </div>
                  </div>

                  {/* Accessible Toggle Switch (تشغيل / إيقاف) or Coming Soon Badge */}
                  {toggleKey ? (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={`${enabled ? 'إيقاف' : 'تشغيل'} ميزة ${contributor.name}`}
                      data-community-toggle={toggleKey}
                      onClick={() => onToggleFeature(toggleKey)}
                      className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer active:scale-95 transition-all ${
                        enabled
                          ? 'bg-[#15803d] border-[#86efac] text-[#f0fdf4] shadow-[0_0_10px_rgba(34,197,94,0.35)]'
                          : 'bg-[#3b2012] border-[#78533b] text-[#c7a278]'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          enabled ? 'bg-[#86efac]' : 'bg-[#78533b]'
                        }`}
                      />
                      <span>{enabled ? 'تشغيل' : 'إيقاف'}</span>
                    </button>
                  ) : (
                    <span
                      data-contributor-active-badge={contributor.id}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#15803d] border border-[#86efac] text-[#f0fdf4] text-[11px] font-black whitespace-nowrap shadow-[0_0_10px_rgba(34,197,94,0.35)]"
                    >
                      شغّال ✅
                    </span>
                  )}
                </div>

                <p className="mt-2 text-[11px] font-semibold text-[#e6c8a0] leading-relaxed">
                  {contributor.featureSummary}
                </p>
              </div>
            );
          })}
          </div>
        </div>

        {/* Footer with Creator Instagram + Close Button */}
        <div className="px-4 py-3 border-t border-[#f5b82e]/25 bg-[#23120a] shrink-0 space-y-2">
          <div className="flex items-center justify-center gap-2 text-[11px] font-bold text-[#e5be8a]">
            <span>صانع اللعبة:</span>
            <a
              href={getInstagramUrl(CREATOR_INSTAGRAM_HANDLE)}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-white font-black text-[11px] border border-[#fbcfe8]/55 hover:brightness-110 active:scale-95 transition-all"
              style={{
                background: 'linear-gradient(135deg, #f58529 0%, #dd2a7b 55%, #8134af 100%)',
              }}
            >
              <span>{CREATOR_INSTAGRAM_HANDLE}</span>
              <ExternalLink className="w-3 h-3 opacity-85" />
            </a>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-2xl font-black text-sm text-[#351406] border-2 border-[#fff2c2] shadow cursor-pointer active:scale-95 transition-transform"
            style={{
              background: 'linear-gradient(180deg, #ffe066 0%, #f09c1a 100%)',
              fontFamily: "'Cairo', sans-serif",
            }}
          >
            تمام يا معلم! 🫡
          </button>
        </div>
      </div>
    </div>
  );
};
