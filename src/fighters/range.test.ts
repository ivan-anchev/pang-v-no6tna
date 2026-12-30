// @module-tag slow
import { describe, expect, it } from 'vitest';
import { FACINGS, opposite } from '../character/facing';
import type { Stance } from '../character/motion/act';
import type { Held } from '../character/motion/legs';
import { RANGE, type Blow } from '../character/motion/range';
import { hold, press, type Input } from '../character/testing/performance';
import { rangeOf } from '../character/testing/range';
import { NEAREST } from './men';
import type { MoveSet } from '../character/motion/move-set';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { NO6TNA, XIAO_PANG } from './opponents';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';

/** The most two men's ranges may differ, and one man's from what it is meant to be, in metres. */
const SAME = 0.03;
const FITTED = 0.045;

const BLOWS = ['light', 'heavy'] as const satisfies readonly Blow[];
const ON_THE_FLOOR = BLOWS.flatMap((blow) => (['standing', 'low'] as const).map((stance) => [blow, stance] as const));
/** Longer than any blow takes, in seconds. */
const LASTS = 0.6;
/** How long he has been down when he strikes from there, in seconds. */
const DOWN_FOR = 0.3;
/** When in a jump on the spot he may strike, in seconds. One that comes later has to wait for the floor, if it is a kick. */
const ALOFT_FOR = Array.from({ length: 12 }, (_, i) => i * 0.02);

/** What is pressed, and for how many seconds it is worth watching: until there is no weight behind it any more. */
type Strike = readonly [inputs: readonly Input[], seconds: (moves: MoveSet) => number];

const onTheFloor = (blow: Blow, stance: Exclude<Stance, 'airborne'>, walk: Held['walk'] = null): Strike => (
  stance === 'low' ? [[hold(0, { crouch: true, walk }), press(DOWN_FOR, blow)], () => DOWN_FOR + LASTS] : [[hold(0, { walk }), press(0, blow)], ({ acts }) => acts[blow][0]!.standing.spentBy ?? LASTS]
);
const inAJump = (blow: Blow): Strike[] => ALOFT_FOR.map((time) => [[press(0, 'jump'), press(time, blow)], () => time + LASTS]);

describe.each(FACINGS)('with Xiao Pang facing %s and No6tna across from him', (facing) => {
  /** Xiao Pang's and No6tna's, with whichever of the strikes goes furthest. */
  const rangesOf = (blow: Blow, ...strikes: readonly Strike[]) => [
    Math.max(...strikes.map(([inputs, seconds]) => rangeOf(blow, inputs, seconds(XIAO_PANGS), facing, XIAO_PANG, NO6TNA, NEAREST))),
    Math.max(...strikes.map(([inputs, seconds]) => rangeOf(blow, inputs, seconds(NO6TNAS), opposite(facing), NO6TNA, XIAO_PANG, NEAREST))),
  ] as const;
  const expectBoth = ([xiaoPangs, no6tnas]: readonly [number, number], metres: number) => {
    expect(Math.abs(xiaoPangs - no6tnas), `${xiaoPangs} and ${no6tnas}`).toBeLessThan(SAME);
    for (const range of [xiaoPangs, no6tnas]) expect(Math.abs(range - metres), `${range} for ${metres}`).toBeLessThan(FITTED);
  };

  it.each(ON_THE_FLOOR)('a %s reaches as far from either of them: %s', (blow, stance) => {
    const { onTheSpot, steps } = RANGE[blow][stance];
    expectBoth(rangesOf(blow, onTheFloor(blow, stance)), onTheSpot + steps);
  });

  it.each(BLOWS)('a %s in a jump on the spot reaches as far from either of them', (blow) => {
    expectBoth(rangesOf(blow, ...inAJump(blow)), RANGE[blow].airborne.onTheSpot);
  }, 20_000);

  // A quick punch on his way back is thrown on the walk: `on-the-move.test.ts` has that.
  it.each(ON_THE_FLOOR.filter(([blow, stance]) => blow === 'heavy' || stance === 'low'))('a %s is thrown on the spot when he is held back, and reaches as far from either: %s', (blow, stance) => {
    expectBoth(rangesOf(blow, onTheFloor(blow, stance, 'back')), RANGE[blow][stance].onTheSpot);
  });

  it.each(BLOWS)('a standing %s touches the other man from as near as they get', (blow) => {
    for (const range of rangesOf(blow, onTheFloor(blow, 'standing', blow === 'heavy' ? 'back' : null))) expect(range).toBeGreaterThan(NEAREST);
  });
});

describe.each(FACINGS)('facing %s', (facing) => {
  /** How much further forward a blow leaves a man. */
  const gained = (blow: Blow, stance: 'standing' | 'low', walk: Held['walk']) => [XIAO_PANG, NO6TNA].map(({ performer }) => {
    const [inputs] = onTheFloor(blow, stance, walk);
    const over = inputs.at(-1)!.at + 0.02;
    return performer.perform([...inputs, hold(over, {})], over + 1.4, facing).at(-1)!.place;
  });

  it.each(['standing', 'low'] as const)('a heavy takes either of them as far forward, and nowhere when he is held back: %s', (stance) => {
    for (const metres of gained('heavy', stance, null)) expect(metres).toBeCloseTo(RANGE.heavy[stance].steps, 2);
    for (const metres of gained('heavy', stance, 'back')) expect(metres).toBeCloseTo(0, 2);
  });

  it.each(['standing', 'low'] as const)('a light leaves either of them where he was: %s', (stance) => {
    for (const walk of stance === 'low' ? [null, 'back'] as const : [null]) for (const metres of gained('light', stance, walk)) expect(metres).toBeCloseTo(0, 2);
  });
});
