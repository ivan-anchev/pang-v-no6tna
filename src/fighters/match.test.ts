import { describe, expect, it } from 'vitest';
import { across, type Corner } from '../fight/presence';
import type { Press } from '../match/contestant';
import { Match } from '../match/match';
import { AFTERMATH, CHIPPED, DAMAGE, ENTRANCE, FULL_HEALTH, HEAVY_TO_THE_HEAD, HURRIES_ON, KNOCKED_OUT, LOW_LIGHT_DAMAGE, MARKED_FOR, READY, ROUND_TIME, STEP } from '../match/rules';
import { Steps } from '../match/steps';
import { FLOOR, MEN, every, isAt, letPass, matchOf, nobody, playing, skipTo, toRound, until, type Plays } from './matches';
import { no6tna, xiaoPang } from './men';

const CORNERS = Object.entries(MEN);
const SIDES = ['left', 'right'] as const;

/** Hits as often as it takes to win, from wherever the other man goes. */
const relentless = playing((time) => ({ walk: 'towards', presses: every(time, 0.2) ? ['heavy'] : [] }));
/** Wins a round for whoever sits in a corner, and stays in it. */
const winRound = (match: Match, corner: Corner) => {
  const { round } = match;
  until(match, () => match.phase.name === 'over', 90);
  expect(match.phase).toMatchObject({ winner: corner });
  return () => until(match, () => match.phase.name === 'finished' || match.round > round, AFTERMATH + 1);
};

describe('before the first round', () => {
  const opening = (): Match => new Match([xiaoPang, no6tna], [relentless, relentless], FLOOR, 'entrances');
  const entered = (match: Match) => match.happenings.flatMap((news) => (news.what === 'entered' ? [news.by] : []));

  it('each shows himself in turn, while the other waits, and both stand in their guards by the time they are told to fight', () => {
    const match = opening();
    until(match, () => match.phase.name === 'entering' && match.phase.who === 1, ENTRANCE.lasts + STEP);
    expect(entered(match)).toEqual([0, 1]);
    until(match, () => match.phase.name === 'fighting', ENTRANCE.lasts + READY.lasts + 2 * STEP);
    expect(entered(match)).toEqual([0, 1]);
    expect(match.round).toBe(1);
    const lips = match.men.map((man) => man.whereIs('lips')[1]);
    const usual = matchOf(0, nobody);
    until(usual, () => usual.phase.name === 'fighting', 5);
    for (const [i, man] of usual.men.entries()) expect(Math.abs(man.whereIs('lips')[1] - lips[i]!)).toBeLessThan(0.04);
  });

  it('is skipped at once, and only that', () => {
    const match = opening();
    letPass(match, 0.7);
    match.skipEntrances();
    expect(match.phase).toEqual({ name: 'ready', time: 0 });
    letPass(match, 0.5);
    match.skipEntrances();
    expect(match.phase.time).toBeCloseTo(0.5, 5);
    expect(match.happenings.filter(({ what }) => what === 'round-called')).toHaveLength(1);
  });

  it('says who plays whom for the first seconds of a round and no longer', () => {
    const match = matchOf(0, nobody);
    expect(match.marked).toBe(true);
    until(match, () => match.phase.name === 'fighting', 5);
    expect(match.marked).toBe(true);
    letPass(match, MARKED_FOR + STEP);
    expect(match.marked).toBe(false);
  });

  it.each<[string, Press[], (match: Match) => boolean]>([
    ['holds the other', ['light', 'heavy'], ({ happenings }) => happenings.some(({ what }) => what === 'grabbed')],
    ['is in the air', ['jump'], ({ men }) => men[0].rise > 0.1],
  ])('says nothing of the kind while one %s', (_, presses, isSo) => {
    const match = matchOf(0, playing((time) => (time < STEP ? { presses } : undefined)));
    toRound(match, 0, { apart: 0.9 });
    expect(match.marked).toBe(true);
    until(match, () => isSo(match), 1);
    letPass(match, STEP);
    expect(match.phase.time).toBeLessThan(MARKED_FOR);
    expect(match.marked).toBe(false);
  });
});

