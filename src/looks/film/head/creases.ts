import type { Node } from 'three/webgpu';
import { clamp, dot, float, length, max, smoothstep, vec3 } from 'three/tsl';
import type { Vec3 } from '../../../geometry/sdf';

/** A line drawn into a face with the edge of a tool, deepest in the middle and gone at both ends. In head space and centimetres. */
export interface Crease {
  from: Vec3;
  to: Vec3;
  /** How far up its middle is bent. */
  bend: number;
  width: number;
  /** From 0 to 1. */
  deep: number;
}

/** How deep in a crease a place in head space is, from 0 to 1. */
export function depthOf(creases: readonly Crease[], at: Node<'vec3'>): Node<'float'> {
  return creases.reduce<Node<'float'>>((deepest, crease) => max(deepest, depthIn(crease, at)), float(0));
}

function depthIn({ from, to, bend, width, deep }: Crease, at: Node<'vec3'>): Node<'float'> {
  const way = vec3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const from3 = at.sub(vec3(...from));
  const share = clamp(dot(from3, way).div(dot(way, way)), 0, 1).toVar();
  const middling = share.mul(share.oneMinus()).mul(4);
  const off = from3.sub(way.mul(share)).sub(vec3(0, middling.mul(bend), 0));
  return smoothstep(width, 0, length(vec3(off.xy, off.z.mul(0.25)))).mul(smoothstep(0, 0.6, middling)).mul(deep);
}
