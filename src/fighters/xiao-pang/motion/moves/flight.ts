import type { Vec3 } from '../../../../geometry/sdf';
import type { PartialPose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/** What anything that leaves the floor has in common: where his trunk and feet are while nothing holds him up. */

const GRAVITY = 9.81;

/** Metres a second upwards it takes to stay off the floor for `seconds`. */
export const takeOffSpeed = (seconds: number) => (GRAVITY * seconds) / 2;
/** Height gained by a body that leaves at that speed and lands at it again. */
export const riseOver = (seconds: number) => 0.3125 * takeOffSpeed(seconds) * seconds;

/** How far forward and down the hand he guards with goes for every radian he leans. */
const HAND_PER_LEAN = { ahead: 0.38, down: 0.3 };

/** His hips, how far he leans in all, and the hand he guards with, which goes wherever those take it. */
export function trunkAt(height: number, along: number, lean = GUARD.hipsTurn[0] + GUARD.torsoTurn[0]): PartialPose {
  const { hips, wristL, hipsTurn, torsoTurn } = GUARD;
  const more = lean - hipsTurn[0] - torsoTurn[0];
  return { hips: [hips[0], height, hips[2] + along], wristL: [wristL[0], wristL[1] + height - hips[1] - HAND_PER_LEAN.down * more, wristL[2] + along + HAND_PER_LEAN.ahead * more] };
}

export const trunkSpeed = (up: number, along: number): PartialPose => ({ hips: [0, up, along], wristL: [0, up, along] });
export const footAt = ([x, , z]: Vec3, height: number, along: number): Vec3 => [x, height, z + along];