describe('the start of a round', () => {
  it('lets nobody act until they are told to fight', () => {
    const eager = playing((time) => ({ walk: 'towards', presses: every(time, 0.1) ? ['light', 'jump'] : [] }));
    const match = matchOf(0, eager, eager);
    const places = match.men.map(({ place }) => place);
    letPass(match, READY.lasts - 2 * STEP, () => {
      expect(match.men.map(({ place }) => place)).toEqual(places);
      expect(match.men.some(({ thrown, isAloft }) => thrown || isAloft)).toBe(false);
    });
    expect(match.phase.name).toBe('ready');
    expect(match.clock).toBe(ROUND_TIME);
    letPass(match, 0.5);
    expect(match.blows.length + Number(match.men.some(({ isAloft, thrown }) => isAloft || thrown))).toBeGreaterThan(0);
  });
});

describe.each(CORNERS)('%s', (_, corner) => {
  const other = across(corner);

  describe.each(SIDES)('from the %s of the other man', (side) => {
    /** What a blow of his does to the other man, who does `answer` meanwhile. */
    const strike = (blow: (time: number) => Plays, answer?: (time: number) => Plays, apart = 1.1) => {
      const match = matchOf(corner, playing(blow), answer ? playing(answer) : nobody);
      toRound(match, corner, { apart, side });
      letPass(match, 1.2);
      return match;
    };
    const high = (press: 'light' | 'heavy') => (time: number): Plays => ({ presses: isAt(time, 0.3) ? [press] : [] });
    const low = (press: 'light' | 'heavy') => (time: number): Plays => ({ crouch: time < 0.7, presses: isAt(time, 0.3) ? [press] : [] });
    /** From far enough off to come down on him and not over him. */
    const flying = (time: number): Plays => ({ walk: time < 1 ? 'towards' : undefined, presses: isAt(time, 0.05) ? ['jump'] : isAt(time, 0.4) ? ['heavy'] : [] });

    it.each([['light', high('light'), DAMAGE.light], ['heavy', high('heavy'), DAMAGE.heavy * HEAVY_TO_THE_HEAD], ['light', low('light'), LOW_LIGHT_DAMAGE], ['heavy', low('heavy'), DAMAGE.heavy]] as const)('a clean %s costs what it does there, once', (force, blow, costs) => {
      const { blows, health, men } = strike(blow);
      const weighs = (force === 'heavy' ? men[corner].weight.heavies : 1) * men[other].weight.takes;
      expect(blows).toHaveLength(1);
      expect(blows[0]).toMatchObject({ on: other, force, guarded: false });
      expect(FULL_HEALTH - health[other]).toBeCloseTo(costs * weighs, 6);
      expect(health[corner]).toBe(FULL_HEALTH);
    });

    const GUARDS = { standing: { walk: 'away' }, crouching: { walk: 'away', crouch: true } } as const satisfies Record<string, Plays>;
    it.each([
      { blow: high('light'), name: 'a high light', guard: 'standing', stops: true }, { blow: high('heavy'), name: 'a high heavy', guard: 'standing', stops: true },
      { blow: low('light'), name: 'a low light', guard: 'standing', stops: false }, { blow: low('heavy'), name: 'a low heavy', guard: 'standing', stops: corner === MEN['Xiao Pang'] },
      { blow: low('light'), name: 'a low light', guard: 'crouching', stops: true }, { blow: low('heavy'), name: 'a low heavy', guard: 'crouching', stops: true },
      { blow: flying, name: 'a flying heavy', guard: 'standing', stops: true, apart: 1.7 }, { blow: flying, name: 'a flying heavy', guard: 'crouching', stops: false, apart: 1.7 },
    ] as const)('$name against a $guard guard is stopped: $stops', ({ blow, guard, stops, ...from }) => {
      // On his feet he starts to hold back only once it comes, or he would have walked out of its reach.
      const { blows, health } = strike(blow, (time) => (time > 0.31 || guard === 'crouching' ? GUARDS[guard] : {}), 'apart' in from ? from.apart : undefined);
      expect(blows).toHaveLength(1);
      expect(blows[0]!.guarded).toBe(stops);
      const lost = FULL_HEALTH - health[other];
      if (stops) expect(lost).toBe(CHIPPED[blows[0]!.force]);
      else expect(lost).toBeGreaterThan(CHIPPED.heavy);
    });

    it('is let go of sooner by a man who guards, who is pushed back less', () => {
      /** How long the other man can do nothing, and how far he is moved. */
      const suffers = (answer: Plays) => {
        const match = matchOf(corner, playing(high('heavy')), playing((time) => (time > 0.31 && match.blows.length === 0 ? answer : {})));
        toRound(match, corner, { apart: 1.02, side });
        until(match, () => match.blows.length > 0, 1);
        const [from, since] = [match.men[other].place, match.phase.time];
        until(match, () => match.men[other].isFree, 2);
        const seconds = match.phase.time - since;
        letPass(match, 0.5);
        return { seconds, metres: Math.abs(match.men[other].place - from) };
      };
      const [clean, guarded] = [suffers({}), suffers(GUARDS.standing)];
      expect(guarded.seconds).toBeLessThan(clean.seconds - 0.1);
      expect(guarded.metres).toBeLessThan(clean.metres);
      expect(guarded.metres).toBeGreaterThan(0.05);
    });

    it('jumps over the other man, and both turn round', () => {
      const match = matchOf(corner, playing((time) => ({ walk: time < 0.5 ? 'towards' : undefined, presses: isAt(time, 0.1) ? ['jump'] : [] })));
      toRound(match, corner, { apart: 1.1, side });
      const before = match.men.map(({ facing }) => facing);
      letPass(match, 2.2);
      const [mine, others] = [match.men[corner].place, match.men[other].place];
      expect(mine > others ? 'right' : 'left').not.toBe(side);
      expect(match.men.map(({ facing }) => facing)).toEqual([...before].reverse());
    });

    it('throws nothing the wrong way on his way over, and what was pressed just before he landed once he has turned', () => {
      const thrown = (at: number) => {
        const match = matchOf(corner, playing((time) => ({ walk: time < 0.5 ? 'towards' : undefined, presses: isAt(time, 0.1) ? ['jump'] : isAt(time, at) ? ['light'] : [] })));
        toRound(match, corner, { apart: 1.1, side });
        const [man, start] = [match.men[corner], match.men[corner].facing];
        let struck = false;
        letPass(match, 2, () => {
          if (man.thrown) expect(man.facing).not.toBe(start);
          struck ||= man.thrown !== null;
        });
        return struck;
      };
      expect([0.4, 0.6, 0.8].map(thrown)).toEqual([false, false, true]);
    });
  });

  it('walks back when he holds back and nothing is coming', () => {
    const match = matchOf(corner, playing(() => ({ walk: 'away' })));
    toRound(match, corner, { apart: 1.2 });
    letPass(match, 0.8);
    expect(Math.abs(match.men[0].place - match.men[1].place)).toBeGreaterThan(1.7);
  });

  it('is never finished by a blow on his guard', () => {
    const match = matchOf(corner, relentless, playing(() => ({ walk: 'away' })));
    toRound(match, corner, { apart: 1, middle: corner === 0 ? 3.4 : -3.4, side: corner === 0 ? 'left' : 'right' });
    match.health[other] = 3;
    letPass(match, 5);
    expect(match.blows.filter(({ guarded }) => guarded).length).toBeGreaterThan(3);
    expect(match.blows.every(({ guarded }) => guarded)).toBe(true);
    expect(match.health[other]).toBe(1);
  });

  it('wins a match by knocking the other man out twice, and starts the next one afresh', () => {
    const match = matchOf(corner, relentless);
    winRound(match, corner)();
    expect(match.health).toEqual([FULL_HEALTH, FULL_HEALTH]);
    expect(match).toMatchObject({ round: 2, clock: ROUND_TIME, blows: [] });
    winRound(match, corner)();
    expect(match.phase).toMatchObject({ name: 'finished', winner: corner });
    expect(match.wins[corner]).toBe(2);
    const rematch = matchOf(corner, nobody);
    expect(rematch).toMatchObject({ health: [FULL_HEALTH, FULL_HEALTH], wins: [0, 0], round: 1, phase: { name: 'ready' } });
    expect(rematch.men.map(({ isDown }) => isDown)).toEqual([false, false]);
  }, 20_000);

  it('stays down once he is knocked out', () => {
    const match = matchOf(other, relentless);
    winRound(match, other);
    until(match, () => match.men[corner].isDown, 3);
    letPass(match, AFTERMATH - 2.5, () => expect(match.men[corner]).toMatchObject({ isDown: true, isFree: false }));
  });

  it('takes a round on the clock when he has more left', () => {
    const match = matchOf(corner, playing((time) => ({ presses: isAt(time, 0.3) ? ['light'] : [] })));
    toRound(match, corner, { apart: 1.02 });
    until(match, () => match.blows.length > 0, 1);
    skipTo(match, 1);
    until(match, () => match.phase.name === 'over', 2);
    expect(match.clock).toBe(0);
    expect(match.phase).toMatchObject({ how: 'time', winner: corner });
    expect(match.wins[corner]).toBe(1);
  });
});

