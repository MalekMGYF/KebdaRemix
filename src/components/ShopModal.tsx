import React, { useState } from 'react';
import { Check, Lock, Palette, Sparkles, Store, UtensilsCrossed, X } from 'lucide-react';
import {
  ASSISTANT_COST,
  CART_THEMES,
  COFFEE_COST,
  DRINKS_COOLER_COST,
  getMenuItemRequiredVenueTier,
  getSpecialUpgradeRequiredVenueTier,
  getVenueUnlockRequirementLabel,
  HAWAWSHI_COST,
  MENU_CONFIG,
  MINT_TEA_COST,
  SHOP_MENU_ITEMS,
  SILENT_HUSTLER_COST,
  SpecialUpgradeId,
  VENUE_UPGRADES,
} from '../game/rules';
import { CartThemeId, MenuItemId, PlayerProgress, VenueTier } from '../game/types';
import { CoinIcon, DrinkIcon, HawawshiIcon, MenuItemIcon } from './FoodIcons';

interface ShopModalProps {
  progress: PlayerProgress;
  onBuyVenue: (tier: VenueTier) => void;
  onBuyItem: (item: MenuItemId) => void;
  onBuySpecial: (id: SpecialUpgradeId) => void;
  onBuyOrEquipTheme: (theme: CartThemeId) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  progress,
  onBuyVenue,
  onBuyItem,
  onBuySpecial,
  onBuyOrEquipTheme,
  onClose,
}) => {
  const [tab, setTab] = useState<'venues' | 'menu' | 'themes'>('venues');

  const specialUpgrades: Array<{
    id: SpecialUpgradeId;
    title: string;
    description: string;
    cost: number;
    owned: boolean;
    icon: React.ReactNode;
  }> = [
    {
      id: 'drinks_cooler',
      title: 'ثلاجة المشروبات والعصير 🧊',
      description: 'افتح بيبسي ومية وعصير قصب طازة (+10 ج.م للمشروب)',
      cost: DRINKS_COOLER_COST,
      owned: progress.drinksCoolerUnlocked,
      icon: <DrinkIcon drink="sugarcane" size={30} />,
    },
    {
      id: 'mint_tea',
      title: 'شاي كشري بالنعناع 🫖',
      description: 'براد شاي سخن وكوبايات ونعناع فريش (+10 ج.م)',
      cost: MINT_TEA_COST,
      owned: progress.mintTeaUnlocked,
      icon: <DrinkIcon drink="mint_tea" size={30} />,
    },
    {
      id: 'hawawshi',
      title: 'جريل الحواوشي السخن 🫓',
      description: 'حواوشي بلدي بالضغط والقلب والتقطيع بالسكينة (25 ج.م)',
      cost: HAWAWSHI_COST,
      owned: progress.hawawshiUnlocked,
      icon: <HawawshiIcon size={30} />,
    },
    {
      id: 'coffee',
      title: 'ركن القهوة ☕',
      description: 'سبرتاية وكنكة وفناجين — قهوة سادة / مظبوط / زيادة (20 ج.م + بقشيش) — حصري للمطعم الحديث',
      cost: COFFEE_COST,
      owned: Boolean(progress.coffeeUnlocked),
      icon: <DrinkIcon drink="coffee_mazboot" size={30} />,
    },
    {
      id: 'assistant',
      title: 'تعيين صبي (مساعد) 👨‍🍳',
      description: 'بيقلّب الأكل قبل ما يتحرق وبيغيّر الأنبوبة الفاضية تلقائي!',
      cost: ASSISTANT_COST,
      owned: progress.assistantHired,
      icon: <span className="text-2xl">👨‍🍳</span>,
    },
    {
      id: 'silent_hustler',
      title: 'المنادي الأخرس (مجنون الحارة) 🕺',
      description: 'بيشاور وينط للناس في الشارع من غير كلام ويزود سرعة الزباين +25%!',
      cost: SILENT_HUSTLER_COST,
      owned: Boolean(progress.silentHustlerUnlocked),
      icon: <span className="text-2xl">🕺</span>,
    },
  ];

  return (
    <div
      dir="rtl"
      data-shop-modal="true"
      data-modal-root="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-0 z-50 flex items-center justify-center px-3 sm:px-4"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingBottom: 'var(--safe-bottom)',
        backgroundColor: 'rgba(14, 7, 3, 0.85)',
      }}
    >
      <div
        className="animate-modal-pop w-full max-w-[400px] sm:max-w-[720px] landscape:max-w-[760px] [[data-rotated-90='true']_&]:max-w-[740px] max-h-[90%] flex flex-col rounded-3xl border-[3px] border-[#f5b82e] shadow-[inset_0_1px_0_rgba(255,244,204,0.22),0_22px_52px_rgba(0,0,0,0.78)] overflow-hidden"
        style={{ background: 'linear-gradient(180deg, #311a0f 0%, #1c0e07 100%)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#f5b82e]/30 bg-[#3d2012] shrink-0">
          <div className="flex items-center gap-2">
            <Store className="w-5 h-5 text-[#ffd966]" />
            <h2
              className="text-lg font-black text-[#fff5df]"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              المتجر والتطويرات
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-[#1e0f08] border border-[#f5b82e]/65 rounded-xl px-2.5 py-1">
              <CoinIcon size={16} />
              <span className="text-sm font-black text-[#ffd966] tabular-nums">
                {progress.totalMoney.toLocaleString('en-US')}
              </span>
              <span className="text-[11px] font-bold text-[#f7c873]">ج.م</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المتجر"
              className="w-9 h-9 rounded-xl bg-[#4d2717] border border-[#f5b82e]/55 flex items-center justify-center text-[#fff5df] cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Three Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-2 bg-[#23120a] border-b border-[#f5b82e]/20 shrink-0">
          <button
            type="button"
            data-shop-tab="venues"
            onClick={() => setTab('venues')}
            className={`py-2 px-1.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
              tab === 'venues'
                ? 'bg-[#f5b82e] text-[#351406] shadow'
                : 'bg-[#361d11] text-[#f3d8b0] border border-[#f5b82e]/25'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>المكان</span>
          </button>

          <button
            type="button"
            data-shop-tab="menu"
            onClick={() => setTab('menu')}
            className={`py-2 px-1.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
              tab === 'menu'
                ? 'bg-[#f5b82e] text-[#351406] shadow'
                : 'bg-[#361d11] text-[#f3d8b0] border border-[#f5b82e]/25'
            }`}
          >
            <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
            <span>أصناف ومعدات</span>
          </button>

          <button
            type="button"
            data-shop-tab="themes"
            onClick={() => setTab('themes')}
            className={`py-2 px-1.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
              tab === 'themes'
                ? 'bg-[#f5b82e] text-[#351406] shadow'
                : 'bg-[#361d11] text-[#f3d8b0] border border-[#f5b82e]/25'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>الزينة ✨</span>
          </button>
        </div>

        {/* Scrollable Content (2-column grid in landscape/tablet) */}
        <div
          data-shop-scroll-body="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 kebda-scroll"
          style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 landscape:grid-cols-2 gap-2.5">
          {tab === 'venues' &&
            VENUE_UPGRADES.map((v) => {
              const owned = progress.venueTier >= v.tier;
              const isNext = v.tier === progress.venueTier + 1;
              const canAfford = progress.totalMoney >= v.cost;
              const locked = !owned && !isNext;

              return (
                <div
                  key={v.tier}
                  className={`rounded-2xl p-3 border-2 flex items-center justify-between gap-2.5 ${
                    owned
                      ? 'bg-[#2a3b27]/55 border-[#4ade80]/60'
                      : isNext
                        ? 'bg-[#3b2113] border-[#f5b82e]/75'
                        : 'bg-[#26150d] border-[#593a29]/60 opacity-80'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-black px-1.5 py-0.5 rounded-md bg-[#1a0d07] text-[#ffd966] tabular-nums">
                        مستوى {v.tier + 1}
                      </span>
                      <h3 className="text-sm font-black text-[#fff5df] truncate">{v.arabicName}</h3>
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-[#e6c8a0] leading-snug">
                      {v.description}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {owned ? (
                      <div className="px-2.5 py-1.5 rounded-xl bg-[#166534] border border-[#4ade80] text-[#dcfce7] text-xs font-black flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>مفعل</span>
                      </div>
                    ) : locked ? (
                      <div className="px-2.5 py-1.5 rounded-xl bg-[#2a1911] border border-[#593a29] text-[#a8896c] text-[11px] font-bold flex items-center gap-1">
                        <Lock className="w-3.5 h-3.5" />
                        <span>مقفول</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-buy-venue={v.tier}
                        disabled={!canAfford}
                        onClick={() => onBuyVenue(v.tier)}
                        className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1 tabular-nums transition-transform ${
                          canAfford
                            ? 'bg-[#f5b82e] text-[#351406] border-2 border-[#fff2c2] shadow cursor-pointer active:scale-95'
                            : 'bg-[#3d2518] text-[#b89778] border border-[#6e4a35] cursor-not-allowed'
                        }`}
                      >
                        <CoinIcon size={14} />
                        <span>{v.cost.toLocaleString('en-US')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {tab === 'menu' && (
            <>
              {/* Special Equipment & Staff Upgrades */}
              {specialUpgrades.map((sp) => {
                const requiredTier = getSpecialUpgradeRequiredVenueTier(sp.id);
                const lockedByVenue = !sp.owned && progress.venueTier < requiredTier;
                const unlockLabel = lockedByVenue
                  ? getVenueUnlockRequirementLabel(requiredTier)
                  : null;
                const canAfford = !lockedByVenue && progress.totalMoney >= sp.cost;

                return (
                  <div
                    key={sp.id}
                    data-shop-special-card={sp.id}
                    data-locked-tier={lockedByVenue ? requiredTier : undefined}
                    className={`rounded-2xl p-3 border-2 flex items-center justify-between gap-2.5 transition-opacity ${
                      sp.owned
                        ? 'bg-[#2a3b27]/55 border-[#4ade80]/60'
                        : lockedByVenue
                          ? 'bg-[#21120b] border-[#593a29]/65 opacity-75'
                          : 'bg-[#452414] border-[#fb923c]/75'
                    }`}
                  >
                    <div className="relative w-11 h-11 rounded-xl bg-[#1f110a] border border-[#f5b82e]/35 flex items-center justify-center shrink-0">
                      <div className={lockedByVenue ? 'opacity-45 grayscale' : ''}>{sp.icon}</div>
                      {lockedByVenue && (
                        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#3b1c0e] border border-[#f5b82e]/70 flex items-center justify-center text-[#ffd966] shadow">
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3
                        className={`text-xs font-black ${
                          lockedByVenue ? 'text-[#d4b895]' : 'text-[#fff5df]'
                        }`}
                      >
                        {sp.title}
                      </h3>
                      <p className="mt-0.5 text-[10.5px] font-semibold text-[#e6c8a0]/90 leading-snug">
                        {sp.description}
                      </p>
                      {unlockLabel && (
                        <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#38190d] border border-[#f59e0b]/50 text-[10px] font-black text-[#fbbf24]">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>{unlockLabel}</span>
                        </div>
                      )}
                    </div>
                    <div className="shrink-0">
                      {sp.owned ? (
                        <div className="px-2.5 py-1.5 rounded-xl bg-[#166534] border border-[#4ade80] text-[#dcfce7] text-xs font-black flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>مفتوح</span>
                        </div>
                      ) : lockedByVenue ? (
                        <button
                          type="button"
                          data-buy-special={sp.id}
                          disabled
                          aria-label={`${sp.title} مقفول — ${unlockLabel}`}
                          className="px-2.5 py-2 rounded-xl text-[11px] font-black flex items-center gap-1 bg-[#2a170e] text-[#a8896c] border border-[#593a29] cursor-not-allowed"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>مقفول</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-buy-special={sp.id}
                          disabled={!canAfford}
                          onClick={() => onBuySpecial(sp.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1 tabular-nums transition-transform ${
                            canAfford
                              ? 'bg-[#f5b82e] text-[#351406] border-2 border-[#fff2c2] shadow cursor-pointer active:scale-95'
                              : 'bg-[#3d2518] text-[#b89778] border border-[#6e4a35] cursor-not-allowed'
                          }`}
                        >
                          <CoinIcon size={14} />
                          <span>{sp.cost.toLocaleString('en-US')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Griddle Menu Items */}
              {SHOP_MENU_ITEMS.map((itemId) => {
                const cfg = MENU_CONFIG[itemId];
                const owned = progress.unlockedItems.includes(itemId);
                const requiredTier = getMenuItemRequiredVenueTier(itemId);
                const lockedByVenue = !owned && progress.venueTier < requiredTier;
                const unlockLabel = lockedByVenue
                  ? getVenueUnlockRequirementLabel(requiredTier)
                  : null;
                const canAfford = !lockedByVenue && progress.totalMoney >= cfg.shopCost;

                return (
                  <div
                    key={itemId}
                    data-shop-item-card={itemId}
                    data-locked-tier={lockedByVenue ? requiredTier : undefined}
                    className={`rounded-2xl p-3 border-2 flex items-center justify-between gap-2.5 transition-opacity ${
                      owned
                        ? 'bg-[#2a3b27]/55 border-[#4ade80]/60'
                        : lockedByVenue
                          ? 'bg-[#21120b] border-[#593a29]/65 opacity-75'
                          : 'bg-[#3b2113] border-[#f5b82e]/65'
                    }`}
                  >
                    <div className="relative w-11 h-11 rounded-xl bg-[#1f110a] border border-[#f5b82e]/35 flex items-center justify-center shrink-0">
                      <div className={lockedByVenue ? 'opacity-45 grayscale' : ''}>
                        <MenuItemIcon item={itemId} size={32} />
                      </div>
                      {lockedByVenue && (
                        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#3b1c0e] border border-[#f5b82e]/70 flex items-center justify-center text-[#ffd966] shadow">
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3
                        className={`text-sm font-black ${
                          lockedByVenue ? 'text-[#d4b895]' : 'text-[#fff5df]'
                        }`}
                      >
                        {cfg.arabicName}
                      </h3>
                      <p className="mt-0.5 text-[11px] font-semibold text-[#e6c8a0]/90 leading-snug">
                        {cfg.description}
                      </p>
                      {unlockLabel && (
                        <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#38190d] border border-[#f59e0b]/50 text-[10px] font-black text-[#fbbf24]">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>{unlockLabel}</span>
                        </div>
                      )}
                    </div>

                    <div className="shrink-0">
                      {owned ? (
                        <div className="px-2.5 py-1.5 rounded-xl bg-[#166534] border border-[#4ade80] text-[#dcfce7] text-xs font-black flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>مفتوح</span>
                        </div>
                      ) : lockedByVenue ? (
                        <button
                          type="button"
                          data-buy-item={itemId}
                          disabled
                          aria-label={`${cfg.arabicName} مقفول — ${unlockLabel}`}
                          className="px-2.5 py-2 rounded-xl text-[11px] font-black flex items-center gap-1 bg-[#2a170e] text-[#a8896c] border border-[#593a29] cursor-not-allowed"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>مقفول</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-buy-item={itemId}
                          disabled={!canAfford}
                          onClick={() => onBuyItem(itemId)}
                          className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1 tabular-nums transition-transform ${
                            canAfford
                              ? 'bg-[#f5b82e] text-[#351406] border-2 border-[#fff2c2] shadow cursor-pointer active:scale-95'
                              : 'bg-[#3d2518] text-[#b89778] border border-[#6e4a35] cursor-not-allowed'
                          }`}
                        >
                          <CoinIcon size={14} />
                          <span>{cfg.shopCost.toLocaleString('en-US')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'themes' &&
            CART_THEMES.map((theme) => {
              const owned = progress.unlockedThemes.includes(theme.id);
              const equipped = progress.equippedTheme === theme.id;
              const canAfford = progress.totalMoney >= theme.cost;

              return (
                <div
                  key={theme.id}
                  data-theme-card={theme.id}
                  className={`rounded-2xl p-3 border-2 flex items-center justify-between gap-2.5 ${
                    equipped
                      ? 'bg-[#2a3b27]/65 border-[#4ade80]'
                      : 'bg-[#3b2113] border-[#f5b82e]/65'
                  }`}
                >
                  <div
                    className="w-11 h-11 rounded-xl border-2 border-white/30 flex items-center justify-center shrink-0 text-xl shadow-inner"
                    style={{ backgroundColor: theme.accentHex }}
                  >
                    {theme.id === 'ramadan' ? '🏮' : theme.id === 'neon' ? '⚡' : '🥙'}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-black text-[#fff5df]">{theme.arabicName}</h3>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#e6c8a0] leading-snug">
                      {theme.description}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {equipped ? (
                      <div className="px-2.5 py-1.5 rounded-xl bg-[#166534] border border-[#4ade80] text-[#dcfce7] text-xs font-black flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>مفعّل</span>
                      </div>
                    ) : owned ? (
                      <button
                        type="button"
                        data-equip-theme={theme.id}
                        onClick={() => onBuyOrEquipTheme(theme.id)}
                        className="px-3 py-2 rounded-xl bg-[#0284c7] border border-[#bae6fd] text-white text-xs font-black cursor-pointer active:scale-95"
                      >
                        تفعيل
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-buy-theme={theme.id}
                        disabled={!canAfford}
                        onClick={() => onBuyOrEquipTheme(theme.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1 tabular-nums transition-transform ${
                          canAfford
                            ? 'bg-[#f5b82e] text-[#351406] border-2 border-[#fff2c2] shadow cursor-pointer active:scale-95'
                            : 'bg-[#3d2518] text-[#b89778] border border-[#6e4a35] cursor-not-allowed'
                        }`}
                      >
                        <CoinIcon size={14} />
                        <span>{theme.cost.toLocaleString('en-US')}</span>
                      </button>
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

