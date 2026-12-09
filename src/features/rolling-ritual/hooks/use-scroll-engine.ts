"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { audioEngine } from "../utils/audio-engine";
import { computeGyroParallax } from "../utils/camera-choreography";
import {
  type ActivePhaseSnapshot,
  clamp01,
  createInitialScrollRigState,
  dampValue,
  getPhaseFromProgress,
  getRollProgress,
  ROLL_PHASES,
  type RollPhaseId,
  SCROLL_DAMP_LAMBDA,
  type ScrollRigState,
} from "../utils/scroll-engine";

export interface HudScrollSnapshot {
  phaseSnapshot: ActivePhaseSnapshot;
  progressPercent: number;
  isAtStart: boolean;
  isSmokeStage: boolean;
}

export interface UseScrollEngineResult {
  scrollRigRef: RefObject<ScrollRigState>;
  hudSnapshot: HudScrollSnapshot;
  isPuffing: boolean;
  setPuffing: (active: boolean) => void;
  stepRig: (dt: number) => void;
  scrollToProgress: (normalizedTarget: number) => void;
  scrollToPhase: (phaseId: RollPhaseId) => void;
}

function buildHudSnapshot(progress: number): HudScrollSnapshot {
  const phaseSnapshot = getPhaseFromProgress(progress);
  const progressPercent = Math.round(phaseSnapshot.globalProgress * 100);
  return {
    phaseSnapshot,
    progressPercent,
    isAtStart: phaseSnapshot.globalProgress < 0.025,
    isSmokeStage: phaseSnapshot.globalProgress >= 0.86,
  };
}

function readDocumentScrollProgress(): number {
  const doc = document.documentElement;
  const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
  const currentY = window.scrollY || doc.scrollTop || 0;
  return clamp01(currentY / maxScroll);
}

function attachRigListeners(
  scrollRigRef: RefObject<ScrollRigState>,
  onPuffStop: () => void,
): () => void {
  let baselineBeta: number | null = null;
  let baselineGamma: number | null = null;
  const prevPointer = { x: 0, y: 0, t: 0 };

  const syncRawScroll = (): void => {
    scrollRigRef.current.rawProgress = readDocumentScrollProgress();
  };

  const handlePointerMove = (e: PointerEvent): void => {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    const clampedX = Math.max(-1, Math.min(1, nx));
    const clampedY = Math.max(-1, Math.min(1, ny));

    const now = performance.now();
    if (prevPointer.t > 0) {
      const dtSec = Math.max(0.008, (now - prevPointer.t) / 1000);
      const vx = Math.max(-3.5, Math.min(3.5, (clampedX - prevPointer.x) / dtSec));
      const vy = Math.max(-3.5, Math.min(3.5, (clampedY - prevPointer.y) / dtSec));
      scrollRigRef.current.swirlVelX = Math.max(
        -2.4,
        Math.min(2.4, scrollRigRef.current.swirlVelX * 0.45 + vx * 0.55),
      );
      scrollRigRef.current.swirlVelY = Math.max(
        -2.4,
        Math.min(2.4, scrollRigRef.current.swirlVelY * 0.45 + vy * 0.55),
      );
    }
    prevPointer.x = clampedX;
    prevPointer.y = clampedY;
    prevPointer.t = now;
    scrollRigRef.current.pointerX = clampedX;
    scrollRigRef.current.pointerY = clampedY;
  };

  const handlePointerLeave = (): void => {
    scrollRigRef.current.pointerX = 0;
    scrollRigRef.current.pointerY = 0;
    scrollRigRef.current.isPuffing = false;
    onPuffStop();
  };

  const handleGlobalPointerUp = (): void => {
    if (scrollRigRef.current.isPuffing) {
      scrollRigRef.current.isPuffing = false;
      onPuffStop();
    }
  };

  const handleDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (e.beta === null || e.gamma === null) {
      return;
    }
    if (baselineBeta === null || baselineGamma === null) {
      baselineBeta = e.beta;
      baselineGamma = e.gamma;
    }
    const tilt = computeGyroParallax({
      beta: e.beta,
      gamma: e.gamma,
      baselineBeta,
      baselineGamma,
      maxTiltDeg: 18,
    });
    scrollRigRef.current.pointerX = tilt.x;
    scrollRigRef.current.pointerY = tilt.y;
  };

  syncRawScroll();
  window.addEventListener("scroll", syncRawScroll, { passive: true });
  window.addEventListener("resize", syncRawScroll, { passive: true });
  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  window.addEventListener("pointerup", handleGlobalPointerUp, {
    passive: true,
  });
  window.addEventListener("pointercancel", handleGlobalPointerUp, {
    passive: true,
  });
  document.documentElement.addEventListener("mouseleave", handlePointerLeave, {
    passive: true,
  });
  window.addEventListener("deviceorientation", handleDeviceOrientation, {
    passive: true,
  });

  return (): void => {
    window.removeEventListener("scroll", syncRawScroll);
    window.removeEventListener("resize", syncRawScroll);
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", handleGlobalPointerUp);
    window.removeEventListener("pointercancel", handleGlobalPointerUp);
    document.documentElement.removeEventListener(
      "mouseleave",
      handlePointerLeave,
    );
    window.removeEventListener("deviceorientation", handleDeviceOrientation);
  };
}

