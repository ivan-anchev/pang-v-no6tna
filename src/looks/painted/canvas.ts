import type { Node, TextureNode } from 'three/webgpu';
import { Fn, dot, float, mix, screenCoordinate, screenSize, screenUV, sin, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import { layeredNoise } from '../../stage/painted';

/** Pixels a brush dab reaches either way, in a picture 1080 pixels high. */
const DAB = 3;

/**
 * Goes over a picture with a brush: every place takes the colour of the calmest patch beside it, so that colours run
 * together in dabs with clean edges. Then the canvas shows through a little.
 */
export function varnished(picture: TextureNode<'vec4'>): Node<'vec4'> {
  const dabbed = brushed(picture);
  const pixel = screenCoordinate.xy.div(screenSize.y.div(1080));
  const weave = sin(pixel.x.mul(1.9)).mul(sin(pixel.y.mul(1.9))).mul(0.008);
  const thick = layeredNoise(screenUV.mul(vec2(screenSize.x.div(screenSize.y), 1)), 90, 2, 5).sub(0.5).mul(0.03);
  const corner = smoothstep(0.35, 0.95, screenUV.sub(0.5).length()).mul(-0.35).add(1);
  return vec4(dabbed.add(weave).add(thick).mul(corner), 1);
}

function brushed(picture: TextureNode<'vec4'>): Node<'vec3'> {
  return Fn(() => {
    const pixel = screenSize.y.div(1080).max(1).div(screenSize);
    const [best, least] = [vec3(0).toVar(), float(1e3).toVar()];
    for (const [right, up] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
      const [sum, squares] = [vec3(0).toVar(), vec3(0).toVar()];
      for (let x = 0; x <= DAB; x++) for (let y = 0; y <= DAB; y++) {
        const colour = picture.sample(screenUV.add(vec2(x * right, y * up).mul(pixel))).rgb.toVar();
        sum.addAssign(colour);
        squares.addAssign(colour.mul(colour));
      }
      const looks = (DAB + 1) ** 2;
      const mean = sum.div(looks).toVar();
      const unrest = dot(squares.div(looks).sub(mean.mul(mean)).abs(), vec3(1)).toVar();
      const calmer = smoothstep(-0.0004, 0.0004, least.sub(unrest)).toVar();
      best.assign(mix(best, mean, calmer));
      least.assign(mix(least, unrest, calmer));
    }
    return best;
  })();
}
