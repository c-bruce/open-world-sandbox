# Open World Sandbox

Real-time physics simulations in raw WebGPU, with a React control panel over a single canvas.
Every sim runs on the GPU inside a shared scene (sky, ground grid, sun shadows, HDR + AgX).

This file holds the repo-wide rules. Each layer under `src/` has its own `CLAUDE.md` with its
local rules; read it before changing that layer. For the reasoning behind the rules, see
[ARCHITECTURE.md](ARCHITECTURE.md).

## Commands

| Command                         | Use                                                      |
| ------------------------------- | -------------------------------------------------------- |
| `npm run check`                 | Type-check, lint, format check, tests and boundary rules |
| `npm run test`                  | Vitest (`src/**/*.test.ts`)                              |
| `npm run depcruise`             | Layer boundary rules only                                |
| `npm run format`                | Prettier, including Markdown                             |
| `npm run dev` / `npm run build` | Vite dev server / production build                       |

Run `npm run check` before calling work done. CI runs the same command on every PR.

## Workflow

1. **Issue first.** Every piece of work has a GitHub issue (template in `.github/ISSUE_TEMPLATE/`).
2. **Branch:** `<initials>/<issue>-<slug>`, e.g. `cb/14-camera-limit-constants`.
3. **Commits:** short, imperative subject lines ("Add CAMERA_LIMITS shared constant to schema").
4. **PR:** fill in `.github/pull_request_template.md`, starting with `Closes #<n>`.
5. If the change alters a rule, layer boundary or convention, update the relevant `CLAUDE.md`
   and `ARCHITECTURE.md` in the same PR.

## Layers

Each folder under `src/` is a layer with a public `index.ts`. Allowed imports are listed in each
layer's `CLAUDE.md` and enforced by `.dependency-cruiser.cjs`.

| Layer           | Owns                                                          | Rules                    |
| --------------- | ------------------------------------------------------------- | ------------------------ |
| `src/schema/`   | Zod schemas, defaults, parsing, JSON Schema export            | `src/schema/CLAUDE.md`   |
| `src/gpu/`      | Device, canvas sizing, tracked resources, memory, GPU timings | `src/gpu/CLAUDE.md`      |
| `src/renderer/` | Every render pass, meshes, camera maths, lighting, shadows    | `src/renderer/CLAUDE.md` |
| `src/physics/`  | Reusable solvers (empty)                                      | `src/physics/CLAUDE.md`  |
| `src/assets/`   | Asset loading (empty)                                         | `src/assets/CLAUDE.md`   |
| `src/engine/`   | Frame loop, timestep, sim lifecycle, orbit controls, stores   | `src/engine/CLAUDE.md`   |
| `src/sims/`     | One folder per simulation                                     | `src/sims/CLAUDE.md`     |
| `src/ui/`       | React components                                              | `src/ui/CLAUDE.md`       |
| `src/app/`      | Composition root: startup, sim registry, URL routing          | `src/app/CLAUDE.md`      |

Enforced by depcruise (don't work around them):

- Cross-layer imports go through the layer's `index.ts` (or `sims/<name>/index.ts`).
- zod only in `schema/`; React only in `ui/` and `app/`.
- No sim imports another sim; nothing imports `app/`; no cycles.

## Rules to keep

Not checked by any tool. The reasons are in
[ARCHITECTURE.md § Rules to keep](ARCHITECTURE.md#rules-to-keep).

1. Sims never open render passes. New kinds of visuals start as a renderer feature and a new
   `Renderable` variant.
2. Every GPU buffer and texture has a label and is created _and destroyed_ through `GpuApi`.
3. `Renderable`s are stable objects; object identity is the renderer's cache key.
4. `storage` instance bounds are conservative but tight.
5. Params are immutable snapshots: replace them, never mutate them.
6. Validate untrusted input (UI edits, URL) with `parse*` before it reaches the engine.

## Conventions

- SI units. Right-handed, y up; the ground is the y = 0 plane.
- Reversed-Z with an infinite far plane: depth clears to 0, the depth test is `greater`.
- Linear HDR throughout; exposure, tone mapping and sRGB happen only in the tone-map pass.
- WGSL lives next to the TypeScript that uses it and is imported with `?raw`.
- Tests cover CPU-side logic (bounds, maths, parsing, routing); vitest has no WebGPU.

## Comment style

- Public exports get a `/** ... */` doc comment, usually one line, saying what the thing is or
  guarantees. Skip it when the name says it all (`parseSceneParams`). Units go in the comment, e.g. `(m)`, `(°)`.
- Other comments explain _why_ (a constraint, a trade-off, a non-obvious invariant), never
  restate what the code does.
- Don't explain architecture in comments; link to `ARCHITECTURE.md` instead.

## Where to find more

- [ARCHITECTURE.md](ARCHITECTURE.md): layers, one frame, state flow, the sim contract, renderer.
- [README.md](README.md): setup, scripts, URL format, adding a simulation, deployment.
