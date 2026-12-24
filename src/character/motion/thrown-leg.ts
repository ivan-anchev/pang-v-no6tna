import { Quaternion, Vector3 } from 'three';
import { lerp, type Vec3 } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';
import { chestPlace, hipJoint } from '../rig/trunk';
import type { Course } from './courses';
import { courseThrough } from './track';

/** One moment of the right leg on its way through a kick. */
export interface LegKey {
  time: number;
  /** How far it has left its stance, as in `Pose`. */
  share: number;
  /** Where its ankle is from the top of the leg, in metres, whichever way his hips are turned. */
  ankle: Vec3;
  /** As `footTurnR`: [how far the foot points, which way the knee does, unused]. */
  turn: Vec3;
}

/** A leg thrown from his hip: wherever that is by then, the foot goes with it. */
export class ThrownLeg {
  private readonly share: Course;
  private readonly ankle: Course;
  private readonly turn: Course;

  constructor(keys: readonly LegKey[]) {
    this.share = courseThrough(keys.map(({ time, share }) => [time, [share, 0, 0]]));
    this.ankle = courseThrough(keys.map(({ time, ankle }) => [time, ankle]));
    this.turn = courseThrough(keys.map(({ time, turn }) => [time, turn]));
  }

  /** `pose` with its right leg in the kick, as far as that has it by `time` and `free` lets it, from 0 to 1. */
  throwIn(pose: Pose, time: number, free = 1): Pose {
    const share = this.share(time)[0] * free;
    const hip = hipJoint(pose, 'R');
    return {
      ...pose,
      footR: swung(new Vector3(...pose.footR).sub(hip), new Vector3(...this.ankle(time)), share).add(hip).toArray(),
      footTurnR: between(pose.footTurnR, this.turn(time), share),
      kick: [0, share, 0],
    };
  }
}

/** `pose` with its guarding arm held to his chest as `guard` has it, moved by `off` as his chest sees it. */
export function guardOnChest(pose: Pose, guard: Pose, off: Vec3): Pose {
  const carry = chestPlace(pose).multiply(chestPlace(guard).invert());
  const turned = (way: Vec3) => new Vector3(...way).transformDirection(carry).multiplyScalar(Math.hypot(...way)).toArray();
  const away = new Vector3(...off).applyQuaternion(new Quaternion().setFromRotationMatrix(chestPlace(guard)));
  return {
    ...pose,
    wristL: new Vector3(...guard.wristL).add(away).applyMatrix4(carry).toArray(),
    elbowL: turned(guard.elbowL), knucklesL: turned(guard.knucklesL), backL: turned(guard.backL),
  };
}

const between = (a: Vec3, b: Vec3, share: number): Vec3 => [lerp(a[0], b[0], share), lerp(a[1], b[1], share), lerp(a[2], b[2], share)];

/** From one place about a joint to another, round the joint and not through it. */
function swung(from: Vector3, to: Vector3, share: number): Vector3 {
  const round = new Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  return from.clone().normalize().applyQuaternion(new Quaternion().slerp(round, share)).multiplyScalar(lerp(from.length(), to.length(), share));
}
