import { describe, expect, it } from "vitest";

import {
  type CameraRigPose,
  computeGyroParallax,
  evaluateCameraRig,
} from "./camera-choreography";
import { ROLL_END_PROGRESS } from "./scroll-engine";

function createPose(): CameraRigPose {
  return {
    posX: 0,
    posY: 0,
    posZ: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    fov: 38,
  };
}

describe("evaluateCameraRig", () => {
  it("produces finite coordinates across the entire 7-phase scroll range for desktop and mobile aspects", () => {
    const pose = createPose();
    const aspects = [0.46, 0.75, 1.0, 1.6, 2.0];

    for (const aspect of aspects) {
      for (let i = 0; i <= 25; i++) {
        const p = i / 25;
        evaluateCameraRig(
          { progress: p, aspect, parallaxX: 0.3, parallaxY: -0.2 },
          pose,
        );
        expect(Number.isFinite(pose.posX)).toBe(true);
        expect(Number.isFinite(pose.posY)).toBe(true);
        expect(Number.isFinite(pose.posZ) && pose.posZ > 3.5).toBe(true);
        expect(Number.isFinite(pose.targetX)).toBe(true);
        expect(Number.isFinite(pose.targetY)).toBe(true);
        expect(
          Number.isFinite(pose.fov) && pose.fov > 30 && pose.fov < 45,
        ).toBe(true);
      }
    }
  });

  it("frames mobile 9:16 cleanly across horizontal open, vertical sealed, and horizontal smoke", () => {
    const startMobile = evaluateCameraRig(
      { progress: 0, aspect: 390 / 844, parallaxX: 0, parallaxY: 0 },
      createPose(),
    );
    const sealedMobile = evaluateCameraRig(
      {
        progress: ROLL_END_PROGRESS,
        aspect: 390 / 844,
        parallaxX: 0,
        parallaxY: 0,
      },
      createPose(),
    );
    const smokeMobile = evaluateCameraRig(
      { progress: 1.0, aspect: 390 / 844, parallaxX: 0, parallaxY: 0 },
      createPose(),
    );

    expect(startMobile.posZ).toBeGreaterThan(12);
    expect(sealedMobile.posZ).toBeLessThan(startMobile.posZ - 4);
    expect(smokeMobile.posZ).toBeGreaterThan(14);
  });

  it("starts angled above trough at 0%, locks straight-on at Step 04, and shifts for Steps 05-07", () => {
    const start = evaluateCameraRig(
      { progress: 0, aspect: 16 / 10, parallaxX: 0, parallaxY: 0 },
      createPose(),
    );
    const sealed = evaluateCameraRig(
      {
        progress: ROLL_END_PROGRESS,
        aspect: 16 / 10,
        parallaxX: 0,
        parallaxY: 0,
      },
      createPose(),
    );
    const smoke = evaluateCameraRig(
      { progress: 1.0, aspect: 16 / 10, parallaxX: 0, parallaxY: 0 },
      createPose(),
    );

    expect(start.posY).toBeGreaterThan(1.0);
    expect(sealed.posX).toBe(0);
    expect(sealed.posY).toBe(0);
    expect(sealed.targetX).toBe(0);
    expect(smoke.targetY).toBeGreaterThan(sealed.targetY + 0.2);
  });
});

describe("computeGyroParallax", () => {
  it("returns zero for null or non-finite sensor readings and clamps large tilts cleanly", () => {
    expect(
      computeGyroParallax({
        beta: null,
        gamma: 10,
        baselineBeta: 45,
        baselineGamma: 0,
      }),
    ).toEqual({ x: 0, y: 0 });
    expect(
      computeGyroParallax({
        beta: 45,
        gamma: 0,
        baselineBeta: 45,
        baselineGamma: 0,
      }),
    ).toEqual({ x: 0, y: 0 });

    const mid = computeGyroParallax({
      beta: 54,
      gamma: -9,
      baselineBeta: 45,
      baselineGamma: 0,
      maxTiltDeg: 18,
    });
    expect(Math.abs(mid.x - -0.5)).toBeLessThan(1e-9);
    expect(Math.abs(mid.y - 0.5)).toBeLessThan(1e-9);

    const clamped = computeGyroParallax({
      beta: 120,
      gamma: -90,
      baselineBeta: 45,
      baselineGamma: 0,
      maxTiltDeg: 18,
    });
    expect(clamped).toEqual({ x: -1, y: 1 });
  });
});
