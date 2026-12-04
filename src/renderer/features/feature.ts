import type { CanvasSize, GpuApi } from '../../gpu';
import type { Layouts } from '../layouts';

/** All the inputs for the `create` of a feature. All features get the same object. */
export interface FeatureContext {
  api: GpuApi;
  /** Shared group-0 layouts. */
  layouts: Layouts;
  /** Format of the canvas texture that the last pass writes to. */
  canvasFormat: GPUTextureFormat;
  /** The frame uniform buffer bound at `@group(0) @binding(0)`. */
  frameUniforms: GPUBuffer;
}

/**
 * The screen-size targets of the renderer. All features that draw into the main pass share them.
 */
export interface FrameTargets {
  size: CanvasSize;
  hdrView: GPUTextureView;
  depthView: GPUTextureView;
}

/**
 * Lifecycle of a renderer feature. `create`, `prepare` and the draw methods are not in this
 * interface, because their inputs are different for each feature. The rules are in
 * src/renderer/CLAUDE.md.
 */
export interface RenderFeature {
  /**
   * Create the resources that use the frame targets again. The renderer calls it one time after
   * `create`, and again when the canvas size changes.
   */
  resize?(targets: FrameTargets): void;
  /** Destroy every buffer and texture this feature created, through `GpuApi`. */
  destroy(): void;
}
