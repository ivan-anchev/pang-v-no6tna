// @module-tag slow
import { describe, expect, it } from 'vitest';
import { across, type Corner } from '../fight/presence';
import { nearness } from '../geometry/capsule';
import type { Happening, News } from '../match/happenings';
import type { Match } from '../match/match';
import { BEHIND, FULL_HEALTH, GUARD_STUN, RUN_OVER, SHRUGGED_OFF, STEP } from '../match/rules';
import { FLOOR, MEN, isAt, letPass, matchOf, nobody, playing, toRound, until, type Plays } from './matches';
import { NEAREST, bareFlesh, no6tna, xiaoPang } from './men';

/** From where the ones that go ahead get to the other man, and from where the knee touches one who stands there, in metres. */
const FROM = [NEAREST + 0.05, 1.5, 1.9];
const SIDES = ['left', 'right'] as const;
/** When he throws it, and for how long it is watched after that, in seconds. */
const GOES = 0.6;
const WATCHED = 4.4;
/** When he smokes before one, and how much later he then throws it, in seconds. */
const SMOKES = 0.05;
const SMOKED = 2.2;
/** How far from when it is meant to one lands, in seconds: nearer or further off he runs into it sooner or later. */
const GIVE = 0.07;

type Script = (time: number) => Plays | undefined;
const ahead: Script = (time) => (isAt(time, GOES) ? { walk: 'towards', presses: ['special'] } : undefined);
const alone: Script = (time) => (isAt(time, GOES) ? { presses: ['special'] } : undefined);
const guarding: Script = (time) => (time > GOES + 0.02 ? { walk: 'away' } : undefined);
const pressing = (press: 'light' | 'heavy', ...at: readonly number[]): Script => (time) => ({ presses: at.some((moment) => isAt(time, GOES + moment)) ? [press] : [] });

const { 'Xiao Pang': XIAO_PANG, No6tna: NO6TNA } = MEN;

interface Fought {
  match: Match;
  /** What has been told of since he threw it. */
  news: readonly Happening[];
  /** How long after he threw it the first blow landed, in seconds. */
  landed: number;
  /** When each of them could do something again after a blow, in seconds. */
  free: Record<Corner, number>;
  /** How high the lower of his feet got, in metres. */
  rose: number;
  wasDown: Record<Corner, boolean>;
}

function fight(corner: Corner, mine: Script, his: Script | null, { apart = 1.4, side = 'left' as (typeof SIDES)[number], middle = 0 } = {}): Fought {
  const match = matchOf(corner, playing(mine), his ? playing(his) : nobody);
  toRound(match, corner, { apart, side, middle });
  const told = match.happenings.length;
  const free = { 0: Infinity, 1: Infinity };
  const wasDown = { 0: false, 1: false };
  let [rose, landed] = [0, NaN];
  letPass(match, GOES + WATCHED, () => {
    const { men, phase: { time }, blows } = match;
    rose = Math.max(rose, Math.min(men[corner].feet.front, men[corner].feet.back));
    if (blows.length > 0 && Number.isNaN(landed)) landed = time - GOES;
    for (const each of [0, 1] as const) {
      if (men[each].isDown) wasDown[each] = true;
      if (blows.length > 0 && !men[each].isFree) free[each] = Infinity;
      else if (blows.length > 0 && free[each] === Infinity) free[each] = time;
    }
  });
  return { match, news: match.happenings.slice(told), landed, free, rose, wasDown };
}

const first = <What extends News['what']>({ news }: Fought, what: What, by?: Corner) => news.find((one): one is Extract<Happening, { what: What }> => one.what === what && (by === undefined || ('by' in one && one.by === by)));

