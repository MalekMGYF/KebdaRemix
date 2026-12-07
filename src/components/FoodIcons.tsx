import React from 'react';
import { BreadType, DrinkType, MenuItemId } from '../game/types';

export const MenuItemIcon: React.FC<{ item: MenuItemId; size?: number }> = ({ item, size = 28 }) => {
  switch (item) {
    case 'kebda':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="4" y="13" width="12" height="9" rx="2.5" fill="#6b341e" stroke="#2d140a" strokeWidth="1.6" />
          <rect x="15" y="10" width="12" height="9" rx="2.5" fill="#522614" stroke="#2d140a" strokeWidth="1.6" />
          <rect x="11" y="18" width="13" height="9" rx="2.5" fill="#7a3d24" stroke="#2d140a" strokeWidth="1.6" />
          <circle cx="24" cy="21" r="3.6" fill="#32a840" stroke="#185a20" strokeWidth="1.3" />
          <circle cx="24" cy="21" r="1.2" fill="#bbf7d0" />
        </svg>
      );
    case 'sogoq':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="5" y="10" width="22" height="7" rx="3.5" transform="rotate(-14 5 10)" fill="#b83b22" stroke="#5c1a0e" strokeWidth="1.6" />
          <rect x="9" y="18" width="22" height="7" rx="3.5" transform="rotate(10 9 18)" fill="#d64a2c" stroke="#5c1a0e" strokeWidth="1.6" />
          <circle cx="11" cy="25" r="2.8" fill="#32a840" stroke="#185a20" strokeWidth="1.2" />
        </svg>
      );
    case 'kofta':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="6" y="9" width="24" height="6.5" rx="3.2" transform="rotate(-10 6 9)" fill="#5c311c" stroke="#2b140a" strokeWidth="1.6" />
          <rect x="7" y="19" width="24" height="6.5" rx="3.2" transform="rotate(-6 7 19)" fill="#6e3c23" stroke="#2b140a" strokeWidth="1.6" />
          <path d="M13 10L15 15M20 9L22 14M14 20L16 25M21 19L23 24" stroke="#2b140a" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'kalawi':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M10 14C10 9.5 16 8 19.5 11.5C21.5 13.5 19 16 17 16.5C15 17 15.5 20.5 13 21.5C9.5 22.8 10 17.5 10 14Z" fill="#7d3228" stroke="#3b120e" strokeWidth="1.6" />
          <path d="M18 17.5C18 13 24.5 12 27 16C28.8 18.8 25.5 22 23 22C20.5 22 21.5 26 18.5 26C15.5 26 18 20.5 18 17.5Z" fill="#943c30" stroke="#3b120e" strokeWidth="1.6" />
          <circle cx="13.5" cy="24" r="3" fill="#fef3c7" stroke="#b45309" strokeWidth="1.2" />
        </svg>
      );
    case 'fries':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="9" y="7" width="4" height="16" rx="1.5" transform="rotate(-8 9 7)" fill="#facc15" stroke="#92400e" strokeWidth="1.3" />
          <rect x="16" y="5" width="4" height="17" rx="1.5" fill="#fde047" stroke="#92400e" strokeWidth="1.3" />
          <rect x="23" y="8" width="4" height="15" rx="1.5" transform="rotate(9 23 8)" fill="#eab308" stroke="#92400e" strokeWidth="1.3" />
          <path d="M8 17H28L25.5 30H10.5L8 17Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M14 23H22" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'smoked_sogoq':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M11 8C11 6 13 5 13 4M19 7C19 5 21 4 21 3M26 9C26 7 28 6 28 5" stroke="#cbd5e1" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="5" y="13" width="22" height="7" rx="3.5" transform="rotate(-12 5 13)" fill="#7c2d12" stroke="#3b1106" strokeWidth="1.6" />
          <rect x="9" y="21" width="22" height="7" rx="3.5" transform="rotate(9 9 21)" fill="#991b1b" stroke="#3b1106" strokeWidth="1.6" />
        </svg>
      );
    case 'kebda_radda':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="5" y="11" width="24" height="12" rx="5" transform="rotate(-8 5 11)" fill="#ca8a04" stroke="#713f12" strokeWidth="1.7" />
          <circle cx="12" cy="17" r="1.2" fill="#fef08a" />
          <circle cx="18" cy="15" r="1.2" fill="#fef08a" />
          <circle cx="22" cy="18" r="1.2" fill="#fef08a" />
          <circle cx="26" cy="25" r="5" fill="#fde047" stroke="#a16207" strokeWidth="1.4" />
          <path d="M26 20V30M21 25H31" stroke="#ca8a04" strokeWidth="1.1" />
        </svg>
      );
    case 'kebd_qawanes':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <ellipse cx="13" cy="15" rx="6.5" ry="5" fill="#6b211a" stroke="#2d0c09" strokeWidth="1.6" />
          <ellipse cx="23" cy="17" rx="6.5" ry="5" fill="#882d20" stroke="#2d0c09" strokeWidth="1.6" />
          <ellipse cx="17" cy="24" rx="6.5" ry="4.8" fill="#5c2418" stroke="#2d0c09" strokeWidth="1.6" />
          <circle cx="25" cy="24" r="3" fill="#fef3c7" stroke="#b45309" strokeWidth="1.2" />
        </svg>
      );
    case 'burger':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M6 16C6 10 11 7 18 7C25 7 30 10 30 16H6Z" fill="#d98b34" stroke="#78350f" strokeWidth="1.6" />
          <circle cx="13" cy="11.5" r="1" fill="#fef3c7" />
          <circle cx="18.5" cy="10" r="1" fill="#fef3c7" />
          <circle cx="23.5" cy="12" r="1" fill="#fef3c7" />
          <path d="M5 18.5C8 17 11 20 14 18.5C17 17 20 20 23 18.5C26 17 29 19.5 31 18.5" stroke="#22c55e" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="6" y="20.5" width="24" height="5" rx="2.5" fill="#5c2814" stroke="#2b1108" strokeWidth="1.4" />
          <rect x="8" y="19" width="20" height="2.4" rx="1" fill="#ef4444" />
          <path d="M7 26.5H29C29 29 27 30.5 24 30.5H12C9 30.5 7 29 7 26.5Z" fill="#d98b34" stroke="#78350f" strokeWidth="1.6" />
        </svg>
      );
  }
};

