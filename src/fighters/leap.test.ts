import { describe, expect, it } from 'vitest';
import type { Driver } from '../match/driver';
import type { Match } from '../match/match';
import { DAMAGE } from '../match/rules';
import { MEN, isAt, letPass, matchOf, nobody, playing, toRound, until, type Plays } from './matches';

/** Xiao Pang's leap at the other man. No6tna has none. */

const [LEAPER, OTHER] = [MEN['Xiao Pang'], MEN.No6tna];
const leaping = playing((time) => ({ presses: isAt(time, 0.1) ? ['special'] : [] }));
const GUARDING: Plays = { walk: 'away' };

function leapAt(other: Driver, apart: number, side: 'left' | 'right' = 'left'): Match {
  const match = matchOf(LEAPER, leaping, other);
  toRound(match, LEAPER, { apart, side });
  return match;
}

/** How long he is open for once his foot is back on the floor, if a guard has stopped it, in seconds. */
const OPEN = { least: 0.25, most: 0.5 };

describe.each(['left', 'right'] as const)('a leap from the %s', (side) => {
  it.each([1.1, 1.5, 1.9, 2.2])('hits once with the foot in front, harder than a light one and softer than a heavy, from %s m', (apart) => {
    const match = leapAt(nobody, apart, side);
    letPass(match, 1.6);
    expect(match.blows).toHaveLength(1);
    const [blow] = match.blows;
    expect(blow).toMatchObject({ by: LEAPER, force: 'medium', height: 'flying', guarded: false });
    expect(blow!.damage).toBeCloseTo(DAMAGE.medium * match.men[blow!.on].weight.takes, 6);
    expect([DAMAGE.light, DAMAGE.medium, DAMAGE.heavy]).toEqual([...[DAMAGE.light, DAMAGE.medium, DAMAGE.heavy]].sort((a, b) => a - b));
  });

  it('knocks him back, on his feet', () => {
    const match = leapAt(nobody, 1.5, side);
    const stood = match.men[OTHER].place;
    until(match, () => match.blows.length > 0, 1);
    letPass(match, 0.9, () => expect(match.men[OTHER].isDown).toBe(false));
    expect(Math.abs(match.men[OTHER].place - stood)).toBeGreaterThan(0.3);
  });

  it('is stopped by the guard of a man on his feet, and leaves him who leapt open when he comes down', () => {
    const match = leapAt(playing(() => GUARDING), 1.25, side);
    until(match, () => match.blows.length > 0, 1);
    expect(match.blows[0]).toMatchObject({ guarded: true });
    until(match, () => !match.men[LEAPER].isAloft, 1);
    let open = 0;
    until(match, () => { open++; return match.men[LEAPER].isFree; }, 1);
    expect(open / 240).toBeGreaterThan(OPEN.least);
    expect(open / 240).toBeLessThan(OPEN.most);
  });

  it('is paid for then', () => {
    const match: Match = leapAt(playing(() => (match.blows.length > 0 && match.men[OTHER].isFree ? { walk: 'towards', presses: ['heavy'] } : GUARDING)), 1.25, side);
    until(match, () => match.blows.some(({ by }) => by === OTHER), 1.6);
    expect(match.blows.find(({ by }) => by === OTHER)).toMatchObject({ guarded: false });
  });

  it('gets past a man who guards low', () => {
    const match = leapAt(playing(() => ({ ...GUARDING, crouch: true })), 1.4, side);
    until(match, () => match.blows.length > 0, 1);
    expect(match.blows[0]).toMatchObject({ guarded: false });
  });
});
