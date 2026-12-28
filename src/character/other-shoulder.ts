import type { Vec3 } from '../geometry/sdf';
import { blend } from '../geometry/vec';
import { NEAR_SIDE, type Facing } from './facing';
import { backOnChest, seenFromChest } from './motion/on-chest';
import { armsAcross } from './rig/loose-arms';
import type { Channel, Pose, Posture } from './rig/pose';
import type { Side } from './rig/skeleton';

/** The channels that turn his trunk and his head. */
const TURNS = ['hipsTurn', 'torsoTurn', 'neckTurn', 'headTurn'] as const satisfies readonly Channel[];

/** Whether the shoulder a man who guards with the hand on side `guards` goes in with is the one on the camera's side of him: his head is behind all of the other man then, so a picture has him go in with his other one. */
export const hidesHisHead = (facing: Facing, guards: Side): boolean => NEAR_SIDE[facing] !== guards;

/** How far his weight is behind the shoulder he goes in with, from 0 to 1. */
export const goesInWith = (pose: Pose): number => pose.openR[2];

const inAMirror = ([pitch, yaw, roll]: Vec3): Vec3 => [pitch, -yaw, -roll];

/**
 * The same moment with all of him above his legs in a mirror, `share` of the way from 0 to 1: he goes in with his other shoulder, and has
 * his head on its other side. His feet stay as they are.
 */
export function withHisOtherShoulder(pose: Pose, share: number): Pose {
  const [x, y, z] = pose.hips;
  const turned = Object.fromEntries(TURNS.map((channel) => [channel, blend(pose[channel], inAMirror(pose[channel]), share)]));
  return backOnChest({ ...armsAcross(seenFromChest(pose), share), ...turned, hips: blend([x, y, z], [-x, y, z], share) });
}

/** How a picture has a man who faces that way in a moment of going in with his shoulder, whichever that is. */
export function asSeenGoingIn(facing: Facing, guards: Side, posture: Posture): Posture {
  if (!hidesHisHead(facing, guards)) return posture;
  const pose = withHisOtherShoulder(posture.pose, goesInWith(posture.pose));
  return { pose, arms: pose };
}
