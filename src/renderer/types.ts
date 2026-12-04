export type Vec3 = readonly [number, number, number];

/** Axis-aligned bounding box in metres. */
export interface Bounds {
  min: Vec3;
  max: Vec3;
}

/** Indexed triangle mesh on the GPU: interleaved position + normal, uint32 indices. */
export interface MeshHandle {
  label: string;
  vertexBuffer: GPUBuffer;
  indexBuffer: GPUBuffer;
  indexCount: number;
  /** Local-space bounds, before instance transforms. */
  bounds: Bounds;
}

/** Shared meshes that the renderer owns. Sims use them and never destroy them. */
export interface MeshLibrary {
  /** Unit cube centred on the origin (side 1 m). */
  cube: MeshHandle;
  /** UV sphere centred on the origin (radius 1 m). */
  sphere: MeshHandle;
}

/** Opaque surface lit by the sun and sky. */
export interface LitMaterial {
  kind: 'lit';
  /** Linear RGB albedo, 0..1 (not sRGB). */
  color: Vec3;
  /** 0 (glossy) .. 1 (matte). */
  roughness: number;
}

/** The source of the instance transforms. */
export type InstanceSource =
  /** CPU transforms, uploaded one time: 16 floats (column-major mat4) for each instance. */
  | { kind: 'static'; transforms: Float32Array }
  /** A STORAGE buffer that the sim owns. The vertex shader reads it directly, with no copy. */
  | {
      kind: 'storage';
      buffer: GPUBuffer;
      count: number;
      /** `array<vec4f>`: xyz = centre, w = uniform scale (radius for the unit sphere). */
      layout: 'posRadius';
      /** Conservative world bounds of all instances. The shadow map fits around them. */
      bounds: Bounds;
    };

/**
 * An object that the renderer draws. Return the same object in each frame while it exists. The
 * renderer caches GPU resources for each object and destroys them when the object goes away.
 */
export interface Renderable {
  label: string;
  mesh: MeshHandle;
  material: LitMaterial;
  instances: InstanceSource;
  castsShadow: boolean;
  receivesShadow: boolean;
}

/** Counts from the last `Renderer.encode`, for the performance overlay. */
export interface RenderStats {
  drawCalls: number;
  triangles: number;
}
