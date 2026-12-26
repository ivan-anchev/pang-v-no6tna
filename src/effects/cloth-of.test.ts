import { BufferAttribute, BufferGeometry, Color, Group, Mesh } from 'three';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { vec4 } from 'three/tsl';
import { expect, it } from 'vitest';
import { clothColours } from './cloth-of';

const [SHIRT, SHORTS] = [new Color(0.2, 0.3, 0.5), new Color(0.2, 0.18, 0.1)];

/** One triangle of cloth out of the points and triangles that everything he wears shares. */
function garment(points: BufferAttribute, triangle: number, color: Color): Mesh {
  const geometry = new BufferGeometry().setAttribute('aCloth', points).setIndex([0, 1, 2, 3, 4, 5]);
  geometry.setDrawRange(triangle * 3, 3);
  const material = new MeshPhysicalNodeMaterial({ color });
  material.colorNode = vec4(1);
  return new Mesh(geometry, material);
}

it('his shirt covers him down to the waist and his shorts below it, though their points are kept together', () => {
  const heights = [1.4, 1.2, 1, 0.9, 0.7, 0.5];
  const points = new BufferAttribute(Float32Array.from(heights.flatMap((height) => [0, height, 0, 0])), 4);
  const object = new Group().add(garment(points, 0, SHIRT), garment(points, 1, SHORTS));
  const colourAt = clothColours({ object });
  expect(colourAt('chest')).toEqual(SHIRT.toArray());
  expect(colourAt('belly')).toEqual(SHIRT.toArray());
  expect(colourAt('legs')).toEqual(SHORTS.toArray());
});
