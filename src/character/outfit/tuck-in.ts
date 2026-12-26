import type { Matrix4 } from 'three';
import type { Sdf } from '../../geometry/sdf';
import type { FleshPart } from '../body/body-part';
import { posed, slopeOf } from '../body/posed';

/** How far off his skin tucked-in cloth lies, in metres. */
const THICKNESS = 0.006;

/** Lays cloth flat on his hips by each vertex's `share`, where another garment covers it: left loose there it would poke out through that. */
export function tuckIn(positions: Float32Array, share: Float32Array, body: readonly FleshPart[], matrices: readonly Matrix4[]): Float32Array {
  const parts = posed(body.filter(({ bone }) => /^(hips|spine|belly|paunch|thigh)/.test(bone)), matrices);
  const toHips: Sdf = (x, y, z) => parts.reduce((nearest, { distance }) => Math.min(nearest, distance(x, y, z)), Infinity);
  const outward = slopeOf(toHips);
  const tucked = positions.slice();
  share.forEach((amount, v) => {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    const loose = toHips(x, y, z) - THICKNESS;
    if (amount === 0 || loose <= 0) return;
    outward(x, y, z).forEach((way, axis) => (tucked[v * 3 + axis]! -= way * loose * amount));
  });
  return tucked;
}
