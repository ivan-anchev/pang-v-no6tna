import { describe, expect, it } from 'vitest';
import { FACINGS, type Facing } from '../character/facing';
import { across } from '../fight/presence';
import type { Match } from '../match/match';
import { FLOOR, MEN, isAt, letPass, matchOf, playing, toRound, type Plays } from './matches';
import type { Man } from './men';
import { ballOf, slides } from './soles';

/** How far each dashes and how long it takes him, in metres and seconds. */
const DASHES = {
  'Xiao Pang': { towards: { metres: 1, seconds: 0.37 }, away: { metres: 0.7, seconds: 0.42 } },
  No6tna: { towards: { metres: 1.3, seconds: 0.3 }, away: { metres: 0.95, seconds: 0.38 } },
} as const;
/** When he is asked to, in seconds. */
const AT = 0.1;
/** They stand no nearer than this, in metres, give or take a finger's breadth. */
const NEAREST_APART = FLOOR.nearest + 0.02 - 0.01;

const hipsOf = (man: Man) => man.onStage('hips', [0, 1, 0])[1];
const apartIn = ({ men }: Match) => Math.abs(men[0].place - men[1].place);

describe.each(Object.keys(MEN) as (keyof typeof MEN)[])('%s dashes', (name) => {
  const corner = MEN[name];
  const dashing = (way: 'towards' | 'away', apart: number, { side = 'left', plays = () => ({}), his = () => ({}) }: { side?: Facing; plays?: (time: number) => Plays; his?: (time: number) => Plays } = {}) => {
    const match = matchOf(corner, playing((time) => {
      const { presses = [], ...held } = plays(time);
      return { ...held, presses: isAt(time, AT) ? [...presses, `dash-${way}`] : presses };
    }), playing(his));
    toRound(match, corner, { apart, side });
    return { match, man: match.men[corner] as Man };
  };

  it.each(FACINGS.flatMap((side) => (['towards', 'away'] as const).map((way) => [way, side] as const)))('%s from the %s, as far as he is meant to, his feet planted wherever they stand and his legs under him', (way, side) => {
    const { metres, seconds } = DASHES[name][way];
    const { match, man } = dashing(way, way === 'towards' ? 3 : 1.3, { side });
    letPass(match, AT);
    const [from, stood, soles] = [man.place, hipsOf(man), slides(man, [ballOf])];
    let [over, lowest] = [0, stood];
    letPass(match, 0.6, () => {
      soles.see();
      lowest = Math.min(lowest, hipsOf(man));
      if (man.doing.legs.startsWith('dash')) over = match.phase.time - AT;
    });
    expect(Math.abs(man.place - from)).toBeCloseTo(metres, 1);
    expect(over).toBeCloseTo(seconds, 1);
    expect(soles.furthest).toBeLessThan(0.01);
    expect(stood - lowest).toBeLessThan(0.14);
  });

  it.each(['light', 'heavy'] as const)('and throws a %s out of a dash in, not before he is well on his way, however early it was pressed', (press) => {
    for (const after of [0.02, 0.1, 0.15, 0.22]) {
      const { match, man } = dashing('towards', name === 'No6tna' ? 2.3 : 2, { plays: (time) => ({ presses: isAt(time, AT + after) ? [press] : [] }) });
      let thrown: number | null = null;
      letPass(match, 1, () => { if (man.thrown) thrown ??= match.phase.time - AT; });
      expect(thrown, `pressed after ${after} s`).toBeCloseTo(Math.max(0.15, after), 1);
      expect(match.blows.map(({ by, force }) => [by, force]), `pressed after ${after} s`).toEqual([[corner, press]]);
    }
  });

  it.each(FACINGS)('and keeps his legs under him in a heavy out of one, whenever it was pressed, from the %s', (side) => {
    for (const after of [0.15, 0.18, 0.21, 0.24, 0.27]) for (const apart of [1.6, 2.2, 3]) {
      const { match, man } = dashing('towards', apart, { side, plays: (time) => ({ presses: isAt(time, AT + after) ? ['heavy'] : [] }) });
      letPass(match, AT);
      const stood = hipsOf(man);
      let lowest = stood;
      letPass(match, 0.8, () => { lowest = Math.min(lowest, hipsOf(man)); });
      expect(stood - lowest, `pressed after ${after} s, ${apart} m apart`).toBeLessThan(0.14);
    }
  }, 20_000);

  it('and throws nothing out of one away before he is through with it', () => {
    const { match, man } = dashing('away', 1.3, { plays: (time) => ({ presses: isAt(time, AT + 0.3) ? ['light'] : [] }) });
    let during = false;
    letPass(match, 0.8, () => { during ||= man.thrown !== null && man.doing.legs === 'dash-back'; });
    expect(during).toBe(false);
  });

  it('and cannot guard meanwhile', () => {
    for (const way of ['towards', 'away'] as const) {
      const { match, man } = dashing(way, 1.9, { plays: () => ({ walk: 'away' }) });
      letPass(match, AT + 0.05);
      expect(man.canGuard).toBe(false);
      letPass(match, 0.5);
      expect(man.canGuard).toBe(true);
    }
  });

  it.each([[0.2, true], [0.07, false]] as const)('as soon as he is through with a punch he threw %f s before he asked: %s', (before, does) => {
    const match = matchOf(corner, playing((time) => ({ presses: [...(isAt(time, AT) ? ['light' as const] : []), ...(isAt(time, AT + before) ? ['dash-towards' as const] : [])] })));
    toRound(match, corner, { apart: 3 });
    const legs = new Set<string>();
    letPass(match, 0.6, () => legs.add(match.men[corner].doing.legs));
    expect(legs.has('dash-forward')).toBe(does);
  });

  it.each(FACINGS)('up to the other man and never into him, whatever that one does, from the %s', (side) => {
    const answers = { stands: () => ({}), walks: () => ({ walk: 'towards' }), dashes: (time: number) => ({ presses: isAt(time, AT) ? ['dash-towards'] : [] }), later: (time: number) => ({ presses: isAt(time, AT + 0.1) ? ['dash-towards'] : [] }) } as const satisfies Record<string, (time: number) => Plays>;
    for (const [what, his] of Object.entries(answers)) for (const apart of [1.4, 1.7, 2, 2.4, 2.8]) {
      const { match } = dashing('towards', apart, { side, his });
      let nearest = Infinity;
      letPass(match, 0.9, () => { nearest = Math.min(nearest, apartIn(match)); });
      expect(nearest, `he ${what}, ${apart} m apart`).toBeGreaterThan(NEAREST_APART - (what === 'walks' ? 0.06 : 0));
    }
  });

  it('nowhere at the end of the stage or right in front of the other man', () => {
    for (const [way, middle] of [['towards', 0], ['away', -FLOOR.limit + 0.55]] as const) {
      const { match, man } = dashing(way, 1.06);
      toRound(match, corner, { apart: 1.06, middle });
      const from = man.place;
      letPass(match, 0.7);
      expect(Math.abs(man.place - from), way).toBeLessThan(0.05);
      expect(match.men[across(corner)].isReeling).toBe(false);
    }
  });
});
