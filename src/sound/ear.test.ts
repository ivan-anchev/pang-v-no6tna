import { describe, expect, it } from 'vitest';
import type { Match } from '../match/match';
import { STEP } from '../match/rules';
import { MEN, isAt, matchOf, nobody, playing, toRound, until, type Plays } from '../fighters/matches';
import { cuesOf, type Cue } from './cues';
import { Ear } from './ear';

const FRAME = 4 * STEP;

/** Listens to a match picture by picture, and says when it heard what. */
function listen(match: Match, seconds: number, tired: readonly [number, number] = [0, 0], ear = new Ear(() => 0)): (Cue & { heardAt: number })[] {
  const heard: (Cue & { heardAt: number })[] = [];
  for (let time = 0; time < seconds; time += FRAME) {
    for (let i = 0; i < 4; i++) match.step();
    heard.push(...ear.hear(match, FRAME, tired).map((cue) => ({ ...cue, heardAt: time })));
  }
  return heard;
}
const sounds = (cues: readonly Cue[]) => cues.map(({ sound }) => sound);

describe('what is heard as a match goes on', () => {
  it('a round is called, and then the fight', () => {
    const heard = sounds(listen(matchOf(0, nobody), 2));
    expect(heard.filter((sound) => sound.startsWith('call'))).toEqual(['call-round', 'call-fight']);
  });

  it('the bell strikes as many times as there have been rounds', () => {
    const strikes = (round: number) => cuesOf({ time: 0, what: 'round-called', round }, () => [0, 1.6, 0], () => 0).filter(({ sound }) => sound === 'call-round').length;
    expect([1, 2, 3].map(strikes)).toEqual([1, 2, 3]);
  });

  it.each([['landed', false, 'heavy'], ['guarded', true, 'guard']] as const)('one that has %s is heard in the very picture that shows it', (what, guards, as) => {
    const match = matchOf(MEN['Xiao Pang'], playing((time) => ({ walk: 'towards', presses: isAt(time % 1, 0) ? ['heavy'] : [] })), guards ? playing(() => ({ walk: 'away' })) : nobody);
    until(match, () => match.phase.name === 'fighting', 5);
    const ear = new Ear(() => 0);
    for (let picture = 0; picture < 600; picture++) {
      for (let i = 0; i < 4; i++) match.step();
      const heard = sounds(ear.hear(match, FRAME, [0, 0]));
      if (match.happenings.some((news) => news.what === what)) return expect(heard.filter((sound) => sound.includes(as))).not.toEqual([]);
    }
    expect.unreachable('no blow');
  });

  it('a knockout is called once the loser lies there, as on the screen, and not with the blow', () => {
    const match = matchOf(MEN['Xiao Pang'], playing((time) => ({ walk: 'towards', presses: isAt(time % 0.5, 0) ? ['heavy'] : [] })));
    until(match, () => match.phase.name === 'fighting', 5);
    match.health = [100, 5];
    const heard = listen(match, 6);
    const [blow, call] = [heard.find(({ sound }) => sound === 'last-blow')!, heard.find(({ sound }) => sound === 'call-knock-out')!];
    const [hit, lies] = [match.happenings.find(({ what }) => what === 'knocked-out')!, match.happenings.find((news) => news.what === 'hit-the-floor' && news.zone === 'chest')!];
    expect(call.heardAt - blow.heardAt).toBeCloseTo(lies.time - hit.time, 1);
    expect(sounds(heard).filter((sound) => sound === 'call-knock-out')).toHaveLength(1);
    expect(heard.find(({ sound }) => sound === 'laugh-xiao-pang')!.heardAt).toBeGreaterThan(call.heardAt);
  });

  it.each([[MEN['Xiao Pang'], ['click-xiao-pang', 'draw-xiao-pang', 'smoke-xiao-pang']], [MEN.No6tna, ['draw-no6tna', 'smoke-no6tna']]] as const)('man %i is heard to light up, draw and blow out, in that order', (corner, order) => {
    const match = matchOf(corner, playing((time) => ({ presses: isAt(time, 0.1) ? ['trick'] : [] })));
    until(match, () => match.phase.name === 'fighting', 5);
    expect(sounds(listen(match, 1.4)).filter((sound) => /^(click|draw|smoke)/.test(sound))).toEqual(order);
  });

  it.each(Object.entries(MEN))('%s throws the other man, whose back is heard once, and whose fall from a blow is still heard as before', (_, corner) => {
    const falls = (presses: Plays['presses'], apart: number) => {
      const match = matchOf(corner, playing((time) => ({ crouch: presses!.length === 1, presses: isAt(time, 0.3) ? presses : [] })));
      toRound(match, corner, { apart });
      const ear = new Ear(() => 0);
      ear.hear(match, FRAME, [0, 0]);
      return sounds(listen(match, 1.6, [0, 0], ear)).filter((sound) => /^(slam|fall-body|grab|shove)/.test(sound));
    };
    const [grab, slam, ...more] = falls(['light', 'heavy'], 1.1);
    expect([grab, slam]).toEqual([expect.stringMatching(/^grab/), expect.stringMatching(/^slam/)]);
    // He rolls over to get up, and that is all.
    expect(more.length).toBeLessThan(2);
    if (corner === MEN.No6tna) expect(falls(['heavy'], 0.95)).toContain('fall-body');
  });

  it('only a tired man is heard to breathe', () => {
    const match = matchOf(0, nobody);
    until(match, () => match.phase.name === 'fighting', 5);
    const breaths = sounds(listen(match, 6, [0.9, 0.1])).filter((sound) => sound.startsWith('breath'));
    expect(breaths.length).toBeGreaterThan(2);
    expect(new Set(breaths)).toEqual(new Set(['breath-xiao-pang']));
  });

  it('nothing of one match is still to come in the next', () => {
    const ear = new Ear(() => 0);
    const match = matchOf(0, nobody);
    listen(match, FRAME, [0, 0], ear);
    const next = matchOf(0, nobody);
    expect(sounds(listen(next, 1, [0, 0], ear)).filter((sound) => sound.startsWith('call'))).toEqual(['call-round']);
  });
});
