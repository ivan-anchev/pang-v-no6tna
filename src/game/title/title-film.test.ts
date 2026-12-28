import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BIND_JOINTS } from '../../character/rig/skeleton';
import { no6tna, xiaoPang } from '../../fighters/men';
import { CORNERS } from '../../fight/presence';
import type { Shot } from '../shot';
import { towerAt } from './cuts';
import { TitleFilm } from './title-film';

const FRAME = 1 / 30;
/** The widest window it is filmed for. */
const WIDEST = 21 / 9;

function open() {
  const film = new TitleFilm([xiaoPang, no6tna], () => {});
  /** Lets it run for so long, or until it is over, watched picture by picture. */
  const run = (seconds: number, watch: () => void = () => {}) => {
    for (let time = 0; time < seconds; time += FRAME) {
      film.advance(FRAME);
      watch();
    }
  };
  return { film, run };
}

/** Where in the picture a man's lips are: from -1 to 1 both ways, and whether they are in front of the camera. */
function faceIn({ from, at, lens }: Shot, man: typeof xiaoPang) {
  const camera = new PerspectiveCamera(lens, WIDEST, 0.05, 1200);
  camera.position.copy(from);
  camera.lookAt(at);
  camera.updateMatrixWorld();
  const { x, y, z } = new Vector3(...man.whereIs('lips')).project(camera);
  return { x, y, isInPicture: Math.abs(x) < 1 && Math.abs(y) < 1 && z < 1 };
}

describe('the film before a match', () => {
  it('ends by itself on both men, ready to fight', () => {
    const { film, run } = open();
    film.play();
    run(2);
    expect(film.isPlaying).toBe(true);
    run(40);
    expect(film.isPlaying).toBe(false);
    for (const man of [xiaoPang, no6tna]) {
      expect(man.isFree).toBe(true);
      expect(faceIn(film.shot, man).isInPicture).toBe(true);
    }
  });

  it('has both stand about with their hands down, as nobody is fighting yet', () => {
    const { film, run } = open();
    const isHandUp = (man: typeof xiaoPang) => (['handL', 'handR'] as const).every((hand) => man.onStage(hand, BIND_JOINTS[hand])[1] > 1.15);
    film.play();
    run(30, () => { for (const man of [xiaoPang, no6tna]) expect(isHandUp(man)).toBe(false); });
  });

  it('starts with nobody in the picture for however long it holds that shot, as the still it starts from is public and they are not', () => {
    const { film } = open();
    film.play();
    for (const time of [0, 1, 4, 20, 300]) for (const man of [xiaoPang, no6tna]) expect(faceIn(towerAt(time), man).isInPicture).toBe(false);
  });

  it('sets off from a stand, so that the still it starts from can give way to it unseen', () => {
    const goneBetween = (from: number, to: number) => towerAt(to).at.distanceTo(towerAt(from).at);
    expect(goneBetween(0, 0.5)).toBeLessThan(goneBetween(3, 3.5) / 5);
  });

  it('shows both faces from in front and up close as soon as it gets to the men', () => {
    const { film, run } = open();
    film.play();
    const isShown = (man: typeof xiaoPang) => faceIn(film.shot, man).isInPicture;
    for (let time = 0; time < 10 && !isShown(xiaoPang); time += FRAME) run(FRAME);
    run(1);
    for (const man of [xiaoPang, no6tna]) {
      expect(isShown(man)).toBe(true);
      const { from } = film.shot;
      const ahead = (from.x - man.place) * (man.facing === 'right' ? 1 : -1);
      expect(ahead).toBeGreaterThan(0.3);
      expect(Math.hypot(from.x - man.place, from.z)).toBeLessThan(3.8);
    }
  });

  it('goes on from where the picture has got to while they were being got ready', () => {
    const { film, run } = open();
    film.play(3);
    expect(film.shot).toEqual(towerAt(3));
    run(1);
    expect(film.shot.from).toEqual(towerAt(0).from);
    film.play(30);
    run(FRAME);
    expect(film.shot.from).not.toEqual(towerAt(0).from);
  });

  it('shows whoever is looked at up close, on his own and off to the right, while he has a smoke', () => {
    for (const corner of CORNERS) {
      const { film, run } = open();
      const [him, other] = corner === 0 ? [xiaoPang, no6tna] : [no6tna, xiaoPang];
      film.rest();
      film.lookAt(corner);
      const drags: number[] = [];
      run(5, () => {
        drags.push(him.drawsIn);
        expect(faceIn(film.shot, him).x).toBeGreaterThan(0.1);
        expect(faceIn(film.shot, him).isInPicture).toBe(true);
        expect(faceIn(film.shot, other).isInPicture).toBe(false);
      });
      expect(Math.max(...drags)).toBeGreaterThan(0.5);
      expect(film.happenings.filter(({ what }) => what === 'smoked')).toEqual([expect.objectContaining({ by: corner })]);
    }
  });

  it('goes back to both once nobody in particular is looked at', () => {
    const { film, run } = open();
    film.rest();
    film.lookAt(1);
    run(1);
    film.lookAt(null);
    run(0.1);
    for (const man of [xiaoPang, no6tna]) expect(faceIn(film.shot, man).isInPicture).toBe(true);
  });

  it('tells of every cut as it comes, and of nothing in between', () => {
    let cuts = 0;
    const film = new TitleFilm([xiaoPang, no6tna], () => cuts++);
    film.play();
    for (let was = film.shot, told = cuts; film.isPlaying; was = film.shot, told = cuts) {
      film.advance(FRAME);
      const { from, at } = film.shot;
      expect(cuts - told).toBe(from.distanceTo(was.from) + at.distanceTo(was.at) > 0.3 ? 1 : 0);
    }
    expect(cuts).toBe(6);
  });
});
