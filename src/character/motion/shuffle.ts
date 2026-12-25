import type { Pose } from '../rig/pose';
import { add } from '../../geometry/vec';
import { footsteps } from './courses';
import { courseThrough, createMove, type Move } from './track';

/** How long the two steps take, in seconds. */
const TAKES = 0.26;
/** How high his feet are carried, and how far he sinks on the way, in metres. */
const [LIFT, SINKS] = [0.03, 0.02];

/** Two quick steps that take him `metres` back in the stance of `base`: the back foot makes room and the front one follows. The hand he guards with goes along. */
export function shuffleBack(base: Pose, metres: number): Move {
  const back = (at: 'hips' | 'wristL' | 'footL' | 'footR', share: number, up = 0) => add(base[at], [0, up, -metres * share]);
  const carried = (at: 'hips' | 'wristL') => courseThrough([[0, base[at]], [TAKES * 0.5, back(at, 0.62, -SINKS)], [TAKES, back(at, 1)]]);
  return createMove(base, TAKES, [], -metres, {
    hips: carried('hips'),
    wristL: carried('wristL'),
    footR: footsteps(base.footR, [{ from: 0.005, to: TAKES * 0.55, at: back('footR', 1), lift: LIFT }]),
    footL: footsteps(base.footL, [{ from: TAKES * 0.4, to: TAKES * 0.97, at: back('footL', 1), lift: LIFT }]),
  });
}
