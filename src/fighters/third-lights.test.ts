import { describe, expect, it } from 'vitest';
import { FACINGS } from '../character/facing';
import { Touch } from '../character/touch';
import { across, type Corner } from '../fight/presence';
import { nearness } from '../geometry/capsule';
import { playedFrom, shownOn } from './landings';
import { MEN, letPass, matchOf, toRound } from './matches';
import { FRAME, no6tna, xiaoPang } from './men';

/*
 * The third light of a string is thrown at the head. The two before it have bent the other man, and lower than ever if the first was powered by
 * smoke, but that is where his head is then, and where the fist ends: not beside it, with the forearm across his mouth.
 */

const BY_CORNER = [xiaoPang, no6tna] as const;
/** When the first is asked for, once the smoke is in him, in seconds of the round, and the others after it. */
const [FIRST, APART] = [2.6, [0.2, 0.25, 0.3]];
/** How long before the first he steps in, in seconds. */
const STEPS_IN = [0, 0.3];
/** How far off the head the fist may be a few pictures after it has landed, in metres. */
const [ON_IT, PICTURES] = [0.02, 3];

/** How far off his skull the fist is a few pictures after the third of a string has landed, in metres, or nothing if it doesn't. */
function thirdOff({ corner, isPowered, side, stepsIn, apart }: { corner: Corner; isPowered: boolean; side: (typeof FACINGS)[number]; stepsIn: number; apart: number }): number | null {
  const string = { [FIRST]: 'light', [FIRST + apart]: 'light', [FIRST + 2 * apart]: 'light' } as const;
  const match = matchOf(corner, playedFrom({
    presses: isPowered ? { 0.3: 'trick', ...string } : string,
    holds: (time) => (time > FIRST - stepsIn && time < FIRST ? { walk: 'towards' } : {}),
  }));
  toRound(match, corner, { apart: 1, side });
  const touch = new Touch(BY_CORNER);
  const pass = (): void => {
    touch.release();
    letPass(match, FRAME);
    touch.follow(FRAME);
  };
  const [me, him] = [BY_CORNER[corner], BY_CORNER[across(corner)]];
  while (match.blows.length < 3 && match.phase.time < FIRST + 1.5) pass();
  if (match.blows.length < 3) return null;
  for (let i = 0; i < PICTURES; i++) pass();
  const [fist] = shownOn(me, me.strikesWith!);
  const off = Math.min(...shownOn(him, him.partsIn('head').filter(({ bone }) => bone === 'head')).map((skull) => nearness(fist!, skull).apart));
  touch.release();
  return off;
}

describe.each(Object.entries(MEN) as [string, Corner][])('the third light of a string of %s', (_, corner) => {
  it.each([true, false])('ends on the head of the other man, with the first powered by smoke: %s', (isPowered) => {
    const strings = FACINGS.flatMap((side) => STEPS_IN.flatMap((stepsIn) => APART.flatMap((apart) => {
      const off = thirdOff({ corner, isPowered, side, stepsIn, apart });
      return off === null ? [] : [{ what: `from the ${side}, stepping in for ${stepsIn} s, ${apart} s apart`, off }];
    })));
    expect(strings.length).toBeGreaterThan(0);
    expect(strings.filter(({ off }) => off > ON_IT)).toEqual([]);
  }, 60_000);
});
