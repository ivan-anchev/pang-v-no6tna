// @module-tag slow
import { describe, expect, it } from 'vitest';
import { across, type Corner } from '../fight/presence';
import type { Orders } from '../match/contestant';
import { Computer } from '../match/computer';
import { CHEEKY, PATIENT, STRENGTHS, type Strength } from '../match/skills';
import type { Driver } from '../match/driver';
import type { News } from '../match/happenings';
import type { Match } from '../match/match';
import { MEN, isAt, letPass, matchOf, nobody, playing, toRound } from './matches';

/** Nobody has ever reacted faster than this to something he sees, in seconds. */
const FASTEST = 0.2;
const TEMPERS = [PATIENT, CHEEKY];

/** Notes down all that a player asks for. */
function noted(driver: Driver) {
  const orders: Orders[] = [];
  return { orders, driver: { next: (match, corner) => {
    const order = driver.next(match, corner);
    orders.push(order);
    return order;
  } } satisfies Driver };
}

const cases = Object.entries(MEN).flatMap(([name, corner]) => STRENGTHS.map((strength) => ({ name, corner, strength })));

/** How many of so many tries, each from a seed of its own, something is so in. */
const TRIES = 12;
const timesOf = (isSo: (seed: number) => boolean): number => Array.from({ length: TRIES }, (_, seed) => isSo(seed + 1)).filter(Boolean).length;

describe.each(cases)('the computer as $name, $strength', ({ corner, strength }) => {
  const computer = (seed: number, as: Strength = strength) => new Computer(as, TEMPERS[corner]!, seed);

  /** All it asks for in the first seconds of a round against someone who does this. */
  const plays = (seed: number, against: Driver, seconds: number) => {
    const { orders, driver } = noted(computer(seed));
    const match = matchOf(corner, driver, against);
    toRound(match, corner, { apart: 1.5 });
    letPass(match, seconds);
    return { orders, match };
  };

  it('plays the same again from the same seed, and otherwise from another', () => {
    const [one, again, other] = [7, 7, 8].map((seed) => plays(seed, new Computer('medium', TEMPERS[across(corner)]!, 3), 4));
    expect(again!.orders).toEqual(one!.orders);
    expect(again!.match.blows).toEqual(one!.match.blows);
    expect(other!.orders).not.toEqual(one!.orders);
  }, 180_000);

  it('never answers anything sooner than a person could', () => {
    // Before anything it throws can have got to him: whoever reels does nothing there is to answer.
    const [at, lasts] = [0.5, 1.3];
    // Easy lets most of what it sees go by, so it takes a good many tries to catch it answering at all.
    const answers = Array.from({ length: 20 }, (_, seed) => {
      const [still, moved] = [nobody, playing((time) => (time >= at ? { presses: isAt(time, at) ? ['trick'] : isAt(time, at + 0.02) ? ['heavy'] : [] } : {}))]
        .map((against) => plays(seed, against, at + lasts).orders.map((order) => JSON.stringify(order)));
      const first = moved!.findIndex((order, i) => order !== still![i]);
      return first < 0 ? Infinity : first / 240 - at;
    });
    expect(Math.min(...answers)).toBeGreaterThan(FASTEST);
    expect(Math.min(...answers)).toBeLessThan(Infinity);
  }, 180_000);
});

