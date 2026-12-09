/**
 * Pure scroll state, 7-phase timeline, damping physics, and hold-gate math.
 * Kept strictly free of DOM / Three.js runtime globals so it is fast and unit-testable.
 */

export type RollPhaseId =
  | "prep"
  | "shape"
  | "tuck"
  | "sealed"
  | "trim"
  | "ignite"
  | "smoke";

export interface RollPhaseDefinition {
  id: RollPhaseId;
  index: string;
  label: string;
  subtitle: string;
  start: number;
  end: number;
  scrollTarget: number;
}

export const ROLL_END_PROGRESS = 0.56;

export const ROLL_PHASES: readonly RollPhaseDefinition[] = [
  {
    id: "prep",
    index: "01",
    label: "Prep",
    subtitle: "The Cradle",
    start: 0.0,
    end: 0.112,
    scrollTarget: 0.0,
  },
  {
    id: "shape",
    index: "02",
    label: "Shape",
    subtitle: "Compression",
    start: 0.112,
    end: 0.308,
    scrollTarget: 0.21,
  },
  {
    id: "tuck",
    index: "03",
    label: "Tuck & Roll",
    subtitle: "The Hemp Wrap",
    start: 0.308,
    end: 0.476,
    scrollTarget: 0.4,
  },
  {
    id: "sealed",
    index: "04",
    label: "Sealed",
    subtitle: "Tip Twist & Poise",
    start: 0.476,
    end: 0.56,
    scrollTarget: 0.556,
  },
  {
    id: "trim",
    index: "05",
    label: "Trim & Ready",
    subtitle: "Pinch the Tip",
    start: 0.56,
    end: 0.7,
    scrollTarget: 0.665,
  },
  {
    id: "ignite",
    index: "06",
    label: "Spark & Light",
    subtitle: "Vintage Brass Zippo",
    start: 0.7,
    end: 0.86,
    scrollTarget: 0.825,
  },
  {
    id: "smoke",
    index: "07",
    label: "Prism Smoke",
    subtitle: "Hold to Puff · Swirl",
    start: 0.86,
    end: 1.0,
    scrollTarget: 1.0,
  },
] as const;

export const SCROLL_DAMP_LAMBDA = 5.5;

export interface ActivePhaseSnapshot {
  phase: RollPhaseDefinition;
  phaseIndex: number;
  localProgress: number;
  globalProgress: number;
}

export interface ScrollRigState {
  rawProgress: number;
  dampedProgress: number;
  rollProgress: number;
  velocity: number;
  absVelocity: number;
  activePhase: RollPhaseId;
  pointerX: number;
  pointerY: number;
  swirlVelX: number;
  swirlVelY: number;
  isPuffing: boolean;
  puffIntensity: number;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  if (value >= 1) {
    return 1;
  }
  return value;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) {
    return x < edge0 ? 0 : 1;
  }
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Maps global scroll progress [0, 1] onto the original rolling ritual domain [0, 1].
 */
export function getRollProgress(globalProgress: number): number {
  return clamp01(clamp01(globalProgress) / ROLL_END_PROGRESS);
}

/**
 * Frame-rate-independent exponential damping matching THREE.MathUtils.damp.
 */
export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  if (dt <= 0) {
    return current;
  }
  const clampedDt = Math.min(dt, 0.1);
  const factor = 1 - Math.exp(-lambda * clampedDt);
  return current + (target - current) * factor;
}

/**
 * Maps a normalized scroll value [0, 1] into its active phase and local [0, 1] sub-progress.
 */
export function getPhaseFromProgress(progress: number): ActivePhaseSnapshot {
  const p = clamp01(progress);

  for (let i = 0; i < ROLL_PHASES.length; i++) {
    const phase = ROLL_PHASES[i];
    const isLast = i === ROLL_PHASES.length - 1;
    if (p < phase.end || isLast) {
      const span = Math.max(phase.end - phase.start, 1e-6);
      const localProgress = clamp01((p - phase.start) / span);
      return {
        phase,
        phaseIndex: i,
        localProgress,
        globalProgress: p,
      };
    }
  }

  const lastIndex = ROLL_PHASES.length - 1;
  return {
    phase: ROLL_PHASES[lastIndex],
    phaseIndex: lastIndex,
    localProgress: 1,
    globalProgress: 1,
  };
}

export function createInitialScrollRigState(): ScrollRigState {
  return {
    rawProgress: 0,
    dampedProgress: 0,
    rollProgress: 0,
    velocity: 0,
    absVelocity: 0,
    activePhase: "prep",
    pointerX: 0,
    pointerY: 0,
    swirlVelX: 0,
    swirlVelY: 0,
    isPuffing: false,
    puffIntensity: 0,
  };
}
