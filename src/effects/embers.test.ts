import { InstancedBufferGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createRandom } from '../geometry/noise';
import { Embers } from './embers';

const FRAME = 1 / 60;

/** How high each of `count` embers is in every picture, thrown up a little from the height of a head. */
function flown(count: number): number[][] {
  const embers = new Embers(createRandom(5));
  for (let i = 0; i < count; i++) embers.add(new Vector3(0, 1.6, 0), new Vector3(1, 0.5, 0));
  const pictures: number[][] = [];
  for (let picture = 0; picture < 180; picture++) {
    embers.advance(FRAME);
    const geometry = embers.object.geometry as InstancedBufferGeometry;
    pictures.push(Array.from({ length: geometry.instanceCount }, (_, i) => geometry.getAttribute('aFrom').getY(i)));
  }
  return pictures;
}

describe('embers', () => {
  it('never go through the stone, and are all out before long', () => {
    const pictures = flown(60);
    expect(Math.min(...pictures.flat())).toBeGreaterThan(0);
    expect(pictures[0]).toHaveLength(60);
    expect(pictures.at(-1)).toHaveLength(0);
  });

  it('go out in the air when they are small, and only a few that are big come down and bounce, once', () => {
    let bounced = 0;
    for (let seed = 0; seed < 60; seed++) {
      const heights = alone(seed);
      const turns = heights.filter((height, i) => i > 0 && i < heights.length - 1 && height < heights[i - 1]! && height < heights[i + 1]!).length;
      expect(turns).toBeLessThan(2);
      bounced += turns;
    }
    expect(bounced).toBeGreaterThan(2);
    expect(bounced).toBeLessThan(25);
  });
});

/** How high one ember by itself is in every picture until it is out. */
function alone(seed: number): number[] {
  const embers = new Embers(createRandom(seed));
  embers.add(new Vector3(0, 1.6, 0), new Vector3(1, 0.5, 0));
  const heights: number[] = [];
  const geometry = embers.object.geometry as InstancedBufferGeometry;
  for (embers.advance(FRAME); geometry.instanceCount > 0; embers.advance(FRAME)) heights.push(geometry.getAttribute('aFrom').getY(0));
  return heights;
}
