import React, { useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import {
  ButcherShopItem,
  EQUIPMENT_SHOP_ITEMS,
  EquipmentUpgradeId,
  getEquipmentPrice,
  getUnlockableItemsForShop,
  isEquipmentMaxed,
  STORY_BUSINESS_OPTIONS,
  STORY_HOUSING_OPTIONS,
} from './storySave';
import {
  BREAD_SACK_AMOUNT,
  BREAD_SACK_PRICE,
  COLD_DRINK_SALE_BONUS_EGP,
  EXTRAS_CRATE_AMOUNT,
  EXTRAS_CRATE_PRICE,
  getMarketProductsForShop,
  getMeatCratePrice,
  getSleepRecoveryForHousing,
  MAX_BREAD_STOCK,
  MAX_DAILY_SPICE_BONUS_PCT,
  MAX_EXTRAS_STOCK,
  MAX_MEAT_STOCK,
  MEAT_CRATE_AMOUNT,
  MEAT_CRATE_BASE_PRICE,
  QAHWA_TIPS,
} from './storyLifeSim';
import {
  BusinessTier,
  HousingTier,
  StockCrateKind,
  StoryIngredientId,
  StorySaveData,
  StoryShopId,
} from './storyTypes';

interface StoryShopModalProps {
  shopId: StoryShopId;
  save: StorySaveData;
  carryingCrate: boolean;
  onBuyIngredient: (id: StoryIngredientId) => void;
  onBuyStockCrate: (crateType: StockCrateKind) => void;
  onBuyStreetDrink?: () => void;
  onBuyEquipment: (id: EquipmentUpgradeId) => void;
  onBuyBusiness: (tier: BusinessTier) => void;
  onBuyHousing: (tier: HousingTier) => void;
  onBuyMarketProduct: (productId: string) => void;
  onQahwaRestHour: () => void;
  onClose: () => void;
}

const SHOP_HEADERS: Record<StoryShopId, { title: string; subtitle: string; icon: string }> = {
  butcher: {
    title: 'جزارة المعلم 🥩',
    subtitle: 'لحوم بلدي طازة وتوريد الكبدة والسجق والكلاوي لعربيتك',
    icon: '🥩',
  },
  equipment: {
    title: 'محل المعدات والتطويرات 🔧',
    subtitle: 'طوّر الصاج والمعدات لسرعة ومكسب أعلى',
    icon: '🔧',
  },
  broker: {
    title: 'مكتب السمسار 🏠',
    subtitle: 'طوّر مكان شغلك واشتري بيتك عشان ترفع البقشيش وتحقق حلمك',
    icon: '🏠',
  },
  bakery: {
    title: 'فرن ومخبز بلدي 🥖',
    subtitle: 'عيش بلدي وفينو وكيزر سخن طالع من الفرن لمخزون عربيتك',
    icon: '🥖',
  },
  spices: {
    title: 'عطارة أبو الخير 🌶️',
    subtitle: 'خلطات توابل وطحينة ومخلل وشطة ترفع جودة الساندوتشات والبقشيش',
    icon: '🌶️',
  },
  supermarket: {
    title: 'سوبر ماركت البركة 🛒',
    subtitle: 'مشروبات باردة ومياه غازية وسناكس وسلع غذائية للعربية والمطعم',
    icon: '🛒',
  },
  qahwa: {
    title: 'قهوة بلدي الأصيل ☕',
    subtitle: 'شاي بالنعناع، قهوة مظبوط، سحلب، واستراحة القهوجي وركن القهوة',
    icon: '☕',
  },
};

export const StoryShopModal: React.FC<StoryShopModalProps> = ({
  shopId,
  save,
  carryingCrate,
  onBuyIngredient,
  onBuyStockCrate,
  onBuyEquipment,
  onBuyBusiness,
  onBuyHousing,
  onBuyMarketProduct,
  onQahwaRestHour,
  onClose,
}) => {
  const [brokerTab, setBrokerTab] = useState<'business' | 'housing'>('business');
  const [tipIndex, setTipIndex] = useState<number>(() => save.day % QAHWA_TIPS.length);
  const header = SHOP_HEADERS[shopId];
  const flashSaleActive = save.butcherFlashSaleDay === save.day;
  const chatDiscountActive = save.butcherChatDiscountDay === save.day;
  const anyDiscountActive = flashSaleActive || chatDiscountActive;
  const meatCratePrice = getMeatCratePrice(flashSaleActive, chatDiscountActive);
  const activeSpicePct = save.spiceBonusDay === save.day ? (save.spiceBonusPct ?? 0) : 0;
  const coldDrinksCount = save.coldDrinksStock ?? 0;
  const shopUnlockables = getUnlockableItemsForShop(shopId);

  const renderUnlockableCard = (item: ButcherShopItem) => {
    const owned = save.unlockedIngredients.includes(item.id);
    const locked = save.businessTier < item.requiredBusinessTier;
    const canAfford = save.cash >= item.price;

    return (
      <div
        key={item.id}
        data-shop-unlock-item={item.id}
        className={`rounded-2xl border-2 p-3 flex flex-col justify-between gap-2 ${
          locked
            ? 'border-[#7c6148]/40 bg-[#1a0d07]/75 opacity-70'
            : owned
              ? 'border-[#22c55e]/60 bg-[#162717]/80'
              : 'border-[#e6b35a]/50 bg-[#2a150b]/95'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-black text-sm text-[#fff6e5]">{item.name}</h3>
            {owned && (
              <span className="text-[11px] font-black text-[#4ade80] flex items-center gap-0.5 whitespace-nowrap">
                <Check className="w-3.5 h-3.5" /> مفتوح
              </span>
            )}
            {!owned && locked && <Lock className="w-4 h-4 text-[#f5b82e]" />}
          </div>
          <p className="text-[11.5px] text-[#d9bc96] mt-0.5">{item.description}</p>
          {locked && item.lockBadge && (
            <p className="text-[11px] font-black text-[#fbbf24] mt-1">{item.lockBadge}</p>
          )}
        </div>

        {!owned && (
          <button
            type="button"
            disabled={locked || !canAfford}
            onClick={() => onBuyIngredient(item.id)}
            className={`w-full py-1.5 rounded-xl font-black text-xs border transition-transform whitespace-nowrap ${
              locked || !canAfford
                ? 'bg-[#2a1d15] text-[#9e856a] border-[#594433] cursor-not-allowed'
                : 'bg-[#f5b82e] text-[#2b1206] border-[#fff3c4] cursor-pointer active:scale-95'
            }`}
          >
            {locked ? 'مقفول' : `شراء • ${item.price.toLocaleString('en-US')} ج.م`}
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      data-story-shop-modal={shopId}
      data-story-hud-control="true"
      data-modal-root="true"
      dir="rtl"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
      style={{ fontFamily: "'Cairo', sans-serif" }}
    >
      <div
        className="w-full max-w-[780px] max-h-[90%] flex flex-col rounded-[26px] border-[3px] border-[#e6b35a] shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, #331b0e 0%, #1d0e07 100%)',
        }}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#e6b35a]/30 bg-[#231108]">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-black text-[#ffd966] truncate">{header.title}</h2>
            <p className="text-[11px] sm:text-xs font-bold text-[#e6cba5]/85 truncate">{header.subtitle}</p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="px-3 py-1 rounded-xl border border-[#e6b35a]/60 bg-[#180b05] text-[#ffd966] font-black text-sm tabular-nums whitespace-nowrap">
              {save.cash.toLocaleString('en-US')} ج.م
            </div>
            <button
              type="button"
              aria-label="إغلاق المحل"
              onClick={onClose}
              className="w-9 h-9 rounded-xl border border-[#e6b35a]/60 bg-[#3a1f11] text-[#ffd966] flex items-center justify-center cursor-pointer active:scale-95"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Broker 2-Tab Bar */}
        {shopId === 'broker' && (
          <div className="px-4 pt-3 flex items-center gap-2">
            <button
              type="button"
              data-broker-tab="business"
              onClick={() => setBrokerTab('business')}
              className={`flex-1 py-2 px-3 rounded-xl font-black text-sm border-2 transition-colors cursor-pointer whitespace-nowrap ${
                brokerTab === 'business'
                  ? 'bg-[#e6b35a] text-[#281206] border-[#fff1c2]'
                  : 'bg-[#2a150b] text-[#f5dec0] border-[#e6b35a]/35'
              }`}
            >
              أماكن الشغل 🏪
            </button>
            <button
              type="button"
              data-broker-tab="housing"
              onClick={() => setBrokerTab('housing')}
              className={`flex-1 py-2 px-3 rounded-xl font-black text-sm border-2 transition-colors cursor-pointer whitespace-nowrap ${
                brokerTab === 'housing'
                  ? 'bg-[#e6b35a] text-[#281206] border-[#fff1c2]'
                  : 'bg-[#2a150b] text-[#f5dec0] border-[#e6b35a]/35'
              }`}
            >
              السكن والبيت 🏠
            </button>
          </div>
        )}

        {/* Scrollable Grid Body */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll p-4 grid grid-cols-1 sm:grid-cols-2 landscape:grid-cols-2 gap-3"
          style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
        >
          {shopId === 'butcher' && (
            <div className="sm:col-span-2 rounded-2xl border-2 border-[#f5b82e]/70 bg-[#2c160a] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-black text-sm text-[#ffd966]">
                    توريد اللحوم والكبدة الطازة 🥩📦
                  </h3>
                  <p className="text-[11px] font-bold text-[#d9bc96]">
                    مخزون اللحوم والكبدة الحالي: {save.meatStock}/{MAX_MEAT_STOCK} وجبة
                  </p>
                </div>
                {anyDiscountActive && (
                  <span className="text-[11px] font-black text-[#4ade80] whitespace-nowrap">
                    {flashSaleActive ? 'عرض اليوم -30% على اللحمة!' : 'خصم واتس المعلم -25% اليوم! 💬'}
                  </span>
                )}
              </div>

              <button
                type="button"
                data-buy-crate="meat_crate"
                disabled={carryingCrate || save.cash < meatCratePrice}
                onClick={() => onBuyStockCrate('meat_crate')}
                className={`w-full min-h-[46px] p-2.5 rounded-xl border text-right flex items-center justify-between gap-2 transition-transform ${
                  carryingCrate || save.cash < meatCratePrice
                    ? 'bg-[#1e120b] border-[#594433] text-[#9e856a] cursor-not-allowed'
                    : 'bg-[#3d1f0e] border-[#f5b82e] text-[#fff6e5] cursor-pointer active:scale-95'
                }`}
              >
                <span className="text-xs font-black">
                  شراء كبدة (+{MEAT_CRATE_AMOUNT} وجبة) — {meatCratePrice} ج.م 🔴
                </span>
                <span className="text-[11px] font-black text-[#ffd966] tabular-nums whitespace-nowrap">
                  {carryingCrate
                    ? 'فضّي اللي في إيدك الأول'
                    : anyDiscountActive
                      ? `خصم خاص! (بدل ${MEAT_CRATE_BASE_PRICE} ج.م)`
                      : 'شيل القفص لعربيتك 📦'}
                </span>
              </button>
            </div>
          )}

          {shopId === 'butcher' && shopUnlockables.map(renderUnlockableCard)}

          {shopId === 'equipment' &&
            EQUIPMENT_SHOP_ITEMS.map((item) => {
              const maxed = isEquipmentMaxed(item.id, save.equipment);
              const locked = save.businessTier < item.requiredBusinessTier;
              const price = getEquipmentPrice(item, save.equipment);
              const canAfford = save.cash >= price;
              const levelSuffix =
                item.id === 'grill_speed' ? ` (مستوى ${save.equipment.grillSpeedLevel}/3)` : '';

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border-2 p-3 flex flex-col justify-between gap-2 ${
                    locked
                      ? 'border-[#7c6148]/40 bg-[#1a0d07]/75 opacity-70'
                      : maxed
                        ? 'border-[#22c55e]/60 bg-[#162717]/80'
                        : 'border-[#e6b35a]/50 bg-[#2a150b]/95'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-black text-sm text-[#fff6e5]">
                        {item.name}
                        {levelSuffix}
                      </h3>
                      {maxed && (
                        <span className="text-[11px] font-black text-[#4ade80] flex items-center gap-0.5 whitespace-nowrap">
                          <Check className="w-3.5 h-3.5" /> مكتمل
                        </span>
                      )}
                      {!maxed && locked && <Lock className="w-4 h-4 text-[#f5b82e]" />}
                    </div>
                    <p className="text-[11.5px] text-[#d9bc96] mt-0.5">{item.description}</p>
                    {locked && item.lockBadge && (
                      <p className="text-[11px] font-black text-[#fbbf24] mt-1">{item.lockBadge}</p>
                    )}
                  </div>

                  {!maxed && (
                    <button
                      type="button"
                      disabled={locked || !canAfford}
                      onClick={() => onBuyEquipment(item.id)}
                      className={`w-full py-1.5 rounded-xl font-black text-xs border transition-transform whitespace-nowrap ${
                        locked || !canAfford
                          ? 'bg-[#2a1d15] text-[#9e856a] border-[#594433] cursor-not-allowed'
                          : 'bg-[#f5b82e] text-[#2b1206] border-[#fff3c4] cursor-pointer active:scale-95'
                      }`}
                    >
                      {locked ? 'مقفول' : `ترقية • ${price.toLocaleString('en-US')} ج.م`}
                    </button>
                  )}
                </div>
              );
            })}

          {shopId === 'broker' &&
            brokerTab === 'business' &&
            STORY_BUSINESS_OPTIONS.map((opt) => {
              const owned = save.businessTier >= opt.tier;
              const locked = opt.tier > save.businessTier + 1;
              const canAfford = save.cash >= opt.price;

              return (
                <div
                  key={opt.tier}
                  className={`rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-2.5 ${
                    owned
                      ? 'border-[#22c55e]/60 bg-[#162717]/80'
                      : locked
                        ? 'border-[#7c6148]/40 bg-[#1a0d07]/75 opacity-75'
                        : 'border-[#e6b35a]/70 bg-[#2d170b]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-black text-sm text-[#fff6e5]">{opt.name}</h3>
                      {owned && (
                        <span className="text-[11px] font-black text-[#4ade80] whitespace-nowrap">
                          تمتلكه ✅
                        </span>
                      )}
                      {!owned && locked && <Lock className="w-4 h-4 text-[#f5b82e]" />}
                    </div>
                    <p className="text-[11.5px] text-[#d9bc96] mt-0.5">{opt.description}</p>
                    <p className="text-[11px] font-black text-[#ffd966] mt-1">{opt.profitLabel}</p>
                  </div>

                  {!owned && (
                    <button
                      type="button"
                      data-buy-business={opt.tier}
                      disabled={locked || !canAfford}
                      onClick={() => onBuyBusiness(opt.tier)}
                      className={`w-full py-2 rounded-xl font-black text-xs border transition-transform whitespace-nowrap ${
                        locked || !canAfford
                          ? 'bg-[#2a1d15] text-[#9e856a] border-[#594433] cursor-not-allowed'
                          : 'bg-[#f5b82e] text-[#2b1206] border-[#fff3c4] cursor-pointer active:scale-95'
                      }`}
                    >
                      {locked
                        ? 'اشترِ المستوى السابق أولاً 🔒'
                        : `شراء • ${opt.price.toLocaleString('en-US')} ج.م`}
                    </button>
                  )}
                </div>
              );
            })}

          {shopId === 'broker' &&
            brokerTab === 'housing' &&
            STORY_HOUSING_OPTIONS.map((opt) => {
              const owned = save.housingTier >= opt.tier;
              const locked = Boolean(opt.requiresTier3Business && save.businessTier < 3);
              const canAfford = save.cash >= opt.price;
              const isDreamVilla = opt.tier === 3;

              return (
                <div
                  key={opt.tier}
                  className={`rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-2.5 ${
                    owned
                      ? 'border-[#22c55e]/60 bg-[#162717]/80'
                      : locked
                        ? 'border-[#7c6148]/40 bg-[#1a0d07]/75 opacity-75'
                        : isDreamVilla
                          ? 'border-[#fde047] bg-[#3b1c0a]'
                          : 'border-[#e6b35a]/70 bg-[#2d170b]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-black text-sm text-[#fff6e5]">{opt.name}</h3>
                      {owned && (
                        <span className="text-[11px] font-black text-[#4ade80] whitespace-nowrap">
                          تمتلكه ✅
                        </span>
                      )}
                      {!owned && locked && <Lock className="w-4 h-4 text-[#f5b82e]" />}
                    </div>
                    <p className="text-[11.5px] text-[#d9bc96] mt-0.5">{opt.description}</p>
                    <p className="text-[11px] font-black text-[#7dd3fc] mt-1">
                      {getSleepRecoveryForHousing(opt.tier).label}
                      {opt.tipBonusPct > 0 ? ` · +${opt.tipBonusPct}% بقشيش` : ''}
                    </p>
                    {locked && (
                      <p className="text-[11px] font-black text-[#fbbf24] mt-1">
                        يُفتح بعد امتلاك المطعم الكبير 🔒
                      </p>
                    )}
                  </div>

                  {!owned && (
                    <button
                      type="button"
                      data-buy-housing={opt.tier}
                      disabled={locked || !canAfford}
                      onClick={() => onBuyHousing(opt.tier)}
                      className={`w-full py-2 rounded-xl font-black text-xs border transition-transform whitespace-nowrap ${
                        locked || !canAfford
                          ? 'bg-[#2a1d15] text-[#9e856a] border-[#594433] cursor-not-allowed'
                          : isDreamVilla
                            ? 'bg-gradient-to-b from-[#ffe066] to-[#f59e0b] text-[#2b1206] border-[#fff7d6] cursor-pointer active:scale-95'
                            : 'bg-[#f5b82e] text-[#2b1206] border-[#fff3c4] cursor-pointer active:scale-95'
                      }`}
                    >
                      {locked
                        ? 'يُفتح بعد المطعم الكبير 🔒'
                        : isDreamVilla
                          ? `شراء بيت الأحلام والاحتفال 💍 (${opt.price.toLocaleString('en-US')} ج.م)`
                          : `شراء • ${opt.price.toLocaleString('en-US')} ج.م`}
                    </button>
                  )}
                </div>
              );
            })}

          {shopId === 'bakery' && (
            <>
              <div className="sm:col-span-2 rounded-2xl border-2 border-[#f5b82e]/75 bg-[#2c160a] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-black text-sm text-[#ffd966]">
                      شراء وتوريد عيش للعربية 🥖📦
                    </h3>
                    <p className="text-[11px] font-bold text-[#d9bc96]">
                      شيل شنطة العيش الطازة بإيدك وارجع فضّيها في عربيتك لملء المخزون بالكامل!
                    </p>
                  </div>
                  <span
                    data-bakery-bread-stock="true"
                    className="px-3 py-1 rounded-xl border border-[#f5b82e]/60 bg-[#1a0c06] text-sm font-black text-[#fde047] tabular-nums whitespace-nowrap"
                  >
                    {save.breadStock}/{MAX_BREAD_STOCK} رغيف
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-buy-crate="bread_sack"
                    data-buy-bread-kind="fino"
                    disabled={carryingCrate || save.cash < BREAD_SACK_PRICE}
                    onClick={() => onBuyStockCrate('bread_sack')}
                    className={`min-h-[46px] p-2.5 rounded-xl border text-right flex flex-col justify-between gap-1 transition-transform ${
                      carryingCrate || save.cash < BREAD_SACK_PRICE
                        ? 'bg-[#1e120b] border-[#594433] text-[#9e856a] cursor-not-allowed'
                        : 'bg-[#3d1f0e] border-[#f5b82e] text-[#fff6e5] cursor-pointer active:scale-95'
                    }`}
                  >
                    <span className="text-xs font-black">
                      شراء عيش فينو (+{BREAD_SACK_AMOUNT}) — {BREAD_SACK_PRICE} ج.م 🔴
                    </span>
                    <span className="text-[11px] font-bold text-[#ffd966]">
                      {carryingCrate ? 'فضّي اللي في إيدك الأول' : 'شيل شنطة الفينو وفضّيها في عربيتك 🥖'}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-buy-crate="bread_sack"
                    data-buy-bread-kind="baladi"
                    disabled={carryingCrate || save.cash < BREAD_SACK_PRICE}
                    onClick={() => onBuyStockCrate('bread_sack')}
                    className={`min-h-[46px] p-2.5 rounded-xl border text-right flex flex-col justify-between gap-1 transition-transform ${
                      carryingCrate || save.cash < BREAD_SACK_PRICE
                        ? 'bg-[#1e120b] border-[#594433] text-[#9e856a] cursor-not-allowed'
                        : 'bg-[#3d1f0e] border-[#f5b82e] text-[#fff6e5] cursor-pointer active:scale-95'
                    }`}
                  >
                    <span className="text-xs font-black">
                      شراء عيش بلدي (+{BREAD_SACK_AMOUNT}) — {BREAD_SACK_PRICE} ج.م 🔴
                    </span>
                    <span className="text-[11px] font-bold text-[#ffd966]">
                      {carryingCrate ? 'فضّي اللي في إيدك الأول' : 'شيل شنطة البلدي وفضّيها في عربيتك 🫓'}
                    </span>
                  </button>
                </div>
              </div>
              {getMarketProductsForShop('bakery').map((item) => {
                const canAfford = save.cash >= item.price;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border-2 border-[#e6b35a]/55 bg-[#2a150b]/95 p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-black text-sm text-[#fff6e5]">
                          {item.icon} {item.name}
                        </h3>
                      </div>
                      <p className="text-[11.5px] text-[#d9bc96] mt-1">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      data-buy-market-product={item.id}
                      disabled={!canAfford}
                      onClick={() => onBuyMarketProduct(item.id)}
                      className={`w-full py-2 rounded-xl font-black text-xs border transition-transform whitespace-nowrap ${
                        !canAfford
                          ? 'bg-[#2a1d15] text-[#9e856a] border-[#594433] cursor-not-allowed'
                          : 'bg-[#f5b82e] text-[#2b1206] border-[#fff3c4] cursor-pointer active:scale-95'
                      }`}
                    >
                      شراء فوري • {item.price} ج.م
                    </button>
                  </div>
                );
              })}
            </>
          )}

          {shopId === 'spices' && (
            <>
              <div className="sm:col-span-2 rounded-2xl border-2 border-[#f5b82e]/75 bg-[#2c160a] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-black text-sm text-[#ffd966]">
                      مخزون الإضافات والتوابل (طحينة · شطة · مخلل) 🌶️📦
                    </h3>
                    <p className="text-[11px] font-bold text-[#d9bc96]">
                      اشتري كرتونة الإضافات وشيلها لعربيتك عشان الزجاجات والبرطمانات ما تفضاش!
                    </p>
                  </div>
                  <span
                    data-spices-extras-stock="true"
                    className="px-3 py-1 rounded-xl border border-[#f5b82e]/60 bg-[#1a0c06] text-sm font-black text-[#fde047] tabular-nums whitespace-nowrap"
                  >
                    {save.extrasStock ?? MAX_EXTRAS_STOCK}/{MAX_EXTRAS_STOCK}
                  </span>
                </div>
                <button
                  type="button"
                  data-buy-crate="extras_crate"
                  disabled={carryingCrate || save.cash < EXTRAS_CRATE_PRICE}
                  onClick={() => onBuyStockCrate('extras_crate')}
                  className={`w-full min-h-[46px] p-2.5 rounded-xl border text-right flex items-center justify-between gap-2 transition-transform ${
                    carryingCrate || save.cash < EXTRAS_CRATE_PRICE
                      ? 'bg-[#1e120b] border-[#594433] text-[#9e856a] cursor-not-allowed'
                      : 'bg-[#3d1f0e] border-[#f5b82e] text-[#fff6e5] cursor-pointer active:scale-95'
                  }`}
                >
                  <span className="text-xs font-black">
                    شراء إضافات وتوابل (+{EXTRAS_CRATE_AMOUNT}) — {EXTRAS_CRATE_PRICE} ج.م 🔴
                  </span>
                  <span className="text-[11px] font-black text-[#ffd966] whitespace-nowrap">
                    {carryingCrate ? 'فضّي اللي في إيدك الأول' : 'شيل الكرتونة 📦'}
                  </span>
                </button>
              </div>
              <div className="sm:col-span-2 rounded-2xl border-2 border-[#f59e0b]/65 bg-[#2c160a] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-black text-sm text-[#ffd966]">بونص التوابل والبقشيش اليوم 🌶️✨</h3>
                  <p className="text-[11px] font-bold text-[#d9bc96]">
                    بونص التوابل بيتراكم حتى +{MAX_DAILY_SPICE_BONUS_PCT}% على كل ساندوتش تبيعه النهاردة!
                  </p>
                </div>
                <span
                  data-spices-bonus-badge="true"
                  className="px-3 py-1 rounded-xl border border-[#4ade80]/60 bg-[#142619] text-sm font-black text-[#4ade80] tabular-nums whitespace-nowrap"
                >
                  +{activeSpicePct}% / +{MAX_DAILY_SPICE_BONUS_PCT}%
                </span>
              </div>
              {shopUnlockables.map(renderUnlockableCard)}
              {getMarketProductsForShop('spices').map((item) => {
                const maxed = activeSpicePct >= MAX_DAILY_SPICE_BONUS_PCT;
                const canAfford = save.cash >= item.price && !maxed;
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-2.5 ${
                      maxed
                        ? 'border-[#22c55e]/60 bg-[#162717]/80'
                        : 'border-[#e6b35a]/55 bg-[#2a150b]/95'
                    }`}
                  >
                    <div>
                      <h3 className="font-black text-sm text-[#fff6e5]">
                        {item.icon} {item.name}
                      </h3>
                      <p className="text-[11.5px] text-[#d9bc96] mt-1">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      data-buy-market-product={item.id}
                      disabled={!canAfford}
                      onClick={() => onBuyMarketProduct(item.id)}
                      className={`w-full py-2 rounded-xl font-black text-xs border transition-transform whitespace-nowrap ${
                        !canAfford
                          ? 'bg-[#2a1d15] text-[#9e856a] border-[#594433] cursor-not-allowed'
                          : 'bg-[#f5b82e] text-[#2b1206] border-[#fff3c4] cursor-pointer active:scale-95'
                      }`}
                    >
                      {maxed ? 'وصلت لأقصى جودة اليوم ✅' : `شراء الخلطة • ${item.price} ج.م`}
                    </button>
                  </div>
                );
              })}
            </>
          )}

          {shopId === 'supermarket' && (
            <>
              <div className="sm:col-span-2 rounded-2xl border-2 border-[#22c55e]/60 bg-[#17271d] px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-black text-sm text-[#86efac]">
                    طاقتك {Math.round(save.energy)}% · شبعك {Math.round(save.hunger)}%
                  </h3>
                  <p className="text-[11px] font-bold text-[#d1fae5]/85">
                    كل كانز بارد في مخزونك بيتباع أوتوماتيك مع الطلب ويزوّد مكسبك +{COLD_DRINK_SALE_BONUS_EGP} ج.م!
                  </p>
                </div>
                <span
                  data-supermarket-drinks-stock="true"
                  className="px-3 py-1 rounded-xl border border-[#4ade80]/60 bg-[#0d1c13] text-sm font-black text-[#4ade80] tabular-nums whitespace-nowrap"
                >
                  🥫 كانز بارد: {coldDrinksCount}
                </span>
              </div>
              {getMarketProductsForShop('supermarket').map((item) => {
                const canAfford = save.cash >= item.price;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border-2 border-[#e6b35a]/55 bg-[#2a150b]/95 p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <h3 className="font-black text-sm text-[#fff6e5]">
                        {item.icon} {item.name}
                      </h3>
                      <p className="text-[11.5px] text-[#d9bc96] mt-1">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      data-buy-market-product={item.id}
                      disabled={!canAfford}
                      onClick={() => onBuyMarketProduct(item.id)}
                      className={`w-full py-2 rounded-xl font-black text-xs border transition-transform whitespace-nowrap ${
                        !canAfford
                          ? 'bg-[#2a1d15] text-[#9e856a] border-[#594433] cursor-not-allowed'
                          : 'bg-[#f5b82e] text-[#2b1206] border-[#fff3c4] cursor-pointer active:scale-95'
                      }`}
                    >
                      شراء • {item.price} ج.م
                    </button>
                  </div>
                );
              })}
              {shopUnlockables.map(renderUnlockableCard)}
            </>
          )}

          {shopId === 'qahwa' && (
            <>
              <div className="sm:col-span-2 rounded-2xl border-2 border-[#e6b35a]/70 bg-[#2c160a] p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-black text-sm text-[#ffd966]">كلام القهوجي وأخبار الحارة 💬☕</h3>
                    <p className="text-xs font-bold text-[#f7e7ce] mt-1 leading-relaxed">
                      {QAHWA_TIPS[tipIndex % QAHWA_TIPS.length]}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    data-qahwa-rest-btn="true"
                    onClick={onQahwaRestHour}
                    className="flex-1 min-w-[180px] py-2 px-3 rounded-xl border-2 border-[#4ade80]/75 bg-[#183024] text-[#ecfdf5] font-black text-xs cursor-pointer active:scale-95 whitespace-nowrap"
                  >
                    ارتاح ساعة على القهوة (+28% طاقة · +1 ساعة) 🪑
                  </button>
                  <button
                    type="button"
                    data-qahwa-tip-btn="true"
                    onClick={() => setTipIndex((i) => (i + 1) % QAHWA_TIPS.length)}
                    className="py-2 px-3.5 rounded-xl border border-[#e6b35a]/70 bg-[#3d1f0e] text-[#ffd966] font-black text-xs cursor-pointer active:scale-95 whitespace-nowrap"
                  >
                    نصيحة تانية 💬
                  </button>
                </div>
              </div>
              {getMarketProductsForShop('qahwa').map((item) => {
                const canAfford = save.cash >= item.price;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border-2 border-[#e6b35a]/55 bg-[#2a150b]/95 p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <h3 className="font-black text-sm text-[#fff6e5]">
                        {item.icon} {item.name}
                      </h3>
                      <p className="text-[11.5px] text-[#d9bc96] mt-1">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      data-buy-market-product={item.id}
                      disabled={!canAfford}
                      onClick={() => onBuyMarketProduct(item.id)}
                      className={`w-full py-2 rounded-xl font-black text-xs border transition-transform whitespace-nowrap ${
                        !canAfford
                          ? 'bg-[#2a1d15] text-[#9e856a] border-[#594433] cursor-not-allowed'
                          : 'bg-[#f5b82e] text-[#2b1206] border-[#fff3c4] cursor-pointer active:scale-95'
                      }`}
                    >
                      اطلب الآن • {item.price} ج.م
                    </button>
                  </div>
                );
              })}
              {shopUnlockables.map(renderUnlockableCard)}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
