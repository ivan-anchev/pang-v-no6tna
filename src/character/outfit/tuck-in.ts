import { Vector3, type Matrix4 } from 'three';
import { taperedCapsule } from '../../geometry/sdf';
import type { BodyPart } from '../body/body-part';
import { BONE_INDEX } from '../rig/skeleton';

/** How far off his skin tucked-in cloth lies, in metres. */
const THICKNESS = 0.006;
const E = 1e-4;

/** Lays cloth flat on his hips by each vertex's `share`, where another garment covers it: left loose there it would poke out through that. */
export function tuckIn(positions: Float32Array, share: Float32Array, body: readonly BodyPart[], matrices: readonly Matrix4[]): Float32Array {
  const toHips = distanceToHips(body, matrices);
  const tucked = positions.slice();
  share.forEach((amount, v) => {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    const away = toHips(x, y, z);
    const loose = away - THICKNESS;
    if (amount === 0 || loose <= 0) return;
    const outward = [toHips(x + E, y, z) - away, toHips(x, y + E, z) - away, toHips(x, y, z + E) - away];
    outward.forEach((slope, axis) => (tucked[v * 3 + axis]! -= (slope / E) * loose * amount));
  });
  return tucked;
}

function distanceToHips(body: readonly BodyPart[], matrices: readonly Matrix4[]): (x: number, y: number, z: number) => number {
  const parts = body.filter(({ bone }) => /^(hips|spine|belly|paunch|thigh)/.test(bone)).map(({ bone, from, to, fromRadius, toRadius }) => {
    const [start, end] = [from, to].map((point) => new Vector3(...point).applyMatrix4(matrices[BONE_INDEX[bone]]!));
    return [start!.x, start!.y, start!.z, end!.x, end!.y, end!.z, fromRadius, toRadius] as const;
  });
  return (x, y, z) => parts.reduce((nearest, part) => Math.min(nearest, taperedCapsule(x, y, z, ...part)), Infinity);
}
