import atmosphere from './atmosphere.wgsl?raw';
import frame from './frame.wgsl?raw';
import fullscreen from './fullscreen.wgsl?raw';
import lighting from './lighting.wgsl?raw';

/** WGSL has no includes. A feature adds the chunks that it needs in front of its shader. */
export const wgsl = {
  frame,
  atmosphere,
  lighting: atmosphere + lighting,
  fullscreen,
};
