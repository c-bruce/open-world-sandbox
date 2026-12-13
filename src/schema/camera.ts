import { z } from 'zod';

/** Camera limits as [min, max]: distance (m) and pitch (°). */
export const CAMERA_LIMITS = { distance: [1, 200], pitch: [1, 89] } as const;

export const cameraSchema = z.object({
  target: z
    .object({ x: z.number().default(0), y: z.number().default(0.5), z: z.number().default(0) })
    .prefault({})
    .meta({ label: 'Target (m)' }),
  /** Distance from the target (m). */
  distance: z
    .number()
    .min(CAMERA_LIMITS.distance[0])
    .max(CAMERA_LIMITS.distance[1])
    .default(12)
    .meta({ label: 'Distance (m)', step: 0.5 }),
  /** 0 looks along −z (°). */
  yaw: z.number().min(-180).max(180).default(35).meta({ label: 'Yaw (°)', step: 1 }),
  /** Angle above the target (°). */
  pitch: z
    .number()
    .min(CAMERA_LIMITS.pitch[0])
    .max(CAMERA_LIMITS.pitch[1])
    .default(12)
    .meta({ label: 'Pitch (°)', step: 1 }),
  /** Vertical field of view (°). */
  fov: z.number().min(20).max(120).default(50).meta({ label: 'Field of view (°)', step: 1 }),
});
