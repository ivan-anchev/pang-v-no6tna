import { describe, expect, it } from 'vitest';
import { BETWEEN_HIS_LIPS, HEAD_SPACE } from '../../head-seat';
import type { Doing } from '../../../../character/motion/animator';
import { GUARD } from '../guard';
import { FLOOR_LIMIT } from '../../../../character/motion/legs';
import { deviceClearance, kneesToBelly, stickEndTo } from '../testing/clearance';
import { PLANTED } from '../../../../character/testing/clean';
import { deepestLull, furthestApart, furthestSlide, hold, press, roughness, speedsOf, worstPop, type Sample } from '../../../../character/testing/performance';
import { perform } from '../testing/performance';
import { WALK_BACK, WALK_FORWARD } from './walk';

const during = (samples: readonly Sample[], doing: Partial<Doing>) =>
  samples.filter((sample) => Object.entries(doing).every(([half, what]) => sample.doing[half as keyof Doing] === what));
const heightOfHead = ({ joints }: Sample) => joints.head.y;
const at = (samples: readonly Sample[], time: number) => samples.find((sample) => sample.time >= time - 1e-9)!;

/** How far clothes stand off the body. */
const SLEEVE_THICKNESS = 0.03;
/** Metres a joint may be off its own path in one sample. */
const UNSEEN = 0.002;

describe.each([['forward', 1, 2.2], ['back', -1, 1.5]] as const)('walking %s', (walk, way, speed) => {
  const samples = perform([hold(0, { walk })], 2);
  const reached = (time: number) => at(samples, time).joints.hips.z * way;

  it('is on its way at once, and covers the ground it should', () => {
    expect(reached(0.1) - reached(0)).toBeGreaterThan(0.03);
    expect((reached(1.8) - reached(0.6)) / 1.2).toBeGreaterThan(speed * 0.95);
    expect((reached(1.8) - reached(0.6)) / 1.2).toBeLessThan(speed * 1.05);
  });

  it('plants every step: a foot on the floor stays where it is', () => {
    expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  });

  it('skims the floor between steps, and never crosses its feet', () => {
    expect(Math.max(...samples.map(({ pose }) => Math.min(pose.footL[1], pose.footR[1])))).toBeLessThan(0.03);
    expect(Math.min(...samples.map(({ joints }) => joints.footL.z - joints.footR.z))).toBeGreaterThan(0.15);
  });

  it('runs from one step into the next without a stutter', () => {
    const { moved } = worstPop(samples);
    expect(moved.value, `${moved.joint} at ${moved.time}`).toBeLessThan(UNSEEN);
    const { push, twist } = roughness(samples);
    expect(push.value, push.joint).toBeLessThan(260);
    expect(twist.value, twist.joint).toBeLessThan(900);
  });

  it('swings each foot through in one sweep', () => {
    const { duration } = walk === 'forward' ? WALK_FORWARD : WALK_BACK;
    const second = samples.filter(({ time }) => time > duration && time < duration * 2);
    // Each foot also rolls on its ball while the other steps, which is a small movement of its own.
    for (const foot of ['footL', 'footR'] as const) expect(deepestLull(speedsOf(second, foot)), foot).toBeLessThan(1.05);
  });

  it.each([0.4, 0.45, 0.5, 0.55, 0.6, 0.65])('stops within 0.12 s when let go at %s s, back in his guard', (letGo) => {
    const stopping = perform([hold(0, { walk }), hold(letGo, {})], letGo + 1.4);
    const rests = stopping.at(-1)!;
    expect(rests.doing.legs).toBe('stand');
    expect(rests.pose.footL[2] - rests.pose.footR[2]).toBeCloseTo(GUARD.footL[2] - GUARD.footR[2], 3);
    const hipsLater = (time: number) => at(stopping, letGo + time).pose.hips[2] + at(stopping, letGo + time).place;
    // He rocks from foot to foot as he stands.
    expect(Math.abs(hipsLater(0.13) - hipsLater(1.2))).toBeLessThan(0.05);
    expect(furthestSlide(stopping)).toBeLessThan(PLANTED);
  });

  it('stops at the edge of the floor, and a jump that way lands inside it', () => {
    const wandering = perform([hold(0, { walk }), ...[4, 4.8, 5.6].map((time) => press(time, 'jump'))], 7);
    expect(Math.max(...wandering.map(({ place }) => place * way))).toBeLessThanOrEqual(FLOOR_LIMIT + 0.01);
    expect(wandering.at(-1)!.place * way).toBeGreaterThan(FLOOR_LIMIT - 0.5);
  });
});

