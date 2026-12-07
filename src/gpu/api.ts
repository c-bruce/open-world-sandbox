import { createBufferWithData, UniformBuffer } from './buffers';
import { MemoryTracker } from './memory';
import { createShaderModule } from './shaders';

type Labelled<T> = T & { label: string };

/**
 * The single handle to the GPU: the device, tracked buffer and texture creation and destruction,
 * and checked shader compilation. Each tracked resource must have a label. Use the device directly
 * for all other objects.
 */
export interface GpuApi {
  readonly device: GPUDevice;
  readonly memory: MemoryTracker;
  createBuffer(desc: Labelled<GPUBufferDescriptor>): GPUBuffer;
  createBufferWithData(
    label: string,
    data: ArrayBufferView<ArrayBuffer>,
    usage: GPUBufferUsageFlags,
  ): GPUBuffer;
  createUniformBuffer(label: string, byteSize: number): UniformBuffer;
  createTexture(desc: Labelled<GPUTextureDescriptor>): GPUTexture;
  destroy(resource: GPUBuffer | GPUTexture): void;
  createShaderModule(label: string, code: string): Promise<GPUShaderModule>;
}

export function createGpuApi(device: GPUDevice): GpuApi {
  const memory = new MemoryTracker(device);
  return {
    device,
    memory,
    createBuffer: (desc) => memory.createBuffer(desc),
    createBufferWithData: (label, data, usage) => createBufferWithData(memory, label, data, usage),
    createUniformBuffer: (label, byteSize) => new UniformBuffer(memory, label, byteSize),
    createTexture: (desc) => memory.createTexture(desc),
    destroy: (resource) => {
      memory.destroy(resource);
    },
    createShaderModule: (label, code) => createShaderModule(device, label, code),
  };
}
