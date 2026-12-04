# gpu/

Device setup and device loss, canvas sizing, labelled resources through `GpuApi`, memory tracking
(`MemoryTracker`) and GPU pass timings (`GpuProfiler`). The repository rules are in the
[root CLAUDE.md](../../CLAUDE.md).

## Rules

- Keep this layer generic. It has no information about passes, meshes, sims or the scene.
- Do not make a frame wait for a GPU readback.
- Code must work when the `timestamp-query` feature is not available.

## See also

- [ARCHITECTURE.md § One frame](../../ARCHITECTURE.md#one-frame)
