import type { Sdf } from '../../geometry/sdf';
import { clip } from '../../geometry/clip';
import { applyStencil, compact, createStencil, vertexNormals } from '../../geometry/topology';
import { finer, type SkinnedMesh } from '../body/human/finer';
import { blendWeights, pickWeights } from '../rig/skinning';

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
  let within = near(body, cut);
  for (let round = 0; round < fineness; round++) within = finer(within);
  const cloth = cutAlong(within, cut);
  const outward = vertexNormals(cloth.positions, cloth.indices);
  const positions = cloth.positions.slice();
  for (let i = 0; i < positions.length; i += 3) {
    const lift = height(cloth.positions[i]!, cloth.positions[i + 1]!, cloth.positions[i + 2]!);
    for (const axis of [0, 1, 2]) positions[i + axis]! += outward[i + axis]! * lift;
  }
  return { ...cloth, positions, normals: vertexNormals(positions, cloth.indices) };
}

function near(mesh: SkinnedMesh, cut: Sdf): SkinnedMesh {
  const past = distancesPast(mesh, cut);
  const { source, ...rest } = compact(mesh, (...corners) => corners.some((v) => past[v]! < MARGIN));
  return { ...rest, skin: pickWeights(mesh.skin, source) };
}

function cutAlong(mesh: SkinnedMesh, cut: Sdf): SkinnedMesh {
  const { blends, indices } = clip(mesh.indices, distancesPast(mesh, cut));
  return { positions: applyStencil(createStencil(blends), mesh.positions), indices, skin: blendWeights(mesh.skin, blends) };
}

const distancesPast = ({ positions }: SkinnedMesh, cut: Sdf) => (
  Float32Array.from({ length: positions.length / 3 }, (_, v) => cut(positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!))
);
