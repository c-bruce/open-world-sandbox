# Open World Sandbox

Real-time physics sims in raw WebGPU, with a React control panel on a single canvas. Each sim
runs on the GPU in a shared scene (sky, ground grid, sun shadows, HDR and AgX).

This file holds the rules for the full repository. Each layer under `src/` has a `CLAUDE.md` with
its own rules. Read it before you change that layer. The reasons for the rules are in
[ARCHITECTURE.md](ARCHITECTURE.md).

## Commands

| Command                         | Use                                                      |
| ------------------------------- | -------------------------------------------------------- |
| `npm run check`                 | Type-check, lint, format check, tests and boundary rules |
| `npm run test`                  | Vitest (`src/**/*.test.ts`)                              |
| `npm run depcruise`             | Layer boundary rules only                                |
| `npm run format`                | Prettier, including Markdown                             |
| `npm run dev` / `npm run build` | Vite dev server / production build                       |

Run `npm run check` before you say that work is complete. CI runs the same command on each PR.

## Workflow

1. **Issue:** each piece of work has a GitHub issue. Use the template in `.github/ISSUE_TEMPLATE/`.
2. **Blocked by:** when you create, split or change the scope of an issue, update its "Blocked by"
   links. Remove links that are not correct. Use `gh api graphql` with `addBlockedBy` and
   `removeBlockedBy`. Do not list blockers in the issue body.
3. **Branch:** `<initials>/<issue>-<slug>`, for example `cb/14-camera-limit-constants`.
4. **Commits:** short subject lines in the imperative ("Add CAMERA_LIMITS shared constant to
   schema").
5. **PR:** use `.github/pull_request_template.md`. Start the body with `Closes #<n>`.
6. If a change alters a rule, a layer boundary or a convention, update the related `CLAUDE.md`
   and `ARCHITECTURE.md` in the same PR.

## Layers

Each folder under `src/` is a layer with a public `index.ts`. `.dependency-cruiser.cjs` enforces
the import column.

| Layer      | Owns                                                          | May import                                                 |
| ---------- | ------------------------------------------------------------- | ---------------------------------------------------------- |
| `schema`   | Zod schemas, defaults, parsing, JSON Schema export            | Nothing in `src/`                                          |
| `gpu`      | Device, canvas sizing, tracked resources, memory, GPU timings | `schema`                                                   |
| `renderer` | All render passes, meshes, camera maths, lighting, shadows    | `gpu`, `schema`                                            |
| `physics`  | Reusable solvers (empty)                                      | `gpu`, `schema`                                            |
| `assets`   | Asset loading (empty)                                         | `schema`                                                   |
| `engine`   | Frame loop, timestep, sim lifecycle, orbit controls, stores   | `renderer`, `gpu`, `schema`                                |
| `sims`     | One folder for each sim                                       | `engine`, `physics`, `renderer`, `gpu`, `assets`, `schema` |
| `ui`       | React components                                              | `engine`, `schema`                                         |
| `app`      | Composition root: startup, sim registry, URL routing          | All layers                                                 |

depcruise also enforces these rules. Do not work around them:

- Cross-layer imports go through the `index.ts` of the layer (or `sims/<name>/index.ts`).
- Only `schema` imports zod. Only `ui` and `app` import React.
- A sim does not import a different sim. No layer imports `app`. No import cycles.

## Rules

No tool checks these rules. The reasons are in [ARCHITECTURE.md § Rules](ARCHITECTURE.md#rules).

1. Sims never open render passes. A new kind of visual starts as a renderer feature and a new
   `Renderable` variant.
2. Each GPU buffer and texture has a label. Create _and destroy_ it through `GpuApi`.
3. `Renderable`s are stable objects. The renderer uses object identity as its cache key.
4. The bounds of `storage` instances are conservative but tight.
5. Params are immutable snapshots. Replace them. Do not mutate them.
6. Validate untrusted input (UI edits, URL) with a `parse*` function before it goes to the
   engine.

## Conventions

- SI units. Right-handed axes, y up. The ground is the y = 0 plane.
- Reversed-Z with an infinite far plane: depth clears to 0 and the depth test is `greater`.
- Linear HDR everywhere. Only the tone-map pass applies exposure, tone mapping and sRGB.
- Keep WGSL next to the TypeScript that uses it. Import it with `?raw`.
- Derive a type from the type that owns it, with an import or `Pick`. Do not copy its fields.
- Tests cover CPU-side logic (bounds, maths, parsing, routing). Vitest has no WebGPU.

## Writing style

Write all documentation (`*.md`) and all code comments in ASD-STE100 (Simplified Technical
English). These rules apply:

- Write one topic in each sentence. Use a maximum of 20 words in an instruction and 25 words in a
  description.
- Use the active voice. Write instructions in the imperative ("Run", "Do not use").
- Write one instruction in each sentence. If there is a condition, put it first.
- Keep the articles ("a", "the"). Do not use contractions. Table cells and list items can be
  fragments.
- Do not use phrasal verbs ("set up", "fill in"). Do not use "-ing" words as nouns or in headings.
- Use one word for one meaning. Use the words in the table below. Technical names (WebGPU, WGSL,
  render pass) and code identifiers in backticks are approved.

| Use                     | Do not use                                                 |
| ----------------------- | ---------------------------------------------------------- |
| create                  | make, spawn, set up, spin up                               |
| destroy (GPU objects)   | free, release, tear down, dispose (except for `dispose()`) |
| remove                  | delete, drop (in prose)                                    |
| record (GPU commands)   | encode, issue                                              |
| dispatch (compute only) | run, launch (for compute work)                             |
| submit (queue)          | flush, send                                                |
| frame, substep          | tick, step (except for `step()`)                           |
| sim                     | simulation (in prose)                                      |
| for example / that is   | e.g. / i.e.                                                |
| through, with           | via                                                        |

Code comments:

- Each public export has a `/** ... */` doc comment, usually one line, that says what the export
  is or guarantees. Skip it if the name gives all the information (`parseSceneParams`).
- A doc comment is the only location for a fact about one type, field or function. Put units in
  it, for example `(m)` or `(°)`.
- Other comments tell _why_ (a constraint, a trade-off, an invariant that is not clear). They do
  not tell what the code does.
- Do not explain the architecture in a comment. Link to `ARCHITECTURE.md`.

## More information

- [ARCHITECTURE.md](ARCHITECTURE.md): layers, one frame, state flow, the sim contract, the
  renderer and the procedure to add a sim.
- [README.md](README.md): setup, scripts, URL format, browser support and deployment.
