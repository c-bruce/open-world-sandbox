# sims/

## Owns

One folder per simulation, `sims/<name>/`, each implementing `Simulation` from `engine` and
exposing a factory from its own `index.ts`.

## May import

`engine`, `physics`, `renderer`, `gpu`, `assets`, `schema` (enforced by depcruise). Never another
sim (enforced).

## Rules

- Never open a render pass or touch the canvas. Need a new kind of visual? Add a renderer feature
  and `Renderable` variant first.
- `step(dt, pass)` only records dispatches into the given pass: never end it or submit.
- Create every buffer and texture through `ctx.gpu` with a label; `dispose()` destroys all of
  them through `ctx.gpu.destroy`.
- Create `Renderable`s once in `init` and return the same objects every frame; mutate in place.
- `storage` renderables need conservative but tight world `bounds`; update them in `setParams`.
- Put WGSL next to the TypeScript that uses it and import it with `?raw`.
- Unit-test the CPU-side maths (e.g. bounds) in `<name>.test.ts`.

## Pitfalls

- `queue.writeBuffer` lands before the whole submit, so every substep in a frame sees the same
  uniforms. Per-substep values must live on the GPU.
- Storage instance buffers are `array<vec4f>`: xyz centre, w scale.
- `ctx.meshes` belongs to the renderer: reference the shared meshes, never destroy them.
- `LitMaterial.color` is linear RGB, not sRGB.
- Edits while paused don't show unless `setParams` re-applies them (see `bouncing-ball`'s
  `project` dispatch, the one sanctioned sim-side submit).

## See also

- [ARCHITECTURE.md § Simulations](../../ARCHITECTURE.md#simulations), including the worked
  `bouncing-ball` example
- [README.md § Adding a simulation](../../README.md#adding-a-simulation)
