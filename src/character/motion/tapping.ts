import type { Vec3 } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';
import { BIND_JOINTS } from '../rig/skeleton';
import type { Beat } from './performance';

/** From the end of his heel to what the front of his foot turns about, in metres: how far ahead that is, and how high up. */
const FROM_HEEL = { ahead: BIND_JOINTS.toesL[2] + 0.075, up: BIND_JOINTS.toesL[1] };

/** How he taps his foot: from when, how often, how long each takes, in seconds, and how far its front comes up, in radians. */
interface Taps {
  from: number;
  times: number;
  each: number;
  up: number;
}

/** Up and down with the front of the foot ahead of him, which otherwise stands as it does in `stance`. Its heel stays where it is. */
export function tapping({ footL, footTurnL }: Pick<Pose, 'footL' | 'footTurnL'>, { from, times, each, up }: Taps): Beat[] {
  const tapped = (by: number): Beat['pose'] => {
    const [sin, cos] = [Math.sin(by), Math.cos(by)];
    const back = FROM_HEEL.ahead * (1 - cos) + FROM_HEEL.up * sin;
    const [x, y, z] = footL;
    const [lift, turn, drift] = footTurnL;
    const at: Vec3 = [x - back * Math.sin(turn), y + FROM_HEEL.ahead * sin - FROM_HEEL.up * (1 - cos), z - back * Math.cos(turn)];
    return { footL: at, footTurnL: [lift - by, turn, drift] };
  };
  return Array.from({ length: times }, (_, i): Beat[] => [
    { time: from + each * i, pose: tapped(0) }, { time: from + each * (i + 0.47), pose: tapped(up) }, { time: from + each * (i + 0.77), pose: tapped(0) },
  ]).flat();
}
