/**
 * Pure parametric rolling-paper vertex deformation, conical silhouette, and assembly pose math.
 */

import { clamp01, smoothstep } from "./scroll-engine";

export const PAPER_HEIGHT = 3.88;
export const PAPER_WIDTH = 2.38;
export const PAPER_SEGMENTS_X = 64;
export const PAPER_SEGMENTS_Y = 128;
export const PAPER_SEAT_U = -0.18;

export const CRUTCH_HEIGHT = 0.72;
export const CRUTCH_RADIUS_BOTTOM = 0.132;
export const CRUTCH_RADIUS_TOP = 0.168;
export const CRUTCH_RADIUS = CRUTCH_RADIUS_TOP;
export const CRUTCH_BASE_Y = -PAPER_HEIGHT * 0.5;
export const CRUTCH_TOP_Y = CRUTCH_BASE_Y + CRUTCH_HEIGHT;
export const CRUTCH_CENTER_Y = CRUTCH_BASE_Y + CRUTCH_HEIGHT * 0.5;

export const CONE_SHOULDER_RADIUS = 0.312;

export interface Vec3Out {
  x: number;
  y: number;
  z: number;
}

export interface AssemblyPose {
  rollSpinY: number;
  attitudeZ: number;
  attitudeX: number;
  floatY: number;
}

export interface CursorResponse {
  rotX: number;
  rotY: number;
  rotZ: number;
  spinY: number;
  offsetX: number;
  offsetY: number;
}

export interface CursorResponseInput {
  pointerX: number;
  pointerY: number;
  velX: number;
  velY: number;
  progress: number;
}

/**
 * Pure cursor/gyroscope responsiveness model for the floating joint assembly.
 */
export function evaluateCursorResponse(
  input: CursorResponseInput,
  out: CursorResponse,
): CursorResponse {
  const { pointerX, pointerY, velX, velY, progress } = input;
  const px = Math.max(-1, Math.min(1, Number.isFinite(pointerX) ? pointerX : 0));
  const py = Math.max(-1, Math.min(1, Number.isFinite(pointerY) ? pointerY : 0));
  const vx = Math.max(-2.5, Math.min(2.5, Number.isFinite(velX) ? velX : 0));
  const vy = Math.max(-2.5, Math.min(2.5, Number.isFinite(velY) ? velY : 0));
  const p = clamp01(progress);

  const standUp = smoothstep(0.48, 0.94, p);
  const bankStrength = 0.055 + standUp * 0.065;

  out.rotX = py * 0.34 + vy * 0.045 + 0;
  out.rotY = px * 0.44 + vx * 0.055 + 0;
  out.rotZ = -px * bankStrength - vx * 0.032 + 0;
  out.spinY = px * (0.16 + standUp * 0.56) + 0;
  out.offsetX = px * 0.16 + 0;
  out.offsetY = -py * 0.11 + 0;

  return out;
}

export function getConeBodyRadius(v: number): number {
  const vn = clamp01(v);
  const crutchEndV = CRUTCH_HEIGHT / PAPER_HEIGHT;

  if (vn <= crutchEndV) {
    const t = vn / crutchEndV;
    return (
      CRUTCH_RADIUS_BOTTOM +
      0.004 +
      (CRUTCH_RADIUS_TOP - CRUTCH_RADIUS_BOTTOM) * t
    );
  }

  const bodyT = clamp01((vn - crutchEndV) / (0.85 - crutchEndV));
  const shapedT = Math.pow(bodyT, 0.92);
  return (
    CRUTCH_RADIUS_TOP +
    0.004 +
    (CONE_SHOULDER_RADIUS - (CRUTCH_RADIUS_TOP + 0.004)) * shapedT
  );
}

export function getEffectiveHalfWidth(v: number): number {
  const vn = clamp01(v);
  return 0.72 + (PAPER_WIDTH * 0.5 - 0.72) * smoothstep(0.0, 0.86, vn);
}

export function getTargetColumnRadius(v: number, progress: number): number {
  const vn = clamp01(v);
  const p = clamp01(progress);

  const bodyR = getConeBodyRadius(vn);
  const twistProgress = smoothstep(0.84, 0.99, p);
  const tipRegion = smoothstep(0.835, 0.99, vn);

  const pinchFalloff = Math.pow(1 - tipRegion, 1.48);
  const pinchedR = 0.008 + (bodyR - 0.008) * pinchFalloff;

  return bodyR + (pinchedR - bodyR) * twistProgress;
}

export function samplePaperCrinkle(u: number, v: number, time: number): number {
  const n1 = Math.sin(u * 11.3 + v * 17.7 + 0.4) * Math.cos(u * 7.1 - v * 13.3);
  const n2 = Math.sin(u * 23.5 - v * 29.1 + 1.9) * 0.48;
  const n3 = Math.cos(u * 37.0 + v * 41.2 - 0.8) * 0.22;
  const microBreath = Math.sin(v * 5.2 + time * 0.7) * 0.12;
  return (n1 + n2 + n3 + microBreath) * 0.55;
}

