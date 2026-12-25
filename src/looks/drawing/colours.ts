import { Color } from 'three';
import type { Node } from 'three/webgpu';
import { dot, max, mix, vec3 } from 'three/tsl';

/** A colour written as 0xffcc88. */
export const paintOf = (hex: number): Node<'vec3'> => vec3(...new Color(hex).toArray());

/** `colour` that many times as rich, and that many times as light. */
export function vivid(colour: Node<'vec3'>, richer: number, lighter = 1): Node<'vec3'> {
  const grey = dot(colour, vec3(0.2126, 0.7152, 0.0722));
  return max(mix(vec3(grey), colour, richer), 0).mul(lighter);
}
