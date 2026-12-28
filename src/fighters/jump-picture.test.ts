import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Facing } from '../character/facing';
import { type Corner } from '../fight/presence';
import { MatchCamera } from '../game/match-camera';
import { STEP } from '../match/rules';
import { usualPlace } from '../stage/places';
import { MEN, every, isAt, matchOf, playing, toRound, type Plays } from './matches';
import type { Man } from './men';

const PICTURES = 60;
/** How the place they fight in is filmed. */
const { filming: FILMING } = await usualPlace(2).load();
/** Where the health bars end, up from the middle of the picture as a share of half its height: `screen.css` has them from 38 to 68 of 1080. */
const BARS = 1 - (2 * 68) / 1080;
/** How far his hair stands off his head, in metres. */
const HAIR = 0.04;

const JUMPS: Record<string, (time: number) => Plays> = {
  'on the spot': (time) => ({ presses: isAt(time, 0.2) ? ['jump'] : [] }),
  'towards him, or over him': (time) => ({ walk: time > 0.15 ? 'towards' : undefined, presses: isAt(time, 0.2) ? ['jump'] : [] }),
  'away from him': (time) => ({ walk: time > 0.15 ? 'away' : undefined, presses: isAt(time, 0.2) ? ['jump'] : [] }),
  'as a leap': (time) => ({ walk: 'towards', presses: isAt(time, 0.2) ? ['special'] : [] }),
};

interface Picture { top: number; bottom: number; height: number; distance: number }

/** Films a man who plays like that for some seconds: how far up and down the picture both men reach, and where it was taken from. */
function film(corner: Corner, side: Facing, apart: number, plays: (time: number) => Plays, seconds: number): Picture[] {
  const match = matchOf(corner, playing(plays));
  toRound(match, corner, { apart, side });
  const men = match.men as readonly [Man, Man];
  const camera = new MatchCamera(FILMING);
  camera.resize(1920, 1080);
  camera.settle(men);
  return Array.from({ length: seconds * PICTURES }, () => {
    for (let step = 0; step < 1 / PICTURES / STEP; step++) match.step();
    camera.follow(men, match, 1 / PICTURES);
    camera.camera.updateMatrixWorld();
    const seen = (y: number, place: number) => new Vector3(place, y, 0).project(camera.camera).y;
    return {
      top: Math.max(...men.map(({ bounds, place }) => seen(bounds.top + HAIR, place))),
      bottom: Math.min(...men.map(({ place, rise }) => seen(Math.max(0, rise), place))),
      height: camera.camera.position.y,
      distance: camera.camera.position.z,
    };
  });
}

describe.each(Object.entries(MEN))('%s jumps', (_, corner) => {
  describe.each(Object.keys(JUMPS))('%s', (name) => {
    it.each([0.95, 1.4, 2, 3, 3.5])('%f m apart: no head gets behind the health bars, and whoever stands does so on some floor', (apart) => {
      for (const side of ['left', 'right'] as const) {
        const pictures = film(corner, side, apart, JUMPS[name]!, 1.6);
        expect(Math.max(...pictures.map(({ top }) => top))).toBeLessThan(BARS);
        expect(Math.min(...pictures.map(({ bottom }) => bottom))).toBeGreaterThan(-0.95);
      }
    });
  });

  it('and jumps again and again: the picture goes up once and stays there, rather than bob with him', () => {
    const pictures = film(corner, 'left', 2.5, (time) => ({ presses: every(time, 0.85) ? ['jump'] : [] }), 5).slice(PICTURES);
    const range = (of: (picture: Picture) => number) => Math.max(...pictures.map(of)) - Math.min(...pictures.map(of));
    expect(range(({ height }) => height)).toBeLessThan(0.1);
    expect(range(({ distance }) => distance)).toBeLessThan(0.2);
  });
});
