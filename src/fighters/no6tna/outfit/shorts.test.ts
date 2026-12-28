import { expect, it } from 'vitest';
import { FACINGS, type Facing } from '../../../character/facing';
import { buildGarment } from '../../../character/outfit/garment';
import { skinPositions } from '../../../character/rig/skinning';
import type { Vec3 } from '../../../geometry/sdf';
import { applyStencil, collectEdges } from '../../../geometry/topology';
import { cross, distance, dot, normalize, subtract } from '../../../geometry/vec';
import { standingBody } from '../body/standing';
import { SHORTS_DRAPES } from '../cloth/drape-poses';
import { DRAPE_BUILDERS } from '../cloth/drapes';
import { createCharacterRig } from '../rig';
import { aboveHem } from './hems';
import { SHORTS } from './shorts';

/** How far up from the hem cloth is looked at, in metres, and how far out on his thigh: what hangs down inside his upper leg. */
const HANGING = { up: 0.12, out: 0.09 };
/** Two triangles beside each other are crumpled where the cosine between the ways they face is less than this. */
const CREASED = Math.cos((15 * Math.PI) / 180);

const { cloth, surface } = buildGarment(SHORTS);
const { array: described } = surface.extras['aCloth']!;
const edges = [...collectEdges(surface.indices.filter((_, i, all) => [0, 1, 2].every((corner) => all[i - (i % 3) + corner]! < surface.outerCount))).values()];

/** How much of a crease there is, in metres, in the cloth that hangs down inside his upper leg as he lies on his side. */
function creasedOnHisSide(way: Facing): number {
  const rig = createCharacterRig(standingBody().hands);
  rig.apply(SHORTS_DRAPES[`onHisSide ${way}`].at(-1)!);
  const [drape] = DRAPE_BUILDERS[`shorts onHisSide ${way}`]();
  const hanging = new Float32Array(drape!.length);
  skinPositions(drape!, cloth.skin, rig.skinMatrices(), hanging);
  const places = applyStencil(surface.stencil, hanging);
  const at = (v: number): Vec3 => [places[v * 3]!, places[v * 3 + 1]!, places[v * 3 + 2]!];
  const facing = (a: number, b: number, c: number) => normalize(cross(subtract(at(b), at(a)), subtract(at(c), at(a))));
  const upper = way === 'right' ? 1 : -1;
  const hangs = (v: number) => {
    const [x, y, z] = [described[v * 4]! * upper, described[v * 4 + 1]!, described[v * 4 + 2]!];
    return x > 0.02 && x < HANGING.out && aboveHem(y, z) < HANGING.up;
  };
  return edges.reduce((total, { a, b, opposite: [c, d] }) => (
    c !== undefined && d !== undefined && hangs(a) && hangs(b) && dot(facing(a, b, c), facing(b, a, d)) < CREASED ? total + distance(at(a), at(b)) : total
  ), 0);
}

// It hangs for seconds before it lies still, so not on a test's own clock.
const creased = FACINGS.map((way) => [way, creasedOnHisSide(way)] as const);

it.each(creased)('hangs without crumpling inside his upper leg as he lies on his side, facing %s', (_way, crease) => {
  expect(crease).toBeLessThan(0.4);
});
