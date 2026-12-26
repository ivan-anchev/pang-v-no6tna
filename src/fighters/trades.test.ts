import { describe, expect, it } from 'vitest';
import { FACINGS } from '../character/facing';
import type { Press } from '../match/contestant';
import type { Blow } from '../match/match';
import { COUNTER, FREEZE, HEAVY_TO_THE_HEAD, TOGETHER } from '../match/rules';
import { MEN, isAt, letPass, matchOf, playing, toRound } from './matches';

/** What comes of two blows that cross. */

const APART = 1.15;

describe.each(FACINGS.flatMap((side) => (Object.keys(MEN) as (keyof typeof MEN)[]).map((name) => [name, side] as const)))('%s, on the %s, and the other man', (name, side) => {
  const corner = MEN[name];
  /** What lands within half a second when each throws one, and when. */
  const cross = (mine: Press, at: number, others: Press, othersAt: number, crouch = false) => {
    const match = matchOf(corner, playing((time) => ({ crouch, presses: isAt(time, at) ? [mine] : [] })), playing((time) => ({ presses: isAt(time, othersAt) ? [others] : [] })));
    toRound(match, corner, { apart: APART, side });
    const landed: (Blow & { time: number })[] = [];
    letPass(match, 0.75, () => { while (landed.length < match.blows.length) landed.push({ ...match.blows[landed.length]!, time: match.phase.time }); });
    return landed;
  };
  /** When one that nobody crosses lands, in seconds from the press: one of his, and one of the other man's. */
  const lands = (press: Press): number => cross(press, 0.05, 'jump', 9)[0]!.time - 0.05;
  const othersLands = (press: Press): number => cross('jump', 9, press, 0.05)[0]!.time - 0.05;
  const by = (blows: readonly Blow[]) => blows.map((blow) => (blow.by === corner ? 'his' : 'the other'));

  it('both take a light when both throw one at once', () => {
    for (const later of [0, TOGETHER / 4]) {
      const blows = cross('light', 0.2, 'light', 0.2 + later);
      expect(by(blows).slice(0, 2).sort()).toEqual(['his', 'the other']);
      expect(blows[0]!.time).toBeCloseTo(blows[1]!.time, 5);
      expect(blows.map(({ big }) => big)).toEqual([false, false]);
    }
  });

  it('the heavy wins over a light that gets there with it, or just before it', () => {
    const at = 0.5 - othersLands('light');
    for (const earlier of [0.004, TOGETHER * 0.6]) {
      const heavyAt = 0.5 - lands('heavy') + earlier;
      const blows = cross('heavy', heavyAt, 'light', at);
      expect(blows.map(({ by: who, force }) => [who, force]), `${earlier} s earlier`).toEqual([[corner, 'heavy']]);
    }
  });

  it('a light that is there well before a heavy breaks it off, and counts for more', () => {
    const [blow, ...more] = cross('light', 0.2, 'heavy', 0.26);
    expect(more).toEqual([]);
    expect(blow).toMatchObject({ by: corner, force: 'light', big: true, held: FREEZE.light });
    const [plain] = cross('light', 0.2, 'jump', 9);
    expect(blow!.damage).toBeCloseTo(plain!.damage * COUNTER.damage, 5);
  });

  it('a heavy that catches the other man on his way holds them longer, does more and takes him longer to get over', () => {
    const [plain] = cross('heavy', 0.1, 'jump', 9);
    const lightAt = 0.1 + lands('heavy') - 0.045;
    const [caught] = cross('heavy', 0.1, 'light', lightAt);
    expect(plain).toMatchObject({ big: false, held: FREEZE.heavy });
    expect(caught).toMatchObject({ by: corner, big: true, held: COUNTER.freeze });
    expect(caught!.damage).toBeCloseTo(plain!.damage * COUNTER.damage * (caught!.zone === plain!.zone ? 1 : caught!.zone === 'head' ? HEAVY_TO_THE_HEAD : 1 / HEAVY_TO_THE_HEAD), 5);
  });
});
