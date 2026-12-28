import type { Vec3 } from '../../geometry/sdf';
import type { PartialPose, Pose } from '../rig/pose';

/** What anything that leaves the floor has in common: where his trunk and feet are while nothing holds him up. */

/** How long after his toes touch the floor it carries him well enough to strike or guard, in seconds. */
export const FEELS_THE_FLOOR = 0.05;

/** Metres a second upwards it takes to rise so many metres and be back on the floor after `seconds`. */
export const takeOffSpeed = (metres: number, seconds: number) => (4 * metres) / seconds;

/** How far forward and down the hand he guards with goes for every radian he leans. */
const HAND_PER_LEAN = { ahead: 0.38, down: 0.3 };

/** For a man with that guard: his hips, how far he leans in all, and the hand he guards with, which goes wherever those take it. */
export const trunkOf = ({ hips, wristL, hipsTurn, torsoTurn }: Pose) => (height: number, along: number, lean = hipsTurn[0] + torsoTurn[0]): PartialPose => {
  const more = lean - hipsTurn[0] - torsoTurn[0];
  return { hips: [hips[0], height, hips[2] + along], wristL: [wristL[0], wristL[1] + height - hips[1] - HAND_PER_LEAN.down * more, wristL[2] + along + HAND_PER_LEAN.ahead * more] };
};

export const trunkSpeed = (up: number, along: number): PartialPose => ({ hips: [0, up, along], wristL: [0, up, along] });
export const footAt = ([x, , z]: Vec3, height: number, along: number): Vec3 => [x, height, z + along];

/** When he is as high as a jump takes him. */
export const highestAt = ({ leaves, touches }: { leaves: number; touches: number }): number => (leaves + touches) / 2;
