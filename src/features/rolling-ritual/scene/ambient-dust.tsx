"use client";

import { useFrame } from "@react-three/fiber";
import { type JSX, type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { dampValue, type ScrollRigState } from "../utils/scroll-engine";

interface AmbientDustProps {
  scrollRigRef: RefObject<ScrollRigState>;
  count?: number;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform float uPixelRatio;
  uniform vec2 uPointer;

  attribute float aScale;
  attribute float aPhase;
  attribute float aWarmth;

  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec3 pos = position;

    float t = uTime * 0.28 + aPhase;
    pos.x += sin(t * 1.13 + pos.y * 0.8) * 0.14;
    pos.y += cos(t * 0.87 + pos.x * 0.6) * 0.16;
    pos.z += sin(t * 0.71 + aPhase * 1.7) * 0.12;

    float parallaxDepth = 0.22 + aScale * 0.16;
    pos.x -= uPointer.x * parallaxDepth;
    pos.y += uPointer.y * parallaxDepth * 0.72;

    pos.y += (uScroll - 0.5) * 0.85 * (0.4 + aScale * 0.4);
    pos.y = mod(pos.y + 4.0, 8.0) - 4.0;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depthScale = clamp(18.0 / max(1.2, -mvPosition.z), 1.0, 12.0);
    gl_PointSize = aScale * depthScale * uPixelRatio;

    float distFade = smoothstep(-10.5, -5.5, mvPosition.z) * smoothstep(-1.4, -3.0, mvPosition.z);
    float twinkle = 0.62 + 0.38 * sin(uTime * 0.75 + aPhase * 3.1);
    vAlpha = distFade * twinkle * 0.42;
    vWarmth = aWarmth;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float dist = length(centered);
    if (dist > 0.5) discard;

    float softCircle = smoothstep(0.5, 0.08, dist);
    softCircle = pow(softCircle, 1.65);

    vec3 ivory = vec3(0.92, 0.87, 0.78);
    vec3 tungsten = vec3(0.98, 0.67, 0.32);
    vec3 color = mix(ivory, tungsten, vWarmth);

    gl_FragColor = vec4(color, softCircle * vAlpha);
  }
`;

function createDustResources(
  count: number,
  pointerUniform: THREE.Vector2,
): {
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
} {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);
  const warmth = new Float32Array(count);

  let seed = 42019;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 0.75 + Math.pow(rand(), 0.72) * 3.9;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = (rand() - 0.5) * 7.6;
    positions[i * 3 + 2] = Math.sin(angle) * radius - 0.6;
    scales[i] = 0.65 + Math.pow(rand(), 2.2) * 2.1;
    phases[i] = rand() * Math.PI * 2;
    warmth[i] = rand();
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute("aWarmth", new THREE.BufferAttribute(warmth, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uPointer: { value: pointerUniform },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return { geometry, material };
}

/**
 * Floating atmospheric studio dust motes with custom bokeh shader.
 */
export function AmbientDust({
  scrollRigRef,
  count = 240,
}: AmbientDustProps): JSX.Element {
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const pointerUniformRef = useRef<THREE.Vector2 | null>(null);
  const smoothPointerRef = useRef({ x: 0, y: 0 });

  const { geometry, material, pointerUniform } = useMemo(() => {
    const uniform = new THREE.Vector2(0, 0);
    return {
      ...createDustResources(count, uniform),
      pointerUniform: uniform,
    };
  }, [count]);

  useEffect(() => {
    materialRef.current = material;
    pointerUniformRef.current = pointerUniform;
    return (): void => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material, pointerUniform]);

  useFrame((state, delta) => {
    if (!materialRef.current) {
      return;
    }
    const safeDt = Math.max(1 / 240, Math.min(delta, 0.08));
    const rig = scrollRigRef.current;

    smoothPointerRef.current.x = dampValue(
      smoothPointerRef.current.x,
      rig.pointerX,
      4.2,
      safeDt,
    );
    smoothPointerRef.current.y = dampValue(
      smoothPointerRef.current.y,
      rig.pointerY,
      4.2,
      safeDt,
    );

    materialRef.current.uniforms.uTime.value = state.clock.getElapsedTime();
    materialRef.current.uniforms.uScroll.value = rig.dampedProgress;
    materialRef.current.uniforms.uPixelRatio.value = state.gl.getPixelRatio();
    pointerUniformRef.current?.set(
      smoothPointerRef.current.x,
      smoothPointerRef.current.y,
    );
  });

  return (
    <points geometry={geometry} material={material} frustumCulled={false} />
  );
}

