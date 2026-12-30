// @module-tag slow
import { describe, expect, it } from 'vitest';
import { FACINGS, TOWARDS, type Facing } from '../character/facing';
import { RANGE } from '../character/motion/range';
import { across, type Force } from '../fight/presence';
import type { Press } from '../match/contestant';
import type { Match } from '../match/match';
import { STEP } from '../match/rules';
import { MEN, every, isAt, letPass, matchOf, playing, toRound, until, type Plays } from './matches';
import type { Man } from './men';
import { ballOf, slides } from './soles';

/** Seconds between two pictures of a screen. */
const PICTURE = 1 / 60;

/** When he presses, in seconds: at eight moments across a stride, once he is up to speed. */
const PRESSES = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => 0.16 + i * 0.032);
/** As fast as they walk, in metres a second. */
const WALKS = { 'Xiao Pang': { towards: 2.2, away: 1.5 }, No6tna: { towards: 2.7, away: 1.9 } } as const;
type Way = keyof (typeof WALKS)['No6tna'];
/** How much of that is still walking on, and how far a foot may creep under his weight, in metres. */
const [WALKS_ON, STRIDES_INTO, CREEPS] = [0.8, 0.65, 0.02];

const hipsOf = (man: Man) => man.onStage('hips', [0, 1, 0])[0];

/** How it goes, picture by picture, when he presses in the middle of a walk with nobody in reach. */
function throwing(name: keyof typeof MEN, force: Force, way: Way, side: Facing, at: number) {
  const corner = MEN[name];
  const match = matchOf(corner, playing((time) => ({ walk: way, presses: isAt(time, at) ? [force as Press] : [] })));
  const middle = way === 'towards' ? 0 : side === 'left' ? 1.5 : -1.5;
  toRound(match, corner, { apart: way === 'towards' ? 3.5 : 1.3, side, middle });
  const man = match.men[corner] as Man;
  letPass(match, at - 0.1);
  // A foot he turns on as he winds up has its heel go round.
  const [soles, heads] = [slides(man, [ballOf]), TOWARDS[man.facing] * (way === 'towards' ? 1 : -1)];
  let was = hipsOf(man);
  const pictures: { at: number; share: number; busy: boolean }[] = [];
  letPass(match, 0.1 + (force === 'light' ? 0.27 : 1), () => {
    soles.see();
    if (pictures.length < Math.floor((match.phase.time - at + 0.1) / PICTURE + 1e-6)) {
      const is = hipsOf(man);
      pictures.push({ at: match.phase.time - at, share: ((is - was) * heads) / PICTURE / WALKS[name][way], busy: man.thrown !== null });
      was = is;
    }
  });
  return { pictures, crept: soles.furthest };
}

const BOTH = Object.keys(MEN) as (keyof typeof MEN)[];
const WAYS = ['towards', 'away'] as const;

