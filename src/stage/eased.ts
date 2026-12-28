import type { Node, TextureNode } from 'three/webgpu';
import { textureSize, uv, vec2 } from 'three/tsl';

const ROUND_IT = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

/** A smaller picture laid over a larger one, looked up `away` of its own pixels round each spot. Looked up only there, it would crease at every pixel of it, and what is bright in it would show a grid. */
export function eased(picture: TextureNode<'vec4'>, away: number): Node<'vec4'> {
  const pixel = vec2(away).div(vec2(textureSize(picture, 0)));
  return ROUND_IT.map(([x, y]) => picture.sample(uv().add(pixel.mul(vec2(x, y)))).div(ROUND_IT.length)).reduce((sum, each) => sum.add(each));
}
