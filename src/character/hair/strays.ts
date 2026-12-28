import { nearestAmong } from '../../geometry/nearest';
import type { Vec3 } from '../../geometry/sdf';
import type { MixedStrands } from './packed';

/** Which of the hairs that stand off his head stay as it is packed. All in head space, in centimetres. */
export interface Strays {
  /** A hair stands off when some of it is further than this from his skin and his combed hair. */
  from: number;
  /** One that goes further off than this goes. */
  upTo: number;
  /** The share that stays of the others, by where they grow. */
  kept: (root: Vec3) => number;
}

/** The same hairs with fewer strays. `head` is every point of his skin and of the hair that lies on it. Those left are drawn as they were among the others. */
export function thinStrays(hair: MixedStrands, head: Float32Array, { from, upTo, kept }: Strays, random: () => number): MixedStrands {
  const [close, within] = [nearestAmong(head, from), nearestAmong(head, upTo)];
  const stays = (strand: number) => {
    const points = pointsOf(hair, strand);
    if (points.every((point) => close(...point) !== undefined)) return true;
    return points.every((point) => within(...point) !== undefined) && random() < kept(points[0]!);
  };
  return only(hair, Array.from({ length: hair.strandCount }, (_, strand) => strand).filter(stays));
}

function pointsOf({ positions, pointsPerStrand }: MixedStrands, strand: number): Vec3[] {
  return Array.from({ length: pointsPerStrand }, (_, step) => {
    const at = (strand * pointsPerStrand + step) * 3;
    return [positions[at]!, positions[at + 1]!, positions[at + 2]!];
  });
}

function only(hair: MixedStrands, strands: readonly number[]): MixedStrands {
  const each = hair.pointsPerStrand * 3;
  const those = (array: Float32Array) => {
    const result = new Float32Array(strands.length * each);
    strands.forEach((from, to) => result.set(array.subarray(from * each, (from + 1) * each), to * each));
    return result;
  };
  return {
    ...hair,
    strandCount: strands.length,
    positions: those(hair.positions), normals: those(hair.normals), colours: those(hair.colours), looks: those(hair.looks),
    moves: Object.fromEntries(Object.entries(hair.moves).map(([name, array]) => [name, those(array)])),
  };
}
