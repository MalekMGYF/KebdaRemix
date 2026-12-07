import React from 'react';
import { CloudDownload, Smartphone } from 'lucide-react';
import { PlayerProgress } from '../game/types';
import { StorySaveData } from '../story/storyTypes';

interface CloudConflictModalProps {
  cloudClassic: PlayerProgress;
  cloudStory: StorySaveData | null;
  localClassic: PlayerProgress;
  localStory: StorySaveData | null;
  syncing: boolean;
  onChooseCloud: () => void;
  onKeepLocal: () => void;
}

export const CloudConflictModal: React.FC<CloudConflictModalProps> = ({
  cloudClassic,
  cloudStory,
  localClassic,
  localStory,
  syncing,
  onChooseCloud,
  onKeepLocal,
}) => {
  return (
    <div
      dir="rtl"
      data-cloud-conflict-modal="true"
      className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/75 pointer-events-auto"
      style={{ fontFamily: "'Cairo', sans-serif" }}
    >
      <div
        className="w-full max-w-[380px] max-h-[92%] overflow-y-auto kebda-scroll rounded-3xl border-[3px] border-[#38bdf8] p-5 space-y-4 shadow-[0_22px_50px_rgba(0,0,0,0.8)]"
        style={{
          background: 'linear-gradient(180deg, #2d160b 0%, #180a05 100%)',
          touchAction: 'pan-y',
        }}
      >
        <div className="text-center space-y-1">
          <h2 className="text-lg font-black text-[#ffd966]">لقينا حفظ أحدث على حساب Google ☁️</h2>
          <p className="text-xs font-bold text-[#fde7c0]/85 leading-relaxed">
            اختار الحفظ اللي تحب تكمل منه عشان مفيش أي تقدم يضيع:
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-right">
          <div className="rounded-2xl border-2 border-[#38bdf8]/75 bg-[#0c273b]/85 p-3 space-y-1">
            <div className="flex items-center gap-1 text-xs font-black text-[#7dd3fc]">
              <CloudDownload className="w-4 h-4 shrink-0" />
              <span>الحفظ السحابي</span>
            </div>
            <p className="text-[11px] font-bold text-[#e0f2fe]">
              كلاسيك: اليوم {cloudClassic.highestUnlockedDay} •{' '}
              {cloudClassic.totalMoney.toLocaleString('en-US')} ج.م
            </p>
            <p className="text-[10.5px] font-bold text-[#bae6fd]/90">
              {cloudStory
                ? `ستوري: فصل ${cloudStory.chapter} • ${cloudStory.cash.toLocaleString('en-US')} ج.م`
                : 'ستوري: لم يبدأ بعد'}
            </p>
          </div>

          <div className="rounded-2xl border-2 border-[#f5b82e]/70 bg-[#3a1d0d]/85 p-3 space-y-1">
            <div className="flex items-center gap-1 text-xs font-black text-[#ffd966]">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>حفظ الجهاز</span>
            </div>
            <p className="text-[11px] font-bold text-[#fff7e6]">
              كلاسيك: اليوم {localClassic.highestUnlockedDay} •{' '}
              {localClassic.totalMoney.toLocaleString('en-US')} ج.م
            </p>
            <p className="text-[10.5px] font-bold text-[#fde68a]/90">
              {localStory
                ? `ستوري: فصل ${localStory.chapter} • ${localStory.cash.toLocaleString('en-US')} ج.م`
                : 'ستوري: لم يبدأ بعد'}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            data-use-cloud-save="true"
            disabled={syncing}
            onClick={onChooseCloud}
            className="w-full py-2.5 px-4 rounded-2xl font-black text-sm text-[#082f49] bg-[#38bdf8] border-2 border-[#bae6fd] shadow-[0_4px_0_#0369a1] active:translate-y-0.5 transition-transform cursor-pointer disabled:opacity-65"
          >
            تحميل الحفظ السحابي ☁️
          </button>
          <button
            type="button"
            data-keep-local-save="true"
            disabled={syncing}
            onClick={onKeepLocal}
            className="w-full py-2.5 px-4 rounded-2xl font-black text-xs text-[#fff7e6] bg-[#3b2012] border-2 border-[#f5b82e]/70 active:translate-y-0.5 transition-transform cursor-pointer disabled:opacity-65"
          >
            الاحتفاظ بحفظ الجهاز ورفعه للسحابة 📱
          </button>
        </div>
      </div>
    </div>
  );
};
