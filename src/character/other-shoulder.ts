import type { Vec3 } from '../geometry/sdf';
import { blend } from '../geometry/vec';
import { backOnChest, seenFromChest } from './motion/on-chest';
import { armsAcross } from './rig/loose-arms';
import type { Channel, Pose } from './rig/pose';

/** The channels that turn his trunk and his head. */
const TURNS = ['hipsTurn', 'torsoTurn', 'neckTurn', 'headTurn'] as const satisfies readonly Channel[];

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
