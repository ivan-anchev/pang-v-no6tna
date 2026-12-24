import { smoothstep } from '../../geometry/sdf';
import { BONE_INDEX } from '../rig/skeleton';
import type { SkinWeights } from '../rig/skinning';

/** Where on a man's neck his skin stops going along with one bone and starts with the next, as heights in the bind pose. */
export interface NeckBend {
  /** From going with the neck to going with the head, measured `LEAN` higher for each metre forward: under his chin it starts lower. */
  toHead: readonly [number, number];
  /** From going with the chest to going with the neck. */
  toNeck: readonly [number, number];
}

const LEAN = 0.35;

/** Shares whatever is on or round the neck between the head, neck and chest bones, so that skin and collars bend alike. */
export function bindNeck(positions: ArrayLike<number>, { toHead, toNeck }: NeckBend): SkinWeights {
  const count = positions.length / 3;
  const skin: SkinWeights = { indices: new Uint16Array(count * 4), weights: new Float32Array(count * 4) };
  for (let v = 0; v < count; v++) {
    const [y, z] = [positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    const onHead = smoothstep(...toHead, y + z * LEAN);
    const onChest = smoothstep(toNeck[1], toNeck[0], y);
    skin.indices.set([BONE_INDEX.head, BONE_INDEX.neck, BONE_INDEX.chest, 0], v * 4);
    skin.weights.set([onHead, (1 - onHead) * (1 - onChest), (1 - onHead) * onChest, 0], v * 4);
  }
  return skin;
}
