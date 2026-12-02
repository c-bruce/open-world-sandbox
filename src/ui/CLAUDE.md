# ui/

## Owns

React components: the side panel, schema-driven controls, transport buttons, the performance
overlay and the fatal screen.

## May import

`engine`, `schema` (enforced by depcruise). Never the GPU or renderer.

## Rules

- Read engine state through `useStore` (`useSyncExternalStore`), never by polling or copying.
- Write through engine methods, after validating with `schema`'s `parse*`; invalid edits are
  ignored.
- Controls are generated from the JSON Schema (`SchemaForm`). A new sim or param needs no UI
  code; don't hand-write controls for one.
- Keep React out of the frame loop: per-frame visuals (the sparkline) read `frameHistory` from
  their own `requestAnimationFrame`.

## Pitfalls

- Metrics publish four times a second; don't subscribe anything that needs per-frame data.

## See also

- [ARCHITECTURE.md § State and data flow](../../ARCHITECTURE.md#state-and-data-flow)
