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

/** A big man, heavy all round: a full belly that carries over the waistband, a thick back and chest, and shoulders that slope down from his neck. Measured off the standing photo, then a little heavier. */
export const BODY: readonly BodyPart[] = [
  across('hips', 0.985, -0.006, 0.084, 0.138),
  across('hips', 0.92, -0.062, 0.084, 0.118),
  across('spine', 1.065, 0.062, 0.07, 0.163),
  across('spine', 1.12, -0.018, 0.098, 0.13),
  across('belly', 1.165, 0.064, 0.068, 0.163),
  across('belly', 1.25, -0.012, 0.102, 0.135),
  across('chest', 1.335, 0.028, 0.092, 0.14),
  across('chest', 1.38, -0.032, 0.096, 0.126),
  ...bothSides((s) => [
    part(`clavicle${s.name}`, s.at(0.045, 1.5, -0.032), s.at(0.168, 1.446, -0.018), 0.058, 0.066),
    part(`upperArm${s.name}`, J[`upperArm${s.name}`], J[`forearm${s.name}`], 0.07, 0.057),
    part(`forearm${s.name}`, J[`forearm${s.name}`], J[`wristTwist${s.name}`], 0.056, 0.045),
    part(`wristTwist${s.name}`, J[`wristTwist${s.name}`], J[`hand${s.name}`], 0.043, 0.036),
    part(`thigh${s.name}`, J[`thigh${s.name}`], J[`shin${s.name}`], 0.104, 0.07),
    part(`shin${s.name}`, J[`shin${s.name}`], J[`foot${s.name}`], 0.068, 0.046),
    part(`foot${s.name}`, J[`foot${s.name}`], J[`toes${s.name}`], 0.052, 0.045),
    // Up to the laces of his shoe, which the front of a trouser leg breaks over.
    part(`foot${s.name}`, s.at(J.footL[0], 0.082, J.footL[2] + 0.02), s.at(J.footL[0], 0.05, J.footL[2] + 0.125), 0.044, 0.036),
    part(`foot${s.name}`, s.at(J.footL[0], 0.055, J.footL[2] - 0.05), s.at(J.footL[0], 0.055, J.footL[2]), 0.05, 0.05),
    part(`foot${s.name}`, s.at(J.footL[0], 0.03, J.footL[2] - 0.066), s.at(J.footL[0], 0.03, J.footL[2] + 0.03), 0.036, 0.036),
    // The heel of his shoe, which the trouser cuff hangs over.
    part(`foot${s.name}`, s.at(J.footL[0], 0.06, J.footL[2] - 0.04), s.at(J.footL[0], 0.115, J.footL[2] - 0.038), 0.059, 0.059),
  ]),
  { bone: 'neck', from: J.neck, to: J.head, fromRadius: 0.076, toRadius: 0.072 },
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
