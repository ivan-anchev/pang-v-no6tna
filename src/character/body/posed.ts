import type { Matrix4 } from 'three';
import { taperedCapsule, type Sdf, type Vec3 } from '../../geometry/sdf';
import { endsOf, type FleshPart } from './body-part';

/** One round shape of his body, where a pose puts it. */
export interface PosedPart {
  bone: FleshPart['bone'];
  /** How far off its surface a place is, less than 0 inside. */
  distance: Sdf;
  /** Which way is straight out of it from there. */
  outward: (x: number, y: number, z: number) => Vec3;
}

export function posed(body: readonly FleshPart[], matrices: readonly Matrix4[]): PosedPart[] {
  return body.map((part) => {
    const { bone, fromRadius, toRadius } = part;
    const [start, end] = endsOf(part, matrices);
    const distance: Sdf = (x, y, z) => taperedCapsule(x, y, z, ...start.toArray(), ...end.toArray(), fromRadius, toRadius);
    return { bone, distance, outward: slopeOf(distance) };
  });
}

const E = 1e-4;

/** Which way a distance grows fastest. */
export function slopeOf(distance: Sdf): PosedPart['outward'] {
  return (x, y, z) => {
    const here = distance(x, y, z);
    return [(distance(x + E, y, z) - here) / E, (distance(x, y + E, z) - here) / E, (distance(x, y, z + E) - here) / E];
  };
}
