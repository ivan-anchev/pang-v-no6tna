import { taperedCapsule, type Vec3 } from '../../geometry/sdf';
import { BIND_JOINTS, type BodyBone } from '../rig/skeleton';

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
  across('spine', 1.07, 0.03, 0.06, 0.142),
  across('belly', 1.18, 0.028, 0.07, 0.14),
  across('chest', 1.32, 0.012, 0.085, 0.132),
  across('chest', 1.405, -0.008, 0.1, 0.112),
  ...bothSides((s) => [
    part(`clavicle${s.name}`, s.at(0.05, 1.53, -0.03), s.at(0.165, 1.492, -0.018), 0.058, 0.062),
    part(`upperArm${s.name}`, J[`upperArm${s.name}`], J[`forearm${s.name}`], 0.068, 0.05),
    part(`forearm${s.name}`, J[`forearm${s.name}`], J[`wristTwist${s.name}`], 0.05, 0.043),
    part(`wristTwist${s.name}`, J[`wristTwist${s.name}`], J[`hand${s.name}`], 0.043, 0.032),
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

export function distanceToPart({ from, to, fromRadius, toRadius }: BodyPart, x: number, y: number, z: number): number {
  return taperedCapsule(x, y, z, from[0], from[1], from[2], to[0], to[1], to[2], fromRadius, toRadius);
}
