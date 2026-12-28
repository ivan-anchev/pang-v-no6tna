import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLOOR_LIMIT } from '../character';
import { across, type Force } from '../fight/presence';
import type { Blow, MatchView, Phase } from '../match/match';
import { FURTHEST_APART, KNOCKED_OUT } from '../match/rules';
import { MatchCamera } from './match-camera';

/** A man's height with his hair, in metres. */
const TALL = 1.85;
const PICTURE = [1920, 1080] as const;

interface Man {
  place: number;
  rise: number;
  risesTo: number;
  farEnd: number;
  isDown: boolean;
  swings: number;
  bounds: { left: number; right: number; top: number };
}
const standing = (place: number): Man => ({ place, rise: 0, risesTo: 0, farEnd: place, isDown: false, swings: 0, bounds: { left: place - 0.35, right: place + 0.35, top: TALL } });

const during = (phase: Phase, at = 0): MatchView => ({
  floor: { limit: 4, nearest: 1, clearBeyond: { left: 0, right: 0 } }, men: [] as never, phase, round: 1, clock: 40, health: [100, 0], wins: [0, 0], inARow: [0, 0], charged: [null, null], breather: null, marked: false,
  happenings: [],
  blows: [{ by: 0, on: 1, zone: 'head', force: 'heavy', height: 'high', way: [1, 0, 0], at: [at, 1.6, 0], damage: 15, guarded: false, inARow: 1, held: 0.12, big: false, charged: false, special: null }],
});
const FIGHTING = during({ name: 'fighting', time: 1 });

function film(men: [Man, Man], picture: readonly [number, number] = PICTURE) {
  const camera = new MatchCamera();
  camera.resize(...picture);
  camera.settle(men);
  /** Where in the picture something on the stage is: from -1 at the left and the bottom to 1 at the right and the top. */
  const seen = (x: number, y: number) => {
    camera.camera.updateMatrixWorld();
    return new Vector3(x, y, 0).project(camera.camera);
  };
  const expectWhole = ({ place, rise }: Man) => {
    for (const x of [place - 0.35, place + 0.35]) {
      expect(Math.abs(seen(x, 0).x)).toBeLessThan(1);
      expect(seen(x, rise).y).toBeGreaterThan(-0.97);
      expect(seen(x, rise + TALL).y).toBeLessThan(0.99);
    }
  };
  return { camera, seen, expectWhole };
}

