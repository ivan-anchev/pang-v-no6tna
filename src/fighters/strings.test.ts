import { describe, expect, it } from 'vitest';
import { RANGE } from '../character/motion/range';
import { across } from '../fight/presence';
import type { Press } from '../match/contestant';
import type { Match } from '../match/match';
import { STRING } from '../match/rules';
import { MEN, every, isAt, letPass, matchOf, playing, toRound, until } from './matches';

/** How often somebody hammers away at a button, in seconds. */
const TAPS = 0.1;

const apartIn = ({ men }: Match) => Math.abs(men[0].place - men[1].place);

describe.each(Object.entries(MEN))('a string of quick punches by %s', (_, corner) => {
  const other = across(corner);

  it('is three, and the third sends the other man out of its reach', () => {
    const match = matchOf(corner, playing(() => ({ presses: ['light'] })));
    toRound(match, corner, { apart: 1.05 });
    until(match, () => match.blows.length === STRING, 2);
    expect(match.blows.map(({ inARow }) => inARow)).toEqual([1, 2, 3]);
    until(match, () => match.men[other].isFree, 2);
    expect(apartIn(match)).toBeGreaterThan(RANGE.light.standing.onTheSpot);
  });

  it.each([1.05, 1.2])('gives him his guard back before the next one, with nowhere to go and however he is pressed, from %s m', (apart) => {
    // He walks up to him again before he goes on: hammering away keeps his feet where they are.
    const pressing = playing((time) => ({ walk: 'towards', presses: every(time, TAPS) && apartIn(match) < RANGE.light.standing.onTheSpot ? ['light'] : [] }));
    const match: Match = matchOf(corner, pressing, playing(() => (match.blows.length > 0 ? { walk: 'away' } : {})));
    toRound(match, corner, { apart, middle: corner === 0 ? 3.4 : -3.4, side: corner === 0 ? 'left' : 'right' });
    letPass(match, 4);
    expect(match.blows.length).toBeGreaterThan(STRING);
    expect(match.blows.slice(STRING).every(({ guarded }) => guarded)).toBe(true);
  });

  it('puts him on the floor if it ends in a heavy one', () => {
    const presses: [number, Press][] = [[0, 'light'], [0.2, 'light'], [0.3, 'heavy']];
    const match = matchOf(corner, playing((time) => ({ presses: presses.filter(([at]) => isAt(time, at)).map(([, press]) => press) })));
    toRound(match, corner, { apart: 1.05 });
    until(match, () => match.men[other].isDown, 2);
    expect(match.blows.map(({ force }) => force)).toEqual(['light', 'light', 'heavy']);
  });

  it.each(['standing', 'crouching'] as const)('leaves a man it knocks out in a heap where he stood, %s', (held) => {
    const match = matchOf(corner, playing((time) => ({ crouch: held === 'crouching', presses: isAt(time, 0.1) ? ['light'] : [] })), playing(() => ({ crouch: held === 'crouching' })));
    toRound(match, corner, { apart: 1.05 });
    letPass(match, 0.09);
    match.health[other] = 1;
    const [stood, was] = [match.men[other].place, match.men[other].rise];
    let highest = -Infinity;
    until(match, () => match.phase.name === 'over', 1);
    letPass(match, 5, () => { highest = Math.max(highest, match.men[other].rise); });
    expect(match.men[other].isDown).toBe(true);
    expect(Math.abs(match.men[other].place - stood)).toBeLessThan(0.2);
    expect(highest).toBeLessThan(was + 0.05);
  });
});