export function useScrollEngine(enabled: boolean): UseScrollEngineResult {
  const scrollRigRef = useRef<ScrollRigState>(createInitialScrollRigState());
  const [hudSnapshot, setHudSnapshot] = useState<HudScrollSnapshot>(() =>
    buildHudSnapshot(0),
  );
  const [isPuffing, setIsPuffingState] = useState<boolean>(false);

  const lastReportedPercentRef = useRef<number>(0);
  const lastReportedPhaseRef = useRef<RollPhaseId>("prep");
  const lastReportedStartRef = useRef<boolean>(true);
  const lastReportedSmokeRef = useRef<boolean>(false);

  const setPuffing = useCallback((active: boolean): void => {
    const canPuff = active && scrollRigRef.current.dampedProgress >= 0.84;
    scrollRigRef.current.isPuffing = canPuff;
    setIsPuffingState(canPuff);
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    return attachRigListeners(scrollRigRef, () => {
      setIsPuffingState(false);
    });
  }, [enabled]);

  const stepRig = useCallback((dt: number): void => {
    const rig = scrollRigRef.current;
    const safeDt = Math.max(1 / 240, Math.min(dt, 0.1));
    const prev = rig.dampedProgress;
    const next = dampValue(prev, rig.rawProgress, SCROLL_DAMP_LAMBDA, safeDt);
    const instantVelocity = (next - prev) / safeDt;

    rig.dampedProgress =
      Math.abs(rig.rawProgress - next) < 0.00015 ? rig.rawProgress : next;
    rig.rollProgress = getRollProgress(rig.dampedProgress);
    rig.velocity = dampValue(rig.velocity, instantVelocity, 10, safeDt);
    rig.absVelocity = dampValue(
      rig.absVelocity,
      Math.abs(instantVelocity),
      9,
      safeDt,
    );

    rig.swirlVelX = dampValue(rig.swirlVelX, 0, 3.2, safeDt);
    rig.swirlVelY = dampValue(rig.swirlVelY, 0, 3.2, safeDt);

    if (rig.dampedProgress < 0.84 && rig.isPuffing) {
      rig.isPuffing = false;
      setIsPuffingState(false);
    }

    const puffTarget = rig.isPuffing ? 1 : 0;
    rig.puffIntensity = dampValue(
      rig.puffIntensity,
      puffTarget,
      rig.isPuffing ? 4.4 : 2.3,
      safeDt,
    );

    const phaseSnap = getPhaseFromProgress(rig.dampedProgress);
    rig.activePhase = phaseSnap.phase.id;
    audioEngine.setScrollVelocity(
      rig.absVelocity,
      rig.dampedProgress,
      rig.puffIntensity,
    );

    const pct = Math.round(rig.dampedProgress * 100);
    const isAtStart = rig.dampedProgress < 0.025;
    const isSmokeStage = rig.dampedProgress >= 0.86;

    if (
      pct !== lastReportedPercentRef.current ||
      phaseSnap.phase.id !== lastReportedPhaseRef.current ||
      isAtStart !== lastReportedStartRef.current ||
      isSmokeStage !== lastReportedSmokeRef.current
    ) {
      lastReportedPercentRef.current = pct;
      lastReportedPhaseRef.current = phaseSnap.phase.id;
      lastReportedStartRef.current = isAtStart;
      lastReportedSmokeRef.current = isSmokeStage;
      setHudSnapshot({
        phaseSnapshot: phaseSnap,
        progressPercent: pct,
        isAtStart,
        isSmokeStage,
      });
    }
  }, []);

  const scrollToProgress = useCallback((normalizedTarget: number): void => {
    const clamped = clamp01(normalizedTarget);
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    window.scrollTo({
      top: Math.round(clamped * maxScroll),
      behavior: "smooth",
    });
  }, []);

  const scrollToPhase = useCallback(
    (phaseId: RollPhaseId): void => {
      const targetPhase = ROLL_PHASES.find((p) => p.id === phaseId);
      if (targetPhase) {
        scrollToProgress(targetPhase.scrollTarget);
      }
    },
    [scrollToProgress],
  );

  return {
    scrollRigRef,
    hudSnapshot,
    isPuffing,
    setPuffing,
    stepRig,
    scrollToProgress,
    scrollToPhase,
  };
}
