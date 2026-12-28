import { InstancedBufferGeometry, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import type { Force, Zone } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { Blow } from '../match/match';
import { AIR } from '../stage/air';
import { Air } from './air';

const HERE: Vec3 = [0.4, 1.6, 0];
const FRAME = 1 / 60;
const BLUE = [0.2, 0.3, 0.5] as const;

/** What is in the air `after` so many seconds: where each drop is and how thick, how many fibres, and how many puffs. */
function airAfter(what: 'landed' | 'guarded', { force = 'heavy', zone = 'head', way = [1, 0, 0], after = 0.05, special = null, wet = 0 }: { wet?: number; force?: Force; zone?: Zone; way?: Vec3; after?: number; special?: Blow['special'] } = {}) {
  const air = new Air();
  air.strike({ what, time: 0, by: 0, on: 1, zone, force, height: 'high', at: HERE, way, damage: 5, guarded: what === 'guarded', inARow: 1, held: 0.05, big: false, charged: false, special }, { wet, wears: () => BLUE });
  for (let time = 0; time < after; time += FRAME) air.advance(FRAME);
  const drops: { at: Vec3; radius: number }[] = [];
  let [puffs, fibres] = [0, 0];
  air.object.traverse((part) => {
    if (!(part instanceof Mesh) || !(part.geometry instanceof InstancedBufferGeometry)) return;
    const { instanceCount } = part.geometry;
    if (part.layers.isEnabled(AIR)) puffs += instanceCount;
    else if (part.name === 'lint') fibres = instanceCount;
    else {
      const from = part.geometry.getAttribute('aFrom');
      for (let i = 0; i < instanceCount; i++) drops.push({ at: [from.getX(i), from.getY(i), from.getZ(i)], radius: from.getW(i) });
    }
  });
  return { drops, puffs, fibres };
}

/** How far the dust gets, towards the camera and all in all along the floor, and up, from where somebody's back came down at so many metres a second. */
function dustFrom(speed: number) {
  const air = new Air();
  air.comeDown({ time: 0, what: 'hit-the-floor', by: 1, zone: 'chest', at: [0, 0.12, 0], speed });
  let [near, along, up] = [0, 0, 0];
  for (let time = 0; time < 2; time += FRAME) {
    air.advance(FRAME);
    air.object.traverse((part) => {
      if (!(part instanceof Mesh) || !(part.geometry instanceof InstancedBufferGeometry) || !part.geometry.hasAttribute('aPuff')) return;
      const puffs = part.geometry.getAttribute('aPuff');
      for (let i = 0; i < part.geometry.instanceCount; i++) [near, along, up] = [Math.max(near, puffs.getZ(i)), Math.max(along, Math.hypot(puffs.getX(i), puffs.getZ(i))), Math.max(up, puffs.getY(i))];
    });
  }
  return { near, along, up };
}

describe('what somebody who comes down raises', () => {
  it.each([5, 13])('dust that rolls out from under his back and comes up round him, but not over his knees, at %d m/s', (speed) => {
    const { near, along, up } = dustFrom(speed);
    // His back is half as wide as this, and would hide what stays behind it.
    expect(near).toBeGreaterThan(0.4);
    expect(along).toBeLessThan(1.1);
    expect(up).toBeGreaterThan(0.15);
    expect(up).toBeLessThan(0.45);
  });
});

describe('what somebody who slides over the paving leaves behind', () => {
  const puffsAt = (speed: number) => {
    const air = new Air();
    for (let i = 0; i < 6; i++) air.scrape({ time: 0, what: 'scraped', by: 1, zone: 'chest', at: [i * 0.05, 0, 0], speed });
    air.advance(FRAME);
    let puffs = 0;
    air.object.traverse((part) => {
      if (part instanceof Mesh && part.geometry instanceof InstancedBufferGeometry && part.geometry.hasAttribute('aPuff')) puffs += part.geometry.instanceCount;
    });
    return puffs;
  };

  it('is dust, and more of it the faster he goes', () => {
    expect(puffsAt(0.8)).toBeGreaterThan(5);
    expect(puffsAt(2)).toBeGreaterThan(puffsAt(0.8));
  });
});

describe('what a blow throws into the air', () => {
  it('a heavy one to the face throws more sweat than a light one, and never so much that it hides him', () => {
    const [light, heavy] = [airAfter('landed', { force: 'light' }), airAfter('landed')].map(({ drops }) => drops.length);
    expect(light).toBeGreaterThan(5);
    expect(heavy! / light!).toBeGreaterThan(1.5);
    // Dozens of drops, and no cloud of them.
    expect(airAfter('landed', { wet: 1 }).drops.length).toBeLessThan(180);
  });

  it('sweat goes on the way the blow went, and hardly any comes back', () => {
    for (const to of [1, -1]) {
      const along = airAfter('landed', { way: [to, 0, 0], after: 0.1 }).drops.map(({ at }) => (at[0] - HERE[0]) * to);
      expect(Math.max(...along)).toBeGreaterThan(0.6);
      expect(along.filter((each) => each < -0.05).length / along.length).toBeLessThan(0.01);
    }
  });

  it.each<[string, Vec3]>([['straight', [1, 0, 0]], ['from above', [0.35, -0.94, 0]], ['from below', [0.3, 0.95, 0]]])('sweat leaves from where a blow %s hits him, and never pours down over his clothes', (_, way) => {
    for (const { at } of airAfter('landed', { way, after: FRAME }).drops) expect(Math.hypot(...at.map((each, i) => each - HERE[i]!))).toBeLessThan(0.25);
    expect(Math.min(...airAfter('landed', { way, after: 0.1 }).drops.map(({ at }) => at[1]))).toBeGreaterThan(HERE[1] - 0.35);
  });

  it('drops are of many sizes, most of them fine and a few big', () => {
    const radii = airAfter('landed').drops.map(({ radius }) => radius).sort((one, other) => one - other);
    expect(radii[Math.floor(radii.length / 2)]).toBeLessThan(0.0014);
    expect(radii.at(-1)! / radii[0]!).toBeGreaterThan(3);
    const big = radii.filter((radius) => radius > 0.0018).length;
    expect(big).toBeGreaterThan(0);
    expect(big / radii.length).toBeLessThan(0.3);
  });

  it('mist is gone within a quarter of a second', () => {
    expect(airAfter('landed', { after: 0.05 }).puffs).toBeGreaterThan(0);
    expect(airAfter('landed', { after: 0.25 }).puffs).toBe(0);
  });

  it('one to the body beats haze and fibres out of his clothes, and shakes water off him only once he is wet', () => {
    const { drops, puffs, fibres } = airAfter('landed', { zone: 'chest' });
    const light = airAfter('landed', { zone: 'chest', force: 'light' });
    expect(puffs).toBeGreaterThan(light.puffs * 3);
    expect(fibres).toBeGreaterThan(light.fibres * 3);
    expect(drops).toHaveLength(0);
    expect(airAfter('landed', { zone: 'chest', wet: 1 }).drops.length).toBeGreaterThan(5);
    expect(airAfter('landed').fibres).toBe(0);
  });

  it('a guard gives off no sweat and no fibres wherever it is hit, and less dust than a hit, for not as long', () => {
    for (const zone of ['head', 'chest'] as const) expect(airAfter('guarded', { zone })).toMatchObject({ drops: [], fibres: 0 });
    expect(airAfter('guarded', { zone: 'chest' }).puffs).toBeLessThan(airAfter('landed', { zone: 'chest' }).puffs);
    expect(airAfter('guarded', { zone: 'chest', after: 0.55 }).puffs).toBe(0);
    expect(airAfter('landed', { zone: 'chest', after: 0.4 }).fibres).toBeGreaterThan(3);
  });
  it.each(['landed', 'guarded'] as const)('a shoulder that stays on him where it %s hangs no puff over them both', (what) => {
    expect(airAfter(what, { zone: 'chest', special: 'shoulder-charge' }).puffs).toBe(0);
  });
});
