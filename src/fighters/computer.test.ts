import { describe, expect, it } from 'vitest';
import { across } from '../fight/presence';
import type { Orders } from '../match/contestant';
import { CHEEKY, Computer, PATIENT, STRENGTHS, type Strength } from '../match/computer';
import type { Driver } from '../match/driver';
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
  });

  it('never answers anything sooner than a person could', () => {
    const [at, lasts] = [1.2, 1.3];
    // Easy lets most of what it sees go by, so it takes a good many tries to catch it answering at all.
    const answers = Array.from({ length: 20 }, (_, seed) => {
      const [still, moved] = [nobody, playing((time) => (time >= at ? { presses: isAt(time, at) ? ['trick'] : isAt(time, at + 0.02) ? ['heavy'] : [] } : {}))]
        .map((against) => plays(seed, against, at + lasts).orders.map((order) => JSON.stringify(order)));
      const first = moved!.findIndex((order, i) => order !== still![i]);
      return first < 0 ? Infinity : first / 240 - at;
    });
    expect(Math.min(...answers)).toBeGreaterThan(FASTEST);
    expect(Math.min(...answers)).toBeLessThan(Infinity);
  }, 60_000);
});
