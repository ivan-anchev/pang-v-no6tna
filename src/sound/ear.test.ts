import { describe, expect, it } from 'vitest';
import { across, type Corner } from '../fight/presence';
import type { Match } from '../match/match';
import { STEP } from '../match/rules';
import { MEN, isAt, matchOf, nobody, playing, toRound, until } from '../fighters/matches';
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

  describe('of a throw', () => {
    /** He goes for the other man at once. */
    const thrown = (corner: Corner, health = 100) => {
      const match = matchOf(corner, playing((time) => ({ presses: isAt(time, 0.3) ? ['light', 'heavy'] : [] })));
      toRound(match, corner, { apart: 1.1 });
      match.health[across(corner)] = health;
      const ear = new Ear(() => 0);
      ear.hear(match, FRAME, [0, 0]);
      return { match, ear };
    };
    const hearThrow = (corner: Corner) => {
      const { match, ear } = thrown(corner);
      return listen(match, 4.4, [0, 0], ear);
    };
    const only = (cues: readonly Cue[], which: RegExp) => sounds(cues).filter((sound) => which.test(sound));

    it('Xiao Pang lets go of him, has a smoke in peace, and stops him with his belly before the stone does', () => {
      const heard = hearThrow(MEN['Xiao Pang']);
      expect(only(heard, /^(grab|hurl|draw|smoke|yell|belly|slam|fall-body)/)).toEqual(['grab-no6tna', 'hurl', 'draw-xiao-pang', 'smoke-xiao-pang', 'yell-no6tna', 'belly', 'slam-no6tna', 'fall-body', 'grab-xiao-pang']);
    });

    it('No6tna has his legs away, takes him by them, and swings him round higher each time until he lets go', () => {
      const heard = hearThrow(MEN.No6tna);
      expect(only(heard, /^(grab|swing-leg|fall-body|whirl|hurl|slam)/)).toEqual(['grab-xiao-pang', 'swing-leg', 'fall-body', 'grab-xiao-pang', 'whirl', 'whirl', 'whirl', 'hurl', 'slam-xiao-pang', 'fall-body']);
      const turns = heard.filter(({ sound }) => sound === 'whirl').map(({ pitch }) => pitch);
      expect(turns).toEqual(turns.toSorted((one, other) => one - other));
      expect(only(heard, /^groan/)).toHaveLength(3);
    });

    it('smoke is louder after a throw than at any other time, and the music waits for it', () => {
      const match = matchOf(MEN['Xiao Pang'], playing((time) => ({ presses: isAt(time, 0.1) ? ['trick'] : [] })));
      until(match, () => match.phase.name === 'fighting', 5);
      const drawIn = (heard: readonly Cue[]) => heard.find(({ sound }) => sound === 'draw-xiao-pang')!;
      const [usual, unhurried] = [drawIn(listen(match, 1.4)), drawIn(hearThrow(MEN['Xiao Pang']))];
      expect(unhurried.level).toBeGreaterThan(usual.level + 6);
      expect(unhurried.ducks).toBeLessThan(usual.ducks);
    });

    it('No6tna is not heard to draw on what he only puts between his lips, but once it is over', () => {
      const heard = hearThrow(MEN.No6tna);
      const [draw, ...more] = heard.filter(({ sound }) => sound === 'draw-no6tna');
      expect(more).toEqual([]);
      expect(draw!.heardAt).toBeGreaterThan(heard.find(({ sound }) => sound === 'slam-xiao-pang')!.heardAt);
    });

    it.each(Object.entries(MEN).flatMap(([name, corner]) => [[name, corner, 100], [name, corner, 1]] as const))('whom %s throws is heard to slide for as long as he does, and no longer (%i, health %i)', (_, corner, health) => {
      const { match, ear } = thrown(corner, health);
      const on = across(corner);
      let [wasToldAt, slides] = [-Infinity, 0];
      for (let picture = 0; picture < 300; picture++) {
        const told = match.happenings.length;
        for (let i = 0; i < 4; i++) match.step();
        ear.hear(match, FRAME, [0, 0], match.pace);
        if (match.happenings.slice(told).some((news) => news.what === 'scraped' && news.by === on)) wasToldAt = picture;
        const slide = ear.lasting.map(({ what }) => what);
        const isHeard = slide.includes(`slide-${on}`);
        const since = (picture - wasToldAt) * FRAME * match.pace;
        if (since < 0.03) expect(isHeard).toBe(true);
        if (since > 0.12) expect(isHeard).toBe(false);
        if (isHeard) slides += FRAME;
        expect(slide).not.toContain(`slide-${corner}`);
      }
      expect(slides).toBeGreaterThan(0.4);
    });
  });

  it('a man whom a blow floors is heard to come down once, not once for each part of him', () => {
    const match = matchOf(MEN.No6tna, playing((time) => ({ crouch: true, presses: isAt(time, 0.3) ? ['heavy'] : [] })));
    toRound(match, MEN.No6tna, { apart: 0.95 });
    const ear = new Ear(() => 0);
    ear.hear(match, FRAME, [0, 0]);
    const falls = listen(match, 4, [0, 0], ear).filter(({ sound }) => sound === 'fall-body').map(({ heardAt }) => heardAt);
    expect(falls.length).toBeGreaterThan(0);
    falls.slice(1).forEach((at, i) => expect(at - falls[i]!).toBeGreaterThan(0.12));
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
