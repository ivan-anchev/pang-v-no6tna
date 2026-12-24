import { describe, expect, it } from 'vitest';
import { BETWEEN_HIS_LIPS, headToCharacter } from '../../../character/head/head-space';
import type { ActName } from '../../../character/motion/move-set';
import type { Legs } from '../../../character/motion/legs';
import { deviceClearance, stickEndTo } from './testing/clearance';
import { furthestApart, furthestSlide, hold, perform, press, roughness, worstPop, type Input, type Sample } from './testing/performance';

const SLEEVE_THICKNESS = 0.03;
const PLANTED = 0.005;
const FRAME = 1 / 60;

/** Gets his legs doing each thing at some moment, and keeps them at it. */
const LEGS: Record<Legs, (at: number) => Input> = {
  stand: (at) => hold(at, {}),
  'walk-forward': (at) => hold(at, { walk: 'forward' }),
  'walk-back': (at) => hold(at, { walk: 'back' }),
  crouch: (at) => hold(at, { crouch: true }),
  jump: (at) => press(at, 'jump'),
  leap: (at) => press(at, 'leap'),
};
/** What takes him off the floor breaks off a smoke, and waits until he is back on it. */
const isLeaving = (legs: Legs) => legs === 'jump' || legs === 'leap';
const startOn = (legs: Legs) => (isLeaving(legs) ? 0.08 : 0.5);
const LEGS_NAMES = Object.keys(LEGS) as Legs[];
const ACTS: Record<ActName, { lands: number; over: number }> = { light: { lands: 0.1, over: 0.3 }, heavy: { lands: 0.33, over: 0.75 }, trick: { lands: 0.25, over: 1.5 } };
const ACT_NAMES = Object.keys(ACTS) as ActName[];

/** No joint leaves its own path for a sample, nothing is flung about, and his feet stay where they stand and out of the floor. */
function expectToBeClean(samples: readonly Sample[]): void {
  const { moved, turned } = worstPop(samples);
  expect(moved.value, `${moved.joint} pops at ${moved.time}`).toBeLessThan(0.0025);
  expect(turned.value, `${turned.joint} pops at ${turned.time}`).toBeLessThan(0.02);
  const { speed, turn } = roughness(samples);
  expect(speed.value, `${speed.joint} at ${speed.time}`).toBeLessThan(31);
  expect(turn.value, `${turn.joint} at ${turn.time}`).toBeLessThan(65);
  expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  expect(Math.min(...samples.map(({ pose }) => Math.min(pose.footL[1], pose.footR[1])))).toBeGreaterThan(-0.001);
}

function expectRoomForTheIqos(samples: readonly Sample[]): void {
  const now = samples.filter((_, i) => i % 4 === 0);
  // While he smokes it goes to his face, and only has to miss the rest of him.
  const clearances = now.map(({ doing, pose }) => deviceClearance(pose, { withHead: doing.hands !== 'trick' && pose.stickToLips[0] === 0 }));
  expect(Math.min(...clearances)).toBeGreaterThan(SLEEVE_THICKNESS);
}

describe.each(LEGS_NAMES)('with his legs in a %s', (legs) => {
  const START = startOn(legs);
  const plain = perform([LEGS[legs](0)], 2.4);

  describe.each(ACT_NAMES)('a %s', (act) => {
    const { lands, over } = ACTS[act];
    const samples = perform([LEGS[legs](0), press(START, act)], 2.4);
    const acting = samples.filter(({ doing }) => doing.hands === act);

    it('runs its full course while his legs carry on as they were', () => {
      expect(acting[0]!.time).toBeCloseTo(START, 2);
      expect(acting.at(-1)!.time - START).toBeCloseTo(over, 1);
      expect(samples.map(({ doing }) => doing.legs)).toEqual(plain.map(({ doing }) => doing.legs));
      expect(samples.at(-1)!.place).toBeCloseTo(plain.at(-1)!.place, 6);
    });

    it('moves him visibly within two frames of the press', () => {
      const frames = Math.round((START + 2 * FRAME) * 240);
      expect(furthestApart(samples[frames]!.joints, plain[frames]!.joints)).toBeGreaterThan(0.012);
    });

    if (act === 'trick')
      it('meets his lips', () => {
        const drawing = acting.filter(({ pose }) => pose.stickToLips[0] > 0.999);
        expect(drawing[0]!.time - START).toBeLessThan(lands * 1.1);
        for (const { pose } of drawing) expect(stickEndTo(headToCharacter(BETWEEN_HIS_LIPS), pose)).toBeLessThan(0.004);
      });
    else
      it('lands in time, out in front of him', () => {
        const ahead = (i: number) => samples[i]!.joints.handR.z - plain[i]!.joints.hips.z;
        const fists = samples.map((_, i) => ahead(i));
        const furthest = Math.max(...fists);
        expect(furthest).toBeGreaterThan(0.6);
        expect(samples[fists.findIndex((fist) => fist > furthest - 0.02)]!.time - START).toBeLessThan(lands * 1.1);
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

  it.each(LEGS_NAMES)('passes into a %s cleanly', (next) => {
    for (const later of [0.03, 0.08, 0.13, 0.19, 0.26, 0.34, 0.45, 0.6]) {
      const changed = perform([LEGS[legs](0), LEGS[next](later)], later + 0.9);
      expectToBeClean(changed);
      expectRoomForTheIqos(changed);
    }
  });
});

describe('the punches of each stance', () => {
  const landed = (legs: Legs, act: 'light' | 'heavy') => {
    const start = startOn(legs);
    const samples = perform([LEGS[legs](0), press(start, act)], 1.2);
    return samples.find(({ time }) => time >= start + ACTS[act].lands)!.joints;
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
