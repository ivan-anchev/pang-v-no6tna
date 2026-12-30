// @module-tag slow
import { describe, expect, it } from 'vitest';
import { across, type Corner } from '../fight/presence';
import type { Contestant, Press } from '../match/contestant';
import type { Match } from '../match/match';
import { STEP } from '../match/rules';
import { MEN, letPass, matchOf, playing, until, type Plays } from './matches';

/** What a player may want of his man, and how it shows that he gets it. */
interface Wish {
  plays: Plays;
  isDone: (man: Contestant, thrown: number | undefined) => boolean;
}

const throws = (force: 'light' | 'heavy'): Wish => ({ plays: { presses: [force] }, isDone: (man, before) => man.thrown?.force === force && man.thrown.id !== before });
const WISHES = {
  'walk in': { plays: { walk: 'towards' }, isDone: (man) => man.doing.legs === 'walk-forward' },
  'walk out': { plays: { walk: 'away' }, isDone: (man) => man.doing.legs === 'walk-back' },
  crouch: { plays: { crouch: true }, isDone: (man) => man.doing.legs === 'crouch' },
  block: { plays: { walk: 'away' }, isDone: (man) => man.canGuard },
  jump: { plays: { presses: ['jump'] }, isDone: (man) => man.doing.legs === 'jump' },
  light: throws('light'),
  heavy: throws('heavy'),
} satisfies Record<string, Wish>;

/** What he is in the middle of when he is asked. */
interface State {
  /** How far apart the two are, in metres. */
  apart: number;
  /** What he plays before it: the last press starts it. */
  before?: Plays;
  presses?: readonly Press[];
  /** What the other man plays meanwhile. */
  others?: Plays;
  /** It starts once this is so, or with the last press. */
  from?: (match: Match, corner: Corner) => boolean;
  /** When he is asked, in seconds from its start. */
  asks: readonly number[];
  /** The longest anything may take to answer when it is asked for as late as that, in seconds. */
  answers: number;
}

const [WALKING, LIGHT, HEAVY] = [[0.05, 0.2], [0, 0.1, 0.2, 0.3], [0, 0.2, 0.4, 0.6, 0.8]];
const [OUT_OF_REACH, IN_REACH] = [2.6, 1.15];
/** Once he touches the floor. */
const landed = (match: Match, corner: Corner) => match.men[corner].doing.legs === 'jump' && !match.men[corner].isAloft;
const STATES: Record<string, State> = {
  'in his guard': { apart: OUT_OF_REACH, asks: [0.3], answers: 0.01 },
  'walking in': { apart: OUT_OF_REACH, before: { walk: 'towards' }, asks: WALKING, answers: 0.01 },
  'walking out': { apart: OUT_OF_REACH, before: { walk: 'away' }, asks: WALKING, answers: 0.01 },
  crouching: { apart: OUT_OF_REACH, before: { crouch: true }, asks: [0.3], answers: 0.01 },
  'a light that misses': { apart: OUT_OF_REACH, presses: ['light'], asks: LIGHT, answers: 0.3 },
  'a light that lands': { apart: IN_REACH, presses: ['light'], asks: LIGHT, answers: 0.42 },
  'a light he guards': { apart: IN_REACH, presses: ['light'], others: { walk: 'away' }, asks: LIGHT, answers: 0.42 },
  'the third in a row': { apart: IN_REACH, presses: ['light', 'light', 'light'], asks: [0, 0.2, 0.4, 0.55], answers: 0.66 },
  'a heavy that misses': { apart: OUT_OF_REACH, presses: ['heavy'], asks: HEAVY, answers: 0.7 },
  'a heavy that lands': { apart: IN_REACH, presses: ['heavy'], asks: HEAVY, answers: 0.9 },
  'a heavy he guards': { apart: IN_REACH, presses: ['heavy'], others: { walk: 'away' }, asks: HEAVY, answers: 0.9 },
  'a low heavy that misses': { apart: OUT_OF_REACH, before: { crouch: true }, presses: ['heavy'], asks: HEAVY, answers: 0.7 },
  'landing from a jump': { apart: OUT_OF_REACH, presses: ['jump'], from: landed, asks: [-0.1, 0, 0.1], answers: 0.135 },
};

/** How far apart the presses of a string come, in seconds. */
const BEAT = 0.2;
/** For how long a match is watched for an answer, in seconds. */
const WAITS = 1;

/** Seconds from when he is asked for something in the middle of that until he does it, or null if he never does. */
function answers(corner: Corner, state: State, wish: Wish, asked: number): number | null {
  const { apart, before = {}, presses = [], others = {}, from } = state;
  let [mine, his]: [Plays, Plays] = [before, others];
  const match = matchOf(corner, playing(() => mine), playing(() => his));
  match.phase = { name: 'fighting', time: 0 };
  const man = match.men[corner];
  man.takePlace((corner === 0 ? -1 : 1) * (apart / 2), corner === 0 ? 'right' : 'left');
  match.men[across(corner)].takePlace((corner === 0 ? 1 : -1) * (apart / 2), corner === 0 ? 'left' : 'right');
  const press = (plays: Plays) => {
    mine = plays;
    match.step();
    mine = { ...plays, presses: [] };
  };
  letPass(match, 0.3);
  presses.forEach((each, i) => {
    if (i > 0) letPass(match, BEAT);
    press({ ...before, presses: [each] });
  });
  let started = 0;
  if (from) {
    // It is asked for before that, so the first time round only finds out when it is.
    started = secondsUntil(match, () => from(match, corner));
    if (asked < 0) return answers(corner, { ...state, from: undefined, before, presses }, wish, started + asked);
  }
  letPass(match, asked);
  const thrown = man.thrown?.id;
  press(wish.plays);
  for (let waited = 0; waited < WAITS; waited += STEP) {
    if (wish.isDone(man, thrown)) return waited;
    match.step();
  }
  return null;
}

