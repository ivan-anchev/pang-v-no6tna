import { Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLOOR_LIMIT } from '../../character';
import { layFloor } from './floor';
import { PILLAR, lieOfTheWay } from './pillar';
import { readShape } from './shape';
import { STONES } from './taken';
import { unpack } from './unpack';

const FILES = import.meta.glob<string>('./taken/*.bin', { query: '?url&inline', import: 'default' });
/** The stones the game draws in full, as Blender made them. */
const stones = await Promise.all(STONES.map(async (each) => {
  const answer = await fetch(await FILES[`./taken/${each.name}.bin`]!());
  return new Mesh(readShape(await unpack(new Uint8Array(await answer.arrayBuffer())), each, ['places', 'light']));
}));
const solid = [new Mesh(layFloor()), ...stones];

/** The highest thing under a point well above the men, but no higher up than that. */
function heightAt(x: number, z: number, from = 4): number {
  const [hit] = new Raycaster(new Vector3(x, from, z), new Vector3(0, -1, 0)).intersectObjects(solid);
  return hit!.point.y;
}

/** How near the camera the first thing is that it would meet on its way straight back, at so high up. */
function frontAt(x: number, y: number): number {
  const [hit] = new Raycaster(new Vector3(x, y, -5), new Vector3(0, 0, -1)).intersectObjects(solid);
  return hit!.point.z;
}

describe('Костницата', () => {
  // A man on his back reaches further than where he stands.
  const places = Array.from({ length: 9 }, (_, i) => ((FLOOR_LIMIT + 2) * (i - 4)) / 4);

  it('has a level floor at a height of 0 wherever a man can stand or fall', () => {
    for (const x of places) for (const z of [-0.8, 0, 0.8]) expect(Math.abs(heightAt(x, z)), `${x.toFixed(1)}, ${z}`).toBeLessThan(0.008);
  });

  it('has the pillar behind them where a man walks up to it', () => {
    for (const x of [2.3, 2.45, 2.6, 2.66]) {
      for (const y of [0.3, 0.8, 1.5]) expect(Math.abs(frontAt(x, y) - PILLAR.face(x)), `${x}, ${y}`).toBeLessThan(0.02);
      expect(Math.abs(frontAt(x, 0.06) - PILLAR.edge(x)), `${x}`).toBeLessThan(0.02);
      for (const beyond of [-0.6, -0.3, -0.1, 0.1, 1]) {
        const z = PILLAR.edge(x) + beyond;
        expect(Math.abs(heightAt(x, z, 1) - lieOfTheWay(x, z)), `${x}, ${z.toFixed(2)}`).toBeLessThan(0.01);
      }
    }
  });

  it('has steps down to the square in front of it', () => {
    expect(heightAt(0, 1.6)).toBeLessThan(-0.3);
    expect(heightAt(0, 3)).toBeLessThan(-1);
  });
});
