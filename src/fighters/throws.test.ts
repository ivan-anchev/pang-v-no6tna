// @module-tag slow
import { describe, expect, it } from 'vitest';
import { GRAB } from '../character/motion/throw';
import { TOWARDS } from '../character/facing';
import { across, type Corner } from '../fight/presence';
import type { News } from '../match/happenings';
import type { Match } from '../match/match';
import { BREAKS, FREEZE, FULL_HEALTH, FURTHEST_APART, STEADY_AFTER, STEP, STUN, THROWN, TOGETHER_WITHIN } from '../match/rules';
import { sideOf } from '../match/spacing';
import { FLOOR, MEN, isAt, letPass, matchOf, nobody, playing, skipTo, toRound, until, type Plays } from './matches';

const CORNERS = Object.entries(MEN);
const SIDES = ['left', 'right'] as const;

/** From how near a hold gets him, in metres. */
const IN_REACH = 1.2;
const OUT_OF_REACH = 1.5;
/** When he goes for one, and by when that is over whatever comes of it, in seconds. */
const GOES = 0.3;
const ALL_OVER = GOES + 4.2;

type Script = (time: number) => Plays | undefined;
const both = (at: number): Script => (time) => (isAt(time, at) ? { presses: ['light', 'heavy'] } : undefined);
const told = (match: Match, ...kinds: News['what'][]) => match.happenings.filter(({ what }) => kinds.includes(what)).map(({ what }) => what);
const when = (match: Match, what: News['what']) => match.happenings.find((news) => news.what === what)?.time;
const apartOf = ({ men }: Match) => Math.abs(men[0].place - men[1].place);

