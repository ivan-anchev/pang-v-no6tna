import { describe, expect, it } from 'vitest';
import type { Capsule } from '../geometry/capsule';
import type { Vec3 } from '../geometry/sdf';
import { Exchange, REELS_FROM_IT, type Combatant, type Verdict } from './exchange';
import type { Force, Presence, Zone } from './presence';
import type { Hit } from './referee';

const ball = ([x, y, z]: Vec3, radius: number): Capsule => ({ from: [x, y - 0.01, z], to: [x, y + 0.01, z], fromRadius: radius, toRadius: radius });

const HEIGHTS: Record<Zone, number> = { head: 1.7, chest: 1.4, belly: 1.1, legs: 0.5 };

interface Punch {
  /** Seconds from the start of the fight. */
  from: number;
  until: number;
  force: Force;
  height: number;
  /** Metres a second. */
  speed: number;
  /** How much further than it goes it counts, in metres. */
  further: number;
}

/** A pile of balls that throws another one straight ahead. */
class Dummy implements Combatant {
  readonly taken: Hit[] = [];
  time = 0;
  /** What it was hit by broke off its punch. */
  private brokenOff = false;

  constructor(private readonly x: number, private readonly towards: 1 | -1, private readonly punches: readonly Punch[] = [], private readonly zones: readonly Zone[] = ['head', 'chest', 'belly', 'legs'], private readonly canBeHit = true) {}

  get presence(): Presence {
    const targets = this.zones.map((zone) => ({ zone, shape: ball([this.x, HEIGHTS[zone], 0], 0.12) }));
    const id = this.punches.findIndex(({ from, until }) => this.time >= from && this.time <= until);
    const punch = this.punches[id];
    if (!punch || this.brokenOff) return { targets, canBeHit: this.canBeHit, slips: null, strike: null };
    const at: Vec3 = [this.x + this.towards * punch.speed * (this.time - punch.from), punch.height, 0];
    return { targets, canBeHit: this.canBeHit, slips: null, strike: { id, force: punch.force, height: 'high', live: true, shapes: [ball(at, 0.05)], further: punch.further } };
  }

  get isStriking() {
    return !!this.presence.strike;
  }

  advance = (seconds: number) => void (this.time += seconds);
  takeBack = (seconds: number) => void (this.time -= seconds);
  land = () => {};
  hold = () => {};
  stopAt = () => {};
  take = (hit: Hit) => {
    this.taken.push(hit);
    this.brokenOff = true;
  };
}

const punch = (over: Partial<Punch> = {}): Punch => ({ from: 0.1, until: 0.3, force: 'light', height: HEIGHTS.chest, speed: 10, further: 0, ...over });

const noting = (hits: Hit[]) => (hit: Hit): Verdict => {
  hits.push(hit);
  return REELS_FROM_IT;
};

/** Has the two at it for a second, so many pictures of it, and says what landed. */
function fight(one: Dummy, other: Dummy, framesPerSecond = 60): Hit[] {
  const hits: Hit[] = [];
  const exchange = new Exchange([one, other], noting(hits));
  for (let i = 0; i < framesPerSecond; i++) exchange.advance(1 / framesPerSecond);
  return hits;
}

it('moves the two on by however little a pause leaves of a step', () => {
  const men = [new Dummy(0, 1), new Dummy(1, -1)] as const;
  new Exchange([...men], noting([])).advance(2e-9);
  for (const { time } of men) expect(time).toBeCloseTo(2e-9, 12);
});

describe.each([['to the right', 1], ['to the left', -1]] as const)('a blow going %s', (_, towards) => {
  const striker = (...punches: Punch[]) => new Dummy(0, towards, punches);
  const other = (apart = 1, zones?: readonly Zone[]) => new Dummy(towards * apart, -towards as 1 | -1, [], zones);

  it('says who hit whom, where, how hard and which way it went', () => {
    const [hit, ...more] = fight(striker(punch({ force: 'heavy' })), other());
    expect(more).toEqual([]);
    expect(hit).toMatchObject({ by: 0, on: 1, zone: 'chest', force: 'heavy' });
    expect(hit!.way[0]).toBeCloseTo(towards, 5);
    expect(hit!.at[1]).toBeCloseTo(HEIGHTS.chest, 1);
  });

  it.each(['head', 'chest', 'belly', 'legs'] as const)('lands on the %s it goes for', (zone) => {
    expect(fight(striker(punch({ height: HEIGHTS[zone] })), other()).map((hit) => hit.zone)).toEqual([zone]);
  });

  it('lands on a man it falls short of by no more than it counts further', () => {
    const short = 0.03;
    const [slow, apart] = [1, 0.2 + 0.05 + 0.12 + short];
    expect(fight(striker(punch({ speed: slow, further: short + 0.01 })), other(apart))).toHaveLength(1);
    expect(fight(striker(punch({ speed: slow, further: short - 0.01 })), other(apart))).toEqual([]);
  });

  it.each([240, 60, 30, 12])('lands on the same spot at the same moment, %i pictures a second', (framesPerSecond) => {
    // So fast that it is through him and out again between two pictures.
    const [man, struck] = [striker(punch({ speed: 40 })), other(1, ['chest'])];
    let landedAt = NaN;
    const exchange = new Exchange([man, struck], () => {
      landedAt = man.time;
      return REELS_FROM_IT;
    });
    for (let i = 0; i < framesPerSecond; i++) exchange.advance(1 / framesPerSecond);
    // The two touch when their middles are 17 cm apart.
    expect(landedAt).toBeCloseTo(0.1 + 0.83 / 40, 3);
    expect(struck.taken).toHaveLength(1);
  });

  it('misses whoever is further off than it goes', () => {
    expect(fight(striker(punch({ until: 0.19 })), other(1.1))).toEqual([]);
    expect(fight(striker(punch({ until: 0.19 })), other(1.03))).toHaveLength(1);
  });

  it('goes over a man who is down', () => {
    expect(fight(striker(punch()), new Dummy(towards, -towards as 1 | -1, [], undefined, false))).toEqual([]);
  });
});

