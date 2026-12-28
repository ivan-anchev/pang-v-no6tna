import { describe, expect, it } from 'vitest';
import { FACINGS, postureFacing, type Facing } from '../../../character/facing';
import { buildGarment, drapeGarment } from '../../../character/outfit/garment';
import { skinPositions } from '../../../character/rig/skinning';
import { vertexNormals } from '../../../geometry/topology';
import { BASE_DRAPE, during } from '../motion/drape-poses';
import { createCharacterRig } from '../rig';
import { JACKET, JACKET_HEM, asKnitted } from './patterns';

/** Coarser than he wears it, to be quick. */
const COARSE = { ...JACKET, mesh: 0.02 };
const { cloth, surface } = buildGarment(COARSE);
const flat = surface.extras['aCloth']!.array;
const indices = surface.indices.filter((_, i) => surface.indices.subarray(i - (i % 3), i - (i % 3) + 3).every((corner) => corner < surface.outerCount));

const HELD = { 'on guard': BASE_DRAPE, 'as he has won': during({ legs: 'won', legsTime: 4.2 }) };

/** How the jacket's body hangs near its hem: for each vertex of the surface how far above the edge it was cut, how high it is now, how far it faces down, and which twelfth of the way round him it is in. */
function nearHem(posture: ReturnType<typeof postureFacing>) {
  const [draped] = drapeGarment(COARSE, { createRig: createCharacterRig, base: BASE_DRAPE, postures: [posture] });
  const rig = createCharacterRig();
  rig.apply(posture);
  const coarse = new Float32Array(draped!.length);
  skinPositions(draped!, cloth.skin, rig.skinMatrices(), coarse);
  const { start, from, weight } = surface.stencil;
  const places = new Float32Array(surface.outerCount * 3);
  for (let v = 0; v < surface.outerCount; v++) for (let term = start[v]!; term < start[v + 1]!; term++) for (let axis = 0; axis < 3; axis++) places[v * 3 + axis]! += weight[term]! * coarse[from[term]! * 3 + axis]!;
  const facing = vertexNormals(places, indices);
  return Array.from({ length: surface.outerCount }, (_, v) => {
    const [x, y, z] = flat.subarray(v * 4, v * 4 + 3);
    return { x: x!, up: y! - JACKET_HEM, high: places[v * 3 + 1]!, down: -facing[v * 3 + 1]!, round: Math.floor((Math.atan2(x!, z!) / Math.PI + 1) * 6) % 12 };
  }).filter(({ x, up }) => Math.abs(x) < 0.25 && up < 0.15);
}

describe.each(FACINGS)('the hem of his jacket, facing %s', (facing: Facing) => {
  it.each(Object.entries(HELD))('shows its ribbing all the way round %s', (_, pose) => {
    const cloth = nearHem(postureFacing(facing, 'L', pose, BASE_DRAPE));
    for (let round = 0; round < 12; round++) {
      const here = cloth.filter((each) => each.round === round);
      const ribbing = here.filter(({ up }) => up < 0.06);
      const middle = ribbing.reduce((sum, { high }) => sum + high, 0) / ribbing.length;
      const down = ribbing.reduce((sum, each) => sum + each.down, 0) / ribbing.length;
      expect(Math.min(...here.filter(({ up }) => up > 0.075).map(({ high }) => high)), 'the cloth above it stays above it').toBeGreaterThan(middle - 0.01);
      expect(down, 'it faces away from him, not the ground').toBeLessThan(0.5);
    }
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
