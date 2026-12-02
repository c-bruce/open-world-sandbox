import type { CanvasSize, GpuApi } from '../../gpu';
import type { Layouts } from '../layouts';

/** Everything a feature's `create` may depend on. The same object is passed to every feature. */
export interface FeatureContext {
  api: GpuApi;
  /** Shared group-0 layouts; feature-only layouts live in the feature. */
  layouts: Layouts;
  /** Format of the canvas texture the final pass writes to. */
  canvasFormat: GPUTextureFormat;
  /** The frame uniform buffer bound at `@group(0) @binding(0)`. */
  frameUniforms: GPUBuffer;
}

/** The renderer's screen-size targets, shared by every feature that draws into the main pass. */
export interface FrameTargets {
  size: CanvasSize;
  hdrView: GPUTextureView;
  depthView: GPUTextureView;
}

/**
 * Lifecycle shared by every renderer feature. A feature owns the pipelines and GPU resources for
 * one kind of visual and records draws into passes the renderer opens.
 *
 * Each feature is a class with a private constructor and `static async create(ctx: FeatureContext)`.
 * Per-frame CPU work goes in a feature-specific `prepare(...)`, and drawing in per-pass methods
 * such as `drawMain(pass, ..., stats)`; neither is part of this interface because their inputs
 * differ between features.
 */
export interface RenderFeature {
  /**
   * Rebuild resources that depend on the frame targets. Called once after `create` and again
   * whenever the canvas size changes.
   */
  resize?(targets: FrameTargets): void;
  /** Destroy every buffer and texture this feature created, through `GpuApi`. */
  destroy(): void;
}