it('walks back differently from forward run in reverse', () => {
  const [forward, back] = (['forward', 'back'] as const).map((walk) => perform([hold(0, { walk })], 1.2));
  const firstUp = (samples: Sample[]) => samples.find(({ pose }) => Math.max(pose.footL[1], pose.footR[1]) > 0.005)!;
  expect(firstUp(forward!).pose.footL[1]).toBeGreaterThan(0);
  expect(firstUp(back!).pose.footR[1]).toBeGreaterThan(0);
});

describe.each([['on the spot', null, 0], ['forward', 'forward', 1.6], ['back', 'back', -1.3]] as const)('a jump %s', (_, walk, distance) => {
  const samples = perform([hold(0, { walk }), press(0, 'jump'), hold(0.05, {})], 1.4);
  const jumping = during(samples, { legs: 'jump' });
  const lowestFoot = ({ pose }: Sample) => Math.min(pose.footL[1], pose.footR[1]);

  it('takes 0.89 s from the press until he has recovered', () => {
    expect(jumping.at(-1)!.time).toBeCloseTo(0.89, 1);
  });

  it('has both feet off the floor within 0.1 s of the press', () => {
    expect(jumping.find((sample) => lowestFoot(sample) > 0.002)!.time).toBeLessThan(0.1);
  });

  it('is well off the floor at the top, and lands into bent knees', () => {
    const top = jumping.reduce((best, sample) => (sample.joints.hips.y > best.joints.hips.y ? sample : best));
    expect(lowestFoot(top)).toBeGreaterThan(0.2);
    expect(Math.min(...jumping.filter(({ time }) => time > top.time).map(({ joints }) => joints.hips.y))).toBeLessThan(GUARD.hips[1] - 0.1);
  });

  it('rises and falls quicker than a real man, but not by twice', () => {
    const airborne = jumping.filter((sample) => lowestFoot(sample) > 0.02);
    const seconds = airborne.at(-1)!.time - airborne[0]!.time;
    const middle = at(jumping, (airborne.at(-1)!.time + airborne[0]!.time) / 2);
    const rise = middle.pose.hips[1] - airborne[0]!.pose.hips[1];
    const free = (9.81 * seconds ** 2) / 8;
    expect(rise).toBeGreaterThan(free);
    expect(rise).toBeLessThan(free * 2);
  });

  it('carries him that far and leaves his feet planted where they land', () => {
    expect(samples.at(-1)!.place).toBeCloseTo(distance, 2);
    expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  });

  it('moves every joint without a stutter', () => {
    const { moved } = worstPop(samples);
    expect(moved.value, `${moved.joint} at ${moved.time}`).toBeLessThan(UNSEEN);
  });
});

