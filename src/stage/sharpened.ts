import type { Node, TextureNode } from 'three/webgpu';
import { Fn, dot, float, ivec2, max, min, textureSize, uv, vec2, vec3 } from 'three/tsl';

/** Of what is nearest to a pixel, how much is taken off it at most: more, and edges get a rim. */
const MOST = 0.25 - 1 / 16;
/** How bright a colour looks, times two. */
const BRIGHT = vec3(0.5, 1, 0.5);

/**
 * Gives back the detail that smoothing takes, as RCAS of AMD's FSR 1 does: less of it where that would leave black or white, and where a
 * lone pixel sticks out, which is noise. It does as SharpenNode of three.js does, but within the shader that asks, so it needs no pass.
 * `softer` is 0 for all it can give back and 2 for hardly any. The outermost `rim` of the picture, a share of it, repeats what is just inside.
 */
export const sharpened = (picture: TextureNode<'vec4'>, softer: number, rim: number): Node<'vec3'> => Fn(() => {
  const at = uv().clamp(rim, 1 - rim).mul(vec2(textureSize(picture, 0))).floor().toConst();
  const look = (x: number, y: number) => picture.load(ivec2(at.add(vec2(x, y)))).rgb.toConst();
  const [middle, up, left, right, down] = [look(0, 0), look(0, -1), look(-1, 0), look(1, 0), look(0, 1)];
  const [least, most] = [min(min(up, left), min(right, down)).toConst(), max(max(up, left), max(right, down)).toConst()];
  const beforeBlack = min(least, middle).div(most.mul(4)).negate();
  const beforeWhite = max(most, middle).oneMinus().div(least.mul(4).sub(4));
  const allowed = max(beforeBlack, beforeWhite).toConst();
  const taken = max(allowed.r, allowed.g, allowed.b).clamp(-MOST, 0).mul(2 ** -softer);

  const bright = (colour: Node<'vec3'>): Node<'float'> => dot(colour, BRIGHT).toConst();
  const own = bright(middle);
  const beside = [up, left, right, down].map(bright);
  const brightest = beside.reduce((one, other) => max(one, other), own);
  const darkest = beside.reduce((one, other) => min(one, other), own);
  const sticksOut = beside.reduce<Node<'float'>>((sum, each) => sum.add(each), float(0)).div(4).sub(own).abs();
  const isNoise = sticksOut.div(brightest.sub(darkest).max(2 ** -16)).saturate();

  const share = taken.mul(isNoise.mul(-0.5).add(1)).toConst();
  return up.add(left).add(right).add(down).mul(share).add(middle).div(share.mul(4).add(1));
})();