it('lands once with each attack, however long it stays in him', () => {
  const slow = punch({ speed: 5, until: 0.35 });
  expect(fight(new Dummy(0, 1, [slow, { ...slow, from: 0.5, until: 0.75 }]), new Dummy(1, -1))).toHaveLength(2);
});

it('counts the zone it reaches first when it goes through two', () => {
  // His chin sticks out in front of his chest.
  const man = new Dummy(1, -1);
  const leaning: Combatant = {
    get presence() {
      return { targets: man.presence.targets.map((target) => (target.zone === 'head' ? { ...target, shape: ball([0.8, 1.45, 0], 0.12) } : target)), canBeHit: true, slips: null, strike: null };
    },
    isStriking: false,
    stopAt: () => {},
    advance: man.advance, takeBack: man.takeBack, hold: man.hold, land: man.land, take: man.take,
  };
  const hits: Hit[] = [];
  const exchange = new Exchange([new Dummy(0, 1, [punch()]), leaning], noting(hits));
  for (let i = 0; i < 60; i++) exchange.advance(1 / 60);
  expect(hits.map(({ zone }) => zone)).toEqual(['head']);
});

it('has two blows of the same moment both land', () => {
  const [one, other] = [new Dummy(0, 1, [punch()]), new Dummy(1, -1, [punch({ height: HEIGHTS.head })])];
  expect(fight(one, other).map(({ by, zone }) => [by, zone])).toEqual([[0, 'chest'], [1, 'head']]);
});

describe('two blows that get there a moment apart', () => {
  const trading = (one: Partial<Punch>, other: Partial<Punch>, swapped: boolean) => {
    const hits: Hit[] = [];
    const [first, second] = swapped ? [other, one] : [one, other];
    const men = [new Dummy(0, 1, [punch(first)]), new Dummy(1, -1, [punch(second)])] as const;
    const exchange = new Exchange([...men], noting(hits), 2 / 60);
    for (let i = 0; i < 60; i++) exchange.advance(1 / 60);
    return hits.map(({ by, force }) => [by === (swapped ? 1 : 0) ? 'the first' : 'the second', force]).sort();
  };
  const [SOON, LATER] = [{ from: 0.125 }, { from: 0.15 }];

  it.each([false, true])('both land if they are as heavy, and the heavier one wins if not, whoever is first: swapped %s', (swapped) => {
    expect(trading({}, SOON, swapped)).toEqual([['the first', 'light'], ['the second', 'light']]);
    expect(trading({}, { ...SOON, force: 'heavy' }, swapped)).toEqual([['the second', 'heavy']]);
    expect(trading({ force: 'heavy' }, SOON, swapped)).toEqual([['the first', 'heavy']]);
  });

  it.each([false, true])('are not together if the second is any later, or never gets there: swapped %s', (swapped) => {
    expect(trading({}, { ...LATER, force: 'heavy' }, swapped)).toEqual([['the first', 'light']]);
    expect(trading({}, { ...SOON, force: 'heavy', until: 0.13 }, swapped)).toEqual([['the first', 'light']]);
  });
});

it('has the earlier of two blows break off the later one', () => {
  const [one, other] = [new Dummy(0, 1, [punch()]), new Dummy(1, -1, [punch({ from: 0.13 })])];
  expect(fight(one, other).map(({ by }) => by)).toEqual([0]);
});

it.each([0.05, 0.2])('freezes both for as long as it is told a blow holds them, %s s, and says how long they moved', (held) => {
  const [one, other] = [new Dummy(0, 1, [punch()]), new Dummy(1, -1)];
  const exchange = new Exchange([one, other], () => ({ ...REELS_FROM_IT, held }));
  let moved = 0;
  for (let i = 0; i < 60; i++) moved += exchange.advance(1 / 60);
  expect(1 - one.time).toBeCloseTo(held, 5);
  expect(other.time).toBeCloseTo(one.time, 10);
  expect(moved).toBeCloseTo(one.time, 10);
});

it('comes out the same every time', () => {
  const play = () => fight(new Dummy(0, 1, [punch(), punch({ from: 0.5, until: 0.7, height: HEIGHTS.legs })]), new Dummy(1, -1), 47);
  expect(play()).toEqual(play());
});
