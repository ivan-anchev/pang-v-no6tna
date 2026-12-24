import type { LightingModelDirectInput, Node } from 'three/webgpu';
import { clamp, max, reference } from 'three/tsl';

/** The sums a lighting model adds its share of light to. */
interface Reflected {
  directDiffuse: Node<'vec3'>;
  directSpecular: Node<'vec3'>;
  indirectDiffuse: Node<'vec3'>;
  indirectSpecular: Node<'vec3'>;
}

/** Three.js hands these over untyped, in a light's input and in the builder's context alike. */
export function reflected(source: unknown): Reflected {
  return (source as { reflectedLight: Reflected }).reflectedLight;
}

/** How much of a light reaches the point, from 0 in its shadow to 1 outside it. */
export function litShare({ lightNode, lightColor }: LightingModelDirectInput): Node<'float'> {
  const { light } = lightNode as unknown as { light: { color: { g: number }; intensity: number } };
  const full = reference('intensity', 'float', light).mul(reference('color', 'color', light).g);
  return clamp((lightColor as Node<'vec3'>).g.div(max(full, 1e-4)), 0.004, 1);
}
