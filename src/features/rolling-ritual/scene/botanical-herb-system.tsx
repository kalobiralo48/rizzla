"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type JSX, type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import {
  evaluateHerbTransform,
  generateHerbSeeds,
  HERB_COUNT,
} from "../utils/herb-packing";
import { getRollProgress, type ScrollRigState } from "../utils/scroll-engine";

interface BotanicalHerbSystemProps {
  scrollRigRef: RefObject<ScrollRigState>;
  isSoftwareGl: boolean;
}

const _pos = new THREE.Vector3();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _matrix = new THREE.Matrix4();
const _transformOut = {
  x: 0,
  y: 0,
  z: 0,
  rotX: 0,
  rotY: 0,
  rotZ: 0,
  scaleX: 1,
  scaleY: 1,
  scaleZ: 1,
};

function createOrganicCrumbGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.getAttribute("position");
  if (!(pos instanceof THREE.BufferAttribute)) {
    return geo;
  }

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    const bump1 = Math.sin(vx * 4.7 + vy * 3.9 + vz * 5.3) * 0.24;
    const bump2 = Math.cos(vx * 8.1 - vy * 7.3 + vz * 6.4) * 0.15;
    const ridge = Math.sin(vy * 11.2 + vx * 9.5) * 0.08;
    const radialScale = 0.86 + bump1 + bump2 + ridge;

    pos.setXYZ(
      i,
      vx * radialScale,
      vy * radialScale * 0.94,
      vz * radialScale * 1.06,
    );
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createBotanicalMicroBumpTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to acquire 2D canvas context for micro-bump");
  }

  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, size, size);

  let seed = 55109;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.4;
    const shade = Math.floor(70 + rand() * 145);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * 960-instance botanical ground herb system with radial conical packing physics.
 */
export function BotanicalHerbSystem({
  scrollRigRef,
  isSoftwareGl,
}: BotanicalHerbSystemProps): JSX.Element {
  const { gl } = useThree();
  const instancedRef = useRef<THREE.InstancedMesh | null>(null);
  const lastProgressRef = useRef<number>(-1);
  const lastTimeBucketRef = useRef<number>(-1);

  const seeds = useMemo(() => generateHerbSeeds(HERB_COUNT), []);

  const { geometry, material, bumpMap } = useMemo(() => {
    const geo = createOrganicCrumbGeometry();
    const bMap = createBotanicalMicroBumpTexture(
      gl.capabilities.getMaxAnisotropy(),
    );

    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      roughness: 0.85,
      metalness: 0.0,
      bumpMap: bMap,
      bumpScale: 0.025,
      sheen: 0.58,
      sheenRoughness: 0.38,
      sheenColor: new THREE.Color("#E8F1D9"),
      specularIntensity: 0.62,
      specularColor: new THREE.Color("#F2EAD2"),
    });

    return { geometry: geo, material: mat, bumpMap: bMap };
  }, [gl]);

  useEffect(() => {
    const mesh = instancedRef.current;
    if (!mesh) {
      return;
    }

    const color = new THREE.Color();
    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      color.set(seed.colorHex);
      const jitter = 0.92 + ((i * 73) % 100) / 625;
      color.multiplyScalar(jitter);
      mesh.setColorAt(i, color);

      evaluateHerbTransform(seed, 0, 0, _transformOut);
      _pos.set(_transformOut.x, _transformOut.y, _transformOut.z);
      _euler.set(_transformOut.rotX, _transformOut.rotY, _transformOut.rotZ);
      _quat.setFromEuler(_euler);
      _scale.set(
        _transformOut.scaleX,
        _transformOut.scaleY,
        _transformOut.scaleZ,
      );
      _matrix.compose(_pos, _quat, _scale);
      mesh.setMatrixAt(i, _matrix);
    }

    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();

    return (): void => {
      geometry.dispose();
      material.dispose();
      bumpMap.dispose();
    };
  }, [seeds, geometry, material, bumpMap]);

  useFrame((state) => {
    const mesh = instancedRef.current;
    if (!mesh) {
      return;
    }

    const p = getRollProgress(scrollRigRef.current.dampedProgress);
    const elapsed = state.clock.getElapsedTime();

    const timeBucket = Math.floor(elapsed * (isSoftwareGl ? 12 : 60));
    if (
      Math.abs(p - lastProgressRef.current) < 1e-5 &&
      timeBucket === lastTimeBucketRef.current
    ) {
      return;
    }
    lastProgressRef.current = p;
    lastTimeBucketRef.current = timeBucket;

    for (let i = 0; i < seeds.length; i++) {
      evaluateHerbTransform(seeds[i], p, elapsed, _transformOut);
      _pos.set(_transformOut.x, _transformOut.y, _transformOut.z);
      _euler.set(_transformOut.rotX, _transformOut.rotY, _transformOut.rotZ);
      _quat.setFromEuler(_euler);
      _scale.set(
        _transformOut.scaleX,
        _transformOut.scaleY,
        _transformOut.scaleZ,
      );
      _matrix.compose(_pos, _quat, _scale);
      mesh.setMatrixAt(i, _matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={instancedRef}
      name="botanical-herb-system"
      args={[geometry, material, HERB_COUNT]}
      renderOrder={1}
      castShadow={!isSoftwareGl}
      receiveShadow={!isSoftwareGl}
      frustumCulled={false}
    />
  );
}

