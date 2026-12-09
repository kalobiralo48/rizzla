"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type JSX, type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import {
  evaluatePostSealState,
  TRIM_SEAM_V,
} from "../utils/ignition-choreography";
import {
  evaluatePaperVertex,
  PAPER_HEIGHT,
  PAPER_SEGMENTS_X,
  PAPER_SEGMENTS_Y,
  PAPER_WIDTH,
} from "../utils/paper-deformation";
import {
  createRollingPaperTextures,
  type RollingPaperTextureSet,
} from "../utils/procedural-textures";
import { type ScrollRigState } from "../utils/scroll-engine";

interface RollingPaperMeshProps {
  scrollRigRef: RefObject<ScrollRigState>;
  isSoftwareGl: boolean;
}

interface PaperSection {
  geometry: THREE.PlaneGeometry;
  uCoords: Float32Array;
  vCoords: Float32Array;
}

const _scratchVertex = { x: 0, y: 0, z: 0 };

function buildPaperSection(
  vStart: number,
  vEnd: number,
  segmentsY: number,
): PaperSection {
  const heightSpan = (vEnd - vStart) * PAPER_HEIGHT;
  const geometry = new THREE.PlaneGeometry(
    PAPER_WIDTH,
    heightSpan,
    PAPER_SEGMENTS_X,
    segmentsY,
  );
  const posAttr = geometry.getAttribute("position");
  const uvAttr = geometry.getAttribute("uv");
  if (
    !(posAttr instanceof THREE.BufferAttribute) ||
    !(uvAttr instanceof THREE.BufferAttribute)
  ) {
    throw new Error("Expected BufferAttributes on PlaneGeometry");
  }

  const count = posAttr.count;
  const uCoords = new Float32Array(count);
  const vCoords = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const rawU = uvAttr.getX(i);
    const rawV = uvAttr.getY(i);
    const mappedV = vStart + rawV * (vEnd - vStart);
    uvAttr.setXY(i, rawU, mappedV);
    uCoords[i] = rawU * 2 - 1;
    vCoords[i] = mappedV;
    evaluatePaperVertex(
      { u: uCoords[i], v: mappedV, progress: 0, time: 0 },
      _scratchVertex,
    );
    posAttr.setXYZ(i, _scratchVertex.x, _scratchVertex.y, _scratchVertex.z);
  }
  uvAttr.needsUpdate = true;
  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();

  return { geometry, uCoords, vCoords };
}

