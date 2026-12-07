import { alignTo } from './bytes';
import type { MemoryTracker } from './memory';

/** Create a tracked buffer and upload `data`. Adds COPY_DST and pads the size to 4 bytes. */
export function createBufferWithData(
  memory: MemoryTracker,
  label: string,
  data: ArrayBufferView<ArrayBuffer>,
  usage: GPUBufferUsageFlags,
): GPUBuffer {
  const buffer = memory.createBuffer({
    label,
    size: alignTo(data.byteLength, 4),
    usage: usage | GPUBufferUsage.COPY_DST,
  });
  memory.device.queue.writeBuffer(buffer, 0, data);
  return buffer;
}

/** CPU-side copy of a uniform buffer. Write through `f32` or `u32`, then call `upload()`. */
export class UniformBuffer {
  readonly buffer: GPUBuffer;
  readonly f32: Float32Array<ArrayBuffer>;
  readonly u32: Uint32Array<ArrayBuffer>;
  private readonly memory: MemoryTracker;

  constructor(memory: MemoryTracker, label: string, byteSize: number) {
    this.memory = memory;
    const size = alignTo(byteSize, 16);
    const data = new ArrayBuffer(size);
    this.f32 = new Float32Array(data);
    this.u32 = new Uint32Array(data);
    this.buffer = memory.createBuffer({
      label,
      size,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  }

  upload(): void {
    this.memory.device.queue.writeBuffer(this.buffer, 0, this.f32);
  }

  destroy(): void {
    this.memory.destroy(this.buffer);
  }
}
