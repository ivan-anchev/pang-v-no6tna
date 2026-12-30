// @module-tag slow
import { describe, expect, it } from 'vitest';
import { posed } from '../../../character/body/posed';
import { FACINGS, postureFacing, type Facing } from '../../../character/facing';
import { buildGarment, drapeGarment } from '../../../character/outfit/garment';
import { skinPositions } from '../../../character/rig/skinning';
import { vertexNormals } from '../../../geometry/topology';
import { BODY } from '../body/build';
import { BASE_DRAPE, during } from '../motion/drape-poses';
import { createCharacterRig } from '../rig';
import { JACKET, JACKET_HEM, asKnitted } from './patterns';

/** Coarser than he wears it, to be quick. */
const COARSE = { ...JACKET, mesh: 0.02 };
const { cloth, surface } = buildGarment(COARSE);
const flat = surface.extras['aCloth']!.array;
const indices = surface.indices.filter((_, i) => surface.indices.subarray(i - (i % 3), i - (i % 3) + 3).every((corner) => corner < surface.outerCount));

const HELD = { 'on guard': BASE_DRAPE, 'as he has won': during({ legs: 'won', legsTime: 4.2 }) };

type Posture = ReturnType<typeof postureFacing>;

/** Which twelfth of the way round him a place on the flat jacket is in, starting behind him: the front is in 3 to 8. */
const twelfth = (x: number, z: number): number => Math.floor((Math.atan2(x, z) / Math.PI + 1) * 6) % 12;

/** How the jacket's body hangs near its hem: for each vertex of the surface how far above the edge it was cut, where it is now, how far it faces down, how far it is off him, and which twelfth of the way round him it is in. */
function nearHem(posture: Posture) {
  const [draped] = drapeGarment(COARSE, { createRig: createCharacterRig, base: BASE_DRAPE, postures: [posture] });
  const rig = createCharacterRig();
  rig.apply(posture);
  const coarse = new Float32Array(draped!.length);
  skinPositions(draped!, cloth.skin, rig.skinMatrices(), coarse);
  const { start, from, weight } = surface.stencil;
  const places = new Float32Array(surface.outerCount * 3);
  for (let v = 0; v < surface.outerCount; v++) for (let term = start[v]!; term < start[v + 1]!; term++) for (let axis = 0; axis < 3; axis++) places[v * 3 + axis]! += weight[term]! * coarse[from[term]! * 3 + axis]!;
  const facing = vertexNormals(places, indices);
  const him = posed(BODY, rig.skinMatrices());
  return Array.from({ length: surface.outerCount }, (_, v) => {
    const [cutX, cutY, cutZ] = flat.subarray(v * 4, v * 4 + 3);
    const [x, y, z] = places.subarray(v * 3, v * 3 + 3);
    return { cutX: cutX!, up: cutY! - JACKET_HEM, high: y!, down: -facing[v * 3 + 1]!, off: () => Math.min(...him.map((part) => part.distance(x!, y!, z!))), round: twelfth(cutX!, cutZ!) };
  }).filter(({ cutX, up }) => Math.abs(cutX) < 0.25 && up < 0.15);
}

const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

describe.each(FACINGS)('the hem of his jacket, facing %s', (facing: Facing) => {
  it.each(Object.entries(HELD))('shows its ribbing all the way round %s', (_, pose) => {
    const cloth = nearHem(postureFacing(facing, 'L', pose, BASE_DRAPE));
    for (let round = 0; round < 12; round++) {
      const here = cloth.filter((each) => each.round === round);
      const ribbing = here.filter(({ up }) => up < 0.06);
      const middle = mean(ribbing.map(({ high }) => high));
      expect(Math.min(...here.filter(({ up }) => up > 0.075).map(({ high }) => high)), 'the cloth above it stays above it').toBeGreaterThan(middle - 0.01);
      expect(mean(ribbing.map(({ down }) => down)), 'it faces away from him, not the ground').toBeLessThan(0.5);
    }
  }, 60_000);

  it.each(['knockout-high', 'knockout-low'] as const)('drops onto his belly as he lies on his back after %s', (name) => {
    const edge = nearHem(postureFacing(facing, 'L', during({ reel: { name, time: 2 } }), BASE_DRAPE)).filter(({ up }) => up < 0.004);
    for (let round = 3; round < 9; round++) expect(mean(edge.filter((each) => each.round === round).map(({ off }) => off()))).toBeLessThan(0.045);
  }, 60_000);
});

/** Up to so much of its length is spare, which only leaves it further from creasing. */
const SPARE = 0.075;

it('creases his jacket only where it is shorter than it was knitted', () => {
  for (const up of [0.02, 0.1, 0.2, 0.25, 0.3, 0.5]) {
    const [y, step] = [JACKET_HEM + up, 0.002];
    const [, low, , , , high] = asKnitted(Float32Array.of(0.15, y, 0.1, 0, 0.15, y + step, 0.1, 0));
    const { along } = JACKET.slack(0.15, y + step / 2, 0.1);
    expect((high! - low!) / step).toBeLessThanOrEqual(along + 0.005);
    expect((high! - low!) / step).toBeGreaterThan(along - SPARE);
  }
});
