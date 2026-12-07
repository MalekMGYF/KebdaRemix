export interface StageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CameraRigSolution {
  isLandscape: boolean;
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

/**
 * Converts browser client coordinates (clientX, clientY) into Three.js NDC (-1..+1),
 * accurately compensating when the game stage is CSS-rotated 90° clockwise for
 * landscape play on portrait-locked mobile viewports.
 */
export function mapClientToStageNdc(
  clientX: number,
  clientY: number,
  rect: StageRect,
  rotated90: boolean,
): { x: number; y: number } {
  const safeW = Math.max(rect.width, 1);
  const safeH = Math.max(rect.height, 1);

  if (!rotated90) {
    const u = (clientX - rect.left) / safeW;
    const v = (clientY - rect.top) / safeH;
    return {
      x: u * 2 - 1,
      y: -(v * 2 - 1),
    };
  }

  // Stage is rotated +90deg clockwise:
  // - Stage local +X (left -> right) maps along screen +Y (top -> bottom)
  // - Stage local +Y (top -> bottom) maps along screen -X (right -> left)
  const u = (clientY - rect.top) / safeH;
  const v = 1 - (clientX - rect.left) / safeW;
  return {
    x: u * 2 - 1,
    y: -(v * 2 - 1),
  };
}

/**
 * Converts screen-space pointer drag deltas into stage-local deltas,
 * so horizontal shakes (spices, chili, hawawshi flip) and vertical flicks
 * (Pepsi cap up-swipe, hawawshi knife down-swipe) match the rotated visual axes.
 */
export function mapScreenDeltaToStageDelta(
  dx: number,
  dy: number,
  rotated90: boolean,
): { dx: number; dy: number } {
  if (!rotated90) return { dx, dy };
  return { dx: dy, dy: dx === 0 ? 0 : -dx };
}

/**
 * Computes first-person chef camera position, target, and vertical FOV for both
 * Portrait (9:16) and Landscape (16:9 / wide phone) aspect ratios so all griddle slots,
 * side stations, under-counter tools (Pyrosol/Aziza/Gas), and customer faces stay cleanly framed.
 */
export function computeCameraRigSolution(
  aspect: number,
  counterWidth: number,
  minX: number,
  maxX: number,
  counterY: number,
): CameraRigSolution {
  const safeAspect = Math.max(0.35, aspect);
  const extraW = Math.max(0, counterWidth - 1.54);
  const centerBiasX = Math.max(-0.08, Math.min(0.08, (minX + maxX) * 0.45));
  const isLandscape = safeAspect > 1.05;

  if (isLandscape) {
    // Wide panoramic chef framing: keeps both the under-counter shelf (Pyrosol/Aziza/Gas)
    // and the customer's face/order bubble comfortably inside shorter landscape height,
    // while showing the full width of the cart + side stations + lively street.
    const posX = centerBiasX;
    const posY = 1.65 + extraW * 0.12;
    const posZ = 1.40 + extraW * 0.46;
    const lookX = centerBiasX * 0.65;
    const lookY = 0.99;
    const lookZ = -0.34 - extraW * 0.04;

    const distToMid = Math.hypot(posY - counterY, posZ + 0.14);
    const neededHalfW = (maxX - minX) * 0.5 + 0.16;
    const tanHalfFovForWidth = neededHalfW / Math.max(0.35, distToMid * safeAspect);
    const widthFov = (2 * Math.atan(tanHalfFovForWidth) * 180) / Math.PI;
    // Maintain generous vertical framing (61..68 deg) so top & bottom never crop even on 20:9 landscape
    const fov = Math.max(61, Math.min(69, Math.max(63, widthFov)));

    return {
      isLandscape: true,
      posX,
      posY,
      posZ,
      lookX,
      lookY,
      lookZ,
      fov,
    };
  }

  // Portrait framing (unchanged proven calibration for mobile & 9:16 desktop shell)
  const narrowBoost = Math.max(0, 0.5 - safeAspect);
  const posX = centerBiasX;
  const posY = 1.74 + extraW * 0.18 + narrowBoost * 0.24;
  const posZ = 1.30 + extraW * 0.78 + narrowBoost * 0.72;
  const lookX = centerBiasX * 0.65;
  const lookY = 0.94 + narrowBoost * 0.03;
  const lookZ = -0.26 - extraW * 0.04;

  const distToMid = Math.hypot(posY - counterY, posZ + 0.14);
  const neededHalfW = (maxX - minX) * 0.5 + 0.11;
  const tanHalfFov = neededHalfW / Math.max(0.24, distToMid * Math.min(safeAspect, 0.6));
  const computedFov = (2 * Math.atan(tanHalfFov) * 180) / Math.PI;
  const fov = Math.max(64, Math.min(78, computedFov));

  return {
    isLandscape: false,
    posX,
    posY,
    posZ,
    lookX,
    lookY,
    lookZ,
    fov,
  };
}
