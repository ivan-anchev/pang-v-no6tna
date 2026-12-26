import { describe, expect, it } from 'vitest';
import { across } from '../fight/presence';
import { Listener, type Happening } from '../match/happenings';
import type { Match } from '../match/match';
import { STEP } from '../match/rules';
import { MEN, isAt, letPass, matchOf, nobody, playing, toRound, until, type Plays } from './matches';

const told = (match: Match) => match.happenings.map(({ what }) => what);
const only = <What extends Happening['what']>(match: Match, what: What) => match.happenings.filter((news): news is Extract<Happening, { what: What }> => news.what === what);
/** The two so far apart, one of them following a script. */
const play = (corner: 0 | 1, script: (time: number) => Plays, { apart = 1.02, seconds = 1.5, answer = nobody } = {}) => {
  const match = matchOf(corner, playing(script), answer);
  toRound(match, corner, { apart });
  letPass(match, seconds);
  return match;
};

describe.each(Object.entries(MEN))('what is told of %s', (_, corner) => {
  const other = across(corner);

  it.each(['light', 'heavy'] as const)('a %s is thrown before it lands, on whom and where it does', (force) => {
    const match = play(corner, (time) => ({ presses: isAt(time, 0.2) ? [force] : [] }));
    const [[thrown], [landed]] = [only(match, 'thrown'), only(match, 'landed')];
    expect(thrown).toMatchObject({ by: corner, force, height: 'high' });
    expect(landed).toMatchObject({ by: corner, on: other, force, zone: match.blows[0]!.zone, at: match.blows[0]!.at });
    expect(thrown!.time).toBeLessThan(landed!.time);
    expect(told(match)).not.toContain('guarded');
  });

  it('a blow into the air is only thrown', () => {
    const match = play(corner, (time) => ({ walk: 'away', presses: isAt(time, 0.2) ? ['light'] : [] }), { apart: 3 });
    expect(told(match)).toContain('thrown');
    expect(told(match)).not.toContain('landed');
  });

  it('a blow on a guard is guarded', () => {
    const answer = playing((time) => (time > 0.21 ? { walk: 'away' } : {}));
    const match = play(corner, (time) => ({ presses: isAt(time, 0.2) ? ['heavy'] : [] }), { answer });
    expect(only(match, 'guarded')[0]).toMatchObject({ by: corner, on: other, force: 'heavy', guarded: true });
    expect(told(match)).not.toContain('landed');
  });

  it('steps come one foot after the other, where he is', () => {
    const match = play(corner, () => ({ walk: 'towards' }), { apart: 3.4, seconds: 1 });
    const steps = only(match, 'stepped');
    expect(steps.length).toBeGreaterThan(3);
    steps.slice(1).forEach(({ foot }, i) => expect(foot).not.toBe(steps[i]!.foot));
    for (const { by, at: [along, up], speed } of steps) {
      expect(by).toBe(corner);
      expect(Math.abs(along)).toBeLessThan(2.2);
      expect(up).toBe(0);
      expect(speed).toBeGreaterThan(0.2);
    }
  });

  it.each([['jump', undefined, 3], ['over', 'towards', 1.2]] as const)('a %s leaves the floor once and comes down once', (how, walk, apart) => {
    const match = play(corner, (time) => ({ walk: time < 0.3 ? walk : undefined, presses: isAt(time, 0.1) ? ['jump'] : [] }), { apart });
    const [[jumped, ...again], [down, ...downAgain]] = [only(match, 'jumped'), only(match, 'came-down')];
    expect(jumped).toMatchObject({ by: corner, how });
    expect(down!.time).toBeGreaterThan(jumped!.time + 0.3);
    expect(down!.speed).toBeGreaterThan(2);
    expect([...again, ...downAgain]).toHaveLength(0);
  });

  it('his trick has him blow smoke from his lips, once', () => {
    const match = play(corner, (time) => ({ presses: isAt(time, 0.1) ? ['trick'] : [] }), { apart: 3, seconds: 3 });
    const smoked = only(match, 'smoked');
    expect(smoked).toHaveLength(1);
    expect(smoked[0]).toMatchObject({ by: corner });
    expect(smoked[0]!.at[1]).toBeGreaterThan(1.3);
  });

  it.each([['a heavy', false], ['a sweep', true]] as const)('%s knocks no smoke out of him who has drawn none', (_, crouch) => {
    const answer = playing((time) => ({ crouch, presses: isAt(time, 0.3) ? ['heavy'] : [] }));
    const match = play(corner, () => ({}), { answer });
    expect(told(match)).toContain('landed');
    expect(told(match)).not.toContain('smoked');
  });

  it('a blow knocks out of him the smoke he has just drawn, and he has none left after it', () => {
    const answer = playing((time) => ({ presses: isAt(time, 0.45) || isAt(time, 1.8) ? ['heavy'] : [] }));
    const match = play(corner, (time) => ({ presses: isAt(time, 0.1) ? ['trick'] : [] }), { answer, seconds: 3 });
    expect(only(match, 'landed').filter(({ on }) => on === corner).length).toBeGreaterThan(0);
    expect(only(match, 'smoked')).toHaveLength(1);
  });

  it('a sweep has the other man hit the floor with his seat, his back and his head', () => {
    const match = play(corner, (time) => ({ crouch: time < 0.8, presses: isAt(time, 0.3) ? ['heavy'] : [] }));
    const hits = only(match, 'hit-the-floor');
    expect(hits.map(({ zone }) => zone)).toEqual(expect.arrayContaining(['belly', 'chest', 'head']));
    for (const { by, speed } of hits) {
      expect(by).toBe(other);
      expect(speed).toBeGreaterThan(0.1);
    }
  });

  it('a match is told from its first round to its last', () => {
    const match = matchOf(corner, playing((time) => ({ walk: 'towards', presses: isAt(time % 0.5, 0) ? ['heavy'] : [] })));
    until(match, () => match.phase.name === 'finished', 200);
    const rounds = match.happenings.filter(({ what }) => /called|over$|out$/.test(what)).filter(({ what }) => what !== 'jumped');
    expect(rounds.map(({ what }) => what)).toEqual(['round-called', 'fight-called', 'knocked-out', 'round-over', 'round-called', 'fight-called', 'knocked-out', 'round-over', 'match-over']);
    expect(only(match, 'knocked-out')[0]).toMatchObject({ by: corner, on: other });
    expect(only(match, 'round-over')[0]).toMatchObject({ how: 'knockout', winner: corner, round: 1 });
    expect(match.happenings.map(({ time }) => time)).toEqual(match.happenings.map(({ time }) => time).toSorted((a, b) => a - b));
  }, 20_000);
});

describe('a listener', () => {
  it('hears everything once, however many steps go by in between, and starts afresh with another match', () => {
    const script = (time: number): Plays => ({ walk: 'towards', presses: isAt(time % 0.4, 0) ? ['light'] : [] });
    const listener = new Listener();
    const match = matchOf(0, playing(script));
    const heard: Happening[] = [];
    for (let i = 0; i < 40; i++) {
      letPass(match, (1 + (i % 7)) * 3 * STEP);
      heard.push(...listener.hear(match));
    }
    expect(heard).toEqual(match.happenings);
    expect(listener.hear(match)).toEqual([]);
    expect(listener.hear(matchOf(0, nobody))).toMatchObject([{ what: 'round-called' }]);
  });
});
