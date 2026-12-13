import { mat4, type Mat4 } from 'wgpu-matrix';
import type { Camera } from '../schema';
import type { Vec3 } from './types';

const NEAR = 0.05;
const deg = Math.PI / 180;

/** Eye position for an orbit camera. */
export function orbitEye({ target, distance, yaw, pitch }: Camera): Vec3 {
  const cp = Math.cos(pitch * deg);
  return [
    target.x + distance * cp * Math.sin(yaw * deg),
    target.y + distance * Math.sin(pitch * deg),
    target.z + distance * cp * Math.cos(yaw * deg),
  ];
}

export function viewMatrix(camera: Camera): Mat4 {
  const { x, y, z } = camera.target;
  return mat4.lookAt(orbitEye(camera), [x, y, z], [0, 1, 0]);
}

/** Reversed-Z, infinite far plane: near maps to depth 1, infinity to depth 0. */
export function projectionMatrix(fovDeg: number, aspect: number): Mat4 {
  return mat4.perspectiveReverseZ(fovDeg * deg, aspect, NEAR, Infinity);
}

/** Unit vector that points to the sun, from the angles in `SceneParams['sun']`. */
export function sunDirection(azimuthDeg: number, elevationDeg: number): Vec3 {
  const az = azimuthDeg * deg;
  const el = elevationDeg * deg;
  return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
}