describe('a blow that lands after the time is up', () => {
  it('is felt, but takes no health and the round from nobody', () => {
    const match = matchOf(0, playing((time) => ({ presses: isAt(time, ROUND_TIME - 0.05) ? ['light'] : [] })));
    toRound(match, 0, { apart: 1.02 });
    match.health = [1, 2];
    skipTo(match, 1);
    until(match, () => match.blows.length > 0, 2);
    expect(match.phase).toMatchObject({ name: 'over', how: 'time', winner: 1 });
    expect(match.health).toEqual([1, 2]);
    until(match, () => match.round === 2, AFTERMATH + 1);
    expect(match.wins).toEqual([0, 1]);
  });
});

describe('two men who are on top of each other as the time runs out', () => {
  it.each([0, 3.5, -3.5])('step back before they show what they make of it, %s m from the middle', (middle) => {
    const match = matchOf(0, nobody);
    toRound(match, 0, { apart: 0.98, middle });
    match.health = [50, 60];
    skipTo(match, 1);
    until(match, () => match.men.some(({ doing }) => doing.legs === 'won'), 3);
    letPass(match, 1);
    expect(match.men.map(({ doing }) => doing.legs)).toEqual(['lost', 'won']);
    expect(Math.abs(match.men[0].place - match.men[1].place)).toBeGreaterThan(1.5);
  });
});

