# 0001. Client-Only WebGL Boundary and Mutable Scroll Rig

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

Cahier No. 04 is built on Next.js 16 with `cacheComponents: true` and `reactCompiler: true`, while rendering a 60fps Three.js / React Three Fiber studio scene (`StudioCanvas`) driven by continuous page scroll.

Two architectural constraints collide if handled naively:

1. Three.js, WebGL2 context probing, and procedural `CanvasTexture` generation require browser globals (`window`, `document`, `WebGL2RenderingContext`) that do not exist during Server Component rendering or static prerendering.
2. Updating React state on every animation frame (`useFrame`) to drive 64x128 paper vertex deformation and 960 instanced herb matrices would trigger 60Hz React reconciler passes and violate React Compiler's rendering guarantees.

## Decision

1. **Client-only WebGL boundary:** Load `StudioCanvas` exclusively via `next/dynamic(..., { ssr: false })` inside the client `RollingRitualExperience` orchestrator, and resolve `?autostart=1` inside `useEffect` rather than during initial render. This keeps `src/app/page.tsx` statically cacheable with zero hydration mismatches.
2. **Mutable `ScrollRig` ref + quantized HUD snapshots:** Keep continuous `rawProgress`, `dampedProgress`, `velocity`, and `pointerX`/`pointerY` inside a `RefObject<ScrollRigState>` read directly inside `useFrame`, while emitting React state updates (`HudScrollSnapshot`) only when the integer percentage, active **Ritual Phase**, or start/sealed boundary changes.

## Consequences

- **Positive:** Zero SSR/WebGL crashes, zero hydration mismatches, statically cacheable root route, and 60fps zero-GC 3D animation without React re-render overhead.
- **Negative:** The 3D viewport renders a dark `#0D0D0E` placeholder until the client bundle hydrates and mounts the WebGL canvas.

