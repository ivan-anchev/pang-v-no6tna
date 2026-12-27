import { ambientLightOfMesh } from '../../geometry/occlusion';
import { clamp, lerp, smoothstep, type Sdf } from '../../geometry/sdf';
import { vertexNormals } from '../../geometry/topology';
import type { SkinnedMesh } from '../body/human/finer';
import { BONE_INDEX } from '../rig/skeleton';
import { mixWeights, type SkinWeights } from '../rig/skinning';
import type { SkinnedPart } from '../skinned-part';
import { outOfWornShoe, type ShoeFit } from './shoes';
import { layOverSkin } from './skin-layer';

/** In metres from the ground: under `hidden` nothing shows for the shoe, up to `held` its edge takes the sock along with the foot, and from `free` on that goes as his ankle does. */
const SHOE = { hidden: 0.064, held: 0.09, free: 0.125 };
const THICK = 0.0032;

/** Both socks: a layer of knit over the feet and ankles of a body, up to `top` metres from the ground, and squeezed into his shoes. */
export function buildSocks(body: SkinnedMesh, top: number, shoe: ShoeFit): SkinnedPart {
  const { positions: loose, indices, skin: ankle } = layOverSkin(body, {
    cut: (_x, y) => Math.max(y - top, SHOE.hidden - y),
    height: (_x, y) => thickness(top - y),
    fineness: 2,
  });
  const positions = squeezedInto(outOfWornShoe(shoe), loose);
  const normals = vertexNormals(positions, indices);
  const skin = mixWeights(ankle, onFeet(positions), (v) => smoothstep(SHOE.free, SHOE.held, positions[v * 3 + 1]!));
  const light = ambientLightOfMesh({ positions, normals, indices }, 0.02);
  return {
    positions, normals, indices, skinIndices: skin.indices, skinWeights: skin.weights, morphs: [],
    extras: { color: { array: Float32Array.from([...light].flatMap((share) => [share, share, share])), size: 3 } },
  };
}

/** Moves what is out of a shoe to just inside it, straight through its wall. */
function squeezedInto(out: Sdf, positions: Float32Array): Float32Array {
  const [NUDGE, STEPS] = [1e-4, 8];
  const squeezed = positions.slice();
  for (let i = 0; i < squeezed.length; i += 3) {
    for (let step = 0; step < STEPS; step++) {
      const [x, y, z] = [squeezed[i]!, squeezed[i + 1]!, squeezed[i + 2]!];
      const far = out(x, y, z);
      if (far <= 0) break;
      const [across, ahead] = [out(x + NUDGE, y, z) - far, out(x, y, z + NUDGE) - far];
      const steep = Math.hypot(across, ahead);
      squeezed[i] = x - (across / steep) * far;
      squeezed[i + 2] = z - (ahead / steep) * far;
    }
  }
  return squeezed;
}

function onFeet(positions: Float32Array): SkinWeights {
  const count = positions.length / 3;
  const [indices, weights] = [new Uint16Array(count * 4), new Float32Array(count * 4)];
  for (let v = 0; v < count; v++) {
    indices[v * 4] = positions[v * 3]! > 0 ? BONE_INDEX.footL : BONE_INDEX.footR;
    weights[v * 4] = 1;
  }
  return { indices, weights };
}

/** Rounded off at the top, where it lies closest, with a thicker band under that. */
function thickness(down: number): number {
  const share = clamp(down / 0.004, 0, 1);
  return lerp(0.0006, THICK, Math.sqrt(1 - (1 - share) ** 2)) + 0.0008 * smoothstep(0.03, 0.02, down);
}
