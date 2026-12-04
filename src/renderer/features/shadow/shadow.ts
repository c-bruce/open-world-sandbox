import type { Mat4 } from 'wgpu-matrix';
import type { GpuApi } from '../../../gpu';
import { unionBounds } from '../../bounds';
import { SHADOW_FORMAT } from '../../layouts';
import type { Bounds, Vec3 } from '../../types';
import type { FeatureContext, RenderFeature } from '../feature';
import { fitLightViewProj } from './lightfit';

export const SHADOW_MAP_SIZE = 2048;
/** World-space offset along the receiver normal before the shadow look-up (m). */
export const SHADOW_NORMAL_BIAS = 0.02;
/** Half the size of the area around the origin that always receives shadows (m). */
const MIN_EXTENT = 8;

const MIN_BOUNDS: Bounds = { min: [-MIN_EXTENT, 0, -MIN_EXTENT], max: [MIN_EXTENT, 2, MIN_EXTENT] };

/**
 * Single directional shadow map. The renderer opens the shadow pass on `view` and samples it with
 * `sampler` in the main pass. The mesh feature draws casters into it.
 */
export class ShadowFeature implements RenderFeature {
  readonly view: GPUTextureView;
  readonly sampler: GPUSampler;
  private readonly api: GpuApi;
  private readonly texture: GPUTexture;

  private constructor(api: GpuApi, texture: GPUTexture, sampler: GPUSampler) {
    this.api = api;
    this.texture = texture;
    this.view = texture.createView({ label: 'shadow-map-view' });
    this.sampler = sampler;
  }

  /** Returns a promise only to match the `create` of the other features. */
  static create({ api }: FeatureContext): Promise<ShadowFeature> {
    const texture = api.createTexture({
      label: 'shadow-map',
      size: [SHADOW_MAP_SIZE, SHADOW_MAP_SIZE],
      format: SHADOW_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const sampler = api.device.createSampler({
      label: 'shadow-sampler',
      compare: 'greater-equal',
      magFilter: 'linear',
      minFilter: 'linear',
    });
    return Promise.resolve(new ShadowFeature(api, texture, sampler));
  }

  lightViewProj(sunDir: Vec3, casterBounds: readonly Bounds[]): Mat4 {
    const bounds = unionBounds([MIN_BOUNDS, ...casterBounds]) ?? MIN_BOUNDS;
    return fitLightViewProj(sunDir, bounds);
  }

  destroy(): void {
    this.api.destroy(this.texture);
  }
}
