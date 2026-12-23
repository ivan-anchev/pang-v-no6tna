import { BufferAttribute, BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { ribbons } from './strands';

/** Two hairs of three points each, running straight up. */
function twoHairs(): BufferGeometry {
  const geometry = new BufferGeometry();
  const perPoint = (size: number, value: (point: number) => number[]) =>
    new BufferAttribute(Float32Array.from([0, 1, 2, 3, 4, 5].flatMap(value)), size);
  geometry.setAttribute('position', perPoint(3, (i) => [i < 3 ? 0 : 5, i % 3, 0]));
  geometry.setAttribute('normal', perPoint(3, () => [0, 0, 1]));
  geometry.setAttribute('color', perPoint(3, () => [0.2, 0.1, 0.1]));
  geometry.setAttribute('_strand', perPoint(3, () => [0.01, 0.5, 1]));
  geometry.userData['pointsPerStrand'] = 3;
  return geometry;
}

describe('hair ribbons', () => {
  const ribbon = ribbons(twoHairs());
  const triangles = Array.from({ length: ribbon.index!.count / 3 }, (_, t) => [0, 1, 2].map((corner) => ribbon.index!.getX(t * 3 + corner)));

  it('never joins one hair to the next', () => {
    expect(triangles).toHaveLength(8);
    for (const corners of triangles) expect(new Set(corners.map((v) => ribbon.getAttribute('position').getX(v))).size).toBe(1);
  });

  it('gives every point two edges, one to each side of the hair', () => {
    const across = ribbon.getAttribute('aStrand');
    for (let v = 0; v < across.count; v += 2) expect(across.getX(v)).toBeCloseTo(-across.getX(v + 1));
  });

  it('points along the hair at its ends as well as in between', () => {
    const tangent = ribbon.getAttribute('aTangent');
    for (let v = 0; v < tangent.count; v++) expect(tangent.getY(v)).toBeCloseTo(1);
  });
});
