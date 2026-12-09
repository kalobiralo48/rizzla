"use client";

import { useThree } from "@react-three/fiber";
import { type JSX, useEffect, useMemo } from "react";
import * as THREE from "three";

import {
  CRUTCH_CENTER_Y,
  CRUTCH_HEIGHT,
  CRUTCH_RADIUS_BOTTOM,
  CRUTCH_RADIUS_TOP,
} from "../utils/paper-deformation";
import {
  type CardstockTextureSet,
  createCardstockTextures,
} from "../utils/procedural-textures";

interface SpiralFilterTipProps {
  isSoftwareGl: boolean;
}

function buildRibbonShape(
  points: THREE.Vector2[],
  thickness: number,
): THREE.Shape {
  const halfT = thickness * 0.5;
  const leftSide: THREE.Vector2[] = [];
  const rightSide: THREE.Vector2[] = [];

  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)];
    const curr = points[i];
    const next = points[Math.min(points.length - 1, i + 1)];

    const tangent = new THREE.Vector2().subVectors(next, prev);
    if (tangent.lengthSq() < 1e-8) {
      tangent.set(1, 0);
    } else {
      tangent.normalize();
    }

    const normal = new THREE.Vector2(-tangent.y, tangent.x);
    leftSide.push(curr.clone().addScaledVector(normal, halfT));
    rightSide.push(curr.clone().addScaledVector(normal, -halfT));
  }

  const shape = new THREE.Shape();
  shape.moveTo(leftSide[0].x, leftSide[0].y);
  for (let i = 1; i < leftSide.length; i++) {
    shape.lineTo(leftSide[i].x, leftSide[i].y);
  }
  for (let i = rightSide.length - 1; i >= 0; i--) {
    shape.lineTo(rightSide[i].x, rightSide[i].y);
  }
  shape.closePath();
  return shape;
}

