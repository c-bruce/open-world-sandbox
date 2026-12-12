import { z } from 'zod';
import { cameraSchema } from './camera';

const sun = z.object({
  /** Clockwise from −z towards +x (°). */
  azimuth: z.number().min(0).max(360).default(300).meta({ label: 'Sun azimuth (°)', step: 1 }),
  elevation: z.number().min(-5).max(90).default(10).meta({ label: 'Sun elevation (°)', step: 0.5 }),
  intensity: z.number().min(0).max(20).default(4).meta({ label: 'Sun intensity', step: 0.1 }),
});

const sky = z.object({
  turbidity: z.number().min(1.7).max(10).default(2.5).meta({ label: 'Sky turbidity', step: 0.1 }),
});

const grid = z.object({
  cellSize: z.number().min(0.1).max(10).default(1).meta({ label: 'Cell size (m)', step: 0.1 }),
  majorInterval: z
    .number()
    .int()
    .min(2)
    .max(20)
    .default(10)
    .meta({ label: 'Major line every (cells)', step: 1 }),
  fadeDistance: z
    .number()
    .min(10)
    .max(1000)
    .default(150)
    .meta({ label: 'Fade distance (m)', step: 10 }),
});

export const sceneParamsSchema = z.object({
  sun: sun.prefault({}).meta({ label: 'Sun' }),
  sky: sky.prefault({}).meta({ label: 'Sky' }),
  exposure: z.number().min(-6).max(6).default(0).meta({ label: 'Exposure (EV)', step: 0.1 }),
  grid: grid.prefault({}).meta({ label: 'Grid' }),
  camera: cameraSchema.prefault({}).meta({ label: 'Camera' }),
});
