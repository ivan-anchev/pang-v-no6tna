import { describe, expect, it } from 'vitest';
import { FACINGS, TOWARDS, opposite, type Facing } from '../character/facing';
import { across } from '../fight/presence';
import { FULL_HEALTH } from '../match/rules';
import { FLOOR, MEN, isAt, letPass, matchOf, playing, toRound, type Plays } from './matches';
import { bareFlesh, no6tna, xiaoPang } from './men';

const { 'Xiao Pang': XIAO_PANG, No6tna: NO6TNA } = MEN;

/** What wins rounds, by whom, and from how far off, in metres. */
const WINNERS = [
  { what: 'belly throw', by: XIAO_PANG, apart: 1, goes: { presses: ['light', 'heavy'] } },
  { what: 'throw by the ankles', by: NO6TNA, apart: 1, goes: { presses: ['light', 'heavy'] } },
  { what: 'shoulder charge', by: XIAO_PANG, apart: 1.5, goes: { walk: 'towards', presses: ['special'] } },
  { what: 'lunging kick', by: NO6TNA, apart: 1.5, goes: { walk: 'towards', presses: ['special'] } },
  { what: 'heavy to the head', by: XIAO_PANG, apart: 1.1, goes: { presses: ['heavy'] } },
  { what: 'high kick', by: NO6TNA, apart: 1.1, goes: { presses: ['heavy'] } },
] as const satisfies readonly { what: string; by: 0 | 1; apart: number; goes: Plays }[];
const GOES = 0.3;
/** Longer than it takes him to slide to a stop, in seconds. Time goes by slowly once he is beaten. */
const LIES = 7;
/** How much floor he takes up from where he counts as standing, his arms above his head, in metres. */
const TAKES = 1.8;

/** The end of the stage he has his back to, or none. */
const ENDS = [null, ...FACINGS] as const;
const called = (end: Facing | null) => (end ? `at the ${end} end` : 'in the middle');

describe.each(WINNERS)('a round won by the $what', ({ what, by, apart, goes }) => {
  const on = across(by);
  const man = on === XIAO_PANG ? xiaoPang : no6tna;

  /** Has him take it with so much health left. Returns how far that takes his hips, until he lies still, and how far it gets any of him from the middle of the stage, in metres. */
  function sent(health: number, end: Facing | null): { off: number; out: number } {
    const match = matchOf(by, playing((time) => (match.round === 1 && match.phase.name === 'fighting' && isAt(time, GOES) ? goes : undefined)));
    const side = opposite(end ?? 'right');
    toRound(match, by, { apart, side, middle: end ? TOWARDS[end] * (FLOOR.limit - apart / 2 - 0.05) : 0 });
    match.health[on] = health;
    const stood = match.men[on].whereIs('hips')[0];
    let [off, out, looks] = [0, 0, 0];
    letPass(match, LIES, () => {
      if (match.round > 1 || !match.men[on].isDown || ++looks % 12) return;
      off = Math.max(off, Math.abs(match.men[on].whereIs('hips')[0] - stood));
      out = Math.max(out, ...bareFlesh(man, () => true).flatMap(({ from, to }) => [Math.abs(from[0]), Math.abs(to[0])]));
    });
    expect(match.round > 1 || match.health[on] < health, 'it got him').toBe(true);
    return { off, out };
  }

  it.each(ENDS.map((end) => [called(end), end] as const))('sends him at least as far as one that is not over, %s', (_, end) => {
    const [won, usual] = [sent(1, end), sent(FULL_HEALTH, end)];
    console.info(`${what} ${on} ${called(end)}: ${won.off.toFixed(2)} m, and ${usual.off.toFixed(2)} m if it isn't over; ${won.out.toFixed(2)} m from the middle`);
    // He who gets up again rolls on a little on his way.
    expect(won.off).toBeGreaterThan(usual.off - 0.1);
    if (end) expect(won.out, 'metres from the middle of the stage').toBeLessThan(FLOOR.limit + FLOOR.clearBeyond[end] + TAKES);
  });
});
