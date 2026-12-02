import { FRAME_UNIFORM_BYTES } from '../../frame';
import { wgsl } from '../../shader-chunks';
import type { RenderStats } from '../../types';
import type { FeatureContext, FrameTargets, RenderFeature } from '../feature';
import tonemapWgsl from './tonemap.wgsl?raw';

/** Final pass: exposure, AgX, sRGB encode from the HDR target to the canvas. */
export class TonemapFeature implements RenderFeature {
  private readonly device: GPUDevice;
  private readonly frameUniforms: GPUBuffer;
  private readonly pipeline: GPURenderPipeline;
  private readonly layout: GPUBindGroupLayout;
  /** Reads the HDR target, so it is rebuilt on every `resize`. */
  private bindGroup: GPUBindGroup | null = null;

  private constructor(
    { api, frameUniforms }: FeatureContext,
    pipeline: GPURenderPipeline,
    layout: GPUBindGroupLayout,
  ) {
    this.device = api.device;
    this.frameUniforms = frameUniforms;
    this.pipeline = pipeline;
    this.layout = layout;
  }

  static async create(ctx: FeatureContext): Promise<TonemapFeature> {
    const { api, canvasFormat } = ctx;
    const layout = api.device.createBindGroupLayout({
      label: 'tonemap-bind-group-layout',
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: 'uniform', minBindingSize: FRAME_UNIFORM_BYTES },
        },
        {
          binding: 1,
          visibility: GPUShaderStage.FRAGMENT,
          texture: { sampleType: 'unfilterable-float' },
        },
      ],
    });
    const module = await api.createShaderModule(
      'tonemap',
      wgsl.frame + wgsl.fullscreen + tonemapWgsl,
    );
    const pipeline = await api.createRenderPipeline({
      label: 'tonemap',
      layout: api.device.createPipelineLayout({
        label: 'tonemap-layout',
        bindGroupLayouts: [layout],
      }),
      vertex: { module, entryPoint: 'vs_fullscreen' },
      fragment: {
        module,
        entryPoint: 'fs_tonemap',
        targets: [{ format: canvasFormat }],
        constants: { ENCODE_SRGB: canvasFormat.endsWith('-srgb') ? 0 : 1 },
      },
    });
    return new TonemapFeature(ctx, pipeline, layout);
  }

  resize({ hdrView }: FrameTargets): void {
    this.bindGroup = this.device.createBindGroup({
      label: 'tonemap-bind-group',
      layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: this.frameUniforms } },
        { binding: 1, resource: hdrView },
      ],
    });
  }

  /** Draws into the tonemap pass, whose colour target is the canvas. */
  drawTonemap(pass: GPURenderPassEncoder, stats: RenderStats): void {
    if (!this.bindGroup) throw new Error('TonemapFeature.resize must be called before drawing');
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, this.bindGroup);
    pass.draw(3);
    stats.drawCalls++;
    stats.triangles++;
  }

  /** Nothing to free: pipelines, layouts and bind groups have no `destroy` in WebGPU. */
  destroy(): void {}
}