export const HawawshiIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <path
      d="M5 23C5 13 11 8 18 8C25 8 31 13 31 23H5Z"
      fill="#c9853b"
      stroke="#6b3410"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M8 23H28V26.5C28 28 26.5 29 24.5 29H11.5C9.5 29 8 28 8 26.5V23Z" fill="#6e2e16" stroke="#3b1408" strokeWidth="1.5" />
    <path d="M12 13L15 19M18 11.5L18 19M24 13L21 19" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="13" cy="26" r="1.4" fill="#22c55e" />
    <circle cx="22.5" cy="26" r="1.4" fill="#ef4444" />
  </svg>
);

export const ChiliBadgeIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path
      d="M19 6C19 6 22 9 21 15C20 21 14 24 8 23C6.5 22.8 6.5 21 8 20C11.5 18 14 14.5 14.5 10C14.8 7.5 16.8 6 19 6Z"
      fill="#ef4444"
      stroke="#7f1d1d"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M18.5 6C19.5 4 21.5 3.5 23 4" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const DrinkIcon: React.FC<{ drink: DrinkType; size?: number }> = ({ drink, size = 26 }) => {
  if (drink === 'pepsi') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect x="14.5" y="4" width="7" height="3.5" rx="1.2" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.3" />
        <path d="M14 7.5H22L24 13V30C24 31.5 22.8 32.5 21 32.5H15C13.2 32.5 12 31.5 12 30V13L14 7.5Z" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1.6" />
        <rect x="12.5" y="15.5" width="11" height="7" fill="#ffffff" />
        <circle cx="18" cy="19" r="2.8" fill="#dc2626" />
        <path d="M15.4 19.5C16.8 18.2 19.2 18.2 20.6 19.5" stroke="#2563eb" strokeWidth="1.6" />
      </svg>
    );
  }
  if (drink === 'water') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect x="14.5" y="4" width="7" height="3.5" rx="1.2" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.3" />
        <path d="M14 7.5H22L24 13V30C24 31.5 22.8 32.5 21 32.5H15C13.2 32.5 12 31.5 12 30V13L14 7.5Z" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.6" />
        <rect x="12.5" y="16" width="11" height="5.5" fill="#0284c7" />
        <path d="M14.5 19H21.5" stroke="#e0f2fe" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (drink === 'sugarcane') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M10 10H26L23.5 31H12.5L10 10Z" fill="#bef264" stroke="#4d7c0f" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M10.5 11.5C12.5 9.5 15.5 9.5 18 11C20.5 9.5 23.5 9.5 25.5 11.5V14.5H10.5V11.5Z" fill="#fef9c3" />
        <path d="M21 4L18.5 13" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (drink === 'coffee_sada' || drink === 'coffee_mazboot' || drink === 'coffee_ziyada') {
    const foamColor =
      drink === 'coffee_sada' ? '#3b1d0d' : drink === 'coffee_mazboot' ? '#6b3a1e' : '#a16236';
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        {/* Porcelain saucer */}
        <ellipse cx="17.5" cy="29.5" rx="12" ry="3.2" fill="#e7e5e4" stroke="#78350f" strokeWidth="1.4" />
        {/* Finjan handle */}
        <path d="M25 16.5C28.8 16.5 29.5 22.5 25 23.5" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        {/* Traditional white/gold Egyptian finjan cup */}
        <path d="M9.5 13H25.5L23.5 26.5C23 28.2 21.2 29 17.5 29C13.8 29 12 28.2 11.5 26.5L9.5 13Z" fill="#fffbeb" stroke="#92400e" strokeWidth="1.6" strokeLinejoin="round" />
        {/* Gold decorative rim stripe */}
        <path d="M10.4 17H24.6" stroke="#f59e0b" strokeWidth="1.6" />
        {/* Rich Arabic coffee crema surface */}
        <ellipse cx="17.5" cy="13.2" rx="7.6" ry="2.4" fill={foamColor} stroke="#451a03" strokeWidth="1.2" />
        {/* Rising warm steam */}
        <path d="M14.5 8.5C14.5 7 16 6.5 16 5M20 8.5C20 7 21.5 6.5 21.5 5" stroke="#fed7aa" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  // Egyptian Mint Tea (شاي كشري بالنعناع)
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M11 11H25L23 30.5H13L11 11Z" fill="#b45309" stroke="#78350f" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M12 14H24L22.5 29H13.5L12 14Z" fill="#9a3412" />
      <path d="M17.5 13.5C15 10.5 12.5 9.5 11.5 11.5C10.8 13 13 15 16.5 15.5" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
      <path d="M18.5 13.5C21 10 23.5 9.5 24.5 11.5C25 13 22.8 15 19.2 15.5" fill="#4ade80" stroke="#14532d" strokeWidth="1.2" />
      <path d="M15 6C15 4.5 16.5 4 16.5 3M21 6.5C21 5 22.5 4.5 22.5 3.5" stroke="#fed7aa" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
};

