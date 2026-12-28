import { expect, it } from 'vitest';
import { standForCutting } from '../../../character/body/cutting-stance';
import { buildGarment } from '../../../character/outfit/garment';
import { bendPoints, toRigids } from '../../../character/rig/dual-quaternion';
import { pickWeights, skinPositions } from '../../../character/rig/skinning';
import { nearestAmong } from '../../../geometry/nearest';
import type { Vec3 } from '../../../geometry/sdf';
import { applyStencil, collectEdges } from '../../../geometry/topology';
import { cross, distance, dot, length, normalize, scale, subtract } from '../../../geometry/vec';
import { standingBody } from '../body/standing';
import { SHIRT_DRAPES } from '../cloth/drape-poses';
import { DRAPE_BUILDERS } from '../cloth/drapes';
import { createCharacterRig } from '../rig';
import { T_SHIRT } from './t-shirt';

/** Further than any skin is from the cloth on it, in metres. */
const REACH = 0.05;
/** Cloth this near an edge is part of its hem, in metres. */
const HEM = 0.02;
/** Two triangles beside each other are folded sharply where the cosine between the ways they face is less than this. */
const SHARP = Math.cos((100 * Math.PI) / 180);
/** From 1 on top of his arm to -1 right under it. */
const OUTSIDE_ARMPIT = -0.4;

const placeIn = (points: Float32Array) => (v: number): Vec3 => [points[v * 3]!, points[v * 3 + 1]!, points[v * 3 + 2]!];

/** His shirt in the high guard, his right arm up across him, and his skin under each place on the hem of the sleeve that he pushed up. */
function inHighGuard() {
  const { cloth, surface } = buildGarment(T_SHIRT);
  const { array: described } = surface.extras['aCloth']!;
  const flat = (v: number): Vec3 => [described[v * 4]!, described[v * 4 + 1]!, described[v * 4 + 2]!];
  const outside = surface.indices.filter((_, i, all) => [0, 1, 2].every((corner) => all[i - (i % 3) + corner]! < surface.outerCount));
  const edges = [...collectEdges(outside).values()];
  const hem = [...new Set(edges.filter(({ a, opposite }) => opposite.length === 1 && flat(a)[0] < -0.13 && flat(a)[1] > 1.2).flatMap(({ a, b }) => [a, b]))];

  const { positions, skin, hands } = standingBody();
  const rig = createCharacterRig(hands);
  standForCutting(rig.bones);
  const nearest = nearestAmong(bendPoints(positions, skin, toRigids(rig.skinMatrices())), REACH);
  const under = hem.map((v) => nearest(...flat(v))!);
  rig.apply(SHIRT_DRAPES['shut right'].at(-1)!);
  const matrices = rig.skinMatrices();
  const [drape] = DRAPE_BUILDERS['shirt shut right']();
  const hanging = new Float32Array(drape!.length);
  skinPositions(drape!, cloth.skin, matrices, hanging);
  const skinUnder = bendPoints(Float32Array.from(under.flatMap(placeIn(positions))), pickWeights(skin, under), toRigids(matrices));
  return { edges, hem, flat, cloth: placeIn(applyStencil(surface.stencil, hanging)), skinUnder: placeIn(skinUnder) };
}

// It hangs for seconds before it lies still, so once for both, and not on a test's own clock.
const { edges, hem, flat, cloth, skinUnder } = inHighGuard();

it('leaves the hem he pushed up smooth where it goes through his armpit', () => {
  const inHem = (v: number) => hem.some((each) => distance(flat(each), flat(v)) < HEM);
  const facing = (a: number, b: number, c: number) => normalize(cross(subtract(cloth(b), cloth(a)), subtract(cloth(c), cloth(a))));
  const creases = edges.filter(({ a, b, opposite: [c, d] }) => c !== undefined && d !== undefined && inHem(a) && inHem(b) && dot(facing(a, b, c), facing(b, a, d)) < SHARP);
  expect(creases.reduce((total, { a, b }) => total + distance(cloth(a), cloth(b)), 0)).toBeLessThan(0.2);
});

it('keeps that hem up on his shoulder, off his bare arm', () => {
  const { middle, down, top } = T_SHIRT.pushedUp!;
  const onTop = (v: number) => {
    const out = subtract(flat(v), middle);
    return dot(out, top) / length(subtract(out, scale(down, dot(out, down))));
  };
  const slid = hem.flatMap((v, i) => (onTop(v) > OUTSIDE_ARMPIT ? [distance(cloth(v), skinUnder(i))] : []));
  expect(slid.length).toBeGreaterThan(50);
  expect(Math.max(...slid)).toBeLessThan(0.05);
});
