"use client";

import dynamic from "next/dynamic";
import { type JSX, useCallback, useEffect, useState } from "react";

import { useScrollEngine } from "../hooks/use-scroll-engine";
import { audioEngine } from "../utils/audio-engine";

import { StudioHud } from "./studio-hud";

const StudioCanvas = dynamic(
  async () => (await import("../scene/studio-canvas")).StudioCanvas,
  {
    ssr: false,
    loading: (): JSX.Element => (
      <div className="fixed inset-0 z-0 bg-[#0D0D0E]" />
    ),
  },
);

/**
 * Full-viewport 7-stage 3D rolling & lighting ritual with Studio HUD.
 */
export function RollingRitualExperience(): JSX.Element {
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const {
    scrollRigRef,
    hudSnapshot,
    isPuffing,
    setPuffing,
    stepRig,
    scrollToProgress,
    scrollToPhase,
  } = useScrollEngine(true);

  useEffect(() => {
    const unlockOnGesture = (): void => {
      audioEngine.unlock();
      window.removeEventListener("pointerdown", unlockOnGesture);
      window.removeEventListener("keydown", unlockOnGesture);
      window.removeEventListener("touchstart", unlockOnGesture);
    };

    window.addEventListener("pointerdown", unlockOnGesture, {
      once: true,
      passive: true,
    });
    window.addEventListener("keydown", unlockOnGesture, {
      once: true,
      passive: true,
    });
    window.addEventListener("touchstart", unlockOnGesture, {
      once: true,
      passive: true,
    });

    return (): void => {
      window.removeEventListener("pointerdown", unlockOnGesture);
      window.removeEventListener("keydown", unlockOnGesture);
      window.removeEventListener("touchstart", unlockOnGesture);
      audioEngine.dispose();
    };
  }, []);

  const handleToggleAudio = useCallback((): void => {
    const nextMuted = audioEngine.toggleMuted();
    setIsMuted(nextMuted);
  }, []);

  const handleRollAgain = useCallback((): void => {
    setPuffing(false);
    scrollToProgress(0);
  }, [scrollToProgress, setPuffing]);

  const handleStagePointerDown = useCallback((): void => {
    if (hudSnapshot.isSmokeStage) {
      setPuffing(true);
    }
  }, [hudSnapshot.isSmokeStage, setPuffing]);

  const handleStagePointerUp = useCallback((): void => {
    setPuffing(false);
  }, [setPuffing]);

  return (
    <div
      data-testid="app-root"
      data-phase={hudSnapshot.phaseSnapshot.phase.id}
      data-progress={hudSnapshot.progressPercent}
      data-puff={isPuffing ? "active" : "idle"}
      className="relative min-h-screen w-full bg-[#0D0D0E] text-[#E8DFCF]"
    >
      <StudioCanvas scrollRigRef={scrollRigRef} stepRig={stepRig} />

      <main
        aria-label="Interactive rolling and lighting ritual scroll track"
        onPointerDown={handleStagePointerDown}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className="relative z-10 h-[860vh] w-full"
      >
        <div aria-hidden="true" className="h-[100vh]" />
        <div aria-hidden="true" className="h-[170vh]" />
        <div aria-hidden="true" className="h-[145vh]" />
        <div aria-hidden="true" className="h-[75vh]" />
        <div aria-hidden="true" className="h-[120vh]" />
        <div aria-hidden="true" className="h-[135vh]" />
        <div aria-hidden="true" className="h-[115vh]" />
      </main>

      <StudioHud
        hudSnapshot={hudSnapshot}
        isMuted={isMuted}
        isPuffing={isPuffing}
        onPuffChange={setPuffing}
        onToggleAudio={handleToggleAudio}
        onSelectPhase={scrollToPhase}
        onRollAgain={handleRollAgain}
      />
    </div>
  );
}
