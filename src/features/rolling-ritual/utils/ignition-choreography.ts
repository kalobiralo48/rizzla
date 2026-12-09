/**
 * Pure deterministic kinematics for post-seal horizontal alignment, twisted-tip pinch-off,
 * brushed brass vintage Zippo ignition, cherry ember glow, and prism smoke choreography.
 */

import { PAPER_HEIGHT } from "./paper-deformation";
import { clamp01, getRollProgress, smoothstep } from "./scroll-engine";

export const TRIM_SEAM_V = 0.855;
export const TRIM_CROWN_LOCAL_Y = (TRIM_SEAM_V - 0.5) * PAPER_HEIGHT;

export interface PostSealState {
  rollProgress: number;
  horizontalShift: number;
  assemblyOffsetX: number;
  assemblyOffsetY: number;
  tipPinch: number;
  tipDetach: number;
  tipOpacity: number;
  wickOffsetY: number;
  wickOffsetX: number;
  wickOffsetZ: number;
  wickRotZ: number;
  wickRotX: number;
  tipOpenMouth: number;
  zippoEnter: number;
  lidOpen: number;
  flintStrike: number;
  flameIntensity: number;
  flameKiss: number;
  zippoExit: number;
  zippoVisible: boolean;
  emberGlow: number;
  smokeIntensity: number;
  tipWorldX: number;
  tipWorldY: number;
}

export interface ZippoPose {
  visible: boolean;
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  lidAngle: number;
  wheelAngle: number;
  sparkEnvelope: number;
  flameStrength: number;
}

/**
 * Evaluates all post-seal mechanical & atmospheric weights from global scroll progress [0, 1].
 */
export function evaluatePostSealState(
  globalProgress: number,
  time: number,
  puffIntensity = 0,
  aspect = 1.6,
): PostSealState {
  const p = clamp01(globalProgress);
  const puff = clamp01(puffIntensity);
  const safeAspect = Math.max(0.35, Number.isFinite(aspect) ? aspect : 1.6);
  const isPortrait = safeAspect < 0.75;

  const rollProgress = getRollProgress(p);
  const horizontalShift = smoothstep(0.565, 0.635, p);

  const centerSettle = smoothstep(0.868, 0.955, p);
  const opticalCenterOffsetX = (1.94 - TRIM_CROWN_LOCAL_Y) * 0.5;
  const leftOffsetX = isPortrait ? -0.34 : -1.16;
  const activeOffsetX =
    leftOffsetX + (opticalCenterOffsetX - leftOffsetX) * centerSettle;
  const targetOffsetY = isPortrait ? -0.52 : -0.18;
  const assemblyOffsetX = activeOffsetX * horizontalShift + 0;
  const assemblyOffsetY = targetOffsetY * horizontalShift + 0;

  const tipPinch = smoothstep(0.612, 0.65, p);
  const tipDetach = smoothstep(0.635, 0.708, p);
  const tipOpacity = 1 - smoothstep(0.675, 0.712, p);
  const tipOpenMouth = smoothstep(0.64, 0.688, p);

  const detachEase = tipDetach * tipDetach * (3 - 2 * tipDetach);
  const wickOffsetY = detachEase * 1.45;
  const wickOffsetX = detachEase * 0.42 + Math.sin(detachEase * Math.PI) * 0.14;
  const wickOffsetZ = detachEase * 0.24;
  const wickRotZ = -detachEase * 1.35;
  const wickRotX = detachEase * 0.65;

  const zippoEnter = smoothstep(0.704, 0.754, p);
  const zippoExit = smoothstep(0.862, 0.922, p);

  const lidOpenIn = smoothstep(0.738, 0.778, p);
  const lidCloseOut = smoothstep(0.858, 0.89, p);
  const lidOpen = clamp01(lidOpenIn * (1 - lidCloseOut));

  const flintRise = smoothstep(0.772, 0.79, p);
  const flintFall = 1 - smoothstep(0.8, 0.822, p);
  const flintStrike = clamp01(flintRise * flintFall);

  const flameRise = smoothstep(0.774, 0.802, p);
  const flameCloseOut = 1 - smoothstep(0.858, 0.88, p);
  const flameIntensity = clamp01(flameRise * flameCloseOut);

  const flameKiss = clamp01(
    smoothstep(0.796, 0.826, p) * (1 - smoothstep(0.854, 0.878, p)),
  );

  const emberIgnite = smoothstep(0.818, 0.868, p);
  const emberBreath =
    0.88 + 0.12 * Math.sin(time * 2.4) + 0.05 * Math.sin(time * 5.7);
  const emberGlow = clamp01(emberIgnite * (0.78 * emberBreath + puff * 0.42));

  const smokeIgnite = smoothstep(0.832, 0.922, p);
  const smokeIntensity = clamp01(smokeIgnite * (0.82 + puff * 0.32));

  const tipWorldX = assemblyOffsetX + TRIM_CROWN_LOCAL_Y;
  const tipWorldY = assemblyOffsetY;
  const zippoVisible = p >= 0.698 && p <= 0.932;

  return {
    rollProgress,
    horizontalShift,
    assemblyOffsetX,
    assemblyOffsetY,
    tipPinch,
    tipDetach,
    tipOpacity,
    wickOffsetY,
    wickOffsetX,
    wickOffsetZ,
    wickRotZ,
    wickRotX,
    tipOpenMouth,
    zippoEnter,
    lidOpen,
    flintStrike,
    flameIntensity,
    flameKiss,
    zippoExit,
    zippoVisible,
    emberGlow,
    smokeIntensity,
    tipWorldX,
    tipWorldY,
  };
}

