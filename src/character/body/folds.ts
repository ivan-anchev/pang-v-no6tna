import { Matrix4, Vector3 } from 'three';
import { clamp, smoothstep } from '../../geometry/sdf';
import { BIND_JOINTS, BONE_INDEX, BONE_NAMES, type BodyBone } from '../rig/skeleton';
import type { SkinWeights } from '../rig/skinning';
import { limb } from './limb';

/**
 * Where a limb folds, the flesh of its two halves meets and each presses the other flat, half-way between them. Bones alone
 * would carry one half through the other, and cut both off along a hard line.
 */
interface Fold {
  /** The joints above the fold, at it and below it. */
  joints: readonly [BodyBone, BodyBone, BodyBone];
  /** Which side of the limb is inside when it is folded: 1 the front, -1 the back. */
  inside: 1 | -1;
}

const FOLDS: readonly Fold[] = [
  { joints: ['upperArmL', 'forearmL', 'handL'], inside: 1 },
  { joints: ['upperArmR', 'forearmR', 'handR'], inside: 1 },
  { joints: ['thighL', 'shinL', 'footL'], inside: -1 },
  { joints: ['thighR', 'shinR', 'footR'], inside: -1 },
];
export const FOLD_COUNT = FOLDS.length;

/** How far from being flat the rim of the pressed part is, in metres. */
export const FOLD_SOFTNESS = 0.004;

/** Skin is inside the fold from the first of these on, and wholly at the second: how far round to that side of the bone it is. */
const INSIDE = { from: 0.05, whole: 0.6 };
/** How far from the joint the halves can touch, in metres: whole up to the first, not at all beyond the second. */
const TOUCHES = { whole: 0.13, none: 0.2 };
/** Skin within this of the plane between the halves, in metres, lies in the bottom of the fold, and is pressed less and less towards it. */
const BOTTOM = 0.012;

/** For each vertex of a body in its bind pose, which fold it is at and how much it is pressed there: above 0 on the upper half, below 0 on the lower. */
export function foldShares(positions: Float32Array, skin: SkinWeights): Float32Array {
  const out = new Float32Array((positions.length / 3) * 2);
  const planes = foldPlanes(BONE_NAMES.map(() => new Matrix4()));
  FOLDS.forEach(({ joints: [above, at], inside }, fold) => {
    const { point, towardsUpper } = planes[fold]!;
    const upper = limb(above, at);
    for (let v = 0; v < out.length / 2; v++) {
      const held = heldBy(above, skin, v) + heldBy(at, skin, v);
      if (held === 0) continue;
      const place = new Vector3().fromArray(positions, v * 3);
      const { front, away } = upper.at(...place.toArray());
      const beyond = place.sub(point).dot(towardsUpper);
      const share = held * smoothstep(INSIDE.from, INSIDE.whole, (inside * front) / away) * (1 - smoothstep(TOUCHES.whole, TOUCHES.none, Math.abs(beyond)));
      if (share > 0) out.set([fold, share * clamp(beyond / BOTTOM, -1, 1)], v * 2);
    }
  });
  return out;
}

function heldBy(bone: BodyBone, { indices, weights }: SkinWeights, vertex: number): number {
  let share = 0;
  for (let slot = vertex * 4; slot < vertex * 4 + 4; slot++) if (indices[slot] === BONE_INDEX[bone]) share += weights[slot]!;
  return share;
}

/** Half-way between the two halves of a limb: a point on it, and the way from there to the upper half. */
export interface FoldPlane {
  point: Vector3;
  towardsUpper: Vector3;
}

/** One for each fold, from what takes each bone from the bind pose to where it is. */
export function foldPlanes(matrices: readonly Matrix4[]): FoldPlane[] {
  return FOLDS.map(({ joints: [above, at, below] }) => {
    const [top, joint, end] = [above, at, below].map((name) => new Vector3(...BIND_JOINTS[name])) as [Vector3, Vector3, Vector3];
    const [upper, lower] = [matrices[BONE_INDEX[above]]!, matrices[BONE_INDEX[at]]!];
    const point = joint.clone().applyMatrix4(lower);
    const [up, down] = [top.applyMatrix4(upper).sub(point).normalize(), end.applyMatrix4(lower).sub(point).normalize()];
    return { point, towardsUpper: up.sub(down).normalize() };
  });
}

/** What the graphics card does to each vertex once the bones have carried it, here for tests. */
export function pressFolds(points: Float32Array, shares: Float32Array, planes: readonly FoldPlane[]): void {
  const at = new Vector3();
  for (let v = 0; v < points.length / 3; v++) {
    const [fold, share] = [shares[v * 2]!, shares[v * 2 + 1]!];
    if (share === 0) continue;
    const { point, towardsUpper } = planes[fold]!;
    at.fromArray(points, v * 3);
    const clear = at.clone().sub(point).dot(towardsUpper) * Math.sign(share);
    at.addScaledVector(towardsUpper, share * FOLD_SOFTNESS * Math.log1p(Math.exp(-clear / FOLD_SOFTNESS))).toArray(points, v * 3);
  }
}
