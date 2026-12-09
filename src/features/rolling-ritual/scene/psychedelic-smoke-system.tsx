"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type JSX, type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { evaluatePostSealState } from "../utils/ignition-choreography";
import { dampValue, type ScrollRigState } from "../utils/scroll-engine";

interface PsychedelicSmokeSystemProps {
  scrollRigRef: RefObject<ScrollRigState>;
  isSoftwareGl: boolean;
}

const RIBBON_COUNT = 6;
const WISP_COUNT = 220;

const RIBBON_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uPuff;
  uniform float uIsPortrait;
  uniform vec2 uPointer;
  uniform vec2 uSwirlVel;
  uniform float uRibbonIndex;
  uniform float uRibbonSeed;

  varying vec2 vUv;
  varying float vProgress;
  varying float vPrismPhase;

  void main() {
    vUv = uv;
    float t = uv.y;
    vProgress = t;

    float spreadX = mix(1.0, 0.56, uIsPortrait);
    float reachY = mix(3.45, 4.45, uIsPortrait) * (0.85 + uRibbonSeed * 0.32);
    float driftRight = (1.35 + uRibbonSeed * 1.45) * spreadX * (1.0 + uPuff * 0.35);

    float widthCurve = mix(0.11, 1.38 + uRibbonSeed * 0.45 + uPuff * 0.38, pow(t, 0.72));
    float flowTime = uTime * (0.62 + uPuff * 0.48) + uRibbonIndex * 1.37;

    float curl1 = sin(t * 5.2 - flowTime * 1.35 + uRibbonSeed * 6.28) * (0.28 + t * 0.52);
    float curl2 = cos(t * 9.1 - flowTime * 2.05 + uRibbonIndex * 2.1) * (0.12 + t * 0.24);
    float curlZ = sin(t * 4.4 - flowTime * 1.1 + uRibbonIndex * 1.8) * (0.25 + t * 0.55);

    float swirlMask = smoothstep(0.08, 0.85, t);
    float swirlX = (uPointer.x * 0.55 + uSwirlVel.x * 0.42) * swirlMask;
    float swirlY = (-uPointer.y * 0.35 - uSwirlVel.y * 0.26) * swirlMask;
    float vortexSpin = (uSwirlVel.x * 0.35 - uSwirlVel.y * 0.25) * swirlMask * sin(t * 7.5);

    float spineX = pow(t, 1.08) * driftRight + curl1 * spreadX + curl2 * 0.45 + swirlX;
    float spineY = t * reachY + sin(t * 3.1 + uRibbonSeed * 4.0) * 0.14 + swirlY;
    float spineZ = curlZ + (uRibbonIndex - 2.5) * 0.14 + vortexSpin;

    float twist = sin(t * 1.4 + uRibbonIndex * 1.1 + flowTime * 0.35) * 0.68;
    float across = (uv.x - 0.5) * widthCurve;

    vec3 pos;
    pos.x = spineX + cos(twist) * across;
    pos.y = spineY + sin(t * 6.0 - flowTime) * 0.06 * abs(across);
    pos.z = spineZ + sin(twist) * across * 0.52;
    pos *= (0.45 + 0.55 * smoothstep(0.0, 0.5, uIntensity));

    vPrismPhase = t * 1.65 + uRibbonSeed * 1.4 - uTime * 0.14 + (uv.x - 0.5) * 0.45;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const RIBBON_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uPuff;
  uniform float uRibbonSeed;

  varying vec2 vUv;
  varying float vProgress;
  varying float vPrismPhase;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  vec3 prismPalette(float x) {
    vec3 violet  = vec3(0.49, 0.23, 0.93);
    vec3 magenta = vec3(0.93, 0.28, 0.60);
    vec3 teal    = vec3(0.08, 0.72, 0.65);
    vec3 gold    = vec3(0.96, 0.62, 0.08);

    float p = fract(x) * 4.0;
    if (p < 1.0) return mix(violet, magenta, smoothstep(0.0, 1.0, p));
    if (p < 2.0) return mix(magenta, teal, smoothstep(0.0, 1.0, p - 1.0));
    if (p < 3.0) return mix(teal, gold, smoothstep(0.0, 1.0, p - 2.0));
    return mix(gold, violet, smoothstep(0.0, 1.0, p - 3.0));
  }

  void main() {
    if (uIntensity <= 0.005) discard;

    float flow = uTime * (0.48 + uPuff * 0.42);
    vec2 q = vec2(vUv.x * 2.6 + uRibbonSeed * 3.1, vUv.y * 4.2 - flow);
    float n1 = fbm(q);
    float n2 = fbm(q * 1.9 + vec2(n1 * 1.45, -flow * 0.55));

    float edgeFade = pow(clamp(sin(vUv.x * 3.14159265), 0.0, 1.0), 2.35);
    float tipFadeIn = smoothstep(0.0, 0.11, vProgress);
    float topFadeOut = smoothstep(1.0, 0.45, vProgress);

    float tendril = smoothstep(0.22, 0.84, n1 * 0.52 + n2 * 0.62);
    float alpha = edgeFade * tipFadeIn * topFadeOut * tendril * uIntensity * (0.34 + uPuff * 0.18);
    if (alpha <= 0.004) discard;

    vec3 prism = prismPalette(vPrismPhase + n2 * 0.52);
    vec3 emberWarm = vec3(1.05, 0.62, 0.24);
    float baseHeat = smoothstep(0.22, 0.0, vProgress);
    vec3 color = mix(prism, emberWarm, baseHeat * 0.48);
    color *= 0.88 + n2 * 0.45 + uPuff * 0.22;

    gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.58));
  }
