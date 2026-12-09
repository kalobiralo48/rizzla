"use client";

import { useFrame, useThree } from "@react-three/fiber";
import {
  Fragment,
  type JSX,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from "react";
import * as THREE from "three";

import {
  evaluatePostSealState,
  evaluateZippoPose,
} from "../utils/ignition-choreography";
import {
  type BrushedBrassTextureSet,
  createBrushedBrassTextures,
} from "../utils/procedural-textures";
import { type ScrollRigState } from "../utils/scroll-engine";

interface BrushedBrassZippoProps {
  scrollRigRef: RefObject<ScrollRigState>;
  isSoftwareGl: boolean;
}

const CASE_W = 0.78;
const CASE_D = 0.28;
const LOWER_H = 0.86;
const LID_H = 0.36;
const SPARK_COUNT = 24;
const HINGE_Z_OFFSETS = [-0.088, -0.044, 0, 0.044, 0.088];
const VENT_COLS = [-0.08, 0, 0.08];
const VENT_ROWS = [0.1, 0.21];

const FLAME_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  uniform float uKiss;

  varying vec2 vUv;
  varying float vHeight;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vHeight = clamp(position.y / 0.68, 0.0, 1.0);
    vec3 pos = position;

    float bendFactor = pow(vHeight, 1.35);
    float swayX = sin(uTime * 11.5 + vHeight * 5.2) * 0.024 + cos(uTime * 19.2 - vHeight * 7.0) * 0.011;
    float swayZ = cos(uTime * 13.8 + vHeight * 4.6) * 0.018;

    pos.x += (swayX - uKiss * 0.085) * bendFactor;
    pos.z += swayZ * bendFactor;

    float breath = 0.94 + 0.06 * sin(uTime * 16.0) + 0.04 * cos(uTime * 27.0);
    pos.y *= (0.15 + 0.85 * uStrength) * breath * (1.0 + uKiss * 0.14);
    pos.xz *= (0.2 + 0.8 * uStrength) * (1.0 - vHeight * 0.08);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FLAME_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;

  varying vec2 vUv;
  varying float vHeight;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    float fresnel = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.5);
    float flicker = 0.88 + 0.12 * sin(uTime * 21.0 + vHeight * 9.0);

    vec3 blueBase = vec3(0.24, 0.48, 1.35);
    vec3 whiteCore = vec3(2.2, 2.0, 1.55);
    vec3 goldenBody = vec3(1.85, 0.88, 0.18);
    vec3 deepTip = vec3(1.15, 0.34, 0.06);

    vec3 col = mix(blueBase, whiteCore, smoothstep(0.06, 0.34, vHeight));
    col = mix(col, goldenBody, smoothstep(0.32, 0.72, vHeight));
    col = mix(col, deepTip, smoothstep(0.72, 1.0, vHeight));
    col = mix(col, goldenBody * 0.95, fresnel * 0.45 * smoothstep(0.12, 0.45, vHeight));

    float baseMask = smoothstep(0.0, 0.12, vHeight);
    float tipFade = smoothstep(1.0, 0.76, vHeight);
    float edgeSoft = 0.58 + 0.42 * (1.0 - fresnel);
    float alpha = baseMask * tipFade * edgeSoft * uStrength * flicker;

    gl_FragColor = vec4(col * (0.95 + 0.25 * flicker), clamp(alpha, 0.0, 0.96));
  }
`;

const SPARK_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uStrike;
  uniform float uPixelRatio;

  attribute vec3 aVelocity;
  attribute float aPhase;

  varying float vLife;

  void main() {
    float t = fract(uTime * 3.8 + aPhase);
    float sparkActive = smoothstep(0.02, 0.18, uStrike) * (1.0 - smoothstep(0.8, 1.0, uStrike));
    vec3 pos = aVelocity * t * (0.42 + uStrike * 0.35);
    pos.y -= 0.38 * t * t;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vLife = (1.0 - t) * sparkActive;
    float size = (5.0 + 9.0 * (1.0 - t)) * uPixelRatio * sparkActive;
    gl_PointSize = clamp(size * (6.0 / max(1.5, -mvPosition.z)), 0.0, 26.0);
  }
`;

