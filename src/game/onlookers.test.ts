import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLOOR_LIMIT } from '../character/motion/legs';
import { FURTHEST_APART } from '../match/rules';
import { THERE } from './breather';
import { shotOf } from './breather/shot';
import { ENTRANCES, entranceShot } from './entrance-shot';
import { takeOf, type Shot } from './shot';
import { ALONE, BOTH, OPENING } from './title/cuts';
import { isInTheWay } from '../stage/kostnitsa/onlookers';
import { PEOPLE, type Person } from '../stage/kostnitsa/taken';
import type { Take } from '../stage/place';

/** How far a man's shoulders and an onlooker's reach to either side, and how far to either side of his middle a man hides whoever is behind him, in metres. */
const HALF = { man: 0.35, body: 0.2, onlooker: 0.24 };
/** As wide as any window it is filmed for. */
const WIDEST = 21 / 9;

/** What a place on the stage takes up of the picture from left to right, reaching so far to either side: from -1 to 1. */
function acrossThePicture({ from, at, lens }: Shot, [x, z]: readonly [number, number], half: number): readonly [number, number] {
  const camera = new PerspectiveCamera(lens, WIDEST, 0.05, 1200);
  camera.position.copy(from);
  camera.lookAt(at);
  camera.updateMatrixWorld();
  const middle = new Vector3(x, 1.3, z);
  const aside = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(half);
  if (middle.clone().applyMatrix4(camera.matrixWorldInverse).z > 0) return [Infinity, Infinity];
  return [middle.clone().sub(aside).project(camera).x, middle.clone().add(aside).project(camera).x];
}

/** Whether part of somebody is seen right beside a man they stand behind. */
function looksLikePartOf(shot: Shot, man: readonly [number, number], [x, ahead]: readonly number[]): boolean {
  const [left, right] = acrossThePicture(shot, [x!, -ahead!], HALF.onlooker);
  const [least, most] = acrossThePicture(shot, man, HALF.man);
  const [from, to] = acrossThePicture(shot, man, HALF.body);
  const isSeen = left < 1 && right > -1;
  const isHidden = left > from && right < to;
  return isSeen && !isHidden && right > least && left < most;
}

const LIPS: Parameters<(typeof BOTH)['shot']>[1] = [[-0.95, 1.6, 0], [0.95, 1.6, 0]];
const cuts = [...OPENING, BOTH, ...ALONE].map(({ shot, lasts, places }) => ({ shot: (time: number) => shot(time, LIPS), take: takeOf((time) => shot(time, LIPS), lasts, places), lasts: Math.min(lasts, 60) }));
const entrances = ENTRANCES.map((take, i) => ({ shot: (time: number) => entranceShot(take.men[i]!, i as 0 | 1, time), take, lasts: 2 }));
const NAMES = ['the tower', 'the square', 'the paving', 'close past No6tna', 'close past Xiao Pang', 'both', 'Xiao Pang alone', 'No6tna alone', "Xiao Pang's entrance", "No6tna's entrance"];
const TAKES = [...cuts, ...entrances].map((each, i) => ({ name: NAMES[i]!, ...each }));

const thereIn = (take: Take): Person[] => PEOPLE.filter((person) => !isInTheWay(person, take));

describe('those who watch', () => {
  it.each(TAKES)('keep clear of both men in $name', ({ shot, take, lasts }) => {
    const there = thereIn(take).flatMap(({ stand }) => stand);
    for (let time = 0; time <= lasts; time += 0.05) for (const man of take.men) for (const each of there) expect(looksLikePartOf(shot(time), [man, 0], each), `${each} at ${time.toFixed(2)}`).toBe(false);
  });

  it('are all there as the film starts, which goes on from a picture they are all in', () => {
    expect(thereIn(TAKES[0]!.take)).toEqual(PEOPLE);
  });

  it('are clear of the man who waits and the one at the pillar, wherever they were in the fight', () => {
    const side: Shot = { from: new Vector3(0, 0.55, 5.6), at: new Vector3(0, 1.34, 0), lens: 34.5, aperture: 0 };
    const mixedUp: string[] = [];
    let all = 0;
    for (let waits = -FLOOR_LIMIT; waits <= FLOOR_LIMIT; waits += 0.25) for (const way of [-1, 1]) for (let apart = 0.8; apart <= FURTHEST_APART; apart += 0.2) {
      const goes = waits + way * apart;
      if (Math.abs(goes) > FLOOR_LIMIT) continue;
      all++;
      const shot = shotOf(side, { stays: { along: waits, near: 0 }, goes: { along: goes, near: 0 }, pillar: THERE })(6);
      const isMixedUp = PEOPLE.flatMap(({ stand }) => stand).some((each) => [[waits, 0], [THERE.along, THERE.near]].some((man) => looksLikePartOf(shot, man as [number, number], each)));
      if (isMixedUp) mixedUp.push(`${waits} and ${goes.toFixed(2)}`);
    }
    expect(all).toBeGreaterThan(500);
    expect(mixedUp).toEqual([]);
  });
});
