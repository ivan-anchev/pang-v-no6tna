import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { no6tna, standUp, xiaoPang } from '../../fighters/men';
import { isAt, letPass, matchOf, playing, toRound, until } from '../../fighters/matches';
import { FACINGS } from '../../character/facing';
import { FLOOR_LIMIT } from '../../character/motion/legs';
import { CORNERS, across, type Corner } from '../../fight/presence';
import type { Breather } from '../../match/breather';
import { BREATHER, FURTHEST_APART, STEP } from '../../match/rules';
import { KOSTNITSA } from '../../stage/kostnitsa';
import { MatchCamera } from '../match-camera';
import { BreatherScene } from '.';
import { SPELLING, writingOf } from './spelling';

const MEN = [xiaoPang, no6tna] as const;
const SIDE = { from: new Vector3(0, 0.95, 5.6), at: new Vector3(0, 1.15, 0), lens: 32, aperture: 0 };
/** A digit, and two Cyrillic letters by their numbers: their Latin doubles look the same in here. */
const [FOUR, PE, HA] = ['4', '\u043F', '\u0445'];
const ALL = `${FOUR}....${PE}....${HA}`;

/** What can be read on the screen, or nothing once it is off it. */
const readOf = (breather: Breather | null): string | null => {
  const writing = writingOf(breather);
  return writing && SPELLING.filter((_, i) => writing.landed[i]! > 0).map(({ says }) => says).join('');
};
/** A match in which that man has just asked. */
function asked(by: Corner) {
  const match = matchOf(by, playing((time) => (isAt(time % 4, 0.5) ? { presses: ['breather'] } : undefined)));
  toRound(match, by, { apart: 1.4 });
  until(match, () => match.breather !== null, 3);
  return match;
}

describe.each(CORNERS)('what is spelled out as man %i walks off', (by) => {
  it('comes one character after the other until all of it is there, and is gone before he is at the pillar', () => {
    const match = asked(by);
    const read = new Set<string | null>();
    letPass(match, BREATHER.lasts, () => read.add(readOf(match.breather)));
    expect([...read]).toEqual([...Array.from({ length: ALL.length + 1 }, (_, i) => ALL.slice(0, i)), null]);
    expect(readOf({ by, time: 3.2, isBack: false })).toBe(ALL);
    expect(readOf({ by, time: 4, isBack: false })).toBeNull();
  });

  it('ends at once with a breather that is cut short, and starts from nothing the next time', () => {
    const match = asked(by);
    letPass(match, BREATHER.skippedFrom + 0.35);
    expect(readOf(match.breather)).toBe('4....п');
    match.cutBreatherShort();
    expect(readOf(match.breather)).toBeNull();
    until(match, () => match.breather === null, BREATHER.faces + 2 * STEP);
    until(match, () => match.breather !== null, 6);
    expect(readOf(match.breather)).toBe('');
  });

  it('is told to whoever listens, each character once and as it lands', () => {
    for (const man of MEN) man.act(null);
    standUp(MEN[by], MEN[across(by)], 'right', 1.5);
    const scene = new BreatherScene(MEN);
    for (let time = 0; time < 4; time += 1 / 60) scene.follow({ by, time, isBack: false }, () => SIDE);
    const told = scene.happenings.flatMap((news) => (news.what === 'spelled' ? [news] : []));
    expect(told.map(({ says }) => says).join('')).toBe(ALL);
    told.forEach(({ time }, i) => expect(time - SPELLING[i]!.lands).toBeLessThan(1 / 60 + 1e-9));
  });
});

/** How low the letters reach, and how high up a head goes over the lips, in shares of the picture's height and in metres. */
const [REACHES_DOWN, CROWN] = [226 / 1080, 0.2];

it.each([-1, 0, 1].flatMap((end) => [1.2, 1.5, 2.4, FURTHEST_APART].map((apart) => ({ apart, middle: end * (FLOOR_LIMIT - apart / 2) }))))('is over both their heads, $apart m apart round $middle m', ({ apart, middle }) => {
  for (const by of CORNERS) for (const facing of FACINGS) {
    for (const man of MEN) man.act(null);
    standUp(MEN[by], MEN[across(by)], facing, apart);
    for (const man of MEN) man.takePlace(man.place + middle, man.facing);
    const camera = new MatchCamera(KOSTNITSA.filming, true);
    camera.resize(1920, 1080);
    camera.settle(MEN);
    const scene = new BreatherScene(MEN);
    for (let time = 0; writingOf({ by, time, isBack: false }); time += 1 / 20) {
      scene.follow({ by, time, isBack: false }, () => camera.side);
      const { from, at, lens } = scene.now!.shot;
      const lensed = new PerspectiveCamera(lens, 16 / 9, 0.05, 1200);
      lensed.position.copy(from);
      lensed.lookAt(at);
      lensed.updateMatrixWorld();
      for (const man of MEN) expect((1 - new Vector3(...man.whereIs('lips')).add(new Vector3(0, CROWN, 0)).project(lensed).y) / 2).toBeGreaterThan(REACHES_DOWN);
    }
  }
});
