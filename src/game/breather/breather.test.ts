import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FACINGS, type Facing } from '../../character/facing';
import { BIND_JOINTS, type BodyBone, type Side } from '../../character/rig/skeleton';
import { no6tna, standUp, xiaoPang, type Man } from '../../fighters/men';
import { slides } from '../../fighters/soles';
import { CORNERS, across, type Corner } from '../../fight/presence';
import type { Vec3 } from '../../geometry/sdf';
import { FLOOR_LIMIT } from '../../character/motion/legs';
import { BREATHER, FURTHEST_APART } from '../../match/rules';
import { PILLAR, lieOfTheWay } from '../../stage/kostnitsa/pillar';
import type { Shot } from '../shot';
import { BreatherScene } from '.';

const FRAME = 1 / 60;
const MEN = [xiaoPang, no6tna] as const;
/** The fight is filmed from in front of the middle between them, and from further off the further apart they are. */
const sideOf = ({ apart, middle }: Places): Shot => ({ ...SIDE, from: new Vector3(middle, 0.95, apart > 2 ? 6.9 : 5.6), at: new Vector3(middle, 1.15, 0) });
const SIDE: Shot = { from: new Vector3(0, 0.95, 5.6), at: new Vector3(0, 1.15, 0), lens: 32, aperture: 0 };
/** Where a place fixed to a bone is seen on the stage. Off his place in the fight, that is wherever he is shown. */
function seenAt(man: Man, bone: BodyBone, at: Vec3): Vec3 {
  const { along, near, up, heading } = man.ground;
  return new Vector3(...at).applyMatrix4(man.rig.carriedBy(bone)).multiplyScalar(man.rig.stature).applyAxisAngle(new Vector3(0, 1, 0), heading).add(new Vector3(along, up, near)).toArray();
}
/** The ends of his sole there. */
const heelSeen = (man: Man, side: Side): Vec3 => seenAt(man, `foot${side}`, [BIND_JOINTS[`toes${side}`][0], 0, -0.075]);
const ballSeen = (man: Man, side: Side): Vec3 => seenAt(man, `toes${side}`, [BIND_JOINTS[`toes${side}`][0], 0, 0.02]);

/** How far a sole may creep before anyone sees, in metres: a man who runs scuffs his heel a little as it comes down. */
const CREEPS = { running: 0.03, waiting: 0.008 };
/** Nothing about a man who hurries goes faster than this, in metres a second: his foot on its way forward does. */
const FASTEST = 11.5;
/** From the far end of the stage he has further to go in the same time. */
const FASTEST_FROM_AFAR = 13;

