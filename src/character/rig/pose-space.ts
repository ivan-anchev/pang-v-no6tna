import type { Vec3 } from '../../geometry/sdf';
import { mapPose, type Channel, type PartialPose, type Pose } from './pose';

/** The channels that say where something is on the floor, rather than how it is turned. */
const PLACED: ReadonlySet<Channel> = new Set(['hips', 'wristL', 'footL', 'footR']);

/** The same place so many metres ahead. */
export const further = ([x, y, z]: Vec3, metres: number): Vec3 => [x, y, z + metres];

/** The same pose, standing `metres` further forward. */
export function movedForward(pose: Pose, metres: number): Pose {
  return mapPose(pose, (value, channel) => (PLACED.has(channel) ? further(value, metres) : value));
}

export function partMovedForward(pose: PartialPose, metres: number): PartialPose {
  return Object.fromEntries(
    Object.entries(pose).map(([channel, value]) => [channel, PLACED.has(channel as Channel) ? further(value, metres) : value]),
  );
}