describe.each(BOTH)('%s on the move', (name) => {
  describe.each(FACINGS.flatMap((side) => WAYS.map((way) => [way, side] as const)))('going %s from the %s', (way, side) => {
    it('walks on under a light as if there were none', () => {
      for (const at of PRESSES) {
        const { pictures, crept } = throwing(name, 'light', way, side, at);
        for (const { at: when, share } of pictures) expect(share, `pressed at ${at}, ${when.toFixed(3)} s after`).toBeGreaterThan(WALKS_ON);
        expect(crept).toBeLessThan(CREEPS);
      }
    });

    it('takes his walk into a heavy, and is off again as soon as he is through with it', () => {
      for (const at of PRESSES) {
        const { pictures, crept } = throwing(name, 'heavy', way, side, at);
        const setsOut = pictures.filter(({ at: when }) => when > 0 && when < 0.06);
        for (const { share } of setsOut) expect(share, `pressed at ${at}`).toBeGreaterThan(STRIDES_INTO);
        const through = pictures.findIndex(({ at: when, busy }) => when > 0.1 && !busy);
        expect(through, `pressed at ${at}`).toBeGreaterThan(0);
        expect(pictures[through + 3]!.share, `pressed at ${at}`).toBeGreaterThan(WALKS_ON);
        expect(crept).toBeLessThan(CREEPS);
      }
    });
  });

  /** When it lands, in seconds from the press, and how far off the other man was at that. */
  const landing = (force: Force, walk: Way | undefined, apart: number, at = 0.16): { gap: number; after: number | null } => {
    const match = matchOf(MEN[name], playing((time) => ({ walk, presses: isAt(time, at) ? [force as Press] : [] })));
    toRound(match, MEN[name], { apart });
    letPass(match, at);
    const gap = apartIn(match);
    let after: number | null = null;
    letPass(match, 0.6, () => { if (match.blows.length > 0) after ??= match.phase.time - at; });
    return { gap, after };
  };

  /** The furthest off the other man may be as he presses. */
  const reachOf = (force: Force, walk?: Way): number => Math.max(...Array.from({ length: 30 }, (_, i) => landing(force, walk, 1.2 + i * (force === 'light' ? 0.02 : 0.045))).map(({ gap, after }) => (after === null ? 0 : gap)));

  /** How far ahead of him his fist is as his light is out. */
  const fistAhead = (walk?: Way): number => {
    const match = matchOf(MEN[name], playing((time) => ({ walk, presses: isAt(time, 0.16) ? ['light'] : [] })));
    toRound(match, MEN[name], { apart: 2 });
    letPass(match, 0.16 + 0.096);
    const { presence, place } = match.men[MEN[name]] as Man;
    return Math.abs(presence.strike!.shapes.at(-1)!.to[0] - place);
  };

  it('stops on his way back for a light at a man in reach, which lands as soon as from where he stands', () => {
    for (const apart of [1.06, 1.0]) {
      const { gap, after } = landing('light', 'away', apart, 0.08);
      expect(gap).toBeGreaterThan(1.05);
      expect(after, `from ${gap.toFixed(2)} m`).not.toBeNull();
      expect(Math.abs(after! - landing('light', undefined, gap).after!), `from ${gap.toFixed(2)} m`).toBeLessThan(1.1 * PICTURE);
    }
  });

  it('reaches as far with a light on his way back as from where he stands, from wherever that has him by then', () => {
    expect(fistAhead('away')).toBeGreaterThan(fistAhead() - 0.02);
  });

  it('gets a third of a metre further into a heavy that he walks into', { timeout: 60_000 }, () => {
    const [stands, walks] = [reachOf('heavy'), reachOf('heavy', 'towards')];
    expect(walks - stands).toBeGreaterThan(0.28);
    expect(walks - stands).toBeLessThan(0.42);
  });

  it('lands on the move when it does from where he stands', { timeout: 60_000 }, () => {
    for (const force of ['light', 'heavy'] as const) for (const apart of [1.4, 1.45, 1.5, 1.55]) {
      const walking = landing(force, 'towards', apart);
      const { after } = landing(force, undefined, walking.gap);
      if (after === null) continue;
      expect(walking.after, `a ${force} from ${walking.gap.toFixed(2)} m`).not.toBeNull();
      expect(Math.abs(walking.after! - after), `a ${force} from ${walking.gap.toFixed(2)} m`).toBeLessThan(1.1 * PICTURE);
    }
  });

  it('is sent out of reach by the third light on a guard, however he walks into it', () => {
    const match: Match = matchOf(MEN[name], playing((time) => ({ walk: 'towards', presses: every(time, 0.1) ? ['light'] : [] })), playing(() => ({ walk: 'away' })));
    toRound(match, MEN[name], { apart: 1.4, middle: 1 });
    until(match, () => match.blows.length === 3, 4);
    until(match, () => match.men[across(MEN[name])].isFree, 1);
    expect(match.blows.every(({ guarded }) => guarded)).toBe(true);
    expect(apartIn(match)).toBeGreaterThan(RANGE.light.standing.onTheSpot);
  });

  it('keeps an attack that comes with the crouch he ends his walk in, or right after it', { timeout: 30_000 }, () => {
    for (const walk of WAYS) for (const force of ['light', 'heavy'] as const) for (const at of PRESSES) for (const late of [0, PICTURE]) {
      const crouches = (time: number) => time > at - STEP / 2;
      const match = matchOf(MEN[name], playing((time) => ({ walk: crouches(time) ? undefined : walk, crouch: crouches(time), presses: isAt(time, at + late) ? [force] : [] })));
      toRound(match, MEN[name], { apart: 3 });
      const man = match.men[MEN[name]];
      letPass(match, at + late + 2 * PICTURE);
      expect(man.thrown, `${force} at ${at}, ${walk}`).toMatchObject({ force, height: force === 'heavy' && name === 'Xiao Pang' ? 'rising' : 'low' });
    }
  });

  /** What keeps him from walking, and what the two do for it. */
  const BUSY: Record<string, { apart: number; before: (time: number) => Plays; others?: (time: number) => Plays }> = {
    'a light': { apart: 3, before: (time) => ({ presses: isAt(time, 0.1) ? ['light'] : [] }) },
    'a heavy': { apart: 3, before: (time) => ({ presses: isAt(time, 0.1) ? ['heavy'] : [] }) },
    'a jump': { apart: 3, before: (time) => ({ presses: isAt(time, 0.1) ? ['jump'] : [] }) },
    'a light on his guard': { apart: 1.1, before: () => ({ walk: 'away' }), others: (time) => ({ presses: isAt(time, STEP) ? ['light'] : [] }) },
    'a heavy on his guard': { apart: 1.1, before: () => ({ walk: 'away' }), others: (time) => ({ presses: isAt(time, STEP) ? ['heavy'] : [] }) },
  };
  it.each(Object.entries(BUSY))('walks off in the first picture after %s when the key is down by then', (_, { apart, before, others }) => {
    let isAsked = false;
    const match = matchOf(MEN[name], playing((time) => (isAsked ? { walk: 'towards' } : before(time))), others && playing(others));
    toRound(match, MEN[name], { apart });
    const man = match.men[MEN[name]] as Man;
    until(match, () => !man.isFree, 1);
    letPass(match, 0.1);
    isAsked = true;
    until(match, () => man.isFree, 2);
    const from = hipsOf(man);
    letPass(match, PICTURE);
    expect(man.doing.legs).toBe('walk-forward');
    letPass(match, 2 * PICTURE);
    expect((hipsOf(man) - from) * TOWARDS[man.facing]).toBeGreaterThan(0.04);
  });

  it('stops where he is to shut his guard on his way back, and never comes forward for it', () => {
    for (const at of PRESSES) {
      const match = matchOf(MEN[name], playing(() => ({ walk: 'away' })), playing((time) => ({ presses: isAt(time, at) ? ['light'] : [] })));
      toRound(match, MEN[name], { apart: 1.2 });
      const man = match.men[MEN[name]] as Man;
      letPass(match, 0.1);
      let soles = slides(man, [ballOf]);
      let was = hipsOf(man);
      letPass(match, at + 0.2, () => {
        const is = hipsOf(man);
        if (man.doing.legs !== 'shut') soles = slides(man, [ballOf]);
        soles.see();
        expect(soles.furthest, `struck at ${at}`).toBeLessThan(CREEPS);
        expect(((is - was) * TOWARDS[man.facing]) / STEP, `struck at ${at}, ${match.phase.time.toFixed(3)} s`).toBeLessThan(0.3);
        was = is;
      });
    }
  });

  it('goes on forward through light, light and heavy that hit nobody', () => {
    const match = matchOf(MEN[name], playing((time) => ({ walk: 'towards', presses: [0.1, 0.32].some((at) => isAt(time, at)) ? ['light'] : isAt(time, 0.54) ? ['heavy'] : [] })));
    toRound(match, MEN[name], { apart: 3.5 });
    const man = match.men[MEN[name]] as Man;
    const heads = TOWARDS[man.facing];
    letPass(match, 0.1);
    let was = hipsOf(man);
    const kinds = new Set<Force>();
    for (let i = 0; i < 36; i++) {
      letPass(match, PICTURE);
      if (man.thrown) kinds.add(man.thrown.force);
      const is = hipsOf(man);
      expect(((is - was) * heads) / PICTURE, `picture ${i}`).toBeGreaterThan(STRIDES_INTO * WALKS[name].towards);
      was = is;
    }
    expect([...kinds]).toEqual(['light', 'heavy']);
  });
});

const apartIn = ({ men: [one, other] }: Match): number => Math.abs(one.place - other.place);
