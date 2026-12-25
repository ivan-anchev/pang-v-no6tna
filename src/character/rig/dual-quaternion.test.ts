import { expect, it } from 'vitest';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { bendPoints, toRigids } from './dual-quaternion';

const turned = (angle: number) => new Matrix4().makeRotationX(angle);
const halfEach = { indices: Uint16Array.of(0, 1, 0, 0), weights: Float32Array.of(0.5, 0.5, 0, 0) };

it('does to a point held by one bone what that bone does', () => {
  const matrix = new Matrix4().compose(new Vector3(0.3, -1, 2), new Quaternion().setFromEuler(new Euler(0.4, 2.8, -1)), new Vector3(1, 1, 1));
  const [x, y, z] = bendPoints(Float32Array.of(0.1, 0.2, 0.3), { indices: Uint16Array.of(0, 0, 0, 0), weights: Float32Array.of(1, 0, 0, 0) }, toRigids([matrix]));
  const expected = new Vector3(0.1, 0.2, 0.3).applyMatrix4(matrix);
  expect(expected.distanceTo(new Vector3(x, y, z))).toBeLessThan(1e-6);
});

it.each([0.5, 1.5, 2.5, 3])('keeps a limb as thick as it was where one half is twisted %s radians', (twist) => {
  const [x, y, z] = bendPoints(Float32Array.of(0, 0.05, 0), halfEach, toRigids([turned(0), turned(twist)]));
  expect(Math.hypot(x!, y!, z!)).toBeCloseTo(0.05, 6);
});
