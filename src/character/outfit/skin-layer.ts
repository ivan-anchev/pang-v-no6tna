import type { Sdf } from '../../geometry/sdf';
import { compact, vertexNormals } from '../../geometry/topology';
import { finer, type SkinnedMesh } from '../body/human/finer';
import { pickWeights } from '../rig/skinning';
import { trimToCut } from './trim-to-cut';

export interface SkinLayer {
  /** Positive where there is none, in metres from where it ends. */
  cut: Sdf;
  /** How far off his skin it lies, in metres. */
  height: Sdf;
  /** How many times each of the skin's triangles is split in four. */
  fineness: number;
}

/** Triangles further out than this can't reach what the cut leaves, in metres. */
const MARGIN = 0.03;

/** Cloth that lies close on his skin and moves as that does, cut from the skin of a body in its bind pose. */
export function layOverSkin(body: SkinnedMesh, { cut, height, fineness }: SkinLayer): SkinnedMesh & { normals: Float32Array } {
  let cloth = cutOut(body, (...at) => cut(...at) - MARGIN);
  for (let round = 0; round < fineness; round++) cloth = finer(cloth);
  cloth = cutOut(cloth, cut);
  trimToCut(cloth.positions, cut);
  const outward = vertexNormals(cloth.positions, cloth.indices);
  const positions = cloth.positions.slice();
  for (let i = 0; i < positions.length; i += 3) {
    const lift = height(cloth.positions[i]!, cloth.positions[i + 1]!, cloth.positions[i + 2]!);
    for (const axis of [0, 1, 2]) positions[i + axis]! += outward[i + axis]! * lift;
  }
  return { ...cloth, positions, normals: vertexNormals(positions, cloth.indices) };
}

function cutOut(mesh: SkinnedMesh, cut: Sdf): SkinnedMesh {
  const inside = (v: number) => cut(mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!) < 0;
  const { source, ...rest } = compact(mesh, (...corners) => corners.some(inside));
  return { ...rest, skin: pickWeights(mesh.skin, source) };
}
