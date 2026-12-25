import { applyStencil, blendAt, subdivide } from '../../../geometry/topology';
import { blendWeights } from '../../rig/skinning';
import type { StandingBody } from './stand';

export type SkinnedMesh = Pick<StandingBody, 'positions' | 'indices' | 'skin'>;

/** The same surface with four triangles for each one, and smoother. */
export function finer({ positions, indices, skin }: SkinnedMesh): SkinnedMesh {
  const { stencil, indices: split } = subdivide(indices, positions.length / 3);
  const blends = Array.from({ length: stencil.start.length - 1 }, (_, v) => blendAt(stencil, v));
  return { positions: applyStencil(stencil, positions), indices: split, skin: blendWeights(skin, blends) };
}
