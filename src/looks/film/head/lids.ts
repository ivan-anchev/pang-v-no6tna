import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import type { Clay } from './clay';

/** The dark edge of an upper lid, with its lashes, as one clean shape. */
export interface LashLine {
  /** How far it stands out at its middle and at its outer end, in centimetres. */
  out: number;
  thickness: number;
}

const STEPS = 18;
/** Hairs further from the middle of an eye than this aren't lashes, in centimetres. */
const NEAR = 2.8;

/**
 * Models it along the roots of his own upper lashes. `roots` are places on `clay`, which moves them with his face. `middle` is that of
 * the eye.
 */
export function modelLashes(clay: Clay, roots: readonly number[], middle: Vec3, { out, thickness }: LashLine): BufferGeometry {
  const own = roots.filter((place) => Math.hypot(...clay.place(place).map((value, axis) => value - middle[axis]!)) < NEAR);
  const outer = Math.sign(middle[0]);
  const across = (place: number) => (clay.at[place * 3]! - middle[0]) * outer;
  own.sort((a, b) => across(a) - across(b));
  const [least, most] = [across(own[0]!), across(own.at(-1)!)];
  const steps = Array.from({ length: STEPS }, (_, step) => {
    const goal = lerp(least, most, step / (STEPS - 1));
    const shares = own.map((place) => Math.exp(-(((across(place) - goal) / 0.38) ** 2)));
    const total = shares.reduce((sum, share) => sum + share, 0);
    return (values: Float32Array) => new Vector3(...[0, 1, 2].map((axis) => own.reduce((sum, place, i) => sum + values[place * 3 + axis]! * shares[i]!, 0) / total));
  });
  const places = steps.flatMap((step, i) => {
    const share = i / (STEPS - 1);
    const root = step(clay.at);
    const outwards = root.clone().sub(new Vector3(...middle)).normalize();
    const full = smoothstep(0, 0.35, share) * smoothstep(1.02, 0.9, share);
    const tip = outwards.clone().multiplyScalar(out * lerp(0.35, 1, share) * full).add(new Vector3(outer * 0.22 * share ** 3, 0.03 + 0.12 * share, 0).multiplyScalar(full));
    return [root.clone().addScaledVector(outwards, -0.12).add(new Vector3(0, -0.05 * full, 0)), root.clone().add(tip), root.clone().addScaledVector(outwards, 0.13 * full).add(new Vector3(0, thickness * full, 0))];
  });
  const geometry = new BufferGeometry();
  const indices: number[] = [];
  for (let step = 0; step < STEPS - 1; step++)
    for (let side = 0; side < 3; side++) {
      const [a, b] = [step * 3 + side, step * 3 + ((side + 1) % 3)];
      indices.push(...(outer > 0 ? [a, a + 3, b, b, a + 3, b + 3] : [a, b, a + 3, b, b + 3, a + 3]));
    }
  geometry.setIndex(indices);
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(places.flatMap((place) => place.toArray())), 3));
  geometry.computeVertexNormals();
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes['position'] = clay.moves.map((move) => new BufferAttribute(Float32Array.from(steps.flatMap((step) => Array.from({ length: 3 }, () => step(move).toArray()).flat())), 3));
  return geometry;
}
