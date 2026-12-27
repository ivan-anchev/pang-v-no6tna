import { describe, expect, it } from 'vitest';
import type { Doing } from '../../../character/motion/animator';
import { RANGE } from '../../../character/motion/range';
import { hold, press, type Input } from '../../../character/testing/performance';
import { perform } from './testing/performance';

const doingAt = (inputs: Input[], time: number): Doing => perform(inputs, time + 0.01).at(-1)!.doing;
/** When his hands start on something, from the first time it is asked for. */
const startsOf = (inputs: Input[], seconds: number, wanted: string) => {
  const samples = perform(inputs, seconds);
  return samples.filter(({ doing }, i) => i > 0 && doing.hands === wanted && samples[i - 1]!.doing.hands !== wanted).map(({ time }) => time);
};

describe('a smoke', () => {
  it.each(['light', 'heavy'] as const)('is broken off at once by a %s', (punch) => {
    const samples = perform([press(0, 'trick'), press(0.4, punch)], 0.8);
    expect(samples.find(({ time }) => time >= 0.4)!.doing.hands).toBe(punch);
    expect(samples.at(-1)!.pose.mouth.every((share) => Math.abs(share) < 1e-6)).toBe(true);
    expect(samples.at(-1)!.pose.stickToLips[0]).toBe(0);
  });

  it('is broken off at once by a jump, but can be started in the air', () => {
    expect(doingAt([press(0, 'trick'), press(0.4, 'jump')], 0.41)).toEqual({ legs: 'jump', hands: 'guard' });
    expect(doingAt([press(0, 'jump'), press(0.1, 'trick')], 0.4)).toEqual({ legs: 'jump', hands: 'trick' });
  });
});

describe('a leap', () => {
  it('breaks off a smoke to open his arms, and lets any act take them back', () => {
    expect(doingAt([press(0, 'trick'), press(0.4, 'special-up')], 0.41)).toEqual({ legs: 'leap', hands: 'open-arms' });
    for (const act of ['light', 'heavy', 'trick'] as const)
      expect(doingAt([press(0, 'special-up'), press(0.2, act)], 0.21)).toEqual({ legs: 'leap', hands: act });
  });

  it('leaves a punch alone', () => {
    expect(doingAt([press(0, 'light'), press(0.1, 'special-up')], 0.2)).toEqual({ legs: 'leap', hands: 'light' });
  });

  it('can be asked for a little before a jump is over, and passes into a held crouch as he lands', () => {
    expect(doingAt([press(0, 'jump'), press(0.75, 'special-up')], 0.95).legs).toBe('leap');
    expect(doingAt([press(0, 'special-up'), hold(0.3, { crouch: true })], 0.65).legs).toBe('crouch');
  });
});

describe('a light punch', () => {
  it.each(['light', 'heavy'] as const)('chains into a %s once it is out', (next) => {
    const samples = perform([press(0, 'light'), press(0.1, next)], 0.6);
    const second = samples.findIndex(({ time }) => time >= 0.2);
    expect(samples[second - 2]!.doing.hands).toBe('light');
    // Before the first punch would have been over, the second is on its way out.
    const late = samples.find(({ time }) => time >= 0.4)!;
    expect(late.doing.hands).toBe(next);
  });
});

describe('a press that comes a little early', () => {
  it('is kept for 0.2 s and plays as soon as the move before is over', () => {
    const [start] = startsOf([press(0, 'heavy'), press(0.56, 'light')], 1.3, 'light');
    expect(start).toBeCloseTo(0.7, 2);
  });

  it('is forgotten when he is busy for longer than that', () => {
    expect(startsOf([press(0, 'heavy'), press(0.4, 'light')], 1.4, 'light')).toEqual([]);
  });

  it('is replaced by a later one', () => {
    const inputs = [press(0, 'heavy'), press(0.6, 'light'), press(0.65, 'trick')];
    expect(startsOf(inputs, 1.4, 'light')).toEqual([]);
    expect(startsOf(inputs, 1.4, 'trick')).toHaveLength(1);
  });

  it('makes him jump again as soon as he has recovered', () => {
    const samples = perform([press(0, 'jump'), press(0.65, 'jump')], 1.2);
    expect(samples.find(({ time }) => time > 0.95)!.pose.footL[1]).toBeGreaterThan(0.02);
  });
});

describe('what is held', () => {
  it('goes on under a light that he walks into', () => {
    const samples = perform([hold(0, { walk: 'forward' }), press(0.2, 'light')], 1.4);
    expect(new Set(samples.map(({ doing }) => doing.legs))).toEqual(new Set(['walk-forward']));
  });

  it('is carried into a heavy, further in or still away', () => {
    for (const [walk, metres] of [['forward', RANGE.heavy.standing.steps + 0.35], ['back', -0.2]] as const) {
      const samples = perform([hold(0, { walk }), press(0.3, 'heavy')], 1.2);
      const strike = samples.filter(({ doing }) => doing.legs === 'strike');
      const from = samples.find(({ time }) => time >= 0.3)!.joints.hips.z;
      expect(strike.at(-1)!.time - 0.3).toBeCloseTo(0.7, 1);
      expect(strike.at(-1)!.joints.hips.z - from, walk).toBeGreaterThan(metres - 0.06);
      expect(strike.at(-1)!.joints.hips.z - from, walk).toBeLessThan(metres + 0.06);
    }
  });

  it('takes him straight from landing into a crouch', () => {
    const samples = perform([press(0, 'jump'), hold(0.3, { crouch: true })], 1);
    const crouched = samples.find(({ doing }) => doing.legs === 'crouch')!;
    expect(crouched.time).toBeLessThan(0.76);
    const heights = samples.filter(({ time }) => time > 0.7).map(({ pose }) => pose.hips[1]);
    expect(Math.max(...heights.slice(1).map((height, i) => height - heights[i]!))).toBeLessThan(0.0005);
  });

  it('lets a crouch win over a walk, and the walk go on after it', () => {
    const inputs = [hold(0, { walk: 'forward' }), hold(0.3, { walk: 'forward', crouch: true }), hold(0.6, { walk: 'forward' })];
    expect(doingAt(inputs, 0.5).legs).toBe('crouch');
    expect(doingAt(inputs, 0.7).legs).toBe('walk-forward');
  });

  it('lets him jump out of a crouch', () => {
    expect(doingAt([hold(0, { crouch: true }), press(0.3, 'jump')], 0.35).legs).toBe('jump');
  });
});
