import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLOOR_LIMIT } from '../character';
import type { MatchView, Phase } from '../match/match';
import { FURTHEST_APART, KNOCKED_OUT } from '../match/rules';
import { MatchCamera } from './match-camera';

/** A man's height with his hair, in metres. */
const TALL = 1.85;
const PICTURE = [1920, 1080] as const;

interface Man {
  place: number;
  rise: number;
  landsAt: number | null;
  farEnd: number;
}
const standing = (place: number): Man => ({ place, rise: 0, landsAt: null, farEnd: place });

const during = (phase: Phase, at = 0): MatchView => ({
  men: [] as never, phase, round: 1, clock: 40, health: [100, 0], wins: [0, 0], inARow: [0, 0],
  happenings: [],
  blows: [{ by: 0, on: 1, zone: 'head', force: 'heavy', height: 'high', way: [1, 0, 0], at: [at, 1.6, 0], damage: 15, guarded: false, inARow: 1 }],
});
const FIGHTING = during({ name: 'fighting', time: 1 });

function film(men: [Man, Man]) {
  const camera = new MatchCamera();
  camera.resize(...PICTURE);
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
      men[0] = { place, rise: 1.5 * 4 * share * (1 - share), landsAt: share < 1 ? 1.6 : null, farEnd: place };
      camera.follow(men, FIGHTING, 1 / pictures);
      men.forEach(expectWhole);
    }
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

  it('goes in on the last blow, and has all of him once he lies there', () => {
    const men: [Man, Man] = [standing(-0.6), standing(0.6)];
    const { camera, seen, expectWhole } = film(men);
    const from = camera.focus.distance;
    for (let time = 0; time < KNOCKED_OUT.lasts + 0.8; time += 1 / 60) {
      const fallen = Math.min(1, Math.max(0, (time - 0.5) / 1));
      men[1] = { ...standing(0.6 + 0.5 * fallen), farEnd: 0.6 + 1.7 * fallen };
      camera.follow(men, during({ name: 'over', time, how: 'knockout', winner: 0 }, 0.6), 1 / 60);
      if (Math.abs(time - 0.6) < 1 / 120) expect(camera.focus.distance).toBeLessThan(from - 0.8);
    }
    expect(seen(2.3, 0.2).x).toBeLessThan(0.98);
    expect(seen(2.3, 0).y).toBeGreaterThan(-1);
    expectWhole(men[0]);
  });

  it('ends on whoever has won, off to the side he looks from', () => {
    for (const [winner, place] of [[0, -0.8], [1, 0.8]] as const) {
      const men: [Man, Man] = [standing(-0.8), standing(0.8)];
      const { camera, seen } = film(men);
      for (let time = 0; time < 5; time += 1 / 60) camera.follow(men, during({ name: 'over', time, how: 'time', winner }), 1 / 60);
      const head = seen(place, 1.6);
      expect(Math.sign(head.x)).toBe(Math.sign(place));
      expect(Math.abs(head.x)).toBeLessThan(0.75);
      expect(head.y).toBeLessThan(0.7);
    }
  });

  it('goes from wherever it was to where the fight is filmed from', () => {
    const men: [Man, Man] = [standing(-0.95), standing(0.95)];
    const { camera } = film(men);
    const there = camera.camera.position.clone();
    camera.film({ from: new Vector3(-9, 5, 14), at: new Vector3(3, 2, -9), lens: 20, aperture: 0.03 });
    camera.leave();
    expect(camera.arrive(men, 0)).toBe(false);
    expect(camera.camera.position.distanceTo(there)).toBeGreaterThan(8);
    expect(camera.arrive(men, 60)).toBe(true);
    expect(camera.camera.position.distanceTo(there)).toBeLessThan(1e-6);
    expect(camera.focus.aperture).toBe(0);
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

  it('shakes the more the harder a blow is, and is still again soon after', () => {
    const men: [Man, Man] = [standing(-0.5), standing(0.5)];
    const [blow] = FIGHTING.blows;
    /** How far it is turned from where it would look without the blow, at most and half a second later, in radians. */
    const shaken = (force: 'light' | 'heavy', guarded: boolean) => {
      const [hit, calm] = [film(men).camera, film(men).camera];
      const match: MatchView = { ...FIGHTING, happenings: [{ time: 1, what: guarded ? 'guarded' : 'landed', ...blow!, force, guarded }] };
      const off = Array.from({ length: 30 }, () => {
        hit.follow(men, match, 1 / 60);
        calm.follow(men, FIGHTING, 1 / 60);
        return hit.camera.quaternion.angleTo(calm.camera.quaternion);
      });
      return { most: Math.max(...off), after: off.at(-1)! };
    };
    const [light, guarded, heavy] = [shaken('light', false), shaken('heavy', true), shaken('heavy', false)];
    expect(heavy.most).toBeGreaterThan(guarded.most);
    expect(guarded.most).toBeGreaterThan(light.most);
    expect(light.most).toBeGreaterThan(0.0005);
    expect(heavy.after).toBeLessThan(0.0002);
  });
});
