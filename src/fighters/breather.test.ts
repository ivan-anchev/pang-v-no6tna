// @module-tag slow
import { describe, expect, it } from 'vitest';
import { CHEEKY, PATIENT } from '../match/skills';
import { CORNERS, across, type Corner } from '../fight/presence';
import { Computer } from '../match/computer';
import type { Match } from '../match/match';
import { BREATHER, FULL_HEALTH, STEP } from '../match/rules';
import { MEN, isAt, letPass, matchOf, nobody, playing, skipTo, toRound, until, type Plays } from './matches';

const TEMPERS = [PATIENT, CHEEKY] as const;
const BOTH = Object.entries(MEN) as [keyof typeof MEN, Corner][];
/** How long it takes two who stand ready to stop, in seconds. */
const SOON = BREATHER.settles + 0.3;

/** All that a fight is about: nothing of it may change while one of them is away. */
const stateOf = ({ clock, health, wins, inARow, charged, men, phase }: Match) => structuredClone({
  clock, health, wins, inARow, charged, phase, men: men.map(({ place, facing, isFree, doing }) => ({ place, facing, isFree, legs: doing.legs, hands: doing.hands })),
});
/** Asks at `at` seconds of the round, as the keys do: the smoke key is one of them, and goes down first or last. */
const asking = (at: number, more: Parameters<typeof playing>[0] = () => undefined) => playing((time) => (isAt(time, at) ? { presses: ['trick', 'breather'] } : more(time)));
const news = (match: Match, what: string) => match.happenings.filter((happening) => happening.what === what);

