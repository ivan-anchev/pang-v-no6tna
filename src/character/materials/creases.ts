import type { Texture } from 'three';
import type { Node } from 'three/webgpu';
import { cross, dFdx, dFdy, dot, float, normalize, sign, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl';
import type { Cut } from './cut';
import { CREASES } from './textures';

/** How a garment hangs at a point. */
export interface Hang {
  /** How deep in a fold it lies, in metres. */
  foldDepth: Node<'float'>;
  /** How steep its creases are, for cloth pushed together round him, down him, and along the two slants between those. */
  squeezed: Node<'vec4'>;
}

/** For cloth that lies as it was modelled. */
export const uncreased = (foldDepth: Node<'float'>): Hang => ({ foldDepth, squeezed: vec4(0) });

/** How deep in a fold cloth is out in the open, and how deep it is before it sees no more sky than the far side of the fold leaves it, in metres. */
const OPEN = -0.005;
const SHUT_IN = 0.013;

/** How much of the light from all round gets to cloth with folds: least at the bottom of one, all of it on top. */
export const lightBetweenFolds = (foldDepth: Node<'float'>): Node<'float'> => smoothstep(OPEN, SHUT_IN, foldDepth).mul(0.62).oneMinus();

const SLANT = Math.SQRT1_2;
/** The ways of `squeezed`, as steps round him and down him, and where on the relief each starts, so that no two look alike. */
const WAYS = [
  { round: 1, down: 0, from: [0, 0] },
  { round: 0, down: 1, from: [0.37, 0.61] },
  { round: SLANT, down: SLANT, from: [0.71, 0.23] },
  { round: SLANT, down: -SLANT, from: [0.13, 0.83] },
] as const;

/** What creases do to cloth, by the `relief` of them: how it `slope`s on the flat garment, and how deep between two of them a point lies, from 0 to about 1. */
export function creasing(relief: Texture, { squeezed }: Hang, { flat, across, down }: Cut) {
  const facing = normalize(cross(dFdx(flat), dFdy(flat)));
  const turned = facing.xz.abs().pow(vec2(4));
  const inFront = turned.y.div(turned.x.add(turned.y).max(1e-4)).toVar();
  // Always the same way round him, or slanting creases would cross over from one side of a panel to the other.
  const front = creasedOn(relief, squeezed, dot(flat, across).mul(sign(facing.z)), dot(flat, down));
  const side = creasedOn(relief, squeezed, flat.z.mul(sign(facing.x)).negate(), dot(flat, down));
  return {
    slope: across.mul(front.x.mul(sign(facing.z)).mul(inFront))
      .add(vec3(0, 0, -1).mul(side.x.mul(sign(facing.x)).mul(inFront.oneMinus())))
      .add(down.mul(front.y.mul(inFront).add(side.y.mul(inFront.oneMinus())))),
    depth: front.z.mul(inFront).add(side.z.mul(inFront.oneMinus())),
  };
}

/** The slope round him and down him, and the depth, at a place on a panel laid flat. */
function creasedOn(relief: Texture, squeezed: Node<'vec4'>, round: Node<'float'>, down: Node<'float'>): Node<'vec3'> {
  const steepness = [squeezed.x, squeezed.y, squeezed.z, squeezed.w];
  return WAYS.reduce<Node<'vec3'>>((sum, way, i) => {
    const pushed = round.mul(way.round).add(down.mul(way.down));
    const beside = down.mul(way.round).sub(round.mul(way.down));
    const seen = texture(relief, vec2(pushed, beside).div(CREASES.tile).add(vec2(...way.from)));
    const [rise, drift] = [seen.r.sub(0.5).mul(2 * CREASES.steepest), seen.g.sub(0.5).mul(2 * CREASES.steepest)];
    return sum.add(vec3(rise.mul(way.round).sub(drift.mul(way.down)), rise.mul(way.down).add(drift.mul(way.round)), float(0.6).sub(seen.b)).mul(steepness[i]!));
  }, vec3(0));
}
