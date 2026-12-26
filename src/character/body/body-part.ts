import { Vector3, type Matrix4 } from 'three';
import type { Capsule } from '../../geometry/capsule';
import { taperedCapsule, type Vec3 } from '../../geometry/sdf';
import { BONE_INDEX, type BodyBone } from '../rig/skeleton';
import { bindToInfluences, type SkinWeights } from '../rig/skinning';

/** A piece of the body beneath the clothes, carried by one bone. Cloth rests on these and skins to them. */
export interface BodyPart extends Capsule {
  bone: BodyBone;
}

/** What clothes lie on: a part of him, or flesh that is stretched from one bone to another, as over his shoulder blade when he reaches. */
export interface FleshPart extends BodyPart {
  /** What carries its `to` end, where that isn't `bone` too. */
  toBone?: BodyBone;
}

/** A capsule lying across the trunk. */
export function across(bone: BodyBone, y: number, z: number, halfWidth: number, radius: number): BodyPart {
  return { bone, from: [-halfWidth, y, z], to: [halfWidth, y, z], fromRadius: radius, toRadius: radius };
}

export function part(bone: BodyBone, from: Vec3, to: Vec3, fromRadius: number, toRadius: number): BodyPart {
  return { bone, from, to, fromRadius, toRadius };
}

export function stretched(bone: BodyBone, toBone: BodyBone, from: Vec3, to: Vec3, fromRadius: number, toRadius: number): FleshPart {
  return { bone, toBone, from, to, fromRadius, toRadius };
}

/** Where a pose puts the two ends of a part. */
export function endsOf({ bone, toBone = bone, from, to }: FleshPart, matrices: readonly Matrix4[]): [Vector3, Vector3] {
  return [new Vector3(...from).applyMatrix4(matrices[BONE_INDEX[bone]]!), new Vector3(...to).applyMatrix4(matrices[BONE_INDEX[toBone]]!)];
}

interface SideHelper {
  name: 'L' | 'R';
  at: (x: number, y: number, z: number) => Vec3;
}

/** The same parts on his left and his right. */
export function bothSides<Part extends BodyPart>(build: (side: SideHelper) => Part[]): Part[] {
  return [
    ...build({ name: 'L', at: (x, y, z) => [x, y, z] }),
    ...build({ name: 'R', at: (x, y, z) => [-x, y, z] }),
  ];
}

/** Distance, in metres, over which one body part hands cloth over to the next. */
const JOINT_SOFTNESS = 0.045;

/** Makes clothes follow whichever parts of the body they lie on. `body` stands as it did when the clothes were cut. */
export function bindToBody(positions: Float32Array, body: readonly BodyPart[]): SkinWeights {
  const influences = body.map(({ bone, from, to, fromRadius, toRadius }) => ({
    bone: BONE_INDEX[bone],
    distance: (x: number, y: number, z: number) => taperedCapsule(x, y, z, ...from, ...to, fromRadius, toRadius),
  }));
  return bindToInfluences(positions, influences, JOINT_SOFTNESS);
}
