# Architecture

This document tells how the sandbox works and why. It shows the layers, the steps in one frame,
the flow of state and the contract that each sim implements. For setup and scripts, see the
[README](README.md). For the rules, see [CLAUDE.md](CLAUDE.md) and the `CLAUDE.md` file in each
layer.

This document gives the structure and the intent. The exact signatures are in the source, with
doc comments. Follow the links. Do not copy code into this document.

## Overview

All visuals use raw WebGPU. A React panel is on top of a single canvas.

```mermaid
flowchart LR
  UI["ui/ (React)<br/>panel · overlay"]
  Engine["Engine<br/>frame loop · timestep · stores"]
  Sim["Simulation<br/>storage buffers + compute"]
  Renderer["Renderer<br/>shadow → main → tonemap"]
  GPU["GPU device<br/>GpuApi · MemoryTracker · GpuProfiler"]
  Canvas["Canvas"]

  UI -- "setApp / setScene / setSimParams" --> Engine
  Engine -. "params · metrics · status stores" .-> UI
  Engine -- "step(dt, pass)" --> Sim
  Sim -. "renderables()" .-> Engine
  Engine -- "encode(encoder, scene, renderables)" --> Renderer
  Sim -. "draws directly from sim buffers" .-> Renderer
  Engine -- "one submit per frame" --> GPU
  Renderer --> GPU
  GPU -- "present" --> Canvas
```

A solid arrow is a call. A dotted arrow is data that the receiver reads.

- **The schemas are the source of truth.** Each value that a person can change has one
  declaration in zod, with a default, a range and a label. From that declaration, the project gets
  TypeScript types, validation, defaults and a JSON Schema. The UI creates its controls from the
  JSON Schema.
- **The engine owns time.** It runs the frame loop and a fixed-timestep accumulator. It owns the
  current sim and gives its state to other layers through observable stores.
- **A sim owns its GPU state.** It creates storage buffers and records compute dispatches into a
  pass that the engine opens. It tells the renderer what to draw with `Renderable`s that point at
  those buffers. Sim state does not come back to the CPU.
- **The renderer owns all render passes.** Thus the renderer alone controls the pass order, the
  targets and the pass timings.
- **The UI does not see the GPU.** It reads engine stores and writes through validated engine
  methods. Thus React stays out of the frame loop.

## Layers

