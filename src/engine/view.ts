import {
  defaultCamera,
  defaultSceneParams,
  parseCamera,
  parseSceneParams,
  type Camera,
  type SceneParams,
} from '../schema';
import type { Simulation } from './simulation';

/**
 * The scene and the camera that a sim load applies: the defaults with the sim overrides merged
 * over them. Invalid overrides give the defaults.
 */
export function initialView(sim: Pick<Simulation<unknown>, 'sceneOverrides' | 'cameraOverrides'>): {
  scene: SceneParams;
  camera: Camera;
} {
  const scene = parseSceneParams(sim.sceneOverrides?.() ?? {});
  const camera = parseCamera(sim.cameraOverrides?.() ?? {});
  return {
    scene: scene.ok ? scene.value : defaultSceneParams(),
    camera: camera.ok ? camera.value : defaultCamera(),
  };
}
