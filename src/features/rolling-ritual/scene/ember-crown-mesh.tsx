"use client";

import { useFrame } from "@react-three/fiber";
import { type JSX, type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import {
  evaluatePostSealState,
  TRIM_CROWN_LOCAL_Y,
} from "../utils/ignition-choreography";
import { CONE_SHOULDER_RADIUS } from "../utils/paper-deformation";
import { type ScrollRigState } from "../utils/scroll-engine";

interface EmberCrownMeshProps {
  scrollRigRef: RefObject<ScrollRigState>;
}

const EMBER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEmber;
  uniform float uPuff;

  varying vec3 vNormalLocal;
  varying vec3 vPosLocal;
  varying vec2 vUv;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vUv = uv;
    vNormalLocal = normalize(normal);
    vec3 pos = position;

    float crag = sin(pos.x * 26.0 + pos.z * 21.0) * 0.012
               + cos(pos.x * 47.0 - pos.z * 39.0) * 0.007
               + (hash(floor(pos * 28.0)) - 0.5) * 0.009;
    pos.y += crag * smoothstep(0.0, 0.14, pos.y + 0.08);
    pos.y += uEmber * (0.015 + uPuff * 0.024) * smoothstep(0.32, 0.0, length(pos.xz));

    vPosLocal = pos;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const EMBER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEmber;
  uniform float uPuff;
  uniform float uOpenMouth;

  varying vec3 vNormalLocal;
  varying vec3 vPosLocal;
  varying vec2 vUv;

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
    float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p *= 2.15;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float radial = clamp(length(vPosLocal.xz) / 0.295, 0.0, 1.0);
    float n1 = fbm(vPosLocal.xz * 14.5 + vec2(uTime * 0.12, -uTime * 0.09));
    float n2 = fbm(vPosLocal.xz * 31.0 - vec2(uTime * 0.25, uTime * 0.16));
    float crackMask = smoothstep(0.32, 0.72, n1 * 0.65 + n2 * 0.45);

    vec3 herbDark = vec3(0.11, 0.18, 0.09);
    vec3 herbMid = vec3(0.24, 0.34, 0.16);
    vec3 herbAmber = vec3(0.56, 0.38, 0.16);
    vec3 freshHerb = mix(herbDark, herbMid, n1);
    freshHerb = mix(freshHerb, herbAmber, smoothstep(0.68, 0.88, n2) * 0.55);

    vec3 charcoal = vec3(0.06, 0.055, 0.055);
    vec3 silverAsh = vec3(0.36, 0.35, 0.36);
    vec3 ashSurface = mix(charcoal, silverAsh, smoothstep(0.45, 0.85, n1) * (0.55 + radial * 0.45));

    float pulse = 0.86 + 0.14 * sin(uTime * 3.1 + n1 * 4.0) + uPuff * 0.55;
    float coreHeat = smoothstep(0.96, 0.15, radial) * (0.42 + 0.58 * crackMask) * uEmber * pulse;
    float rimHeat = smoothstep(0.62, 0.96, radial) * crackMask * uEmber * (0.35 + uPuff * 0.65);
    float totalHeat = clamp(coreHeat + rimHeat, 0.0, 1.5);

    vec3 deepCrimson = vec3(0.85, 0.14, 0.04);
    vec3 hotOrange = vec3(1.45, 0.46, 0.06);
    vec3 whiteHot = vec3(2.15, 1.55, 0.72);

    vec3 emberColor = mix(deepCrimson, hotOrange, smoothstep(0.15, 0.72, totalHeat));
    emberColor = mix(emberColor, whiteHot, smoothstep(0.78, 1.38, totalHeat));

    float charBlend = smoothstep(0.02, 0.38, uEmber);
    vec3 baseColor = mix(freshHerb, ashSurface, charBlend);
    vec3 finalRgb = mix(baseColor, emberColor, clamp(totalHeat * 0.92, 0.0, 1.0)) + emberColor * totalHeat * 0.38;

    gl_FragColor = vec4(finalRgb, uOpenMouth);
  }
