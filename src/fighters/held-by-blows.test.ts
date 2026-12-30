// @module-tag slow
import { describe, expect, it } from 'vitest';
import { across } from '../fight/presence';
import type { Press } from '../match/contestant';
import type { Match } from '../match/match';
import { STEP, STRING } from '../match/rules';
import { MEN, letPass, matchOf, nobody, playing, toRound, until } from './matches';

/** The longest anybody may be kept from doing anything by blows that follow each other, in seconds: he is on the floor for the last of it. */
const LONGEST = 4;
/** What the other one hits with, over and over. */
const STRINGS: Record<string, readonly Press[]> = {
  lights: ['light'], heavies: ['heavy'], 'lights into a heavy': ['light', 'light', 'heavy'], 'a light into a heavy': ['light', 'heavy'], 'a heavy into lights': ['heavy', 'light', 'light'],
};
/** How long he waits between two presses, in seconds. */
const BEATS = [0.12, 0.19, 0.27];

const cases = Object.entries(MEN).flatMap(([name, corner]) => (['in the open', 'with his back to the end of the stage'] as const).map((where) => ({ name, corner, where })));

describe.each(cases)('someone $name hits $where', ({ corner, where }) => {
  const other = across(corner);
  const middle = where === 'in the open' ? 0 : corner === 0 ? 3.45 : -3.45;

  describe.each(['standing', 'low'] as const)('%s', (stance) => {
    it.each(Object.keys(STRINGS))('gets to guard himself however long it goes on: %s', (string) => {
      for (const beat of BEATS) {
        const presses = STRINGS[string]!;
        let next = 0;
        const hitter = playing((time) => {
          const due = Math.floor(time / beat);
          return { walk: 'towards', crouch: stance === 'low', presses: due >= next ? [presses[next++ % presses.length]!] : [] };
        });
        // He guards himself as soon as he can, once the first one has landed.
        const match: Match = matchOf(corner, hitter, playing(() => (match.blows.length > 0 ? { walk: 'away', crouch: stance === 'low' } : {})));
        toRound(match, corner, { apart: 1, middle, side: corner === 0 ? 'left' : 'right' });
        let [held, longest] = [0, 0];
        letPass(match, 4.5, () => {
          match.health[other] = Math.max(match.health[other], 50);
          held = match.men[other].isFree || match.blows.at(-1)?.guarded ? 0 : held + STEP;
          longest = Math.max(longest, held);
        });
        expect(match.blows.length, `every ${beat} s`).toBeGreaterThan(0);
        expect(longest, `every ${beat} s`).toBeLessThan(LONGEST);
        expect(Math.max(...match.blows.map(({ inARow }) => inARow)), `every ${beat} s`).toBeLessThanOrEqual(STRING + 1);
      }
    }, 20_000);
  });

  it('can jump over the other out of there', () => {
    if (where === 'in the open') return;
    const match = matchOf(other, playing((time) => ({ walk: time < 0.6 ? 'towards' : undefined, presses: Math.abs(time - 0.1) < STEP / 2 ? ['jump'] : [] })), nobody);
    toRound(match, corner, { apart: 1, middle, side: corner === 0 ? 'left' : 'right' });
    const before = Math.sign(match.men[0].place - match.men[1].place);
    letPass(match, 1.8);
    expect(Math.sign(match.men[0].place - match.men[1].place)).toBe(-before);
  });
});

describe.each(Object.entries(MEN))('what %s starts with a light', (_, corner) => {
  /** How many blows of a string find the other man before he can do anything. */
  const lands = (presses: readonly [number, Press][]) => {
    const todo = [...presses];
    const match = matchOf(corner, playing((time) => ({ presses: todo.length > 0 && time >= todo[0]![0] ? [todo.shift()![1]] : [] })));
    toRound(match, corner, { apart: 1 });
    letPass(match, 2);
    return Math.max(...match.blows.map(({ inARow }) => inARow));
  };

  it('goes on with a light or a heavy pressed in time', () => {
    expect(lands([[0, 'light'], [0.22, 'light']])).toBe(2);
    expect(lands([[0, 'light'], [0.22, 'heavy']])).toBe(2);
  });

  it('does not when it is pressed too late', () => {
    for (const next of ['light', 'heavy'] as const) expect(lands([[0, 'light'], [0.75, next]])).toBe(1);
  });
});

it('a man who has been hit can hit back before the next blow, once a string is over', () => {
  const match = matchOf(0, playing((time) => ({ presses: Math.abs(time - 0.1) < STEP / 2 ? ['light'] : [] })), playing(() => ({ presses: ['light'] })));
  toRound(match, 0, { apart: 1 });
  until(match, () => match.blows.some(({ by }) => by === 1), 2);
});