`;

const WISP_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uPuff;
  uniform float uIsPortrait;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  uniform vec2 uSwirlVel;

  attribute float aPhase;
  attribute float aScale;
  attribute float aSpeed;
  attribute float aDrift;
  attribute float aHueOffset;

  varying float vLife;
  varying float vHue;
  varying float vSpin;

  void main() {
    float cycleSpeed = aSpeed * (0.24 + uPuff * 0.22);
    float life = fract(uTime * cycleSpeed + aPhase);
    vLife = life;

    float spreadX = mix(1.0, 0.55, uIsPortrait);
    float riseH = mix(3.7, 4.9, uIsPortrait);
    float swirlAngle = life * 5.4 + aPhase * 6.2831 - uTime * 0.65;
    float curlRadius = (0.06 + pow(life, 1.15) * (0.85 + aDrift * 0.65)) * spreadX;

    vec3 pos;
    pos.x = pow(life, 1.05) * (1.55 + aDrift * 1.75) * spreadX + cos(swirlAngle) * curlRadius;
    pos.y = life * riseH * (0.78 + aSpeed * 0.35) + sin(swirlAngle * 0.7) * 0.18 * life;
    pos.z = sin(swirlAngle) * curlRadius * 0.75 + (aDrift - 0.5) * 0.55 * life;

    float swirlMask = smoothstep(0.06, 0.82, life);
    pos.x += (uPointer.x * 0.72 + uSwirlVel.x * 0.52) * swirlMask;
    pos.y += (-uPointer.y * 0.42 - uSwirlVel.y * 0.34) * swirlMask;

    pos.x += uPuff * life * 0.55 * spreadX;
    pos.y += uPuff * life * 0.35;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float grow = mix(0.28, 1.85 + uPuff * 0.45, pow(life, 0.72));
    float depthScale = clamp(12.5 / max(1.8, -mvPosition.z), 0.7, 3.8);
    gl_PointSize = aScale * grow * depthScale * uPixelRatio * (0.35 + 0.65 * uIntensity);

    vHue = aHueOffset + life * 0.78 - uTime * 0.08;
    vSpin = aPhase * 6.28 + life * 2.2 + uSwirlVel.x * 0.8;
  }
`;