const SPARK_FRAGMENT_SHADER = /* glsl */ `
  varying float vLife;

  void main() {
    if (vLife <= 0.01) discard;
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.05, d);
    vec3 sparkCol = mix(vec3(1.6, 0.55, 0.08), vec3(2.4, 2.1, 1.45), core);
    gl_FragColor = vec4(sparkCol, core * vLife);
  }
`;

function createRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return shape;
}

function createZippoGeometries(): {
  lowerGeo: THREE.ExtrudeGeometry;
  lidGeo: THREE.ExtrudeGeometry;
  innerCavityGeo: THREE.BoxGeometry;
  lidCavityGeo: THREE.BoxGeometry;
  chimneyGeo: THREE.ExtrudeGeometry;
  hingeKnuckleGeo: THREE.CylinderGeometry;
  ventDotGeo: THREE.CircleGeometry;
  wheelGeo: THREE.CylinderGeometry;
  rivetGeo: THREE.CylinderGeometry;
  camGeo: THREE.BoxGeometry;
  wickGeo: THREE.CylinderGeometry;
  grommetGeo: THREE.TorusGeometry;
  flameGeo: THREE.LatheGeometry;
  sparkGeo: THREE.BufferGeometry;
} {
  const outerShape = createRoundedRectShape(CASE_W, CASE_D, 0.06);
  const lowerGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: LOWER_H,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 16,
  });
  lowerGeo.rotateX(-Math.PI * 0.5);
  lowerGeo.translate(0, -LOWER_H * 0.5, 0);

  const lidGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: LID_H,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 16,
  });
  lidGeo.rotateX(-Math.PI * 0.5);
  lidGeo.translate(-CASE_W * 0.5, 0.012, 0);

  const chimneyGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(0.32, 0.19, 0.03),
    {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
      curveSegments: 10,
    },
  );
  chimneyGeo.rotateX(-Math.PI * 0.5);

  const hingeKnuckleGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.044, 14);
  hingeKnuckleGeo.rotateX(Math.PI * 0.5);

  const wheelGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.075, 22);
  wheelGeo.rotateX(Math.PI * 0.5);
  const rivetGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.092, 12);
  rivetGeo.rotateX(Math.PI * 0.5);
  const grommetGeo = new THREE.TorusGeometry(0.032, 0.011, 8, 16);
  grommetGeo.rotateX(Math.PI * 0.5);

  const flamePoints: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const r = Math.sin(Math.pow(t, 0.65) * Math.PI) * 0.132 * (1 - t * 0.28);
    flamePoints.push(new THREE.Vector2(Math.max(0.001, r), t * 0.68));
  }

  const sparkGeo = new THREE.BufferGeometry();
  const sparkPositions = new Float32Array(SPARK_COUNT * 3);
  const sparkVelocities = new Float32Array(SPARK_COUNT * 3);
  const sparkPhases = new Float32Array(SPARK_COUNT);
  let seed = 88211;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < SPARK_COUNT; i++) {
    const angle = (rand() - 0.5) * 1.4 + 0.55;
    const speed = 0.45 + rand() * 0.95;
    sparkVelocities[i * 3] =
      Math.cos(angle) * speed * (rand() > 0.35 ? 1 : -0.45);
    sparkVelocities[i * 3 + 1] = Math.abs(Math.sin(angle)) * speed + 0.2;
    sparkVelocities[i * 3 + 2] = (rand() - 0.5) * 0.55;
    sparkPhases[i] = rand();
  }
  sparkGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(sparkPositions, 3),
  );
  sparkGeo.setAttribute(
    "aVelocity",
    new THREE.BufferAttribute(sparkVelocities, 3),
  );
  sparkGeo.setAttribute("aPhase", new THREE.BufferAttribute(sparkPhases, 1));

  return {
    lowerGeo,
    lidGeo,
    innerCavityGeo: new THREE.BoxGeometry(CASE_W * 0.88, 0.06, CASE_D * 0.8),
    lidCavityGeo: new THREE.BoxGeometry(CASE_W * 0.84, 0.04, CASE_D * 0.74),
    chimneyGeo,
    hingeKnuckleGeo,
    ventDotGeo: new THREE.CircleGeometry(0.017, 10),
    wheelGeo,
    rivetGeo,
    camGeo: new THREE.BoxGeometry(0.11, 0.24, 0.09),
    wickGeo: new THREE.CylinderGeometry(0.016, 0.022, 0.17, 10),
    grommetGeo,
    flameGeo: new THREE.LatheGeometry(flamePoints, 24),
    sparkGeo,
  };
}

