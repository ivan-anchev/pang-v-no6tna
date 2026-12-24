import type { Node, TextureNode } from 'three/webgpu';
import { Fn, abs, cameraFar, cameraNear, float, floor, fract, mix, perspectiveDepthToViewZ, positionView, screenUV, textureSize, vec2, vec4 } from 'three/tsl';

/** How much further off, as a share of the distance, a neighbour can be and still count half. */
const SAME_SURFACE = 0.004;

/**
 * Reads a picture with fewer pixels than the screen for the surface being lit. It blends the four around it, but leaves
 * out those that show something in front or behind, so that nothing bleeds over an outline.
 */
export const widened = (picture: TextureNode<'vec4'>, depth: TextureNode<'vec4'>): Node<'vec4'> => Fn(() => {
  const size = vec2(textureSize(picture, 0)).toVar();
  const place = screenUV.mul(size).sub(0.5).toVar();
  const [corner, part] = [floor(place).toVar(), fract(place).toVar()];
  const [sum, total] = [vec4(0).toVar(), float(0).toVar()];
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    const at = corner.add(vec2(x, y)).add(0.5).div(size).toVar();
    const away = perspectiveDepthToViewZ(depth.sample(at).r, cameraNear, cameraFar).sub(positionView.z).div(positionView.z);
    const near = mix(part.x.oneMinus(), part.x, x).mul(mix(part.y.oneMinus(), part.y, y));
    const weight = near.add(1e-3).div(abs(away).div(SAME_SURFACE).add(1)).toVar();
    sum.addAssign(picture.sample(at).mul(weight));
    total.addAssign(weight);
  }
  return sum.div(total);
})();
