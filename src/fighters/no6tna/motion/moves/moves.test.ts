import { describe, expect, it } from 'vitest';
import { FACINGS } from '../../../../character/facing';
import { handToCharacter } from '../../../../character/hands/placement';
import type { Doing } from '../../../../character/motion/animator';
import { RANGE } from '../../../../character/motion/range';
import { placed } from '../../../../character/testing/clearance';
import { PLANTED, expectToBeClean } from '../../../../character/testing/clean';
import { deepestLull, furthestApart, furthestSlide, hold, press, speedsOf, type Input, type Joints, type Sample } from '../../../../character/testing/performance';
import { BETWEEN_HIS_LIPS, HEAD_SPACE } from '../../head-seat';
import { LIP_END } from '../../props/joint';
import { GUARD } from '../guard';
import { performer } from '../testing/performer';

const at = (samples: readonly Sample[], time: number) => samples.find((sample) => sample.time >= time - 1e-9)!;
const during = (samples: readonly Sample[], doing: Partial<Doing>) => samples.filter((sample) => Object.entries(doing).every(([half, what]) => sample.doing[half as keyof Doing] === what));
const lastsUntil = (samples: readonly Sample[], doing: Partial<Doing>) => during(samples, doing).at(-1)!.time;

describe.each(FACINGS)('facing %s', (facing) => {
  const perform = (inputs: readonly Input[], seconds: number) => performer.perform(inputs, seconds, facing);
  const resting = perform([], 0.1)[0]!;
  /** The foot behind him, which kicks, the one he stands on, and his empty hand. */
  const [kicking, standing, free] = facing === 'left' ? ['footL', 'footR', 'handL'] as const : ['footR', 'footL', 'handL'] as const;
  /** The first moment a foot is as far ahead as it gets, give or take a finger's breadth. */
  const landing = (samples: readonly Sample[], foot: 'footL' | 'footR') => {
    const furthest = Math.max(...samples.map(({ joints }) => joints[foot].z));
    return samples.find(({ joints }) => joints[foot].z > furthest - 0.02)!;
  };

  describe.each([['forward', 1, 2.7], ['back', -1, 1.9]] as const)('his walk %s', (walk, way, speed) => {
    const samples = perform([hold(0, { walk })], 2);

    it('goes as fast as he should from the start, on feet that stay where they land', () => {
      const reached = (time: number) => at(samples, time).joints.hips.z * way;
      expect(reached(0.1) - reached(0)).toBeGreaterThan(0.03);
      expect((reached(1.2) - reached(0.6)) / 0.6).toBeGreaterThan(speed * 0.95);
      expect((reached(1.2) - reached(0.6)) / 0.6).toBeLessThan(speed * 1.05);
      expect(furthestSlide(samples)).toBeLessThan(PLANTED);
    });

    it('stops from any moment of a step without dragging a foot', () => {
      for (let letGo = 0.3; letGo < 0.6; letGo += 0.0125) expect(furthestSlide(perform([hold(0, { walk }), hold(letGo, {})], letGo + 0.5)), `let go at ${letGo}`).toBeLessThan(PLANTED);
    });
  });

  it('is down in his crouch 0.10 s after the press', () => {
    const samples = perform([hold(0, { crouch: true })], 1);
    expect(at(samples, 0.1).pose.hips[1]).toBeLessThan(at(samples, 0.9).pose.hips[1] + 0.035);
    expect(at(samples, 0.9).joints.head.y).toBeLessThan(resting.joints.head.y - 0.3);
  });

  it('is up off the floor and back in his guard 0.86 s after a jump', () => {
    const samples = perform([press(0, 'jump')], 1.4);
    expect(lastsUntil(samples, { legs: 'jump' })).toBeCloseTo(0.86, 1);
    expect(Math.max(...samples.map(({ pose }) => Math.min(pose.footL[1], pose.footR[1])))).toBeGreaterThan(0.3);
    expectToBeClean(samples);
  });

  it('stays where he is when asked for a leap, which is none of his', () => {
    const samples = perform([press(0.1, 'leap')], 0.6);
    expect(samples.every(({ doing }) => doing.legs === 'stand' && doing.hands === 'guard')).toBe(true);
  });

  describe('his straight', () => {
    const LEGS = { standing: hold(0, {}), low: hold(0, { crouch: true }), airborne: press(0.4, 'jump') };
    const punch = (stance: keyof typeof LEGS) => perform([LEGS[stance], press(0.5, 'light')], 1.3);

    it.each(Object.keys(LEGS) as (keyof typeof LEGS)[])('is out in a tenth of a second and over in 0.3 s: %s', (stance) => {
      const samples = punch(stance);
      expect(lastsUntil(samples, { hands: 'light' }) - 0.5).toBeCloseTo(0.3, 1);
      const fists = samples.map(({ joints }) => joints[free].z - joints.hips.z);
      const reach = Math.max(...fists);
      expect(reach).toBeGreaterThan(0.55);
      expect(samples[fists.findIndex((fist) => fist > reach - 0.02)]!.time - 0.5).toBeLessThan(0.12);
    });

    it('starts at his hips and ends at his fist', () => {
      const samples = punch('standing').filter(({ time }) => time >= 0.5 && time < 0.65);
      const fastest = (joint: keyof Joints) => { const speeds = speedsOf(samples, joint); return samples[speeds.indexOf(Math.max(...speeds))]!.time; };
      expect(fastest('upperArmL')).toBeLessThan(fastest('forearmL') + 1e-6);
      expect(fastest('hips')).toBeLessThan(fastest(free));
    });
  });

  describe('his high kick', () => {
    const samples = perform([press(0, 'heavy')], 1.6);
    const landed = landing(during(samples, { hands: 'heavy' }), kicking);

    it('lands at 0.24 s and is over at 0.63 s', () => {
      expect(landed.time).toBeGreaterThan(0.21);
      expect(landed.time).toBeLessThan(0.28);
      expect(lastsUntil(samples, { legs: 'strike' })).toBeCloseTo(0.63, 1);
    });

    it('goes in on two quick steps of the other leg before the kicking one is up', () => {
      // A pose names his feet for a man who guards with his left.
      const [footStands, footKicks] = facing === 'left' ? ['footL', 'footR'] as const : ['footR', 'footL'] as const;
      const heights = samples.filter(({ time }) => time < 0.19).map(({ posture: { pose } }) => pose[footStands][1]);
      const steps = heights.filter((height, i) => i > 0 && height > 0.004 && heights[i - 1]! <= 0.004).length;
      expect(steps).toBe(2);
      expect(at(samples, 0.157).posture.pose[footStands][1]).toBeLessThan(0.002);
      expect(at(samples, 0.078).posture.pose[footKicks][1]).toBeLessThan(0.1);
    });

    it('swings from a bent knee to a straight one, as high as a man’s head', () => {
      const knee = (sample: Sample) => {
        const [thigh, shin] = kicking === 'footL' ? ['hips', 'shinL'] as const : ['hips', 'shinR'] as const;
        return sample.joints[shin].clone().sub(sample.joints[thigh]).angleTo(sample.joints[kicking].clone().sub(sample.joints[shin]));
      };
      expect(Math.max(...samples.filter(({ time }) => time > 0.12 && time < 0.2).map(knee))).toBeGreaterThan(1.9);
      expect(knee(landed)).toBeLessThan(0.5);
      expect(landed.joints[kicking].y).toBeGreaterThan(1.55);
    });

    it('turns his hips over on a foot that stays where it is', () => {
      const yaw = ({ posture: { pose } }: Sample) => pose.hipsTurn[1];
      expect(Math.abs(yaw(landed) - yaw(resting))).toBeGreaterThan(1.2);
      const stood = samples.filter(({ time }) => time > 0.165 && time < 0.43).map(({ joints }) => joints[standing]);
      expect(Math.max(...stood.map((place) => Math.hypot(place.x - stood[0]!.x, place.z - stood[0]!.z)))).toBeLessThan(0.12);
      expect(furthestSlide(samples)).toBeLessThan(PLANTED);
    });

    it('carries him forward, and nowhere when he is held back', () => {
      expect(samples.at(-1)!.place).toBeCloseTo(RANGE.heavy.standing.steps, 2);
      expect(perform([hold(0, { walk: 'back' }), press(0.002, 'heavy'), hold(0.05, {})], 1.4).at(-1)!.place).toBeCloseTo(0, 1);
    });

    it('sees it through whatever else is asked of his legs', () => {
      for (const input of [hold(0.2, { crouch: true }), hold(0.2, { walk: 'back' }), press(0.2, 'jump')]) {
        expect(lastsUntil(perform([press(0, 'heavy'), input], 1.6), { legs: 'strike' })).toBeCloseTo(0.63, 1);
      }
    });
  });

  it('sweeps the floor from a crouch', () => {
    const samples = perform([hold(0, { crouch: true }), press(0.4, 'heavy')], 1.7);
    const landed = landing(during(samples, { hands: 'heavy' }), kicking);
    expect(landed.time - 0.4).toBeCloseTo(0.2, 1);
    expect(landed.joints[kicking].y).toBeLessThan(0.35);
    expect(landed.joints[kicking].z - landed.joints.hips.z).toBeGreaterThan(0.7);
    expect(Math.max(...samples.filter(({ time }) => time > 0.4 && time < 1).map(({ joints }) => joints.head.y))).toBeLessThan(resting.joints.head.y - 0.3);
  });

  it('kicks out ahead of him in the air, and lands on both feet', () => {
    const samples = perform([press(0, 'jump'), press(0.12, 'heavy')], 1.4);
    const landed = landing(during(samples, { hands: 'heavy' }), kicking);
    expect(landed.time - 0.12).toBeLessThan(0.24);
    expect(landed.joints[kicking].z - landed.joints.hips.z).toBeGreaterThan(0.6);
    expect(landed.joints[kicking].y).toBeGreaterThan(1.2);
    expect(furthestApart(at(samples, 1.3).joints, at(perform([press(0, 'jump')], 1.4), 1.3).joints)).toBeLessThan(0.005);
  });

  describe('a hit from the joint', () => {
    const samples = perform([press(0, 'trick')], 2.4);
    const lipEnd = (sample: Sample) => {
      performer.rig.apply(sample.posture);
      return placed(performer.rig, 'handR', handToCharacter('R', LIP_END)).distanceTo(placed(performer.rig, 'head', HEAD_SPACE.toCharacter(BETWEEN_HIS_LIPS)));
    };
    const drawing = samples.filter(({ pose }) => pose.stickToLips[0] > 0.999);

    it('meets his lips within a quarter of a second, for one short draw', () => {
      expect(drawing[0]!.time).toBeLessThan(0.26);
      expect(drawing.length / 240).toBeGreaterThan(0.2);
      expect(drawing.length / 240).toBeLessThan(0.35);
      expect(Math.max(...drawing.map(lipEnd))).toBeLessThan(0.004);
    });

    it('meets them just as well walking, crouching and in the air', () => {
      for (const legs of [hold(0, { walk: 'forward' }), hold(0, { walk: 'back' }), hold(0, { crouch: true }), press(0.1, 'jump')]) {
        const now = perform([legs, press(0.15, 'trick')], 1).filter(({ pose, doing }) => pose.stickToLips[0] > 0.999 && doing.hands === 'trick');
        expect(now.length).toBeGreaterThan(40);
        expect(Math.max(...now.map(lipEnd))).toBeLessThan(0.004);
      }
    });

    it('is over in 1.65 s, his hand home for most of the breath out', () => {
      expect(lastsUntil(samples, { hands: 'trick' })).toBeCloseTo(1.65, 1);
      const exhaling = samples.filter(({ pose }) => pose.mouth[2] > 0.05);
      const home = exhaling.filter(({ pose }) => Math.hypot(...GUARD.wristL.map((value, axis) => value - pose.wristL[axis]!)) < 0.05);
      expect(home.length / exhaling.length).toBeGreaterThan(0.7);
    });

    it('takes his hand up in one movement and down in one', () => {
      const between = (from: number, to: number) => speedsOf(samples.filter(({ time }) => time > from && time < to), 'handR');
      expect(deepestLull(between(0, 0.35))).toBeLessThan(0.15);
      expect(deepestLull(between(0.52, 0.95))).toBeLessThan(0.15);
    });

    it('is broken off by a straight, a kick or a jump', () => {
      for (const cut of ['light', 'heavy', 'jump'] as const) expect(lastsUntil(perform([press(0, 'trick'), press(0.4, cut)], 1.5), { hands: 'trick' }), cut).toBeLessThan(0.42);
    });
  });
});
