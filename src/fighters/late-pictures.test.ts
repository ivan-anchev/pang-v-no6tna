import { describe, expect, it } from 'vitest';
import { Person } from '../game/players/controls';
import { Keyboard } from '../game/players/keyboard';
import { PLAYER_KEYS } from '../game/players/keys';
import { ROUND_TIME } from '../match/rules';
import { Steps } from '../match/steps';
import { matchOf, toRound } from './matches';

const [KEYS] = PLAYER_KEYS;
/** How long a finger stays on a key, in seconds: less than a picture lasts at thirty a second. */
const TAP = 0.03;

interface Tap {
  code: string;
  at: number;
}

/** How long each picture is there, over and over, in seconds. */
const SIXTY = [1 / 60];
const LATE = {
  'thirty a second': [1 / 30],
  'as few as this Mac shows on a near-empty battery': [1 / 26, 1 / 53, 1 / 40, 1 / 30, 1 / 26, 1 / 45],
};

/** Plays a round for so many `seconds` on the clock on the wall, as the page does: keys are heard as they are tapped, and the match goes on with each picture. */
function play(pictures: readonly number[], taps: readonly Tap[], seconds: number) {
  const keyboard = new Keyboard(KEYS);
  const match = matchOf(0, new Person([keyboard]));
  toRound(match, 0, { apart: 0.85 });
  const moves = taps.flatMap(({ code, at }) => [{ type: 'keydown' as const, code, at }, { type: 'keyup' as const, code, at: at + TAP }]).sort((one, other) => one.at - other.at);
  const steps = new Steps();
  for (let now = 0, i = 0; now < seconds; i++) {
    const lasts = pictures[i % pictures.length]!;
    now += lasts;
    while (moves[0] && moves[0].at <= now) {
      const { type, code, at } = moves.shift()!;
      keyboard.hear(type, code, at * 1000);
    }
    for (let left = steps.take(lasts); left > 0; left--) match.step();
  }
  const since = match.happenings.find(({ what }) => what === 'fight-called')!.time;
  return { clock: match.clock, landed: match.happenings.flatMap((news) => (news.what === 'landed' ? [{ force: news.force, height: news.height, at: news.time - since }] : [])) };
}

/** Two quick ones, far enough apart for each to land by itself but not to have him out of reach, and a heavy one. */
const TAPS: readonly Tap[] = [
  ...[0.5, 1.413].map((at) => ({ code: KEYS.press.light, at })),
  { code: KEYS.press.heavy, at: 2.507 },
];

describe.each(Object.entries(LATE))('at %s', (_, pictures) => {
  it('a round lasts as long as at sixty', () => {
    const left = play(pictures, [], 20).clock;
    expect(left).toBeCloseTo(ROUND_TIME - 20, 1);
    expect(Math.abs(left - play(SIXTY, [], 20).clock)).toBeLessThan(Math.max(...pictures));
  });

  it('every key that is tapped counts, and its blow lands when it does at sixty, give or take one picture', () => {
    const [few, many] = [play(pictures, TAPS, 5).landed, play(SIXTY, TAPS, 5).landed];
    expect(many.length).toBeGreaterThanOrEqual(TAPS.length);
    expect(few.map(({ force, height }) => ({ force, height }))).toEqual(many.map(({ force, height }) => ({ force, height })));
    few.forEach(({ at }, i) => expect(Math.abs(at - many[i]!.at)).toBeLessThan(Math.max(...pictures)));
  });
});
