# assets/

Asset loading (empty at this time). The repository rules are in the
[root CLAUDE.md](../../CLAUDE.md).

## Rules

- Do not import `gpu`. A loader returns CPU-side data, and the consumer uploads it through
  `GpuApi`.