export const BreadIcon: React.FC<{ bread: BreadType; size?: number }> = ({ bread, size = 24 }) => {
  if (bread === 'baladi') {
    return (
      <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <circle cx="14" cy="14" r="10.5" fill="#d9a86c" stroke="#784421" strokeWidth="1.8" />
        <circle cx="14" cy="14" r="6.8" fill="#eac491" stroke="#b37c42" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
        <circle cx="11" cy="12" r="1.2" fill="#8f5829" />
        <circle cx="17" cy="15.5" r="1.3" fill="#8f5829" />
      </svg>
    );
  }
  if (bread === 'kaiser') {
    return (
      <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M4 17C4 10.5 8.5 6.5 14 6.5C19.5 6.5 24 10.5 24 17H4Z" fill="#d98b34" stroke="#78350f" strokeWidth="1.8" />
        <rect x="4.5" y="18" width="19" height="4" rx="2" fill="#c77926" stroke="#78350f" strokeWidth="1.6" />
        <circle cx="10.5" cy="11.5" r="1.1" fill="#fffbeb" />
        <circle cx="14" cy="9.8" r="1.1" fill="#fffbeb" />
        <circle cx="17.8" cy="12" r="1.1" fill="#fffbeb" />
      </svg>
    );
  }
  // Fino long soft roll
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="3" y="9" width="22" height="10" rx="5" transform="rotate(-16 14 14)" fill="#e39e44" stroke="#7c4212" strokeWidth="1.8" />
      <path d="M9 11L12 14M14 9.5L17 12.5M19 8.5L21.5 11" stroke="#fff3d6" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
};

