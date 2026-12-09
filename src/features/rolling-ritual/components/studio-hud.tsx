"use client";

import {
  ArrowUpRight,
  Check,
  Flame,
  Link2,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  type JSX,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { siteConfig } from "@/shared/config/site";

import { type HudScrollSnapshot } from "../hooks/use-scroll-engine";
import {
  ROLL_PHASES,
  type RollPhaseDefinition,
  type RollPhaseId,
} from "../utils/scroll-engine";

interface StudioHudProps {
  hudSnapshot: HudScrollSnapshot;
  isMuted: boolean;
  isPuffing: boolean;
  onPuffChange: (active: boolean) => void;
  onToggleAudio: () => void;
  onSelectPhase: (phaseId: RollPhaseId) => void;
  onRollAgain: () => void;
}

function getCleanShareUrl(): string {
  if (typeof window === "undefined") {
    return "";
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete("autostart");
    return url.toString();
  } catch {
    return window.location.href;
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if ("clipboard" in navigator) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Ignore clipboard permission errors
  }
  return false;
}

function StudioHudHeader({
  isMuted,
  onToggleAudio,
}: {
  isMuted: boolean;
  onToggleAudio: () => void;
}): JSX.Element {
  return (
    <header className="flex items-start justify-between px-5 pt-5 sm:px-8 sm:pt-7">
      <div className="pointer-events-auto flex flex-col items-start">
        <span className="font-display text-lg font-semibold leading-none tracking-[0.08em] text-[#F2EAE0] whitespace-nowrap sm:text-xl">
          {siteConfig.shortTitle}
        </span>
        <a
          href={siteConfig.creatorUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="creator-credit-header"
          aria-label={`Created by ${siteConfig.creatorHandle} on Instagram`}
          className="group mt-1.5 inline-flex items-center gap-1.5 font-mono text-[9.5px] tracking-[0.16em] text-[#8D8272] transition-colors duration-150 hover:text-[#FFBA6B] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D99B52] sm:text-[10px]"
        >
          <span>CREATED BY</span>
          <span className="text-[#C6A378] underline decoration-[#D99B52]/40 underline-offset-4 transition-colors duration-150 group-hover:text-[#FFBA6B] group-hover:decoration-[#FFBA6B]">
            {siteConfig.creatorHandle.toUpperCase()}
          </span>
          <ArrowUpRight
            className="h-3 w-3 shrink-0 text-[#D99B52] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </a>
      </div>

      <button
        type="button"
        onClick={onToggleAudio}
        aria-label={
          isMuted ? "Unmute ambient paper audio" : "Mute ambient paper audio"
        }
        aria-pressed={!isMuted}
        data-testid="audio-toggle"
        className="pointer-events-auto flex h-11 min-w-11 items-center justify-center gap-2 border border-[#E8DFCF]/14 bg-[#0D0D0E]/80 px-3 text-[#E8DFCF] transition-colors duration-150 hover:border-[#D99B52]/60 hover:text-[#FFBA6B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D99B52]"
      >
        {isMuted ? (
          <VolumeX
            className="h-4 w-4 shrink-0 text-[#9E9382]"
            aria-hidden="true"
          />
        ) : (
          <Volume2
            className="h-4 w-4 shrink-0 text-[#D99B52]"
            aria-hidden="true"
          />
        )}
        <span className="hidden font-mono text-[10.5px] tracking-[0.16em] sm:inline whitespace-nowrap">
          {isMuted ? "SOUND OFF" : "SOUND ON"}
        </span>
      </button>
    </header>
  );
}

function RightPhaseIndicator({
  activePhase,
  progressPercent,
}: {
  activePhase: RollPhaseDefinition;
  progressPercent: number;
}): JSX.Element {
  return (
    <aside
      aria-label="Current ritual phase"
      className="pointer-events-none fixed right-8 top-1/2 hidden -translate-y-1/2 flex-col items-end gap-2 md:flex"
    >
      <div className="flex items-center gap-3">
        <span className="font-mono text-[11px] tracking-[0.16em] text-[#F2EAE0] whitespace-nowrap">
          <span className="text-[#D99B52]">{activePhase.index}</span>{" "}
          {activePhase.label.toUpperCase()}
        </span>
        <span aria-hidden="true" className="block h-px w-7 bg-[#D99B52]" />
      </div>
      <div className="flex items-center gap-2 pr-10 font-mono text-[10px] tracking-[0.15em] text-[#9E9382] tabular-nums">
        <span className="text-[#C6A378]">{activePhase.subtitle}</span>
        <span aria-hidden="true">·</span>
        <span data-testid="scroll-percent">
          {String(progressPercent).padStart(2, "0")}%
        </span>
      </div>
    </aside>
  );
}

function PuffHoldButton({
  isSmokeStage,
  isPuffing,
  onPuffChange,
}: {
  isSmokeStage: boolean;
  isPuffing: boolean;
  onPuffChange: (active: boolean) => void;
}): JSX.Element {
  const handlePuffKeyDown = (e: KeyboardEvent<HTMLButtonElement>): void => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault();
      onPuffChange(true);
    }
  };

  const handlePuffKeyUp = (e: KeyboardEvent<HTMLButtonElement>): void => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      onPuffChange(false);
    }
  };

  return (
    <button
      type="button"
      disabled={!isSmokeStage}
      data-testid="puff-button"
      aria-pressed={isPuffing}
      aria-label="Hold to puff and intensify glowing ember and psychedelic smoke"
      onPointerDown={(e): void => {
        e.stopPropagation();
        onPuffChange(true);
      }}
      onPointerUp={(e): void => {
        e.stopPropagation();
        onPuffChange(false);
      }}
      onPointerLeave={(): void => {
        onPuffChange(false);
      }}
      onPointerCancel={(): void => {
        onPuffChange(false);
      }}
      onKeyDown={handlePuffKeyDown}
      onKeyUp={handlePuffKeyUp}
      onBlur={(): void => {
        onPuffChange(false);
      }}
      className={`flex h-11 select-none items-center justify-center gap-1.5 border px-3.5 font-mono text-[10px] tracking-[0.13em] whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] sm:gap-2 sm:px-5 sm:text-[11px] sm:tracking-[0.16em] ${
        isPuffing
          ? "border-[#EC4899] bg-[#7C3AED]/28 text-[#FFF8E7]"
          : "border-[#D99B52]/80 bg-[#151214]/92 text-[#F2EAE0] hover:border-[#EC4899]/80 hover:bg-[#1E1621] hover:text-[#FFF8E7]"
      }`}
    >
      <Flame
        className={`h-3.5 w-3.5 shrink-0 transition-colors duration-150 ${
          isPuffing ? "text-[#F59E0B]" : "text-[#EC4899]"
        }`}
        aria-hidden="true"
      />
      <span>{isPuffing ? "PUFFING…" : "HOLD TO PUFF"}</span>
    </button>
  );
}

