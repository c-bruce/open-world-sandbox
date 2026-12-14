# ui/

React components: the side panel, the controls from the schema, the transport buttons, the
performance overlay and the fatal screen. The repository rules are in the
[root CLAUDE.md](../../CLAUDE.md).

## Rules

- Do not import the GPU or the renderer.
- Read engine state through `useStore` (`useSyncExternalStore`). Do not poll it or copy it.
- Write through engine methods. Ignore edits that are not valid.
- `SchemaForm` creates the controls from the JSON Schema. Do not write controls by hand for a sim
  or a param.
- Keep React out of the frame loop. Per-frame visuals (the sparkline) read `frameHistory` from
  their own `requestAnimationFrame`.

## Pitfalls

- `engine.camera` changes on each pointer move. Do not subscribe to it in a component that is
  always on screen.
- Metrics publish four times each second. Do not subscribe to them for per-frame data.

## See also

- [ARCHITECTURE.md § State and data flow](../../ARCHITECTURE.md#state-and-data-flow)
