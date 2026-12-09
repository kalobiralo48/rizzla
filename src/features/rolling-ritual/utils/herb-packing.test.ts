import { describe, expect, it } from "vitest";

import {
  evaluateHerbTransform,
  generateHerbSeeds,
  HERB_COUNT,
  STRAY_CRUMB_COUNT,
} from "./herb-packing";
import {
  CRUTCH_TOP_Y,
  evaluatePaperVertex,
  getConeBodyRadius,
  PAPER_HEIGHT,
} from "./paper-deformation";

describe("herb-packing", () => {
  it("produces 960+ diverse botanical fragments above the crutch", () => {
    const seeds = generateHerbSeeds();
    expect(seeds).toHaveLength(HERB_COUNT);
    expect(seeds.length).toBeGreaterThanOrEqual(900);

    const strayCount = seeds.filter((s) => s.isStray).length;
    expect(strayCount).toBe(STRAY_CRUMB_COUNT);

    const categories = new Set(seeds.map((s) => s.category));
    expect(categories.has("forest")).toBe(true);
    expect(categories.has("moss")).toBe(true);
    expect(categories.has("sage")).toBe(true);
    expect(categories.has("pistil")).toBe(true);
  });

  it("places every herb particle on top of the open paper surface above the crutch at 0% scroll", () => {
    const seeds = generateHerbSeeds();
    const paperPt = { x: 0, y: 0, z: 0 };
    const out = {
      x: 0,
      y: 0,
      z: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
    };

    for (const seed of seeds) {
      evaluateHerbTransform(seed, 0, 0, out);
      evaluatePaperVertex(
        { u: seed.openU, v: seed.openV, progress: 0, time: 0 },
        paperPt,
      );

      expect(out.y).toBeGreaterThan(CRUTCH_TOP_Y);
      expect(out.z).toBeGreaterThan(paperPt.z);
    }
  });

  it("keeps zero core herb particles poking through the conical paper wall during Tuck, Wrap & Seal", () => {
    const seeds = generateHerbSeeds();
    const out = {
      x: 0,
      y: 0,
      z: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
    };
    const checkpoints = [0.58, 0.72, 0.85, 1.0];

    for (const p of checkpoints) {
      for (const seed of seeds) {
        if (seed.isStray) {
          continue;
        }
        evaluateHerbTransform(seed, p, 1.2, out);
        const r = Math.hypot(out.x, out.z);
        const vAtY = out.y / PAPER_HEIGHT + 0.5;
        const wallR = getConeBodyRadius(vAtY);

        expect(r + seed.boundingRadius * 0.85).toBeLessThan(wallR);
      }
    }
  });

  it("detaches stray crumbs and drifts them downward out of frame during tip twist", () => {
    const seeds = generateHerbSeeds().filter((s) => s.isStray);
    const before = {
      x: 0,
      y: 0,
      z: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
    };
    const mid = { ...before };
    const end = { ...before };

    for (const seed of seeds) {
      evaluateHerbTransform(seed, 0.75, 0, before);
      evaluateHerbTransform(seed, 0.93, 1.0, mid);
      evaluateHerbTransform(seed, 1.0, 2.0, end);

      expect(mid.y).toBeLessThan(before.y - 0.1);
      expect(end.y).toBeLessThan(mid.y - 0.3);
      expect(end.scaleX).toBe(0);
    }
  });
});

