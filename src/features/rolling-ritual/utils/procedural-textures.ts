import * as THREE from "three";

import { siteConfig } from "@/shared/config/site";

export interface RollingPaperTextureSet {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  clearcoatMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface CardstockTextureSet {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createSeededRand(seedInit: number): () => number {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function createCanvas2D(
  width: number,
  height: number,
  fillStyle: string,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to acquire 2D canvas context");
  }
  ctx.fillStyle = fillStyle;
  ctx.fillRect(0, 0, width, height);
  return { canvas, ctx };
}

interface BrandMarkOptions {
  ctx: CanvasRenderingContext2D;
  cx: number;
  cy: number;
  scale: number;
  inkColor: string;
}

function drawCannabisPlantBrandMark({
  ctx,
  cx,
  cy,
  scale,
  inkColor,
}: BrandMarkOptions): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = inkColor;
  ctx.strokeStyle = inkColor;

  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-78, -96);
  ctx.lineTo(78, -96);
  ctx.moveTo(-78, 108);
  ctx.lineTo(78, 108);
  ctx.stroke();

  const leaflets = [
    { angle: 0, length: 92, width: 13.5 },
    { angle: -0.44, length: 78, width: 11.5 },
    { angle: 0.44, length: 78, width: 11.5 },
    { angle: -0.92, length: 58, width: 9.2 },
    { angle: 0.92, length: 58, width: 9.2 },
    { angle: -1.42, length: 34, width: 6.4 },
    { angle: 1.42, length: 34, width: 6.4 },
  ];