describe('a round nobody wins', () => {
  const expectDrawn = (match: Match) => {
    until(match, () => match.phase.name === 'over', ROUND_TIME + READY.lasts + 1);
    expect(match.phase).toMatchObject({ winner: null });
    until(match, () => match.round === 2, AFTERMATH + 1);
    expect(match).toMatchObject({ wins: [0, 0], health: [FULL_HEALTH, FULL_HEALTH], phase: { name: 'ready' } });
  };

  // This one plays a round from its first second to its last.
  it('is fought again when both have as much left at the end of it', () => expectDrawn(matchOf(0, nobody)));

  it('is fought again when both go down at once', () => {
    const match = matchOf(0, nobody);
    until(match, () => match.phase.name === 'fighting', 3);
    match.health = [0, 0];
    expectDrawn(match);
  });
});

describe('the wait after a round', () => {
  /** How long the end of a round is shown to someone who presses keys all the time from when it is over. */
  const shownFor = (health: [number, number]): number => {
    const match = matchOf(0, nobody);
    until(match, () => match.phase.name === 'fighting', 3);
    if (health.includes(0)) match.health = health;
    else {
      skipTo(match, 0.1);
      match.health = health;
    }
    until(match, () => match.phase.name === 'over', 1);
    let shown = 0;
    letPass(match, AFTERMATH + 1, () => {
      match.hurryOn();
      if (match.round === 1) shown += STEP;
    });
    return shown;
  };

  it('is over soon after a key, but never before there has been enough to see of it', () => {
    expect(shownFor([20, 40])).toBeCloseTo(HURRIES_ON.from + HURRIES_ON.takes, 1);
    expect(shownFor([0, 40])).toBeCloseTo(KNOCKED_OUT.lasts + HURRIES_ON.from + HURRIES_ON.takes, 1);
  });
});

describe('time', () => {
  /** What there is to see of a match that is shown in so many pictures a second. */
  const shown = (pictures: number) => {
    const busy = (beat: number, presses: readonly ('light' | 'heavy' | 'jump')[]) => playing((time) => ({
      walk: Math.floor(time / 0.7) % 3 === 0 ? 'away' : 'towards', crouch: Math.floor(time / 0.9) % 4 === 1,
      presses: every(time, beat) ? [presses[Math.round(time / beat) % presses.length]!] : [],
    }));
    const match = matchOf(0, busy(0.31, ['light', 'light', 'heavy', 'jump']), busy(0.37, ['heavy', 'light', 'jump']));
    const steps = new Steps();
    for (let i = 0; i < 8 * pictures; i++) for (let left = steps.take(1 / pictures); left > 0; left--) match.step();
    return { blows: match.blows, health: match.health, clock: match.clock, places: match.men.map(({ place }) => place) };
  };

  it('goes by alike however many pictures are drawn of it', () => {
    const [often, usual, seldom] = [240, 60, 30].map(shown);
    expect(often!.blows.length).toBeGreaterThan(2);
    expect(usual).toEqual(often);
    expect(seldom).toEqual(often);
  }, 20_000);
});
