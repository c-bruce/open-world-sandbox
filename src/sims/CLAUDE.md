# sims/

One folder for each sim, `sims/<name>/`. Each folder implements `Simulation` from `engine` and
exports a factory from its `index.ts`. The repository rules are in the
[root CLAUDE.md](../../CLAUDE.md). Rules 1 to 4 apply to each sim.

## Rules

- Do not touch the canvas.
- Create the `Renderable`s one time, in `init`. Mutate them in place.
- Update the `bounds` of `storage` renderables in `setParams`.

## Pitfalls

- `queue.writeBuffer` writes before the full submit. Thus all substeps in a frame see the same
  uniforms. Keep values that change in each substep on the GPU.
- While the sim is paused, an edit shows only if `setParams` applies it. See the `project`
  dispatch in `bouncing-ball`. It is the only approved submit from a sim.

## See also

- [ARCHITECTURE.md § Sims](../../ARCHITECTURE.md#sims), with the `bouncing-ball` example and the
  procedure to add a sim