describe.each(BOTH)('a breather for %s', (_, corner) => {
  const begin = (match: Match) => {
    toRound(match, corner, { apart: 1.4 });
    until(match, () => match.breather !== null, 3);
  };

  it('stops the fight and gives it back as it was', () => {
    const match = matchOf(corner, asking(0.5));
    begin(match);
    expect(match.breather).toMatchObject({ by: corner, isBack: false });
    const before = stateOf(match);
    letPass(match, BREATHER.lasts + BREATHER.faces - 3 * STEP, () => expect(stateOf(match)).toEqual(before));
    expect(match.breather).toMatchObject({ isBack: true });
    letPass(match, 5 * STEP);
    expect(match.breather).toBeNull();
    expect(match.men.map(({ place }) => place)).toEqual(before.men.map(({ place }) => place));
    expect(match.health).toEqual(before.health);
    expect(news(match, 'breather-asked')).toHaveLength(1);
    expect(news(match, 'breather-over')).toHaveLength(1);
  });

  it('gives him nothing for the drag his smoke key started', () => {
    const match = matchOf(corner, asking(0.5));
    begin(match);
    letPass(match, BREATHER.lasts + 3);
    expect(match.charged).toEqual([null, null]);
    for (const what of ['smoked', 'drew', 'charged']) expect(news(match, what)).toEqual([]);
  });

  it('leaves him the smoke he has for his next blow, for as long as he had it', () => {
    const match = matchOf(corner, asking(3, (time) => (isAt(time, 0.1) ? { presses: ['trick'] } : isAt(time, 3 + SOON) ? { presses: ['heavy'] } : undefined)));
    toRound(match, corner, { apart: 1.4 });
    until(match, () => match.breather !== null, 4);
    const { left } = match.charged[corner]!;
    expect(left).toBeGreaterThan(0);
    until(match, () => match.breather === null, BREATHER.lasts + BREATHER.faces + 0.1);
    expect(match.charged[corner]!.left).toBe(left);
    expect(news(match, 'charge-lost')).toEqual([]);
    until(match, () => match.blows.length > 0, 2);
    expect(match.blows[0]).toMatchObject({ by: corner, charged: true });
  });

  /** What takes all of a man, or of both, and in which of its seconds one of them asks. */
  describe.each([
    { what: 'a throw, and the stagger after it', plays: { presses: ['light', 'heavy'] }, takes: 4.2 },
    { what: 'the special he goes ahead with', plays: { walk: 'towards', presses: ['special'] }, takes: 1.6 },
    { what: 'the special he goes up with', plays: { presses: ['special'] }, takes: 1.6 },
  ] satisfies { what: string; plays: Plays; takes: number }[])('never comes in the middle of $what', ({ plays, takes }) => {
    it.each(['him', 'the other man'])('for %s', (who) => {
      let begun = 0;
      for (let after = 0.1; after < takes; after += 0.35) {
        const asks = (time: number): Plays | undefined => (isAt(time, 0.3 + after) ? { presses: ['trick', 'breather'] } : undefined);
        const goes = (time: number): Plays | undefined => (isAt(time, 0.3) ? plays : who === 'him' ? asks(time) : undefined);
        const match = matchOf(corner, playing(goes), who === 'him' ? nobody : playing(asks));
        toRound(match, corner, { apart: 1.1 });
        for (let left = (takes + 1.5) / STEP; left > 0 && !match.breather; left--) match.step();
        expect(match.happenings.some((happening) => (happening.what === 'grabbed' || happening.what === 'thrown') && happening.by === corner)).toBe(true);
        if (!match.breather) continue;
        begun++;
        for (const { isFree, isDown, isAloft, rise, doing } of match.men) expect({ isFree, isDown, isAloft, legs: doing.legs, hands: doing.hands, isLow: rise < -0.1 }).toEqual({ isFree: true, isDown: false, isAloft: false, legs: 'stand', hands: 'guard', isLow: false });
        const before = stateOf(match);
        letPass(match, BREATHER.skippedFrom + STEP);
        match.cutBreatherShort();
        letPass(match, BREATHER.faces / 2);
        expect(stateOf(match)).toEqual(before);
      }
      expect(begun).toBeGreaterThan(0);
    });
  });

  it('lets no blow land that is asked for meanwhile, by either', () => {
    const strikes = () => ({ presses: ['light' as const] });
    const match = matchOf(corner, asking(0.5, (time) => (time > 0.5 ? strikes() : undefined)), playing((time) => (time > 0.5 ? strikes() : undefined)));
    begin(match);
    const before = match.happenings.length;
    letPass(match, BREATHER.lasts + BREATHER.faces - 3 * STEP);
    expect(match.happenings.slice(before).map(({ what }) => what)).toEqual(['breather-over']);
    expect(match.health).toEqual([FULL_HEALTH, FULL_HEALTH]);
  });

  it('is over at once when somebody has seen enough, but not in its first second', () => {
    const match = matchOf(corner, asking(0.5));
    begin(match);
    const before = stateOf(match);
    letPass(match, BREATHER.skippedFrom - 0.1);
    match.cutBreatherShort();
    expect(match.breather).toMatchObject({ isBack: false });
    letPass(match, 0.2);
    match.cutBreatherShort();
    expect(match.breather).toEqual({ by: corner, time: 0, isBack: true });
    // Another key doesn't have them face each other for longer.
    letPass(match, BREATHER.faces / 2);
    match.cutBreatherShort();
    expect(stateOf(match)).toEqual(before);
    letPass(match, BREATHER.faces / 2 + 2 * STEP);
    expect(match.breather).toBeNull();
    expect(news(match, 'breather-over')).toHaveLength(1);
  });

  it('waits for the other man to finish what he is at', () => {
    const match = matchOf(corner, asking(0.5), playing((time) => (isAt(time, 0.45) ? { presses: ['heavy'] } : undefined)));
    toRound(match, corner, { apart: 3 });
    letPass(match, 0.6);
    expect(match.breather).toBeNull();
    until(match, () => match.breather !== null, 2);
    expect(match.men.every(({ isFree }) => isFree)).toBe(true);
  });

  it('comes once he is through with his own blow, and not at all if that takes too long', () => {
    const light = matchOf(corner, asking(0.5, (time) => (isAt(time, 0.4) ? { presses: ['light'] } : undefined)));
    toRound(light, corner, { apart: 3 });
    until(light, () => light.breather !== null, BREATHER.waits + SOON);
    const busy = matchOf(corner, asking(0.5, (time) => (time > 0.45 && time < 2.2 ? { presses: ['light'] } : undefined)));
    toRound(busy, corner, { apart: 3 });
    letPass(busy, 5);
    expect(news(busy, 'breather-asked')).toEqual([]);
  });

  it('can be had over and over', () => {
    const match = matchOf(corner, playing((time) => (isAt(time % 1.5, 0.5) ? { presses: ['breather'] } : undefined)));
    toRound(match, corner, { apart: 1.4 });
    letPass(match, 3 * (BREATHER.lasts + BREATHER.faces + 1.5));
    expect(news(match, 'breather-over').length).toBeGreaterThanOrEqual(3);
  });

  it('is only for a round that goes on', () => {
    const always = playing(() => ({ presses: ['breather'] }));
    const early = matchOf(corner, always);
    until(early, () => early.phase.name === 'ready', 1);
    letPass(early, 0.5);
    expect(early.breather).toBeNull();
    // Asked for with less of the round left than it takes the two to stop.
    const late = matchOf(corner, playing((time) => (time > 59.9 ? { presses: ['breather'] } : undefined)));
    toRound(late, corner, { apart: 1.4 });
    skipTo(late, 0.15);
    letPass(late, 3);
    expect(late.phase.name).not.toBe('fighting');
    expect(news(late, 'breather-asked')).toEqual([]);
  });

  it('has the computer wait, and fight on after it', () => {
    const match = matchOf(corner, playing((time) => (time > 0.5 ? { presses: ['breather'] } : undefined)), new Computer('hard', TEMPERS[across(corner)], 7));
    toRound(match, corner, { apart: 3.4 });
    until(match, () => match.breather !== null, 30);
    const before = stateOf(match);
    letPass(match, BREATHER.lasts, () => expect(stateOf(match)).toEqual(before));
    until(match, () => match.breather === null, BREATHER.faces + 0.1);
    const heard = match.happenings.length;
    letPass(match, 6);
    expect(match.happenings.length).toBeGreaterThan(heard);
  });
});

it('the computer never asks for one', () => {
  for (const corner of CORNERS) {
    const match = matchOf(corner, nobody, new Computer('hard', TEMPERS[across(corner)], 3));
    letPass(match, 60);
    expect(news(match, 'breather-asked')).toEqual([]);
  }
}, 180_000);