function createZippoAssets(maxAnisotropy: number): ReturnType<
  typeof createZippoGeometries
> & {
  brassTex: BrushedBrassTextureSet;
  brassMat: THREE.MeshStandardMaterial;
  darkLinerMat: THREE.MeshStandardMaterial;
  steelChimneyMat: THREE.MeshStandardMaterial;
  knurledWheelMat: THREE.MeshStandardMaterial;
  ventMat: THREE.MeshBasicMaterial;
  wickMat: THREE.MeshStandardMaterial;
  flameMat: THREE.ShaderMaterial;
  sparkMat: THREE.ShaderMaterial;
} {
  const brassTex = createBrushedBrassTextures(maxAnisotropy);
  const geos = createZippoGeometries();

  return {
    ...geos,
    brassTex,
    brassMat: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#FFFFFF"),
      map: brassTex.albedoMap,
      roughnessMap: brassTex.roughnessMap,
      bumpMap: brassTex.bumpMap,
      bumpScale: 0.008,
      metalness: 0.88,
      roughness: 0.34,
    }),
    darkLinerMat: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#181512"),
      roughness: 0.84,
      metalness: 0.2,
    }),
    steelChimneyMat: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#C4C8CF"),
      roughness: 0.25,
      metalness: 0.92,
    }),
    knurledWheelMat: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#6F747D"),
      roughness: 0.58,
      metalness: 0.82,
    }),
    ventMat: new THREE.MeshBasicMaterial({ color: "#100E0D" }),
    wickMat: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#DDD4C4"),
      roughness: 0.95,
      metalness: 0.0,
    }),
    flameMat: new THREE.ShaderMaterial({
      vertexShader: FLAME_VERTEX_SHADER,
      fragmentShader: FLAME_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uStrength: { value: 0 },
        uKiss: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
    sparkMat: new THREE.ShaderMaterial({
      vertexShader: SPARK_VERTEX_SHADER,
      fragmentShader: SPARK_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uStrike: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  };
}

function ZippoCaseAndLid({
  assets,
  isSoftwareGl,
  lidPivotRef,
}: {
  assets: ReturnType<typeof createZippoAssets>;
  isSoftwareGl: boolean;
  lidPivotRef: RefObject<THREE.Group | null>;
}): JSX.Element {
  return (
    <>
      <mesh
        name="zippo-lower-case"
        geometry={assets.lowerGeo}
        material={assets.brassMat}
        castShadow={!isSoftwareGl}
        receiveShadow={!isSoftwareGl}
      />
      <mesh
        name="zippo-inner-liner"
        geometry={assets.innerCavityGeo}
        material={assets.darkLinerMat}
        position={[0, LOWER_H * 0.5 - 0.01, 0]}
      />
      <group
        ref={lidPivotRef}
        name="zippo-lid-pivot"
        position={[CASE_W * 0.5, LOWER_H * 0.5 + 0.012, 0]}
      >
        <mesh
          name="zippo-flip-lid"
          geometry={assets.lidGeo}
          material={assets.brassMat}
          castShadow={!isSoftwareGl}
          receiveShadow={!isSoftwareGl}
        />
        <mesh
          name="zippo-lid-cavity"
          geometry={assets.lidCavityGeo}
          material={assets.darkLinerMat}
          position={[-CASE_W * 0.5, 0.02, 0]}
        />
      </group>
      <group
        name="zippo-barrel-hinge"
        position={[CASE_W * 0.5 + 0.018, LOWER_H * 0.5 + 0.012, 0]}
      >
        {HINGE_Z_OFFSETS.map((zOff) => (
          <mesh
            key={zOff}
            geometry={assets.hingeKnuckleGeo}
            material={assets.brassMat}
            position={[0, 0, zOff]}
          />
        ))}
      </group>
    </>
  );
}

function ZippoChimneyAndFlint({
  assets,
  flameMeshRef,
  flameLightRef,
  wheelRef,
  sparksRef,
}: {
  assets: ReturnType<typeof createZippoAssets>;
  flameMeshRef: RefObject<THREE.Mesh | null>;
  flameLightRef: RefObject<THREE.PointLight | null>;
  wheelRef: RefObject<THREE.Mesh | null>;
  sparksRef: RefObject<THREE.Points | null>;
}): JSX.Element {
  return (
    <>
      <group name="zippo-chimney-assembly" position={[-0.1, LOWER_H * 0.5, 0]}>
        <mesh
          name="zippo-windproof-chimney"
          geometry={assets.chimneyGeo}
          material={assets.steelChimneyMat}
        />
        {VENT_COLS.map((vx) =>
          VENT_ROWS.map((vy) => (
            <Fragment key={`${vx}-${vy}`}>
              <mesh
                geometry={assets.ventDotGeo}
                material={assets.ventMat}
                position={[vx, vy, 0.102]}
              />
              <mesh
                geometry={assets.ventDotGeo}
                material={assets.ventMat}
                position={[vx, vy, -0.102]}
                rotation={[0, Math.PI, 0]}
              />
            </Fragment>
          )),
        )}
        <mesh
          name="zippo-wick-grommet"
          geometry={assets.grommetGeo}
          material={assets.brassMat}
          position={[0, 0.08, 0]}
        />
        <mesh
          name="zippo-cotton-wick"
          geometry={assets.wickGeo}
          material={assets.wickMat}
          position={[0, 0.17, 0]}
        />
        <mesh
          ref={flameMeshRef}
          name="zippo-teardrop-flame"
          geometry={assets.flameGeo}
          material={assets.flameMat}
          position={[0, 0.22, 0]}
          renderOrder={5}
          visible={false}
        />
        <pointLight
          ref={flameLightRef}
          position={[0, 0.48, 0.18]}
          color="#FFA845"
          intensity={0}
          distance={5.5}
          decay={2}
        />
      </group>
      <group
        name="zippo-flint-mechanism"
        position={[0.19, LOWER_H * 0.5 + 0.14, 0]}
      >
        <mesh
          geometry={assets.camGeo}
          material={assets.steelChimneyMat}
          position={[0.04, -0.04, 0]}
        />
        <mesh
          ref={wheelRef}
          name="zippo-flint-wheel"
          geometry={assets.wheelGeo}
          material={assets.knurledWheelMat}
          position={[-0.03, 0.08, 0]}
        />
        <mesh
          geometry={assets.rivetGeo}
          material={assets.brassMat}
          position={[-0.03, 0.08, 0]}
        />
        <points
          ref={sparksRef}
          name="zippo-flint-sparks"
          geometry={assets.sparkGeo}
          material={assets.sparkMat}
          position={[-0.05, 0.14, 0.02]}
          renderOrder={6}
          visible={false}
          frustumCulled={false}
        />
      </group>
    </>
  );
}

function disposeZippoAssets(assets: ReturnType<typeof createZippoAssets>): void {
  assets.brassTex.dispose();
  assets.lowerGeo.dispose();
  assets.lidGeo.dispose();
  assets.innerCavityGeo.dispose();
  assets.lidCavityGeo.dispose();
  assets.chimneyGeo.dispose();
  assets.hingeKnuckleGeo.dispose();
  assets.ventDotGeo.dispose();
  assets.wheelGeo.dispose();
  assets.rivetGeo.dispose();
  assets.camGeo.dispose();
  assets.wickGeo.dispose();
  assets.grommetGeo.dispose();
  assets.flameGeo.dispose();
  assets.sparkGeo.dispose();
  assets.brassMat.dispose();
  assets.darkLinerMat.dispose();
  assets.steelChimneyMat.dispose();
  assets.knurledWheelMat.dispose();
  assets.ventMat.dispose();
  assets.wickMat.dispose();
  assets.flameMat.dispose();
  assets.sparkMat.dispose();
}

/**
 * Composite procedural brushed brass vintage Zippo flip-top lighter.
 */
export function BrushedBrassZippo({
  scrollRigRef,
  isSoftwareGl,
}: BrushedBrassZippoProps): JSX.Element {
  const { gl, size } = useThree();
  const rootRef = useRef<THREE.Group | null>(null);
  const lidPivotRef = useRef<THREE.Group | null>(null);
  const wheelRef = useRef<THREE.Mesh | null>(null);
  const flameMeshRef = useRef<THREE.Mesh | null>(null);
  const flameLightRef = useRef<THREE.PointLight | null>(null);
  const sparksRef = useRef<THREE.Points | null>(null);
  const assetsRef = useRef<ReturnType<typeof createZippoAssets> | null>(null);

  const assets = useMemo(
    () => createZippoAssets(gl.capabilities.getMaxAnisotropy()),
    [gl],
  );

  useEffect(() => {
    assetsRef.current = assets;
    return (): void => {
      disposeZippoAssets(assets);
    };
  }, [assets]);

  useFrame((state) => {
    const activeAssets = assetsRef.current;
    if (!rootRef.current || !activeAssets) {
      return;
    }

    const rig = scrollRigRef.current;
    const elapsed = state.clock.getElapsedTime();
    const aspect = size.width / Math.max(1, size.height);
    const post = evaluatePostSealState(
      rig.dampedProgress,
      elapsed,
      rig.puffIntensity,
      aspect,
    );
    const pose = evaluateZippoPose(post, elapsed);

    rootRef.current.visible = pose.visible;
    if (!pose.visible) {
      if (flameLightRef.current) {
        flameLightRef.current.intensity = 0;
      }
      return;
    }

    rootRef.current.position.set(pose.posX, pose.posY, pose.posZ);
    rootRef.current.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
    if (lidPivotRef.current) {
      lidPivotRef.current.rotation.z = -pose.lidAngle;
    }
    if (wheelRef.current) {
      wheelRef.current.rotation.z = -pose.wheelAngle;
    }

    if (flameMeshRef.current) {
      const showFlame = pose.flameStrength > 0.01;
      flameMeshRef.current.visible = showFlame;
      if (showFlame) {
        activeAssets.flameMat.uniforms.uTime.value = elapsed;
        activeAssets.flameMat.uniforms.uStrength.value = pose.flameStrength;
        activeAssets.flameMat.uniforms.uKiss.value = post.flameKiss;
      }
    }

    if (sparksRef.current) {
      const showSparks = pose.sparkEnvelope > 0.01;
      sparksRef.current.visible = showSparks;
      if (showSparks) {
        activeAssets.sparkMat.uniforms.uTime.value = elapsed;
        activeAssets.sparkMat.uniforms.uStrike.value = pose.sparkEnvelope;
        activeAssets.sparkMat.uniforms.uPixelRatio.value =
          state.gl.getPixelRatio();
      }
    }

    if (flameLightRef.current) {
      const flicker =
        0.9 +
        0.1 * Math.sin(elapsed * 18.0) +
        0.06 * Math.cos(elapsed * 29.0);
      flameLightRef.current.intensity =
        pose.flameStrength > 0.01
          ? pose.flameStrength * 4.4 * flicker + pose.sparkEnvelope * 2.2
          : pose.sparkEnvelope * 2.6;
    }
  });

  return (
    <group ref={rootRef} name="brushed-brass-zippo" visible={false}>
      <ZippoCaseAndLid
        assets={assets}
        isSoftwareGl={isSoftwareGl}
        lidPivotRef={lidPivotRef}
      />
      <ZippoChimneyAndFlint
        assets={assets}
        flameMeshRef={flameMeshRef}
        flameLightRef={flameLightRef}
        wheelRef={wheelRef}
        sparksRef={sparksRef}
      />
    </group>
  );
}

