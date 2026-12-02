# gpu/

## Owns

Device setup and loss handling, canvas sizing, labelled resource creation through `GpuApi`,
memory tracking (`MemoryTracker`) and GPU pass timings (`GpuProfiler`).

## May import

`schema` (enforced by depcruise).

## Rules

- Every buffer and texture is created and destroyed through `GpuApi` (or `MemoryTracker`), and
  carries a `label`. The overlay's memory figure and leak checks depend on it.
- Keep this layer generic: no knowledge of passes, meshes, sims or the scene.
- Never block a frame on GPU readback; timings come back through a ring of buffers and lag by a
  frame or two.

## Pitfalls

- `createBufferWithData` adds `COPY_DST` and pads the size to 4 bytes.
- `device.lost` with reason `'destroyed'` is our own teardown; anything else is fatal.
- Pass timings need `timestamp-query`; code must work when it's unavailable.

## See also

- [ARCHITECTURE.md § One frame](../../ARCHITECTURE.md#one-frame)
