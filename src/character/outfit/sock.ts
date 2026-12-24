import { ambientLightOfMesh } from '../../geometry/occlusion';
import { clamp, lerp, smoothstep } from '../../geometry/sdf';
import type { SkinnedMesh } from '../body/human/finer';
import type { SkinnedPart } from '../skinned-part';
import { layOverSkin } from './skin-layer';

/** The edge of a shoe, in metres from the ground, which squeezes his ankle and what is on it: under it nothing shows. */
const SHOE = { from: 0.125, edge: 0.104, hidden: 0.088, squeeze: 0.0105 };
const THICK = 0.0032;

/** Both socks: a layer of knit over the feet and ankles of a body, up to `top` metres from the ground. */
export function buildSocks(body: SkinnedMesh, top: number): SkinnedPart {
  const { positions, normals, indices, skin } = layOverSkin(body, {
    cut: (_x, y) => Math.max(y - top, SHOE.hidden - y),
    height: (_x, y) => thickness(top - y) - SHOE.squeeze * smoothstep(SHOE.from, SHOE.edge, y),
    fineness: 2,
  });
  const light = ambientLightOfMesh({ positions, normals, indices }, 0.02);
  return {
    positions, normals, indices, skinIndices: skin.indices, skinWeights: skin.weights, morphs: [],
    extras: { color: { array: Float32Array.from([...light].flatMap((share) => [share, share, share])), size: 3 } },
  };
}

/** Rounded off at the top, where it lies closest, with a thicker band under that. */
function thickness(down: number): number {
  const share = clamp(down / 0.004, 0, 1);
  return lerp(0.0012, THICK, Math.sqrt(1 - (1 - share) ** 2)) + 0.0008 * smoothstep(0.03, 0.02, down);
}