describe.each(CORNERS)('%s', (_, corner: Corner) => {
  const other = across(corner);

  describe.each(SIDES)('from the %s of the other man', (side) => {
    const meet = (mine: Script, his: Script | null = null, { apart = 1.1, middle = 0 } = {}) => {
      const match = matchOf(corner, playing(mine), his ? playing(his) : nobody);
      toRound(match, corner, { apart, side, middle });
      return match;
    };
    const fight = (mine: Script, his: Script | null = null, where = {}, seconds = ALL_OVER) => {
      const match = meet(mine, his, where);
      letPass(match, seconds);
      return match;
    };
    const isThrown = (match: Match) => expect(told(match, 'reached', 'grabbed', 'broke-free', 'slammed')).toEqual(['reached', 'grabbed', 'slammed']);
    const isNotHeld = (match: Match) => expect(told(match, 'grabbed')).toEqual([]);

    it.each([0.8, 1, IN_REACH])('throws him from %f m, and both are up and free again, facing each other', (apart) => {
      const match = fight(both(GOES), null, { apart });
      isThrown(match);
      expect(when(match, 'grabbed')! - when(match, 'reached')!).toBeCloseTo(GRAB.from, 1);
      expect(match.health[corner]).toBe(FULL_HEALTH);
      expect(match.health[other]).toBe(FULL_HEALTH - THROWN.damage);
      expect(match.men.map(({ isFree }) => isFree)).toEqual([true, true]);
      for (const each of [corner, other]) expect(TOWARDS[match.men[each].facing]).toBe(-sideOf(each, match.men));
      expect(apartOf(match)).toBeGreaterThan(2.5);
      expect(apartOf(match)).toBeLessThan(FURTHEST_APART + 0.02);
    });

    it('says how far he has got with it, in order, and lets go before the other man is on his back', () => {
      const { happenings } = fight(both(GOES));
      const beats = happenings.flatMap((news) => (news.what === 'threw' ? [news.beat.is] : []));
      expect(beats).toEqual(corner === MEN['Xiao Pang'] ? ['lets-go', 'comes-back', 'bumps', 'tugs'] : ['sweeps', 'takes-hold', 'swings-round', 'swings-round', 'swings-round', 'lets-go']);
      const letsGo = happenings.find((news) => news.what === 'threw' && news.beat.is === 'lets-go')!;
      expect(letsGo.time).toBeLessThan(happenings.find(({ what }) => what === 'slammed')!.time);
    });

    it('does so whichever key goes down first, if the other follows at once, and not if it takes longer', () => {
      const late = (first: 'light' | 'heavy', after: number): Script => (time) => ({ presses: isAt(time, GOES) ? [first] : isAt(time, GOES + after) ? [first === 'light' ? 'heavy' : 'light'] : [] });
      for (const first of ['light', 'heavy'] as const) {
        isThrown(fight(late(first, TOGETHER_WITHIN - STEP)));
        expect(told(fight(late(first, TOGETHER_WITHIN + 2 * STEP)), 'reached')).toEqual([]);
      }
    });

    it.each([0.08, 0.12, 0.2])('never throws out of light, light, heavy, %f s apart', (gap) => {
      const string: Script = (time) => ({ presses: isAt(time, GOES) || isAt(time, GOES + gap) ? ['light'] : isAt(time, GOES + 2 * gap) ? ['heavy'] : [] });
      const match = fight(string);
      expect(told(match, 'reached')).toEqual([]);
      expect(match.blows.length).toBeGreaterThan(1);
    });

    it('gets hold of nobody who is out of reach, and pays for it', () => {
      const match = meet(both(GOES), (time) => ({ presses: isAt(time, GOES + 0.25) ? ['heavy'] : [] }), { apart: OUT_OF_REACH });
      until(match, () => match.men[corner].doing.legs === 'grab', 1);
      const from = match.phase.time;
      letPass(match, GRAB.over - 0.03);
      expect(match.men[corner].isFree).toBe(false);
      until(match, () => match.men[corner].isFree || match.blows.length > 0, 0.1);
      expect(match.phase.time - from).toBeLessThan(GRAB.over + 0.1);
      isNotHeld(match);
      expect(match.health[other]).toBe(FULL_HEALTH);
    });

    it('gets past a guard, high or low', () => {
      for (const crouch of [false, true]) isThrown(fight(both(GOES), (time) => (time > GOES - STEP && time < GOES + 0.3 ? { walk: 'away', crouch } : undefined)));
    });

    it('comes too late against a blow that gets there first, a jump and a dash away', () => {
      const hit = fight(both(GOES), (time) => ({ presses: isAt(time, GOES - 0.06) ? ['light'] : [] }), {}, 1);
      isNotHeld(hit);
      expect(hit.blows).toMatchObject([{ on: corner }]);
      for (const press of ['jump', 'dash-away'] as const) isNotHeld(fight(both(GOES), (time) => ({ presses: isAt(time, GOES - 0.02) ? [press] : [] })));
    });

    it('is broken by both keys in time, which hurts nobody and leaves neither ahead', () => {
      const at = GOES + GRAB.from;
      const match = meet(both(GOES), both(at + BREAKS.within - 4 * STEP));
      until(match, () => told(match, 'broke-free').length > 0, 1);
      const free: (number | null)[] = [null, null];
      letPass(match, 1, () => match.men.forEach(({ isFree }, i) => (free[i] ??= isFree ? match.phase.time : null)));
      expect(told(match, 'grabbed', 'broke-free', 'slammed')).toEqual(['grabbed', 'broke-free']);
      expect(match.health).toEqual([FULL_HEALTH, FULL_HEALTH]);
      expect(free[0]).not.toBeNull();
      expect(Math.abs(free[0]! - free[1]!)).toBeLessThan(2 * STEP);
      expect(apartOf(match)).toBeCloseTo(BREAKS.apart, 1);
    });

    it('is not broken by both keys once it is too late, nor by one of them', () => {
      isThrown(fight(both(GOES), both(GOES + GRAB.from + BREAKS.within + 6 * STEP)));
      isThrown(fight(both(GOES), (time) => ({ presses: isAt(time, GOES + GRAB.from + 0.08) ? ['heavy'] : [] })));
    });

    it('comes to nothing when both go for it at once', () => {
      const match = fight(both(GOES), both(GOES));
      expect(told(match, 'grabbed', 'broke-free', 'slammed')).toEqual(['grabbed', 'broke-free']);
      expect(match.health).toEqual([FULL_HEALTH, FULL_HEALTH]);
    });

    it('never gets hold of a man who still has a blow to get over', () => {
      let held = 0;
      for (let after = 0.1; after < STUN.light + FREEZE.light + 0.2; after += 0.04) {
        const match = meet((time) => ({ presses: isAt(time, GOES) ? ['light'] : isAt(time, GOES + 0.14 + after) ? ['light', 'heavy'] : [] }), null, { apart: 0.9 });
        letPass(match, 1.4);
        const grabbed = when(match, 'grabbed');
        if (grabbed === undefined) continue;
        held++;
        expect(grabbed - (match.happenings.find(({ what }) => what === 'landed')!.time + FREEZE.light + STUN.light)).toBeGreaterThan(STEADY_AFTER - 3 * STEP);
      }
      expect(held).toBeGreaterThan(0);
    });

    it('never gets hold of a man on the floor, getting up, or barely up', () => {
      let up: number | null = null;
      const match = meet((time) => (time < 0.7 ? { presses: isAt(time, 0.3) ? ['heavy'] : [], crouch: true } : { walk: 'towards', presses: Math.round(time / STEP) % 131 === 0 ? ['light', 'heavy'] : [] }));
      until(match, () => match.men[other].isDown, 1);
      until(match, () => {
        if (!match.men[other].isDown) up ??= match.phase.time;
        return told(match, 'grabbed').length > 0;
      }, 5);
      expect(up).not.toBeNull();
      expect(match.phase.time - up!).toBeGreaterThan(0.09);
    });

    it('leaves both on the floor there is, from either end of it', () => {
      for (const end of [-1, 1]) {
        const match = meet(both(GOES), null, { middle: end * (FLOOR.limit - 0.55) });
        letPass(match, ALL_OVER, () => {
          for (const { place } of match.men) expect(Math.abs(place)).toBeLessThan(FLOOR.limit + 0.02);
        });
        isThrown(match);
        expect(match.men.map(({ isFree }) => isFree)).toEqual([true, true]);
        expect(apartOf(match)).toBeGreaterThan(1);
      }
    });

    it('can win a round with it', () => {
      const match = meet(both(GOES));
      match.health[other] = THROWN.damage - 1;
      until(match, () => match.phase.name === 'over', 4);
      expect(match.phase).toMatchObject({ how: 'knockout', winner: corner });
      expect(told(match, 'slammed', 'knocked-out', 'round-over')).toEqual(['slammed', 'knocked-out', 'round-over']);
      letPass(match, 3, () => expect(match.men[other].presence.targets.flatMap(({ shape }) => shape.to).every(Number.isFinite)).toBe(true));
      expect(match.men[other].isDown).toBe(true);
      expect(match.men[corner].doing.legs).toBe('won');
    });

    it('finishes a throw that the clock runs out on, which then costs him nothing', () => {
      const match = meet(both(GOES));
      until(match, () => told(match, 'grabbed').length > 0, 1);
      skipTo(match, 0.3);
      until(match, () => told(match, 'slammed').length > 0, 3);
      expect(match.phase).toMatchObject({ name: 'over', how: 'time', winner: null });
      expect(match.health).toEqual([FULL_HEALTH, FULL_HEALTH]);
      letPass(match, 4);
      expect(match.men.map(({ doing }) => doing.legs)).toEqual(['drawn', 'drawn']);
    });

    it('neither spends what he has smoked for on it nor does more with it, and breaks off a drag', () => {
      const match = meet((time) => ({ presses: isAt(time, 0.1) ? ['trick'] : isAt(time, 3) ? ['light', 'heavy'] : [] }), (time) => ({ presses: isAt(time, 2.8) ? ['trick'] : [] }));
      letPass(match, 7);
      expect(match.health[other]).toBe(FULL_HEALTH - THROWN.damage);
      expect(match.charged[corner]).not.toBeNull();
      expect(match.charged[other]).toBeNull();
      expect(told(match, 'charge-spent', 'charge-lost')).toEqual([]);
    });
  });
});
