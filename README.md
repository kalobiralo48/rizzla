# Rizzla - Roll, Light and Puff

An interactive 3D WebGL rolling, ignition, and prism smoke ritual in unbleached hemp paper, built with Next.js 16, React 19, Three.js, React Three Fiber, and Tailwind CSS v4.

## Features

- **7-Stage Scroll Choreography (`860vh`):** `01 Prep` → `02 Shape` → `03 Tuck & Roll` → `04 Sealed` → `05 Trim & Ready` → `06 Spark & Light` → `07 Prism Smoke`
- **Procedural 3D Craft:** Deforming 64×128 unbleached hemp rolling paper, spiral-wound conical filter tip, 1,380 botanical herb particles, brushed brass Zippo ignition sequence, glowing ember crown, and custom GLSL prism smoke
- **Interactive Puff & Swirl:** Press and hold to surge the ember and smoke plume; move pointer or device to swirl the smoke and tilt the studio rig
- **Procedural Web Audio:** Synthesized paper rustle, crinkle, Zippo clink, flint spark, flame whoosh, and ember crackle with zero external audio files
- **SEO & Metadata:** Dynamic OpenGraph image (`opengraph-image.tsx`), JSON-LD `WebApplication` schema, `robots.txt`, and `sitemap.xml`

## Local Development

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Verification

```bash
pnpm test
pnpm exec tsc --noEmit
pnpm run lint
pnpm run build
```

## Deploying to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Next.js**, Install Command: `pnpm install`, Build Command: `pnpm run build`).
3. Optional: set `NEXT_PUBLIC_APP_URL` to your custom production domain (e.g. `https://rizzla.vercel.app`). If omitted, `getSiteUrl()` automatically resolves `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`.

## Configuration

Site title, creator handle, and social URL live in `src/shared/config/site.ts`.
