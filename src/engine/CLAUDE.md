# engine/

## Owns

The frame loop, the fixed timestep, sim lifecycle (load, reset, dispose), orbit controls, the
stores the UI reads (`params`, `metrics`, `status`) and frame metrics. Also defines the
`Simulation` contract in `simulation.ts`.

## May import

`renderer`, `gpu`, `schema` (enforced by depcruise).

## Rules

- One command encoder and one submit per frame. The engine opens the `sim` compute pass and hands
  it to `sim.step`; the renderer encodes every render pass.
- Engine methods take already-valid values. Callers parse with `schema`'s `parse*` first.
- `ParamsState` is replaced, never mutated. Stores notify only on a new reference (`Object.is`).
- Only the most recent sim load may become the running sim (load token); dispose anything else.
- Keep React out: stores follow the `useSyncExternalStore` shape but import nothing from React.
- Changing the `Simulation` contract means updating every sim and ARCHITECTURE.md's contract table.

## Pitfalls

- Metrics are aggregated and published every 250 ms; don't publish per frame.
- `frameHistory` is a plain ring buffer, not a store.
- When paused, the accumulator is cleared; `stepOnce()` runs exactly one fixed step.

## See also

- [ARCHITECTURE.md § One frame](../../ARCHITECTURE.md#one-frame)
- [ARCHITECTURE.md § Simulations](../../ARCHITECTURE.md#simulations)
