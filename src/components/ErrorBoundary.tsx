import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="w-screen h-[100dvh] bg-[#1a0b05] text-[#fff7e6] flex items-center justify-center p-6"
        style={{ fontFamily: "'Cairo', sans-serif" }}
      >
        <div className="w-full max-w-md rounded-3xl border-2 border-[#f5b82e]/80 bg-[#2b150b] p-6 text-center space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.7)]">
          <div className="text-3xl">⚠️</div>
          <h2 className="text-xl font-black text-[#ffd966]">حصل خطأ غير متوقع</h2>
          <p className="text-xs font-bold text-[#fde7c0]/85 leading-relaxed">
            تقدمك محفوظ بأمان على جهازك. تقدر تعيد تشغيل الشاشة فوراً.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full py-2.5 rounded-2xl bg-[#f59e0b] text-[#2b1005] font-black text-sm border-2 border-[#fef3c7] cursor-pointer active:scale-95 transition-transform"
          >
            إعادة تحميل اللعبة 🔄
          </button>
        </div>
      </div>
    );
  }
}
