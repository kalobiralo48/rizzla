/**
 * Pure deterministic botanical herb generation & scroll-synchronized packing physics.
 */

import {
  CRUTCH_HEIGHT,
  evaluatePaperVertex,
  getConeBodyRadius,
  PAPER_HEIGHT,
  PAPER_SEAT_U,
} from "./paper-deformation";
import { clamp01, smoothstep } from "./scroll-engine";

export const HERB_COUNT = 1380;
export const STRAY_CRUMB_COUNT = 36;

export type HerbColorCategory =
  | "forest"
  | "moss"
  | "sage"
  | "pistil"
  | "calyx";

export interface HerbParticleSeed {
  id: number;
  isStray: boolean;
  category: HerbColorCategory;
  colorHex: string;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  boundingRadius: number;
  openU: number;
  openV: number;
  openPileHeight: number;
  openPosX: number;
  openPosY: number;
  openPosZ: number;
  packedV: number;
  packedAngle: number;
  packedRadialFraction: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  tumbleRate: number;
  strayDelay: number;
  strayDriftAngle: number;
  strayFallSpeed: number;
}

export interface HerbTransformOut {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

const PALETTE: Record<HerbColorCategory, readonly string[]> = {
  forest: ["#234222", "#2B4E26", "#1E391E", "#2F552A"],
  moss: ["#41662D", "#4E7535", "#3A5D28", "#567B39"],
  sage: ["#6C8A53", "#7E9C66", "#617D4C", "#89A470"],
  pistil: ["#C66C28", "#DA8337", "#A55320", "#CF762D"],
  calyx: ["#483D34", "#3D313B", "#524438"],
};

function createSeededRng(initialSeed: number): () => number {
  let s = initialSeed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function pickHerbCategory(roll: number): HerbColorCategory {
  if (roll < 0.31) {
    return "forest";
  }
  if (roll < 0.65) {
    return "moss";
  }
  if (roll < 0.85) {
    return "sage";
  }
  if (roll < 0.96) {
    return "pistil";
  }
  return "calyx";
}

function computeCrumbScale(
  category: HerbColorCategory,
  isStray: boolean,
  rand: () => number,
): { scaleX: number; scaleY: number; scaleZ: number } {
  if (category === "pistil") {
    const base = 0.013 + rand() * 0.011;
    return {
      scaleX: base * 0.45,
      scaleY: base * (2.1 + rand() * 1.1),
      scaleZ: base * 0.45,
    };
  }

  const base = isStray ? 0.015 + rand() * 0.014 : 0.02 + rand() * 0.032;
  return {
    scaleX: base * (0.72 + rand() * 0.56),
    scaleY: base * (0.72 + rand() * 0.56),
    scaleZ: base * (0.68 + rand() * 0.52),
  };
}

interface BuildHerbSeedParams {
  id: number;
  isStray: boolean;
  minHerbV: number;
  maxCoreV: number;
  rand: () => number;
  paperPt: { x: number; y: number; z: number };
}

function buildSingleHerbSeed({
  id,
  isStray,
  minHerbV,
  maxCoreV,
  rand,
  paperPt,
}: BuildHerbSeedParams): HerbParticleSeed {
  const category = pickHerbCategory(rand());
  const swatches = PALETTE[category];
  const colorHex = swatches[Math.floor(rand() * swatches.length)];
  const { scaleX, scaleY, scaleZ } = computeCrumbScale(
    category,
    isStray,
    rand,
  );
  const boundingRadius = Math.max(scaleX, scaleY, scaleZ) * 1.05;

  const vRaw = isStray ? 0.805 + rand() * 0.07 : Math.pow(rand(), 0.72);
  const openV = isStray ? vRaw : minHerbV + vRaw * (0.865 - minHerbV);
  const packedV = isStray
    ? Math.min(0.84, openV)
    : minHerbV + vRaw * (maxCoreV - minHerbV);

  const coneWidthFactor = 0.62 + 0.46 * smoothstep(minHerbV, 0.84, openV);
  const bellU = rand() + rand() - 1.0;
  const outlier = rand() > 0.8 ? (rand() * 2 - 1) * 0.48 : 0;
  const uOffset = (bellU * 0.42 + outlier * 0.34) * coneWidthFactor;
  const openU = Math.max(-0.74, Math.min(0.32, PAPER_SEAT_U + uOffset));

  const centerBell = Math.max(
    0,
    1 - Math.abs(openU - PAPER_SEAT_U) / (0.48 * coneWidthFactor),
  );
  const openPileHeight =
    (0.012 + Math.pow(rand(), 1.08) * (0.185 * coneWidthFactor)) *
    (0.3 + 0.7 * centerBell);

  evaluatePaperVertex({ u: openU, v: openV, progress: 0, time: 0 }, paperPt);

  return {
    id,
    isStray,
    category,
    colorHex,
    scaleX,
    scaleY,
    scaleZ,
    boundingRadius,
    openU,
    openV,
    openPileHeight,
    openPosX: paperPt.x,
    openPosY: paperPt.y,
    openPosZ: paperPt.z + boundingRadius * 0.84 + openPileHeight,
    packedV,
    packedAngle: rand() * Math.PI * 2,
    packedRadialFraction: 0.08 + Math.sqrt(rand()) * 0.88,
    rotX: rand() * Math.PI * 2,
    rotY: rand() * Math.PI * 2,
    rotZ: rand() * Math.PI * 2,
    tumbleRate: (rand() - 0.5) * 2.4,
    strayDelay: rand() * 0.06,
    strayDriftAngle: rand() * Math.PI * 2,
    strayFallSpeed: 0.75 + rand() * 1.15,
  };
}

/**
 * Generates deterministic botanical attributes and precomputes exact State A resting coordinates
 * directly on top of the open creased paper surface.
 */
export function generateHerbSeeds(count = HERB_COUNT): HerbParticleSeed[] {
  const rand = createSeededRng(884217);
  const seeds: HerbParticleSeed[] = [];
  const crutchEndV = CRUTCH_HEIGHT / PAPER_HEIGHT;
  const minHerbV = crutchEndV + 0.014;
  const maxCoreV = 0.822;
  const paperPt = { x: 0, y: 0, z: 0 };

  for (let i = 0; i < count; i++) {
    const isStray = i >= count - STRAY_CRUMB_COUNT;
    seeds.push(
      buildSingleHerbSeed({
        id: i,
        isStray,
        minHerbV,
        maxCoreV,
        rand,
        paperPt,
      }),
    );
  }

  return seeds;
}

/**
 * Evaluates a single botanical herb fragment's local assembly transform at scroll progress p in [0, 1].
 */
export function evaluateHerbTransform(
  seed: HerbParticleSeed,
  progress: number,
  time: number,
  out: HerbTransformOut,
): HerbTransformOut {
  const p = clamp01(progress);
  const cradle = smoothstep(0.0, 0.22, p);
  const compress = smoothstep(0.16, 0.56, p);
  const tuckTighten = smoothstep(0.54, 0.86, p);
  const sealPack = smoothstep(0.82, 0.96, p);

  const settleX = seed.openPosX * (1 - cradle * 0.52);
  const settleY = seed.openPosY;
  const settleZ =
    seed.openPosZ - cradle * 0.045 * Math.min(1, Math.abs(seed.openU) * 2.4);

  const bodyR = getConeBodyRadius(seed.packedV);
  const safetyClearance = 0.022 + seed.boundingRadius * 0.95;
  const maxSafeInnerR = Math.max(0.015, bodyR - safetyClearance);
  const compressionScale = 1.0 - tuckTighten * 0.075 - sealPack * 0.03;
  const packedR = maxSafeInnerR * seed.packedRadialFraction * compressionScale;

  const packedX = Math.cos(seed.packedAngle) * packedR;
  const packedZ = Math.sin(seed.packedAngle) * packedR;
  const packedY = (seed.packedV - 0.5) * PAPER_HEIGHT - sealPack * 0.045;

  let x = settleX + (packedX - settleX) * compress;
  let y = settleY + (packedY - settleY) * compress;
  let z = settleZ + (packedZ - settleZ) * compress;

  const tumbleAmount = cradle * 0.55 + compress * 1.15;
  let rotX = seed.rotX + seed.tumbleRate * tumbleAmount;
  let rotY = seed.rotY + seed.tumbleRate * 0.8 * tumbleAmount;
  let rotZ = seed.rotZ + seed.tumbleRate * 0.6 * tumbleAmount;

  let scaleX = seed.scaleX;
  let scaleY = seed.scaleY;
  let scaleZ = seed.scaleZ;

  if (seed.isStray) {
    const fallT = smoothstep(0.79 + seed.strayDelay, 0.995, p);
    if (fallT > 1e-4) {
      const radialBurst = 0.24 + fallT * (0.58 + seed.strayFallSpeed * 0.42);
      const driftAngle = seed.strayDriftAngle + time * 0.18;
      const detachBlend = smoothstep(0, 0.25, fallT);
      x = x * (1 - detachBlend) + Math.cos(driftAngle) * radialBurst * detachBlend;
      z = z * (1 - detachBlend) + Math.sin(driftAngle) * radialBurst * detachBlend;
      y -= Math.pow(fallT, 1.38) * (2.6 + seed.strayFallSpeed * 1.9);

      rotX += fallT * 4.5 * seed.strayFallSpeed + time * 0.35;
      rotY += fallT * 3.8 * seed.strayFallSpeed;
      rotZ += fallT * 3.1;

      const fadeOut = 1 - smoothstep(0.76, 1.0, fallT);
      scaleX *= fadeOut;
      scaleY *= fadeOut;
      scaleZ *= fadeOut;
    }
  } else {
    const openFloat = (1 - compress) * 0.0055;
    if (openFloat > 1e-4) {
      z += Math.sin(time * 1.35 + seed.id * 0.7) * openFloat;
    }
  }

  out.x = x;
  out.y = y;
  out.z = z;
  out.rotX = rotX;
  out.rotY = rotY;
  out.rotZ = rotZ;
  out.scaleX = scaleX;
  out.scaleY = scaleY;
  out.scaleZ = scaleZ;
  return out;
}