export const TahinaBadgeIcon: React.FC<{ wantsTahina: boolean; size?: number }> = ({
  wantsTahina,
  size = 22,
}) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path
      d="M14 4C14 4 7 12.2 7 17.2C7 21.1 10.1 24 14 24C17.9 24 21 21.1 21 17.2C21 12.2 14 4 14 4Z"
      fill={wantsTahina ? '#fff9eb' : '#d6cfc4'}
      stroke={wantsTahina ? '#c88d2c' : '#78716c'}
      strokeWidth="2"
    />
    {wantsTahina ? (
      <path d="M11 16.5C11 19 12.5 20.5 14.5 20.5" stroke="#e4b357" strokeWidth="2" strokeLinecap="round" />
    ) : (
      <path d="M5 5L23 23" stroke="#dc2626" strokeWidth="2.8" strokeLinecap="round" />
    )}
  </svg>
);

export const PicklesBagIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    {/* Tied top ears of clear plastic pouch */}
    <path
      d="M14 5L17.5 10L21.5 5.5L20 10.5H15.5L14 5Z"
      fill="#e2e8f0"
      stroke="#64748b"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Translucent plastic bag body */}
    <path
      d="M14.5 10.5H21.5L28 28.5C28.4 29.7 27.5 31 26.2 31H9.8C8.5 31 7.6 29.7 8 28.5L14.5 10.5Z"
      fill="#f8fafc"
      fillOpacity="0.88"
      stroke="#94a3b8"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Colorful Egyptian mixed pickles inside: pink turnip, yellow lemon, green chili, orange carrot */}
    <rect x="11.5" y="21" width="5.5" height="5.5" rx="1.2" transform="rotate(-12 11.5 21)" fill="#f472b6" stroke="#9d174d" strokeWidth="0.9" />
    <circle cx="21.5" cy="24.5" r="3.4" fill="#fde047" stroke="#a16207" strokeWidth="0.9" />
    <rect x="15.5" y="18" width="5.2" height="5" rx="1.2" transform="rotate(14 15.5 18)" fill="#4ade80" stroke="#166534" strokeWidth="0.9" />
    <rect x="18" y="24.2" width="5" height="4.2" rx="1" transform="rotate(-8 18 24.2)" fill="#fb923c" stroke="#9a3412" strokeWidth="0.9" />
    <rect x="13" y="25.2" width="4.4" height="3.8" rx="1" fill="#f9a8d4" stroke="#9d174d" strokeWidth="0.8" />
    {/* Subtle bag twist line */}
    <path d="M14.2 11H21.8" stroke="#64748b" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const FireRefillIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12.6 2.5C12.6 2.5 16.8 6.4 16.8 10.6C16.8 11.7 16.4 12.6 15.8 13.4C16.7 12.8 17.4 11.7 17.7 10.5C19.2 12 20 14 20 16C20 20.1 16.4 22.5 12 22.5C7.6 22.5 4 19.6 4 15.4C4 11.6 6.7 8.4 9.2 6.2C9.2 7.8 9.8 9 10.6 9.8C10.1 7.2 10.9 4.5 12.6 2.5Z"
      fill="#f97316"
      stroke="#7c2d12"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M12 12.5C13.6 14 14.5 15.6 14.5 17.3C14.5 18.8 13.4 20 12 20C10.6 20 9.5 18.8 9.5 17.3C9.5 15.8 10.5 14.2 12 12.5Z"
      fill="#fef08a"
    />
  </svg>
);

