# app/

## Owns

The composition root: startup (`main.tsx`), the sim registry (`registry.ts`) and URL routing
(`routing.ts`).

## May import

Anything. Nothing imports `app/` (enforced by depcruise).

## Rules

- Keep it wiring only: logic that could live in a layer belongs there.
- Adding a sim: one line in `registry.ts`. TypeScript errors until every `SimId` has a factory.
- The URL holds only the sim id, the perf flag and sim params that differ from their defaults.
  Scene and camera stay out. Invalid URL input falls back to defaults.
- Anything that fails before the engine starts shows the fatal screen.

## See also

- [ARCHITECTURE.md § Startup](../../ARCHITECTURE.md#startup)
- [README.md § Sharing a simulation](../../README.md#sharing-a-simulation)