function applyConicalTaper(
  geometry: THREE.BufferGeometry,
  height: number,
): void {
  const pos = geometry.getAttribute("position");
  if (!(pos instanceof THREE.BufferAttribute)) {
    return;
  }
  const halfH = height * 0.5;
  const topScale = CRUTCH_RADIUS_TOP / CRUTCH_RADIUS_BOTTOM;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y + halfH) / Math.max(1e-5, height), 0, 1);
    const scale = 1 + (topScale - 1) * t;
    pos.setXYZ(i, x * scale, y, z * scale);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function applyCylindricalUVs(
  geometry: THREE.BufferGeometry,
  height: number,
): void {
  const pos = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  if (
    !(pos instanceof THREE.BufferAttribute) ||
    !(uv instanceof THREE.BufferAttribute)
  ) {
    return;
  }
  const halfH = height * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(x, z);
    const u = (angle / (Math.PI * 2) + 1) % 1;
    const v = THREE.MathUtils.clamp((y + halfH) / Math.max(1e-5, height), 0, 1);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

interface FilterTipResources {
  outerSpiralGeo: THREE.BufferGeometry;
  accordionGeo: THREE.BufferGeometry;
  innerShadowGeo: THREE.BufferGeometry;
  brandedCardstockMat: THREE.MeshStandardMaterial;
  plainCardstockMat: THREE.MeshStandardMaterial;
  innerShadeMat: THREE.MeshStandardMaterial;
  textures: CardstockTextureSet;
}

function createFilterTipResources(maxAnisotropy: number): FilterTipResources {
  const textures = createCardstockTextures(maxAnisotropy);
  const ribbonThickness = 0.0115;
  const extrudeDepth = CRUTCH_HEIGHT - 0.008;

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: extrudeDepth,
    steps: 8,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0018,
    bevelSegments: 2,
    curveSegments: 12,
  };

  const spiralPts: THREE.Vector2[] = [];
  const spiralSteps = 72;
  const totalAngle = Math.PI * 2 * 1.55;
  const rStart = CRUTCH_RADIUS_BOTTOM - 0.024;
  const rEnd = CRUTCH_RADIUS_BOTTOM - ribbonThickness * 0.5;

  for (let i = 0; i <= spiralSteps; i++) {
    const t = i / spiralSteps;
    const angle = -Math.PI * 0.45 + t * totalAngle;
    const r = rStart + (rEnd - rStart) * t;
    spiralPts.push(
      new THREE.Vector2(Math.cos(angle) * r, Math.sin(angle) * r),
    );
  }

  const outerShape = buildRibbonShape(spiralPts, ribbonThickness);
  const outerSpiralGeo = new THREE.ExtrudeGeometry(outerShape, extrudeSettings);
  outerSpiralGeo.rotateX(-Math.PI / 2);
  outerSpiralGeo.translate(0, -extrudeDepth * 0.5, 0);
  applyConicalTaper(outerSpiralGeo, CRUTCH_HEIGHT);
  applyCylindricalUVs(outerSpiralGeo, CRUTCH_HEIGHT);

  const maxInnerR = rStart - 0.008;
  const wControlPoints = [
    new THREE.Vector2(-maxInnerR * 0.86, -maxInnerR * 0.42),
    new THREE.Vector2(-maxInnerR * 0.52, maxInnerR * 0.72),
    new THREE.Vector2(-maxInnerR * 0.14, -maxInnerR * 0.68),
    new THREE.Vector2(maxInnerR * 0.22, maxInnerR * 0.72),
    new THREE.Vector2(maxInnerR * 0.58, -maxInnerR * 0.64),
    new THREE.Vector2(maxInnerR * 0.88, maxInnerR * 0.36),
  ];

  const wCurve = new THREE.CatmullRomCurve3(
    wControlPoints.map((pt) => new THREE.Vector3(pt.x, pt.y, 0)),
    false,
    "centripetal",
    0.22,
  );
  const sampledW = wCurve
    .getPoints(44)
    .map((v3) => new THREE.Vector2(v3.x, v3.y));
  const wShape = buildRibbonShape(sampledW, ribbonThickness * 0.88);
  const accordionGeo = new THREE.ExtrudeGeometry(wShape, {
    ...extrudeSettings,
    depth: extrudeDepth - 0.012,
  });
  accordionGeo.rotateX(-Math.PI / 2);
  accordionGeo.translate(0, -(extrudeDepth - 0.012) * 0.5, 0);
  applyConicalTaper(accordionGeo, CRUTCH_HEIGHT);

  const midR = (CRUTCH_RADIUS_BOTTOM + CRUTCH_RADIUS_TOP) * 0.5 - 0.032;
  const innerShadowGeo = new THREE.CylinderGeometry(
    midR * 1.04,
    midR * 0.96,
    0.07,
    24,
  );

  const brandedCardstockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#FFFFFF"),
    map: textures.albedoMap,
    bumpMap: textures.bumpMap,
    bumpScale: 0.012,
    roughness: 0.86,
    metalness: 0.0,
  });

  const plainCardstockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#F2EDE2"),
    roughness: 0.9,
    metalness: 0.0,
  });

  const innerShadeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#27221D"),
    roughness: 0.96,
    metalness: 0.0,
  });

  return {
    outerSpiralGeo,
    accordionGeo,
    innerShadowGeo,
    brandedCardstockMat,
    plainCardstockMat,
    innerShadeMat,
    textures,
  };
}

/**
 * Conical spiral-wound off-white cardboard filter tip (crutch) with internal W/M accordion fold.
 */
export function SpiralFilterTip({
  isSoftwareGl,
}: SpiralFilterTipProps): JSX.Element {
  const { gl } = useThree();

  const resources = useMemo(
    () => createFilterTipResources(gl.capabilities.getMaxAnisotropy()),
    [gl],
  );

  useEffect(() => {
    return (): void => {
      resources.outerSpiralGeo.dispose();
      resources.accordionGeo.dispose();
      resources.innerShadowGeo.dispose();
      resources.brandedCardstockMat.dispose();
      resources.plainCardstockMat.dispose();
      resources.innerShadeMat.dispose();
      resources.textures.dispose();
    };
  }, [resources]);

  return (
    <group name="spiral-filter-tip" position={[0, CRUTCH_CENTER_Y, 0]}>
      <mesh
        geometry={resources.outerSpiralGeo}
        material={resources.brandedCardstockMat}
        renderOrder={1}
        castShadow={!isSoftwareGl}
        receiveShadow={!isSoftwareGl}
      />
      <mesh
        geometry={resources.accordionGeo}
        material={resources.plainCardstockMat}
        renderOrder={1}
        castShadow={!isSoftwareGl}
        receiveShadow={!isSoftwareGl}
      />
      <mesh
        geometry={resources.innerShadowGeo}
        material={resources.innerShadeMat}
        renderOrder={1}
      />
    </group>
  );
}

