# engine/

The frame loop, the fixed timestep, the sim lifecycle, orbit controls, the stores that the UI
reads and the frame metrics. The `Simulation` contract is in `simulation.ts`. The repository rules
are in the [root CLAUDE.md](../../CLAUDE.md).

## Rules

- Use one command encoder and one submit in each frame. The engine opens the `sim` compute pass
  and gives it to `sim.step`. The renderer records all render passes.
- Engine methods do not validate their input. The callers validate it first.
- A store notifies its subscribers only when it gets a new reference (`Object.is`).
- Keep the camera in `engine.camera`, not in `engine.params`. Orbit input must not notify params
  subscribers.
- Only the most recent sim load can become the running sim (load token). Dispose all other loads.
- Do not import React. The stores have the `useSyncExternalStore` shape without React.
- Do not publish metrics in each frame.
- If you change the `Simulation` contract, update all sims and the contract table in
  [ARCHITECTURE.md](../../ARCHITECTURE.md#the-contract).

## See also

- [ARCHITECTURE.md § One frame](../../ARCHITECTURE.md#one-frame)
- [ARCHITECTURE.md § Sims](../../ARCHITECTURE.md#sims)
