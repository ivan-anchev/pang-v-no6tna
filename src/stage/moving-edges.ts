import type { Node, TextureNode } from 'three/webgpu';
import { Fn, If, convertToTexture, float, mix, smoothstep, textureSize, uv, vec2 } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';

/** How many pixels something moves between two pictures before its edges need this, and from where on they get all of it. */
const FAST = { from: 0.5, all: 2.5 };
/** How far round a pixel something can move for it to lie on that thing's edge, in pixels. */
const ROUND = 1.5;

/**
 * Smooths the edges of what moves fast within the one picture. The pictures before can't: nothing in them was where it is
 * now, so its edges would show as stairs. What keeps still is left as sharp as it is. `picture` has colours ready for the screen.
 */
export function smoothMovingEdges(picture: Node<'vec4'>, movement: TextureNode<'vec4'>): Node<'vec4'> {
  const taken = convertToTexture(picture);
  return Fn(() => {
    const size = vec2(textureSize(movement, 0));
    const fastest = float(0).toVar();
    // What it uncovers behind it stands still itself, so its neighbours are asked too.
    for (const [x, y] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const there = movement.sample(uv().add(vec2(x, y).mul(ROUND).div(size)));
      fastest.assign(fastest.max(there.xy.mul(size).mul(0.5).length()));
    }
    const colour = taken.sample(uv()).toVar();
    If(fastest.greaterThan(FAST.from), () => {
      colour.assign(mix(colour, fxaa(taken) as unknown as Node<'vec4'>, smoothstep(FAST.from, FAST.all, fastest)));
    });
    return colour;
  })();
}
