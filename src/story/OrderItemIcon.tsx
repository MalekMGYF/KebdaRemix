import React from 'react';
import { LiveBreadKind, LiveMeatKind, LiveToppingKind } from './liveCookingLogic';

export type OrderIconKind = LiveBreadKind | LiveMeatKind | LiveToppingKind;

interface OrderItemIconProps {
  kind: OrderIconKind;
  size?: number;
  className?: string;
}

/**
 * Crisp inline vector icons for Egyptian Kebda Cart orders (breads, meats, toppings).
 * 100% offline, instant-read at 14px-18px with warm Egyptian street-food palette.
 */
export const OrderItemIcon: React.FC<OrderItemIconProps> = ({
  kind,
  size = 15,
  className = 'shrink-0',
}) => {
  switch (kind) {
    case 'fino':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="2.5" y="7" width="19" height="10" rx="5" fill="#E6A44C" stroke="#7C4312" strokeWidth="1.6" />
          <path d="M7 9.2L9.5 14.8M11.5 9.2L14 14.8M16 9.5L17.8 14.2" stroke="#FEF3C7" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'baladi':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="#E8C68A" stroke="#854D1C" strokeWidth="1.6" />
          <circle cx="9.2" cy="9.5" r="1.1" fill="#A16207" />
          <circle cx="14.8" cy="10.2" r="1.2" fill="#A16207" />
          <circle cx="11.5" cy="14.8" r="1.2" fill="#A16207" />
          <circle cx="15.2" cy="14.4" r="0.9" fill="#A16207" />
        </svg>
      );
    case 'kebda':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4.5 14.5C4.5 10 8 6.5 13 6.5C17.5 6.5 20 9.5 19.5 13.5C19 17.2 15.2 18.5 10.5 18.2C6.8 18 4.5 16.8 4.5 14.5Z" fill="#7C2D12" stroke="#FDBA74" strokeWidth="1.4" />
          <rect x="8.5" y="10" width="3.2" height="2.4" rx="0.8" fill="#16A34A" />
          <rect x="13.5" y="12.2" width="3" height="2.2" rx="0.8" fill="#22C55E" />
          <circle cx="12" cy="15.2" r="1.1" fill="#FEF3C7" />
        </svg>
      );
    case 'sogoq':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5.5 16.5C5.5 10.5 10.5 5.5 16.5 5.5" stroke="#C2410C" strokeWidth="5.4" strokeLinecap="round" />
          <path d="M5.5 16.5C5.5 10.5 10.5 5.5 16.5 5.5" stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="2 4.5" />
          <path d="M9.5 18.8C11.2 14.5 14.5 11.2 18.8 9.5" stroke="#9A3412" strokeWidth="4.2" strokeLinecap="round" />
        </svg>
      );
    case 'kalawi':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <ellipse cx="9.2" cy="11.5" rx="4.6" ry="3.4" transform="rotate(-24 9.2 11.5)" fill="#9F1239" stroke="#FDA4AF" strokeWidth="1.3" />
          <ellipse cx="15" cy="14" rx="4.6" ry="3.4" transform="rotate(18 15 14)" fill="#881337" stroke="#FDA4AF" strokeWidth="1.3" />
        </svg>
      );
    case 'kofta':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <line x1="3" y1="21" x2="21" y2="3" stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="6.2" y="9.2" width="11.6" height="5.6" rx="2.8" transform="rotate(-45 12 12)" fill="#78350F" stroke="#F59E0B" strokeWidth="1.3" />
          <path d="M9.2 11.5L12.5 14.8M11.6 9.1L14.9 12.4" stroke="#451A03" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'tahina':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#FEF9C3" stroke="#D97706" strokeWidth="1.5" />
          <path d="M12 7.2C14.8 7.2 16.5 9.2 16.5 11.8C16.5 14.6 14.2 16.5 11.5 16.5C9.2 16.5 7.8 14.8 7.8 12.8C7.8 11 9.2 9.8 11.1 9.8C12.5 9.8 13.4 10.7 13.4 12" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'pickles':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="9.5" cy="13.5" r="5" fill="#16A34A" stroke="#DCFCE7" strokeWidth="1.4" />
          <circle cx="9.5" cy="13.5" r="2" fill="#86EFAC" />
          <circle cx="15.4" cy="9.5" r="4.2" fill="#F97316" stroke="#FFEDD5" strokeWidth="1.3" />
          <circle cx="15.4" cy="9.5" r="1.5" fill="#FED7AA" />
        </svg>
      );
    case 'shatta':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M16.5 6.5C18.5 11.2 15.8 17.8 7.2 19.2C5.8 19.4 5.2 18.2 6.2 17.2C10.5 14 12.2 10.6 13 6.8C13.4 5.2 15.8 4.8 16.5 6.5Z" fill="#EF4444" stroke="#FEE2E2" strokeWidth="1.3" />
          <path d="M14.8 5.5C15.2 3.8 16.8 3 18.4 3.4" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
};
