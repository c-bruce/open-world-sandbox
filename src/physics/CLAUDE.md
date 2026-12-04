# physics/

Reusable solvers that more than one sim uses (empty at this time). The repository rules are in
the [root CLAUDE.md](../../CLAUDE.md).

## Rules

- Keep a solver that one sim uses in the folder of that sim. Move it here when a second sim needs
  it.
- A solver records compute work into a pass that it gets. It does not open a pass or submit.
- A solver does not draw. The `Renderable` of the sim tells what to draw.
