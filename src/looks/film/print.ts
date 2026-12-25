import type { Node } from 'three/webgpu';
import { mix, screenUV, smoothstep, vec4 } from 'three/tsl';
import { vivid } from '../drawing/colours';

/** Rich, clean colours with open shadows. */
export function print(picture: Node<'vec4'>): Node<'vec4'> {
  const rich = vivid(picture.rgb, 1.22);
  const soft = mix(rich, rich.mul(rich).mul(rich.mul(-2).add(3)), 0.25).mul(0.97).add(0.015);
  return vec4(soft.mul(smoothstep(0.4, 1, screenUV.sub(0.5).length()).mul(-0.22).add(1)), 1);
}
