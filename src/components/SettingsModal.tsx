import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  GraduationCap,
  Music,
  Pause,
  Play,
  Radio,
  RotateCw,
  Settings,
  Share,
  SkipForward,
  Sparkles,
  Store,
  Trash2,
  Volume2,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { CustomMusicSnapshot } from '../game/audio';
import {
  createUltraFastPreset,
  GameSettings,
  GraphicsQuality,
  isUltraFastPresetActive,
  OrientationPreference,
} from '../game/settings';
import { useOfflineBundleStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { lockScreenOrientation, unlockScreenOrientation } from '../utils/orientation';

interface SettingsModalProps {
  settings: GameSettings;
  cartName: string;
  customMusic: CustomMusicSnapshot;
  effectiveLandscape?: boolean;
  onUpdateCartName: (name: string) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onAddCustomMusicFiles: (files: FileList) => void;
  onToggleCustomMusicPlay: () => void;
  onPlayCustomMusicTrack: (index: number) => void;
  onNextCustomMusicTrack: () => void;
  onRemoveCustomMusicTrack: (id: string) => void;
  onReplayTutorial: () => void;
  onResetProgress: () => void;
  onOpenCredits: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  cartName,
  customMusic,
  effectiveLandscape = true,
  onUpdateCartName,
  onUpdateSettings,
  onAddCustomMusicFiles,
  onToggleCustomMusicPlay,
  onPlayCustomMusicTrack,
  onNextCustomMusicTrack,
  onRemoveCustomMusicTrack,
  onReplayTutorial,
  onResetProgress,
  onOpenCredits,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [tutorialResetDone, setTutorialResetDone] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [nameInput, setNameInput] = useState(cartName || 'كبدة المعلم');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const offlineStatus = useOfflineBundleStatus();

  const sfxPct = Math.round(settings.sfxVolume * 100);
  const ambPct = Math.round(settings.ambienceVolume * 100);
  const radioPct = Math.round((settings.radioVolume ?? 0.45) * 100);
  const customMusicPct = Math.round((settings.customMusicVolume ?? 0.65) * 100);

  const handleQualityChange = (q: GraphicsQuality) => {
    if (settings.graphicsQuality === q) return;
    onUpdateSettings({ ...settings, graphicsQuality: q });
  };

  const handleReplayTutorial = () => {
    onReplayTutorial();
    setTutorialResetDone(true);
  };

  const handleConfirmReset = () => {
    onResetProgress();
    setConfirmReset(false);
    onClose();
  };

  const handleNameBlur = () => {
    const cleaned = nameInput.trim().slice(0, 26) || 'كبدة المعلم';
    setNameInput(cleaned);
    onUpdateCartName(cleaned);
  };

  return (
    <div
      dir="rtl"
      data-settings-modal="true"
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
        className={`animate-modal-pop w-full ${
          effectiveLandscape ? 'max-w-[740px]' : 'max-w-[400px]'
        } max-h-[90%] flex flex-col rounded-3xl border-[3px] border-[#f5b82e] shadow-[inset_0_1px_0_rgba(255,244,204,0.24),0_22px_52px_rgba(0,0,0,0.8)] overflow-hidden`}
        style={{ background: 'linear-gradient(180deg, #361d11 0%, #1d0e07 100%)' }}
      >
        {/* Fixed Compact Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#f5b82e]/30 bg-[#3f2112] shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[#4f2814] border border-[#f5b82e]/65 flex items-center justify-center text-[#ffd966]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2
                className="text-lg sm:text-xl font-black text-[#fff7e6] leading-tight"
                style={{ fontFamily: "'Cairo', sans-serif" }}
              >
                الإعدادات
              </h2>
              <p className="text-[11px] font-bold text-[#d4a872]">
                اليافطة والاتجاه والأوفلاين والصوت والجرافيك
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="إغلاق الإعدادات"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#2a150b] border border-[#f5b82e]/50 flex items-center justify-center text-[#ffd966] cursor-pointer active:scale-95 transition-transform"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Responsive Body (Adapts to user portrait/landscape choice!) */}
        <div
          data-settings-scroll-body="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll p-3.5 sm:p-4"
          style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
        >
          <div
            className={`grid gap-3 items-start ${
              effectiveLandscape ? 'grid-cols-2' : 'grid-cols-1'
            }`}
          >
            <div className="space-y-3">
        {/* Custom 3D Cart Name Signboard */}
        <div className="rounded-2xl bg-[#22120a] border border-[#f5b82e]/35 p-3 space-y-1.5">
          <label
            htmlFor="settings-cart-name"
            className="flex items-center gap-1.5 text-xs font-extrabold text-[#fff5df]"
          >
            <Store className="w-4 h-4 text-[#ffd966]" />
            <span>اسم عربيتك على اليافطة</span>
          </label>
          <input
            id="settings-cart-name"
            data-settings-cart-name="true"
            type="text"
            value={nameInput}
            maxLength={26}
            onChange={(e) => {
              setNameInput(e.target.value);
              if (e.target.value.trim().length > 0) {
                onUpdateCartName(e.target.value.trim().slice(0, 26));
              }
            }}
            onBlur={handleNameBlur}
            placeholder="كبدة المعلم"
            className="w-full rounded-xl bg-[#160b06] border border-[#f5b82e]/55 px-3 py-2 text-sm font-black text-[#fff8e7] focus:outline-none focus:border-[#fde047]"
          />
        </div>

        {/* User-Controlled Screen Orientation Choice (تلقائي / بالطول / بالعرض) */}
        <div
          data-orientation-selector="true"
          className="rounded-2xl bg-[#22120a] border border-[#f5b82e]/45 p-3 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#fff5df]">
              <RotateCw className="w-4 h-4 text-[#38bdf8] shrink-0" />
              <span>وضع الشاشة (على مزاجك)</span>
            </div>
            <span className="text-[10px] font-black text-[#7dd3fc]">
              {(settings.orientationPreference ?? 'auto') === 'landscape'
                ? 'بالعرض'
                : (settings.orientationPreference ?? 'auto') === 'portrait'
                  ? 'بالطول'
                  : 'تلقائي'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'auto' as OrientationPreference, label: 'تلقائي 🔄', sub: 'حسب موبايلك' },
                { id: 'portrait' as OrientationPreference, label: 'بالطول 📱', sub: 'وضع عمودي' },
                { id: 'landscape' as OrientationPreference, label: 'بالعرض 📺', sub: 'شاشة عريضة' },
              ] as const
            ).map((opt) => {
              const currentPref = settings.orientationPreference ?? (settings.landscapeMode ? 'landscape' : 'auto');
              const active = currentPref === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-orientation-option={opt.id}
                  aria-pressed={active}
                  onClick={() => {
                    onUpdateSettings({
                      ...settings,
                      orientationPreference: opt.id,
                      landscapeMode: opt.id === 'landscape',
                    });
                    if (opt.id === 'auto') {
                      void unlockScreenOrientation();
                    } else {
                      void lockScreenOrientation(opt.id, { requestFullscreen: true });
                    }
                  }}
                  className={`py-2 px-1.5 rounded-xl border-2 text-center transition-all cursor-pointer active:scale-95 flex flex-col items-center gap-0.5 ${
                    active
                      ? 'bg-[#0c4a6e] border-[#38bdf8] text-[#f0f9ff] shadow-[0_0_10px_rgba(56,189,248,0.3)]'
                      : 'bg-[#2c170d] border-[#f5b82e]/25 text-[#c7a278]'
                  }`}
                >
                  <span className="text-[11px] font-black">{opt.label}</span>
                  <span className="text-[9px] font-bold opacity-85">{opt.sub}</span>
                </button>
              );
            })}
          </div>

          <p className="text-[10px] font-bold text-[#d4a872] leading-snug">
            اختار بالطول أو بالعرض براحتك أو تلقائي حسب جهازك في الكلاسيك وستوري مود!
          </p>
        </div>

        {/* 100% True Offline & PWA Install Card (including bundled Cairo Font!) */}
        <div
          data-offline-pwa-section="true"
          className="rounded-2xl bg-[#22120a] border border-[#4ade80]/45 p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#fff5df]">
              <Download className="w-4 h-4 text-[#4ade80] shrink-0" />
              <span>التثبيت واللعب أوفلاين 100%</span>
            </div>
            <span
              data-offline-font-badge={offlineStatus.cairoFontLoaded ? 'loaded' : 'loading'}
              className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#14532d] border border-[#4ade80]/50 text-[#bbf7d0]"
            >
              خط Cairo مدمج ✓
            </span>
          </div>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              data-pwa-install-btn="true"
              onClick={() => void install()}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-b from-[#22c55e] to-[#15803d] border-2 border-[#bbf7d0] text-[#fff] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform shadow"
            >
              <Download className="w-4 h-4" />
              <span>تثبيت اللعبة كتطبيق على جهازك 📲</span>
            </button>
          )}

          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              data-pwa-ios-install-btn="true"
              onClick={() => setShowIOSGuide((v) => !v)}
              className="w-full py-2 px-3 rounded-xl bg-[#0c4a6e] border border-[#38bdf8]/70 text-[#e0f2fe] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Share className="w-3.5 h-3.5" />
              <span>طريقة تثبيت اللعبة على الآيفون / الآيباد</span>
            </button>
          )}

          {isInstalled && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#14532d]/60 border border-[#4ade80]/40 text-[#dcfce7] text-[11px] font-black">
              <CheckCircle2 className="w-4 h-4 text-[#4ade80] shrink-0" />
              <span>اللعبة مثبّتة كتطبيق وتشتغل بدون نت ✅</span>
            </div>
          )}

          {showIOSGuide && (
            <div className="rounded-xl bg-[#0f172a] border border-[#38bdf8]/50 p-2.5 text-[11px] font-bold text-[#e2e8f0] space-y-1">
              <div>1. اضغط على زرار المشاركة (Share ⬆️) في Safari.</div>
              <div>2. اختر &quot;إضافة إلى الشاشة الرئيسية&quot; (Add to Home Screen).</div>
            </div>
          )}

          <button
            type="button"
            data-offline-download-btn="true"
            disabled={offlineStatus.downloading}
            onClick={() => void offlineStatus.downloadFullOfflinePackage()}
            className={`w-full py-2 px-3 rounded-xl border font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all disabled:opacity-70 ${
              offlineStatus.allCached
                ? 'bg-[#14532d] border-[#4ade80] text-[#dcfce7]'
                : 'bg-[#3b2012] hover:bg-[#4e2a17] border-[#f5b82e]/75 text-[#fef3c7]'
            }`}
          >
            {offlineStatus.allCached ? (
              <CheckCircle2 className="w-4 h-4 text-[#4ade80]" />
            ) : (
              <Download className="w-4 h-4 text-[#ffd966]" />
            )}
            <span>
              {offlineStatus.downloading
                ? `جاري حفظ الملفات أوفلاين... ${offlineStatus.percent}%`
                : offlineStatus.allCached
                  ? `اللعبة محفوظة أوفلاين بالكامل (${offlineStatus.cachedCount}/${offlineStatus.totalCount}) ✅`
                  : `تنزيل كل ملفات الأوفلاين (مع الفونت والأغاني) 📥`}
            </span>
          </button>

          {(offlineStatus.downloading || offlineStatus.cachedCount > 0) && (
            <div className="space-y-1">
              <div className="w-full h-1.5 rounded-full bg-[#160b06] overflow-hidden border border-[#f5b82e]/20">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#22c55e] to-[#fde047] transition-[width] duration-150"
                  style={{ width: `${offlineStatus.percent}%` }}
                />
              </div>
              <p className="text-[10px] font-bold text-[#d4a872]">
                يشمل الكود، الفونت Cairo، المجسمات 3D، المؤثرات وأغاني الراديو ({offlineStatus.cachedCount}/{offlineStatus.totalCount}).
              </p>
            </div>
          )}

          {offlineStatus.errorMessage && (
            <p className="text-[10px] font-bold text-[#fca5a5]">{offlineStatus.errorMessage}</p>
          )}
        </div>

        {/* Audio Sliders */}
        <div className="rounded-2xl bg-[#22120a] border border-[#f5b82e]/35 p-3.5 space-y-3">
          {/* SFX Volume */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <label htmlFor="sfx-slider" className="flex items-center gap-1.5 text-[#fff5df]">
                <Volume2 className="w-4 h-4 text-[#ffd966]" />
                <span>صوت المؤثرات</span>
              </label>
              <span className="text-[#ffd966] tabular-nums font-black">{sfxPct}%</span>
            </div>
            <input
              id="sfx-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={sfxPct}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  sfxVolume: Number(e.target.value) / 100,
                })
              }
              className="w-full h-2 rounded-full accent-[#f5b82e] bg-[#3f2314] cursor-pointer"
            />
          </div>

          {/* Street Ambience Volume */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <label htmlFor="ambience-slider" className="flex items-center gap-1.5 text-[#fff5df]">
                <Waves className="w-4 h-4 text-[#38bdf8]" />
                <span>أجواء الشارع</span>
              </label>
              <span className="text-[#7dd3fc] tabular-nums font-black">{ambPct}%</span>
            </div>
            <input
              id="ambience-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={ambPct}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  ambienceVolume: Number(e.target.value) / 100,
                })
              }
              className="w-full h-2 rounded-full accent-[#38bdf8] bg-[#3f2314] cursor-pointer"
            />
          </div>

          {/* Cart Radio Volume */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <label htmlFor="radio-slider" className="flex items-center gap-1.5 text-[#fff5df]">
                <Radio className="w-4 h-4 text-[#fb923c]" />
                <span>صوت الراديو</span>
              </label>
              <span className="text-[#fdba74] tabular-nums font-black">{radioPct}%</span>
            </div>
            <input
              id="radio-slider"
              data-radio-slider="true"
              type="range"
              min={0}
              max={100}
              step={5}
              value={radioPct}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  radioVolume: Number(e.target.value) / 100,
                })
              }
              className="w-full h-2 rounded-full accent-[#fb923c] bg-[#3f2314] cursor-pointer"
            />
          </div>
        </div>

        {/* Custom User Music Player (أغانيك الخاصة 🎵) */}
        <div
          data-custom-music-section="true"
          className="rounded-2xl bg-[#22120a] border border-[#f5b82e]/40 p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#fff5df]">
              <Music className="w-4 h-4 text-[#f5b82e]" />
              <span>أغانيك الخاصة 🎵</span>
            </div>
            {customMusic.tracks.length > 0 && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#3b2012] border border-[#f5b82e]/40 text-[#fde68a] tabular-nums">
                {customMusic.tracks.length} أغنية
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            multiple
            data-custom-music-input="true"
            aria-label="إضافة أغاني من جهازك"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddCustomMusicFiles(e.target.files);
              }
              e.target.value = '';
            }}
            className="hidden"
          />

          <button
            type="button"
            data-add-custom-music="true"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 px-3 rounded-xl bg-[#4d2814] hover:bg-[#5e3119] border border-[#f5b82e]/75 text-[#fff7e6] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform shadow-sm"
          >
            <span>إضافة أغاني من جهازك ➕</span>
          </button>

          {/* Custom Music Volume Slider (0% - 100%) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <label
                htmlFor="custom-music-slider"
                className="flex items-center gap-1.5 text-[#f7e2c1]"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#a78bfa]" />
                <span>صوت أغانيك الخاصة</span>
              </label>
              <span className="text-[#c4b5fd] tabular-nums font-black">{customMusicPct}%</span>
            </div>
            <input
              id="custom-music-slider"
              data-custom-music-slider="true"
              type="range"
              min={0}
              max={100}
              step={5}
              value={customMusicPct}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  customMusicVolume: Number(e.target.value) / 100,
                })
              }
              className="w-full h-2 rounded-full accent-[#a78bfa] bg-[#3f2314] cursor-pointer"
            />
          </div>

          {/* Playlist & Playback Controls */}
          {customMusic.tracks.length === 0 ? (
            <p className="text-[11px] font-bold text-[#bfa07a] text-center py-1">
              اختار أغاني MP3 أو WAV أو M4A من جهازك وهتشتغل في الخلفية طول اللعب
            </p>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-custom-music-toggle="true"
                  aria-label={customMusic.isPlaying ? 'إيقاف الأغنية مؤقتاً' : 'تشغيل الأغنية'}
                  onClick={onToggleCustomMusicPlay}
                  className={`py-2 px-2.5 rounded-xl border font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all ${
                    customMusic.isPlaying
                      ? 'bg-[#14532d] border-[#4ade80] text-[#dcfce7]'
                      : 'bg-[#3b2012] border-[#f5b82e]/60 text-[#fff5df]'
                  }`}
                >
                  {customMusic.isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>إيقاف مؤقت</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>تشغيل</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-custom-music-next="true"
                  aria-label="الأغنية التالية"
                  onClick={onNextCustomMusicTrack}
                  className="py-2 px-2.5 rounded-xl bg-[#2f190e] border border-[#f5b82e]/45 text-[#fde68a] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>التالي</span>
                </button>
              </div>

              <div
                data-custom-music-list="true"
                className="max-h-32 overflow-y-auto space-y-1.5 pr-0.5 kebda-scroll"
              >
                {customMusic.tracks.map((track, idx) => {
                  const isActive = idx === customMusic.currentIndex;
                  return (
                    <div
                      key={track.id}
                      data-custom-track-item="true"
                      className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 border text-xs transition-colors ${
                        isActive
                          ? 'bg-[#3b2012] border-[#f5b82e] text-[#fff8e6]'
                          : 'bg-[#190c06] border-[#f5b82e]/20 text-[#d4b692]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onPlayCustomMusicTrack(idx)}
                        className="flex items-center gap-1.5 min-w-0 flex-1 text-right cursor-pointer"
                      >
                        <Music
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive && customMusic.isPlaying
                              ? 'text-[#4ade80]'
                              : 'text-[#f5b82e]'
                          }`}
                        />
                        <span className="truncate font-bold">{track.name}</span>
                        {isActive && customMusic.isPlaying && (
                          <span className="shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded bg-[#14532d] text-[#86efac]">
                            شغال
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        data-remove-custom-track={track.id}
                        aria-label={`حذف ${track.name}`}
                        onClick={() => onRemoveCustomMusicTrack(track.id)}
                        className="w-6 h-6 shrink-0 rounded-lg bg-[#3d1212] border border-[#ef4444]/40 text-[#fca5a5] flex items-center justify-center cursor-pointer active:scale-90"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {customMusic.isPlaying && (
                <p className="text-[10px] font-bold text-[#86efac] text-center">
                  تم إيقاف راديو العربية تلقائياً لمنع تداخل الصوت
                </p>
              )}
            </div>
          )}
        </div>
            </div>

            <div className="space-y-3">
        {/* Performance & Graphics Speed Settings (إعدادات السرعة والجرافيك ⚡) */}
        <div
          data-performance-settings="true"
          className="rounded-2xl bg-[#22120a] border border-[#f5b82e]/40 p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#fff5df]">
              <Zap className="w-4 h-4 text-[#38bdf8]" />
              <span>السرعة والجرافيك (أداء الموبايل)</span>
            </div>
            {isUltraFastPresetActive(settings) && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#14532d] border border-[#4ade80]/60 text-[#86efac]">
                أسرع وضع ⚡
              </span>
            )}
          </div>

          {/* One-Tap Ultra-Fast Performance Booster */}
          <button
            type="button"
            data-ultra-fast-preset="true"
            onClick={() => onUpdateSettings(createUltraFastPreset(settings))}
            className={`w-full py-2 px-3 rounded-xl border-2 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all ${
              isUltraFastPresetActive(settings)
                ? 'bg-[#14532d] border-[#4ade80] text-[#dcfce7]'
                : 'bg-[#0c4a6e] hover:bg-[#075985] border-[#38bdf8] text-[#e0f2fe]'
            }`}
          >
            <Zap className="w-4 h-4 text-[#fde047]" />
            <span>
              {isUltraFastPresetActive(settings)
                ? 'وضع الأداء السريع مفعّل ✓'
                : 'تفعيل وضع السرعة القصوى ⚡ (للموبايل الضعيف)'}
            </span>
          </button>

          {/* 3-Tier Graphics Preset */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              data-quality="low"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  graphicsQuality: 'low',
                  disableShadows: true,
                })
              }
              className={`py-2 px-1.5 rounded-xl border-2 text-center transition-all cursor-pointer active:scale-95 flex flex-col items-center gap-0.5 ${
                settings.graphicsQuality === 'low'
                  ? 'bg-[#14532d] border-[#4ade80] text-[#ecfdf5] shadow-[0_0_10px_rgba(74,222,128,0.3)]'
                  : 'bg-[#2c170d] border-[#f5b82e]/25 text-[#c7a278]'
              }`}
            >
              <span className="text-[11px] font-black">منخفضة ⚡</span>
              <span className="text-[9px] font-bold opacity-85">أسرع أداء</span>
            </button>

            <button
              type="button"
              data-quality="medium"
              onClick={() => handleQualityChange('medium')}
              className={`py-2 px-1.5 rounded-xl border-2 text-center transition-all cursor-pointer active:scale-95 flex flex-col items-center gap-0.5 ${
                settings.graphicsQuality === 'medium'
                  ? 'bg-[#164e63] border-[#38bdf8] text-[#f0f9ff] shadow-[0_0_10px_rgba(56,189,248,0.3)]'
                  : 'bg-[#2c170d] border-[#f5b82e]/25 text-[#c7a278]'
              }`}
            >
              <span className="text-[11px] font-black">متوسطة</span>
              <span className="text-[9px] font-bold opacity-85">متوازنة</span>
            </button>

            <button
              type="button"
              data-quality="high"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  graphicsQuality: 'high',
                  disableShadows: false,
                  reduceParticles: false,
                  reduceStreetTraffic: false,
                })
              }
              className={`py-2 px-1.5 rounded-xl border-2 text-center transition-all cursor-pointer active:scale-95 flex flex-col items-center gap-0.5 ${
                settings.graphicsQuality === 'high'
                  ? 'bg-[#5c3014] border-[#f5b82e] text-[#fff8e6] shadow-[0_0_10px_rgba(245,184,46,0.3)]'
                  : 'bg-[#2c170d] border-[#f5b82e]/25 text-[#c7a278]'
              }`}
            >
              <span className="text-[11px] font-black">عالية ✨</span>
              <span className="text-[9px] font-bold opacity-85">أفضل شكل</span>
            </button>
          </div>

          {/* Granular Speed Toggles */}
          <div className="space-y-1.5 pt-0.5">
            <button
              type="button"
              role="switch"
              aria-checked={settings.disableShadows}
              data-toggle-shadows="true"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  disableShadows: !settings.disableShadows,
                })
              }
              className="w-full flex items-center justify-between gap-2 rounded-xl bg-[#190c06] border border-[#f5b82e]/25 px-3 py-2 text-xs font-extrabold text-[#f7e2c1] cursor-pointer active:scale-[0.99]"
            >
              <span>إيقاف الظلال (يسرّع الفريمات)</span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                  settings.disableShadows
                    ? 'bg-[#14532d] border-[#4ade80] text-[#bbf7d0]'
                    : 'bg-[#2c170d] border-[#f5b82e]/30 text-[#c7a278]'
                }`}
              >
                {settings.disableShadows ? 'مفعّل' : 'إيقاف'}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={settings.reduceParticles}
              data-toggle-particles="true"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  reduceParticles: !settings.reduceParticles,
                })
              }
              className="w-full flex items-center justify-between gap-2 rounded-xl bg-[#190c06] border border-[#f5b82e]/25 px-3 py-2 text-xs font-extrabold text-[#f7e2c1] cursor-pointer active:scale-[0.99]"
            >
              <span>تقليل الجسيمات والمؤثرات</span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                  settings.reduceParticles
                    ? 'bg-[#14532d] border-[#4ade80] text-[#bbf7d0]'
                    : 'bg-[#2c170d] border-[#f5b82e]/30 text-[#c7a278]'
                }`}
              >
                {settings.reduceParticles ? 'مفعّل' : 'إيقاف'}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={settings.reduceStreetTraffic}
              data-toggle-traffic="true"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  reduceStreetTraffic: !settings.reduceStreetTraffic,
                })
              }
              className="w-full flex items-center justify-between gap-2 rounded-xl bg-[#190c06] border border-[#f5b82e]/25 px-3 py-2 text-xs font-extrabold text-[#f7e2c1] cursor-pointer active:scale-[0.99]"
            >
              <span>تقليل زحمة الشارع (تكاتك ومارة)</span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                  settings.reduceStreetTraffic
                    ? 'bg-[#14532d] border-[#4ade80] text-[#bbf7d0]'
                    : 'bg-[#2c170d] border-[#f5b82e]/30 text-[#c7a278]'
                }`}
              >
                {settings.reduceStreetTraffic ? 'مفعّل' : 'إيقاف'}
              </span>
            </button>
          </div>
        </div>

        {/* Community Credits, Tutorial & Reset Progress Actions */}
        <div className="space-y-2">
          <button
            type="button"
            data-settings-credits-btn="true"
            onClick={onOpenCredits}
            className="w-full py-2.5 px-3 rounded-2xl bg-[#5c2e14] hover:bg-[#6e3718] border-2 border-[#f5b82e]/85 text-[#fef3c7] font-black text-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform shadow-sm"
          >
            <Sparkles className="w-4 h-4 text-[#fde047]" />
            <span>التحية ✨ — أفكار المتابعين والتحكم فيها</span>
          </button>

          <button
            type="button"
            data-replay-tutorial="true"
            onClick={handleReplayTutorial}
            className="w-full py-2.5 px-3 rounded-2xl bg-[#452414] border border-[#f5b82e]/60 text-[#fff5df] font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform"
          >
            <GraduationCap className="w-4 h-4 text-[#ffd966]" />
            <span>
              {tutorialResetDone
                ? 'تم تفعيل التيتوريال لليوم الأول ✓'
                : 'إعادة التيتوريال (اليوم الأول)'}
            </span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              data-reset-progress="true"
              onClick={() => setConfirmReset(true)}
              className="w-full py-2.5 px-3 rounded-2xl bg-[#3d1212] border border-[#ef4444]/55 text-[#fecaca] font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform"
            >
              <Trash2 className="w-4 h-4 text-[#f87171]" />
              <span>مسح الحفظ والبدء من جديد</span>
            </button>
          ) : (
            <div className="rounded-2xl bg-[#450a0a] border-2 border-[#ef4444] p-3 space-y-2.5 animate-modal-pop">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#fecaca]">
                <AlertTriangle className="w-4 h-4 text-[#fbbf24] shrink-0" />
                <span>متأكد إنك عايز تمسح كل الأيام والفلوس والترقيات؟</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-confirm-reset="true"
                  onClick={handleConfirmReset}
                  className="py-2 rounded-xl bg-[#dc2626] border border-[#fecaca] text-white font-black text-xs cursor-pointer active:scale-95"
                >
                  نعم، امسح الحفظ
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="py-2 rounded-xl bg-[#2a150b] border border-[#f5b82e]/40 text-[#e6c8a0] font-extrabold text-xs cursor-pointer active:scale-95"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}
        </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
