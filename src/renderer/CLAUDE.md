# renderer/

## Owns

Every render pass (shadow → main HDR → tone map), the features that draw into them, shared
meshes, camera maths, the frame uniforms, sky, lighting and shadow shaders.

## May import

`gpu`, `schema` (enforced by depcruise).

## Rules

- The renderer opens and ends every pass. Features record into the pass they're given and never
  begin or end one.
- Each feature is a class implementing `RenderFeature` (`features/feature.ts`): private
  constructor, `static async create(ctx: FeatureContext)`, optional `resize(targets)`, and
  `destroy()` that frees every buffer and texture it created through `GpuApi`.
- Draw methods are named after their pass (`drawShadow`, `drawMain`, `drawTonemap`) and take
  `RenderStats` last, counting their own draws. Per-frame CPU work goes in a feature-specific
  `prepare(...)`.
- No feature list or frame graph. A new feature is created in `Renderer.create` and called by
  name from `resize`, `encode` and `destroy`.
- Group 0 is per-frame and its shared layouts live in `layouts.ts`. Group 1 and above belong to
  the feature; a layout only one feature uses lives in that feature.
- Reversed-Z with an infinite far plane: clear depth to 0, test `greater`, in the shadow map too.
- Light in linear `rgba16float`. Exposure, AgX and sRGB encoding happen only in the tone map.
- New visuals for sims arrive as a feature plus a new `Renderable` variant in `types.ts`.

## Pitfalls

- The `Frame` struct in `frame.wgsl` and `writeFrameUniforms` in `frame.ts` must agree on the
  layout. Change them together.
- `SKY_SCALE` is duplicated in `atmosphere.ts` and `atmosphere.wgsl`; keep them equal.
- WGSL has no includes: shared chunks are prepended via `shader-chunks.ts`, so a feature's shader
  can't redeclare anything a chunk defines.
- GPU resources are cached per `Renderable` object and freed when it disappears from the list. A
  new object each frame means a rebuild each frame.
- `LitMaterial.color` is linear RGB, not sRGB.

## See also

- [ARCHITECTURE.md § Renderer](../../ARCHITECTURE.md#renderer), including the feature lifecycle
  table
- [ARCHITECTURE.md § What a sim gives the renderer](../../ARCHITECTURE.md#what-a-sim-gives-the-renderer)
