import { describe, expect, it } from 'vitest';
import type { MatchView } from '../../match/match';
import { FULL_HEALTH, ROUND_TIME } from '../../match/rules';
import loops from './loops.json';
import { CREDITS } from './loops';
import { fromNextDoor, moodOf } from './score';

const FIGHT = { phase: { name: 'fighting', time: 0 }, clock: ROUND_TIME, health: [FULL_HEALTH, FULL_HEALTH], wins: [0, 0], breather: null } as const;

describe('the music of a match', () => {
  it('builds as a round gets on, by the clock or by who is nearly beaten', () => {
    const [early, late, bad] = [moodOf(FIGHT), moodOf({ ...FIGHT, clock: 25 }), moodOf({ ...FIGHT, health: [FULL_HEALTH, 15] })];
    for (const hot of [late, bad]) {
      expect(hot.beat).toBeGreaterThan(early.beat + 3);
      expect(hot.below).toBeGreaterThan(early.below * 1.5);
    }
  });

  it('is played faster in the last seconds, and only then', () => {
    expect([45, 11, 5].map((clock) => moodOf({ ...FIGHT, clock }).pitch)).toEqual([1, 1, expect.closeTo(1.05)]);
  });

  it('is another one once somebody can win the match', () => {
    expect([moodOf(FIGHT).loop, moodOf({ ...FIGHT, wins: [1, 0] }).loop, moodOf({ ...FIGHT, wins: [1, 1] }).loop]).toEqual(['fight', 'match-point', 'match-point']);
  });

  it('goes under when a round is over, without turning to another', () => {
    const over = moodOf({ ...FIGHT, phase: { name: 'over', time: 0, how: 'knockout', winner: 0 }, wins: [1, 0] });
    expect(over.loop).toBeNull();
    expect(over.beat).toBeLessThan(-20);
  });

  it('goes on with the same piece once the match is won, out in the open again', () => {
    const wins = [2, 0] as const;
    const [over, won] = [moodOf({ ...FIGHT, phase: { name: 'over', time: 5, how: 'knockout', winner: 0 }, wins }), moodOf({ ...FIGHT, phase: { name: 'finished', time: 1, winner: 0 }, wins })];
    expect(won.loop).toBe(moodOf({ ...FIGHT, wins: [1, 0] }).loop);
    expect(won.beat).toBeGreaterThan(over.beat + 15);
    expect(won.below).toBeGreaterThan(over.below * 10);
  });

  it('makes room for a man who is off to the pillar, and is back as soon as he is', () => {
    const [here, away, back] = ([null, { by: 0, time: 6, isBack: false }, { by: 0, time: 0.1, isBack: true }] satisfies MatchView['breather'][]).map((breather) => moodOf({ ...FIGHT, breather }));
    expect(away!.beat).toBeLessThan(here!.beat - 4);
    expect(away!.loop).toBe(here!.loop);
    expect(back).toEqual(here);
  });

  it('goes on behind the pause screen, but further off', () => {
    const [here, there] = [moodOf(FIGHT), fromNextDoor(moodOf(FIGHT))];
    expect(there.loop).toBe(here.loop);
    expect(there.beat).toBeLessThan(here.beat);
    expect(there.below).toBeLessThan(here.below);
  });
});

describe('whose the music is', () => {
  it('every loop is under a licence that lets a free game ship it, and says all that this asks for', () => {
    for (const [name, { title, author, source, licence, terms, changes }] of Object.entries(loops)) {
      expect({ title: !!title, author: !!author, changes: !!changes, source: source.startsWith('https://'), terms: terms.startsWith('https://creativecommons.org/') }, name).toEqual({ title: true, author: true, changes: true, source: true, terms: true });
      expect(licence).toMatch(/^CC (0|BY) [\d.]+( [A-Z]{2})?$/);
    }
  });

  it('nobody is left out or named twice', () => {
    expect(new Set(CREDITS.map(({ source }) => source))).toEqual(new Set(Object.values(loops).map(({ source }) => source)));
    expect(CREDITS).toHaveLength(new Set(CREDITS.map(({ source }) => source)).size);
  });
});
