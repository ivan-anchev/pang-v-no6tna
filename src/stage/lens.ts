import { NearestFilter } from 'three';
import type { Node, RTTNode, TextureNode } from 'three/webgpu';
import { Fn, If, Loop, float, max, min, mix, rtt, smoothstep, step, textureSize, uv, vec2, vec4 } from 'three/tsl';
import { GOLDEN, spots } from './disc';

/** What a camera is focused on: how far off that is, and how wide its lens is open, both in metres. */
export interface Focus {
  distance: number;
  /** As a film camera has it, from 0.01 for two men and a square to 0.04 for a face. At 0 it films a fight, where all that matters is sharp. */
  aperture: number;
}

/** How wide anything gets that a film camera lets go, as a share of the picture's height, and into how many points it is spread. */
const LETS_GO = { most: 0.021, points: 72 };
/** What is out of focus is worked out at this share of the picture's size: there is nothing fine left in it. */
const LET_GO_SCALE = 0.5;
/** Where it is looked up again for the whole picture, in its own pixels round each spot. */
const ROUND_IT = [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]] as const;
/** The furthest and the nearest that is told apart, as one over how far off it is, in metres. */
const NEARNESS = { least: 1e-3, most: 20 };
/** How much nearer something has to be than what is behind it to count as in front, and how little it may spread against that to count as sharper. */
const IN_FRONT = { nearer: 1.03, sharper: 0.5 };
/**
 * Beside the edge of something sharp a pixel has some of its colour. How far from it that is looked for, in pixels and in how many spots, how many times
 * what is found there counts, and how many times a hair does that is only part of a pixel wide.
 */
const BESIDE = { reach: 3, spots: spots(12), counts: 5, strands: 8 };
/** With this much of something sharp in it, a pixel says nothing about what is behind that. */
const TOUCHED = 0.02;

/** What is where in a picture: how far off things are at a spot of it, and the hairs that are too fine for that to tell, as a `StrandsPass` has them. */
interface Seen {
  awayAt: (at: Node<'vec2'>) => Node<'float'>;
  strands: TextureNode<'vec4'>;
}

/** How a film camera is set: as in `Focus`, and how much of the picture's height something takes up that is as high as it is far off. */
interface Setting extends Record<keyof Focus, Node<'float'>> {
  lens: Node<'float'>;
}

/** A picture through a film camera's lens, and the passes that make it. They needn't be drawn while the lens is closed. */
interface Filmed {
  picture: Node<'vec4'>;
  passes: readonly RTTNode[];
}

/**
 * What a film camera sees whose lens is open `aperture` metres wide and set to `distance`: only what is that far off is sharp. A point nearer or further
 * off spreads to a disc, and what is near spreads over what is behind it. What is sharp keeps its edges and its finest hairs, and gives none of its
 * colour to what is soft behind it.
 */
export function filmed(picture: Node<'vec4'>, { awayAt, strands }: Seen, { lens, distance, aperture }: Setting): Filmed {
  const sharp = rtt(picture);
  const nearnessAt = (at: Node<'vec2'>): Node<'float'> => float(1).div(awayAt(at)).clamp(NEARNESS.least, NEARNESS.most);
  /** How far from its middle a point that near spreads. */
  const spreadOf = (nearness: Node<'float'>): Node<'float'> => float(1).div(distance).sub(nearness).abs().mul(aperture).mul(lens).mul(0.5).min(LETS_GO.most);
  const inFront = rtt(sharperInFront(nearnessAt, strands, spreadOf));
  // Each colour with how near it is, so that one look tells both. It is only looked at in whole pixels: halfway between a hair and the sky there is nothing.
  const seen = rtt(vec4(sharp.sample(uv()).rgb, nearestIn(inFront.sample(uv()), nearnessAt(uv()))), null, null, { resolutionScale: LET_GO_SCALE, minFilter: NearestFilter, magFilter: NearestFilter });
  const spread = rtt(letGo(seen, spreadOf), null, null, { resolutionScale: LET_GO_SCALE });
  const through = Fn(() => {
    const colour = vec4(0).toVar();
    If(aperture.greaterThan(0), () => {
      colour.assign(sharp.sample(uv()));
      const pixel = vec2(1).div(vec2(textureSize(spread, 0))).toVar();
      // The points it was spread into run into each other between here and there.
      const soft = vec4(0).toVar();
      for (const [x, y] of ROUND_IT) soft.addAssign(spread.sample(uv().add(pixel.mul(vec2(x, y)))).div(ROUND_IT.length));
      // Up to one pixel wide it counts as sharp, and what it was spread into shows only what lies behind it.
      const softness = (nearness: Node<'float'>) => smoothstep(pixel.y, pixel.y.mul(2), spreadOf(nearness));
      const front = inFront.sample(uv()).toVar();
      const own = mix(softness(nearnessAt(uv())), softness(nearestIn(front, nearnessAt(uv()))), front.a);
      colour.rgb.assign(mix(colour.rgb, soft.rgb, max(own, soft.a)));
    }).Else(() => { colour.assign(picture); });
    return colour;
  })();
  return { picture: through, passes: [sharp, inFront, seen, spread] };
}

