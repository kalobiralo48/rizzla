<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Rizzla — AI Engineering & Architecture Guide

You are working in **Rizzla**, a Next.js 16 (`16.4.6`) interactive 3D WebGL rolling-ritual studio using React 19, TypeScript (strict), Tailwind CSS v4, Three.js, React Three Fiber, and Vitest.

Follow every invariant below without exception.

---

## 1. Domain & Documentation Sources of Truth

- **`GLOSSARY.md`**: Canonical domain vocabulary (**Ritual Phase**, **Scroll Rig**, **Rolling Assembly**, **Zippo Lighter**, **Ember Crown**, **Prism Smoke**, **Puff**, **Studio HUD**). Use these exact terms in UI copy, docs, and types.
- **`docs/adr/`**: Architecture Decision Records explaining non-obvious structural trade-offs (e.g., `0001-client-only-webgl-and-scroll-rig.md`).
- **`src/shared/lib/env.ts`**: Runtime Zod schema for server and client environment variables.

---

## 2. Architectural & ESLint Boundaries (Enforced by `eslint.config.mjs`)

### Module Dependency Graph (`boundaries/dependencies`)

- `src/app/**` -> may import `app`, `feature`, `shared`. Keep route files thin.
- `src/features/<name>/**` -> may import `shared` and files inside the **same** `<name>` feature. Cross-feature imports between sibling features are forbidden.
- `src/shared/**` -> may import `shared` only. **Never** import `@/features/*` or `src/app/*` from `src/shared/`.

### Code Quality & Style Gate

- **Filenames**: Strictly `kebab-case` (`eslint-plugin-check-file`).
- **Types**: Zero `any`, zero unsafe casts, explicit return types on functions and React components (`JSX.Element`, `Promise<void>`, etc.).
- **Function Limits**: `max-lines-per-function <= 120`, `complexity <= 15`, no nested ternaries (`no-nested-ternary`). Extract small single-purpose helpers cleanly.
- **Imports**: Order strictly (`external` -> blank line -> `@/` aliases -> blank line -> `./` or `../` relative).
- **Suppressed Rules**: Any `eslint-disable-next-line` requires an inline `-- reason` comment (`eslint-comments/require-description`).

---

## 3. Non-Negotiable Runtime Invariants

- **`cacheComponents: true` & `reactCompiler: true`**: Keep `src/app/page.tsx` statically cacheable. Isolate browser-only WebGL (`StudioCanvas`) behind `next/dynamic(..., { ssr: false })` and resolve URL query flags (`?autostart=1`) in `useEffect` to prevent hydration mismatches.
- **Zero-GC 3D Frame Loop**: Mutate `ScrollRigState` via `RefObject` inside `useFrame`; never call React `setState` on every frame.

---

## 4. Mandatory Verification Gate

Before concluding any task, run and confirm zero errors and zero warnings:

```bash
pnpm test && pnpm exec tsc --noEmit && pnpm run lint && pnpm run build
```