/**
 * Computes exact world transform & mechanical articulation of the brushed brass vintage Zippo.
 */
export function evaluateZippoPose(state: PostSealState, time: number): ZippoPose {
  if (!state.zippoVisible) {
    return {
      visible: false,
      posX: state.tipWorldX + 1.4,
      posY: state.tipWorldY - 3.6,
      posZ: 0.4,
      rotX: 0,
      rotY: -0.28,
      rotZ: 0.12,
      lidAngle: 0,
      wheelAngle: 0,
      sparkEnvelope: 0,
      flameStrength: 0,
    };
  }

  const enterYOffset = (1 - state.zippoEnter) * -3.2;
  const exitYOffset = state.zippoExit * -3.4;
  const enterXOffset = (1 - state.zippoEnter) * 1.15 + state.zippoExit * 0.95;

  const handSwayX = Math.sin(time * 1.15) * 0.018;
  const handSwayY = Math.cos(time * 0.92) * 0.016;
  const kissLiftY = state.flameKiss * 0.24;
  const kissShiftX = -state.flameKiss * 0.14;

  const posX = state.tipWorldX + 0.26 + enterXOffset + kissShiftX + handSwayX;
  const posY =
    state.tipWorldY - 1.32 + enterYOffset + exitYOffset + kissLiftY + handSwayY;
  const posZ =
    0.06 + (1 - state.zippoEnter) * 0.35 + state.zippoExit * 0.35;

  const rotZ =
    0.14 +
    state.flameKiss * 0.16 -
    state.zippoExit * 0.12 +
    Math.sin(time * 0.85) * 0.012;
  const rotY =
    -0.34 + state.flameKiss * 0.08 + Math.sin(time * 0.65) * 0.025;
  const rotX = 0.06;

  const lidOvershoot =
    state.lidOpen > 0.05 && state.lidOpen < 0.99
      ? Math.sin(state.lidOpen * Math.PI) * 0.08
      : 0;
  const lidAngle = clamp01(state.lidOpen) * 2.18 + lidOvershoot;
  const wheelAngle = state.flintStrike * Math.PI * 3.5;

  return {
    visible: true,
    posX,
    posY,
    posZ,
    rotX,
    rotY,
    rotZ,
    lidAngle,
    wheelAngle,
    sparkEnvelope: state.flintStrike,
    flameStrength: state.flameIntensity,
  };
}

