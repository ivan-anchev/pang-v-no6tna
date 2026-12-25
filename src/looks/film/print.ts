import type { Node } from 'three/webgpu';
import { dot, float, mix, screenUV, smoothstep, vec3, vec4 } from 'three/tsl';
import { vivid } from '../drawing/colours';

/** Rich, clean colours with open shadows. The dark ones stay calmer, or shade on skin would glow. */
export function print(picture: Node<'vec4'>): Node<'vec4'> {
  const light = dot(picture.rgb, vec3(0.2126, 0.7152, 0.0722));
  const rich = vivid(picture.rgb, mix(float(0.8), float(1.2), smoothstep(0.12, 0.5, light)));
  const soft = mix(rich, rich.mul(rich).mul(rich.mul(-2).add(3)), 0.25).mul(0.97).add(0.015);
  return vec4(soft.mul(smoothstep(0.4, 1, screenUV.sub(0.5).length()).mul(-0.22).add(1)), 1);
}
