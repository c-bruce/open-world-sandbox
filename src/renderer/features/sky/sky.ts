import { DEPTH_FORMAT, HDR_FORMAT } from '../../layouts';
import { wgsl } from '../../shader-chunks';
import type { RenderStats } from '../../types';
import type { FeatureContext, RenderFeature } from '../feature';
import skyWgsl from './sky.wgsl?raw';

/** Preetham sky + sun disc; drawn last at the far plane so covered pixels are skipped. */
export class SkyFeature implements RenderFeature {
  private readonly pipeline: GPURenderPipeline;

  private constructor(pipeline: GPURenderPipeline) {
    this.pipeline = pipeline;
  }

  static async create({ api, layouts }: FeatureContext): Promise<SkyFeature> {
    const module = await api.createShaderModule(
      'sky',
      wgsl.frame + wgsl.atmosphere + wgsl.fullscreen + skyWgsl,
    );
    const pipeline = await api.createRenderPipeline({
      label: 'sky',
      layout: api.device.createPipelineLayout({
        label: 'sky-layout',
        bindGroupLayouts: [layouts.frame],
      }),
      vertex: { module, entryPoint: 'vs_fullscreen' },
      fragment: { module, entryPoint: 'fs_sky', targets: [{ format: HDR_FORMAT }] },
      depthStencil: { format: DEPTH_FORMAT, depthCompare: 'equal', depthWriteEnabled: false },
    });
    return new SkyFeature(pipeline);
  }

  /** Expects the frame bind group at group 0; draw after everything that writes depth. */
  drawMain(pass: GPURenderPassEncoder, stats: RenderStats): void {
    pass.setPipeline(this.pipeline);
    pass.draw(3);
    stats.drawCalls++;
    stats.triangles++;
  }

  /** Nothing to free: pipelines have no `destroy` in WebGPU. */
  destroy(): void {}
}