describe('the split leap', () => {
  const samples = perform([press(0, 'special-up')], 1.4);
  const leaping = during(samples, { legs: 'leap' });
  const top = leaping.reduce((best, sample) => (sample.pose.hips[1] > best.pose.hips[1] ? sample : best));
  /** How far a leg is from level, in radians, from the hips to the ankle. */
  const slope = ({ joints }: Sample, foot: 'footL' | 'footR') => Math.asin((joints.hips.y - joints[foot].y) / joints.hips.distanceTo(joints[foot]));
  const isSplit = (sample: Sample) => slope(sample, 'footL') < 0.35 && slope(sample, 'footR') < 0.35;

  it('takes 0.82 s, and is off the floor within 0.08 s of the press', () => {
    expect(leaping.at(-1)!.time).toBeCloseTo(0.82, 1);
    expect(leaping.find(({ pose }) => Math.min(pose.footL[1], pose.footR[1]) > 0.002)!.time).toBeLessThan(0.08);
  });

  it('opens into a full split at the top, front leg ahead and back leg behind, and holds it', () => {
    expect(isSplit(top)).toBe(true);
    expect(top.joints.footL.z - top.joints.hips.z).toBeGreaterThan(0.75);
    expect(top.joints.hips.z - top.joints.footR.z).toBeGreaterThan(0.75);
    for (const [hip, knee, foot] of [['hips', 'shinL', 'footL'], ['hips', 'shinR', 'footR']] as const) {
      const bend = top.joints[knee].clone().sub(top.joints[hip]).angleTo(top.joints[foot].clone().sub(top.joints[knee]));
      expect(bend).toBeLessThan(0.4);
    }
    expect(leaping.filter(isSplit).length / 240).toBeGreaterThan(0.15);
  });

  it('carries his chest and head up over it, arms long, one ahead of him and the IQOS in the one behind', () => {
    const { head, hips, handR, handL, upperArmR, upperArmL } = top.joints;
    expect(Math.abs(head.z - hips.z)).toBeLessThan(0.1);
    expect(top.doing.hands).toBe('open-arms');
    expect(handR.z - upperArmR.z).toBeGreaterThan(0.45);
    expect(upperArmL.z - handL.z).toBeGreaterThan(0.25);
    expect(handL.distanceTo(upperArmL)).toBeGreaterThan(0.5);
    expect(top.pose.wristL[1]).toBeGreaterThan(hips.y + 0.5);
  });

  it('lands on the front foot into a bent knee, and leaves his feet where they land', () => {
    const down = leaping.filter(({ time, pose }) => time > top.time && pose.footL[1] < 0.0015);
    expect(down[0]!.pose.footR[1]).toBeGreaterThan(0.1);
    expect(Math.min(...down.map(({ pose }) => pose.hips[1]))).toBeLessThan(GUARD.hips[1] - 0.12);
    expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  });

  it('goes forward, and on the spot when he is held back', () => {
    expect(samples.at(-1)!.place).toBeCloseTo(1.4, 2);
    expect(perform([hold(0, { walk: 'back' }), press(0.001, 'special-up'), hold(0.05, {})], 1.4).at(-1)!.place).toBeCloseTo(0, 1);
  });

  it('moves every joint without a stutter', () => {
    const { moved } = worstPop(samples);
    expect(moved.value, `${moved.joint} at ${moved.time}`).toBeLessThan(UNSEEN);
  });
});

describe('the crouch', () => {
  const samples = perform([hold(0, { crouch: true }), hold(2, {})], 3.4);
  const down = samples.filter(({ time }) => time > 0.8 && time < 2);

  it('is down 0.1 s after the press and up 0.12 s after the release', () => {
    const height = (time: number) => at(samples, time).pose.hips[1];
    expect(height(0.1)).toBeLessThan(height(1.5) + 0.02);
    expect(height(2.12)).toBeGreaterThan(height(3) - 0.01);
  });

  it('stays down while held, breathes there, and comes back to his guard', () => {
    expect(down.every(({ doing }) => doing.legs === 'crouch')).toBe(true);
    expect(Math.max(...down.map(heightOfHead))).toBeLessThan(heightOfHead(samples[0]!) - 0.3);
    expect(Math.max(...down.map(heightOfHead)) - Math.min(...down.map(heightOfHead))).toBeGreaterThan(0.002);
    expect(furthestApart(samples.at(-1)!.joints, perform([], 3.4).at(-1)!.joints)).toBeLessThan(0.001);
  });

  it('keeps his weight over his feet and his belly off his thighs', () => {
    for (const { joints, pose } of down) {
      const middle = (joints.hips.z + joints.chest.z) / 2;
      expect(middle).toBeGreaterThan(joints.footR.z);
      expect(middle).toBeLessThan(joints.footL.z);
      expect(kneesToBelly(pose)).toBeGreaterThan(0.05);
    }
  });

  it('leaves his feet where they were, and is smooth down and up', () => {
    expect(furthestSlide(samples)).toBeLessThan(PLANTED);
    const { moved } = worstPop(samples);
    expect(moved.value, `${moved.joint} at ${moved.time}`).toBeLessThan(UNSEEN);
  });
});

