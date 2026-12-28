import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BIND_JOINTS } from '../character/rig/skeleton';
import { entranceShot } from '../game/entrance-shot';
import type { Shot } from '../game/shot';
import { TitleFilm } from '../game/title/title-film';
import { CORNERS, type Corner } from '../fight/presence';
import { Match } from '../match/match';
import { STEP } from '../match/rules';
import { FLOOR, nobody } from './matches';
import { no6tna, xiaoPang, type Man } from './men';

/** Where words are over a picture 1080 high, in its pixels: from which of its sides on, how far in they begin and end, and how far up from its lower edge. */
interface Words { side: 'left' | 'right'; from: number; to: number; low: number; high: number }
/** The title and the line below it, as `first-paint.css` and `screen.css` have them. */
const TITLE: Words = { side: 'left', from: 120, to: 850, low: 96, high: 323 };
/** Their names as they show themselves, with who plays them above that, as `screen.css` has them. */
const NAMES: Record<Corner, Words> = { 0: { side: 'right', from: 120, to: 697, low: 120, high: 356 }, 1: { side: 'left', from: 120, to: 563, low: 120, high: 356 } };
/** The windows most people have, and the widest it is filmed for: width over height. */
const WINDOWS = [16 / 10, 16 / 9, 21 / 9] as const;
/** How far his clothes stand off him, in metres. */
const DRESSED = 0.04;
/** How far beyond his wrist the middle of his fist is, and how far it reaches from there, in metres. What he smokes sticks out of its top, and is no nearer to his name than the fist is. */
const [FIST, REACHES] = [0.08, 0.06];
/** After how many seconds of the film the men may turn up in it. It depends on how long they take to load, and what they do in it moves along with that. */
const LOADED_AFTER = [0, 1.2, 2.4, 3.6, 4.6];

/** A round part of a man on the stage. */
interface Ball { middle: Vector3; radius: number }

/** All of him, dressed. */
function bodyOf(man: Man): Ball[] {
  return man.flesh.flatMap(({ bone, from, to, fromRadius, toRadius }) => {
    const [start, end] = [from, to].map((each) => new Vector3(...man.onStage(bone, each))) as [Vector3, Vector3];
    return [0, 0.25, 0.5, 0.75, 1].map((share) => ({ middle: start.clone().lerp(end, share), radius: fromRadius + (toRadius - fromRadius) * share + DRESSED }));
  });
}

/** Both his hands. */
function handsOf(man: Man): Ball[] {
  return (['L', 'R'] as const).map((side) => {
    const [elbow, wrist] = [BIND_JOINTS[`forearm${side}`], BIND_JOINTS[`hand${side}`]].map((each) => new Vector3(...each)) as [Vector3, Vector3];
    const fist = wrist.clone().add(wrist.clone().sub(elbow).setLength(FIST));
    return { middle: new Vector3(...man.onStage(`hand${side}`, fist.toArray())), radius: REACHES };
  });
}

/** How far from the words the nearest of these is, in pixels of a picture 1080 high: less than 0 behind them. */
function clearance(balls: readonly Ball[], { from, at, lens }: Shot, words: Words, wide: number): number {
  const camera = new PerspectiveCamera(lens, wide, 0.05, 1200);
  camera.position.copy(from);
  camera.lookAt(at);
  camera.updateMatrixWorld();
  // In a window narrower than 16 to 9 all that is written gets smaller.
  const unit = Math.min((1080 * wide) / 1920, 1);
  const [least, most] = [words.from * unit, words.to * unit].map((inwards) => (words.side === 'left' ? inwards : 1080 * wide - inwards)).sort((one, other) => one - other) as [number, number];
  const [top, bottom] = [1080 - words.high * unit, 1080 - words.low * unit];
  const perMetre = 540 / Math.tan((lens * Math.PI) / 360);
  return Math.min(...balls.map(({ middle, radius }) => {
    const away = -middle.clone().applyMatrix4(camera.matrixWorldInverse).z;
    if (away < camera.near) return Infinity;
    const { x, y } = middle.clone().project(camera);
    const [across, down] = [((x + 1) / 2) * 1080 * wide, ((1 - y) / 2) * 1080];
    return Math.hypot(Math.max(least - across, 0, across - most), Math.max(top - down, 0, down - bottom)) - (radius * perMetre) / away;
  }));
}

describe('what is written over the pictures before a match', () => {
  it.each(LOADED_AFTER)('is over neither man for as long as the title is on, if they turn up in it after %f seconds', (from) => {
    const men = [xiaoPang, no6tna] as const;
    const film = new TitleFilm(men, () => {});
    const nearest = new Map<number, number>();
    // With their guard still up, as they are once they have loaded.
    for (const man of men) man.standEasy(false);
    for (let time = 0; time < 3; time += 1 / 10) for (const man of men) man.advance(1 / 10);
    film.play(from);
    for (let time = from; film.isPlaying; time += 1 / 10, film.advance(1 / 10)) {
      const [second, balls] = [Math.floor(time), men.flatMap(bodyOf)];
      nearest.set(second, Math.min(nearest.get(second) ?? Infinity, ...WINDOWS.map((wide) => clearance(balls, film.shot, TITLE, wide))));
    }
    expect([...nearest].filter(([, apart]) => apart <= 0)).toEqual([]);
  });

  it.each(CORNERS)('leaves the hands of whoever shows himself free: %i', (corner) => {
    const men = [xiaoPang, no6tna] as const;
    const match = new Match(men, [nobody, nobody], FLOOR, 'entrances');
    let nearest = Infinity;
    for (; match.phase.name === 'entering'; match.step()) {
      const { who, time } = match.phase;
      if (who !== corner || Math.round(time / STEP) % 4 > 0) continue;
      for (const wide of WINDOWS) nearest = Math.min(nearest, clearance(handsOf(men[who]), entranceShot(men[who].place, who, time), NAMES[who], wide));
    }
    expect(nearest).toBeGreaterThan(0);
    expect(nearest).toBeLessThan(400);
  });
});
