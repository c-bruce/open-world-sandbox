/** Limit for the real frame time. Thus a tab in the background does not cause a burst of steps. */
export const MAX_FRAME_SECONDS = 0.25;
/** Maximum fixed steps in each frame. The timestep discards the time that remains. */
export const MAX_STEPS_PER_FRAME = 8;

/** The part of `AppParams` that the timestep reads. */
export interface TimestepSettings {
  fixedTimestep: number;
  substeps: number;
  timeScale: number;
  paused: boolean;
}

/** The steps for this frame: `substeps` calls to `sim.step(substepDt, pass)`. */
export interface StepPlan {
  fixedSteps: number;
  substeps: number;
  /** Duration of one substep (s). */
  substepDt: number;
  /** Sim time in this frame (s). */
  simSeconds: number;
}

/** Fixed-timestep accumulator with pause, single-step and time scale. */
export class FixedTimestep {
  private accumulator = 0;
  private stepRequested = false;

  requestStep(): void {
    this.stepRequested = true;
  }

  reset(): void {
    this.accumulator = 0;
    this.stepRequested = false;
  }

  advance(realSeconds: number, settings: TimestepSettings): StepPlan {
    const { fixedTimestep, substeps } = settings;
    let fixedSteps: number;
    if (settings.paused) {
      fixedSteps = this.stepRequested ? 1 : 0;
      this.accumulator = 0;
    } else {
      const clamped = Math.min(Math.max(realSeconds, 0), MAX_FRAME_SECONDS);
      this.accumulator += clamped * settings.timeScale;
      fixedSteps = Math.floor(this.accumulator / fixedTimestep);
      this.accumulator -= fixedSteps * fixedTimestep;
      if (fixedSteps > MAX_STEPS_PER_FRAME) {
        fixedSteps = MAX_STEPS_PER_FRAME;
        this.accumulator = 0;
      }
    }
    this.stepRequested = false;
    return {
      fixedSteps,
      substeps: fixedSteps * substeps,
      substepDt: fixedTimestep / substeps,
      simSeconds: fixedSteps * fixedTimestep,
    };
  }
}
