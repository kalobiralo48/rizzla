"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { type JSX, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { type CameraRigPose, evaluateCameraRig } from "../utils/camera-choreography";
import { dampValue, type ScrollRigState } from "../utils/scroll-engine";
import {
  isSoftwareWebGL,
  isWebGLAvailable,
  scheduleAfterDraw,
} from "../utils/webgl";

import { AmbientDust } from "./ambient-dust";
import { BrushedBrassZippo } from "./brushed-brass-zippo";
import { PsychedelicSmokeSystem } from "./psychedelic-smoke-system";
import { RollingAssembly } from "./rolling-assembly";
import { StudioLights } from "./studio-lights";

interface StudioCanvasProps {
  scrollRigRef: RefObject<ScrollRigState>;
  stepRig: (dt: number) => void;
}

const _camTarget = new THREE.Vector3(0, 0, 0);
const _camPose: CameraRigPose = {
  posX: 0,
  posY: 0,
  posZ: 7.2,
  targetX: 0,
  targetY: 0,
  targetZ: 0,
  fov: 38,
};

function isMobileDevice(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const hasCoarsePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  return (
    hasCoarsePointer || Math.min(window.innerWidth, window.innerHeight) < 768
  );
}

interface SceneControllerProps {
  scrollRigRef: RefObject<ScrollRigState>;
  stepRig: (dt: number) => void;
  isSoftwareGl: boolean;
}

function SceneController({
  scrollRigRef,
  stepRig,
  isSoftwareGl,
}: SceneControllerProps): null {
  const { gl, invalidate } = useThree();
  const smoothedPointerRef = useRef({ x: 0, y: 0 });
  const lastSoftwareStepRef = useRef<number>(0);

  useEffect(() => {
    lastSoftwareStepRef.current = performance.now();
  }, []);

  useEffect(() => {
    if (!isSoftwareGl) {
      return;
    }

    let cancelAfterDraw: (() => void) | null = null;
    let active = true;

    const pulse = (): void => {
      if (!active) {
        return;
      }
      invalidate();
      cancelAfterDraw = scheduleAfterDraw(
        gl.getContext(),
        () => {
          if (active) {
            pulse();
          }
        },
        85,
      );
    };

    pulse();

    const onScroll = (): void => {
      invalidate();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return (): void => {
      active = false;
      cancelAfterDraw?.();
      window.removeEventListener("scroll", onScroll);
    };
  }, [gl, invalidate, isSoftwareGl]);

  useFrame((state, delta) => {
    let dt = delta;
    if (isSoftwareGl) {
      const now = performance.now();
      dt = Math.min(
        0.08,
        Math.max(1 / 120, (now - lastSoftwareStepRef.current) / 1000),
      );
      lastSoftwareStepRef.current = now;
    }

    stepRig(dt);

    const rig = scrollRigRef.current;
    smoothedPointerRef.current.x = dampValue(
      smoothedPointerRef.current.x,
      rig.pointerX,
      3.6,
      dt,
    );
    smoothedPointerRef.current.y = dampValue(
      smoothedPointerRef.current.y,
      rig.pointerY,
      3.6,
      dt,
    );

    const activeCamera = state.camera;
    const aspect =
      activeCamera instanceof THREE.PerspectiveCamera
        ? activeCamera.aspect
        : window.innerWidth / Math.max(1, window.innerHeight);

    evaluateCameraRig(
      {
        progress: rig.dampedProgress,
        aspect,
        fovDeg: 38,
        parallaxX: smoothedPointerRef.current.x,
        parallaxY: smoothedPointerRef.current.y,
      },
      _camPose,
    );

    activeCamera.position.set(_camPose.posX, _camPose.posY, _camPose.posZ);
    _camTarget.set(_camPose.targetX, _camPose.targetY, _camPose.targetZ);
    activeCamera.lookAt(_camTarget);

    if (
      activeCamera instanceof THREE.PerspectiveCamera &&
      Math.abs(activeCamera.fov - _camPose.fov) > 0.02
    ) {
      activeCamera.fov = _camPose.fov;
      activeCamera.updateProjectionMatrix();
    }
  });

  return null;
}

export function StudioCanvas({
  scrollRigRef,
  stepRig,
}: StudioCanvasProps): JSX.Element {
  const webglAvailable = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => isSoftwareWebGL(), []);
  const mobileGpu = useMemo(() => isMobileDevice(), []);
  const [contextLost, setContextLost] = useState(false);

  if (!webglAvailable || contextLost) {
    return (
      <div
        data-testid="studio-canvas-fallback"
        className="fixed inset-0 z-0 flex items-center justify-center bg-[#0D0D0E]"
      >
        <div className="max-w-xs border border-[#E8DFCF]/15 bg-[#131211] px-6 py-5 text-center">
          <p className="font-mono text-[11px] tracking-[0.16em] text-[#D99B52]">
            STUDIO VIEWPORT
          </p>
          <p className="mt-2 text-sm text-[#AEA393]">
            {contextLost
              ? "Graphics context interrupted. Restoring studio stage..."
              : "WebGL is unavailable on this device. Editorial scroll index remains active."}
          </p>
        </div>
      </div>
    );
  }

  let dpr: number | [number, number] = [1, 2];
  if (isSoftwareGl) {
    dpr = 1;
  } else if (mobileGpu) {
    dpr = [1, 1.5];
  }

  return (
    <div
      data-testid="studio-canvas-mount"
      className="fixed inset-0 z-0 h-full w-full bg-[#0D0D0E]"
    >
      <Canvas
        frameloop={isSoftwareGl ? "demand" : "always"}
        shadows={!isSoftwareGl}
        dpr={dpr}
        camera={{ position: [-0.26, 1.18, 7.1], fov: 38, near: 0.1, far: 40 }}
        gl={{
          antialias: !isSoftwareGl,
          alpha: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ gl, scene }): void => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          scene.background = new THREE.Color("#0D0D0E");
          scene.fog = new THREE.FogExp2("#0D0D0E", 0.055);

          const canvas = gl.domElement;
          const handleLost = (e: Event): void => {
            e.preventDefault();
            setContextLost(true);
          };
          const handleRestored = (): void => {
            setContextLost(false);
          };
          canvas.addEventListener("webglcontextlost", handleLost, false);
          canvas.addEventListener(
            "webglcontextrestored",
            handleRestored,
            false,
          );
        }}
      >
        <color attach="background" args={["#0D0D0E"]} />
        <fogExp2 attach="fog" args={["#0D0D0E", 0.055]} />

        <SceneController
          scrollRigRef={scrollRigRef}
          stepRig={stepRig}
          isSoftwareGl={isSoftwareGl}
        />

        <StudioLights isSoftwareGl={isSoftwareGl} />
        <AmbientDust scrollRigRef={scrollRigRef} />
        <RollingAssembly
          scrollRigRef={scrollRigRef}
          isSoftwareGl={isSoftwareGl}
        />
        <BrushedBrassZippo
          scrollRigRef={scrollRigRef}
          isSoftwareGl={isSoftwareGl}
        />
        <PsychedelicSmokeSystem
          scrollRigRef={scrollRigRef}
          isSoftwareGl={isSoftwareGl}
        />

        {!isSoftwareGl && (
          <EffectComposer multisampling={0}>
            <Bloom
              mipmapBlur
              luminanceThreshold={0.85}
              luminanceSmoothing={0.25}
              intensity={0.32}
            />
            <Vignette eskil={false} offset={0.22} darkness={0.62} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}

