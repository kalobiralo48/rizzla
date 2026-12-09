"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type JSX, type RefObject, useRef } from "react";
import type * as THREE from "three";

import { evaluatePostSealState } from "../utils/ignition-choreography";
import {
  type CursorResponse,
  evaluateAssemblyPose,
  evaluateCursorResponse,
} from "../utils/paper-deformation";
import { dampValue, type ScrollRigState } from "../utils/scroll-engine";

import { BotanicalHerbSystem } from "./botanical-herb-system";
import { EmberCrownMesh } from "./ember-crown-mesh";
import { RollingPaperMesh } from "./rolling-paper-mesh";
import { SpiralFilterTip } from "./spiral-filter-tip";

interface RollingAssemblyProps {
  scrollRigRef: RefObject<ScrollRigState>;
  isSoftwareGl: boolean;
}

const _cursorScratch: CursorResponse = {
  rotX: 0,
  rotY: 0,
  rotZ: 0,
  spinY: 0,
  offsetX: 0,
  offsetY: 0,
};

/**
 * Synchronized 3-level 3D rig uniting paper, filter tip, herb system, and ember crown.
 */
export function RollingAssembly({
  scrollRigRef,
  isSoftwareGl,
}: RollingAssemblyProps): JSX.Element {
  const { size } = useThree();
  const cursorGroupRef = useRef<THREE.Group | null>(null);
  const attitudeGroupRef = useRef<THREE.Group | null>(null);
  const spinGroupRef = useRef<THREE.Group | null>(null);
  const pointerStateRef = useRef({ x: 0, y: 0, vx: 0, vy: 0 });

  useFrame((state, delta) => {
    const safeDt = Math.max(1 / 240, Math.min(delta, 0.08));
    const rig = scrollRigRef.current;
    const elapsed = state.clock.getElapsedTime();
    const aspect = size.width / Math.max(1, size.height);

    const ps = pointerStateRef.current;
    const prevX = ps.x;
    const prevY = ps.y;
    ps.x = dampValue(ps.x, rig.pointerX, 5.2, safeDt);
    ps.y = dampValue(ps.y, rig.pointerY, 5.2, safeDt);
    ps.vx = dampValue(ps.vx, (ps.x - prevX) / safeDt, 7.0, safeDt);
    ps.vy = dampValue(ps.vy, (ps.y - prevY) / safeDt, 7.0, safeDt);

    const post = evaluatePostSealState(
      rig.dampedProgress,
      elapsed,
      rig.puffIntensity,
      aspect,
    );
    const pose = evaluateAssemblyPose(
      post.rollProgress,
      elapsed,
      post.horizontalShift,
    );
    evaluateCursorResponse(
      {
        pointerX: ps.x,
        pointerY: ps.y,
        velX: ps.vx,
        velY: ps.vy,
        progress: post.rollProgress,
      },
      _cursorScratch,
    );

    const kissStabilize = 1 - post.flameKiss * 0.65;

    if (cursorGroupRef.current) {
      cursorGroupRef.current.position.set(
        post.assemblyOffsetX + _cursorScratch.offsetX * kissStabilize,
        post.assemblyOffsetY +
          pose.floatY +
          _cursorScratch.offsetY * kissStabilize,
        0,
      );
      cursorGroupRef.current.rotation.set(
        _cursorScratch.rotX * kissStabilize,
        _cursorScratch.rotY * kissStabilize,
        _cursorScratch.rotZ * kissStabilize,
      );
    }

    if (attitudeGroupRef.current) {
      attitudeGroupRef.current.rotation.set(
        pose.attitudeX,
        0,
        pose.attitudeZ,
      );
    }

    if (spinGroupRef.current) {
      spinGroupRef.current.rotation.y =
        pose.rollSpinY + _cursorScratch.spinY * kissStabilize;
    }
  });

  return (
    <group ref={cursorGroupRef} name="rolling-assembly-cursor">
      <group
        ref={attitudeGroupRef}
        name="rolling-assembly-attitude"
        position={[0, 0, 0]}
        rotation={[0.26, 0, Math.PI * 0.5]}
      >
        <group ref={spinGroupRef} name="rolling-assembly-spin">
          <RollingPaperMesh
            scrollRigRef={scrollRigRef}
            isSoftwareGl={isSoftwareGl}
          />
          <SpiralFilterTip isSoftwareGl={isSoftwareGl} />
          <BotanicalHerbSystem
            scrollRigRef={scrollRigRef}
            isSoftwareGl={isSoftwareGl}
          />
          <EmberCrownMesh scrollRigRef={scrollRigRef} />
        </group>
      </group>
    </group>
  );
}
