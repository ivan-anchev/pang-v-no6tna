// @module-tag slow
import { describe, expect, it } from 'vitest';
import { BETWEEN_HIS_LIPS, HEAD_SPACE } from '../head-seat';
import type { ActName } from '../../../character/motion/move-set';
import type { Legs } from '../../../character/motion/legs';
import { deviceClearance, stickEndTo } from './testing/clearance';
import { expectToBeClean, expectToReelCleanly } from '../../../character/testing/clean';
import { BLOWS } from '../../../character/testing/blows';
import { furthestApart, hold, press, struck, type Input, type Sample } from '../../../character/testing/performance';
import { perform } from './testing/performance';

const SLEEVE_THICKNESS = 0.03;
const FRAME = 1 / 60;

/** Gets his legs doing each thing at some moment, and keeps them at it. */
const LEGS = {
  stand: (at) => hold(at, {}),
  'walk-forward': (at) => hold(at, { walk: 'forward' }),
  'walk-back': (at) => hold(at, { walk: 'back' }),
  crouch: (at) => hold(at, { crouch: true }),
  jump: (at) => press(at, 'jump'),
  leap: (at) => press(at, 'special-up'),
} satisfies Partial<Record<Legs, (at: number) => Input>>;
type AskedLegs = keyof typeof LEGS;
const LEGS_NAMES = Object.keys(LEGS) as AskedLegs[];
/** What takes him off the floor breaks off a smoke, and waits until he is back on it. */
const isLeaving = (legs: AskedLegs) => legs === 'jump' || legs === 'leap';
const startOn = (legs: AskedLegs) => (isLeaving(legs) ? 0.08 : 0.5);
/** His leap is none of what his hands do. */
type Acting = Exclude<ActName, 'special-up'>;
const ACTS: Record<Acting, { lands: number; over: number }> = { light: { lands: 0.1, over: 0.3 }, heavy: { lands: 0.27, over: 0.7 }, trick: { lands: 0.21, over: 2.05 }, 'special-ahead': { lands: 0.43, over: 1.03 } };
const STRIKES_WITH = { light: 'handR', heavy: 'handR', 'special-ahead': 'upperArmR' } as const;
/** He is through with a heavy sooner when he throws it off the floor, with no step to come back from. */
const overFrom = (act: Acting, legs: AskedLegs) => (act === 'heavy' && isLeaving(legs) ? 0.5 : ACTS[act].over);
/** When a heavy lands from each stance, in seconds. */
const HEAVY_LANDS: Partial<Record<AskedLegs, number>> = { crouch: 0.217, jump: 0.18 };
/** Longer than any of them takes from when it is pressed, in seconds. */
const WATCHED = 2.8;
const ACT_NAMES = Object.keys(ACTS) as Acting[];

/** What his legs do instead of what they were doing: he steps into a heavy, and all of him goes into a charge. */
const legsStoppedBy = (act: Acting, legs: AskedLegs): Legs | undefined => ((act === 'heavy' || act === 'special-ahead') && !isLeaving(legs) ? 'strike' : undefined);
/** He charges with both feet on the floor, and has forgotten about it by the time he lands. */
const actsFrom = (legs: AskedLegs) => ACT_NAMES.filter((act) => !(act === 'special-ahead' && isLeaving(legs)));

function expectRoomForTheIqos(samples: readonly Sample[]): void {
  const now = samples.filter((_, i) => i % 4 === 0);
  // While he smokes it goes to his face, and only has to miss the rest of him.
  const clearances = now.map(({ doing, pose }) => deviceClearance(pose, { withHead: doing.hands !== 'trick' && pose.stickToLips[0] === 0 }));
  expect(Math.min(...clearances)).toBeGreaterThan(SLEEVE_THICKNESS);
}

