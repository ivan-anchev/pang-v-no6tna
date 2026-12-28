import type { Node } from 'three/webgpu';
import { Fn, modelViewProjection, vec4 } from 'three/tsl';

/** As far off as anything can be drawn, as a share of how far the camera sees. */
const FURTHEST = 0.99999;
/** How much nearer something is that stands `before` something else that far off: enough for the picture to tell that it has gone and what is behind it is new there. */
const STEP = 0.00005;

/** For a material's `vertexNode`: draws something in its place, but as if it were further off than whatever is really there. */
export const behindAll = (before = 0): Node<'vec4'> => Fn(() => {
  const { x, y, w } = (modelViewProjection as Node<'vec4'>).toVar();
  return vec4(x, y, w.mul(FURTHEST - before * STEP), w);
})();
