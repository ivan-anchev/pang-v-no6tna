import { smoothstep } from '../../geometry/sdf';
import type { Rig } from '../rig/rig';
import { BONE_INDEX, SOFT_BONES, type SoftBone } from '../rig/skeleton';
import { mixWeights, type SkinWeights } from '../rig/skinning';
import { Soft } from './soft';

/** Where on the front of a jacket the cloth follows each soft part under it, from 0 to 1. */
const COVERS: Record<SoftBone, (x: number, y: number) => number> = {
  // Down to just above the hem, which stays on his hips.
  paunch: (x, y) => 0.8 * smoothstep(0.24, 0.1, Math.abs(x)) * smoothstep(0.96, 1.07, y) * smoothstep(1.36, 1.18, y),
  breast: (x, y) => 0.7 * smoothstep(0.21, 0.1, Math.abs(x)) * smoothstep(1.24, 1.36, y) * smoothstep(1.47, 1.4, y),
};

/** Lets the front of a jacket follow what is soft under it. */
export function bindToFlesh(positions: Float32Array, skin: SkinWeights): SkinWeights {
  return SOFT_BONES.reduce((bound, bone) => (
    mixWeights(bound, boundTo(bone, positions.length / 3), (v) => {
      const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
      return smoothstep(0, 0.15, z) * COVERS[bone](x, y);
    })
  ), skin);
}

function boundTo(bone: SoftBone, count: number): SkinWeights {
  const skin: SkinWeights = { indices: new Uint16Array(count * 4), weights: new Float32Array(count * 4) };
  for (let v = 0; v < count; v++) {
    skin.indices[v * 4] = BONE_INDEX[bone];
    skin.weights[v * 4] = 1;
  }
  return skin;
}

/** His belly and chest lag behind his body a little and catch up again, still within two or three swings. */
export class Flesh {
  private readonly parts: Record<SoftBone, Soft> = {
    paunch: new Soft({ perSecond: 2.7, damping: 0.42, give: 0.02 }),
    breast: new Soft({ perSecond: 3.6, damping: 0.45, give: 0.009 }),
  };

  constructor(private readonly rig: Rig) {}

  /** Puts it at rest, for when he is moved in one jump. */
  settle(place: number): void {
    this.move(place, (part, rests) => part.settle(rests));
  }

  /** Moves it on after the body has been posed. `place` is how far forward he stands. */
  advance(seconds: number, place: number): void {
    this.move(place, (part, rests) => part.advance(seconds, rests));
  }

  private move(place: number, how: (part: Soft, rests: ReturnType<Rig['resting']>) => void): void {
    for (const bone of SOFT_BONES) {
      const rests = this.rig.resting(bone);
      rests.z += place;
      how(this.parts[bone], rests);
      this.rig.swing(bone, this.parts[bone].swing);
    }
  }
}
