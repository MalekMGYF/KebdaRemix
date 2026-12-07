import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      dir="rtl"
      role="status"
      data-offline-indicator="true"
      className="fixed z-[70] pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[#fde047]/70 bg-[#2b150b]/95 text-[#fef3c7] text-[10.5px] font-black shadow-[0_6px_16px_rgba(0,0,0,0.55)]"
      style={{
        bottom: 'calc(var(--safe-bottom) + 6px)',
        left: 'max(10px, var(--safe-left))',
      }}
    >
      <WifiOff className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
      <span>وضع الأوفلاين — كل الملفات والخطوط شغالة محلياً</span>
    </div>
  );
};
