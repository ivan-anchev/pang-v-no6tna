import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Plume } from './plume';

const LOOK = { lasts: 1, thick: 1, colour: [1, 1, 1] } as const;
const [LIPS, AHEAD] = [new Vector3(0, 1.6, 0), new Vector3(2, 0, 0)];
const FRAME = 1 / 60;
const still = () => {};

/** Has him blow for so long, and then lets time go by. */
function blown(plume: Plume, blows: number, then: number): void {
  for (let time = 0; time < blows + then; time += FRAME) {
    plume.advance(FRAME, still);
    plume.breathe(FRAME, [LIPS, LIPS], AHEAD, time < blows ? 1 : 0);
  }
  plume.show();
}

/** Where its smoke is, and how much of it is there. */
function smokeOf({ object: { geometry } }: Plume): { x: number; spread: number; left: number }[] {
  const [places, smoke] = [geometry.getAttribute('position'), geometry.getAttribute('aSmoke')];
  const points = new Set([...geometry.index!.array].slice(0, geometry.drawRange.count));
  return [...points].map((i) => ({ x: places.getX(i), spread: Math.hypot(places.getY(i) - LIPS.y, places.getZ(i) - LIPS.z), left: smoke.getX(i) }));
}

describe('smoke that is breathed out', () => {
  it('goes ahead as a jet that slows down and opens up', () => {
    const plume = new Plume(LOOK);
    blown(plume, 0.3, 0);
    const early = smokeOf(plume);
    blown(plume, 0, 0.5);
    const late = smokeOf(plume);
    const furthest = (smoke: typeof early) => Math.max(...smoke.map(({ x }) => x));
    const widest = (smoke: typeof early) => Math.max(...smoke.map(({ spread }) => spread));
    expect(furthest(early)).toBeGreaterThan(0.25);
    expect(furthest(late) - furthest(early)).toBeLessThan(AHEAD.x * 0.5 * 0.6);
    expect(widest(late)).toBeGreaterThan(widest(early) * 1.3);
  });

  it('goes another way and opens up differently with every breath', () => {
    const plume = new Plume(LOOK);
    const shapes = Array.from({ length: 4 }, () => {
      plume.clear();
      blown(plume, 0.3, 0.3);
      const smoke = smokeOf(plume);
      return { reach: Math.max(...smoke.map(({ x }) => x)), spread: Math.max(...smoke.map(({ spread }) => spread)) };
    });
    for (const measure of ['reach', 'spread'] as const) {
      const sizes = shapes.map((shape) => shape[measure]);
      expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(1.1);
    }
  });

  it('is gone once it has lasted as long as it does', () => {
    const plume = new Plume(LOOK);
    blown(plume, 0.3, LOOK.lasts + 0.1);
    expect(smokeOf(plume)).toEqual([]);
  });

  it('is nothing at either end of a breath, so that no sheet joins two of them', () => {
    const plume = new Plume(LOOK);
    blown(plume, 0.2, 0.1);
    blown(plume, 0.2, 0.05);
    const across = plume.object.geometry.getAttribute('aSmoke');
    const bands = Array.from({ length: plume.object.geometry.drawRange.count / 6 / 35 + 1 }, (_, band) => Array.from({ length: 36 }, (_, i) => across.getX(band * 36 + i)));
    const empty = bands.map((band) => band.every((left) => left === 0));
    expect([empty[0], empty.at(-1)]).toEqual([true, true]);
    expect(empty.filter(Boolean)).toHaveLength(4);
  });
});
