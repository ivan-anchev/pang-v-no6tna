import { BufferAttribute, BufferGeometry } from 'three';
import { clamp, lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import type { Clay } from './clay';

/** Where a place is on the tufts that hair is made of. */
export interface Tuft {
  /** In tufts: whole numbers are where two meet. */
  across: number;
  /** In centimetres. */
  along: number;
  /** From 0 between tufts to 1 on the back of one. */
  raised: number;
}

/** Short hair that covers part of his face, such as a beard or a brow, as a soft mass with a shaped edge. */
export interface Fur {
  /** For each place on his face, how thickly his own hair grows there, from 0 to 1. */
  cover: Float32Array;
  /** Where it ends: the cover it starts at, and the one it is in full from. */
  edge: readonly [number, number];
  /** How far it stands off his skin, in centimetres. */
  depth: (at: Vec3) => number;
  /** Which way it hangs, besides straight out. */
  hang: (at: Vec3) => Vec3;
  tuft: (at: Vec3) => Tuft;
  /** How deep the furrows between tufts are, as a share of its depth. */
  furrows: number;
}

/** How far it goes on below his skin, in centimetres, so that the edge you see is where the two meet. */
const UNDER = -0.14;

/** Grows it on `skin`. It moves with his face like the skin under it. */
export function growFur(skin: Clay, fur: Fur): BufferGeometry {
  const near = fur.edge[0] - 0.6 * (fur.edge[1] - fur.edge[0]);
  const { clay, spread } = skin.finer((place) => fur.cover[place]! > near);
  const [normals, covers] = [spread(skin.normals(skin.at)), spread(fur.cover)];
  const [grown, locks, tangents] = [Float32Array.from(clay.at), new Float32Array(clay.count * 3), new Float32Array(clay.count * 4)];
  for (let i = 0; i < clay.count; i++) {
    const at = clay.place(i);
    const full = clamp((covers[i]! - fur.edge[0]) / (fur.edge[1] - fur.edge[0]), -1, 1);
    const [{ across, along, raised }, hang] = [fur.tuft(at), fur.hang(at)];
    // As steep on both sides of the edge, which makes that a clean line however coarse his face is.
    const off = Math.max(UNDER, Math.sin((full * Math.PI) / 2) * fur.depth(at) * lerp(1 - fur.furrows, 1, raised));
    for (let axis = 0; axis < 3; axis++) grown[i * 3 + axis]! += off * (normals[i * 3 + axis]! + hang[axis]! * Math.max(0, full));
    locks.set([across, along, smoothstep(-0.1, 0.5, full) * raised], i * 3);
    tangents.set([...wayOver(normals, i, hang), 1], i * 4);
  }
  return toGeometry(clay, grown, { aLock: [locks, 3], tangent: [tangents, 4] });
}

/** Along his skin, down and the way it hangs. */
function wayOver(normals: Float32Array, i: number, hang: Vec3): Vec3 {
  const normal: Vec3 = [normals[i * 3]!, normals[i * 3 + 1]!, normals[i * 3 + 2]!];
  const way: Vec3 = [hang[0], hang[1] - 0.4, hang[2]];
  const out = way.reduce((sum, value, axis) => sum + value * normal[axis]!, 0);
  const over = way.map((value, axis) => value - out * normal[axis]!);
  const length = Math.hypot(...over) || 1;
  return [over[0]! / length, over[1]! / length, over[2]! / length];
}

/** `clay` with its places moved to `at`, as a geometry with the ways his face can move. */
export function toGeometry(clay: Clay, at: Float32Array, extras: Record<string, readonly [Float32Array, number]>): BufferGeometry {
  const attribute = (values: Float32Array, size: number) => new BufferAttribute(Float32Array.from(values), size);
  const normals = clay.normals(at);
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(clay.corners, 1));
  geometry.setAttribute('position', attribute(at, 3));
  geometry.setAttribute('normal', attribute(normals, 3));
  for (const [name, [values, size]] of Object.entries(extras)) geometry.setAttribute(name, attribute(values, size));
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes['position'] = clay.moves.map((move) => attribute(move, 3));
  geometry.morphAttributes['normal'] = clay.moves.map((move) => {
    const moved = clay.normals(at.map((value, i) => value + move[i]!));
    return attribute(moved.map((value, i) => value - normals[i]!), 3);
  });
  return geometry;
}
