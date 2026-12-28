import { smoothstep } from '../../geometry/sdf';
import { vertexNormals } from '../../geometry/topology';
import type { Fabric } from './cloth-links';

/** How far inside the garment over it cloth lies, in metres. */
const GAP = 0.004;
/** Cloth that stands out further than this is no fold that came through, but lies beside the garment, in metres. */
const THROUGH = 0.04;
/** How far past the hem of the garment over it cloth is pressed less and less, in metres: any further off, nothing covers it. */
const PAST_HEM = { from: 0.006, to: 0.022 };

/** Presses cloth flat where it would come through the garment worn `over` it, as that hangs in the same pose. */
export function pressUnder(positions: Float32Array, over: Fabric): Float32Array {
  const facing = vertexNormals(over.positions, over.indices);
  const pressed = positions.slice();
  for (let i = 0; i < pressed.length; i += 3) {
    const at = pressed.subarray(i, i + 3);
    const nearest = nearestTo(at, over.positions);
    if (nearest === undefined) continue;
    const away = [0, 1, 2].map((axis) => at[axis]! - over.positions[nearest + axis]!);
    const out = away.reduce((sum, value, axis) => sum + value * facing[nearest + axis]!, 0);
    if (out <= -GAP || out > THROUGH) continue;
    const aside = Math.sqrt(Math.max(0, Math.hypot(...away) ** 2 - out * out));
    const by = (out + GAP) * smoothstep(PAST_HEM.to, PAST_HEM.from, aside);
    for (let axis = 0; axis < 3; axis++) at[axis]! -= facing[nearest + axis]! * by;
  }
  return pressed;
}

/** Where the vertex nearest to a point starts in `positions`, unless none is near enough to cover it. */
function nearestTo(at: Float32Array, positions: Float32Array): number | undefined {
  const [x, y, z] = [at[0]!, at[1]!, at[2]!];
  let nearest: number | undefined;
  let least = THROUGH ** 2 + PAST_HEM.to ** 2;
  for (let i = 0; i < positions.length; i += 3) {
    const up = positions[i + 1]! - y;
    if (up * up >= least) continue;
    const apart = up * up + (positions[i]! - x) ** 2 + (positions[i + 2]! - z) ** 2;
    if (apart < least) [least, nearest] = [apart, i];
  }
  return nearest;
}
