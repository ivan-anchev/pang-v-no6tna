import type { Node, TextureNode } from 'three/webgpu';
import { floor, float, max, min, textureSize, vec2, vec4 } from 'three/tsl';

type Colour = Node<'vec4'>;
type Place = Node<'vec2'>;

/** The part of three.js's temporal smoothing that reads the picture before, which its types leave out. */
interface Smoothing {
  _historyTextureNode: TextureNode<'vec4'>;
}

/**
 * Has temporal smoothing read the picture before with a curve through sixteen pixels, and not a straight blend of four.
 * What moves lies between pixels, so it is blended anew in every picture: after ten of them a straight blend has washed the
 * weave out of moving cloth and the pores out of a face, while all that stands still round them is sharp.
 */
export function keepDetailInMotion(smoothing: unknown): void {
  const history = (smoothing as Smoothing)._historyTextureNode;
  const blend = history.sample.bind(history);
  history.sample = ((at: Place) => alongCurve(blend, at, vec2(textureSize(history, 0)))) as typeof history.sample;
}

/** A Catmull-Rom curve both ways, in five reads that each blend four pixels. The corners count for so little that they are left out. */
function alongCurve(blend: (at: Place) => Colour, at: Place, size: Place): Colour {
  const place = at.mul(size).toVar();
  const middle = floor(place.sub(0.5)).add(0.5).toVar();
  const f = place.sub(middle).toVar();
  const first = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5));
  const second = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1);
  const third = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5));
  const last = f.mul(f).mul(f.mul(0.5).sub(0.5));
  const between = second.add(third).toVar();
  const [before, on, after] = [middle.sub(1).div(size).toVar(), middle.add(third.div(between)).div(size).toVar(), middle.add(2).div(size).toVar()];
  const reads = [
    { at: on, weight: between.x.mul(between.y) },
    { at: vec2(before.x, on.y), weight: first.x.mul(between.y) },
    { at: vec2(after.x, on.y), weight: last.x.mul(between.y) },
    { at: vec2(on.x, before.y), weight: between.x.mul(first.y) },
    { at: vec2(on.x, after.y), weight: between.x.mul(last.y) },
  ].map(({ at: from, weight }) => ({ colour: blend(from).toVar(), weight }));
  const total = reads.reduce<Node<'float'>>((sum, { weight }) => sum.add(weight), float(0));
  const curved = reads.reduce<Colour>((sum, { colour, weight }) => sum.add(colour.mul(weight)), vec4(0)).div(total);
  // Beside a bright edge the curve swings past it: it is kept within what it was read from.
  const boundBy = (pick: typeof min) => reads.map(({ colour }): Colour => colour).reduce((so, colour) => pick(so, colour));
  return curved.clamp(boundBy(min), boundBy(max));
}
