import { Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { across } from '../body/body-part';
import { BONE_NAMES } from '../rig/skeleton';
import { keepOutside } from './keep-outside';

/** His skin is 13 cm in front of the middle of him. */
const BODY = [across('hips', 0.95, 0, 0.08, 0.13)];
const STANDING = BONE_NAMES.map(() => new Matrix4());
const TRUNK = new Uint8Array(1);
const inFront = (z: number) => Float32Array.of(0, 0.95, z);

describe('keeping cloth outside him', () => {
  it('puts back out what was moved into him', () => {
    const [, , z] = keepOutside(inFront(0.11), inFront(0.15), TRUNK, BODY, STANDING);
    expect(z).toBeGreaterThan(0.13);
    expect(z).toBeLessThan(0.15);
  });

  it('leaves cloth that only came nearer to him', () => {
    expect(keepOutside(inFront(0.135), inFront(0.2), TRUNK, BODY, STANDING)).toEqual(inFront(0.135));
  });

  it('pushes nothing further out than it was, as where two parts of him squeeze it', () => {
    const [, , z] = keepOutside(inFront(0.11), inFront(0.12), TRUNK, BODY, STANDING);
    expect(z).toBeCloseTo(0.12, 3);
  });
});
