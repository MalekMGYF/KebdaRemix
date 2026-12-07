export interface StoryPhoneLayoutInput {
  viewportWidth: number;
  viewportHeight: number;
  isRotated90?: boolean;
  stageWidth?: number;
  stageHeight?: number;
}

export interface StoryPhoneLayoutResult {
  isLandscape: boolean;
  widthPx: number;
  heightPx: number;
  maxHeightPx: number;
  compact: boolean;
  bottomOffsetPx: number;
  rightOffsetPx: number;
}

export function computeStoryPhoneLayout({
  viewportWidth,
  viewportHeight,
  isRotated90 = false,
  stageWidth,
  stageHeight,
}: StoryPhoneLayoutInput): StoryPhoneLayoutResult {
  const safeVw = Math.max(240, Math.round(viewportWidth || 844));
  const safeVh = Math.max(240, Math.round(viewportHeight || 390));

  const effWidth =
    stageWidth && stageWidth > 0
      ? Math.round(stageWidth)
      : isRotated90 && safeVh > safeVw
        ? safeVh
        : safeVw;
  const effHeight =
    stageHeight && stageHeight > 0
      ? Math.round(stageHeight)
      : isRotated90 && safeVh > safeVw
        ? safeVw
        : safeVh;

  const isLandscape = effWidth >= effHeight;
  const maxHeightPx = Math.max(240, Math.floor(effHeight * 0.84));
  const targetHeight = Math.floor(effHeight * 0.82);
  const heightPx = Math.max(240, Math.min(440, targetHeight, maxHeightPx));

  const widthPx = isLandscape
    ? Math.max(220, Math.min(270, Math.floor(effWidth * 0.34)))
    : Math.max(240, Math.min(292, Math.floor(effWidth * 0.82)));

  const compact = heightPx < 380;
  const bottomOffsetPx = isLandscape ? (effHeight <= 430 ? 8 : 14) : 14;
  const rightOffsetPx = 12;

  return {
    isLandscape,
    widthPx,
    heightPx,
    maxHeightPx,
    compact,
    bottomOffsetPx,
    rightOffsetPx,
  };
}
