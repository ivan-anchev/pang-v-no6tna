import type { Vec3 } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';
import { add } from '../../geometry/vec';
import { footsteps, type OnItsWay } from './courses';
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

/** When each foot is under him as he stops in the middle of a step, in seconds: the one in the air comes down, and then the other goes where it belongs. */
const GATHERS = { first: 0.07, second: { from: 0.055, to: 0.13 }, lift: 0.018 };

/** Stopped in the middle of a step in the stance of `base`: that is how he holds himself from now on, and his feet come under him from wherever they are. */
export function stopIn(base: Pose, feet: Record<'footL' | 'footR', Vec3 | OnItsWay>): Move {
  const gathering = (foot: 'footL' | 'footR') => {
    const isUp = 'at' in feet[foot];
    const [from, to] = isUp ? [0, GATHERS.first] : [GATHERS.second.from, GATHERS.second.to];
    return footsteps(feet[foot], [{ from, to, at: base[foot], lift: isUp ? GATHERS.lift / 2 : GATHERS.lift }]);
  };
  const [footL, footR] = [gathering('footL'), gathering('footR')];
  return { duration: Infinity, travel: 0, sample: (time) => ({ ...base, footL: footL(time), footR: footR(time) }) };
}
