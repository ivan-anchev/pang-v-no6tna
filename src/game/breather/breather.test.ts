import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FACINGS, type Facing } from '../../character/facing';
import { BIND_JOINTS, type BodyBone, type Side } from '../../character/rig/skeleton';
import { no6tna, standUp, xiaoPang, type Man } from '../../fighters/men';
import { slides } from '../../fighters/soles';
import { CORNERS, across, type Corner } from '../../fight/presence';
import type { Vec3 } from '../../geometry/sdf';
import { BREATHER } from '../../match/rules';
import type { Shot } from '../shot';
import { BreatherFilm } from '.';

const FRAME = 1 / 60;
const MEN = [xiaoPang, no6tna] as const;
const SIDE: Shot = { from: new Vector3(0, 0.95, 5.6), at: new Vector3(0, 1.15, 0), lens: 32, aperture: 0 };
/** Where a place fixed to a bone is seen on the stage. Off his place in the fight, that is wherever he is shown. */
function seenAt(man: Man, bone: BodyBone, at: Vec3): Vec3 {
  const { along, near, heading } = man.ground;
  return new Vector3(...at).applyMatrix4(man.rig.carriedBy(bone)).multiplyScalar(man.rig.stature).applyAxisAngle(new Vector3(0, 1, 0), heading).add(new Vector3(along, 0, near)).toArray();
}
/** The ends of his sole there. */
const heelSeen = (man: Man, side: Side): Vec3 => seenAt(man, `foot${side}`, [BIND_JOINTS[`toes${side}`][0], 0, -0.075]);
const ballSeen = (man: Man, side: Side): Vec3 => seenAt(man, `toes${side}`, [BIND_JOINTS[`toes${side}`][0], 0, 0.02]);
const solesOf = () => CORNERS.map((corner) => slides(MEN[corner], [heelSeen, ballSeen]));

/** How far a sole may creep before anyone sees, in metres: a man who walks scuffs his heel a little as it comes down. */
const CREEPS = { walking: 0.025, waiting: 0.008 };
/** Nothing about a man who has time goes faster than this, in metres a second. */
const FASTEST = 4.5;

const PARTS = ['front', 'back', 'hips', 'lips', 'free-hand'] as const;
const placesOf = (corner: Corner): Vec3[] => PARTS.map((part) => MEN[corner].whereIs(part));
const furthest = (one: readonly Vec3[], other: readonly Vec3[]): number => Math.max(...one.map((at, i) => Math.hypot(...at.map((value, axis) => value - other[i]![axis]!))));

/** Every man who can walk off, whichever side of the other he is on. */
const EACH = CORNERS.flatMap((by) => FACINGS.map((facing) => ({ name: MEN[by].name, by, facing })));

/** Shows as much of a breather as there is until `ends`, picture by picture, and hears of each and of whether it was a cut. */
function show({ by, facing }: { by: Corner; facing: Facing }, ends: number, see: (time: number, isCut: boolean) => void = () => {}) {
  for (const man of MEN) man.act(null);
  standUp(MEN[by], MEN[across(by)], facing, 1.5);
  const film = new BreatherFilm(MEN);
  const before = CORNERS.map(placesOf);
  for (let i = 0; i * FRAME < ends; i++) see(i * FRAME, film.follow({ by, time: i * FRAME, isBack: false }, () => SIDE));
  return { film, before };
}

describe.each(EACH)('$name, facing $facing, takes a breather', ({ by, facing }) => {
  it('from how he stood in the fight to how he stood in it, and so does the other man', () => {
    let first: Vec3[][] = [];
    const { film, before } = show({ by, facing }, BREATHER.lasts, (time) => void (time === 0 && (first = CORNERS.map(placesOf))));
    const last = CORNERS.map(placesOf);
    expect(film.follow({ by, time: 0, isBack: true }, () => SIDE)).toBe(false);
    expect(film.now).toBeNull();
    for (const corner of CORNERS) {
      expect(furthest(first[corner]!, before[corner]!)).toBeLessThan(0.002);
      expect(furthest(last[corner]!, before[corner]!)).toBeLessThan(0.015);
      expect(placesOf(corner)).toEqual(before[corner]);
    }
  });

  it('on feet that stay where he puts them, with nobody jumping but where it cuts', () => {
    let soles = solesOf();
    let was = CORNERS.map(placesOf);
    let [fastest, cuts] = [0, 0];
    const slid: [number, number] = [0, 0];
    show({ by, facing }, BREATHER.lasts, (time, isCut) => {
      const now = CORNERS.map(placesOf);
      if (isCut) [soles, cuts] = [solesOf(), cuts + 1];
      else if (time > 0) fastest = Math.max(fastest, ...CORNERS.map((corner) => furthest(now[corner]!, was[corner]!) / FRAME));
      for (const corner of CORNERS) {
        soles[corner]!.see();
        slid[corner] = Math.max(slid[corner], soles[corner]!.furthest);
      }
      was = now;
    });
    expect(cuts).toBe(3);
    expect(slid[by]).toBeLessThan(CREEPS.walking);
    expect(slid[across(by)]).toBeLessThan(CREEPS.waiting);
    expect(fastest).toBeLessThan(FASTEST);
  });

  it('at the pillar, with his back to the camera, while the other man stays where he is', () => {
    let nearest = Infinity;
    const { before } = show({ by, facing }, BREATHER.lasts, () => {
      nearest = Math.min(nearest, MEN[by].whereIs('hips')[2]);
      expect(Math.abs(MEN[across(by)].whereIs('hips')[2])).toBeLessThan(0.3);
    });
    expect(before[by]![2]![2]).toBeGreaterThan(-0.3);
    expect(nearest).toBeLessThan(-8);
    expect(nearest).toBeGreaterThan(-9);
  });

  it('that ends at once wherever he is, and leaves nothing behind', () => {
    for (const ends of [1.1, 3, 5.5, 8, 11]) {
      const { film, before } = show({ by, facing }, ends);
      expect(film.follow({ by, time: 0, isBack: true }, () => SIDE)).toBe(true);
      expect(film.now).toBeNull();
      expect(CORNERS.map(placesOf)).toEqual(before);
      expect(MEN[by].shownAt).toEqual({ along: MEN[by].place, near: 0 });
      expect(film.follow(null, () => SIDE)).toBe(false);
    }
  });

  it('with steps that can be heard', () => {
    const { film } = show({ by, facing }, BREATHER.lasts);
    const steps = film.happenings.filter((happening) => happening.what === 'stepped' && happening.by === by);
    expect(steps.length).toBeGreaterThan(8);
  });
});