describe('the camera of a match', () => {
  it.each([0.95, 1.5, 2.5, FURTHEST_APART])('has both from head to foot %f m apart, wherever they are on the stage', (apart) => {
    for (const middle of [-FLOOR_LIMIT + apart / 2, 0, FLOOR_LIMIT - apart / 2]) {
      const men: [Man, Man] = [standing(middle - apart / 2), standing(middle + apart / 2)];
      const { expectWhole } = film(men);
      men.forEach(expectWhole);
    }
  });

  it('goes further off for a window that is much higher than wide', () => {
    const men: [Man, Man] = [standing(-1.2), standing(1.2)];
    const { expectWhole } = film(men, [480, 900]);
    men.forEach(expectWhole);
  });

  it('goes nearer when they are near', () => {
    const [near, far] = [1, 3.4].map((apart) => film([standing(-apart / 2), standing(apart / 2)]).camera.focus.distance);
    expect(near).toBeLessThan(far! - 0.3);
  });

  it.each([60, 144])('has all of a jump over the other man at %i pictures a second, and of who stands under it', (pictures) => {
    const men: [Man, Man] = [standing(-0.5), standing(0.5)];
    const { camera, expectWhole } = film(men);
    for (let time = 0; time < 1.2; time += 1 / pictures) {
      const share = Math.min(1, Math.max(0, (time - 0.15) / 0.8));
      const place = -0.5 + 2.1 * share;
      men[0] = { ...standing(place), rise: 1.5 * 4 * share * (1 - share), risesTo: share < 1 ? 1.5 : 0 };
      camera.follow(men, FIGHTING, 1 / pictures);
      men.forEach(expectWhole);
    }
  });

  it('has all of the circle a man is swung round in, and holds still over it as he goes from one side to the other', () => {
    const [reaches, thrower] = [1.9, { ...standing(0.4), swings: 1.9 }];
    const { camera, seen } = film([thrower, standing(1.4)]);
    const swungAt = (angle: number) => ({ ...standing(0.4 + 1.2 * Math.cos(angle)), rise: 0.3, isDown: true });
    let furthest = 0;
    for (let time = 0; time < 2; time += 1 / 60) {
      const was = camera.camera.position.x;
      camera.follow([thrower, swungAt(time * 12)], FIGHTING, 1 / 60);
      if (time > 1.2) furthest = Math.max(furthest, Math.abs(camera.camera.position.x - was));
    }
    for (const x of [0.4 - reaches, 0.4 + reaches]) expect(Math.abs(seen(x, 1).x)).toBeLessThan(1);
    expect(furthest).toBeLessThan(0.002);
  });

  it('stays with the man on the ground when he has thrown the other out of the top of the picture', () => {
    const [thrower, thrown] = [standing(-0.4), { ...standing(0.4), rise: 2.6, isDown: true }];
    const { camera, seen, expectWhole } = film([thrower, standing(0.4)]);
    for (let time = 0; time < 1; time += 1 / 60) camera.follow([thrower, thrown], FIGHTING, 1 / 60);
    expectWhole(thrower);
    expect(seen(0.4, 2.6 + TALL / 2).y).toBeGreaterThan(1);
  });

  it('moves smoothly', () => {
    const men: [Man, Man] = [standing(-0.6), standing(0.6)];
    const { camera } = film(men);
    let was = camera.camera.position.clone();
    for (let i = 0; i < 240; i++) {
      const place = 0.6 + Math.min(1.6, i * 0.02);
      men[1] = standing(place);
      camera.follow(men, FIGHTING, 1 / 60);
      expect(camera.camera.position.distanceTo(was)).toBeLessThan(0.09);
      was = camera.camera.position.clone();
    }
  });

  describe.each([[0, -0.8], [1, 0.8]] as const)('once %i has won, who stands at %f', (winner, place) => {
    /** What it has settled on after a round that ended like this. */
    const endOf = (how: 'knockout' | 'time') => {
      const men: [Man, Man] = [standing(-0.8), standing(0.8)];
      const { camera, seen } = film(men);
      const over = during({ name: 'over', time: 0, how, winner });
      const health: [number, number] = winner === 0 ? [60, how === 'knockout' ? 0 : 40] : [how === 'knockout' ? 0 : 40, 60];
      const lies = { time: 1, what: 'hit-the-floor', by: across(winner), zone: 'chest', at: [-place, 0, 0], speed: 3 } as const;
      const match = { ...over, health, happenings: [{ time: 0, what: 'round-over', round: 1, how, winner } as const, ...(how === 'knockout' ? [lies] : [])] };
      for (let time = 0; time < 5; time += 1 / 60) camera.follow(men, { ...match, phase: { ...over.phase, time } }, 1 / 60);
      const head = seen(place, 1.6);
      expect(Math.abs(head.x)).toBeLessThan(0.75);
      expect(head.y).toBeLessThan(0.7);
      return { head, seen };
    };

    it('ends on him, with room above the man on the floor before him', () => {
      expect(Math.sign(endOf('knockout').head.x)).toBe(Math.sign(place));
    });

    it('has the other man in the picture as well, if that one still stands, and is as near to both', () => {
      const { head, seen } = endOf('time');
      expect(seen(-place, 1.6).x).toBeCloseTo(-head.x, 2);
      expect(Math.abs(seen(-place * 1.6, 1.2).x)).toBeLessThan(1);
    });
  });

  it('has all of whoever has been knocked out in the picture, from when time picks up until the round is left', () => {
    for (const [winner, way] of [[0, 1], [1, -1]] as const) {
      const [stands, lies] = [standing(-0.5 * way), { ...standing(0.6 * way), farEnd: 2.6 * way, isDown: true, bounds: { left: Math.min(0.75 * way, 2.6 * way), right: Math.max(0.75 * way, 2.6 * way), top: TALL } }];
      const men: [Man, Man] = winner === 0 ? [stands, lies] : [lies, stands];
      const { camera, seen } = film(men);
      const happenings: MatchView['happenings'] = [
        { time: 0, what: 'round-over', round: 1, how: 'knockout', winner },
        { time: 1.9, what: 'hit-the-floor', by: across(winner), at: [way, 0, 0], zone: 'chest', speed: 4 },
      ];
      const parts = [0.75, 1.4, 2, 2.6].flatMap((along) => [0.02, 0.4].map((height) => [along * way, height] as const));
      for (let time = 0; time < 5; time += 1 / 60) {
        const health: [number, number] = winner === 0 ? [60, 0] : [0, 60];
        camera.follow(men, { ...during({ name: 'over', time, how: 'knockout', winner }), health, happenings: happenings.filter((news) => news.time <= time) }, 1 / 60);
        if (time < KNOCKED_OUT.lasts + 0.05) continue;
        for (const [x, y] of parts) for (const at of [seen(x, y).x, seen(x, y).y]) expect(Math.abs(at), `${time} s after the blow`).toBeLessThan(1);
      }
    }
  });

  it.each([1, -1] as const)('has all of a man in the picture who was thrown and stays down, as soon as he hits the floor, %i m to the right of the other', (way) => {
    const [stands, lies] = [standing(-1.6 * way), { ...standing(1.2 * way), farEnd: 2.1 * way, isDown: true, bounds: { left: Math.min(0.4 * way, 2.1 * way), right: Math.max(0.4 * way, 2.1 * way), top: TALL } }];
    const { camera, seen } = film([stands, lies]);
    const blow: Blow = { by: 0, on: 1, at: [-way, 1.4, 0], way: [way, 0, 0], zone: 'chest', force: 'heavy', height: 'high', damage: 12, held: 0.2, guarded: false, inARow: 1, big: false, special: null, charged: false };
    const happenings: MatchView['happenings'] = [
      { time: 0.2, what: 'landed', ...blow },
      { time: 1, what: 'slammed', by: 0, on: 1, at: [1.2 * way, 0.1, 0], way: [0, -1, 0], zone: 'chest', damage: 12, held: 0.4 },
    ];
    for (let time = 0; time < KNOCKED_OUT.lasts + 1; time += 1 / 60) {
      camera.follow([stands, lies], { ...during({ name: 'over', time, how: 'knockout', winner: 0 }), health: [60, 0], happenings, blows: [blow] }, 1 / 60);
      for (const x of [0.4, 2.1]) for (const height of [0.02, 0.5]) for (const at of [seen(x * way, height).x, seen(x * way, height).y]) expect(Math.abs(at), `${time.toFixed(2)} s after he hit the floor`).toBeLessThan(1);
    }
  });

  it.each([0, 1] as const)('has %i to himself as he shows himself, from in front, and is back on both for the round', (who) => {
    const men: [Man, Man] = [standing(-0.95), standing(0.95)];
    const { camera, seen, expectWhole } = film(men);
    const ahead = who === 0 ? 1 : -1;
    for (const time of [0, 0.5, 1.9]) {
      camera.follow(men, during({ name: 'entering', time, who }), 1 / 60);
      const face = seen(men[who].place, 1.65);
      expect(Math.abs(face.y)).toBeLessThan(0.8);
      // He looks into the picture, where his name is, and the other man is out of it.
      expect(face.x * ahead).toBeLessThan(-0.1);
      expect(face.x * ahead).toBeGreaterThan(-0.7);
      expect(Math.abs(seen(men[across(who)].bounds[who === 0 ? 'left' : 'right'], 1.5).x)).toBeGreaterThan(1);
      expect((camera.camera.position.x - men[who].place) * ahead).toBeGreaterThan(1);
    }
    camera.settle(men);
    men.forEach(expectWhole);
  });

  it('goes round two who stand still, and is back where it was before they go on', () => {
    const men: [Man, Man] = [standing(-0.4), standing(1.1)];
    const { camera, seen } = film(men);
    camera.follow(men, FIGHTING, 1 / 60);
    const there = camera.camera.matrixWorld.clone();
    camera.linger(0);
    expect(camera.camera.position.distanceTo(new Vector3().setFromMatrixPosition(there))).toBeLessThan(0.01);
    for (const time of [4, 9, 14]) {
      camera.linger(time);
      // Both are on the right, where nothing is written.
      for (const { place } of men) {
        expect(seen(place, 1.2).x).toBeGreaterThan(-0.35);
        expect(seen(place, 1.2).x).toBeLessThan(0.95);
      }
    }
    camera.leave();
    expect(camera.comeBack(0)).toBe(false);
    expect(camera.comeBack(5)).toBe(true);
    expect(camera.focus.aperture).toBe(0);
    camera.camera.updateMatrixWorld();
    expect(camera.camera.position.distanceTo(new Vector3().setFromMatrixPosition(there))).toBeLessThan(1e-6);
  });

  it.each([['on the way up', { rise: 0.7, risesTo: 0.8 }], ['as he sets off over the other', { rise: 0, risesTo: 1.5 }], ['over the other', { rise: 1.5, risesTo: 1.5 }]] as const)('has all of a man in the air as it goes round them: %s', (_, jump) => {
    const men: [Man, Man] = [{ ...standing(-0.4), ...jump }, standing(0.9)];
    const { camera, expectWhole } = film(men);
    for (const time of [4, 9, 14]) {
      camera.linger(time);
      men.forEach(expectWhole);
    }
  });

  describe('takes the blows', () => {
    const men: [Man, Man] = [standing(-0.5), standing(0.5)];
    const [blow] = FIGHTING.blows;
    /** How far a blow moves it along the stage, in metres, and turns it the same way, in degrees, and how far off it is, in each picture of a second. */
    const shoved = (how: { force?: Force; guarded?: boolean; big?: boolean; charged?: boolean; way?: [number, number, number]; calm?: boolean } = {}) => {
      const { force = 'heavy', guarded = false, big = false, charged = false, way = [1, 0, 0], calm = false } = how;
      const camera = new MatchCamera(undefined, calm);
      camera.resize(...PICTURE);
      camera.settle(men);
      const { x: there, z: off } = camera.camera.position;
      const match: MatchView = { ...FIGHTING, happenings: [{ time: 1, what: guarded ? 'guarded' : 'landed', ...blow!, force, guarded, big, charged, way }] };
      return Array.from({ length: 60 }, () => {
        camera.follow(men, match, 1 / 60);
        const looks = camera.camera.getWorldDirection(new Vector3());
        return { along: camera.camera.position.x - there, turned: (Math.atan2(looks.x, -looks.z) * 180) / Math.PI, nearer: 1 - camera.camera.position.z / off };
      });
    };
    const most = (moves: { along: number }[]) => Math.max(...moves.map(({ along }) => Math.abs(along)));

    it('a heavy one shoves it the way it went in the very picture that shows it land, and shakes it for longer than any blow holds the men, but not for half a second', () => {
      for (const to of [1, -1]) {
        const moves = shoved({ way: [to, 0, 0] });
        expect(moves[0]!.along * to).toBeCloseTo(0.05, 3);
        expect(moves[0]!.turned * to).toBeGreaterThan(0.1);
        expect(most(moves.slice(12))).toBeGreaterThan(0.005);
        expect(most(moves.slice(30))).toBeLessThan(0.002);
      }
    });

    it('feels a blow the more the harder it was, and one on the guard a third as much as one that lands', () => {
      const [light, medium, heavy, big] = [shoved({ force: 'light' }), shoved({ force: 'medium' }), shoved(), shoved({ big: true })].map(most);
      expect(light).toBeLessThan(medium!);
      expect(medium).toBeLessThan(heavy!);
      expect(heavy).toBeLessThan(big!);
      expect(most(shoved({ guarded: true })) / heavy!).toBeCloseTo(0.3, 2);
    });

    it('leans in for a heavy one that was smoked for as it does for a counter', () => {
      const leans = (blow: Parameters<typeof shoved>[0]) => Math.max(...shoved(blow).map(({ nearer }) => nearer));
      expect(leans({ charged: true })).toBeCloseTo(leans({ big: true }), 5);
      expect(leans({ charged: true })).toBeGreaterThan(leans({}) + 0.01);
    });

    it('leans in on a big one for a moment, and on no other', () => {
      const nearer = shoved({ big: true }).map((each) => each.nearer);
      expect(Math.max(...nearer)).toBeCloseTo(0.06, 2);
      expect(nearer.at(-1)).toBeCloseTo(0, 3);
      for (const other of [shoved(), shoved({ force: 'light', big: true })]) expect(Math.max(...other.map((each) => each.nearer))).toBeLessThan(0.001);
    });

    it('makes as much of a throw as of a counter: it goes down with his back, and leans in', () => {
      const throws = (calm: boolean) => {
        const two: [Man, Man] = [standing(-0.5), standing(0.5)];
        const camera = new MatchCamera(undefined, calm);
        camera.resize(...PICTURE);
        camera.settle(two);
        const there = camera.camera.position.clone();
        const match: MatchView = { ...FIGHTING, happenings: [{ time: 1, what: 'slammed', by: 0, on: 1, at: [0.8, 0, 0], way: [0, -1, 0], zone: 'chest', damage: 12, held: 0.12 }] };
        return Array.from({ length: 20 }, () => {
          camera.follow(two, match, 1 / 60);
          return camera.camera.position.clone().sub(there);
        });
      };
      const moves = throws(false);
      expect(moves[0]!.y).toBeCloseTo(-0.08, 2);
      expect(Math.min(...moves.map(({ z }) => z))).toBeLessThan(-0.1);
      expect(Math.max(...throws(true).map((move) => move.length()))).toBeLessThan(0.001);
    });

    it.each([1, FURTHEST_APART])('never cuts anybody off, %f m apart', (apart) => {
      for (const what of ['landed', 'knocked-out'] as const) for (const x of [1, -1]) {
        const two: [Man, Man] = [standing(-apart / 2), standing(apart / 2)];
        const { camera, expectWhole } = film(two);
        const match: MatchView = { ...FIGHTING, happenings: [{ time: 1, what, ...blow!, guarded: false, big: true, way: [x, 0, 0] }] };
        for (let picture = 0; picture < 40; picture++) {
          camera.follow(two, match, 1 / 60);
          two.forEach(expectWhole);
        }
      }
    });

    it('feels nothing for whoever wants less motion', () => {
      expect(most(shoved({ big: true, calm: true }))).toBe(0);
      expect(Math.max(...shoved({ big: true, calm: true }).map(({ nearer }) => nearer))).toBe(0);
    });
  });

  it('says when it cuts: from one man who shows himself to the other, and from him to the fight', () => {
    const men: [Man, Man] = [standing(-0.95), standing(0.95)];
    const { camera } = film(men);
    const phases: Phase[] = [{ name: 'entering', time: 0, who: 0 }, { name: 'entering', time: 1, who: 0 }, { name: 'entering', time: 0, who: 1 }, { name: 'entering', time: 1, who: 1 }, { name: 'ready', time: 0 }, { name: 'fighting', time: 0 }, { name: 'over', time: 0, how: 'knockout', winner: 0 }];
    expect(phases.map((phase) => camera.follow(men, during(phase), 1 / 60))).toEqual([true, false, true, false, true, false, false]);
  });

  it('leans in on the last blow while time goes slow, but not for whoever wants less motion', () => {
    const men: [Man, Man] = [standing(-0.5), standing(0.5)];
    const nearest = (calm: boolean) => {
      const camera = new MatchCamera(undefined, calm);
      camera.resize(...PICTURE);
      camera.settle(men);
      const before = camera.focus.distance;
      camera.follow(men, during({ name: 'over', time: 0.6, how: 'knockout', winner: 0 }), 1 / 60);
      return before - camera.focus.distance;
    };
    expect(nearest(false)).toBeGreaterThan(1.2);
    expect(Math.abs(nearest(true))).toBeLessThan(0.1);
  });
});
