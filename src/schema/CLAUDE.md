# schema/

Zod schemas for all values that a person can change (app, scene, one schema for each sim) and for
the camera, their defaults, parsing and JSON Schema export. The repository rules are in the
[root CLAUDE.md](../../CLAUDE.md).

## Rules

- Other layers import only `schema/index.ts`, not `app.ts`, `camera.ts`, `scene.ts` or `sims/`
  (enforced by depcruise). Export types and functions without zod from `index.ts`. Do not export
  zod.
- Give each field a `.default()`, a range if it is a number, and `.meta({ label, step })`. The UI
  creates its controls from these values.
- Put the units in the label, for example `'Cell size (m)'`.
- Use `.prefault({})` on nested groups. Thus a partial input gets the defaults.
- If other layers must agree with the schema on a constant (for example `CAMERA_LIMITS`), put the
  constant here and create the schema from it.

## See also

- [ARCHITECTURE.md § State and data flow](../../ARCHITECTURE.md#state-and-data-flow)
- [ARCHITECTURE.md § Add a sim](../../ARCHITECTURE.md#add-a-sim)