describe.each(LEGS_NAMES)('with his legs in a %s', (legs) => {
  const START = startOn(legs);
  const plain = perform([LEGS[legs](0)], WATCHED);

  describe.each(actsFrom(legs))('a %s', (act) => {
    const [{ lands }, over] = [ACTS[act], overFrom(act, legs)];
    const samples = perform([LEGS[legs](0), press(START, act)], WATCHED);
    const acting = samples.filter(({ doing }) => doing.hands === act);

    it('runs its full course', () => {
      expect(acting[0]!.time).toBeCloseTo(START, 2);
      expect(acting.at(-1)!.time - START).toBeCloseTo(over, 1);
    });

    const stops = legsStoppedBy(act, legs);
    if (stops)
      it('stops his legs for as long as it takes', () => {
        expect(acting.every(({ doing }) => doing.legs === stops)).toBe(true);
        expect(samples.find(({ time }) => time > START + over + 0.05)!.doing.legs).toBe(legs);
      });
    else
      it('lets his legs carry on as they were', () => {
        expect(samples.map(({ doing }) => doing.legs)).toEqual(plain.map(({ doing }) => doing.legs));
        expect(samples.at(-1)!.place).toBeCloseTo(plain.at(-1)!.place, 6);
      });

    it('moves him visibly within two frames of the press', () => {
      const frames = Math.round((START + 2 * FRAME) * 240);
      expect(furthestApart(samples[frames]!.joints, plain[frames]!.joints)).toBeGreaterThan(0.008);
    });

    if (act === 'trick')
      it('meets his lips', () => {
        const drawing = acting.filter(({ pose }) => pose.stickToLips[0] > 0.999);
        expect(drawing[0]!.time - START).toBeLessThan(lands * 1.2);
        for (const { pose } of drawing) expect(stickEndTo(HEAD_SPACE.toCharacter(BETWEEN_HIS_LIPS), pose)).toBeLessThan(0.004);
      });
    else
      it('lands in time, out in front of him', () => {
        const ahead = (i: number) => samples[i]!.joints[STRIKES_WITH[act]].z - plain[i]!.joints.hips.z;
        const fists = samples.map((_, i) => ahead(i));
        const furthest = Math.max(...fists);
        expect(furthest).toBeGreaterThan(0.6);
        expect(samples[fists.findIndex((fist) => fist > furthest - 0.04)]!.time - START).toBeLessThan(lands * 1.25);
      });

    it('is clean, and keeps the IQOS off him', () => {
      expectToBeClean(samples);
      expectRoomForTheIqos(samples);
    });

    it.each(LEGS_NAMES)('goes on through a change to a %s', (next) => {
      // A second take-off waits for the first to be over; that one belongs to the presses.
      const longest = isLeaving(legs) && isLeaving(next) ? 0.4 : over;
      for (const later of [0.03, 0.09, 0.16, 0.24, 0.32, 0.42, 0.6].filter((time) => time < longest)) {
        const changed = perform([LEGS[legs](0), press(START, act), LEGS[next](START + later)], START + Math.max(over, later + 0.8) + 0.2);
        const cutShort = act === 'trick' && isLeaving(next) && !isLeaving(legs);
        const end = changed.filter(({ doing }) => doing.hands === act).at(-1)!.time - START;
        expect(end).toBeCloseTo(cutShort ? later : over, 1);
        expectToBeClean(changed);
        expectRoomForTheIqos(changed);
      }
    });
  });

  if (isLeaving(legs))
    it('forgets a charge he asks for well before he lands', () => {
      const samples = perform([LEGS[legs](0), press(START, 'special-ahead')], WATCHED);
      expect(samples.some(({ doing }) => doing.hands === 'special-ahead')).toBe(false);
    });

  it.each(LEGS_NAMES)('passes into a %s cleanly', (next) => {
    for (const later of [0.03, 0.08, 0.13, 0.19, 0.26, 0.34, 0.45, 0.6]) {
      const changed = perform([LEGS[legs](0), LEGS[next](later)], later + 0.9);
      expectToBeClean(changed);
      expectRoomForTheIqos(changed);
    }
  });

  it.each(Object.entries(BLOWS))('reels from a blow %s in the middle of anything, and then from another', (_, blow) => {
    for (const act of ACT_NAMES) for (const later of [0.1, 0.4]) {
      const [first, second] = [START + later, START + later + 0.13];
      const samples = perform([LEGS[legs](0), press(START, act), struck(first, blow), struck(second, blow)], second + 1.6);
      expectToReelCleanly(samples, [first, second]);
      expectRoomForTheIqos(samples);
    }
  });
});

describe('the punches of each stance', () => {
  const landed = (legs: AskedLegs, act: 'light' | 'heavy') => {
    const start = startOn(legs);
    const samples = perform([LEGS[legs](0), press(start, act)], 1.2);
    return samples.find(({ time }) => time >= start + (act === 'heavy' ? HEAVY_LANDS[legs] ?? ACTS.heavy.lands : ACTS[act].lands))!.joints;
  };

  it.each(['light', 'heavy'] as const)('sends a crouched %s at the body', (act) => {
    const { handR } = landed('crouch', act);
    expect(handR.y).toBeLessThan(landed('stand', act).handR.y - 0.35);
    expect(handR.y).toBeGreaterThan(0.7);
  });

  it.each(['light', 'heavy'] as const)('sends a %s from the air downwards', (act) => {
    const { handR, upperArmR } = landed('jump', act);
    expect(upperArmR.y - handR.y).toBeGreaterThan(0.25);
  });
});

describe('from one thing his hands do into another', () => {
  it.each(LEGS_NAMES)('is clean with his legs in a %s', (legs) => {
    const start = startOn(legs);
    for (const [first, second, later] of [
      ['trick', 'light', 0.05], ['trick', 'light', 0.2], ['trick', 'light', 0.35], ['trick', 'heavy', 0.12], ['trick', 'heavy', 0.4], ['trick', 'heavy', 0.62], ['trick', 'light', 0.9],
      ['light', 'light', 0.15], ['light', 'heavy', 0.15], ['light', 'heavy', 0.22], ['light', 'trick', 0.25], ['heavy', 'light', 0.7],
    ] as const) {
      const samples = perform([LEGS[legs](0), press(start, first), press(start + later, second)], start + later + 1.2);
      expect(samples.some(({ doing }) => doing.hands === second && first !== second) || first === second, `${first} into ${second} at ${later}`).toBe(true);
      expectToBeClean(samples);
      expectRoomForTheIqos(samples);
    }
  });
});
