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

/** Puffs of what he smokes hang about, and then a blow lands far from them or doesn't. */
it('leaves none of what hung about before a blow behind it in lumps', () => {
  const left = (lands: boolean) => {
    const fumes = new Fumes({ thick: 0.5, colour: [1, 1, 1] }, [], createRandom(3));
    const go = (pictures: number, smoke: number) => {
      for (let picture = 0; picture < pictures; picture++) {
        fumes.smoulder(FRAME, new Vector3(0, 1.4, 0), smoke, 0);
        fumes.advance(FRAME, smoke);
      }
    };
    go(30, 1);
    if (lands) fumes.burst([3, 1.6, 0], [1, 0, 0], 'through');
    go(18, 0);
    return smokeOf(fumes).filter(({ at }) => at.x < 1).reduce((sum, { smoke }) => sum + smoke, 0);
  };
  expect(left(true)).toBeLessThan(0.4 * left(false));
  expect(left(true)).toBeGreaterThan(0);
});

it('bursts out in strands with clear air between them', () => {
  const fumes = new Fumes({ thick: 0.5, colour: [1, 1, 1] }, [], createRandom(3));
  fumes.burst([0, 1.6, 0], [1, 0, 0], 'through');
  fumes.advance(FRAME, 0);
  const wisps = smokeOf(fumes);
  /** How much smoke the others have that go the same way as one. */
  const about = wisps.map(({ at }) => {
    const near = wisps.filter((other) => other.at.distanceTo(at) < 0.035);
    return near.reduce((sum, { smoke }) => sum + smoke, 0) / near.length;
  }).sort((one, other) => one - other);
  expect(about[Math.floor(about.length * 0.15)]!).toBeLessThan(0.4 * about[Math.floor(about.length * 0.85)]!);
});

/** Where each wisp is, and how much smoke is in it. */
function smokeOf(fumes: Fumes): { at: Vector3; smoke: number }[] {
  const { geometry } = fumes.object as Mesh;
  return places(fumes).map((at, i) => ({ at, smoke: geometry.getAttribute('aFade').getZ(i) }));
}

function places({ object }: Fumes): Vector3[] {
  const geometry = (object as Mesh).geometry as InstancedBufferGeometry;
  return Array.from({ length: geometry.instanceCount }, (_, i) => new Vector3().fromBufferAttribute(geometry.getAttribute('aWisp'), i));
}