function createPaperMaterial(
  textures: RollingPaperTextureSet,
  withBurnEdge: boolean,
  charUniform: { value: number },
  emberUniform: { value: number },
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#FFFFFF"),
    map: textures.albedoMap,
    alphaMap: textures.alphaMap,
    transparent: true,
    opacity: 0.93,
    depthWrite: true,
    roughness: 1.0,
    roughnessMap: textures.roughnessMap,
    bumpMap: textures.bumpMap,
    bumpScale: 0.016,
    metalness: 0.0,
    clearcoat: 0.72,
    clearcoatMap: textures.clearcoatMap,
    clearcoatRoughness: 0.22,
    sheen: 0.44,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color("#FFBA6B"),
    side: THREE.DoubleSide,
  });

  mat.onBeforeCompile = (shader): void => {
    if (withBurnEdge) {
      shader.uniforms.uCharAmount = charUniform;
      shader.uniforms.uEmberGlow = emberUniform;
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vPaperWorldPos;
        varying vec3 vPaperWorldNormal;
        varying vec2 vPaperUv;`,
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vPaperWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vPaperWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        vPaperUv = uv;`,
      );

    const burnInjection = withBurnEdge
      ? `
      float seamDist = clamp((${TRIM_SEAM_V.toFixed(4)} - vPaperUv.y) / 0.08, 0.0, 1.0);
      float seamEdge = smoothstep(0.055, 0.0, ${TRIM_SEAM_V.toFixed(4)} - vPaperUv.y);
      float toastBand = smoothstep(0.08, 0.012, ${TRIM_SEAM_V.toFixed(4)} - vPaperUv.y) * uCharAmount;
      float charLine = smoothstep(0.022, 0.0, ${TRIM_SEAM_V.toFixed(4)} - vPaperUv.y) * uCharAmount;
      float emberRim = smoothstep(0.016, 0.0, ${TRIM_SEAM_V.toFixed(4)} - vPaperUv.y) * uEmberGlow;
      float _unusedSeam = seamDist * 0.0;

      vec3 toastedPaper = vec3(0.28, 0.16, 0.08);
      vec3 darkChar = vec3(0.06, 0.055, 0.055);
      vec3 glowOrange = vec3(1.45, 0.42, 0.08);

      gl_FragColor.rgb = mix(gl_FragColor.rgb, toastedPaper, toastBand * 0.65 + _unusedSeam);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, darkChar, charLine * 0.92);
      gl_FragColor.rgb += glowOrange * emberRim * (0.65 + seamEdge * 0.45);
      `
      : "";

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        ${withBurnEdge ? "uniform float uCharAmount;\nuniform float uEmberGlow;" : ""}
        varying vec3 vPaperWorldPos;
        varying vec3 vPaperWorldNormal;
        varying vec2 vPaperUv;`,
      )
      .replace(
        "#include <dithering_fragment>",
        `
        vec3 backRimDir = normalize(vec3(-0.18, 0.35, -0.92));
        vec3 viewDirW = normalize(cameraPosition - vPaperWorldPos);
        vec3 nW = normalize(vPaperWorldNormal);
        if (!gl_FrontFacing) nW = -nW;

        float fresnel = pow(1.0 - abs(dot(nW, viewDirW)), 2.4);
        float backScatter = pow(clamp(dot(viewDirW, -backRimDir), 0.0, 1.0), 2.2);
        float wrapTransmit = clamp(dot(-nW, backRimDir) * 0.5 + 0.5, 0.0, 1.0);
        float sssAmount = (backScatter * 0.65 + fresnel * 0.45) * wrapTransmit;

        gl_FragColor.rgb += vec3(0.95, 0.56, 0.18) * sssAmount * 0.22;
        ${burnInjection}
        #include <dithering_fragment>
        `,
      );
  };
  mat.customProgramCacheKey = (): string =>
    withBurnEdge ? "unbleached-hemp-burn-v3" : "unbleached-hemp-wick-v3";

  return mat;
}

interface UpdateSectionParams {
  mesh: THREE.Mesh;
  uCoords: Float32Array;
  vCoords: Float32Array;
  rollP: number;
  elapsed: number;
  tipOpenMouth: number;
}

function updateSectionVertices({
  mesh,
  uCoords,
  vCoords,
  rollP,
  elapsed,
  tipOpenMouth,
}: UpdateSectionParams): void {
  const posAttr = mesh.geometry.getAttribute("position");
  if (!(posAttr instanceof THREE.BufferAttribute)) {
    return;
  }
  for (let i = 0; i < posAttr.count; i++) {
    evaluatePaperVertex(
      {
        u: uCoords[i],
        v: vCoords[i],
        progress: rollP,
        time: elapsed,
        tipOpenMouth,
      },
      _scratchVertex,
    );
    posAttr.setXYZ(i, _scratchVertex.x, _scratchVertex.y, _scratchVertex.z);
  }
  posAttr.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

function syncWickTransform(
  wickGroup: THREE.Group,
  wickMat: THREE.MeshPhysicalMaterial,
  post: ReturnType<typeof evaluatePostSealState>,
): void {
  const visible = post.tipOpacity > 0.005;
  wickGroup.visible = visible;
  if (!visible) {
    return;
  }
  wickGroup.position.set(post.wickOffsetX, post.wickOffsetY, post.wickOffsetZ);
  wickGroup.rotation.set(post.wickRotX, 0, post.wickRotZ);
  const pinchScaleXZ = 1 - post.tipPinch * 0.18;
  wickGroup.scale.set(pinchScaleXZ, 1 + post.tipPinch * 0.08, pinchScaleXZ);
  wickMat.opacity = 0.93 * post.tipOpacity;
  wickMat.depthWrite = post.tipOpacity > 0.72;
}

function createPaperAssets(maxAnisotropy: number): {
  bodySection: PaperSection;
  wickSection: PaperSection;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  wickMaterial: THREE.MeshPhysicalMaterial;
  textures: RollingPaperTextureSet;
  charUniform: { value: number };
  emberUniform: { value: number };
} {
  const bodySection = buildPaperSection(
    0,
    TRIM_SEAM_V,
    Math.round(PAPER_SEGMENTS_Y * TRIM_SEAM_V),
  );
  const wickSection = buildPaperSection(
    TRIM_SEAM_V,
    1.0,
    Math.max(18, Math.round(PAPER_SEGMENTS_Y * (1 - TRIM_SEAM_V))),
  );
  const textures = createRollingPaperTextures(maxAnisotropy);
  const charUniform = { value: 0 };
  const emberUniform = { value: 0 };
  const bodyMaterial = createPaperMaterial(
    textures,
    true,
    charUniform,
    emberUniform,
  );
  const wickMaterial = createPaperMaterial(
    textures,
    false,
    charUniform,
    emberUniform,
  );
  return {
    bodySection,
    wickSection,
    bodyMaterial,
    wickMaterial,
    textures,
    charUniform,
    emberUniform,
  };
}

/**
 * Split 64x128 unbleached rolling paper with detachable twisted wick cap and charred ember rim.
 */
export function RollingPaperMesh({
  scrollRigRef,
  isSoftwareGl,
}: RollingPaperMeshProps): JSX.Element {
  const { gl } = useThree();
  const bodyMeshRef = useRef<THREE.Mesh | null>(null);
  const wickGroupRef = useRef<THREE.Group | null>(null);
  const wickMeshRef = useRef<THREE.Mesh | null>(null);
  const lastStateKeyRef = useRef<string>("");
  const charUniformRef = useRef<{ value: number }>({ value: 0 });
  const emberUniformRef = useRef<{ value: number }>({ value: 0 });
  const wickMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const coordsRef = useRef<{
    bodyU: Float32Array;
    bodyV: Float32Array;
    wickU: Float32Array;
    wickV: Float32Array;
  } | null>(null);

  const assets = useMemo(
    () => createPaperAssets(gl.capabilities.getMaxAnisotropy()),
    [gl],
  );

  useEffect(() => {
    charUniformRef.current = assets.charUniform;
    emberUniformRef.current = assets.emberUniform;
    wickMatRef.current = assets.wickMaterial;
    coordsRef.current = {
      bodyU: assets.bodySection.uCoords,
      bodyV: assets.bodySection.vCoords,
      wickU: assets.wickSection.uCoords,
      wickV: assets.wickSection.vCoords,
    };

    return (): void => {
      assets.bodySection.geometry.dispose();
      assets.wickSection.geometry.dispose();
      assets.bodyMaterial.dispose();
      assets.wickMaterial.dispose();
      assets.textures.dispose();
    };
  }, [assets]);

  useFrame((state) => {
    const rig = scrollRigRef.current;
    const elapsed = state.clock.getElapsedTime();
    const post = evaluatePostSealState(
      rig.dampedProgress,
      elapsed,
      rig.puffIntensity,
    );
    const rollP = post.rollProgress;

    charUniformRef.current.value = Math.min(
      1,
      post.emberGlow * 1.18 + post.flameKiss * 0.55,
    );
    emberUniformRef.current.value = post.emberGlow;

    if (wickGroupRef.current && wickMatRef.current) {
      syncWickTransform(wickGroupRef.current, wickMatRef.current, post);
    }

    const timeBucket = Math.floor(elapsed * (isSoftwareGl ? 12 : 60));
    const stateKey = `${rollP.toFixed(4)}|${post.tipOpenMouth.toFixed(4)}|${timeBucket}`;
    if (stateKey === lastStateKeyRef.current || !coordsRef.current) {
      return;
    }
    lastStateKeyRef.current = stateKey;

    if (bodyMeshRef.current) {
      updateSectionVertices({
        mesh: bodyMeshRef.current,
        uCoords: coordsRef.current.bodyU,
        vCoords: coordsRef.current.bodyV,
        rollP,
        elapsed,
        tipOpenMouth: post.tipOpenMouth,
      });
    }

    if (post.tipOpacity > 0.005 && wickMeshRef.current) {
      updateSectionVertices({
        mesh: wickMeshRef.current,
        uCoords: coordsRef.current.wickU,
        vCoords: coordsRef.current.wickV,
        rollP,
        elapsed,
        tipOpenMouth: 0,
      });
    }
  });

  return (
    <group name="rolling-paper-composite">
      <mesh
        ref={bodyMeshRef}
        name="rolling-paper-body"
        geometry={assets.bodySection.geometry}
        material={assets.bodyMaterial}
        renderOrder={2}
        castShadow={!isSoftwareGl}
        receiveShadow={!isSoftwareGl}
        frustumCulled={false}
      />
      <group ref={wickGroupRef} name="rolling-paper-wick-cap">
        <mesh
          ref={wickMeshRef}
          name="rolling-paper-wick-mesh"
          geometry={assets.wickSection.geometry}
          material={assets.wickMaterial}
          renderOrder={2}
          castShadow={!isSoftwareGl}
          receiveShadow={!isSoftwareGl}
          frustumCulled={false}
        />
      </group>
    </group>
  );
}
