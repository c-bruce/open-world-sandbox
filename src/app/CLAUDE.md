# app/

The composition root: startup (`main.tsx`), the sim registry (`registry.ts`) and URL routing
(`routing.ts`). The repository rules are in the [root CLAUDE.md](../../CLAUDE.md).

## Rules

- Keep this layer to wiring only. If logic can be in a different layer, put it there.
- If a step fails before the engine starts, show the fatal screen.

## See also

- [ARCHITECTURE.md § Startup](../../ARCHITECTURE.md#startup)
- [ARCHITECTURE.md § Add a sim](../../ARCHITECTURE.md#add-a-sim)