/** How much of each pixel belongs to something in front of what is there that is a good deal sharper, in alpha, and in red how near that is, times as much. */
function sharperInFront(nearnessAt: (at: Node<'vec2'>) => Node<'float'>, strands: TextureNode<'vec4'>, spreadOf: (nearness: Node<'float'>) => Node<'float'>): Node<'vec4'> {
  return Fn(() => {
    const own = nearnessAt(uv()).toVar();
    const spreads = spreadOf(own).toVar();
    const pixel = vec2(1).div(vec2(textureSize(strands, 0))).toVar();
    const found = vec2(0).toVar();
    const find = (nearness: Node<'float'>, share: Node<'float'>) => {
      const counts = step(own.mul(IN_FRONT.nearer), nearness).mul(step(spreadOf(nearness), spreads.mul(IN_FRONT.sharper))).mul(share);
      found.addAssign(vec2(nearness, 1).mul(counts));
    };
    for (const [x, y] of BESIDE.spots) find(nearnessAt(uv().add(pixel.mul(vec2(x, y)).mul(BESIDE.reach))).toVar(), float(BESIDE.counts / BESIDE.spots.length));
    const hairs = strands.sample(uv()).toVar();
    find(hairs.r.div(hairs.a.max(1e-4)).toVar(), hairs.a.mul(BESIDE.strands).min(1));
    const share = found.y.max(1e-4);
    return vec4(found.x.div(share), 0, 0, 1).mul(found.y.min(1));
  })();
}

/** How near what a pixel shows is, going by what is `inFront` of it as `sharperInFront` has it, or else by how near the rest of it is. */
const nearestIn = (inFront: Node<'vec4'>, rest: Node<'float'>): Node<'float'> => inFront.a.greaterThan(TOUCHED).select(inFront.r.div(inFront.a.max(1e-4)), rest);

/** Everything out of focus, spread as wide as it gets, as if what is sharp weren't there. With it, how much of what is sharp there lies behind something near. */
function letGo(seen: TextureNode<'vec4'>, spreadOf: (nearness: Node<'float'>) => Node<'float'>): Node<'vec4'> {
  return Fn(() => {
    const middle = seen.sample(uv()).toVar();
    const covered = float(0).toVar();
    const size = vec2(textureSize(seen, 0));
    const pixel = float(1).div(size.y).toVar();
    const own = spreadOf(middle.a).toVar();
    const isSharp = own.lessThan(pixel).toVar();
    /** What each point that is looked at stands for, against one pixel. */
    const stands = float(LETS_GO.most).pow(2).div(LETS_GO.points);
    const total = vec4(middle.rgb, 1).mul(isSharp.select(0.001, pixel.div(own.max(pixel)).pow(2))).toVar();
    Loop(LETS_GO.points, ({ i }: { i: Node<'int'> }) => {
      const from = float(i).add(0.5).div(LETS_GO.points).sqrt().mul(LETS_GO.most).toVar();
      const turn = float(i).mul(GOLDEN);
      const there = seen.sample(uv().add(vec2(turn.cos().mul(size.y).div(size.x), turn.sin()).mul(from))).toVar();
      const wide = spreadOf(there.a).toVar();
      const isNearer = there.a.greaterThan(middle.a.mul(IN_FRONT.nearer)).toVar();
      // What is behind this spot gets here no further than this spot itself is spread, or the edge of something half sharp would glow.
      const reach = isNearer.or(isSharp).select(wide, min(wide, own));
      const weight = smoothstep(from.sub(pixel), from.add(pixel), reach).mul(stands).div(wide.max(pixel).pow(2)).mul(step(pixel, wide)).toVar();
      total.addAssign(vec4(there.rgb, 1).mul(weight));
      covered.addAssign(isNearer.select(weight, 0));
    });
    middle.rgb.assign(total.rgb.div(total.a));
    return vec4(middle.rgb, covered.clamp(0, 1));
  })();
}
