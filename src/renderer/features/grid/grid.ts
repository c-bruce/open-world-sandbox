import { DEPTH_FORMAT, HDR_FORMAT } from '../../layouts';
import { wgsl } from '../../shader-chunks';
import type { RenderStats } from '../../types';
import type { FeatureContext, RenderFeature } from '../feature';
import gridWgsl from './grid.wgsl?raw';

/** Infinite ground plane at y = 0, ray-cast per pixel; writes real depth and receives shadows. */
export class GridFeature implements RenderFeature {
  private readonly pipeline: GPURenderPipeline;

  private constructor(pipeline: GPURenderPipeline) {
    this.pipeline = pipeline;
  }

  static async create({ api, layouts }: FeatureContext): Promise<GridFeature> {
    const module = await api.createShaderModule(
      'grid',
      wgsl.frame + wgsl.lighting + wgsl.fullscreen + gridWgsl,
    );
    const pipeline = await api.createRenderPipeline({
      label: 'grid',
      layout: api.device.createPipelineLayout({
        label: 'grid-layout',
        bindGroupLayouts: [layouts.frame],
      }),
      vertex: { module, entryPoint: 'vs_fullscreen' },
      fragment: { module, entryPoint: 'fs_grid', targets: [{ format: HDR_FORMAT }] },
      depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
    });
    return new GridFeature(pipeline);
  }

  /** Expects the frame bind group at group 0. */
  drawMain(pass: GPURenderPassEncoder, stats: RenderStats): void {
    pass.setPipeline(this.pipeline);
    pass.draw(3);
    stats.drawCalls++;
    stats.triangles++;
  }

  /** Nothing to free: pipelines have no `destroy` in WebGPU. */
  destroy(): void {}
}
