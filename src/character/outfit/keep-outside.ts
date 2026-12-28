import type { Matrix4 } from 'three';
import type { FleshPart } from '../body/body-part';
import { posed, type PosedPart } from '../body/posed';
import { pushes } from './contact';

/**
 * Cloth may come this close, in metres. Kept any further off his skin, it would show where the shapes his body is made of meet.
 * A shoe has corners that stand out of its round shapes, so there it stays about as far off as it was draped.
 */
const CLEARANCE = { skin: 0.001, shoe: 0.012 };

/** Puts cloth back out where it has come nearer to his skin than it was `before`, which pressing it does over a heel or a raised knee. */
export function keepOutside(positions: Float32Array, before: Float32Array, limbs: Uint8Array, body: readonly FleshPart[], matrices: readonly Matrix4[]): Float32Array {
  const parts = posed(body, matrices);
  const kept = positions.slice();
  limbs.forEach((limb, v) => {
    const was = before.subarray(v * 3, v * 3 + 3), at = kept.subarray(v * 3, v * 3 + 3);
    for (const part of parts) if (pushes(part.bone, limb)) pushOut(at, part, Math.min(isShoe(part.bone) ? CLEARANCE.shoe : CLEARANCE.skin, part.distance(was[0]!, was[1]!, was[2]!)));
  });
  return kept;
}

const isShoe = (bone: string) => /^(foot|toes)/.test(bone);

function pushOut(at: Float32Array, { distance, outward }: PosedPart, least: number): void {
  const [x, y, z] = [at[0]!, at[1]!, at[2]!];
  const short = least - distance(x, y, z);
  if (short > 0) outward(x, y, z).forEach((way, axis) => (at[axis]! += way * short));
}
