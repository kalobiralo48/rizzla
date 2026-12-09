import { describe, expect, it } from "vitest";

import {
  clamp01,
  dampValue,
  getPhaseFromProgress,
  getRollProgress,
  ROLL_END_PROGRESS,
  ROLL_PHASES,
  smoothstep,
} from "./scroll-engine";

describe("scroll-engine", () => {
  it("maps all 7 phases accurately across boundaries", () => {
    expect(ROLL_PHASES).toHaveLength(7);
    expect(getPhaseFromProgress(0.0).phase.id).toBe("prep");
    expect(getPhaseFromProgress(0.0).localProgress).toBe(0);

    expect(getPhaseFromProgress(0.111).phase.id).toBe("prep");
    expect(getPhaseFromProgress(0.112).phase.id).toBe("shape");
    expect(getPhaseFromProgress(0.308).phase.id).toBe("tuck");
    expect(getPhaseFromProgress(0.476).phase.id).toBe("sealed");
    expect(getPhaseFromProgress(ROLL_END_PROGRESS).phase.id).toBe("trim");
    expect(getPhaseFromProgress(0.7).phase.id).toBe("ignite");
    expect(getPhaseFromProgress(0.86).phase.id).toBe("smoke");
    expect(getPhaseFromProgress(1.0).phase.id).toBe("smoke");
    expect(getPhaseFromProgress(1.0).localProgress).toBe(1);
  });

  it("maps 0..ROLL_END_PROGRESS to 0..1 and clamps at 1 beyond Step 04", () => {
    expect(getRollProgress(0)).toBe(0);
    expect(
      Math.abs(getRollProgress(ROLL_END_PROGRESS * 0.5) - 0.5),
    ).toBeLessThan(1e-6);
    expect(getRollProgress(ROLL_END_PROGRESS)).toBe(1);
    expect(getRollProgress(0.82)).toBe(1);
    expect(getRollProgress(1.0)).toBe(1);
  });

  it("clamps out-of-range inputs cleanly", () => {
    expect(getPhaseFromProgress(-0.5).phase.id).toBe("prep");
    expect(getPhaseFromProgress(-0.5).globalProgress).toBe(0);
    expect(getPhaseFromProgress(1.8).phase.id).toBe("smoke");
    expect(getPhaseFromProgress(1.8).globalProgress).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
  });

  it("covers continuous [0, 1] range without gaps", () => {
    expect(ROLL_PHASES[0].start).toBe(0);
    expect(ROLL_PHASES[ROLL_PHASES.length - 1].end).toBe(1);
    for (let i = 1; i < ROLL_PHASES.length; i++) {
      expect(ROLL_PHASES[i].start).toBe(ROLL_PHASES[i - 1].end);
    }
  });

  it("converges monotonically and is frame-rate independent", () => {
    const oneStep = dampValue(0, 1, 5.5, 0.032);
    const halfStep = dampValue(0, 1, 5.5, 0.016);
    const twoSteps = dampValue(halfStep, 1, 5.5, 0.016);

    expect(halfStep).toBeGreaterThan(0);
    expect(halfStep).toBeLessThan(oneStep);
    expect(Math.abs(oneStep - twoSteps)).toBeLessThan(1e-6);

    let val = 0;
    for (let i = 0; i < 120; i++) {
      val = dampValue(val, 1, 5.5, 1 / 60);
    }
    expect(val).toBeGreaterThan(0.999);
  });

  it("returns smooth S-curve values from smoothstep", () => {
    expect(smoothstep(0.2, 0.8, 0.2)).toBe(0);
    expect(Math.abs(smoothstep(0.2, 0.8, 0.5) - 0.5)).toBeLessThan(1e-12);
    expect(smoothstep(0.2, 0.8, 0.8)).toBe(1);
  });
});
