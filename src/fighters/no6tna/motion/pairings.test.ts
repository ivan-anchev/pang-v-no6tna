// @module-tag slow
import { describe, expect, it } from 'vitest';
import { FACINGS } from '../../../character/facing';
import type { ActName } from '../../../character/motion/move-set';
import type { AskedLegs } from '../../../character/motion/legs';
import { JOLT, expectToBeClean, expectToReelCleanly } from '../../../character/testing/clean';
import { hold, press, struck, type Input, type Sample } from '../../../character/testing/performance';
import { BLOWS } from '../../../character/testing/blows';
import { jointClearance, limbClearance, lowestSole } from './testing/clearance';
import { performer } from './testing/performer';

/** Metres the joint keeps off him, and its ember, which burns. A forearm may press into his shirt or his thigh as he falls, and as he pushes himself up from the floor. */
const CLEAR = { joint: 0.02, ember: 0.025, limb: -0.033 };
/** While a blow throws his arms about, they may press into his shirt, and so may the joint, a little and for a moment. */
const THROWN_ABOUT = { joint: -0.01, ember: -0.01, limb: -0.036 };

/** Metres a sole may sink into the floor for a moment as it leaves it or lands. */
const SINKS = 0.016;

/** Gets his legs doing each thing at some moment, and keeps them at it. */
const LEGS = {
  stand: (at) => hold(at, {}),
  'walk-forward': (at) => hold(at, { walk: 'forward' }),
  'walk-back': (at) => hold(at, { walk: 'back' }),
  crouch: (at) => hold(at, { crouch: true }),
  jump: (at) => press(at, 'jump'),
} satisfies Partial<Record<AskedLegs, (at: number) => Input>>;
const LEGS_NAMES = Object.keys(LEGS) as (keyof typeof LEGS)[];
const ACTS: Record<ActName, { over: number }> = { light: { over: 0.3 }, heavy: { over: 0.63 }, trick: { over: 1.85 }, 'special-up': { over: 0.8 }, 'special-ahead': { over: 0.75 } };
const ACT_NAMES = Object.keys(ACTS) as ActName[];
/** When to do something else, seconds after the act began. */
const LATER = [0.03, 0.12, 0.24, 0.42, 0.6];

/** Nothing he does is thrown about, and neither his limbs nor the joint run into the rest of him or the floor. */
function expectToHoldTogether(samples: readonly Sample[], struckAt: readonly number[] = []): void {
  if (struckAt.length > 0) expectToReelCleanly(samples, struckAt);
  else expectToBeClean(samples);
  samples.filter((_, i) => i % 6 === 0).forEach(({ posture, pose, time }) => {
    performer.rig.apply(posture);
    const least = struckAt.some((at) => time > at && time < at + JOLT) ? THROWN_ABOUT : CLEAR;
    const { joint, ember } = jointClearance(performer.rig, { withHead: pose.stickToLips[0] === 0 });
    expect(joint, `joint at ${time}`).toBeGreaterThan(least.joint);
    expect(ember, `ember at ${time}`).toBeGreaterThan(least.ember);
    const { value, limb } = limbClearance(performer.rig);
    expect(value, `${limb} at ${time}`).toBeGreaterThan(least.limb);
    expect(lowestSole(performer.rig), `sole at ${time}`).toBeGreaterThan(-SINKS);
  });
}

describe.each(FACINGS)('facing %s', (facing) => {
  const perform = (inputs: readonly Input[], seconds: number) => performer.perform(inputs, seconds, facing);

  describe.each(LEGS_NAMES)('with his legs in a %s', (legs) => {
    const starts = legs === 'jump' ? [0.03, 0.12, 0.25, 0.42] : [0.37, 0.5];

    it.each(ACT_NAMES)('does a %s without a fault', (act) => {
      for (const start of starts) expectToHoldTogether(perform([LEGS[legs](0), press(start, act)], start + ACTS[act].over + 0.5));
    });

    it.each(ACT_NAMES.flatMap((act) => LEGS_NAMES.map((next) => [act, next] as const)))('goes on from a %s through a change to a %s', (act, next) => {
      for (const later of LATER.filter((time) => time < ACTS[act].over)) {
        expectToHoldTogether(perform([LEGS[legs](0), press(starts[0]!, act), LEGS[next](starts[0]! + later)], starts[0]! + Math.max(ACTS[act].over, later + 0.8) + 0.2));
      }
    });

    it.each(ACT_NAMES.flatMap((first) => ACT_NAMES.map((second) => [first, second] as const)))('passes from a %s into a %s', (first, second) => {
      for (const later of [0.06, 0.2, 0.5, 0.75].filter((time) => time < ACTS[first].over)) {
        expectToHoldTogether(perform([LEGS[legs](0), press(starts[0]!, first), press(starts[0]! + later, second)], starts[0]! + later + ACTS[second].over + 0.3));
      }
    });

    it.each(Object.entries(BLOWS))('reels from a blow %s in the middle of anything, and then from another', (_, blow) => {
      for (const act of ACT_NAMES) for (const later of [0.1, 0.4]) {
        const [first, second] = [starts[0]! + later, starts[0]! + later + 0.13];
        expectToHoldTogether(perform([LEGS[legs](0), press(starts[0]!, act), struck(first, blow), struck(second, blow)], second + 1.6), [first, second]);
      }
    });
  });
});
