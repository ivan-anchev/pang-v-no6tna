import { DirectionalLight, Mesh, Raycaster, Vector3 } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { FLOOR_LIMIT } from '../../character';
import { KOSTNITSA } from '.';

/** Paints nothing, as there is no graphics card here. */
const renderer = { getRenderTarget: () => null, setRenderTarget: () => {}, render: () => {} } as unknown as WebGPURenderer;
const { objects } = await KOSTNITSA.build(renderer, new DirectionalLight(), FLOOR_LIMIT);
const solid = objects.filter((each): each is Mesh => each instanceof Mesh && each.receiveShadow);

/** The highest thing under a point well above the men. */
function heightAt(x: number, z: number): number {
  const [hit] = new Raycaster(new Vector3(x, 4, z), new Vector3(0, -1, 0)).intersectObjects(solid);
  return hit!.point.y;
}

describe('Костницата', () => {
  // A man on his back reaches further than where he stands.
  const places = Array.from({ length: 9 }, (_, i) => ((FLOOR_LIMIT + 2) * (i - 4)) / 4);

  it('has a level floor at a height of 0 wherever a man can stand or fall', () => {
    for (const x of places) for (const z of [-0.8, 0, 0.8]) expect(Math.abs(heightAt(x, z)), `${x.toFixed(1)}, ${z}`).toBeLessThan(0.006);
  });

  it('has steps down to the square in front of it', () => {
    expect(heightAt(0, 1.6)).toBeLessThan(-0.3);
    expect(heightAt(0, 6)).toBeLessThan(-1.4);
  });
});
