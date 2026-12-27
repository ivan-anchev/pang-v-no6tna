import { lerp, type Vec3 } from '../../geometry/sdf';
import { blend, normalize } from '../../geometry/vec';
import { armsOf, withArms, type Arm, type Arms } from '../rig/loose-arms';
import { combinePoses, type Pose } from '../rig/pose';
import { SIDES, type Side } from '../rig/skeleton';
import { backOnChest, seenFromChest } from './on-chest';

/**
 * How a man holds himself when he isn't fighting: his arms hang from his chest and go wherever that goes, each by which way its parts
 * point. What `pose` says of his arms doesn't count.
 */
export interface Bearing {
  pose: Pose;
  arms: Arms;
}

/** How a pose holds him. */
export const bearingOf = (pose: Pose): Bearing => ({ pose, arms: armsOf(seenFromChest(pose)) });

/** The other way round: the pose that holds him so. */
export const posed = ({ pose, arms }: Bearing): Pose => backOnChest(withArms(pose, arms));

/** Part of the way from one to the other, from 0 to 1, and either arm as far as it goes itself. */
export function onTheWay(from: Bearing, to: Bearing, share: number, arms: Record<Side, number> = { L: share, R: share }): Bearing {
  return {
    pose: combinePoses([from.pose, to.pose], (one, other) => lerp(one, other, share)),
    arms: bothArms((side) => armBetween(from.arms[side], to.arms[side], arms[side])),
  };
}

export const bothArms = (of: (side: Side) => Arm): Arms => ({ L: of(SIDES[0]), R: of(SIDES[1]) });

/** Arms swing from one way to another: what is between two ways is one too. */
function armBetween(from: Arm, to: Arm, share: number): Arm {
  const way = (part: Exclude<keyof Arm, 'shoulder'>): Vec3 => normalize(blend(normalize(from[part]), normalize(to[part]), share));
  return { shoulder: blend(from.shoulder, to.shoulder, share), upper: way('upper'), lower: way('lower'), knuckles: way('knuckles'), back: way('back') };
}
