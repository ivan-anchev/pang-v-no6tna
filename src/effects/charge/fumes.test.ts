import { Mesh, Vector3, type InstancedBufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { createRandom } from '../../geometry/noise';
import { Fumes } from './fumes';

const FRAME = 1 / 60;

/** What he smokes gives off smoke in one place, none on its way to another, and smoke again there. */
it('comes off what he smokes only while it gives any off, wherever that has been taken meanwhile', () => {
  const fumes = new Fumes({ thick: 0.5, colour: [1, 1, 1] }, [], createRandom(3));
  const go = (pictures: number, along: (picture: number) => number, smoke: number) => {
    for (let picture = 0; picture < pictures; picture++) {
      fumes.smoulder(FRAME, new Vector3(along(picture), 1.4, 0), smoke, 0);
      fumes.advance(FRAME, smoke);
    }
  };
  go(30, () => 0, 1);
  go(120, (picture) => picture / 40, 0);
  expect(places(fumes)).toEqual([]);
  go(20, () => 3, 1);
  const smoke = places(fumes);
  expect(smoke.length).toBeGreaterThan(20);
  for (const { x } of smoke) expect(Math.abs(x - 3)).toBeLessThan(0.3);
});

function places({ object }: Fumes): Vector3[] {
  const geometry = (object as Mesh).geometry as InstancedBufferGeometry;
  return Array.from({ length: geometry.instanceCount }, (_, i) => new Vector3().fromBufferAttribute(geometry.getAttribute('aWisp'), i));
}
