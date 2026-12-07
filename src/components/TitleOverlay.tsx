import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  Download,
  ExternalLink,
  Flame,
  LogOut,
  Pencil,
  Settings,
  Sparkles,
  Store,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { getUnclaimedAchievements } from '../game/achievements';
import { CREATOR_INSTAGRAM_HANDLE, getInstagramUrl } from '../game/community';
import { getTotalEarnedStars, MAX_TOTAL_STARS, VENUE_UPGRADES } from '../game/rules';
import { MAX_DAYS } from '../game/storage';
import { PlayerProgress } from '../game/types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getStoryModeLockedBadgeText, STORY_MODE_UNLOCK_DAY } from '../story/storyUnlock';
import { CoinIcon, StarIcon, TitleEnamelEmblem } from './FoodIcons';

export interface TitleAccountSummary {
  displayName: string;
  photoURL: string | null;
}

interface TitleOverlayProps {
  progress: PlayerProgress;
  account: TitleAccountSummary | null;
  authBusy?: boolean;
  hasUnreadUpdates: boolean;
  storyModeUnlocked?: boolean;
  onStartDay: () => void;
  onStartEndless: () => void;
  onOpenStoryMode: () => void;
  onOpenDays: () => void;
  onOpenShop: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
  onOpenUpdates: () => void;
  onLinkGoogleAccount: () => void;
  onSignOutAccount: () => void;
  onUpdateCartName: (name: string) => void;
  landscapeMode?: boolean;
}

interface AccountPillProps {
  account: TitleAccountSummary | null;
  authBusy: boolean;
  onLinkGoogleAccount: () => void;
  onSignOutAccount: () => void;
  compact?: boolean;
}

