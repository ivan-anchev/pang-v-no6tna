import { Mesh, Vector3, type BufferGeometry, type InstancedBufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { Plume } from './plume';

const LOOK = { lasts: 1, thick: 1, billowThick: 1, colour: [1, 1, 1] } as const;
const [LIPS, AHEAD] = [new Vector3(0, 1.6, 0), new Vector3(2, 0, 0)];
const FRAME = 1 / 60;
const still = () => {};

/** Has him blow for so long, and then lets time go by. */
function blown(plume: Plume, blows: number, then: number, wide = 1): void {
  for (let time = 0; time < blows + then; time += FRAME) {
    plume.advance(FRAME, still);
    plume.breathe(FRAME, [LIPS, LIPS], AHEAD, { strength: time < blows ? 1 : 0, wide });
  }
  plume.show();
}

/** What it is drawn as: the sheet that shows from far off, or the billows that show from near. */
function drawnBy(plume: Plume, attribute: 'aSmoke' | 'aBillow'): BufferGeometry {
  const drawn = plume.object.children.find((part) => part instanceof Mesh && part.geometry.hasAttribute(attribute));
  return (drawn as Mesh).geometry;
}

/** Where the smoke of its sheet is, and how much of it is there. */
function smokeOf(plume: Plume): { x: number; spread: number; left: number }[] {
  const geometry = drawnBy(plume, 'aSmoke');
  const [places, smoke] = [geometry.getAttribute('position'), geometry.getAttribute('aSmoke')];
  const isDrawn = (geometry as InstancedBufferGeometry).instanceCount > 0;
  const points = new Set([...geometry.index!.array].slice(0, isDrawn ? geometry.drawRange.count : 0));
  return [...points].map((i) => ({ x: places.getX(i), spread: Math.hypot(places.getY(i) - LIPS.y, places.getZ(i) - LIPS.z), left: smoke.getX(i) }));
}

/** Its billows, oldest first. */
function billowsOf(plume: Plume): { at: Vector3; radius: number; thick: number }[] {
  const geometry = drawnBy(plume, 'aBillow') as InstancedBufferGeometry;
  const [placed, faded] = [geometry.getAttribute('aBillow'), geometry.getAttribute('aFade')];
  return Array.from({ length: geometry.instanceCount }, (_, i) => ({ at: new Vector3().fromBufferAttribute(placed, i), radius: placed.getW(i), thick: faded.getZ(i) }));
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

  it('opens wider if he is told to blow a cloud', () => {
    const [usual, cloud] = [1, 2.4].map((wide) => {
      const plume = new Plume(LOOK);
      blown(plume, 0.3, 0.3, wide);
      return Math.max(...smokeOf(plume).map(({ spread }) => spread));
    }) as [number, number];
    expect(cloud).toBeGreaterThan(usual * 1.25);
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
    const sheet = drawnBy(plume, 'aSmoke');
    const across = sheet.getAttribute('aSmoke');
    const bands = Array.from({ length: sheet.drawRange.count / 6 / 35 + 1 }, (_, band) => Array.from({ length: 36 }, (_, i) => across.getX(band * 36 + i)));
    const empty = bands.map((band) => band.every((left) => left === 0));
    expect([empty[0], empty.at(-1)]).toEqual([true, true]);
    expect(empty.filter(Boolean)).toHaveLength(4);
  });
});

describe('smoke that is breathed out, from near', () => {
  it('leaves his lips without a gap', () => {
    const plume = new Plume(LOOK);
    blown(plume, 0.3, 0);
    const fresh = billowsOf(plume).filter(({ at }) => at.distanceTo(LIPS) < 0.12).sort((a, b) => a.at.x - b.at.x);
    fresh.slice(1).forEach(({ at, radius }, i) => expect(at.x - fresh[i]!.at.x).toBeLessThan(radius));
    expect(fresh[0]!.at.distanceTo(LIPS)).toBeLessThan(0.04);
  });

  it('soon is billows of very different sizes that lie over each other, and thinner ones than at his lips', () => {
    const plume = new Plume(LOOK);
    blown(plume, 0.3, 0);
    const thickest = Math.max(...billowsOf(plume).filter(({ at }) => at.distanceTo(LIPS) < 0.05).map(({ thick }) => thick));
    blown(plume, 0, 0.3);
    const billows = billowsOf(plume);
    const sizes = billows.map(({ radius }) => radius).sort((a, b) => a - b);
    expect(sizes.at(-10)! / sizes[10]!).toBeGreaterThan(2);
    for (const { at } of billows) expect(billows.filter((other) => other.at.distanceTo(at) < other.radius).length).toBeGreaterThan(5);
    expect(Math.max(...billows.map(({ thick }) => thick))).toBeLessThan(thickest / 4);
  });

  it('is gone once it has lasted as long as it does', () => {
    const plume = new Plume(LOOK);
    blown(plume, 0.3, LOOK.lasts + 0.1);
    expect(billowsOf(plume)).toEqual([]);
  });
});
