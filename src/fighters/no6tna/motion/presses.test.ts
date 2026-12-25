import { describe, expect, it } from 'vitest';
import { hold, press, type Input, type Sample } from '../../../character/testing/performance';
import { JUMP } from './moves/jump';
import { performer } from './testing/performer';

const { straight } = performer.waysRound;
/** From his take-off on, so often that no moment to press at is missed. */
const MOMENTS = Array.from({ length: 22 }, (_, i) => i * 0.03);
const jumpingThen = (at: number, inputs: readonly Input[]) => performer.perform([press(0, 'jump'), ...inputs], at + 1.3, straight).filter(({ time }) => time >= at);

/** How far his kicking foot gets from his hips, forward. */
const kickOf = (samples: readonly Sample[]) => Math.max(...samples.map(({ joints }) => joints.footL.z - joints.hips.z));
const firstOf = (samples: readonly Sample[], hands: string) => samples.find(({ doing }) => doing.hands === hands)?.time ?? Infinity;

describe('a press in a jump', () => {
  it.each(MOMENTS)('throws a kick right out when it is a heavy %f s in, no later than he lands', (at) => {
    const samples = jumpingThen(at, [press(at, 'heavy')]);
    expect(kickOf(samples)).toBeGreaterThan(0.55);
    expect(firstOf(samples, 'heavy')).toBeLessThan(Math.max(at, JUMP.lands) + 0.01);
  });

  it.each(MOMENTS)('starts a light or a hit at once %f s in', (at) => {
    for (const act of ['light', 'trick'] as const) expect(firstOf(jumpingThen(at, [press(at, act)]), act)).toBeLessThan(at + 0.01);
  });

  it('sweeps when he is held down as he lands', () => {
    const samples = jumpingThen(0.4, [hold(0.3, { crouch: true }), press(0.4, 'heavy')]);
    expect(kickOf(samples)).toBeGreaterThan(0.55);
    expect(Math.max(...samples.filter(({ doing }) => doing.legs === 'strike').map(({ joints }) => joints.footL.y))).toBeLessThan(0.5);
  });

  it('lets a later one take the place of a kick that waits for the floor', () => {
    const samples = jumpingThen(0.35, [press(0.35, 'heavy'), press(0.45, 'light')]);
    expect(firstOf(samples, 'light')).toBeLessThan(0.46);
    expect(firstOf(samples, 'heavy')).toBe(Infinity);
  });

  it('is forgotten when he is in the middle of a kick for longer than a moment', () => {
    const samples = jumpingThen(0.05, [press(0.05, 'heavy'), press(0.25, 'heavy')]);
    expect(samples.some(({ doing }) => doing.legs === 'strike')).toBe(false);
  });
});
