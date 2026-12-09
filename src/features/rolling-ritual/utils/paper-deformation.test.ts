import { describe, expect, it } from "vitest";

import {
  CONE_SHOULDER_RADIUS,
  CRUTCH_RADIUS_BOTTOM,
  CRUTCH_RADIUS_TOP,
  type CursorResponse,
  evaluateAssemblyPose,
  evaluateCursorResponse,
  evaluatePaperVertex,
  getConeBodyRadius,
  getTargetColumnRadius,
} from "./paper-deformation";

describe("paper-deformation geometry", () => {
  it("produces finite coordinates across full UV and scroll domain", () => {
    const out = { x: 0, y: 0, z: 0 };
    const ps = [0, 0.12, 0.35, 0.65, 0.85, 1.0];
    const us = [-1, -0.5, 0, 0.5, 1];
    const vs = [0, 0.15, 0.5, 0.88, 1];

    for (const p of ps) {
      for (const u of us) {
        for (const v of vs) {
          evaluatePaperVertex({ u, v, progress: p, time: 1.25 }, out);
          expect(Number.isFinite(out.x)).toBe(true);
          expect(Number.isFinite(out.y)).toBe(true);
          expect(Number.isFinite(out.z)).toBe(true);
        }
      }
    }
  });

  it("starts horizontally straight (filter in right hand) at 0% and stands dead-vertical at 100%", () => {
    const startPose = evaluateAssemblyPose(0, 0);
    const endPose = evaluateAssemblyPose(1, 2.5);

    expect(Math.abs(startPose.attitudeZ - Math.PI / 2)).toBeLessThan(0.02);
    expect(endPose.attitudeZ).toBe(0);
    expect(endPose.attitudeX).toBe(0);
  });

  it("seats filter/herb below paper middle line and lifts top wall taller at 0%", () => {
    const bottomEdge = evaluatePaperVertex(
      { u: -1, v: 0.25, progress: 0, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const topEdge = evaluatePaperVertex(
      { u: 1, v: 0.25, progress: 0, time: 0 },
      { x: 0, y: 0, z: 0 },
    );

    expect(topEdge.x).toBeGreaterThan(0.85);
    expect(topEdge.x).toBeGreaterThan(Math.abs(bottomEdge.x) + 0.2);
    expect(topEdge.z).toBeGreaterThan(0.1);
  });

  it("curls upward from bottom lip only in Step 02 while top gum wall stays upright", () => {
    const botStart = evaluatePaperVertex(
      { u: -1, v: 0.3, progress: 0, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const topStart = evaluatePaperVertex(
      { u: 1, v: 0.3, progress: 0, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const botShape = evaluatePaperVertex(
      { u: -1, v: 0.3, progress: 0.42, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const topShape = evaluatePaperVertex(
      { u: 1, v: 0.3, progress: 0.42, time: 0 },
      { x: 0, y: 0, z: 0 },
    );

    expect(botShape.x).toBeGreaterThan(botStart.x + 0.45);
    expect(topShape.x).toBeGreaterThan(0.85);
    expect(Math.abs(topShape.x - topStart.x)).toBeLessThan(0.28);
  });

  it("forms an unmistakable conical taper from slim conical filter to wide shoulder", () => {
    const rBase = getConeBodyRadius(0.0);
    const rCrutchTop = getConeBodyRadius(0.185);
    const rMid = getConeBodyRadius(0.55);
    const rShoulder = getConeBodyRadius(0.85);

    expect(Math.abs(rBase - CRUTCH_RADIUS_BOTTOM)).toBeLessThan(0.015);
    expect(rCrutchTop).toBeGreaterThan(rBase);
    expect(Math.abs(rCrutchTop - CRUTCH_RADIUS_TOP)).toBeLessThan(0.015);
    expect(rMid).toBeGreaterThan(rCrutchTop + 0.04);
    expect(rShoulder).toBeGreaterThanOrEqual(CONE_SHOULDER_RADIUS - 0.01);
    expect(rShoulder / rBase).toBeGreaterThan(2.0);
  });
});

describe("paper-deformation tuck and seal", () => {

  it("propagates bottom tuck from filter side first before upper cone", () => {
    const tuckFilter = evaluatePaperVertex(
      { u: -1, v: 0.08, progress: 0.62, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const glueFilter = evaluatePaperVertex(
      { u: 1, v: 0.08, progress: 0.62, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const tuckUpper = evaluatePaperVertex(
      { u: -1, v: 0.78, progress: 0.62, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const glueUpper = evaluatePaperVertex(
      { u: 1, v: 0.78, progress: 0.62, time: 0 },
      { x: 0, y: 0, z: 0 },
    );

    const filterOpenRatio =
      Math.hypot(glueFilter.x - tuckFilter.x, glueFilter.z - tuckFilter.z) /
      getConeBodyRadius(0.08);
    const upperOpenRatio =
      Math.hypot(glueUpper.x - tuckUpper.x, glueUpper.z - tuckUpper.z) /
      getConeBodyRadius(0.78);

    expect(filterOpenRatio).toBeLessThan(upperOpenRatio - 0.35);

    const tuckSealed = evaluatePaperVertex(
      { u: -1, v: 0.08, progress: 0.85, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const glueSealed = evaluatePaperVertex(
      { u: 1, v: 0.08, progress: 0.85, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    expect(Math.hypot(tuckSealed.x, tuckSealed.z)).toBeLessThan(
      Math.hypot(glueSealed.x, glueSealed.z),
    );
  });

  it("hugs slim crutch at base, flares into cone, and pinches top into twisted wick at 100%", () => {
    const baseSample = evaluatePaperVertex(
      { u: 0.2, v: 0.04, progress: 1.0, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const shoulderSample = evaluatePaperVertex(
      { u: 0.2, v: 0.8, progress: 1.0, time: 0 },
      { x: 0, y: 0, z: 0 },
    );
    const tipSample = evaluatePaperVertex(
      { u: 0.2, v: 0.99, progress: 1.0, time: 0 },
      { x: 0, y: 0, z: 0 },
    );

    const rBase = Math.hypot(baseSample.x, baseSample.z);
    const rShoulder = Math.hypot(shoulderSample.x, shoulderSample.z);
    const rTip = Math.hypot(tipSample.x, tipSample.z);

    expect(Math.abs(rBase - CRUTCH_RADIUS_BOTTOM)).toBeLessThan(0.03);
    expect(rShoulder).toBeGreaterThan(rBase * 1.9);
    expect(rTip).toBeLessThan(0.045);
    expect(getTargetColumnRadius(0.99, 1.0)).toBeLessThan(0.03);
  });
});

describe("paper-deformation cursor response", () => {
  it("returns zero at center and responds smoothly to cursor movement", () => {
    const out: CursorResponse = {
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      spinY: 0,
      offsetX: 0,
      offsetY: 0,
    };

    evaluateCursorResponse(
      { pointerX: 0, pointerY: 0, velX: 0, velY: 0, progress: 1.0 },
      out,
    );
    expect(out).toEqual({
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      spinY: 0,
      offsetX: 0,
      offsetY: 0,
    });

    evaluateCursorResponse(
      { pointerX: 0.85, pointerY: -0.6, velX: 0.5, velY: -0.3, progress: 1.0 },
      out,
    );
    expect(out.rotY).toBeGreaterThan(0.35);
    expect(out.rotX).toBeLessThan(-0.18);
    expect(out.spinY).toBeGreaterThan(0.5);
    expect(out.rotZ).toBeLessThan(-0.05);
    expect(out.offsetX).toBeGreaterThan(0.1);
    expect(out.offsetY).toBeGreaterThan(0.05);

    evaluateCursorResponse(
      { pointerX: 99, pointerY: -99, velX: 50, velY: -50, progress: 0.5 },
      out,
    );
    expect(Math.abs(out.rotY)).toBeLessThan(0.8);
    expect(Math.abs(out.rotX)).toBeLessThan(0.7);
  });
});
