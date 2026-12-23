import { smoothstep } from '../../geometry/sdf';
import { BONE_INDEX } from '../rig/skeleton';
import type { SkinWeights } from '../rig/skinning';

/** Shares whatever is on or round the neck between the head, neck and chest bones, so that skin and collars bend alike. */
export function bindNeck(positions: ArrayLike<number>): SkinWeights {
  const count = positions.length / 3;
  const skin: SkinWeights = { indices: new Uint16Array(count * 4), weights: new Float32Array(count * 4) };
  for (let v = 0; v < count; v++) {
    const [y, z] = [positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    const onHead = smoothstep(1.6, 1.665, y + z * 0.35);
    const onChest = smoothstep(1.592, 1.542, y);
    skin.indices.set([BONE_INDEX.head, BONE_INDEX.neck, BONE_INDEX.chest, 0], v * 4);
    skin.weights.set([onHead, (1 - onHead) * (1 - onChest), (1 - onHead) * onChest, 0], v * 4);
  }
  return skin;
}
