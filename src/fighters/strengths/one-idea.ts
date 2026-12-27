import { describe, expect, it } from 'vitest';
import type { Corner } from '../../fight/presence';
import { Computer } from '../../match/computer';
import type { Driver } from '../../match/driver';
import { CHEEKY, PATIENT } from '../../match/skills';
import { MEN, every, matchOf, playing, until, type Plays } from '../matches';

/*
 * How the computer fares against someone else, over many matches. These take minutes, so each kind of match has a test file of its own, and they are played side by side.
 */

/** Longer than any match, in seconds. */
const LONGEST = 600;

/** Plays a whole match. Returns whether whoever sits in that corner won it. */
export function isWonBy(corner: Corner, mine: Driver, others: Driver): boolean {
  const match = matchOf(corner, mine, others);
  until(match, () => match.phase.name === 'finished', LONGEST);
  return match.hasWon(corner);
}

/** How long so many matches may take on a machine that others work on as well, in milliseconds. On one that is free it is a tenth of that. */
export const lastsAtMost = (matches: number): number => 60_000 + 60_000 * matches;

const TRIES = 10;
/** How many of those someone with one idea loses at least. */
const LOSES = { medium: 6, hard: 9 } as const;

/** People with one idea: they walk at the other man, and do the same thing again and again, so many seconds apart. */
export function loses(what: string, presses: NonNullable<Plays['presses']>, apart: number): void {
  describe.each(Object.entries(LOSES) as [keyof typeof LOSES, number][])(`someone who only walks forward and ${what}, against %s`, (strength, least) => {
    it.each(Object.entries(MEN))(`as %s loses at least ${least} times in ${TRIES}`, (_, corner) => {
      const lost = Array.from({ length: TRIES }, (_, seed) => {
        const mashing = playing((time) => ({ walk: 'towards', presses: every(time, apart) ? presses : [] }));
        return !isWonBy(corner, mashing, new Computer(strength, corner === 0 ? CHEEKY : PATIENT, seed + 1));
      }).filter(Boolean).length;
      expect(lost).toBeGreaterThanOrEqual(least);
    }, lastsAtMost(TRIES));
  });
}