Each folder under `src/` is a layer with a public `index.ts`. An arrow means "can import". The
[layer table in CLAUDE.md](CLAUDE.md#layers) gives the owner of each layer and the other import
rules.

```mermaid
flowchart TD
  app --> ui & sims & engine & renderer & gpu & schema
  ui --> engine
  sims --> engine & physics & renderer & gpu & assets
  engine --> renderer & gpu
  renderer --> gpu
  physics --> gpu
  ui & sims & engine & renderer & physics & gpu & assets --> schema
```

[`.dependency-cruiser.cjs`](.dependency-cruiser.cjs) enforces these rules in `npm run check`. A
fixed set of layers with one entry point each keeps a change local to its layer.

To draw the real import graph between the layers, run this command:

```sh
npx depcruise src --include-only '^src' --collapse '^src/[^/]+/' --output-type mermaid
```

## Startup

[`src/app/main.tsx`](src/app/main.tsx) creates the canvas before the GPU is ready. Thus React can
mount the canvas immediately.

```mermaid
sequenceDiagram
  participant Main as main.tsx
  participant GPU as gpu/
  participant R as renderer/
  participant E as engine/
  participant UI as ui/

  Main->>UI: render App (engine = null), mounts canvas
  Main->>GPU: initGpu(canvas)
  GPU-->>Main: GpuContext (or WebGpuUnsupportedError)
  Main->>GPU: createGpuApi, GpuProfiler, observeCanvasSize
  Main->>R: await Renderer.create()
  R-->>Main: features created and sized, then resize()
  Main->>E: new Engine({ registry, initial: parseRoute(hash) })
  E->>E: loadSim() (async)
  Main->>E: syncRoute(engine), engine.start()
  Main->>UI: render App (engine)
```

If a step before the last step fails, the app shows a fatal screen. A lost device later also
shows the fatal screen. The first frames can start before the sim loads. These frames draw only
the sky and the grid.

## One frame

`Engine.frame()` in [`src/engine/engine.ts`](src/engine/engine.ts) records all GPU work into one
command encoder and submits it one time.

```mermaid
flowchart LR
  subgraph CPU["CPU"]
    direction TB
    A["read params snapshot<br/>sim.setParams if changed"] --> B["timestep.advance → StepPlan"]
    B --> C["profiler.beginFrame<br/>createCommandEncoder"]
  end
  subgraph Encoder["GPU command encoder"]
    direction TB
    S["compute: sim<br/>sim.step(dt, pass) × substeps"] --> SH["render: shadow"]
    SH --> M["render: main (HDR)"]
    M --> T["render: tonemap → canvas"]
  end
  C --> S
  T --> D["submit · profiler.afterSubmit<br/>metrics (published at a fixed rate)"]
```

When a sim is loaded, the engine opens the `sim` compute pass in each frame, also when no steps
are necessary. Thus the pass timing in the overlay has no gaps. [`GpuProfiler`](src/gpu/profiler.ts)
gives each pass a timestamp pair. On a tile-based GPU, a pass can begin before the previous pass
ends. Thus each pass counts from the later of its begin and the end of the previous pass, in
record order. The total is the sum of the passes, so idle gaps between passes do not count.

### Timestep

[`FixedTimestep`](src/engine/timestep.ts) makes the sim speed independent of the frame rate:

1. The engine limits the real frame time to 0.25 s, multiplies it by `timeScale` and adds it to
   an accumulator.
2. The engine removes whole `fixedTimestep`s (default 1/60 s) from the accumulator, a maximum of 8
   in each frame. It discards the time that remains above that limit.
3. The engine divides each fixed step into `substeps` (default 4). Thus it calls
   `sim.step(fixedTimestep / substeps)` `fixedSteps × substeps` times.

If the frame times are not equal, the number of steps changes, but the sim time stays correct:

| Frame | Real time | Accumulator after | Fixed steps | `sim.step` calls |
| ----- | --------- | ----------------- | ----------- | ---------------- |
| 1     | 16 ms     | 16 ms             | 0           | 0                |
| 2     | 19 ms     | 1.7 ms            | 2           | 8                |
| 3     | 15 ms     | 0 ms              | 1           | 4                |

When the sim is paused, no steps occur and the engine clears the accumulator. The exception is
`stepOnce()`, which runs one fixed step in the next frame.

## State and data flow

All the state that a person can change is one immutable object, `ParamsState = { app, scene, sim }`,
in `engine.params`. A writer replaces the object. The engine and React find changes by
reference, which is fast and needs no deep comparison.

The camera is view state, not a param. It is in a different store, `engine.camera`. Orbit controls
replace it on each pointer move. Thus a drag does not notify the subscribers of `engine.params`.

```mermaid
flowchart LR
  Form["SidePanel / SchemaForm edit"] --> Parse["parse*Params<br/>(invalid → ignored)"]
  Parse --> Store[("engine.params")]
  Orbit["orbit controls<br/>(clamped camera)"] --> Camera[("engine.camera")]
  Hash["URL hashchange"] --> Store
  Store --> React["React re-render<br/>useSyncExternalStore"]
  Store --> URL["URL update<br/>(debounced 250 ms)"]
  Store --> Frame["next frame:<br/>sim.setParams · timestep · renderer"]
  Camera --> Frame
```

- The callers validate the values, and the engine methods trust them. Thus the validation occurs
  in one location, at the boundary.
- Only the frame reads `engine.camera`. Thus a drag causes no React work and no URL update.
- `engine.status` holds `{ id, loading, error }` for the current sim load.
- `engine.metrics` publishes at a low fixed rate. Thus the overlay renders again approximately four
  times each second, not in each frame.
- The sparkline reads `engine.frameHistory` from its own `requestAnimationFrame`, not through
  React.
- The URL holds only the sim. See [`routing.ts`](src/app/routing.ts) for the format. The scene and
  the camera are not in the URL, so a shared link shows the same sim with the default view.

## Sims

### The contract

[`Simulation<P>`](src/engine/simulation.ts) is the interface that each sim implements. The sim
gets a [`SimContext`](src/engine/simulation.ts) with the device, the tracked
[`GpuApi`](src/gpu/api.ts) and the shared meshes.

| Method              | When the engine calls it                                                         |
| ------------------- | -------------------------------------------------------------------------------- |
| `init(ctx, params)` | One time for each load                                                           |
| `setParams(params)` | At the start of the frame after the params change                                |
| `reset()`           | When a person pushes the reset button                                            |
| `step(dt, pass)`    | One time for each substep, in the open `sim` compute pass of the engine          |
| `renderables()`     | In each frame, after the steps                                                   |
| `sceneOverrides()`  | Optional. One time after `init`. The engine merges the result over the defaults. |
| `cameraOverrides()` | Optional. One time after `init`. The engine merges the result over the defaults. |
| `dispose()`         | When the sim unloads                                                             |

The engine owns the command encoder and the submit. Thus all the work of one frame, sim and
render, goes to the GPU in one submit.

### Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Loading: loadSim (dispose old, token++)
  Loading --> Running: init resolved, apply sceneOverrides and cameraOverrides
  Loading --> Error: init threw (dispose, status.error)
  Loading --> Discarded: a newer load started (dispose)
  Running --> Running: setParams (next frame), reset()
  Running --> Loading: setSim, setApp with a new sim, reloadSim
  Error --> Loading: setSim, setApp with a new sim, reloadSim
```

A load token makes loads that overlap safe: only the most recent load can become the running sim.
A sim load also resets the scene and the camera to their defaults plus the overrides of that sim.
Thus changes to the sun, the sky and the view do not stay after a change of sim. `reset()` does
not change the camera.

### Renderables

A [`Renderable`](src/renderer/types.ts) tells _what_ to draw: a mesh, a lit material, the source
of the instance transforms, and the shadow flags. The renderer decides _how_ to draw it, and in
which passes.

- **`static` instances** are CPU matrices. The renderer uploads them one time.
- **`storage` instances** point at a buffer that the sim owns. The vertex shader reads this buffer
  directly. Thus the renderer draws the sim output with no copy. The shadow map fits around the
  world `bounds` of these instances.

### Worked example: `bouncing-ball`

[`src/sims/bouncing-ball/`](src/sims/bouncing-ball/) drops one ball that bounces until it stops.
It uses all parts of the contract.

```mermaid
flowchart LR
  Reset["reset()<br/>writeBuffer initial state"] --> PR
  Reset --> Vel
  SetParams["setParams()<br/>uniforms + project dispatch"] --> Uni

  subgraph Buffers["GPU buffers"]
    PR["posRadius<br/>xyz centre, w radius"]
    Vel["velocity"]
    Uni["uniforms<br/>g, e, drag, dt, r, count"]
  end

  Step["step kernel<br/>× substeps per frame"]
  PR <--> Step
  Vel <--> Step
  Uni --> Step

  PR --> Shadow["vs_shadow_pos_radius → shadow map"]
  PR --> Main["vs_pos_radius → HDR target"]
```

- The `step` kernel uses semi-implicit Euler with exact linear drag. Below a rest threshold, an
  impact stops the ball. Thus a ball at rest does not jitter.
- `setParams` also submits a small `project` dispatch. This dispatch applies the radius and the
  ground constraint again, so that edits show while the sim is paused. This is the only location
  where a sim submits its own work.
- `init` creates one `Renderable` for the life of the sim. `setParams` updates its `bounds` in
  place.

### Add a sim

Do these steps in this sequence. A new sim gets the control panel, URL routing and metrics with
no UI code.

1. **Schema:** add `src/schema/sims/<name>.ts`. Follow the field rules in
   [`src/schema/CLAUDE.md`](src/schema/CLAUDE.md). Register the schema in
   `src/schema/sims/index.ts`. This adds the `SimId`.
2. **Sim:** add `src/sims/<name>/`, with a class that implements `Simulation` from `src/engine`.
   Follow the rules in [`src/sims/CLAUDE.md`](src/sims/CLAUDE.md) and
   [CLAUDE.md § Rules](CLAUDE.md#rules). Export a factory from `src/sims/<name>/index.ts`.
3. **Registry:** add one line to `src/app/registry.ts`. TypeScript shows an error until you add
   it.
4. **New visuals:** if the sim needs a new kind of visual (water, particles, debug lines), first
   add a feature or a material to `src/renderer/` ([rule 1](CLAUDE.md#rules)).
5. **Tests:** add unit tests for the CPU-side maths, for example the bounds, in
   `src/sims/<name>/<name>.test.ts`.

## Renderer

The [`Renderer`](src/renderer/renderer.ts) owns all render passes. The features under
[`src/renderer/features/`](src/renderer/features/) record the draws into these passes.

```mermaid
flowchart LR
  R["Renderables"] --> SP["shadow pass<br/>casters, depth only"]
  SP --> SM[("shadow map<br/>2048² depth32float")]
  R --> MP["main pass<br/>1. meshes (lit)<br/>2. grid (ray-cast y = 0)<br/>3. sky"]
  SM -- "sampled (PCF)" --> MP
  MP --> HDR[("HDR rgba16float")]
  HDR --> TM["tonemap pass<br/>exposure · AgX · sRGB"]
  TM --> C[("canvas")]
  U[("frame uniforms")] -.-> SP & MP & TM
```

### Features

A feature owns the pipelines and the GPU resources for one kind of visual. Shadow, mesh, grid,
sky and tone map are features. The types are in
[`feature.ts`](src/renderer/features/feature.ts). The rules for a feature are in
[`src/renderer/CLAUDE.md`](src/renderer/CLAUDE.md).

- **Async creation:** pipeline compilation is async, and a constructor cannot be async. Thus each
  feature has a `static create(ctx)` that returns a promise. All features get the same
  `FeatureContext`, so the renderer creates them in parallel in one `Promise.all`.
- **Passes:** the renderer opens all passes. Thus the pass order, the attachments and the
  timestamps are in one location. A feature that owns a render target, for example the shadow
  map, gives its view to the renderer.
- **No framework:** the renderer calls each feature by name, in a fixed order. There is no feature
  list and no frame graph. With a small number of features, the explicit order is easier to read.

| Method                      | When the renderer calls it                                                                                                             |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `create(ctx)`               | One time, at startup                                                                                                                   |
| `resize(targets)`           | Optional. One time after `create`, then each time the canvas size changes                                                              |
| `prepare(...)`              | Optional. In each frame, before the renderer writes the frame uniforms and before a pass opens. It can return data for other features. |
| `drawShadow`, `drawMain`, … | In each frame, in the pass that gives the method its name                                                                              |
| `destroy()`                 | At shutdown                                                                                                                            |

### Conventions: reasons

The conventions are in [CLAUDE.md § Conventions](CLAUDE.md#conventions).

- **Reversed-Z:** far grid lines do not have z-fighting. The shadow map uses the same convention.
- **Linear HDR:** lighting is correct only in linear space. A single tone-map pass applies
  exposure, AgX and sRGB one time.

### Lighting

- **Sky:** the analytic Preetham model ([`atmosphere.wgsl`](src/renderer/atmosphere.wgsl)). The
  renderer draws it last, only where no other draw wrote depth.
- **Sun and ambient:** a CPU copy of the sky model ([`atmosphere.ts`](src/renderer/atmosphere.ts))
  runs one time in each frame. It calculates the sun transmittance and a cosine-weighted sky
  ambient for the frame uniforms.
- **Shadows:** one directional shadow map. Its light projection fits around the union of the
  caster bounds, plus a minimum area around the origin. A 16-tap Poisson PCF filter smooths the
  edges.
- **Grid:** a fullscreen ray cast onto y = 0. It writes real depth and receives shadows.

### Shared GPU interfaces

- **Frame uniforms:** one buffer at `@group(0) @binding(0)` in all pipelines. Its layout is the
  `Frame` struct in [`frame.wgsl`](src/renderer/frame.wgsl).
- **Bind groups:** group 0 is for each frame (uniforms, plus the shadow map and the sampler in the
  main pass). Group 1 and higher belong to the feature. For meshes, group 1 is for each
  renderable (instance buffer and material).
- **Shader composition:** WGSL has no include preprocessor.
  [`shader-chunks.ts`](src/renderer/shader-chunks.ts) adds the shared chunks (frame, atmosphere,
  lighting, fullscreen) in front of the shader of a feature.

## Rules

This section gives the reason for each rule in [CLAUDE.md § Rules](CLAUDE.md#rules).

1. **Sims and render passes:** the renderer controls the pass order, the shadow map and the HDR
   target. A pass that a sim opens does not get shadows, tone mapping or pass timings.
2. **Labels and `GpuApi`:** the memory value in the overlay, and the leak checks across sim
   reloads, use the tracked resources.
3. **Stable `Renderable`s:** the renderer caches GPU resources for each `Renderable` object. It
   destroys an entry when the object is not in the list. A new object in each frame causes new
   GPU resources in each frame.
4. **Tight `storage` bounds:** bounds that are too small cut shadows. Bounds that are too large
   decrease the shadow-map resolution.
5. **Immutable params:** the engine and React find changes by reference. A mutation does not
   change the reference, so nothing updates.
6. **Validation with `parse*`:** the engine methods trust their input. Thus validation occurs one
   time, at the boundary.
