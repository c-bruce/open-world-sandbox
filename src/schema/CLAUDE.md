# schema/

## Owns

Zod schemas for every tweakable value (app, scene, one per sim), their defaults, parsing and
JSON Schema export. Schemas are the single source of truth for types, validation, defaults and
the UI's controls.

## May import

Nothing in `src/` (enforced by depcruise). This is the only layer that imports zod.

## Rules

- Other layers import only `schema/index.ts`, never `app.ts`, `scene.ts` or `sims/` directly
  (enforced by depcruise). Export zod-free types and functions from `index.ts`; never zod itself.
- Every field has a `.default()`, a range where it's numeric, and `.meta({ label, step })`: the UI
  builds its controls from these. Labels include units, e.g. `'Cell size (m)'`.
- Nested groups use `.prefault({})` so a partial input still fills in defaults.
- A new sim's schema goes in `sims/<name>.ts` and is registered in `sims/index.ts`; that adds the
  `SimId`, and TypeScript then requires a factory in `app/registry.ts`.
- Constants that other layers need to agree with the schema (e.g. `CAMERA_LIMITS`) live here and
  the schema is built from them.

## See also

- [ARCHITECTURE.md § State and data flow](../../ARCHITECTURE.md#state-and-data-flow)
- [README.md § Adding a simulation](../../README.md#adding-a-simulation)
