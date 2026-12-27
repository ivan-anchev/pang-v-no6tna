import { describe, expect, it } from 'vitest';
import { BIND_JOINTS } from '../rig/skeleton';
import { outOfWornShoe } from './shoes';

const [ANKLE_X, , ANKLE_Z] = BIND_JOINTS.footL;
const out = outOfWornShoe({ long: 1, forward: 0 });

describe('what is out of a shoe', () => {
  it('holds a foot, and lets nothing beside it through the shoe', () => {
    expect(out(ANKLE_X, 0.05, ANKLE_Z)).toBeLessThan(0);
    expect(out(ANKLE_X + 0.07, 0.05, ANKLE_Z)).toBeGreaterThan(0.01);
  });

  it('leaves an ankle and a shin above it as thick as they are', () => {
    for (const y of [0.15, 0.17, 0.25, 0.4]) {
      for (const [x, z] of [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.06]] as const) expect(out(ANKLE_X + x, y, ANKLE_Z + z)).toBeLessThan(0);
    }
  });

  it('is the same for both feet', () => {
    expect(out(-ANKLE_X - 0.03, 0.06, ANKLE_Z)).toBeCloseTo(out(ANKLE_X + 0.03, 0.06, ANKLE_Z), 6);
  });
});
