import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import type { Pose } from './pose';
import { BIND_JOINTS, type BodyBone, type Side } from './skeleton';

/** How far his belly lets him fold forwards, hips and trunk together, in radians, and over how much that sets in. */
const FOLD = { most: 0.78, softness: 0.06 };

/** The bones a bend of his trunk is spread over, from his hips up, each with its share. */
export const BENDS = [['spine', 0.3], ['belly', 0.35], ['chest', 0.35]] as const satisfies readonly (readonly [BodyBone, number])[];

/** The turn of a pose's channel: about the upright first, then forwards, then to a side. */
export function turnOf([pitch, yaw, roll]: Vec3, share = 1): Euler {
  return new Euler(pitch * share, yaw * share, roll * share, 'YXZ');
}

/** How a pose bends his trunk, as far as his belly lets him. */
export function trunkBend({ hipsTurn, torsoTurn: [pitch, yaw, roll] }: Pose): Vec3 {
  return [pitch - softExcess(hipsTurn[0] + pitch - FOLD.most, FOLD.softness), yaw, roll];
}

/** What is above 0 of `over`, setting in smoothly around it. */
export function softExcess(over: number, softness: number): number {
  return softness * Math.log1p(Math.exp(over / softness));
}

/** Where a pose has his chest, before his legs have a say in how high he is. */
export function chestPlace(pose: Pose): Matrix4 {
  const bend = trunkBend(pose);
  return BENDS.reduce((place, [bone, share], i) => {
    const below = i === 0 ? 'hips' : BENDS[i - 1]![0];
    return place.multiply(placeOf(offset(below, bone), turnOf(bend, share)));
  }, hipsPlace(pose));
}

/** Where a pose has the top of a leg. */
export function hipJoint(pose: Pick<Pose, 'hips' | 'hipsTurn'>, side: Side): Vector3 {
  return offset('hips', `thigh${side}`).applyMatrix4(hipsPlace(pose));
}

const hipsPlace = ({ hips, hipsTurn }: Pick<Pose, 'hips' | 'hipsTurn'>) => placeOf(new Vector3(...hips), turnOf(hipsTurn));
const placeOf = (at: Vector3, turn: Euler) => new Matrix4().compose(at, new Quaternion().setFromEuler(turn), new Vector3(1, 1, 1));
const offset = (from: BodyBone, to: BodyBone) => new Vector3(...BIND_JOINTS[to]).sub(new Vector3(...BIND_JOINTS[from]));
