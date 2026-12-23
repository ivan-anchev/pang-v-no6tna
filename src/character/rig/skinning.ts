import type { Matrix4 } from 'three';
import type { Vec3 } from '../../geometry/sdf';

export interface SkinWeights {
  /** Four bone indices per vertex. */
  indices: Uint16Array;
  weights: Float32Array;
}

/** Anything that pulls nearby vertices along with a bone. */
export interface Influence {
  bone: number;
  distance: (x: number, y: number, z: number) => number;
}

/**
 * Binds each vertex to its nearest influences. `softness` is the distance, in the mesh's units,
 * over which a farther influence loses hold; larger values bend joints more gradually.
 */
export function bindToInfluences(positions: ArrayLike<number>, influences: readonly Influence[], softness: number): SkinWeights {
  const count = positions.length / 3;
  const result: SkinWeights = { indices: new Uint16Array(count * 4), weights: new Float32Array(count * 4) };
  const perBone = new Map<number, number>();
  for (let v = 0; v < count; v++) {
    perBone.clear();
    const x = positions[v * 3]!, y = positions[v * 3 + 1]!, z = positions[v * 3 + 2]!;
    const distances = influences.map((influence) => influence.distance(x, y, z));
    const nearest = Math.min(...distances);
    influences.forEach(({ bone }, i) => {
      const pull = Math.exp((nearest - distances[i]!) / softness);
      perBone.set(bone, Math.max(perBone.get(bone) ?? 0, pull));
    });
    writeStrongest(result, v, perBone);
  }
  return result;
}

function writeStrongest(out: SkinWeights, vertex: number, perBone: Map<number, number>): void {
  const strongest = [...perBone].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const total = strongest.reduce((sum, [, weight]) => sum + weight, 0);
  strongest.forEach(([bone, weight], slot) => {
    out.indices[vertex * 4 + slot] = bone;
    out.weights[vertex * 4 + slot] = weight / total;
  });
}

/** Averages two vertices' bindings, for vertices added halfway along an edge. */
export function averageWeights(source: SkinWeights, pairs: readonly (readonly [number, number])[]): SkinWeights {
  const count = pairs.length;
  const result: SkinWeights = { indices: new Uint16Array(count * 4), weights: new Float32Array(count * 4) };
  const perBone = new Map<number, number>();
  pairs.forEach((pair, v) => {
    perBone.clear();
    for (const from of pair)
      for (let slot = from * 4; slot < from * 4 + 4; slot++)
        perBone.set(source.indices[slot]!, (perBone.get(source.indices[slot]!) ?? 0) + source.weights[slot]!);
    writeStrongest(result, v, perBone);
  });
  return result;
}

/** Goes from one binding of the same vertices to another: `share` says how far, from 0 to 1, per vertex. */
export function mixWeights(from: SkinWeights, to: SkinWeights, share: (vertex: number) => number): SkinWeights {
  const count = from.weights.length / 4;
  const result: SkinWeights = { indices: new Uint16Array(count * 4), weights: new Float32Array(count * 4) };
  const perBone = new Map<number, number>();
  for (let v = 0; v < count; v++) {
    perBone.clear();
    const towards = share(v);
    for (const [source, part] of [[from, 1 - towards], [to, towards]] as const)
      for (let slot = v * 4; slot < v * 4 + 4; slot++)
        perBone.set(source.indices[slot]!, (perBone.get(source.indices[slot]!) ?? 0) + source.weights[slot]! * part);
    writeStrongest(result, v, perBone);
  }
  return result;
}

/** The blended bone matrix of a vertex, row by row in `out` (3 × 4). */
export function blendMatrix(out: Float64Array, skin: SkinWeights, matrices: readonly Matrix4[], vertex: number): void {
  out.fill(0);
  for (let slot = vertex * 4; slot < vertex * 4 + 4; slot++) {
    const weight = skin.weights[slot]!;
    if (weight === 0) continue;
    const e = matrices[skin.indices[slot]!]!.elements;
    for (let row = 0; row < 3; row++)
      for (let column = 0; column < 4; column++) out[row * 4 + column]! += weight * e[column * 4 + row]!;
  }
}

export function skinPositions(positions: Float32Array, skin: SkinWeights, matrices: readonly Matrix4[], out: Float32Array): void {
  const m = new Float64Array(12);
  for (let v = 0; v < positions.length / 3; v++) {
    blendMatrix(m, skin, matrices, v);
    const x = positions[v * 3]!, y = positions[v * 3 + 1]!, z = positions[v * 3 + 2]!;
    for (let row = 0; row < 3; row++)
      out[v * 3 + row] = m[row * 4]! * x + m[row * 4 + 1]! * y + m[row * 4 + 2]! * z + m[row * 4 + 3]!;
  }
}

/** Undoes skinning: finds the bind-pose positions and normals that skin back onto the given posed ones. */
export function unskin(
  posed: { positions: Float32Array; normals: Float32Array },
  skin: SkinWeights,
  matrices: readonly Matrix4[],
): { positions: Float32Array; normals: Float32Array } {
  const positions = new Float32Array(posed.positions.length);
  const normals = new Float32Array(posed.normals.length);
  const m = new Float64Array(12);
  for (let v = 0; v < positions.length / 3; v++) {
    blendMatrix(m, skin, matrices, v);
    const at = v * 3;
    const p = solve3(m, posed.positions[at]! - m[3]!, posed.positions[at + 1]! - m[7]!, posed.positions[at + 2]! - m[11]!);
    const n = solve3(m, posed.normals[at]!, posed.normals[at + 1]!, posed.normals[at + 2]!);
    const length = Math.hypot(...n);
    for (let axis = 0; axis < 3; axis++) {
      positions[at + axis] = p[axis]!;
      normals[at + axis] = n[axis]! / length;
    }
  }
  return { positions, normals };
}

/** Solves the 3 × 3 part of a blended matrix; near-collapsed joints are damped instead of exploding. */
function solve3(m: Float64Array, x: number, y: number, z: number): Vec3 {
  const a = m[0]!, b = m[1]!, c = m[2]!, d = m[4]!, e = m[5]!, f = m[6]!, g = m[8]!, h = m[9]!, i = m[10]!;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
  const raw = a * A + b * B + c * C;
  const det = Math.max(raw, 0.08);
  return [
    (A * x + (c * h - b * i) * y + (b * f - c * e) * z) / det,
    (B * x + (a * i - c * g) * y + (c * d - a * f) * z) / det,
    (C * x + (b * g - a * h) * y + (a * e - b * d) * z) / det,
  ];
}
