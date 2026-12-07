import React from 'react';
import { Cloud, Loader2 } from 'lucide-react';
import { TitleEnamelEmblem } from './FoodIcons';

interface WelcomeAuthOverlayProps {
  loading: boolean;
  errorMessage: string | null;
  onGoogleSignIn: () => void;
  onPlayAsGuest: () => void;
}

export const WelcomeAuthOverlay: React.FC<WelcomeAuthOverlayProps> = ({
  loading,
  errorMessage,
  onGoogleSignIn,
  onPlayAsGuest,
}) => {
  return (
    <div
      dir="rtl"
      data-welcome-auth-overlay="true"
      className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#120703]/82 pointer-events-auto"
      style={{ fontFamily: "'Cairo', sans-serif" }}
    >
      <div
        className="w-full max-w-[350px] max-h-[92%] overflow-y-auto kebda-scroll rounded-3xl border-[3px] border-[#f5b82e] p-5 text-center space-y-4 shadow-[inset_0_1px_0_rgba(255,244,204,0.28),0_22px_50px_rgba(0,0,0,0.75)]"
        style={{
          background: 'linear-gradient(180deg, #3a1a0d 0%, #220e06 100%)',
          touchAction: 'pan-y',
        }}
      >
        <div className="flex flex-col items-center gap-1.5">
          <div className="scale-[0.82] -my-2">
            <TitleEnamelEmblem />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#4a2210] border border-[#f5b82e]/50 text-[11px] font-black text-[#fde68a]">
            <Cloud className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>حفظ سحابي + لعب أوفلاين</span>
          </div>
        </div>

        <p className="text-xs font-bold text-[#fde7c0]/90 leading-relaxed">
          سجّل بحساب Google لحفظ أيامك وترقياتك وستوري مود على السحابة، أو العب فوراً كضيف أوفلاين!
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-2xl border border-[#f87171]/70 bg-[#450a0a]/90 px-3 py-2 text-[11.5px] font-bold text-[#fecaca] whitespace-pre-line break-words select-text text-right leading-relaxed"
          >
            {errorMessage}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            data-google-signin="true"
            disabled={loading}
            onClick={onGoogleSignIn}
            className="w-full py-3 px-4 rounded-2xl font-black text-[14.5px] text-[#1f2937] bg-white border-2 border-[#fde68a] shadow-[0_5px_0_#9ca3af,0_12px_22px_rgba(0,0,0,0.45)] active:translate-y-0.5 transition-transform cursor-pointer flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#b45309]" />
            ) : (
              <span>🔑</span>
            )}
            <span>{loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول بحساب Google 🔑'}</span>
          </button>

          <button
            type="button"
            data-guest-play="true"
            disabled={loading}
            onClick={onPlayAsGuest}
            className="w-full py-2.5 px-4 rounded-2xl font-black text-[14px] text-[#fff7e6] border-2 border-[#f5b82e]/75 shadow-[inset_0_1px_0_rgba(255,240,194,0.2),0_4px_0_#140a05] active:translate-y-0.5 transition-transform cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            style={{
              background: 'linear-gradient(180deg, #4b2513 0%, #2a1309 100%)',
            }}
          >
            <span>العب كضيف (أوفلاين) 🎮</span>
          </button>
        </div>
      </div>
    </div>
  );
};
