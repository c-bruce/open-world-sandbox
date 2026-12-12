import type { CanvasSize, GpuApi, GpuContext, GpuProfiler, UniformBuffer } from '../gpu';
import type { SceneParams } from '../schema';
import { orbitEye, projectionMatrix, sunDirection, viewMatrix, type OrbitCamera } from './camera';
import {
  type FeatureContext,
  type FrameTargets,
  GridFeature,
  MeshFeature,
  SHADOW_MAP_SIZE,
  SHADOW_NORMAL_BIAS,
  ShadowFeature,
  SkyFeature,
  TonemapFeature,
} from './features';
import { FRAME_UNIFORM_BYTES, writeFrameUniforms } from './frame';
import { createLayouts, DEPTH_FORMAT, HDR_FORMAT, type Layouts } from './layouts';
import { createMeshLibrary, destroyMesh } from './meshes';
import type { MeshLibrary, Renderable, RenderStats } from './types';

/** All the inputs for one rendered frame. */
export interface RenderInput {
  scene: SceneParams;
  camera: OrbitCamera;
  renderables: readonly Renderable[];
  /** Sim time (s). */
  time: number;
}

/** The shared screen-size targets, plus the textures behind their views. */
interface SizedTargets extends FrameTargets {
  hdr: GPUTexture;
  depth: GPUTexture;
}

/** Owns all render passes: shadow → main HDR (meshes, grid, sky) → tone map. */
export class Renderer {
  readonly meshes: MeshLibrary;
  private stats: RenderStats = { drawCalls: 0, triangles: 0 };
  private targets: SizedTargets;
  private readonly gpu: GpuContext;
  private readonly api: GpuApi;
  private readonly profiler: GpuProfiler;
  private readonly frameUniforms: UniformBuffer;
  private readonly frameBindGroup: GPUBindGroup;
  private readonly shadowFrameBindGroup: GPUBindGroup;
  private readonly shadow: ShadowFeature;
  private readonly mesh: MeshFeature;
  private readonly grid: GridFeature;
  private readonly sky: SkyFeature;
  private readonly tonemap: TonemapFeature;

  private constructor(
    deps: {
      gpu: GpuContext;
      api: GpuApi;
      profiler: GpuProfiler;
      size: CanvasSize;
      frameUniforms: UniformBuffer;
    },
    features: {
      layouts: Layouts;
      shadow: ShadowFeature;
      mesh: MeshFeature;
      grid: GridFeature;
      sky: SkyFeature;
      tonemap: TonemapFeature;
    },
  ) {
    this.gpu = deps.gpu;
    this.api = deps.api;
    this.profiler = deps.profiler;
    this.frameUniforms = deps.frameUniforms;
    this.shadow = features.shadow;
    this.mesh = features.mesh;
    this.grid = features.grid;
    this.sky = features.sky;
    this.tonemap = features.tonemap;
    this.meshes = createMeshLibrary(this.api);

    const { device } = this.api;
    const { layouts } = features;
    this.frameBindGroup = device.createBindGroup({
      label: 'frame-bind-group',
      layout: layouts.frame,
      entries: [
        { binding: 0, resource: { buffer: this.frameUniforms.buffer } },
        { binding: 1, resource: this.shadow.view },
        { binding: 2, resource: this.shadow.sampler },
      ],
    });
    this.shadowFrameBindGroup = device.createBindGroup({
      label: 'shadow-frame-bind-group',
      layout: layouts.shadowFrame,
      entries: [{ binding: 0, resource: { buffer: this.frameUniforms.buffer } }],
    });
    this.targets = this.createTargets(deps.size);
    this.resizeFeatures();
  }

  /**
   * Compiles all pipelines in parallel. If the canvas size can change during this, call `resize`
   * after it.
   */
  static async create(
    gpu: GpuContext,
    api: GpuApi,
    profiler: GpuProfiler,
    size: CanvasSize,
  ): Promise<Renderer> {
    const layouts = createLayouts(api.device);
    const frameUniforms = api.createUniformBuffer('frame-uniforms', FRAME_UNIFORM_BYTES);
    const ctx: FeatureContext = {
      api,
      layouts,
      canvasFormat: gpu.format,
      frameUniforms: frameUniforms.buffer,
    };
    const [shadow, mesh, grid, sky, tonemap] = await Promise.all([
      ShadowFeature.create(ctx),
      MeshFeature.create(ctx),
      GridFeature.create(ctx),
      SkyFeature.create(ctx),
      TonemapFeature.create(ctx),
    ]);
    return new Renderer(
      { gpu, api, profiler, size, frameUniforms },
      { layouts, shadow, mesh, grid, sky, tonemap },
    );
  }

