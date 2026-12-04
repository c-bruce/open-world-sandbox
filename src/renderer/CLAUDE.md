# renderer/

All render passes (shadow → main HDR → tone map) and the features that draw into them. Also the
shared meshes, camera maths, the frame uniforms, and the sky, lighting and shadow shaders. The
repository rules are in the [root CLAUDE.md](../../CLAUDE.md).

## Rules

- The renderer opens and ends all passes. A feature records into the pass that it gets. It does
  not begin or end a pass.
- Each feature is a class that implements `RenderFeature` (`features/feature.ts`), with a private
  constructor and `static async create(ctx: FeatureContext)`.
- A feature can have `resize(targets)`. The renderer owns the HDR and depth targets. Create the
  resources that come from these targets again in `resize`.
- `destroy()` destroys all buffers and textures that the feature created, through `GpuApi`.
  Pipelines, layouts, samplers and bind groups have no `destroy`.
- Give each draw method the name of its pass (`drawShadow`, `drawMain`, `drawTonemap`). Make
  `RenderStats` its last argument, and count its own draws.
- Put per-frame CPU work in a `prepare(...)` that is specific to the feature.
- To add a feature, create it in `Renderer.create` and call it by name from `resize`, `encode` and
  `destroy`.
- Put the group-0 layouts that more than one feature uses in `layouts.ts`. Put a layout that only
  one feature uses in that feature.
- Add new visuals for sims as a feature and a new `Renderable` variant in `types.ts`.

## Pitfalls

- WGSL has no includes. `shader-chunks.ts` adds the shared chunks in front of the shader of a
  feature. Thus a feature shader cannot declare a name that a chunk declares.

## See also

- [ARCHITECTURE.md § Renderer](../../ARCHITECTURE.md#renderer), with the table of feature methods
- [ARCHITECTURE.md § Renderables](../../ARCHITECTURE.md#renderables)