const WISP_FRAGMENT_SHADER = /* glsl */ `
  uniform float uIntensity;
  uniform float uPuff;

  varying float vLife;
  varying float vHue;
  varying float vSpin;

  vec3 prismPalette(float x) {
    vec3 violet  = vec3(0.49, 0.23, 0.93);
    vec3 magenta = vec3(0.93, 0.28, 0.60);
    vec3 teal    = vec3(0.08, 0.72, 0.65);
    vec3 gold    = vec3(0.96, 0.62, 0.08);

    float p = fract(x) * 4.0;
    if (p < 1.0) return mix(violet, magenta, smoothstep(0.0, 1.0, p));
    if (p < 2.0) return mix(magenta, teal, smoothstep(0.0, 1.0, p - 1.0));
    if (p < 3.0) return mix(teal, gold, smoothstep(0.0, 1.0, p - 2.0));
    return mix(gold, violet, smoothstep(0.0, 1.0, p - 3.0));
  }

  void main() {
    if (uIntensity <= 0.005) discard;

    vec2 c = gl_PointCoord - vec2(0.5);
    float cs = cos(vSpin);
    float sn = sin(vSpin);
    vec2 rc = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);

    float dist = length(rc * vec2(1.0, 1.18));
    float lobe = sin(atan(rc.y, rc.x) * 3.0 + vLife * 4.0) * 0.065;
    float cloud = smoothstep(0.5, 0.06, dist + lobe);
    cloud = pow(cloud, 1.75);

    float lifeEnv = smoothstep(0.0, 0.14, vLife) * smoothstep(1.0, 0.42, vLife);
    float alpha = cloud * lifeEnv * uIntensity * (0.24 + uPuff * 0.14);
    if (alpha <= 0.004) discard;

    vec3 col = prismPalette(vHue + dist * 0.42);
    vec3 warmCore = vec3(1.02, 0.72, 0.36);
    col = mix(col, warmCore, smoothstep(0.24, 0.0, vLife) * 0.38);

    gl_FragColor = vec4(col * (0.95 + uPuff * 0.25), clamp(alpha, 0.0, 0.48));
  }
`;

interface SmokeResources {
  ribbonGeo: THREE.PlaneGeometry;
  ribbonMaterials: THREE.ShaderMaterial[];
  wispGeo: THREE.BufferGeometry;
  wispMaterial: THREE.ShaderMaterial;
  pointerVec: THREE.Vector2;
  swirlVec: THREE.Vector2;
}