/**
 * Computes the natural rolling & post-seal attitude choreography.
 */
export function evaluateAssemblyPose(
  rollProgress: number,
  time: number,
  horizontalShift = 0,
): AssemblyPose {
  const p = clamp01(rollProgress);
  const postHoriz = clamp01(horizontalShift);

  const standUp = smoothstep(0.52, 0.95, p);
  const heroLock = smoothstep(0.86, 0.99, p);

  const swayZ = (1 - heroLock) * Math.sin(time * 0.48) * 0.014;
  const postSwayZ = postHoriz * Math.sin(time * 0.55) * 0.008;
  const attitudeZ =
    Math.PI * 0.5 * (1 - standUp) -
    Math.PI * 0.5 * postHoriz +
    swayZ +
    postSwayZ +
    0;

  const openTiltWeight = 1 - standUp;
  const attitudeX =
    openTiltWeight * (0.26 + Math.sin(time * 0.52) * 0.014) + 0;

  const rollSpin = smoothstep(0.54, 0.89, p) * (Math.PI * 2.18);
  const idleHeroBreath =
    Math.sin(time * 0.46) *
    0.042 *
    (0.25 + heroLock * 0.75) *
    (1 - postHoriz * 0.55);
  const floatY =
    Math.sin(time * 0.82) *
    (0.046 - heroLock * 0.014) *
    (1 - postHoriz * 0.45);

  return {
    rollSpinY: rollSpin + idleHeroBreath,
    attitudeZ,
    attitudeX,
    floatY,
  };
}

interface CrossSectionInput {
  u: number;
  vn: number;
  p: number;
  uRel: number;
  sRel: number;
  bodyR: number;
}

function computeCurvedCrossSection({
  u,
  vn,
  p,
  uRel,
  sRel,
  bodyR,
}: CrossSectionInput): { x: number; z: number; seal: number } {
  const cradle = smoothstep(0.0, 0.24, p);
  const shape = smoothstep(0.16, 0.54, p);
  const filterWaveLag = vn * 0.16;
  const tuckBottom = smoothstep(0.4 + filterWaveLag, 0.65 + filterWaveLag, p);
  const wrapTop = smoothstep(
    0.55 + filterWaveLag * 0.95,
    0.84 + filterWaveLag * 0.85,
    p,
  );
  const seal = smoothstep(0.79 + vn * 0.05, 0.93 + vn * 0.04, p);

  const fullKappa = 1 / bodyR;
  const filterLead = 1 - vn * 0.26;
  const bottomPreFrac = (0.32 * cradle + 0.56 * shape) * filterLead;
  const bottomFrac = bottomPreFrac + (1 - bottomPreFrac) * tuckBottom;

  const topHoldFrac =
    (0.06 + 0.08 * cradle + 0.06 * shape) * (0.75 + 0.25 * filterLead);
  const topFrac = topHoldFrac + (1 - topHoldFrac) * wrapTop;

  const sideBlend = smoothstep(-0.04, 0.04, uRel);
  const kappa = fullKappa * (bottomFrac + (topFrac - bottomFrac) * sideBlend);

  const bottomLipMask = smoothstep(PAPER_SEAT_U - 0.06, -0.96, u);
  const topGlueMask = smoothstep(0.38, 0.98, u);
  const filterAnchorBoost = 1 + (1 - vn) * 0.42;
  const theta =
    sRel * kappa -
    bottomLipMask * tuckBottom * (1 - seal * 0.42) * 0.36 * filterAnchorBoost;

  const wrapOverall = bottomFrac * (1 - sideBlend) + wrapTop * sideBlend;
  const spiralStep = 0.011 * (1 - seal * 0.36);
  const preSealFlapLift =
    topGlueMask *
    smoothstep(0.54 + filterWaveLag * 0.65, 0.78 + filterWaveLag * 0.55, p) *
    (1 - seal) *
    0.036;
  const radialOffset =
    uRel * spiralStep * (0.28 + 0.72 * wrapOverall) -
    bottomLipMask * tuckBottom * 0.015 * (1 - seal * 0.52) +
    preSealFlapLift;

  if (kappa < 1e-4) {
    return { x: sRel, z: -bodyR - 0.006, seal };
  }

  const effR = 1 / kappa;
  const centerZ = effR - bodyR;
  const localR = Math.max(0.016, effR + radialOffset);
  return {
    x: Math.sin(theta) * localR,
    z: centerZ - Math.cos(theta) * localR,
    seal,
  };
}

