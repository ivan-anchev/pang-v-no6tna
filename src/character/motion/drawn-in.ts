import { smoothstep } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';
import { handTowards } from './on-chest';

/** From how near the other man on he has his guard all the way in, and from how far off he holds it out again, in metres. */
const NEAR = { all: 1, none: 1.3 };

/** `pose` with the hand he guards with drawn in towards where `close` has it, as the other man is only `apart` metres off. On its way to his lips it stays, and so it does once he is off his feet. */
export function drawnIn(pose: Pose, close: Pose, apart: number): Pose {
  const share = (1 - smoothstep(NEAR.all, NEAR.none, apart)) * (1 - pose.stickToLips[0]) * (1 - pose.kick[2]);
  return share === 0 ? pose : handTowards(pose, close, share);
}
