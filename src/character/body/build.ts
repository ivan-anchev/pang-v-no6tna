import { taperedCapsule, type Vec3 } from '../../geometry/sdf';
import { BIND_JOINTS, BONE_INDEX, type BodyBone } from '../rig/skeleton';
import { bindToInfluences, type SkinWeights } from '../rig/skinning';

/** A piece of the body beneath the clothes, carried by one bone. Cloth rests on these and skins to them. */
export interface BodyPart {
  bone: BodyBone;
  from: Vec3;
  to: Vec3;
  fromRadius: number;
  toRadius: number;
}

const J = BIND_JOINTS;

/** Broad build, a little heavier than in the references: fuller belly, hips and upper arms. */
export const BODY: readonly BodyPart[] = [
  across('hips', 0.98, -0.012, 0.075, 0.128),
  across('hips', 0.92, -0.05, 0.075, 0.108),
  across('spine', 1.07, 0.044, 0.062, 0.15),
  across('belly', 1.18, 0.04, 0.07, 0.147),
  across('chest', 1.32, 0.012, 0.085, 0.132),
  across('chest', 1.405, -0.008, 0.1, 0.112),
  ...bothSides((s) => [
    part(`clavicle${s.name}`, s.at(0.045, 1.505, -0.03), s.at(0.165, 1.478, -0.018), 0.052, 0.062),
    part(`upperArm${s.name}`, J[`upperArm${s.name}`], J[`forearm${s.name}`], 0.068, 0.056),
    part(`forearm${s.name}`, J[`forearm${s.name}`], J[`wristTwist${s.name}`], 0.056, 0.044),
    part(`wristTwist${s.name}`, J[`wristTwist${s.name}`], J[`hand${s.name}`], 0.044, 0.036),
    part(`thigh${s.name}`, J[`thigh${s.name}`], J[`shin${s.name}`], 0.098, 0.066),
    part(`shin${s.name}`, J[`shin${s.name}`], J[`foot${s.name}`], 0.064, 0.044),
    part(`foot${s.name}`, J[`foot${s.name}`], J[`toes${s.name}`], 0.052, 0.045),
  ]),
  { bone: 'neck', from: J.neck, to: J.head, fromRadius: 0.072, toRadius: 0.068 },
];

function across(bone: BodyBone, y: number, z: number, halfWidth: number, radius: number): BodyPart {
  return { bone, from: [-halfWidth, y, z], to: [halfWidth, y, z], fromRadius: radius, toRadius: radius };
}

function part(bone: BodyBone, from: Vec3, to: Vec3, fromRadius: number, toRadius: number): BodyPart {
  return { bone, from, to, fromRadius, toRadius };
}

interface SideHelper {
  name: 'L' | 'R';
  at: (x: number, y: number, z: number) => Vec3;
}

function bothSides(build: (side: SideHelper) => BodyPart[]): BodyPart[] {
  return [
    ...build({ name: 'L', at: (x, y, z) => [x, y, z] }),
    ...build({ name: 'R', at: (x, y, z) => [-x, y, z] }),
  ];
}

/** Distance, in metres, over which one body part hands cloth over to the next. */
const JOINT_SOFTNESS = 0.045;

/** Makes clothes follow whichever parts of the body they lie on. `body` stands as it did when the clothes were cut. */
export function bindToBody(positions: Float32Array, body = BODY): SkinWeights {
  const influences = body.map(({ bone, from, to, fromRadius, toRadius }) => ({
    bone: BONE_INDEX[bone],
    distance: (x: number, y: number, z: number) => taperedCapsule(x, y, z, ...from, ...to, fromRadius, toRadius),
  }));
  return bindToInfluences(positions, influences, JOINT_SOFTNESS);
}
