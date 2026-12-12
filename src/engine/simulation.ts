import type { GpuApi } from '../gpu';
import type { MeshLibrary, Renderable } from '../renderer';
import type { Camera, SceneParams, SimId, SimParamsFor } from '../schema';

/** What the engine gives a sim in `init`. The sim keeps it. */
export interface SimContext {
  device: GPUDevice;
  /** Buffer, pipeline and shader helpers with memory tracking. */
  gpu: GpuApi;
  /** Shared procedural meshes. */
  meshes: MeshLibrary;
}

/** Scene settings that a sim can override. The engine merges each group over the scene defaults. */
export type SceneOverrides = { [K in keyof SceneParams]?: Partial<SceneParams[K]> };

/** Camera values that a sim can override. The engine merges them over `defaultCamera()`. */
export type CameraOverrides = Partial<Omit<Camera, 'target'>> & {
  target?: Partial<Camera['target']>;
};

/** The contract that each sim implements. See ARCHITECTURE.md § Sims. */
export interface Simulation<P> {
  /**
   * Create buffers and pipelines and set the initial state. The UI shows a throw as the error of
   * the sim.
   */
  init(ctx: SimContext, params: P): Promise<void>;
  /** Live update, with no reset. */
  setParams(params: P): void;
  /** Restore the initial state from the current params. */
  reset(): void;
  /**
   * Called one time for each substep, in the `sim` compute pass of the engine. Only record
   * dispatches into `pass`. Do not end the pass and do not submit.
   */
  step(dt: number, pass: GPUComputePassEncoder): void;
  /** Return stable objects. The renderer caches GPU resources for each renderable. */
  renderables(): readonly Renderable[];
  /** Applied over the scene defaults each time this sim loads, for example to aim the camera. */
  sceneOverrides?(): SceneOverrides;
  /** Applied over the default camera each time this sim loads, to frame the sim. */
  cameraOverrides?(): CameraOverrides;
  /** Destroy every resource created in `init`, through `ctx.gpu.destroy`. */
  dispose(): void;
}

/** Creates a sim that is not initialised. The engine calls `init` next. */
export type SimFactory<Id extends SimId = SimId> = () => Simulation<SimParamsFor<Id>>;

/** One factory for each `SimId`. A schema without a factory is a type error in app/registry.ts. */
export type SimRegistry = { [Id in SimId]: SimFactory<Id> };
