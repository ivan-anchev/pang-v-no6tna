import type { Sdf } from '../../geometry/sdf';

/** Slides vertices that overhang the cut back onto it, leaving a clean opening. */
export function trimToCut(positions: Float32Array, cut: Sdf): void {
  const e = 1e-4;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!, y = positions[i + 1]!, z = positions[i + 2]!;
    const over = cut(x, y, z);
    if (over <= 0) continue;
    positions[i]! -= over * ((cut(x + e, y, z) - cut(x - e, y, z)) / (2 * e));
    positions[i + 1]! -= over * ((cut(x, y + e, z) - cut(x, y - e, z)) / (2 * e));
    positions[i + 2]! -= over * ((cut(x, y, z + e) - cut(x, y, z - e)) / (2 * e));
  }
}
