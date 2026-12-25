import { createRandom } from '../../../geometry/noise';
import type { Vec3 } from '../../../geometry/sdf';
import { add, dot, normalize, scale, sub } from '../../../geometry/vec';
import { linearOf } from '../../drawing/colours';
import type { Clay } from '../head/clay';
import type { Hairs } from './locks';

/** Short hair that his own model has only as a shade on his skin. All places are in head space, in centimetres. */
export interface Growth {
  /** How many hairs, before the thin places are thinned out. */
  hairs: number;
  /** How thickly it grows, from 0 to 1. */
  cover: (at: Vec3) => number;
  /** Which way it lies on his skin. */
  way: (at: Vec3) => Vec3;
  long: number;
  colour: number;
}

const STEPS = 4;
/** How far a hair's tip stands off his skin, as a share of its length. */
const RISE = 0.28;

export function grow(clay: Clay, { hairs, cover, way, long, colour }: Growth): Hairs {
  const random = createRandom(7);
  const normals = clay.normals(clay.at);
  const covered = Array.from({ length: clay.corners.length / 3 }, (_, i) => i).filter((i) => cover(clay.place(clay.corners[i * 3]!)) > 0);
  const grown = Array.from({ length: hairs }, () => {
    const [corner, u, v] = [covered[Math.floor(random() * covered.length)]! * 3, random(), random()];
    const [b, c] = u + v > 1 ? [1 - u, 1 - v] : [u, v];
    const shares = [1 - b - c, b, c].map((share, i) => ({ share, place: clay.corners[corner + i]! }));
    const mixed = (of: (place: number) => Vec3): Vec3 => shares.reduce<Vec3>((sum, { share, place }) => add(sum, scale(of(place), share)), [0, 0, 0]);
    const root = mixed((place) => clay.place(place));
    const out = normalize(mixed((place) => [normals[place * 3]!, normals[place * 3 + 1]!, normals[place * 3 + 2]!]));
    return { root, out, long: long * (0.7 + 0.6 * random()) };
  }).filter(({ root }) => random() < cover(root));
  const tint = linearOf(colour);
  return {
    count: grown.length,
    steps: STEPS,
    at: (hair, step) => {
      const { root, out, long } = grown[hair]!;
      const [wanted, share] = [way(root), step / (STEPS - 1)];
      const over = normalize(sub(wanted, scale(out, dot(wanted, out))));
      return add(root, add(scale(over, long * share), scale(out, long * RISE * share * (1 - 0.4 * share))));
    },
    outwards: (hair) => grown[hair]!.out,
    colour: () => tint,
  };
}
