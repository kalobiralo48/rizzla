import { clamp01, getRollProgress, smoothstep } from "./scroll-engine";

export interface CameraRigInput {
  progress: number;
  aspect: number;
  fovDeg?: number;
  parallaxX: number;
  parallaxY: number;
}

export interface CameraRigPose {
  posX: number;
  posY: number;
  posZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
}

export interface GyroParallaxOutput {
  x: number;
  y: number;
}

export interface GyroParallaxInput {
  beta: number | null;
  gamma: number | null;
  baselineBeta: number;
  baselineGamma: number;
  maxTiltDeg?: number;
}

const DEG_TO_RAD = Math.PI / 180;

/**
 * Pure scroll-choreographed camera trajectory for the complete 7-stage ritual.
 */
export function evaluateCameraRig(
  input: CameraRigInput,
  out: CameraRigPose,
): CameraRigPose {
  const globalP = clamp01(input.progress);
  const p = getRollProgress(globalP);
  const safeAspect = Math.max(
    0.35,
    Number.isFinite(input.aspect) ? input.aspect : 1,
  );
  const baseFov = input.fovDeg ?? 38;
  const px = Math.max(
    -1,
    Math.min(1, Number.isFinite(input.parallaxX) ? input.parallaxX : 0),
  );
  const py = Math.max(
    -1,
    Math.min(1, Number.isFinite(input.parallaxY) ? input.parallaxY : 0),
  );

  const cradle = smoothstep(0.0, 0.22, p);
  const compressDolly =
    smoothstep(0.18, 0.56, p) * (1 - smoothstep(0.68, 0.96, p));
  const tuckOrbit =
    smoothstep(0.46, 0.72, p) * (1 - smoothstep(0.76, 0.98, p));
  const standUp = smoothstep(0.48, 0.94, p);
  const heroLock = smoothstep(0.84, 1.0, p);

  const postHoriz = smoothstep(0.565, 0.65, globalP);
  const igniteMacro =
    smoothstep(0.71, 0.805, globalP) * (1 - smoothstep(0.86, 0.935, globalP));
  const smokeReveal = smoothstep(0.855, 0.965, globalP);

  const fov =
    baseFov -
    compressDolly * 0.8 -
    heroLock * 1.1 +
    postHoriz * 0.9 +
    smokeReveal * 0.6;
  const vFovRad = fov * DEG_TO_RAD;
  const tanHalfV = Math.tan(vFovRad * 0.5);
  const tanHalfH = tanHalfV * safeAspect;

  const isPortrait = safeAspect < 0.75;
  const zForHorizontal = Math.max(6.1, 2.28 / tanHalfH);
  const zForVertical = Math.max(
    isPortrait ? 7.75 : 7.3,
    (isPortrait ? 2.86 : 2.66) / tanHalfV,
    1.25 / tanHalfH,
  );
  const zForPostSeal = isPortrait
    ? Math.max(11.6, 2.68 / tanHalfH)
    : Math.max(7.65, 3.62 / tanHalfH, 2.55 / tanHalfV);

  const macroPush = compressDolly * 0.42 + tuckOrbit * 0.22;
  const rollZ =
    zForHorizontal + (zForVertical - zForHorizontal) * standUp - macroPush;
  const postZ =
    zForPostSeal -
    igniteMacro * (isPortrait ? 1.15 : 0.72) +
    smokeReveal * (isPortrait ? 0.55 : 0.42);
  const baseZ = rollZ + (postZ - rollZ) * postHoriz;

  const rollY = (1 - smoothstep(0.0, 0.92, p)) * 1.18 + tuckOrbit * 0.14;
  const postY = isPortrait
    ? 0.25 + smokeReveal * 0.35
    : 0.14 + smokeReveal * 0.22;
  const baseY = rollY + (postY - rollY) * postHoriz;

  const startBiasX = 0.24 * (1 - smoothstep(0.05, 0.45, p));
  const rollSweepX =
    Math.sin(smoothstep(0.15, 0.96, p) * Math.PI) * 0.46 * (1 - heroLock);
  const rollX = startBiasX + rollSweepX;
  const postX = (isPortrait ? 0.12 : 0.18) * igniteMacro;
  const baseX = rollX + (postX - rollX) * postHoriz;

  const filterFocusShift = tuckOrbit * 0.1 * (1 - standUp * 0.6);
  const rollTargetX = filterFocusShift * (1 - heroLock);
  const postTargetX =
    (isPortrait ? 0.05 + igniteMacro * 0.18 : 0.12 + igniteMacro * 0.26) *
    (1 - smokeReveal);
  const targetX = rollTargetX + (postTargetX - rollTargetX) * postHoriz;

  const heroTargetY = isPortrait ? -0.28 : -0.1;
  const rollTargetY =
    0.12 * (1 - standUp) +
    -0.07 * standUp * (1 - heroLock) +
    heroTargetY * heroLock -
    cradle * 0.03 * (1 - standUp);
  const postTargetY = isPortrait
    ? -0.28 - igniteMacro * 0.18 + smokeReveal * 0.56
    : -0.12 - igniteMacro * 0.16 + smokeReveal * 0.42;
  const targetY = rollTargetY + (postTargetY - rollTargetY) * postHoriz;

  const parallaxStrengthX = 0.16 + heroLock * 0.06;
  const parallaxStrengthY = 0.11 + heroLock * 0.04;

  out.posX = baseX + px * parallaxStrengthX + 0;
  out.posY = baseY - py * parallaxStrengthY + 0;
  out.posZ = baseZ + 0;
  out.targetX = targetX + 0;
  out.targetY = targetY + 0;
  out.targetZ = 0;
  out.fov = fov;
  return out;
}

/**
 * Converts mobile deviceorientation beta and gamma relative to a calibrated resting angle.
 */
export function computeGyroParallax({
  beta,
  gamma,
  baselineBeta,
  baselineGamma,
  maxTiltDeg = 18,
}: GyroParallaxInput): GyroParallaxOutput {
  if (
    beta === null ||
    gamma === null ||
    !Number.isFinite(beta) ||
    !Number.isFinite(gamma) ||
    maxTiltDeg <= 0
  ) {
    return { x: 0, y: 0 };
  }

  const deltaGamma = gamma - baselineGamma;
  const deltaBeta = beta - baselineBeta;

  const x = Math.max(-1, Math.min(1, deltaGamma / maxTiltDeg));
  const y = Math.max(-1, Math.min(1, deltaBeta / maxTiltDeg));

  return { x: x + 0, y: y + 0 };
}