  const baseY = 26;
  for (const lf of leaflets) {
    ctx.save();
    ctx.translate(0, baseY);
    ctx.rotate(lf.angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(
      -lf.width,
      -lf.length * 0.28,
      -lf.width * 0.72,
      -lf.length * 0.74,
      0,
      -lf.length,
    );
    ctx.bezierCurveTo(
      lf.width * 0.72,
      -lf.length * 0.74,
      lf.width,
      -lf.length * 0.28,
      0,
      0,
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, baseY - 2);
  ctx.quadraticCurveTo(3, baseY + 18, -2, baseY + 34);
  ctx.stroke();

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(siteConfig.stampTitle, 0, 86);
  ctx.restore();
}

interface PaperContexts {
  width: number;
  height: number;
  aCtx: CanvasRenderingContext2D;
  rCtx: CanvasRenderingContext2D;
  bCtx: CanvasRenderingContext2D;
  cCtx: CanvasRenderingContext2D;
  alCtx: CanvasRenderingContext2D;
}

function drawPaperPulpAndWatermarks(
  contexts: PaperContexts,
  rand: () => number,
): void {
  const { width, height, aCtx, rCtx, bCtx, alCtx } = contexts;
  for (let i = 0; i < 160; i++) {
    const cx = rand() * width;
    const cy = rand() * height;
    const rad = 28 + rand() * 88;
    const warm = rand() > 0.45;
    const grad = aCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    grad.addColorStop(
      0,
      warm ? "rgba(222, 193, 149, 0.055)" : "rgba(136, 102, 66, 0.05)",
    );
    grad.addColorStop(1, "rgba(198, 163, 120, 0)");
    aCtx.fillStyle = grad;
    aCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    const alGrad = alCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    alGrad.addColorStop(
      0,
      warm ? "rgba(240,240,240,0.1)" : "rgba(210,210,210,0.1)",
    );
    alGrad.addColorStop(1, "rgba(228,228,228,0)");
    alCtx.fillStyle = alGrad;
    alCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  for (let y = 0; y < height; y += 9) {
    aCtx.fillStyle = "rgba(248, 232, 206, 0.085)";
    aCtx.fillRect(0, y, width, 2);
    aCtx.fillStyle = "rgba(104, 75, 44, 0.068)";
    aCtx.fillRect(0, y + 3, width, 2);

    bCtx.fillStyle = "rgb(148, 148, 148)";
    bCtx.fillRect(0, y, width, 2);
    bCtx.fillStyle = "rgb(110, 110, 110)";
    bCtx.fillRect(0, y + 3, width, 2);

    rCtx.fillStyle = "rgb(198, 198, 198)";
    rCtx.fillRect(0, y, width, 2);
    alCtx.fillStyle = "rgba(206, 206, 206, 0.35)";
    alCtx.fillRect(0, y, width, 2);
  }

  for (let x = 48; x < width; x += 96) {
    aCtx.fillStyle = "rgba(244, 224, 192, 0.045)";
    aCtx.fillRect(x, 0, 2, height);
    bCtx.fillStyle = "rgb(138, 138, 138)";
    bCtx.fillRect(x, 0, 2, height);
  }
}

function drawPaperFibersAndCrease(
  contexts: PaperContexts,
  rand: () => number,
): void {
  const { width, height, aCtx, rCtx, bCtx } = contexts;
  for (let i = 0; i < 4200; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 4 + rand() * 18;
    const angle = (rand() - 0.5) * Math.PI * 0.85;
    const isLight = rand() > 0.48;

    aCtx.strokeStyle = isLight
      ? "rgba(246, 229, 198, 0.13)"
      : "rgba(116, 84, 52, 0.15)";
    aCtx.lineWidth = 0.7 + rand() * 0.7;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    aCtx.stroke();

    bCtx.strokeStyle = isLight
      ? "rgba(164, 164, 164, 0.22)"
      : "rgba(94, 94, 94, 0.24)";
    bCtx.lineWidth = 0.75;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    bCtx.stroke();

    if (i % 6 === 0) {
      rCtx.strokeStyle = isLight
        ? "rgba(222, 222, 222, 0.25)"
        : "rgba(190, 190, 190, 0.25)";
      rCtx.lineWidth = 0.9;
      rCtx.beginPath();
      rCtx.moveTo(x, y);
      rCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      rCtx.stroke();
    }
  }

  for (let i = 0; i < 280; i++) {
    const x = rand() * width;
    const y = rand() * height;
    aCtx.fillStyle = "rgba(96, 68, 40, 0.22)";
    aCtx.beginPath();
    aCtx.arc(x, y, 0.6 + rand() * 1.4, 0, Math.PI * 2);
    aCtx.fill();
  }

  const creaseGrad = aCtx.createLinearGradient(
    width * 0.485,
    0,
    width * 0.515,
    0,
  );
  creaseGrad.addColorStop(0, "rgba(92, 65, 38, 0)");
  creaseGrad.addColorStop(0.45, "rgba(92, 65, 38, 0.14)");
  creaseGrad.addColorStop(0.55, "rgba(248, 232, 204, 0.14)");
  creaseGrad.addColorStop(1, "rgba(248, 232, 204, 0)");
  aCtx.fillStyle = creaseGrad;
  aCtx.fillRect(width * 0.485, 0, width * 0.03, height);

  const bumpCrease = bCtx.createLinearGradient(
    width * 0.49,
    0,
    width * 0.51,
    0,
  );
  bumpCrease.addColorStop(0, "rgba(128,128,128,0)");
  bumpCrease.addColorStop(0.5, "rgba(72,72,72,0.55)");
  bumpCrease.addColorStop(1, "rgba(128,128,128,0)");
  bCtx.fillStyle = bumpCrease;
  bCtx.fillRect(width * 0.49, 0, width * 0.02, height);
}

interface MonogramOptions {
  ctx: CanvasRenderingContext2D;
  markX: number;
  markY: number;
  stroke: string;
  fill: string;
  lw: number;
}

function drawPaperMonogram({
  ctx,
  markX,
  markY,
  stroke,
  fill,
  lw,
}: MonogramOptions): void {
  ctx.save();
  ctx.translate(markX, markY);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = lw;

  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.setLineDash([4, 4]);
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.bezierCurveTo(-10, -9, -10, 8, 0, 18);
  ctx.bezierCurveTo(10, 8, 10, -9, 0, -21);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(0, 23);
  ctx.stroke();

  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("NO. 04", 0, 58);

  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText(siteConfig.creatorHandle.toUpperCase(), 0, 76);
  ctx.restore();
}

function drawAcaciaGumStrip(contexts: PaperContexts): void {
  const { width, height, aCtx, rCtx, bCtx, cCtx, alCtx } = contexts;
  const glueStart = Math.floor(width * 0.875);
  const glueWidth = width - glueStart;

  const glueAlbedoGrad = aCtx.createLinearGradient(
    glueStart - 8,
    0,
    glueStart + 10,
    0,
  );
  glueAlbedoGrad.addColorStop(0, "rgba(232, 206, 164, 0)");
  glueAlbedoGrad.addColorStop(1, "rgba(232, 206, 164, 0.16)");
  aCtx.fillStyle = glueAlbedoGrad;
  aCtx.fillRect(glueStart - 8, 0, 18, height);
  aCtx.fillStyle = "rgba(232, 206, 164, 0.16)";
  aCtx.fillRect(glueStart + 10, 0, glueWidth, height);

  const glueRoughGrad = rCtx.createLinearGradient(
    glueStart - 6,
    0,
    glueStart + 8,
    0,
  );
  glueRoughGrad.addColorStop(0, "rgba(64, 64, 64, 0)");
  glueRoughGrad.addColorStop(1, "rgba(64, 64, 64, 1)");
  rCtx.fillStyle = glueRoughGrad;
  rCtx.fillRect(glueStart - 6, 0, 14, height);
  rCtx.fillStyle = "rgb(64, 64, 64)";
  rCtx.fillRect(glueStart + 8, 0, glueWidth, height);

  const glueCoatGrad = cCtx.createLinearGradient(
    glueStart - 6,
    0,
    glueStart + 8,
    0,
  );
  glueCoatGrad.addColorStop(0, "rgba(190, 190, 190, 0)");
  glueCoatGrad.addColorStop(1, "rgba(190, 190, 190, 1)");
  cCtx.fillStyle = glueCoatGrad;
  cCtx.fillRect(glueStart - 6, 0, 14, height);
  cCtx.fillStyle = "rgb(190, 190, 190)";
  cCtx.fillRect(glueStart + 8, 0, glueWidth, height);

  alCtx.fillStyle = "rgb(226, 226, 226)";
  alCtx.fillRect(glueStart, 0, glueWidth, height);
  bCtx.fillStyle = "rgb(156, 156, 156)";
  bCtx.fillRect(glueStart, 0, 2, height);
}

/**
 * Generates high-resolution procedural CanvasTextures for an unbleached brown hemp rolling paper.
 */
export function createRollingPaperTextures(
  maxAnisotropy: number,
): RollingPaperTextureSet {
  const width = 1024;
  const height = 1024;

  const { canvas: albedoCanvas, ctx: aCtx } = createCanvas2D(
    width,
    height,
    "#C6A378",
  );
  const { canvas: roughCanvas, ctx: rCtx } = createCanvas2D(
    width,
    height,
    "rgb(210, 210, 210)",
  );
  const { canvas: bumpCanvas, ctx: bCtx } = createCanvas2D(
    width,
    height,
    "rgb(128, 128, 128)",
  );
  const { canvas: coatCanvas, ctx: cCtx } = createCanvas2D(
    width,
    height,
    "rgb(0, 0, 0)",
  );
  const { canvas: alphaCanvas, ctx: alCtx } = createCanvas2D(
    width,
    height,
    "rgb(228, 228, 228)",
  );

  const rand = createSeededRand(74209);
  const contexts: PaperContexts = {
    width,
    height,
    aCtx,
    rCtx,
    bCtx,
    cCtx,
    alCtx,
  };
  drawPaperPulpAndWatermarks(contexts, rand);
  drawPaperFibersAndCrease(contexts, rand);

  const markX = width * 0.78;
  const markY = height * 0.74;
  drawPaperMonogram({
    ctx: aCtx,
    markX,
    markY,
    stroke: "rgba(248, 232, 204, 0.2)",
    fill: "rgba(248, 232, 204, 0.2)",
    lw: 1.8,
  });
  drawPaperMonogram({
    ctx: bCtx,
    markX,
    markY,
    stroke: "rgba(232, 232, 232, 0.85)",
    fill: "rgba(232, 232, 232, 0.75)",
    lw: 2.4,
  });
  drawPaperMonogram({
    ctx: rCtx,
    markX,
    markY,
    stroke: "rgba(135, 135, 135, 0.72)",
    fill: "rgba(135, 135, 135, 0.72)",
    lw: 2.4,
  });

  drawAcaciaGumStrip(contexts);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  const clearcoatMap = new THREE.CanvasTexture(coatCanvas);
  clearcoatMap.anisotropy = maxAnisotropy;

  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  alphaMap.anisotropy = maxAnisotropy;

  return {
    albedoMap,
    roughnessMap,
    bumpMap,
    clearcoatMap,
    alphaMap,
    dispose: (): void => {
      albedoMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
      clearcoatMap.dispose();
      alphaMap.dispose();
    },
  };
}

/**
 * Generates crisp off-white textured cardstock (#F3EEE3) with botanical branding.
 */
export function createCardstockTextures(
  maxAnisotropy: number,
): CardstockTextureSet {
  const width = 1024;
  const height = 512;
  const { canvas: albedoCanvas, ctx: aCtx } = createCanvas2D(
    width,
    height,
    "#F3EEE3",
  );
  const { canvas: bumpCanvas, ctx: bCtx } = createCanvas2D(
    width,
    height,
    "rgb(128, 128, 128)",
  );

  const rand = createSeededRand(99103);

  for (let i = 0; i < 3000; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 2 + rand() * 8;
    const angle = rand() * Math.PI * 2;
    const dark = rand() > 0.45;

    aCtx.strokeStyle = dark
      ? "rgba(176, 165, 144, 0.14)"
      : "rgba(255, 254, 249, 0.25)";
    aCtx.lineWidth = 0.85;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    aCtx.stroke();

    bCtx.strokeStyle = dark
      ? "rgba(102, 102, 102, 0.3)"
      : "rgba(156, 156, 156, 0.3)";
    bCtx.lineWidth = 0.9;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    bCtx.stroke();
  }

  for (let i = 0; i < 140; i++) {
    const x = rand() * width;
    const y = rand() * height;
    aCtx.fillStyle = "rgba(148, 134, 112, 0.2)";
    aCtx.beginPath();
    aCtx.arc(x, y, 0.6 + rand() * 1.3, 0, Math.PI * 2);
    aCtx.fill();
  }

  const brandInk = "#1D331E";
  const longitudes = [0.17, 0.5, 0.83];
  for (const lon of longitudes) {
    drawCannabisPlantBrandMark({
      ctx: aCtx,
      cx: width * lon,
      cy: height * 0.5,
      scale: 1.32,
      inkColor: brandInk,
    });
    drawCannabisPlantBrandMark({
      ctx: bCtx,
      cx: width * lon,
      cy: height * 0.5,
      scale: 1.32,
      inkColor: "rgba(92,92,92,0.75)",
    });
  }

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return {
    albedoMap,
    bumpMap,
    dispose: (): void => {
      albedoMap.dispose();
      bumpMap.dispose();
    },
  };
}

export interface BrushedBrassTextureSet {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates high-resolution anisotropic brushed antique brass textures (#C8A15A).
 */
export function createBrushedBrassTextures(
  maxAnisotropy: number,
): BrushedBrassTextureSet {
  const width = 512;
  const height = 512;

  const { canvas: albedoCanvas, ctx: aCtx } = createCanvas2D(
    width,
    height,
    "#C49A4E",
  );
  const { canvas: roughCanvas, ctx: rCtx } = createCanvas2D(
    width,
    height,
    "rgb(84, 84, 84)",
  );
  const { canvas: bumpCanvas, ctx: bCtx } = createCanvas2D(
    width,
    height,
    "rgb(128, 128, 128)",
  );

  const baseGrad = aCtx.createLinearGradient(0, 0, width, height);
  baseGrad.addColorStop(0, "#D4AE66");
  baseGrad.addColorStop(0.45, "#C49A4E");
  baseGrad.addColorStop(1, "#A9803B");
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, width, height);

  const rand = createSeededRand(314159);
  for (let i = 0; i < 2400; i++) {
    const y = rand() * height;
    const x = rand() * width;
    const len = 35 + rand() * 190;
    const bright = rand() > 0.48;

    aCtx.strokeStyle = bright
      ? "rgba(255, 236, 190, 0.14)"
      : "rgba(92, 68, 28, 0.14)";
    aCtx.lineWidth = 0.6 + rand() * 0.9;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len, y + (rand() - 0.5) * 0.8);
    aCtx.stroke();

    rCtx.strokeStyle = bright
      ? "rgba(62, 62, 62, 0.28)"
      : "rgba(116, 116, 116, 0.28)";
    rCtx.lineWidth = 0.8;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + len, y);
    rCtx.stroke();

    bCtx.strokeStyle = bright
      ? "rgba(154, 154, 154, 0.35)"
      : "rgba(102, 102, 102, 0.35)";
    bCtx.lineWidth = 0.7;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + len, y);
    bCtx.stroke();
  }

  for (let i = 0; i < 42; i++) {
    const cx = rand() * width;
    const cy = rand() * height;
    const rad = 28 + rand() * 70;
    const pGrad = aCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    pGrad.addColorStop(0, "rgba(92, 69, 32, 0.085)");
    pGrad.addColorStop(1, "rgba(92, 69, 32, 0)");
    aCtx.fillStyle = pGrad;
    aCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  const edgeGrad = aCtx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    width * 0.24,
    width * 0.5,
    height * 0.5,
    width * 0.66,
  );
  edgeGrad.addColorStop(0, "rgba(92, 69, 32, 0)");
  edgeGrad.addColorStop(1, "rgba(68, 48, 18, 0.16)");
  aCtx.fillStyle = edgeGrad;
  aCtx.fillRect(0, 0, width, height);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return {
    albedoMap,
    roughnessMap,
    bumpMap,
    dispose: (): void => {
      albedoMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