function computeHeldOpenPosition(
  vn: number,
  uRel: number,
  rectHalfW: number,
  time: number,
): { x: number; z: number } {
  const openBackZ = -(CRUTCH_RADIUS_TOP + 0.012);
  const sOpen = uRel * rectHalfW;
  const rightHandGrip = 1 - smoothstep(0.0, 0.72, vn);

  if (uRel >= 0) {
    const tTop = clamp01(uRel / (1 - PAPER_SEAT_U));
    const liftAngle = 0.24 + rightHandGrip * 0.16;
    const topCupCurve = Math.pow(tTop, 1.55) * (0.28 + rightHandGrip * 0.14);
    const gentleBreathe = Math.sin(vn * 3.8 + time) * 0.014 * tTop;
    return {
      x: sOpen * Math.cos(liftAngle * 0.42),
      z:
        openBackZ +
        sOpen * Math.sin(liftAngle * 0.48) +
        topCupCurve +
        gentleBreathe,
    };
  }

  const tBot = clamp01(-uRel / (1 + PAPER_SEAT_U));
  const botCupAngle = 0.42 + rightHandGrip * 0.18;
  const botCupCurve = Math.pow(tBot, 1.35) * (0.19 + rightHandGrip * 0.09);
  const gentleBreathe = Math.sin(vn * 4.2 + time * 1.05 + 1.1) * 0.012 * tBot;
  return {
    x: sOpen * Math.cos(botCupAngle * 0.55),
    z:
      openBackZ +
      Math.abs(sOpen) * Math.sin(botCupAngle * 0.62) +
      botCupCurve +
      gentleBreathe,
  };
}

export interface PaperVertexInput {
  u: number;
  v: number;
  progress: number;
  time: number;
  tipOpenMouth?: number;
}

/**
 * Evaluates a single vertex of the 64x128 conical rolling paper mesh in local assembly space.
 */
export function evaluatePaperVertex(
  input: PaperVertexInput,
  out: Vec3Out,
): Vec3Out {
  const { u, v, progress, time, tipOpenMouth = 0 } = input;
  const p = clamp01(progress);
  const vn = clamp01(v);
  const openMouth = clamp01(tipOpenMouth);
  const twist = smoothstep(0.84, 0.99, p) * (1 - openMouth);

  const rectHalfW = PAPER_WIDTH * 0.5 * 0.85;
  const coneHalfW = getEffectiveHalfWidth(vn);
  const halfWidth =
    rectHalfW + (coneHalfW - rectHalfW) * smoothstep(0.26, 0.78, p);
  const uRel = u - PAPER_SEAT_U;
  const sRel = uRel * halfWidth;

  const bodyR = getConeBodyRadius(vn);
  const rawTargetR = getTargetColumnRadius(vn, p);
  const targetR = rawTargetR + (bodyR * 0.96 - rawTargetR) * openMouth;
  const pinchRatio = targetR / Math.max(1e-4, bodyR);

  const curved = computeCurvedCrossSection({ u, vn, p, uRel, sRel, bodyR });
  const open = computeHeldOpenPosition(vn, uRel, rectHalfW, time);
  const openWeight = 1 - smoothstep(0.0, 0.3, p);

  let x = open.x * openWeight + curved.x * (1 - openWeight);
  let z = open.z * openWeight + curved.z * (1 - openWeight);
  let y = (vn - 0.5) * PAPER_HEIGHT;

  const tipMask = smoothstep(0.835, 1.0, vn);
  const twistStrength = twist * tipMask;

  if (twistStrength > 1e-4) {
    const rNow = Math.hypot(x, z);
    const angNow = Math.atan2(x, -z);
    const spiralTwistAngle = twistStrength * (Math.PI * 3.35);
    const pinchFlute =
      Math.sin(angNow * 5 + spiralTwistAngle * 1.45 + u * 3.5) *
      0.013 *
      twist *
      Math.sin(tipMask * Math.PI);
    const wickRadius = Math.max(0.008, rNow * pinchRatio + pinchFlute);
    const twistedAng = angNow + spiralTwistAngle;

    x = Math.sin(twistedAng) * wickRadius;
    z = -Math.cos(twistedAng) * wickRadius;
    y += twist * Math.pow(tipMask, 1.25) * 0.14;
  }

  const tensionEnvelope =
    0.24 + smoothstep(0.25, 0.72, p) * 0.76 * (1 - curved.seal * 0.35);
  const crutchRigidMask = smoothstep(0.14, 0.25, vn);
  const tipDampMask = 1 - smoothstep(0.92, 1.0, vn) * twist * 0.7;
  const crinkleAmp =
    0.006 *
    tensionEnvelope *
    (1 + twistStrength * 1.25) *
    (0.24 + 0.76 * crutchRigidMask) *
    tipDampMask;
  const crinkle = samplePaperCrinkle(u, vn, time) * crinkleAmp;

  const radialLen = Math.hypot(x, z);
  if (radialLen > 1e-4 && openWeight < 0.75) {
    x += (x / radialLen) * crinkle;
    z += (z / radialLen) * crinkle;
  } else {
    z += crinkle;
  }

  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}