const AccountPill: React.FC<AccountPillProps> = ({
  account,
  authBusy,
  onLinkGoogleAccount,
  onSignOutAccount,
  compact = false,
}) => (
  <div
    dir="rtl"
    data-account-pill="true"
    className={`${
      compact
        ? 'h-8 max-w-[195px] px-2 rounded-full'
        : 'h-9 max-w-[155px] md:max-w-[195px] px-2 rounded-2xl'
    } bg-[#2a150b]/92 border-2 border-[#f5b82e]/75 flex items-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,240,194,0.2),0_8px_18px_rgba(0,0,0,0.48)] min-w-0`}
    style={{ fontFamily: "'Cairo', sans-serif" }}
  >
    {account ? (
      <>
        {account.photoURL ? (
          <img
            src={account.photoURL}
            alt={account.displayName}
            referrerPolicy="no-referrer"
            className="w-5 h-5 rounded-full border border-[#fde68a] object-cover shrink-0"
          />
        ) : (
          <span className="w-5 h-5 rounded-full bg-[#b45309] text-[#fff7e6] flex items-center justify-center text-[10px] font-black shrink-0">
            {account.displayName.slice(0, 1)}
          </span>
        )}
        <span
          dir="auto"
          className={`text-[11px] font-black text-[#fff7e6] truncate ${
            compact ? 'max-w-[106px]' : 'max-w-[78px] md:max-w-[106px]'
          }`}
        >
          {account.displayName}
        </span>
        <button
          type="button"
          data-sign-out-btn="true"
          aria-label="تسجيل الخروج"
          title="تسجيل الخروج"
          onClick={onSignOutAccount}
          className="w-5.5 h-5.5 rounded-full bg-[#521e10] hover:bg-[#7f1d1d] text-[#fecaca] flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
        >
          <LogOut className="w-3 h-3" />
        </button>
      </>
    ) : (
      <>
        <span className="w-5 h-5 rounded-full bg-[#4a2511] text-[#fde68a] flex items-center justify-center shrink-0">
          <UserIcon className="w-3 h-3" />
        </span>
        <span className="text-[11px] font-extrabold text-[#fde7c0] shrink-0">ضيف</span>
        <button
          type="button"
          data-link-google-btn="true"
          disabled={authBusy}
          onClick={onLinkGoogleAccount}
          className="px-2 py-0.5 rounded-full bg-[#f59e0b] hover:bg-[#fbbf24] text-[#2b1005] text-[10px] font-black whitespace-nowrap cursor-pointer active:scale-95 transition-transform disabled:opacity-60 shrink-0"
        >
          {authBusy ? 'جاري...' : 'ربط Google'}
        </button>
      </>
    )}
  </div>
);

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  progress,
  account,
  authBusy = false,
  hasUnreadUpdates,
  storyModeUnlocked = progress.highestUnlockedDay >= STORY_MODE_UNLOCK_DAY,
  onStartDay,
  onStartEndless,
  onOpenStoryMode,
  onOpenDays,
  onOpenShop,
  onOpenAchievements,
  onOpenSettings,
  onOpenCredits,
  onOpenUpdates,
  onLinkGoogleAccount,
  onSignOutAccount,
  onUpdateCartName,
  landscapeMode = false,
}) => {
  const venue = VENUE_UPGRADES[progress.venueTier];
  const latestDay = progress.highestUnlockedDay;
  const totalStars = getTotalEarnedStars(progress);
  const unclaimedCount = getUnclaimedAchievements(progress).length;
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(progress.cartName || 'كبدة المعلم');

  const commitName = () => {
    const trimmed = nameDraft.trim().slice(0, 26);
    onUpdateCartName(trimmed || 'كبدة المعلم');
    setNameDraft(trimmed || 'كبدة المعلم');
    setEditingName(false);
  };

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col items-center justify-between px-4 pointer-events-none"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingBottom: 'calc(var(--safe-bottom) + 12px)',
        background:
          'linear-gradient(180deg, rgba(24,10,4,0.68) 0%, rgba(24,10,4,0.08) 34%, rgba(24,10,4,0.06) 62%, rgba(18,8,3,0.82) 100%)',
      }}
    >
      {/* Top Action Bar: Symmetric 3-column grid keeps @k.a.juniors centered over the emblem */}
      <div className="w-full flex flex-col gap-1.5 z-30 pointer-events-auto shrink-0">
        <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Right corner (RTL start): Settings + Updates Bell (+ PWA Install in Landscape) */}
          <div className="flex items-center gap-1.5 justify-self-start">
            <button
              type="button"
              data-settings-btn="true"
              aria-label="الإعدادات"
              onClick={onOpenSettings}
              className="w-10 h-10 rounded-2xl bg-[#2a150b]/92 border-2 border-[#f5b82e]/80 flex items-center justify-center text-[#ffd966] shadow-[inset_0_1px_0_rgba(255,240,194,0.2),0_8px_18px_rgba(0,0,0,0.48)] cursor-pointer active:scale-95 transition-transform shrink-0"
            >
              <Settings className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              data-updates-bell="true"
              aria-label="آخر التحديثات والأخبار"
              onClick={onOpenUpdates}
              className="relative w-10 h-10 rounded-2xl bg-[#2a150b]/92 border-2 border-[#f5b82e]/80 flex items-center justify-center text-[#ffd966] shadow-[inset_0_1px_0_rgba(255,240,194,0.2),0_8px_18px_rgba(0,0,0,0.48)] cursor-pointer active:scale-95 transition-transform shrink-0"
            >
              <Bell className={`w-4.5 h-4.5 ${hasUnreadUpdates ? 'animate-bounce' : ''}`} />
              {hasUnreadUpdates && (
                <span
                  data-unread-badge="true"
                  className="absolute -top-1 -right-1 w-3.5 h-3.5 flex items-center justify-center"
                >
                  <span className="absolute inset-0 rounded-full bg-[#ef4444] animate-ping opacity-80" />
                  <span className="relative w-3.5 h-3.5 rounded-full bg-[#ef4444] border-2 border-[#fff7ed] animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.95)]" />
                </span>
              )}
            </button>

            {landscapeMode && isInstallable && !isInstalled && (
              <button
                type="button"
                data-title-pwa-install="true"
                aria-label="تثبيت اللعبة كتطبيق أوفلاين"
                onClick={() => void install()}
                className="h-9 px-2.5 rounded-2xl border-2 border-[#4ade80]/85 bg-[#14532d]/95 text-[#dcfce7] flex items-center gap-1 text-[11px] font-black shadow-[0_8px_18px_rgba(0,0,0,0.48)] cursor-pointer active:scale-95 transition-transform whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#86efac]" />
                <span>تثبيت</span>
              </button>
            )}
          </div>

          {/* Dead-Center: Creator Instagram Handle */}
          <a
            href={getInstagramUrl(CREATOR_INSTAGRAM_HANDLE)}
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            data-creator-instagram="true"
            aria-label="حساب صانع اللعبة على انستجرام k.a.juniors"
            className="justify-self-center h-9 px-2.5 rounded-2xl border-2 border-[#fbcfe8]/75 text-white flex items-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_18px_rgba(0,0,0,0.5)] cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
            style={{
              background:
                'linear-gradient(135deg, #f58529 0%, #dd2a7b 52%, #8134af 100%)',
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
              <circle cx="12" cy="12" r="4.2" />
              <circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none" />
            </svg>
            <span className="text-[11px] font-black tracking-tight">{CREATOR_INSTAGRAM_HANDLE}</span>
            <ExternalLink className="w-3 h-3 opacity-85 shrink-0" />
          </a>

          {/* Left corner (RTL end): Account Pill (in Landscape) + Achievements */}
          <div className="flex items-center gap-1.5 justify-self-end min-w-0">
            {landscapeMode && (
              <AccountPill
                account={account}
                authBusy={authBusy}
                onLinkGoogleAccount={onLinkGoogleAccount}
                onSignOutAccount={onSignOutAccount}
              />
            )}

            <button
              type="button"
              data-achievements-btn="true"
              aria-label="الإنجازات"
              onClick={onOpenAchievements}
              className="relative w-10 h-10 rounded-2xl bg-[#2a150b]/92 border-2 border-[#f5b82e]/80 flex items-center justify-center text-[#ffd966] shadow-[inset_0_1px_0_rgba(255,240,194,0.2),0_8px_18px_rgba(0,0,0,0.48)] cursor-pointer active:scale-95 transition-transform shrink-0"
            >
              <Trophy className="w-4.5 h-4.5" />
              {unclaimedCount > 0 && (
                <span
                  data-achievements-badge={unclaimedCount}
                  className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#ef4444] border-2 border-[#fff7ed] text-white text-[10px] font-black flex items-center justify-center tabular-nums shadow"
                >
                  {unclaimedCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Portrait-only Row 2: Compact Account Pill + Optional PWA Install in corners */}
        {!landscapeMode && (
          <div className="w-full flex items-center justify-between gap-2">
            <AccountPill
              compact
              account={account}
              authBusy={authBusy}
              onLinkGoogleAccount={onLinkGoogleAccount}
              onSignOutAccount={onSignOutAccount}
            />

            {isInstallable && !isInstalled && (
              <button
                type="button"
                data-title-pwa-install="true"
                aria-label="تثبيت اللعبة كتطبيق أوفلاين"
                onClick={() => void install()}
                className="h-8 px-2.5 rounded-full border border-[#4ade80]/85 bg-[#14532d]/95 text-[#dcfce7] flex items-center gap-1 text-[11px] font-black shadow-[0_6px_14px_rgba(0,0,0,0.45)] cursor-pointer active:scale-95 transition-transform whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#86efac]" />
                <span>تثبيت</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Title Content: Vertical stack in Portrait, crisp 2-column layout in Landscape */}
      <div
        className={
          landscapeMode
            ? 'w-full max-w-[780px] flex-1 flex flex-row-reverse items-center justify-around gap-4 px-2 min-h-0'
            : 'w-full flex-1 flex flex-col items-center justify-evenly gap-2 pt-2.5 pb-1 min-h-0 overflow-y-auto kebda-scroll pointer-events-auto'
        }
      >
        {/* Top / Right: Bold Arabic Logo + Custom Cart Signboard + Progress Summary */}
        <div
          className={`flex flex-col items-center pointer-events-auto w-full ${
            landscapeMode ? 'gap-1 max-w-[320px] scale-[0.86] origin-center' : 'gap-1.5 max-w-[330px]'
          }`}
        >
          <TitleEnamelEmblem />

          {/* Editable Custom 3D Cart Signboard Name */}
          <div
            dir="rtl"
            className="flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl bg-[#2a140a]/92 border border-[#f5b82e]/65 shadow-md"
          >
            {editingName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitName();
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  data-cart-name-input="true"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={26}
                  autoFocus
                  placeholder="اسم عربيتك..."
                  className="w-36 bg-[#180b05] border border-[#ffd966] rounded-lg px-2 py-0.5 text-xs font-black text-[#fff7e6] focus:outline-none text-center"
                />
                <button
                  type="submit"
                  aria-label="حفظ الاسم"
                  className="w-6 h-6 rounded-lg bg-[#16a34a] text-white flex items-center justify-center cursor-pointer active:scale-95"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                data-edit-cart-name="true"
                onClick={() => {
                  setNameDraft(progress.cartName || 'كبدة المعلم');
                  setEditingName(true);
                }}
                className="flex items-center gap-1.5 text-xs font-black text-[#ffe7bc] cursor-pointer hover:text-[#ffd966]"
              >
                <span className="text-[10px] font-bold text-[#d4a872]">يافطة العربية:</span>
                <span className="text-[#ffd966]">{progress.cartName || 'كبدة المعلم'}</span>
                <Pencil className="w-3 h-3 text-[#f7c873]" />
              </button>
            )}
          </div>

          <div
            className="flex items-center justify-center gap-2.5 border-2 border-[#f5b82e]/85 rounded-2xl px-3.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,240,194,0.22),0_10px_22px_rgba(0,0,0,0.48)]"
            style={{
              background: 'linear-gradient(180deg, rgba(46,24,13,0.95) 0%, rgba(28,14,8,0.95) 100%)',
            }}
          >
            <div className="flex items-center gap-1.5 text-[#fff6e4] whitespace-nowrap">
              <span className="text-xs font-bold text-[#f7c873]">اليوم</span>
              <span dir="ltr" className="text-sm font-black tabular-nums text-white">
                {latestDay}
                <span className="text-[11px] font-bold text-[#d4a872]"> / {MAX_DAYS}</span>
              </span>
            </div>

            <span className="h-4 w-[1.5px] bg-[#f5b82e]/30" />

            <div className="flex items-center gap-1 whitespace-nowrap">
              <CoinIcon size={17} />
              <span className="text-sm font-black text-[#ffd966] tabular-nums">
                {progress.totalMoney.toLocaleString('en-US')}
              </span>
              <span className="text-[11px] font-extrabold text-[#f7c873]">ج.م</span>
            </div>

            <span className="h-4 w-[1.5px] bg-[#f5b82e]/30" />

            <div className="flex items-center gap-1 whitespace-nowrap">
              <StarIcon filled size={15} />
              <span dir="ltr" className="text-xs font-black text-[#ffe082] tabular-nums">
                {totalStars}
                <span className="text-[10px] font-bold text-[#d4a872]">/{MAX_TOTAL_STARS}</span>
              </span>
            </div>
          </div>

          <p className="text-xs font-extrabold text-[#ffe7bc] tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
            {venue.arabicName}
          </p>
        </div>

        {/* Bottom / Left: Primary Start Day CTA + Endless Mode + Days & Shop Buttons */}
        <div
          className={`w-full flex flex-col pointer-events-auto ${
            landscapeMode ? 'max-w-[300px] gap-1.5' : 'max-w-[310px] gap-2'
          }`}
        >
          <button
            type="button"
            data-start="true"
            onClick={onStartDay}
            className={`relative overflow-hidden w-full rounded-2xl font-black text-[#3b1506] border-[3px] border-[#fff3c4] shadow-[inset_0_2px_0_rgba(255,255,255,0.55),0_6px_0_#9a5b08,0_16px_28px_rgba(0,0,0,0.55)] active:translate-y-1 transition-transform cursor-pointer ${
              landscapeMode ? 'py-2 text-[19px]' : 'py-2.5 text-[20px]'
            }`}
            style={{
              background: 'linear-gradient(180deg, #ffe066 0%, #f09c1a 100%)',
              fontFamily: "'Cairo', sans-serif",
            }}
          >
            <span
              aria-hidden="true"
              className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/45 to-transparent"
            />
            <span className="relative">ابدأ اليوم {latestDay}</span>
          </button>

          {/* Endless Mode (الشيفت المفتوح) + Story Mode (ستوري مود) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-start-endless="true"
              onClick={onStartEndless}
              className="py-2 px-2 rounded-2xl font-black text-[13.5px] text-[#fff7ed] border-2 border-[#fb923c] shadow-[inset_0_1px_0_rgba(255,237,213,0.28),0_5px_0_#7c2d12,0_12px_20px_rgba(0,0,0,0.45)] active:translate-y-0.5 transition-transform cursor-pointer flex flex-col items-center justify-center leading-tight whitespace-nowrap"
              style={{
                background: 'linear-gradient(180deg, #c2410c 0%, #991b1b 100%)',
                fontFamily: "'Cairo', sans-serif",
              }}
            >
              <span className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#fde047] fill-[#fde047] shrink-0" />
                <span>الشيفت المفتوح</span>
              </span>
              {progress.endlessHighScore > 0 && (
                <span className="mt-0.5 px-1.5 py-0.2 rounded-md bg-[#450a0a]/80 text-[#fde047] text-[9.5px] font-black tabular-nums">
                  أعلى: {progress.endlessHighScore}
                </span>
              )}
            </button>

            <button
              type="button"
              data-story-mode-btn="true"
              data-story-locked={storyModeUnlocked ? 'false' : 'true'}
              aria-disabled={!storyModeUnlocked}
              aria-label={storyModeUnlocked ? 'ستوري مود' : getStoryModeLockedBadgeText(latestDay)}
              onClick={onOpenStoryMode}
              className={`py-2 px-1.5 rounded-2xl font-black text-[13.5px] border-2 active:translate-y-0.5 transition-transform cursor-pointer flex flex-col items-center justify-center leading-tight ${
                storyModeUnlocked
                  ? 'text-[#fdf4ff] border-[#d8b4fe] shadow-[inset_0_1px_0_rgba(245,208,254,0.28),0_5px_0_#3b0764,0_12px_20px_rgba(0,0,0,0.45)]'
                  : 'text-[#e9d5ff]/90 border-[#a78bfa]/55 opacity-92 shadow-[inset_0_1px_0_rgba(245,208,254,0.16),0_5px_0_#240840,0_10px_18px_rgba(0,0,0,0.45)]'
              }`}
              style={{
                background: storyModeUnlocked
                  ? 'linear-gradient(180deg, #7e22ce 0%, #4c1d95 100%)'
                  : 'linear-gradient(180deg, #4b2a6b 0%, #2b1345 100%)',
                fontFamily: "'Cairo', sans-serif",
              }}
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <BookOpen className="w-3.5 h-3.5 text-[#fde047] shrink-0" />
                <span>ستوري مود</span>
              </span>
              {!storyModeUnlocked && (
                <span
                  data-story-lock-badge="true"
                  className="mt-0.5 px-1.5 py-0.5 rounded-md bg-[#1a0930]/85 border border-[#c4b5fd]/30 text-[#fde68a] text-[9px] font-black leading-tight text-center tabular-nums"
                >
                  {getStoryModeLockedBadgeText(latestDay)}
                </span>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-days="true"
              onClick={onOpenDays}
              className="py-2 px-2 rounded-2xl font-extrabold text-[15px] text-[#fff5df] border-2 border-[#f5b82e]/80 shadow-[inset_0_1px_0_rgba(255,238,194,0.2),0_5px_0_#140a05,0_12px_20px_rgba(0,0,0,0.45)] active:translate-y-0.5 transition-transform cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
              style={{
                background: 'linear-gradient(180deg, #3b2012 0%, #24120a 100%)',
                fontFamily: "'Cairo', sans-serif",
              }}
            >
              <CalendarDays className="w-5 h-5 text-[#ffd966]" />
              <span>الأيام</span>
            </button>

            <button
              type="button"
              data-shop="true"
              onClick={onOpenShop}
              className="py-2 px-2 rounded-2xl font-extrabold text-[15px] text-[#fff5df] border-2 border-[#f5b82e]/80 shadow-[inset_0_1px_0_rgba(255,238,194,0.2),0_5px_0_#140a05,0_12px_20px_rgba(0,0,0,0.45)] active:translate-y-0.5 transition-transform cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
              style={{
                background: 'linear-gradient(180deg, #3b2012 0%, #24120a 100%)',
                fontFamily: "'Cairo', sans-serif",
              }}
            >
              <Store className="w-5 h-5 text-[#ffd966]" />
              <span>المتجر</span>
            </button>
          </div>

          {/* Community Credits & Feature Toggles (التحية ✨) */}
          <button
            type="button"
            data-credits-btn="true"
            onClick={onOpenCredits}
            className="w-full py-2 px-3 rounded-2xl font-black text-[13.5px] text-[#fef3c7] border-2 border-[#f5b82e]/85 shadow-[inset_0_1px_0_rgba(255,244,204,0.28),0_4px_0_#3b1c0a,0_10px_18px_rgba(0,0,0,0.45)] active:translate-y-0.5 transition-transform cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            style={{
              background: 'linear-gradient(180deg, #5c2e14 0%, #36190a 100%)',
              fontFamily: "'Cairo', sans-serif",
            }}
          >
            <Sparkles className="w-4 h-4 text-[#fde047]" />
            <span>التحية ✨</span>
            <span className="text-[10.5px] font-bold text-[#f7c873]">(أفكار المتابعين)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