`;

function createEmberResources(): {
  crownGeo: THREE.SphereGeometry;
  ashRimGeo: THREE.TorusGeometry;
  crownMat: THREE.ShaderMaterial;
  ashRimMat: THREE.MeshStandardMaterial;
} {
  const r = CONE_SHOULDER_RADIUS * 0.94;
  const crownGeo = new THREE.SphereGeometry(
    r,
    28,
    16,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.52,
  );
  crownGeo.scale(1, 0.48, 1);

  const ashRimGeo = new THREE.TorusGeometry(r * 0.96, 0.024, 12, 32);
  ashRimGeo.rotateX(Math.PI * 0.5);

  const crownMat = new THREE.ShaderMaterial({
    vertexShader: EMBER_VERTEX_SHADER,
    fragmentShader: EMBER_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uEmber: { value: 0 },
      uPuff: { value: 0 },
      uOpenMouth: { value: 0 },
    },
    transparent: true,
    depthWrite: true,
  });

  const ashRimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#2B282A"),
    roughness: 0.94,
    metalness: 0.0,
    emissive: new THREE.Color("#D9381E"),
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0,
  });

  return { crownGeo, ashRimGeo, crownMat, ashRimMat };
}

/**
 * Exposed packed botanical herb crown that chars and ignites into a glowing cherry ember.
 */
export function EmberCrownMesh({
  scrollRigRef,
}: EmberCrownMeshProps): JSX.Element {
  const groupRef = useRef<THREE.Group | null>(null);
  const lightRef = useRef<THREE.PointLight | null>(null);
  const crownMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const ashMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const { crownGeo, ashRimGeo, crownMat, ashRimMat } = useMemo(
    () => createEmberResources(),
    [],
  );

  useEffect(() => {
    crownMatRef.current = crownMat;
    ashMatRef.current = ashRimMat;
    return (): void => {
      crownGeo.dispose();
      ashRimGeo.dispose();
      crownMat.dispose();
      ashRimMat.dispose();
    };
  }, [crownGeo, ashRimGeo, crownMat, ashRimMat]);

  useFrame((state) => {
    const rig = scrollRigRef.current;
    const elapsed = state.clock.getElapsedTime();
    const post = evaluatePostSealState(
      rig.dampedProgress,
      elapsed,
      rig.puffIntensity,
    );

    if (groupRef.current) {
      const visible = post.tipOpenMouth > 0.01;
      groupRef.current.visible = visible;
      if (visible && crownMatRef.current && ashMatRef.current) {
        crownMatRef.current.uniforms.uTime.value = elapsed;
        crownMatRef.current.uniforms.uEmber.value = post.emberGlow;
        crownMatRef.current.uniforms.uPuff.value = rig.puffIntensity;
        crownMatRef.current.uniforms.uOpenMouth.value = post.tipOpenMouth;

        ashMatRef.current.opacity = post.emberGlow * 0.92;
        ashMatRef.current.emissiveIntensity =
          post.emberGlow * (0.45 + rig.puffIntensity * 1.15);
      }
    }

    if (lightRef.current) {
      const glow = post.emberGlow;
      const flicker =
        0.92 +
        0.08 * Math.sin(elapsed * 9.5) +
        0.04 * Math.cos(elapsed * 16.3);
      lightRef.current.intensity =
        glow > 0.01
          ? glow * (1.85 + rig.puffIntensity * 2.4) * flicker
          : 0;
    }
  });

  return (
    <group
      ref={groupRef}
      name="ember-crown-group"
      position={[0, TRIM_CROWN_LOCAL_Y - 0.01, 0]}
      visible={false}
    >
      <mesh
        name="ember-crown-dome"
        geometry={crownGeo}
        material={crownMat}
        renderOrder={1}
      />
      <mesh
        name="ember-ash-collar"
        geometry={ashRimGeo}
        material={ashRimMat}
        position={[0, -0.012, 0]}
        renderOrder={2}
      />
      <pointLight
        ref={lightRef}
        position={[0, 0.24, 0.14]}
        color="#FF5A1F"
        intensity={0}
        distance={3.6}
        decay={2}
      />
    </group>
  );
}