function SmokeFinaleControls({
  isSmokeStage,
  isPuffing,
  copied,
  onPuffChange,
  onCopyShareLink,
  onRollAgain,
}: {
  isSmokeStage: boolean;
  isPuffing: boolean;
  copied: boolean;
  onPuffChange: (active: boolean) => void;
  onCopyShareLink: () => void;
  onRollAgain: () => void;
}): JSX.Element {
  return (
    <div
      data-testid="sealed-hero-controls"
      aria-hidden={!isSmokeStage}
      className={`absolute inset-x-0 bottom-0 flex flex-col items-center gap-2.5 px-4 transition-all duration-500 ease-out sm:px-5 ${
        isSmokeStage
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-[9.5px] tracking-[0.2em] text-[#C6A378] sm:text-[10px]">
        <span>
          {isPuffing ? "INHALE · EMBER SURGING" : "MOVE TO SWIRL PRISM SMOKE"}
        </span>
        <span aria-hidden="true" className="text-[#E8DFCF]/30">
          ·
        </span>
        <a
          href={siteConfig.creatorUrl}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={isSmokeStage ? 0 : -1}
          data-testid="hero-creator-link"
          aria-label={`Crafted by ${siteConfig.creatorHandle} on Instagram`}
          className="inline-flex items-center gap-1 text-[#E8DFCF] underline decoration-[#D99B52]/45 underline-offset-4 transition-colors duration-150 hover:text-[#FFBA6B] hover:decoration-[#FFBA6B]"
        >
          <span>BY {siteConfig.creatorHandle.toUpperCase()}</span>
          <ArrowUpRight
            className="h-3 w-3 shrink-0 text-[#D99B52]"
            aria-hidden="true"
          />
        </a>
      </div>

      <div className="flex flex-nowrap items-center justify-center gap-2 sm:gap-2.5">
        <PuffHoldButton
          isSmokeStage={isSmokeStage}
          isPuffing={isPuffing}
          onPuffChange={onPuffChange}
        />

        <button
          type="button"
          onClick={onCopyShareLink}
          disabled={!isSmokeStage}
          data-testid="share-link-button"
          className={`flex h-11 items-center justify-center gap-1.5 border px-3 font-mono text-[10px] tracking-[0.12em] whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D99B52] sm:gap-2 sm:px-4 sm:text-[11px] sm:tracking-[0.15em] ${
            copied
              ? "border-[#14B8A6] bg-[#14B8A6]/18 text-[#F2EAE0]"
              : "border-[#E8DFCF]/20 bg-[#111011]/90 text-[#E8DFCF] hover:border-[#D99B52]/70 hover:text-[#FFBA6B]"
          }`}
        >
          {copied ? (
            <Check
              className="h-3.5 w-3.5 shrink-0 text-[#14B8A6]"
              aria-hidden="true"
            />
          ) : (
            <Link2
              className="h-3.5 w-3.5 shrink-0 text-[#D99B52]"
              aria-hidden="true"
            />
          )}
          <span>{copied ? "COPIED" : "PASS IT"}</span>
        </button>

        <button
          type="button"
          onClick={onRollAgain}
          disabled={!isSmokeStage}
          data-testid="roll-again-button"
          aria-label="Roll again from the start"
          className="flex h-11 items-center justify-center gap-1.5 border border-[#E8DFCF]/18 bg-[#0D0D0E]/88 px-3 font-mono text-[10px] tracking-[0.12em] text-[#CFC4B2] whitespace-nowrap transition-colors duration-150 hover:border-[#E8DFCF]/45 hover:text-[#F2EAE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D99B52] sm:gap-2 sm:px-4 sm:text-[11px] sm:tracking-[0.15em]"
        >
          <RotateCcw
            className="h-3.5 w-3.5 shrink-0 text-[#9E9382]"
            aria-hidden="true"
          />
          <span className="hidden sm:inline">ROLL AGAIN</span>
          <span className="sm:hidden">REPLAY</span>
        </button>
      </div>
    </div>
  );
}

function MobilePhaseBar({
  activePhase,
  progressPercent,
  onSelectPhase,
}: {
  activePhase: RollPhaseDefinition;
  progressPercent: number;
  onSelectPhase: (phaseId: RollPhaseId) => void;
}): JSX.Element {
  return (
    <div className="pointer-events-auto mt-3 flex w-full items-center justify-between px-4 md:hidden">
      <div className="flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.12em] whitespace-nowrap">
        <span className="text-[#D99B52]">{activePhase.index}</span>
        <span className="text-[#F2EAE0]" data-testid="mobile-active-phase">
          {activePhase.label.toUpperCase()}
        </span>
      </div>

      <div
        className="flex items-center gap-0.5"
        role="group"
        aria-label="Jump to ritual phase"
      >
        {ROLL_PHASES.map((phase) => {
          const isActive = phase.id === activePhase.id;
          return (
            <button
              key={phase.id}
              type="button"
              onClick={(): void => {
                onSelectPhase(phase.id);
              }}
              aria-label={`Jump to ${phase.index} ${phase.label}`}
              aria-current={isActive ? "step" : undefined}
              className="flex h-11 w-5 items-center justify-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D99B52]"
            >
              <span
                className={`block h-0.5 transition-all duration-200 ${
                  isActive ? "w-4 bg-[#D99B52]" : "w-2 bg-[#E8DFCF]/25"
                }`}
              />
            </button>
          );
        })}
        <span className="ml-1 font-mono text-[10.5px] tracking-[0.1em] text-[#9E9382] tabular-nums">
          {String(progressPercent).padStart(2, "0")}%
        </span>
      </div>
    </div>
  );
}

/**
 * Minimalist editorial HUD floating cleanly over the dark studio canvas.
 */
export function StudioHud({
  hudSnapshot,
  isMuted,
  isPuffing,
  onPuffChange,
  onToggleAudio,
  onSelectPhase,
  onRollAgain,
}: StudioHudProps): JSX.Element {
  const { phaseSnapshot, progressPercent, isAtStart, isSmokeStage } =
    hudSnapshot;
  const activePhase = phaseSnapshot.phase;

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return (): void => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyShareLink = useCallback(async (): Promise<void> => {
    const shareUrl = getCleanShareUrl();
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2400);
    }
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      <StudioHudHeader isMuted={isMuted} onToggleAudio={onToggleAudio} />

      <RightPhaseIndicator
        activePhase={activePhase}
        progressPercent={progressPercent}
      />

      <a
        href={siteConfig.creatorUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="creator-watermark-link"
        aria-label={`Visit ${siteConfig.creatorHandle} on Instagram`}
        className="pointer-events-auto fixed right-8 bottom-8 z-30 hidden items-center gap-2.5 border border-[#E8DFCF]/12 bg-[#0D0D0E]/78 px-3.5 py-2 text-[#9E9382] transition-colors duration-150 hover:border-[#D99B52]/55 hover:text-[#F2EAE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D99B52] md:flex"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-3.5 w-3.5 shrink-0 text-[#D99B52]"
          aria-hidden="true"
        >
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
        <span className="font-mono text-[10px] tracking-[0.18em] whitespace-nowrap">
          <span className="text-[#847A6B]">BY </span>
          <span className="text-[#E8DFCF]">
            {siteConfig.creatorHandle.toUpperCase()}
          </span>
        </span>
        <ArrowUpRight
          className="h-3 w-3 shrink-0 text-[#D99B52]/80"
          aria-hidden="true"
        />
      </a>

      <footer className="relative flex flex-col items-center bg-gradient-to-t from-[#0D0D0E]/95 via-[#0D0D0E]/55 to-transparent pt-10 pb-5 sm:pb-8">
        <div className="relative flex min-h-[82px] w-full items-end justify-center px-4 sm:px-5">
          <div
            data-testid="scroll-cue"
            aria-hidden={!isAtStart}
            className={`pointer-events-none flex flex-col items-center gap-2.5 transition-all duration-500 ease-out ${
              isAtStart
                ? "translate-y-0 opacity-100"
                : "translate-y-3 opacity-0"
            }`}
          >
            <span className="font-mono text-[10.5px] tracking-[0.26em] text-[#D5C9B6]">
              SCROLL TO ROLL
            </span>
            <div className="relative h-9 w-px overflow-hidden bg-[#E8DFCF]/15">
              <span className="animate-scroll-hairline absolute inset-x-0 top-0 h-5 w-px bg-[#D99B52]" />
            </div>
          </div>

          <SmokeFinaleControls
            isSmokeStage={isSmokeStage}
            isPuffing={isPuffing}
            copied={copied}
            onPuffChange={onPuffChange}
            onCopyShareLink={(): void => {
              void handleCopyShareLink();
            }}
            onRollAgain={onRollAgain}
          />
        </div>

        <MobilePhaseBar
          activePhase={activePhase}
          progressPercent={progressPercent}
          onSelectPhase={onSelectPhase}
        />
      </footer>
    </div>
  );
}
