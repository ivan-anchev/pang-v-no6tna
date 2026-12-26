import { describe, expect, it } from 'vitest';
import { distance } from '../geometry/vec';
import type { Vec3 } from '../geometry/sdf';
import type { Match } from '../match/match';
import { STEP } from '../match/rules';
import { NEAREST, type Man } from './men';
import { MEN, isAt, letPass, matchOf, playing, toRound, until } from './matches';

/** How fast his fists may still be on their way up to a shut guard as the blow lands, in metres a second: they go at forty as he shuts it from below his jaw, and he only draws them in a little further as the other comes near. A light one from right up close he catches on their way there. */
const SHUT_BY_THEN = { light: 18, heavy: 2 };
/** How far a blow on his guard knocks him back, in metres: enough to be seen, and not as far as a clean one. */
const KNOCKS_BACK = { least: 0.1, most: 0.5 };
/** When the blow is thrown, and he holds back, in seconds. */
const THROWN = 0.3;

/** From where he stands. */
const fistsOf = (man: Man): Vec3[] => (['handL', 'handR'] as const).map((hand) => {
  const [x, y, z] = man.onStage(hand, [0, 1, 0]);
  return [x - man.place, y, z];
});

const CASES = Object.entries(MEN).flatMap(([name, corner]) => (['standing', 'low'] as const).flatMap((stance) => (['light', 'heavy'] as const).map((force) => ({ name, corner, stance, force }))));

describe.each(CASES)('$name blocks a $stance $force', ({ corner, stance, force }) => {
  it('with his guard shut before it gets there, and is knocked back a little, all but unhurt', () => {
    const crouch = stance === 'low';
    const match: Match = matchOf(corner,
      playing((time) => ({ crouch, walk: time >= THROWN && match.blows.length === 0 ? 'away' : undefined })),
      playing((time) => ({ crouch, presses: isAt(time, THROWN) ? [force] : [] })));
    const man = match.men[corner] as Man;
    toRound(match, corner, { apart: NEAREST + 0.05 });
    let [were, fists] = [fistsOf(man), fistsOf(man)];
    until(match, () => {
      if (match.blows.length > 0) return true;
      [were, fists] = [fists, fistsOf(man)];
      return false;
    }, 1.5);
    expect(man.doing.legs).toBe('reel');
    fists.forEach((fist, i) => expect(distance(fist, were[i]!) / STEP).toBeLessThan(SHUT_BY_THEN[force]));
    const stood = man.place;
    letPass(match, 0.6);
    const back = Math.abs(man.place - stood);
    expect(match.blows).toMatchObject([{ guarded: true, on: corner }]);
    expect(match.health[corner]).toBeGreaterThanOrEqual(98);
    expect(back).toBeGreaterThan(KNOCKS_BACK.least);
    expect(back).toBeLessThan(KNOCKS_BACK.most);
  });
});

/** What reaches the other man from where a stopped heavy of his from below leaves the two. */
const HITS_BACK = { 'Xiao Pang': { press: 'heavy', crouch: true }, No6tna: { press: 'light', crouch: false } } as const;

it.each(Object.entries(MEN))('%s hits back at a man whose heavy from below he has stopped before that one can guard', (name, corner) => {
  const { press, crouch } = HITS_BACK[name as keyof typeof HITS_BACK];
  let isFree = false, hasAsked = false;
  const match: Match = matchOf(corner,
    playing(() => {
      if (!isFree) return { crouch: true, walk: 'away' };
      const presses = hasAsked ? [] : [press];
      hasAsked = true;
      return { crouch, presses };
    }),
    playing((time) => (time < THROWN + 0.2 ? { crouch: true, presses: isAt(time, THROWN) ? ['heavy'] : [] } : { crouch: true, walk: 'away' })));
  toRound(match, corner, { apart: NEAREST + 0.05 });
  until(match, () => match.blows.length > 0, 1.5);
  letPass(match, 1.5, () => { isFree ||= match.men[corner].isFree; });
  expect(match.blows[0]).toMatchObject({ guarded: true, on: corner });
  expect(match.blows[1]).toMatchObject({ guarded: false, by: corner });
});
