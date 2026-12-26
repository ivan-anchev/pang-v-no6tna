import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../geometry/sdf';
import { MOVES } from '../../fighters/xiao-pang/motion';
import { Countenance, type Actor } from './countenance';

/** A man on his guard whose face is made to do this: how hard he strains, how far his lids are down and how broadly he grins. */
const acting = (face: Vec3, suffers: Actor['suffers'] = null): Actor => ({ pose: { ...MOVES.guard, face }, doing: { hands: 'guard' }, suffers, drawsIn: 0, breathesOut: 0 });
const HIT_IN_THE_FACE: Actor['suffers'] = { zone: 'head', force: 'heavy', way: [0, 0, -1], ago: 0.05, isOut: false };

/** The face he makes in the end. */
function faceOf(actor: Actor, atRest: ConstructorParameters<typeof Countenance>[0]) {
  const countenance = new Countenance(atRest);
  countenance.settle(actor);
  return countenance.expression;
}

describe('the look a man has at rest', () => {
  const AT_REST = { atEase: 1, grin: 0.3, blink: -0.3 };

  it('is on him while nothing happens, and gone when he is hurt', () => {
    expect(faceOf(acting([0, 0, 0]), AT_REST)).toMatchObject({ atEase: 1, grin: 0.3 });
    const hurt = faceOf(acting([1.2, 1, 0], HIT_IN_THE_FACE), AT_REST);
    expect(hurt.wince).toBeGreaterThan(0.9);
    expect(hurt.grin).toBeLessThan(0.05);
  });

  it('gives way to a broader grin when he has something to grin about', () => {
    expect(faceOf(acting([0, 0, 0.7]), AT_REST).grin).toBeGreaterThan(0.9);
  });

  it('lets his lids shut all the way, however wide he holds them', () => {
    expect(faceOf(acting([0, 1, 0]), AT_REST).blink).toBeCloseTo(1);
    expect(faceOf(acting([0, 0, 0]), AT_REST).blink).toBeCloseTo(-0.3);
  });
});
