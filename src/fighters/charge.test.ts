// @module-tag slow
import { describe, expect, it } from 'vitest';
import { across, type Corner } from '../fight/presence';
import type { Happening } from '../match/happenings';
import type { Match } from '../match/match';
import { CHARGED, CHIPPED, COUNTER, FREEZE, ROUND_TIME } from '../match/rules';
import { MEN, isAt, letPass, matchOf, nobody, playing, skipTo, toRound, until, type Plays } from './matches';

type What = Happening['what'];
const only = <W extends What>(match: Match, what: W) => match.happenings.filter((news): news is Extract<Happening, { what: W }> => news.what === what);

/** When the smoke he has drawn is out, in seconds from the press, and when he is long done with it all. */
const SMOKED_BY = 1.12;
const DONE_BY = 2.25;

type Press = NonNullable<Plays['presses']>[number];
/** Does one thing after another, each at its time. */
const pressing = (script: Record<number, Press>, held: Omit<Plays, 'presses'> = {}) => playing((time) => ({ ...held, presses: Object.entries(script).filter(([at]) => isAt(time, Number(at))).map(([, press]) => press) }));

describe.each(Object.entries(MEN))('%s smokes', (_, corner) => {
  const other = across(corner);
  const play = (script: Record<number, Press>, { against = nobody, apart = 1.2, seconds = 3, side = 'left' as 'left' | 'right', held = {} } = {}): Match => {
    const match = matchOf(corner, pressing(script, held), against);
    toRound(match, corner, { apart, side });
    letPass(match, seconds);
    return match;
  };
  const costOf = (match: Match) => only(match, 'landed').find(({ on }) => on === other)!.damage;

  it('and has more behind his next blow from the moment the smoke leaves his lips', () => {
    const match = play({ 0.1: 'trick' }, { apart: 3, seconds: SMOKED_BY + 0.1 });
    const [[drew], [charged], [smoked]] = [only(match, 'drew'), only(match, 'charged'), only(match, 'smoked')];
    expect(charged).toMatchObject({ by: corner });
    expect(charged!.time).toBe(smoked!.time);
    expect(drew!.time).toBeLessThan(charged!.time);
    expect(match.charged[corner]).toMatchObject({ since: charged!.time });
    expect(match.charged[other]).toBeNull();
  });

  it('is open to a blow until then, and free to guard from then on', () => {
    const guards = (hitAt: number) => {
      const match = matchOf(corner, playing((time) => ({ walk: time > hitAt ? 'away' : undefined, presses: isAt(time, 0.1) ? ['trick'] : [] })), pressing({ [hitAt]: 'heavy' }));
      toRound(match, corner, { apart: 1.2 });
      letPass(match, 2);
      return only(match, 'guarded').some(({ on }) => on === corner);
    };
    expect(guards(0.15)).toBe(false);
    expect(guards(SMOKED_BY)).toBe(true);
  });

  it.each([['light', false, 1.1], ['light', true, 1.1], ['heavy', false, 1.5], ['heavy', true, 1.5]] as const)('and gets out of the way of nothing meanwhile: a %s, crouching %s', (blow, crouch, apart) => {
    for (const side of ['left', 'right'] as const)
      for (let at = 0.2; at < 0.75; at += 0.13) {
        const against = playing((time) => ({ crouch, presses: isAt(time, at) ? [blow] : [] }));
        expect(only(play({ 0.1: 'trick' }, { against, apart, side }), 'landed'), `at ${at.toFixed(2)} s, on the ${side}`).toMatchObject([{ on: corner }]);
      }
  });

  it.each([['a blow of his own', { 0.1: 'trick', 0.4: 'heavy' }], ['a jump', { 0.1: 'trick', 0.4: 'jump' }]] as const)('for nothing if %s breaks it off', (_what, script) => {
    const match = play(script, { apart: 3 });
    expect(only(match, 'charged')).toHaveLength(0);
    expect(match.charged[corner]).toBeNull();
  });

  it('for nothing if he is hit meanwhile', () => {
    const match = play({ 0.1: 'trick' }, { against: pressing({ 0.15: 'light' }) });
    expect(only(match, 'landed').some(({ on }) => on === corner)).toBe(true);
    expect(only(match, 'charged')).toHaveLength(0);
  });

  describe.each(['left', 'right'] as const)('on the %s', (side) => {
    it.each([['light', false], ['heavy', false], ['light', true], ['heavy', true]] as const)('and a %s takes off so much more and is all of it: crouching %s', (blow, crouch) => {
      const held = { crouch };
      const plain = play({ 2: blow }, { side, held });
      const match = play({ 0.1: 'trick', 2: blow }, { side, held });
      expect(costOf(match)).toBeCloseTo(costOf(plain) * CHARGED.damage, 5);
      expect(only(match, 'thrown').filter(({ by }) => by === corner)).toMatchObject([{ charged: true }]);
      expect(only(match, 'charge-spent')).toMatchObject([{ by: corner, on: other, guarded: false, charged: true }]);
      expect(match.charged[corner]).toBeNull();
    });
  });

  it('and a light one holds them as long as a harder one does, and a heavy one floors', () => {
    const [light, heavy] = [play({ 0.1: 'trick', 2: 'light' }), play({ 0.1: 'trick', 2: 'heavy' }, { seconds: 3.5 })];
    expect(only(light, 'landed')[0]!.held).toBe(FREEZE.medium);
    expect(only(light, 'hit-the-floor')).toHaveLength(0);
    expect(only(heavy, 'landed')[0]!.held).toBe(CHARGED.freeze);
    expect(only(heavy, 'hit-the-floor').every(({ by }) => by === other)).toBe(true);
    expect(only(heavy, 'hit-the-floor').length).toBeGreaterThan(0);
  });

  it.each(['light', 'heavy'] as const)('and a %s lands no sooner and reaches no further', (blow) => {
    const landsAt = (match: Match) => only(match, 'landed')[0]?.time;
    expect(landsAt(play({ 0.1: 'trick', 2: blow }))).toBe(landsAt(play({ 2: blow })));
    const far = blow === 'light' ? 1.33 : 1.85;
    expect(landsAt(play({ 0.1: 'trick', 2: blow }, { apart: far }))).toBeUndefined();
  });

  it('and a guard still stops it, for some of his health, but never the last of it', () => {
    const guarding = playing(() => ({ walk: 'away' as const }));
    const match = play({ 0.1: 'trick', 2: 'heavy' }, { against: guarding, apart: 1.1, seconds: 1.9 });
    match.men[other].takePlace(match.men[corner].place + Math.sign(match.men[other].place - match.men[corner].place) * 1.2, match.men[other].facing);
    match.health[other] = CHARGED.chips - 1;
    letPass(match, 1);
    expect(only(match, 'guarded')).toMatchObject([{ charged: true, damage: CHARGED.chips - 2 }]);
    expect(only(match, 'charge-spent')).toMatchObject([{ guarded: true }]);
    expect(match.health[other]).toBe(1);
    expect(CHARGED.chips).toBeGreaterThan(CHIPPED.heavy);
  });

  it('and keeps it when he strikes at nothing', () => {
    const match = play({ 0.1: 'trick', 2: 'light' }, { apart: 3 });
    expect(only(match, 'thrown')).toHaveLength(1);
    expect(match.charged[corner]).not.toBeNull();
  });

  it('and has it for so long, and again for as long if he smokes again', () => {
    const match = play({ 0.1: 'trick', 3: 'trick' }, { apart: 3, seconds: SMOKED_BY });
    const first = only(match, 'charged')[0]!;
    letPass(match, 4);
    const [, second] = only(match, 'charged');
    expect(match.charged[corner]!.since).toBe(second!.time);
    until(match, () => match.charged[corner] === null, CHARGED.lasts);
    const [lost] = only(match, 'charge-lost');
    expect(lost).toMatchObject({ by: corner, how: 'time' });
    expect(lost!.time - second!.time).toBeCloseTo(CHARGED.lasts, 1);
    expect(second!.time).toBeGreaterThan(first.time);
  });

  it('and loses it as he is knocked down', () => {
    const match = play({ 0.1: 'trick' }, { against: playing((time) => ({ crouch: true, presses: isAt(time, DONE_BY) ? ['heavy'] : [] })) });
    expect(only(match, 'charge-lost')).toMatchObject([{ by: corner, how: 'floored' }]);
  });

  it('and loses it with the round', () => {
    const match = play({ 0.1: 'trick' }, { apart: 3, seconds: SMOKED_BY });
    skipTo(match, 0.2);
    letPass(match, 0.4);
    expect(only(match, 'charge-lost')).toMatchObject([{ by: corner, how: 'round' }]);
    expect(match.charged).toEqual([null, null]);
  });

  it('and catching the other man on his way in with it is worth a little more, not both', () => {
    // Late enough for the two not to land together, and too soon for him to have drawn back out of the way.
    const setsOut = corner === MEN.No6tna ? 2.04 : 2.15;
    const plain = play({ 2: 'heavy' });
    const match = play({ 0.1: 'trick', 2: 'heavy' }, { against: pressing({ [setsOut]: 'heavy' }) });
    const caught = only(match, 'landed').find(({ by }) => by === corner)!;
    expect(caught.big).toBe(true);
    expect(caught.damage).toBeCloseTo(costOf(plain) * (Math.max(COUNTER.damage, CHARGED.damage) + CHARGED.onACounter), 5);
  });
});

it('nobody keeps a man on the floor or in a string for good with it', () => {
  for (const corner of [0, 1] as const satisfies readonly Corner[]) {
    // Smokes whenever the other man lies there, and goes for him with everything as he gets up.
    let [last, smokes] = [0, false];
    const loops = playing((time) => {
      const down = match.men[across(corner)].isDown;
      if (down && !smokes) [last, smokes] = [time, true];
      if (!down) smokes = false;
      return { walk: match.charged[corner] || !down ? 'towards' : undefined, presses: isAt(time, last) && down ? ['trick'] : !down && Math.round(time * 240) % 60 === 0 ? ['heavy'] : [] };
    });
    const match: Match = matchOf(corner, loops, playing((time) => ({ walk: 'away', crouch: time % 2 < 1 })));
    toRound(match, corner, { apart: 1.4 });
    let free = 0;
    until(match, () => {
      const man = match.men[across(corner)];
      if (match.phase.name === 'fighting' && man.canGuard && !man.isDown) free++;
      return match.phase.name === 'over';
    }, ROUND_TIME + 1);
    expect(free / 240).toBeGreaterThan(5);
  }
}, 120_000);
