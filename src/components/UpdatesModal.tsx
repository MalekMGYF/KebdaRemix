import React from 'react';
import { Bell, ExternalLink, RefreshCw, WifiOff, X } from 'lucide-react';
import { UpdateFeedItem } from '../config/updates';
import { formatArabicRelativeTime } from '../firebase/updatesFeed';

interface UpdatesModalProps {
  items: UpdateFeedItem[];
  loading: boolean;
  isOnline: boolean;
  onRefresh: () => void;
  onClose: () => void;
}

function formatUpdateDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  try {
    return new Date(ms).toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

function getSourceLabel(source: UpdateFeedItem['source']): string {
  switch (source) {
    case 'github_release':
      return 'إصدار GitHub';
    case 'github_commit':
      return 'تحديث الكود';
    case 'firestore_announcement':
      return 'إعلان المطور';
    default:
      return 'ملاحظات الإصدار';
  }
}

export const UpdatesModal: React.FC<UpdatesModalProps> = ({
  items,
  loading,
  isOnline,
  onRefresh,
  onClose,
}) => {
  return (
    <div
      dir="rtl"
      data-updates-modal="true"
      className="absolute inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 pointer-events-auto"
      style={{ fontFamily: "'Cairo', sans-serif" }}
    >
      <div
        className="w-full max-w-[430px] max-h-[88%] rounded-3xl border-[3px] border-[#f5b82e] flex flex-col overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
        style={{
          background: 'linear-gradient(180deg, #32180b 0%, #1a0b05 100%)',
        }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#f5b82e]/35 bg-[#241007] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#f59e0b]/20 border border-[#f5b82e]/60 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-[#ffd966]" />
            </span>
            <h2 className="text-[15px] sm:text-base font-black text-[#fff7e6] truncate">
              آخر التحديثات والأخبار 🚀
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-updates-refresh="true"
              disabled={loading}
              onClick={onRefresh}
              className="h-8 px-2.5 rounded-xl bg-[#3d1e0f] border border-[#f5b82e]/60 text-[#fde68a] text-[11px] font-black flex items-center gap-1 cursor-pointer active:scale-95 transition-transform disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث القائمة 🔄</span>
            </button>
            <button
              type="button"
              data-updates-close="true"
              aria-label="إغلاق"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-[#451a0d] border border-[#f5b82e]/45 text-[#fde68a] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Updates Feed (touch-scrollable in Portrait & Landscape) */}
        <div
          className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 kebda-scroll"
          style={{
            touchAction: 'pan-y',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {!isOnline && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#fbbf24]/50 bg-[#422006]/80 px-3 py-2 text-[11px] font-bold text-[#fef3c7]">
              <WifiOff className="w-4 h-4 text-[#fbbf24] shrink-0" />
              <span>أنت الآن أوفلاين — يتم عرض آخر التحديثات المحفوظة على جهازك.</span>
            </div>
          )}

          {items.length === 0 ? (
            <div className="py-8 text-center text-xs font-bold text-[#fde7c0]/75">
              لا توجد تحديثات مسجلة حالياً.
            </div>
          ) : (
            items.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border-2 border-[#f5b82e]/45 bg-[#261108]/95 p-3.5 space-y-2 shadow-md"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-lg bg-[#f59e0b] text-[#281004] text-[10.5px] font-black">
                      {item.versionTag}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#3f1e0f] border border-[#f5b82e]/30 text-[#fde68a] text-[10px] font-bold">
                      {getSourceLabel(item.source)}
                    </span>
                  </div>
                  <span
                    title={formatUpdateDate(item.publishedAtIso)}
                    className="text-[10.5px] font-bold text-[#d4a872]"
                  >
                    {formatArabicRelativeTime(item.publishedAtMs || item.publishedAtIso)}
                  </span>
                </div>

                <h3 className="text-sm font-black text-[#fff7e6]">{item.title}</h3>

                <ul className="space-y-1 text-xs font-bold text-[#fde7c0]/90 list-disc pr-4">
                  {item.notes.map((line, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {line}
                    </li>
                  ))}
                </ul>

                {item.actionUrl && (
                  <div className="pt-1">
                    <a
                      href={item.actionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#166534] border border-[#4ade80]/70 text-[#ecfdf5] text-[11.5px] font-black shadow hover:bg-[#15803d] active:scale-95 transition-transform"
                    >
                      <span>{item.actionLabel ?? 'فتح صفحة التحديث / التحميل ↗'}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