describe.each([
  { name: 'Xiao Pang’s shoulder charge', by: XIAO_PANG, special: 'shoulder-charge', lands: 0.4, behind: BEHIND['shoulder-charge']! },
  { name: 'No6tna’s lunging kick', by: NO6TNA, special: 'lunging-kick', lands: 0.27, behind: BEHIND['lunging-kick']! },
] as const)('$name', ({ by, special, lands, behind }) => {
  const other = across(by);

  describe.each(SIDES)('from the %s', (side) => {
    it.each(FROM)('gets to a man %f m off and floors him, his feet on the floor all the way', (apart) => {
      const fought = fight(by, ahead, null, { apart, side });
      expect(first(fought, 'thrown', by)!.special).toBe(special);
      expect(Math.abs(fought.landed - lands)).toBeLessThan(GIVE);
      expect(fought.wasDown).toEqual({ [by]: false, [other]: true });
      expect(fought.rose).toBeLessThan(0.08);
    });

    it.each(FROM)('is stopped by a guard from %f m off, and leaves him behind', (apart) => {
      const fought = fight(by, ahead, guarding, { apart, side });
      expect(first(fought, 'landed', by)).toBeUndefined();
      expect(first(fought, 'guarded', by)).toBeDefined();
      expect(fought.wasDown[other]).toBe(false);
      expect(fought.free[by] - fought.free[other]).toBeCloseTo(behind, 1);
      expect(Math.abs(fought.free[by] - fought.free[other] - behind)).toBeLessThan(2.5 * STEP);
    });

    it('gets to him with the edge of the stage behind either of them', () => {
      for (const middle of [-1, 1].map((end) => end * (FLOOR.limit - 0.7))) expect(fight(by, ahead, null, { apart: 1.4, side, middle }).wasDown[other]).toBe(true);
    });
  });

  it('takes more off with a drag of smoke behind it, and uses that up', () => {
    const smokesFirst: Script = (time) => (isAt(time, SMOKES) ? { presses: ['trick'] } : ahead(time - SMOKED));
    const [plain, charged] = [ahead, smokesFirst].map((script) => fight(by, script, null));
    expect(first(charged!, 'landed', by)!.damage).toBeGreaterThan(first(plain!, 'landed', by)!.damage * 1.2);
    expect(charged!.match.charged[by]).toBeNull();
  });
});

describe('on his way in with his shoulder', () => {
  it.each(SIDES)('a blow hurts him and doesn’t stop him, from the %s', (side) => {
    const fought = fight(XIAO_PANG, ahead, pressing('light', 0.1), { apart: 1.4, side });
    const shrugged = first(fought, 'shrugged-off')!;
    expect(shrugged).toMatchObject({ by: NO6TNA, on: XIAO_PANG, held: SHRUGGED_OFF.freeze });
    expect(shrugged.damage).toBeGreaterThan(0);
    expect(fought.wasDown).toEqual({ [XIAO_PANG]: false, [NO6TNA]: true });
  });

  it('only one does: the next stops him', () => {
    const fought = fight(XIAO_PANG, ahead, pressing('light', 0, 0.05, 0.1, 0.15, 0.2), { apart: 1.2 });
    expect(fought.news.filter(({ what }) => what === 'shrugged-off')).toHaveLength(1);
    expect(first(fought, 'landed', XIAO_PANG)).toBeUndefined();
  });

  it.each(SIDES)('he is taken by a throw all the same, from the %s', (side) => {
    const fought = fight(XIAO_PANG, ahead, (time) => (isAt(time, GOES + 0.2) ? { presses: ['light', 'heavy'] } : undefined), { apart: 1.4, side });
    expect(first(fought, 'grabbed', NO6TNA)).toBeDefined();
    expect(first(fought, 'landed', XIAO_PANG)).toBeUndefined();
  });
});

describe('No6tna’s rising knee', () => {
  it.each(SIDES)('is there almost at once for a man right in front of him, and floors him, from the %s', (side) => {
    const fought = fight(NO6TNA, alone, null, { apart: NEAREST + 0.02, side });
    expect(first(fought, 'thrown', NO6TNA)!.special).toBe('rising-knee');
    expect(fought.landed).toBeLessThan(0.22);
    expect(fought.wasDown[XIAO_PANG]).toBe(true);
  });

  it('lifts him off the floor by no more than a hand’s breadth or three', () => {
    const { rose } = fight(NO6TNA, alone, null, { apart: 2.4 });
    expect(rose).toBeGreaterThan(0.15);
    expect(rose).toBeLessThan(0.33);
  });

  it('leaves him wide open to a man who has stopped it', () => {
    const fought = fight(NO6TNA, alone, guarding, { apart: NEAREST + 0.05 });
    expect(first(fought, 'guarded', NO6TNA)).toBeDefined();
    expect(fought.free[NO6TNA] - fought.free[XIAO_PANG]).toBeGreaterThan(GUARD_STUN.heavy);
  });

  // A player who sees him in the air has all this time to answer.
  it.each(SIDES.flatMap((side) => (['heavy', 'light', null] as const).map((blow) => [blow, side] as const)))('knocks a man who jumps in out of the air, whatever he throws from there: %s, from the %s', (blow, side) => {
    for (const later of [0.25, 0.3, 0.35, 0.4, 0.45]) {
      const leaves = GOES - later;
      const jumpsIn: Script = (time) => ({ walk: time < GOES ? 'towards' : undefined, presses: isAt(time, leaves) ? ['jump'] : blow && isAt(time, leaves + 0.35) ? [blow] : [] });
      const fought = fight(NO6TNA, alone, jumpsIn, { apart: 2.4, side });
      expect(first(fought, 'landed')?.by, `${later} s after he left the floor`).toBe(NO6TNA);
      expect(fought.wasDown).toEqual({ [NO6TNA]: false, [XIAO_PANG]: true });
    }
  });

  it.each(SIDES)('does the same to a man who leaps at him, from the %s', (side) => {
    for (const later of [0.1, 0.15, 0.2, 0.25]) {
      const fought = fight(NO6TNA, alone, (time) => (isAt(time, GOES - later) ? { presses: ['special'] } : undefined), { apart: 2, side });
      expect(first(fought, 'landed')?.by, `${later} s after he left the floor`).toBe(NO6TNA);
    }
  });
});