function createSmokeResources(isSoftwareGl: boolean): SmokeResources {
  const pointerVec = new THREE.Vector2(0, 0);
  const swirlVec = new THREE.Vector2(0, 0);

  const ribbonGeo = new THREE.PlaneGeometry(
    1,
    1,
    isSoftwareGl ? 12 : 20,
    isSoftwareGl ? 36 : 64,
  );

  const ribbonMaterials: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < RIBBON_COUNT; i++) {
    const seed = (((i * 0.6180339) % 1) + 0.15) % 1;
    ribbonMaterials.push(
      new THREE.ShaderMaterial({
        vertexShader: RIBBON_VERTEX_SHADER,
        fragmentShader: RIBBON_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uPuff: { value: 0 },
          uIsPortrait: { value: 0 },
          uPointer: { value: pointerVec },
          uSwirlVel: { value: swirlVec },
          uRibbonIndex: { value: i },
          uRibbonSeed: { value: seed },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
  }

  const activeWisps = isSoftwareGl ? 130 : WISP_COUNT;
  const wispGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(activeWisps * 3);
  const phases = new Float32Array(activeWisps);
  const scales = new Float32Array(activeWisps);
  const speeds = new Float32Array(activeWisps);
  const drifts = new Float32Array(activeWisps);
  const hues = new Float32Array(activeWisps);

  let seed = 64017;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < activeWisps; i++) {
    phases[i] = rand();
    scales[i] = 28 + Math.pow(rand(), 1.4) * 58;
    speeds[i] = 0.68 + rand() * 0.72;
    drifts[i] = rand();
    hues[i] = rand();
  }

  wispGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  wispGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  wispGeo.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
  wispGeo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  wispGeo.setAttribute("aDrift", new THREE.BufferAttribute(drifts, 1));
  wispGeo.setAttribute("aHueOffset", new THREE.BufferAttribute(hues, 1));

  const wispMaterial = new THREE.ShaderMaterial({
    vertexShader: WISP_VERTEX_SHADER,
    fragmentShader: WISP_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uPuff: { value: 0 },
      uIsPortrait: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uPointer: { value: pointerVec },
      uSwirlVel: { value: swirlVec },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return {
    ribbonGeo,
    ribbonMaterials,
    wispGeo,
    wispMaterial,
    pointerVec,
    swirlVec,
  };
}

/**
 * Custom GLSL Iridescent Prism Smoke System (6 silk ribbons + 220 rising vapor wisps).
 */
export function PsychedelicSmokeSystem({
  scrollRigRef,
  isSoftwareGl,
}: PsychedelicSmokeSystemProps): JSX.Element {
  const { size } = useThree();
  const rootRef = useRef<THREE.Group | null>(null);
  const smoothedPointerRef = useRef({ x: 0, y: 0, vx: 0, vy: 0 });
  const pointerVecRef = useRef(new THREE.Vector2(0, 0));
  const swirlVecRef = useRef(new THREE.Vector2(0, 0));

  const resources = useMemo(
    () => createSmokeResources(isSoftwareGl),
    [isSoftwareGl],
  );

  useEffect(() => {
    return (): void => {
      resources.ribbonGeo.dispose();
      resources.ribbonMaterials.forEach((m) => {
        m.dispose();
      });
      resources.wispGeo.dispose();
      resources.wispMaterial.dispose();
    };
  }, [resources]);

  useFrame((state, delta) => {
    const group = rootRef.current;
    if (!group) {
      return;
    }
    const safeDt = Math.max(1 / 240, Math.min(delta, 0.08));
    const rig = scrollRigRef.current;
    const elapsed = state.clock.getElapsedTime();
    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 0.75 ? 1 : 0;

    const post = evaluatePostSealState(
      rig.dampedProgress,
      elapsed,
      rig.puffIntensity,
      aspect,
    );
    const active = post.smokeIntensity > 0.005;
    group.visible = active;
    if (!active) {
      return;
    }

    group.position.set(post.tipWorldX + 0.03, post.tipWorldY, 0.01);

    const sp = smoothedPointerRef.current;
    sp.x = dampValue(sp.x, rig.pointerX, 3.8, safeDt);
    sp.y = dampValue(sp.y, rig.pointerY, 3.8, safeDt);
    sp.vx = dampValue(sp.vx, rig.swirlVelX, 5.0, safeDt);
    sp.vy = dampValue(sp.vy, rig.swirlVelY, 5.0, safeDt);

    pointerVecRef.current.set(sp.x, sp.y);
    swirlVecRef.current.set(sp.vx, sp.vy);

    for (const child of group.children) {
      if (
        (child instanceof THREE.Mesh || child instanceof THREE.Points) &&
        child.material instanceof THREE.ShaderMaterial
      ) {
        const u = child.material.uniforms;
        u.uTime.value = elapsed;
        u.uIntensity.value = post.smokeIntensity;
        u.uPuff.value = rig.puffIntensity;
        u.uIsPortrait.value = isPortrait;
        u.uPointer.value = pointerVecRef.current;
        u.uSwirlVel.value = swirlVecRef.current;
        if (child instanceof THREE.Points && "uPixelRatio" in u) {
          u.uPixelRatio.value = state.gl.getPixelRatio();
        }
      }
    }
  });

  return (
    <group ref={rootRef} name="iridescent-prism-smoke" visible={false}>
      {resources.ribbonMaterials.map((mat, idx) => (
        <mesh
          key={mat.uuid}
          name={`prism-smoke-ribbon-${idx}`}
          geometry={resources.ribbonGeo}
          material={mat}
          renderOrder={4}
          frustumCulled={false}
        />
      ))}
      <points
        name="prism-smoke-wisps"
        geometry={resources.wispGeo}
        material={resources.wispMaterial}
        renderOrder={5}
        frustumCulled={false}
      />
    </group>
  );
}

