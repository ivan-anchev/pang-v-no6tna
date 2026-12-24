import { Matrix4, Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { standingBody } from '../../fighters/no6tna/body/standing';
import { bendPoints, toRigids } from '../rig/dual-quaternion';
import { BIND_JOINTS, BONE_NAMES, type BodyBone, type BoneName } from '../rig/skeleton';
import { foldPlanes, foldShares, pressFolds } from './folds';

const body = standingBody();
const shares = foldShares(body.positions, body.skin);

/** Turns everything from a joint down, `by` radians towards the front. */
function folded(moved: RegExp, at: BodyBone, by: number): Matrix4[] {
  const joint = new Vector3(...BIND_JOINTS[at]);
  const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -by);
  const matrix = new Matrix4().makeRotationFromQuaternion(turn).setPosition(joint.clone().sub(joint.clone().applyQuaternion(turn)));
  return BONE_NAMES.map((name: BoneName) => (moved.test(name) ? matrix : new Matrix4()));
}

/** How deep any skin wholly inside a fold is in the other half of its limb, in metres. */
function deepest(matrices: Matrix4[]): number {
  const points = bendPoints(body.positions, body.skin, toRigids(matrices));
  const planes = foldPlanes(matrices);
  pressFolds(points, shares, planes);
  let depth = 0;
  for (let v = 0; v < points.length / 3; v++) {
    const [fold, share] = [shares[v * 2]!, shares[v * 2 + 1]!];
    if (Math.abs(share) < 0.99) continue;
    const { point, towardsUpper } = planes[fold]!;
    depth = Math.max(depth, -Math.sign(share) * new Vector3().fromArray(points, v * 3).sub(point).dot(towardsUpper));
  }
  return depth;
}

it.each([0.7, 1.4, 2, 2.4])('keeps the two halves of an arm and a leg out of each other when folded %s radians', (by) => {
  expect(deepest(folded(/^(forearm|wristTwist|hand|thumb|index|middle|ring|little)\d?L$/, 'forearmL', by))).toBeLessThan(0.001);
  expect(deepest(folded(/^(shin|foot|toes)R$/, 'shinR', -by))).toBeLessThan(0.001);
});

it('leaves a straight limb as it is', () => {
  const [straight, pressed] = [body.positions.slice(), body.positions.slice()];
  pressFolds(pressed, shares, foldPlanes(BONE_NAMES.map(() => new Matrix4())));
  const furthest = straight.reduce((most, n, i) => Math.max(most, Math.abs(n - pressed[i]!)), 0);
  expect(furthest).toBeLessThan(0.004);
});
