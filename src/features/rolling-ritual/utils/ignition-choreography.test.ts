import { describe, expect, it } from "vitest";

import {
  evaluatePostSealState,
  evaluateZippoPose,
  TRIM_CROWN_LOCAL_Y,
} from "./ignition-choreography";
import { evaluateAssemblyPose } from "./paper-deformation";

describe("ignition-choreography", () => {
  it("keeps Step 04 (Sealed) dead-vertical centered with attached tip and no lighter or smoke", () => {
    const s = evaluatePostSealState(0.556, 1.0, 0, 1.6);
    const pose = evaluateAssemblyPose(s.rollProgress, 1.0, s.horizontalShift);

    expect(s.rollProgress).toBeGreaterThan(0.99);
    expect(s.horizontalShift).toBe(0);
    expect(s.assemblyOffsetX).toBe(0);
    expect(s.tipDetach).toBe(0);
    expect(s.tipOpacity).toBe(1);
    expect(s.zippoVisible).toBe(false);
    expect(s.emberGlow).toBe(0);
    expect(s.smokeIntensity).toBe(0);
    expect(pose.attitudeZ).toBe(0);
  });

  it("rotates Step 05 horizontally with filter on LEFT and pinches off tip cleanly before Zippo enters", () => {
    const midTrim = evaluatePostSealState(0.668, 2.0, 0, 1.6);
    const pose = evaluateAssemblyPose(
      midTrim.rollProgress,
      2.0,
      midTrim.horizontalShift,
    );

    expect(midTrim.horizontalShift).toBe(1);
    expect(Math.abs(pose.attitudeZ + Math.PI / 2)).toBeLessThan(0.02);
    expect(midTrim.assemblyOffsetX).toBeLessThan(-1.0);
    expect(midTrim.tipDetach).toBeGreaterThan(0.4);
    expect(midTrim.wickOffsetY).toBeGreaterThan(0.5);
    expect(midTrim.zippoVisible).toBe(false);
  });

  it("brings brushed brass Zippo in, opens lid, strikes flint, lights flame & ignites ember in Step 06", () => {
    const preSpark = evaluatePostSealState(0.76, 3.0, 0, 1.6);
    const sparkMoment = evaluatePostSealState(0.79, 3.0, 0, 1.6);
    const lightingMoment = evaluatePostSealState(0.835, 3.0, 0, 1.6);

    expect(preSpark.zippoVisible).toBe(true);
    expect(preSpark.tipOpacity).toBe(0);
    expect(preSpark.lidOpen).toBeGreaterThan(0.5);

    const sparkZippo = evaluateZippoPose(sparkMoment, 3.0);
    expect(sparkZippo.lidAngle).toBeGreaterThan(1.8);
    expect(sparkZippo.sparkEnvelope).toBeGreaterThan(0.5);
    expect(sparkZippo.wheelAngle).toBeGreaterThan(2.0);

    const litZippo = evaluateZippoPose(lightingMoment, 3.0);
    expect(litZippo.flameStrength).toBeGreaterThan(0.9);
    expect(lightingMoment.flameKiss).toBeGreaterThan(0.8);
    expect(lightingMoment.emberGlow).toBeGreaterThan(0.15);
    expect(
      Math.abs(litZippo.posX - (lightingMoment.tipWorldX + 0.18)),
    ).toBeLessThan(0.25);
    expect(TRIM_CROWN_LOCAL_Y).toBeGreaterThan(1.3);
  });

  it("dismisses Zippo, centers the lit joint, sustains ember + prism smoke, and surges on puff in Step 07", () => {
    const resting = evaluatePostSealState(1.0, 4.0, 0, 1.6);
    const puffing = evaluatePostSealState(1.0, 4.0, 1.0, 1.6);

    expect(resting.zippoVisible).toBe(false);
    const filterWorldX = resting.assemblyOffsetX - 1.94;
    const opticalMidX = (filterWorldX + resting.tipWorldX) * 0.5;
    expect(Math.abs(opticalMidX)).toBeLessThan(0.01);
    expect(resting.emberGlow).toBeGreaterThan(0.55);
    expect(resting.smokeIntensity).toBeGreaterThan(0.75);
    expect(puffing.emberGlow).toBeGreaterThan(resting.emberGlow + 0.12);
    expect(puffing.smokeIntensity).toBeGreaterThan(
      resting.smokeIntensity + 0.1,
    );
  });
});