describe('the key', () => {
  it('alone has Xiao Pang leap, as ever', () => {
    const fought = fight(XIAO_PANG, alone, null, { apart: 2.4 });
    expect(first(fought, 'thrown', XIAO_PANG)).toMatchObject({ height: 'flying', special: null });
  });
});

describe('the pause as the shoulder charge gets there', () => {
  it.each(SIDES.flatMap((side) => ([FULL_HEALTH, 1] as const).map((health) => [health, side] as const)))('shows him folded over the shoulder with both feet off the floor, with %s health left, from the %s', (health, side) => {
    const match = matchOf(XIAO_PANG, playing(ahead));
    toRound(match, XIAO_PANG, { apart: 1.4, side });
    match.health[NO6TNA] = health;
    until(match, () => match.blows.length > 0, 2);
    letPass(match, RUN_OVER.freeze * 0.7);
    const { [XIAO_PANG]: rams, [NO6TNA]: rammed } = match.men;
    const towards = Math.sign(rams.whereIs('hips')[0] - rammed.whereIs('hips')[0]);
    expect(Math.min(rammed.feet.front, rammed.feet.back), 'metres off the floor').toBeGreaterThan(0.08);
    expect((rammed.whereIs('lips')[0] - rammed.whereIs('hips')[0]) * towards, 'metres his mouth is out over him').toBeGreaterThan(0.45);
  });
});

describe('the shoulder charge, up close', () => {
  // It has counted for nothing 3 cm short of a man who had just breathed out.
  it('counts a little further than it gets by the end, as a fist does', () => {
    const match = matchOf(XIAO_PANG, playing(ahead));
    toRound(match, XIAO_PANG, { apart: 3.4 });
    let further = 0;
    letPass(match, GOES + 1, () => { further = Math.max(further, match.men[XIAO_PANG].presence.strike?.live ? match.men[XIAO_PANG].presence.strike!.further : 0); });
    expect(match.blows).toEqual([]);
    expect(further).toBeGreaterThan(0.04);
  });

  it.each(SIDES)('goes past him with the head and not into him, from the %s', (side) => {
    const match = matchOf(XIAO_PANG, playing(ahead));
    toRound(match, XIAO_PANG, { apart: 1.4, side });
    until(match, () => match.blows.length > 0, 2);
    letPass(match, RUN_OVER.freeze * 0.7);
    const [head, trunk] = [bareFlesh(xiaoPang, (bone) => bone === 'head'), bareFlesh(no6tna, (bone) => /^(chest|spine|belly|hips)/.test(bone))];
    expect(Math.min(...head.flatMap((one) => trunk.map((other) => nearness(one, other).apart))), 'metres between them').toBeGreaterThan(0.02);
  });
  // Tucked in past a guard as it is past his ribs, it can't be seen from in front, and he looks as if he had none.
  it.each(SIDES)('keeps his head up where a guard stops him, from the %s', (side) => {
    const match = matchOf(XIAO_PANG, playing(ahead), playing(guarding));
    toRound(match, XIAO_PANG, { apart: 1.4, side });
    const top = () => Math.max(...bareFlesh(xiaoPang, (bone) => bone === 'head').map(({ from, to, fromRadius, toRadius }) => Math.max(from[1] + fromRadius, to[1] + toRadius)));
    until(match, () => match.blows.length > 0, 2);
    const asItLands = top();
    letPass(match, match.blows[0]!.held * 0.9);
    expect(match.blows[0]!.guarded).toBe(true);
    expect(asItLands - top(), 'metres it went down').toBeLessThan(0.04);
  });
});
