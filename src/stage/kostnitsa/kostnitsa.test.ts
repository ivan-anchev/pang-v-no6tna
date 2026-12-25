import { Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLOOR_LIMIT } from '../../character';
import { layFloor } from './floor';
import { readShape } from './shape';
import { STONES } from './taken';

const FILES = import.meta.glob<string>('./taken/*.bin', { query: '?url&inline', import: 'default' });
/** The stones the game draws in full, as Blender made them. */
const stones = await Promise.all(STONES.map(async (each) => {
  const answer = await fetch(await FILES[`./taken/${each.name}.bin`]!());
  return new Mesh(readShape(await answer.arrayBuffer(), each, ['places', 'light']));
}));
const solid = [new Mesh(layFloor()), ...stones];

/** The highest thing under a point well above the men. */
function heightAt(x: number, z: number): number {
  const [hit] = new Raycaster(new Vector3(x, 4, z), new Vector3(0, -1, 0)).intersectObjects(solid);
  return hit!.point.y;
}

describe('Костницата', () => {
  // A man on his back reaches further than where he stands.
  const places = Array.from({ length: 9 }, (_, i) => ((FLOOR_LIMIT + 2) * (i - 4)) / 4);

  it('has a level floor at a height of 0 wherever a man can stand or fall', () => {
    for (const x of places) for (const z of [-0.8, 0, 0.8]) expect(Math.abs(heightAt(x, z)), `${x.toFixed(1)}, ${z}`).toBeLessThan(0.008);
  });

  it('has steps down to the square in front of it', () => {
    expect(heightAt(0, 1.6)).toBeLessThan(-0.3);
    expect(heightAt(0, 3)).toBeLessThan(-1);
  });
});
