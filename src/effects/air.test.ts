import { InstancedBufferGeometry, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import type { Force, Zone } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import { AIR } from '../stage/air';
import { Air } from './air';

const HERE: Vec3 = [0.4, 1.6, 0];
const FRAME = 1 / 60;

/** What is in the air `after` so many seconds: where each drop is, and how many puffs. */
function airAfter(what: 'landed' | 'guarded', { force = 'heavy', zone = 'head', way = [1, 0, 0], after = 0.05 }: { force?: Force; zone?: Zone; way?: Vec3; after?: number } = {}) {
  const air = new Air();
  air.stir({ what, time: 0, by: 0, on: 1, zone, force, height: 'high', at: HERE, way, damage: 5, guarded: what === 'guarded', inARow: 1 }, 0);
  for (let time = 0; time < after; time += FRAME) air.advance(FRAME);
  const drops: Vec3[] = [];
  let puffs = 0;
  air.object.traverse((part) => {
    if (!(part instanceof Mesh) || !(part.geometry instanceof InstancedBufferGeometry)) return;
    const { instanceCount } = part.geometry;
    if (part.layers.isEnabled(AIR)) puffs += instanceCount;
    else {
      const placed = part.geometry.getAttribute('aDrop');
      for (let i = 0; i < instanceCount; i++) drops.push([placed.getX(i), placed.getY(i), placed.getZ(i)]);
    }
  });
  return { drops, puffs };
}

describe('what a blow throws into the air', () => {
  it('a heavy one to the face throws some three times as much sweat as a light one', () => {
    const [light, heavy] = [airAfter('landed', { force: 'light' }), airAfter('landed')].map(({ drops }) => drops.length);
    expect(light).toBeGreaterThan(100);
    expect(heavy! / light!).toBeGreaterThan(2.5);
  });

  it('sweat flies the way the blow went, further than a head is wide', () => {
    for (const to of [1, -1]) {
      const along = airAfter('landed', { way: [to, 0, 0], after: 0.1 }).drops.map(([x]) => (x - HERE[0]) * to);
      expect(along.reduce((sum, each) => sum + each) / along.length).toBeGreaterThan(0.08);
      expect(Math.max(...along)).toBeGreaterThan(0.35);
    }
  });

  it('one to the body beats dust out of his clothes, and shakes less sweat off him than one to the face', () => {
    const { drops, puffs } = airAfter('landed', { zone: 'chest' });
    expect(drops.length).toBeGreaterThan(100);
    expect(drops.length).toBeLessThan(airAfter('landed').drops.length);
    expect(puffs).toBeGreaterThan(airAfter('landed', { zone: 'chest', force: 'light' }).puffs * 3);
  });

  it('a guard gives off no sweat wherever it is hit, and less dust than a hit, for not as long', () => {
    for (const zone of ['head', 'chest'] as const) expect(airAfter('guarded', { zone }).drops).toHaveLength(0);
    expect(airAfter('guarded', { zone: 'chest' }).puffs).toBeLessThan(airAfter('landed', { zone: 'chest' }).puffs);
    expect(airAfter('guarded', { zone: 'chest', after: 0.55 }).puffs).toBe(0);
    expect(airAfter('landed', { zone: 'chest', after: 0.55 }).puffs).toBeGreaterThan(3);
  });
});