/** No joint of a man turns faster than this, in degrees a second: his knees do as he runs, and little else comes near. */
const FASTEST_TURN = { legs: 1100, rest: 700 };
const JOINTS = {
  legs: ['thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'toesL', 'toesR'],
  rest: ['hips', 'spine', 'chest', 'neck', 'head', 'clavicleL', 'clavicleR', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR', 'wristTwistL', 'wristTwistR', 'handL', 'handR'],
} as const satisfies Record<keyof typeof FASTEST_TURN, readonly BodyBone[]>;
const KINDS = ['legs', 'rest'] as const;
const turnsOf = (man: Man, joints: readonly BodyBone[]) => joints.map((joint) => man.rig.bones[joint].quaternion.clone());

const PARTS = ['front', 'back', 'hips', 'lips', 'free-hand'] as const;
const placesOf = (corner: Corner): Vec3[] => PARTS.map((part) => MEN[corner].whereIs(part));
const furthest = (one: readonly Vec3[], other: readonly Vec3[]): number => Math.max(...one.map((at, i) => Math.hypot(...at.map((value, axis) => value - other[i]![axis]!))));

/** Where in the picture a place on the stage is, from -1 to 1 both ways. */
function placeIn({ from, at, lens }: Shot, place: Vec3): Vector3 {
  const camera = new PerspectiveCamera(lens, 16 / 9, 0.05, 1200);
  camera.position.copy(from);
  camera.lookAt(at);
  camera.updateMatrixWorld();
  return new Vector3(...place).project(camera);
}

/** Every man who can walk off, whichever side of the other he is on. */
const EACH = CORNERS.flatMap((by) => FACINGS.map((facing) => ({ name: MEN[by].name, by, facing })));

/** Where the two stand as it begins: how far apart, and where the middle between them is along the stage, in metres. */
interface Places {
  apart: number;
  middle: number;
}
const IN_THE_MIDDLE: Places = { apart: 1.5, middle: 0 };
/** Where a throw can leave them: a man who slides on from one is a long way off, or up against the end of the stage. */
const AFTER_A_THROW = [-1, 0, 1].flatMap((end) => [1.5, FURTHEST_APART].map((apart): Places => ({ apart, middle: end * (FLOOR_LIMIT - apart / 2) })));

/** Shows as much of a breather as there is until `ends`, picture by picture. */
function show({ by, facing }: { by: Corner; facing: Facing }, ends: number, see: (time: number, scene: BreatherScene) => void = () => {}, places: Places = IN_THE_MIDDLE) {
  const { apart, middle } = places;
  for (const man of MEN) man.act(null);
  standUp(MEN[by], MEN[across(by)], facing, apart);
  for (const man of MEN) man.takePlace(man.place + middle, man.facing);
  const film = new BreatherScene(MEN);
  const before = CORNERS.map(placesOf);
  for (let i = 0; i * FRAME < ends; i++) {
    expect(film.follow({ by, time: i * FRAME, isBack: false }, () => sideOf(places))).toBe(false);
    see(i * FRAME, film);
  }
  return { film, before };
}

it.each(FACINGS)('Xiao Pang, facing %s before that, leans on the stone with a hand that stays where it is', (facing) => {
  const hands: Vec3[] = [];
  show({ by: 0, facing }, 7, (time) => void (time > 5 && hands.push(seenAt(xiaoPang, 'handL', BIND_JOINTS.handL))));
  for (const hand of hands) {
    const [along, , near] = hand;
    expect(Math.hypot(...hand.map((value, axis) => value - hands[0]![axis]!))).toBeLessThan(0.015);
    expect(along).toBeGreaterThan(PILLAR.left + 0.04);
    expect(along).toBeLessThan(PILLAR.right);
    expect(near - PILLAR.face(along)).toBeGreaterThan(0);
    expect(near - PILLAR.face(along)).toBeLessThan(0.05);
  }
});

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

  it('on feet that stay where he puts them, with nobody jumping', () => {
    const soles = CORNERS.map((corner) => slides(MEN[corner], [heelSeen, ballSeen]));
    let was = CORNERS.map(placesOf);
    let fastest = 0;
    show({ by, facing }, BREATHER.lasts, (time) => {
      const now = CORNERS.map(placesOf);
      if (time > 0) fastest = Math.max(fastest, ...CORNERS.map((corner) => furthest(now[corner]!, was[corner]!) / FRAME));
      for (const each of soles) each.see();
      was = now;
    });
    expect(soles[by]!.furthest).toBeLessThan(CREEPS.running);
    expect(soles[across(by)]!.furthest).toBeLessThan(CREEPS.waiting);
    expect(fastest).toBeLessThan(FASTEST);
  });

  it('with no joint turning faster than a person could turn it', () => {
    const quickest = { legs: 0, rest: 0 };
    let was: ReturnType<typeof turnsOf>[][] = [];
    show({ by, facing }, BREATHER.lasts, () => {
      const now = KINDS.map((kind) => MEN.map((man) => turnsOf(man, JOINTS[kind])));
      now.forEach((men, i) => men.forEach((joints, who) => joints.forEach((turn, j) => {
        const before = was[i]?.[who]?.[j] ?? turn;
        quickest[KINDS[i]!] = Math.max(quickest[KINDS[i]!], MathUtils.radToDeg(turn.angleTo(before)) / FRAME);
      })));
      was = now;
    });
    expect(quickest.legs).toBeLessThan(FASTEST_TURN.legs);
    expect(quickest.rest).toBeLessThan(FASTEST_TURN.rest);
  });

  it('in one shot, from the side the fight is filmed from, with both men in the picture', () => {
    let was = SIDE;
    const { film } = show({ by, facing }, BREATHER.lasts, (_, scene) => {
      const { shot } = scene.now!;
      expect(shot.from.distanceTo(was.from)).toBeLessThan(0.05);
      expect(shot.from.z).toBeGreaterThan(4);
      for (const man of MEN) for (const part of ['hips', 'lips'] as const) {
        const seen = placeIn(shot, man.whereIs(part));
        expect(Math.abs(seen.x)).toBeLessThan(0.95);
        expect(Math.abs(seen.y)).toBeLessThan(0.95);
      }
      was = shot;
    });
    expect(film.now!.shot.from.distanceTo(SIDE.from)).toBeLessThan(0.01);
  });

  it('at the pillar, with his back to the camera, while the other man stays where he is', () => {
    let nearest = Infinity;
    const { before } = show({ by, facing }, BREATHER.lasts, () => {
      nearest = Math.min(nearest, MEN[by].whereIs('hips')[2]);
      expect(Math.abs(MEN[across(by)].whereIs('hips')[2])).toBeLessThan(0.3);
    });
    expect(before[by]![2]![2]).toBeGreaterThan(-0.3);
    expect(nearest).toBeLessThan(PILLAR.edge(PILLAR.left));
    expect(nearest).toBeGreaterThan(PILLAR.face(PILLAR.right));
  });

  it.each(AFTER_A_THROW)('from wherever a throw has left them: $apart m apart round $middle m', (places) => {
    const soles = slides(MEN[by], [heelSeen, ballSeen]);
    let was = placesOf(by);
    let [fastest, nearest, furthestOut] = [0, Infinity, 0];
    show({ by, facing }, BREATHER.lasts, (time, scene) => {
      const now = placesOf(by);
      if (time > 0) fastest = Math.max(fastest, furthest(now, was) / FRAME);
      nearest = Math.min(nearest, now[2]![2]);
      for (const man of MEN) for (const part of ['hips', 'lips'] as const) furthestOut = Math.max(furthestOut, Math.abs(placeIn(scene.now!.shot, man.whereIs(part)).x));
      soles.see();
      was = now;
    }, places);
    expect(nearest).toBeLessThan(PILLAR.edge(PILLAR.left));
    expect(soles.furthest).toBeLessThan(CREEPS.running);
    expect(fastest).toBeLessThan(FASTEST_FROM_AFAR);
    expect(furthestOut).toBeLessThan(0.97);
  });

  it('that ends at once wherever he is, and leaves nothing behind', () => {
    for (const ends of [1.1, 3, 5, 6.5, 8, 11]) {
      const { film, before } = show({ by, facing }, ends);
      expect(film.follow({ by, time: 0, isBack: true }, () => SIDE)).toBe(true);
      expect(film.now).toBeNull();
      expect(CORNERS.map(placesOf)).toEqual(before);
      expect(MEN[by].shownAt).toEqual({ along: MEN[by].place, near: 0 });
      expect(film.follow(null, () => SIDE)).toBe(false);
    }
  });

  it('up on the stone and down again without a sole going into it', () => {
    let deepest = 0;
    show({ by, facing }, BREATHER.lasts, () => {
      for (const side of ['L', 'R'] as const) for (const [along, up, near] of [heelSeen(MEN[by], side), ballSeen(MEN[by], side), seenAt(MEN[by], `toes${side}`, [BIND_JOINTS[`toes${side}`][0], 0, 0.07])]) {
        deepest = Math.max(deepest, lieOfTheWay(along, near) - up);
      }
    });
    expect(deepest).toBeLessThan(0.02);
  });

  it('that wets the pillar in front of him, for as long as the match goes on', () => {
    const wetness: number[] = [];
    const { film } = show({ by, facing }, BREATHER.lasts, (_, scene) => void wetness.push(scene.wet));
    const news = film.happenings.flatMap((happening) => (happening.what === 'at-the-pillar' ? [happening] : []));
    expect(news.map(({ does, by: who }) => [does, who])).toEqual([['begins', by], ['sighs', by], ['ends', by], ['zips', by]]);
    const [begins, , ends] = news.map(({ time }) => time) as [number, number, number, number];
    expect(wetness[Math.floor((begins - 0.5) / FRAME)]).toBe(0);
    expect(wetness[Math.floor(ends / FRAME)]).toBeGreaterThan(0.7);
    expect(wetness.at(-1)).toBe(1);
    film.follow({ by, time: 0, isBack: true }, () => SIDE);
    // The next one that walks off, and one that is cut short before he is there, leave it as it is.
    film.follow({ by, time: 0, isBack: false }, () => SIDE);
    expect(film.wet).toBe(1);
    film.startOver();
    expect(film.wet).toBe(0);
    expect(film.now).toBeNull();
  });

  it('with steps that can be heard', () => {
    const { film } = show({ by, facing }, BREATHER.lasts);
    const steps = film.happenings.filter((happening) => happening.what === 'stepped' && happening.by === by);
    expect(steps.length).toBeGreaterThan(8);
  });
});