describe.each(Object.entries(MEN))('the computer as %s and the smoke', (_name, corner) => {
  const other = across(corner);
  const computer = (strength: Strength, seed: number) => new Computer(strength, TEMPERS[corner]!, seed);

  it('gets to a man who smokes in front of it before he has anything from it, and the better the surer', () => {
    const stops = (strength: Strength) => timesOf((seed) => {
      const match = matchOf(corner, computer(strength, seed), playing((time) => ({ presses: isAt(time, 0.4) ? ['trick'] : [] })));
      toRound(match, corner, { apart: 1.9 });
      letPass(match, 1.6);
      return match.happenings.every(({ what }) => what !== 'charged');
    });
    const [easy, hard] = [stops('easy'), stops('hard')];
    expect(hard).toBeGreaterThanOrEqual(TRIES * 0.75);
    expect(hard).toBeGreaterThan(easy);
  });

  it('smokes itself, but only with the other man out of reach or on the floor', () => {
    let drags = 0;
    timesOf((seed) => {
      const match = matchOf(corner, computer('hard', seed), new Computer('medium', TEMPERS[other]!, seed + 50));
      toRound(match, corner, { apart: 2.8 });
      let [seen, wasSafe] = [match.happenings.length, 0];
      letPass(match, 12, () => {
        const [man, him] = [match.men[corner], match.men[other]];
        // It goes by what it saw a moment ago.
        if (him.isDown || Math.abs(man.place - him.place) > 2) wasSafe = match.phase.time;
        // The draw that is part of a throw is not its choice.
        for (const news of match.happenings.slice(seen)) if (man.doing.hands === 'trick' && news.what === 'drew' && news.by === corner) {
          drags++;
          expect(match.phase.time - wasSafe, `seed ${seed}`).toBeLessThan(0.5);
        }
        seen = match.happenings.length;
      });
      return true;
    });
    expect(drags).toBeGreaterThan(TRIES / 2);
  }, 180_000);

  it('is more careful in front of a man who has smoked', () => {
    /** Seconds it holds back from him who only stands there, if it takes him to have smoked. */
    const holdsBack = (charged: boolean, seed: number) => {
      const it = computer('hard', seed);
      let steps = 0;
      const match = matchOf(corner, { next: (view, mine) => {
        const orders = it.next(Object.create(view, { charged: { value: charged ? [{ since: 0, left: 8 }, { since: 0, left: 8 }].map((charge, i) => (i === mine ? null : charge)) : [null, null] } }), mine);
        if (orders.held.walk === (view.men[mine].place < view.men[across(mine)].place ? 'left' : 'right')) steps++;
        return orders;
      } });
      toRound(match, corner, { apart: 1.4 });
      letPass(match, 3);
      return steps / 240;
    };
    const all = (charged: boolean) => Array.from({ length: TRIES }, (_, seed) => holdsBack(charged, seed + 1)).reduce((sum, seconds) => sum + seconds, 0);
    expect(all(true)).toBeGreaterThan(all(false) * 1.25);
  }, 180_000);
});

describe.each(Object.entries(MEN))('the computer as %s and throws', (_name, corner) => {
  const other = across(corner);
  const computer = (strength: Strength, seed: number) => new Computer(strength, TEMPERS[corner]!, seed);
  const count = (match: Match, what: News['what'], by: Corner) => match.happenings.filter((news) => news.what === what && 'by' in news && news.by === by).length;

  it('throws a man who does nothing but guard, the more so the surer, and never from out of reach', () => {
    const throws = (strength: Strength) => Array.from({ length: TRIES }, (_, seed) => {
      const match = matchOf(corner, computer(strength, seed + 1), playing(() => ({ walk: 'away', crouch: true })));
      toRound(match, corner, { apart: 1.4 });
      let wasReaching = false;
      letPass(match, 12, () => {
        const { isReaching } = match.men[corner];
        if (isReaching && !wasReaching) expect(Math.abs(match.men[0].place - match.men[1].place)).toBeLessThan(1.25);
        wasReaching = isReaching;
      });
      return count(match, 'grabbed', corner);
    }).reduce((sum, times) => sum + times, 0) / TRIES;
    const [easy, medium, hard] = STRENGTHS.map(throws) as [number, number, number];
    console.info(`throws a man who only guards ${[easy, medium, hard].map((times) => times.toFixed(1)).join(', ')} times in 12 s`);
    expect(hard).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(easy);
    expect(hard).toBeGreaterThan(1);
  }, 180_000);

  it.each([['easy', 0, 0.2], ['medium', 0.1, 0.45], ['hard', 0.35, 0.7]] as const)('%s breaks between %f and %f of the first throws it meets', (strength, least, most) => {
    const met = Array.from({ length: 60 }, (_, seed) => {
      const match = matchOf(corner, computer(strength, seed + 1), playing((time) => ({ presses: isAt(time, 0.1) ? ['light', 'heavy'] : [] })));
      toRound(match, corner, { apart: 1 });
      letPass(match, 0.6);
      return { grabbed: count(match, 'grabbed', other) > 0, broke: match.happenings.some(({ what }) => what === 'broke-free') };
    }).filter(({ grabbed }) => grabbed);
    const share = met.filter(({ broke }) => broke).length / met.length;
    console.info(`${strength} broke ${share.toFixed(2)} of ${met.length} throws`);
    expect(met.length).toBeGreaterThan(20);
    expect(share).toBeGreaterThanOrEqual(least);
    expect(share).toBeLessThanOrEqual(most);
  }, 180_000);
});
