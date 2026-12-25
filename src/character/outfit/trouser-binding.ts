import { lerp, smoothstep, taperedCapsule } from '../../geometry/sdf';
import type { BodyPart } from '../body/body-part';
import { BONE_INDEX } from '../rig/skeleton';
import { bindToInfluences, type SkinWeights } from '../rig/skinning';

const JOINT_SOFTNESS = 0.045;
/** How much further off a thigh seems for every metre a point lies on the other leg's side. */
const OTHER_LEG = 3;
/** A waistband sits on his hips however high he lifts a leg: at which heights that sets in, and how much further off his thighs seem there. */
export interface Waistband {
  from: number;
  to: number;
  distrust: { behind: number; front: number };
}

/** How much further off his feet seem: the cuffs mostly go with his shins, or a pointed toe would crush them behind the heel. */
const FEET = 0.025;

/** Makes trousers follow his legs, each side its own, with the gusset between them and the waistband on his hips. */
export function bindTrousers(positions: Float32Array, body: readonly BodyPart[], waistband: Waistband): SkinWeights {
  const influences = body.map(({ bone, from, to, fromRadius, toRadius }) => {
    const thigh = bone === 'thighL' ? 1 : bone === 'thighR' ? -1 : 0;
    return {
      bone: BONE_INDEX[bone],
      distance: (x: number, y: number, z: number) => {
        const distance = taperedCapsule(x, y, z, ...from, ...to, fromRadius, toRadius);
        if (/^(foot|toes)/.test(bone)) return distance + FEET;
        if (thigh === 0) return distance;
        return distance + OTHER_LEG * Math.max(0, -thigh * x) + distrust(waistband, y, z);
      },
    };
  });
  const skin = bindToInfluences(positions, influences, JOINT_SOFTNESS);
  hangTheGusset(skin);
  return skin;
}

function distrust({ from, to, distrust: { behind, front } }: Waistband, y: number, z: number): number {
  return lerp(behind, front, smoothstep(-0.02, 0.09, z)) * smoothstep(from, to, y);
}

/** Whatever both thighs pull at alike goes with his hips instead: legs that open wide would tear it in half. */
function hangTheGusset({ indices, weights }: SkinWeights): void {
  for (let vertex = 0; vertex < weights.length; vertex += 4) {
    const slotOf = (bone: number) => [0, 1, 2, 3].map((slot) => vertex + slot).find((slot) => indices[slot] === bone && weights[slot]! > 0);
    const [left, right, hips] = [BONE_INDEX.thighL, BONE_INDEX.thighR, BONE_INDEX.hips].map(slotOf);
    if (left === undefined || right === undefined) continue;
    const shared = Math.min(weights[left]!, weights[right]!);
    weights[left]! -= shared;
    weights[right]! -= shared;
    const spare = hips ?? (weights[left] === 0 ? left : right);
    indices[spare] = BONE_INDEX.hips;
    weights[spare]! += 2 * shared;
  }
}