describe('the smoke', () => {
  const samples = perform([press(0, 'trick')], 2.6);
  const smoking = during(samples, { hands: 'trick' });
  const lips = HEAD_SPACE.toCharacter(BETWEEN_HIS_LIPS);
  const drawing = smoking.filter(({ pose }) => pose.stickToLips[0] > 0.999);

  it('takes 2.05 s and ends in his guard', () => {
    expect(smoking.at(-1)!.time).toBeCloseTo(2.05, 1);
    expect(furthestApart(samples.at(-1)!.joints, perform([], 2.6).at(-1)!.joints)).toBeLessThan(0.001);
  });

  it('has the stick between his closed lips after 0.21 s, for one long draw', () => {
    expect(drawing[0]!.time).toBeLessThan(0.23);
    expect(drawing.length / 240).toBeGreaterThan(0.4);
    expect(drawing.length / 240).toBeLessThan(0.55);
    for (const { pose } of drawing) {
      expect(stickEndTo(lips, pose)).toBeLessThan(0.004);
      expect(pose.mouth[0]).toBeGreaterThan(0.95);
    }
  });

  it('breathes out through pursed lips, mostly with the hand already home', () => {
    const exhaling = smoking.filter(({ pose }) => pose.mouth[2] > 0.05);
    expect(exhaling[0]!.time).toBeGreaterThan(drawing.at(-1)!.time);
    const home = exhaling.filter(({ pose }) => Math.hypot(...GUARD.wristL.map((value, axis) => value - pose.wristL[axis]!)) < 0.05);
    expect(home.length / exhaling.length).toBeGreaterThan(0.75);
    for (const { pose } of exhaling) expect(stickEndTo(lips, pose)).toBeGreaterThan(0.14);
    expect(exhaling[Math.floor(exhaling.length / 2)]!.pose.mouth[1]).toBeGreaterThan(0.9);
  });

  it('brings the hand up in one movement and takes it down in one', () => {
    const between = (from: number, to: number) => speedsOf(samples.filter(({ time }) => time > from && time < to), 'handL');
    expect(deepestLull(between(0, 0.4))).toBeLessThan(0.12);
    expect(deepestLull(between(0.7, 1.05))).toBeLessThan(0.12);
  });
});

it('keeps the IQOS clear of his body in every move of his legs', () => {
  const clearance = (inputs: Parameters<typeof perform>[0], seconds: number) =>
    Math.min(...perform(inputs, seconds).map(({ pose }) => deviceClearance(pose)));
  expect(clearance([hold(0, { walk: 'forward' })], 1.1)).toBeGreaterThan(SLEEVE_THICKNESS);
  expect(clearance([hold(0, { walk: 'back' })], 1.2)).toBeGreaterThan(SLEEVE_THICKNESS);
  expect(clearance([hold(0, { walk: 'forward' }), press(0, 'jump')], 1)).toBeGreaterThan(SLEEVE_THICKNESS);
  expect(clearance([hold(0, { crouch: true }), hold(1, {})], 1.5)).toBeGreaterThan(SLEEVE_THICKNESS);
});