export const SpiceRefillIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="7" y="7" width="10" height="13" rx="3" fill="#f59e0b" stroke="#78350f" strokeWidth="1.6" />
    <rect x="8.5" y="4" width="7" height="3.5" rx="1.2" fill="#fcd34d" stroke="#78350f" strokeWidth="1.4" />
    <circle cx="10.5" cy="13" r="1.2" fill="#fef3c7" />
    <circle cx="13.5" cy="15.5" r="1.2" fill="#b91c1c" />
    <circle cx="11.5" cy="17" r="1" fill="#15803d" />
  </svg>
);

export const CoinIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#f5b82e" stroke="#8a5a08" strokeWidth="2" />
    <circle cx="12" cy="12" r="7" fill="#ffd966" />
    <path d="M12 7.5V16.5M9.5 10.5H14.5M9.5 13.5H14.5" stroke="#8a5a08" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const StarIcon: React.FC<{ filled: boolean; size?: number }> = ({ filled, size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path
      d="M14 2.5L17.4 9.5L25 10.6L19.5 16L20.8 23.6L14 20L7.2 23.6L8.5 16L3 10.6L10.6 9.5L14 2.5Z"
      fill={filled ? '#fbbf24' : '#3a2c24'}
      stroke={filled ? '#92400e' : '#5c463a'}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);

export const TitleEnamelEmblem: React.FC = () => (
  <div className="relative flex flex-col items-center select-none">
    {/* New Custom Game App Icon Emblem */}
    <div className="relative -mb-3.5 z-10 w-16 h-16 rounded-[18px] overflow-hidden border-[2.5px] border-[#ffd966] shadow-[0_10px_22px_rgba(24,8,2,0.72)] bg-[#a8241d]">
      <img
        src="./app-icon.png"
        alt="أيقونة ملك الكبدة"
        className="w-full h-full object-cover"
        draggable={false}
      />
    </div>
    <div
      className="relative px-7 pt-5 pb-3.5 rounded-2xl border-[3px] border-[#f5b82e] shadow-[0_12px_28px_rgba(32,12,4,0.62)]"
      style={{
        background: 'linear-gradient(180deg, #b82921 0%, #871a14 100%)',
      }}
    >
      <div className="absolute inset-[5px] rounded-xl border border-[#f5b82e]/50 pointer-events-none" />
      <h1
        className="text-[42px] leading-none font-black tracking-tight text-[#fff5df] text-center"
        style={{
          fontFamily: "'Cairo', sans-serif",
          textShadow: '0 3px 0 #4a120a, 0 6px 14px rgba(0,0,0,0.45)',
        }}
      >
        ملك الكبدة
      </h1>
      <div className="mt-1.5 flex items-center justify-center gap-2">
        <span className="h-[2px] w-7 bg-[#f5b82e]/75 rounded-full" />
        <span
          className="text-xs font-extrabold tracking-[0.22em] uppercase text-[#ffd978]"
          style={{ fontFamily: "'Cairo', sans-serif" }}
        >
          KEBDA KING
        </span>
        <span className="h-[2px] w-7 bg-[#f5b82e]/75 rounded-full" />
      </div>
    </div>
  </div>
);