function secondsUntil(match: Match, isSo: () => boolean): number {
  const from = match.phase.time;
  until(match, isSo, 2);
  return match.phase.time - from;
}

const ms = (seconds: number) => String(Math.round(seconds * 1000));

describe.each(Object.entries(MEN))('%s', (name, corner) => {
  it('answers every press, whatever he is in the middle of', () => {
    const rows = Object.entries(STATES).map(([state, how]) => {
      const cells = Object.entries(WISHES).map(([wish, what]) => {
        const waits = how.asks.map((asked) => answers(corner, how, what, asked));
        const lost = waits.filter((wait) => wait === null).length;
        return { wish, longest: Math.max(0, ...waits.map((wait) => wait ?? 0)), lost, last: waits.at(-1) ?? null };
      });
      return { state, how, cells };
    });
    console.info(table(`${name}: the longest wait in ms (x how many presses were lost)`, Object.keys(WISHES), rows.map(({ state, how, cells }) => [`${state} (${how.asks.length})`, ...cells.map(({ longest, lost }) => ms(longest) + (lost ? ` x${lost}` : ''))])));
    for (const { state, how, cells } of rows) for (const { wish, longest, last } of cells) {
      expect(longest, `${wish} in ${state}`).toBeLessThanOrEqual(how.answers + STEP);
      expect(last, `${wish} at the end of ${state}`).not.toBeNull();
    }
  }, 240_000);
});

const table = (title: string, heads: readonly string[], rows: readonly (readonly string[])[]) =>
  [title, ['', ...heads], ...rows].map((row) => (typeof row === 'string' ? row : row.map((cell, i) => (i === 0 ? cell.padEnd(30) : cell.padStart(10))).join(''))).join('\n');

/** How a blow is thrown, and how many pictures at 60 a second he who struck is free before the other man, or after him when it is less than nothing. */
const BLOWS = {
  light: { apart: IN_REACH, crouch: false, press: 'light', 'Xiao Pang': { landed: 4, guarded: -2 }, No6tna: { landed: 6, guarded: 0 } },
  'low light': { apart: IN_REACH, crouch: true, press: 'light', 'Xiao Pang': { landed: 4, guarded: -2 }, No6tna: { landed: 6, guarded: 0 } },
  heavy: { apart: 1.4, crouch: false, press: 'heavy', 'Xiao Pang': { landed: 2, guarded: -6 }, No6tna: { landed: 4, guarded: -4 } },
  'low heavy': { apart: 1.3, crouch: true, press: 'heavy', 'Xiao Pang': { landed: null, guarded: -20 }, No6tna: { landed: null, guarded: -17 } },
} as const;

describe('who is free first', () => {
  const lead = (corner: Corner, { apart, crouch, press }: (typeof BLOWS)[keyof typeof BLOWS], guards: boolean): number => {
    let pressed = false;
    const mine = playing((time) => ({ crouch, presses: !pressed && time > 0.3 && (pressed = true) ? [press] : [] }));
    const match: Match = matchOf(corner, mine, playing(() => (guards && match.men[corner].thrown ? { walk: 'away', crouch } : {})));
    match.phase = { name: 'fighting', time: 0 };
    match.men[corner].takePlace((corner === 0 ? -1 : 1) * (apart / 2), corner === 0 ? 'right' : 'left');
    match.men[across(corner)].takePlace((corner === 0 ? 1 : -1) * (apart / 2), corner === 0 ? 'left' : 'right');
    secondsUntil(match, () => match.blows.length > 0);
    expect(match.blows[0]!.guarded).toBe(guards);
    const free: [number | null, number | null] = [null, null];
    for (let at = 0; free.includes(null) && at < 4; at += STEP) {
      match.step();
      ([corner, across(corner)] as const).forEach((who, i) => { if (match.men[who].isFree) free[i] ??= at; });
    }
    return (free[1]! - free[0]!) * 60;
  };

  it('is as the rules want it, to a picture either way', () => {
    const rows = Object.entries(MEN).flatMap(([name, corner]) => Object.entries(BLOWS).map(([blow, how]) => ({ name, blow, wanted: how[name as keyof typeof MEN], landed: lead(corner, how, false), guarded: lead(corner, how, true) })));
    const shown = (pictures: number) => (pictures > 0 ? '+' : '') + pictures.toFixed(1);
    console.info(table('how many pictures sooner he who struck is free', ['landed', 'guarded'], rows.map(({ name, blow, landed, guarded }) => [`${name}, ${blow}`, shown(landed), shown(guarded)])));
    for (const { name, blow, wanted, landed, guarded } of rows) {
      // One that takes him off his feet gives him who struck all the time in the world.
      if (wanted.landed !== null) expect(Math.abs(landed - wanted.landed), `${name}, ${blow}`).toBeLessThan(1);
      expect(Math.abs(guarded - wanted.guarded), `${name}, ${blow} guarded`).toBeLessThan(1);
    }
  });
});