  /**
   * Create the size-dependent targets and the feature resources that use them again. No change if
   * the size is the same.
   */
  resize(size: CanvasSize): void {
    const current = this.targets.size;
    if (size.width === current.width && size.height === current.height) return;
    this.destroyTargets();
    this.targets = this.createTargets(size);
    this.resizeFeatures();
  }

  /** Records the shadow, main and tone-map passes into `encoder`. */
  encode(encoder: GPUCommandEncoder, { scene, camera, renderables, time }: RenderInput): void {
    const { width, height } = this.targets.size;
    const sunDir = sunDirection(scene.sun.azimuth, scene.sun.elevation);
    const casterBounds = this.mesh.prepare(renderables);
    writeFrameUniforms(this.frameUniforms.f32, {
      view: viewMatrix(camera),
      proj: projectionMatrix(camera.fov, width / height),
      lightViewProj: this.shadow.lightViewProj(sunDir, casterBounds),
      cameraPos: orbitEye(camera),
      sunDir,
      time,
      scene,
      viewport: { width, height },
      shadowMapSize: SHADOW_MAP_SIZE,
      shadowNormalBias: SHADOW_NORMAL_BIAS,
    });
    this.frameUniforms.upload();

    const stats: RenderStats = { drawCalls: 0, triangles: 0 };

    const shadowPass = encoder.beginRenderPass({
      label: 'shadow',
      colorAttachments: [],
      depthStencilAttachment: {
        view: this.shadow.view,
        depthClearValue: 0,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
      timestampWrites: this.profiler.timestampWrites('shadow'),
    });
    shadowPass.setBindGroup(0, this.shadowFrameBindGroup);
    this.mesh.drawShadow(shadowPass, renderables, stats);
    shadowPass.end();

    const mainPass = encoder.beginRenderPass({
      label: 'main',
      colorAttachments: [
        {
          view: this.targets.hdrView,
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
      depthStencilAttachment: {
        view: this.targets.depthView,
        depthClearValue: 0,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
      timestampWrites: this.profiler.timestampWrites('main'),
    });
    mainPass.setBindGroup(0, this.frameBindGroup);
    this.mesh.drawMain(mainPass, renderables, stats);
    this.grid.drawMain(mainPass, stats);
    this.sky.drawMain(mainPass, stats);
    mainPass.end();

    const tonemapPass = encoder.beginRenderPass({
      label: 'tonemap',
      colorAttachments: [
        {
          view: this.gpu.canvasContext.getCurrentTexture().createView({ label: 'canvas-view' }),
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
      timestampWrites: this.profiler.timestampWrites('tonemap'),
    });
    this.tonemap.drawTonemap(tonemapPass, stats);
    tonemapPass.end();

    this.stats = stats;
  }

  /** Draw calls and triangles recorded by the last `encode`. */
  lastStats(): RenderStats {
    return this.stats;
  }

  destroy(): void {
    this.shadow.destroy();
    this.mesh.destroy();
    this.grid.destroy();
    this.sky.destroy();
    this.tonemap.destroy();
    this.destroyTargets();
    this.frameUniforms.destroy();
    destroyMesh(this.api, this.meshes.cube);
    destroyMesh(this.api, this.meshes.sphere);
  }

  private createTargets(size: CanvasSize): SizedTargets {
    const { width, height } = size;
    const hdr = this.api.createTexture({
      label: 'hdr',
      size: [width, height],
      format: HDR_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const depth = this.api.createTexture({
      label: 'depth',
      size: [width, height],
      format: DEPTH_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    return {
      size,
      hdr,
      hdrView: hdr.createView({ label: 'hdr-view' }),
      depth,
      depthView: depth.createView({ label: 'depth-view' }),
    };
  }

  private resizeFeatures(): void {
    this.tonemap.resize(this.targets);
  }

  private destroyTargets(): void {
    this.api.destroy(this.targets.hdr);
    this.api.destroy(this.targets.depth);
  }
}
