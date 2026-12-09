"use client";

import { useThree } from "@react-three/fiber";
import { type JSX, useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

interface StudioLightsProps {
  isSoftwareGl: boolean;
}

/**
 * Three-point warm tungsten macro studio rig + procedural RoomEnvironment IBL.
 */
export function StudioLights({ isSoftwareGl }: StudioLightsProps): JSX.Element {
  const { gl } = useThree();
  const groupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    let root: THREE.Object3D | null = groupRef.current;
    while (root?.parent) {
      root = root.parent;
    }
    if (!(root instanceof THREE.Scene)) {
      return;
    }

    const targetScene = root;
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const renderTarget = pmrem.fromScene(roomEnv, 0.04);

    targetScene.environment = renderTarget.texture;
    if ("environmentIntensity" in targetScene) {
      (
        targetScene as THREE.Scene & { environmentIntensity: number }
      ).environmentIntensity = 0.36;
    }

    roomEnv.dispose();
    pmrem.dispose();

    return (): void => {
      if (targetScene.environment === renderTarget.texture) {
        targetScene.environment = null;
      }
      renderTarget.dispose();
    };
  }, [gl]);

  return (
    <group ref={groupRef}>
      <hemisphereLight args={["#7B90AC", "#1D1712", 0.72]} />
      <directionalLight
        color="#FFBA6B"
        intensity={2.45}
        position={[3.8, 4.6, 4.4]}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight
        color="#8BA2BC"
        intensity={0.68}
        position={[-4.6, 1.8, 3.0]}
      />
      <directionalLight
        color="#FF9E2C"
        intensity={3.5}
        position={[-0.9, 2.4, -4.8]}
      />
      <pointLight
        color="#FF9E2C"
        intensity={4.2}
        distance={9}
        decay={2}
        position={[0.35, -0.3, -2.35]}
      />
    </group>
  );
}
