import { NearestFilter } from 'three';
import type { Node, RTTNode, TextureNode } from 'three/webgpu';
import { Fn, If, Loop, float, luminance, max, min, mix, rtt, screenSize, smoothstep, step, textureSize, uv, vec2, vec4 } from 'three/tsl';
import { GOLDEN, spots } from './disc';
import { developedToGoBack } from './film';
import type { Strands } from './traces';

/** What a camera is focused on: how far off that is, and how wide its lens is open, both in metres. */
export interface Focus {
  distance: number;
  /** As a film camera has it, from 0.01 for two men and a square to 0.04 for a face. At 0 it films a fight, where all that matters is sharp. */
  aperture: number;
}

/** How wide anything gets that a film camera lets go, as a share of the picture's height, and into how many points it is spread. */
const LETS_GO = { most: 0.021, points: 72 };
/** Behind thick hair there may be nothing within that of what is behind it. Then it is taken for what there is further out, up to so many times as far, in so many points. Each counts so little that it only does then. */
const FURTHER = { reach: 3, points: 20, counts: 1e-4 };
/** What is out of focus is worked out at this share of the picture's size: there is nothing fine left in it. */
const LET_GO_SCALE = 0.5;
/** Where it is looked up again for the whole picture, in its own pixels round each spot. */
const ROUND_IT = [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]] as const;
/** The furthest and the nearest that is told apart, as one over how far off it is, in metres. */
const NEARNESS = { least: 1e-3, most: 20 };
/** How much nearer something has to be than what is behind it to count as in front, and how little it may spread against that to count as sharper. */
const IN_FRONT = { nearer: 1.03, sharper: 0.5 };
/** How far from the edge of something sharp a pixel may still have some of its colour, in pixels, in how many spots that is looked for, and how many round about have to have none of its hairs either. */
const TOUCHES = { reach: 2, spots: spots(12), hairs: spots(4) };
/** With more hair than this in it, a pixel says nothing about what is behind that. */
const CLEAN = 0.01;
/** Edges are laid back as smooth as if a pixel looked at as many spots, this far round its middle. */
const SMOOTHS = { reach: 0.9, spots: spots(12) };
/** Even black counts for so much, against 1 for white. */
const LEAST_LIGHT = 0.02;
/** Hairs that are a little out of focus are looked at in so many spots. */
const SOFTENS = spots(8);
/** Where anything is out of focus is noted at this share of the picture's size, each time for this far to every side, as a share of the picture's height, in so many rows and columns. That is further than a hair goes from one bend to the next. */
const NEARBY = { scale: 1 / 8, reach: 0.01, across: 8 };

/** How far off things are at a spot of the picture. */
type AwayAt = (at: Node<'vec2'>) => Node<'float'>;

/** What is where in a picture: how far off things are, and the hairs that are too fine for that to tell. */
interface Seen {
  awayAt: AwayAt;
  strands: Strands;
}

/** How a film camera is set: as in `Focus`, and how much of the picture's height something takes up that is as high as it is far off. */
interface Setting extends Record<keyof Focus, Node<'float'>> {
  lens: Node<'float'>;
}

/** A picture through a film camera's lens, as `developedToGoBack` has it, and the passes that make it. They needn't be drawn while the lens is closed. */
interface Filmed {
  picture: Node<'vec4'>;
  passes: readonly RTTNode[];
}

/**
 * What a film camera sees whose lens is open `aperture` metres wide and set to `distance`: only what is that far off is sharp. A point nearer or further
 * off spreads to a disc, and what is near spreads over what is behind it. What is behind something sharp is spread as if that weren't there, and then
 * its edges and its finest hairs are laid over it again. All of it mixes as it looks: as light, half a red roof and half the sky is violet, and dark hair leaves
 * nothing of the sky behind it but that.
 */
export function filmed(picture: Node<'vec4'>, { awayAt, strands }: Seen, setting: Setting): Filmed {
  const sharp = rtt(picture);
  const optics: Optics = { ...opticsOf(awayAt, setting), strands };
  const { spreadOf, nearnessAt } = optics;
  // Each colour as it looks, with how near it is, so that one look tells both. It is only looked at in whole pixels: halfway between a hair and the sky there is nothing.
  const seen = rtt(vec4(developedToGoBack(sharp.sample(uv())).rgb, nearnessUnlessTouched(optics)), null, null, { resolutionScale: LET_GO_SCALE, minFilter: NearestFilter, magFilter: NearestFilter });
  const spread = rtt(letGo(seen, spreadOf), null, null, { resolutionScale: LET_GO_SCALE });
  const through = Fn(() => {
    const colour = vec4(0).toVar();
    If(setting.aperture.greaterThan(0), () => {
      colour.assign(developedToGoBack(sharp.sample(uv())));
      const pixel = vec2(1).div(vec2(textureSize(spread, 0))).toVar();
      // The points it was spread into run into each other between here and there.
      const soft = vec4(0).toVar();
      for (const [x, y] of ROUND_IT) soft.addAssign(spread.sample(uv().add(pixel.mul(vec2(x, y)))).div(ROUND_IT.length));
      // Up to one pixel wide it counts as sharp, and what it was spread into shows only what lies behind it.
      const own = smoothstep(pixel.y, pixel.y.mul(2), spreadOf(nearnessAt(uv()))).toVar();
      const behind = vec4(soft.rgb, 1).toVar();
      If(own.greaterThan(0), () => {
        behind.assign(mix(behind, over(hairsHere(optics), over(edgeHere(optics, sharp), behind)), soft.a.oneMinus()));
      });
      colour.assign(mix(colour, behind, max(own, soft.a)));
    }).Else(() => { colour.assign(developedToGoBack(picture)); });
    return colour;
  })();
  return { picture: through, passes: [sharp, seen, spread] };
}

/** Where strands may have something out of focus behind them: 1 there and round about, else 0. Anywhere else nobody lays them over anything. */
export function nearBlur(awayAt: AwayAt, setting: Setting): RTTNode {
  const { nearnessAt, spreadOf } = opticsOf(awayAt, setting);
  return rtt(Fn(() => {
    const widest = float(0).toVar();
    const shape = vec2(screenSize.x.div(screenSize.y), 1);
    Loop(NEARBY.across ** 2, ({ i }: { i: Node<'int'> }) => {
      const spot = vec2(float(i.mod(NEARBY.across)), float(i.div(NEARBY.across))).div(NEARBY.across - 1).mul(2).sub(1);
      widest.assign(max(widest, spreadOf(nearnessAt(uv().add(spot.mul(NEARBY.reach).div(shape)).clamp(0, 1)))));
    });
    const pixel = float(NEARBY.scale / LET_GO_SCALE).div(screenSize.y);
    return vec4(step(pixel, widest));
  })(), null, null, { resolutionScale: NEARBY.scale });
}

/** What there is to know about a spot of the picture. */
interface Optics {
  /** How near what is in focus is. */
  inFocus: Node<'float'>;
  nearnessAt: (at: Node<'vec2'>) => Node<'float'>;
  /** How far from its middle a point that near spreads, as a share of the picture's height. */
  spreadOf: (nearness: Node<'float'>) => Node<'float'>;
  strands: Strands;
}

/** All of that but the strands. */
function opticsOf(awayAt: AwayAt, { lens, distance, aperture }: Setting): Omit<Optics, 'strands'> {
  const inFocus = float(1).div(distance);
  return {
    inFocus,
    nearnessAt: (at) => float(1).div(awayAt(at)).clamp(NEARNESS.least, NEARNESS.most),
    spreadOf: (nearness) => inFocus.sub(nearness).abs().mul(aperture).mul(lens).mul(0.5).min(LETS_GO.most),
  };
}

/** Tells whether something that near is in front of what this pixel shows, and a good deal sharper: 1 if so, else 0. */
function sharperThanHere({ nearnessAt, spreadOf }: Optics): (nearness: Node<'float'>) => Node<'float'> {
  const own = nearnessAt(uv()).toVar();
  const spreads = spreadOf(own).toVar();
  return (nearness) => step(own.mul(IN_FRONT.nearer), nearness).mul(step(spreadOf(nearness), spreads.mul(IN_FRONT.sharper)));
}

/** A spot so many pixels of the picture from the middle of this one. */
const aside = ({ strands }: Optics, [x, y]: readonly [number, number], pixels: number | Node<'float'>): Node<'vec2'> => uv().add(vec2(x, y).mul(pixels).div(vec2(textureSize(strands.light, 0))));

/** How near what this pixel shows is. Next to something sharper, whose colour may have got into it, it belongs to neither, and as if it were in focus it goes nowhere. */
function nearnessUnlessTouched(optics: Optics): Node<'float'> {
  return Fn(() => {
    const isSharper = sharperThanHere(optics);
    const touched = float(0).toVar();
    for (const spot of TOUCHES.spots) touched.addAssign(isSharper(optics.nearnessAt(aside(optics, spot, TOUCHES.reach)).toVar()));
    for (const spot of TOUCHES.hairs) {
      const hairs = optics.strands.nearnessAt(aside(optics, spot, 1)).toVar();
      touched.addAssign(isSharper(hairs.x.div(hairs.y.max(1e-4)).toVar()).mul(step(CLEAN, hairs.y)));
    }
    return touched.greaterThan(0).select(optics.inFocus, optics.nearnessAt(uv()));
  })();
}

/** What of this pixel belongs to something sharp that ends in it: its light, as strong as there is of it. */
function edgeHere(optics: Optics, sharp: TextureNode<'vec4'>): Node<'vec4'> {
  return Fn(() => {
    const isSharper = sharperThanHere(optics);
    const found = vec4(0).toVar();
    for (const spot of SMOOTHS.spots) {
      const at = aside(optics, spot, SMOOTHS.reach).toVar();
      found.addAssign(vec4(sharp.sample(at).rgb, 1).mul(isSharper(optics.nearnessAt(at).toVar())));
    }
    return found.div(SMOOTHS.spots.length);
  })();
}

/** A layer of light, as strong as there is of it, laid over something developed. */
function over(light: Node<'vec4'>, behind: Node<'vec4'>): Node<'vec4'> {
  const layer = light.toVar();
  return mix(behind, developedToGoBack(vec4(layer.rgb.div(layer.a.max(1e-4)), 1)), layer.a);
}

/** The hairs in this pixel. */
function hairsHere(optics: Optics): Node<'vec4'> {
  return Fn(() => {
    const isSharper = sharperThanHere(optics);
    const about = TOUCHES.hairs.map((spot) => optics.strands.nearnessAt(aside(optics, spot, TOUCHES.reach))).reduce<Node<'vec2'>>((sum, each) => sum.add(each), vec2(0)).toVar();
    const hairs = vec4(0).toVar();
    If(about.y.greaterThan(0), () => {
      const nearness = about.x.div(about.y).toVar();
      // Where they are sharp, all of these are the same spot.
      const spreads = optics.spreadOf(nearness).mul(float(textureSize(optics.strands.light, 0).y)).sub(1).max(0).toVar();
      for (const spot of SOFTENS) hairs.addAssign(optics.strands.light.sample(aside(optics, spot, spreads)).div(SOFTENS.length));
      hairs.mulAssign(isSharper(nearness));
    });
    return hairs;
  })();
}

/** How much a colour counts against others it is spread over. Bright ones have far more light in them than it looks, so a lamp keeps its shape in front of dark leaves. */
const shines = (colour: Node<'vec3'>): Node<'float'> => luminance(colour).add(LEAST_LIGHT);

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
    const total = vec4(middle.rgb, 1).mul(isSharp.select(1e-6, pixel.div(own.max(pixel)).pow(2))).mul(shines(middle.rgb)).toVar();
    Loop(LETS_GO.points, ({ i }: { i: Node<'int'> }) => {
      const from = float(i).add(0.5).div(LETS_GO.points).sqrt().mul(LETS_GO.most).toVar();
      const turn = float(i).mul(GOLDEN);
      const there = seen.sample(uv().add(vec2(turn.cos().mul(size.y).div(size.x), turn.sin()).mul(from))).toVar();
      const wide = spreadOf(there.a).toVar();
      const isNearer = there.a.greaterThan(middle.a.mul(IN_FRONT.nearer)).toVar();
      // What is behind this spot gets here no further than this spot itself is spread, or the edge of something half sharp would glow.
      const reach = isNearer.or(isSharp).select(wide, min(wide, own));
      const weight = smoothstep(from.sub(pixel), from.add(pixel), reach).mul(stands).div(wide.max(pixel).pow(2)).mul(step(pixel, wide)).toVar();
      total.addAssign(vec4(there.rgb, 1).mul(weight).mul(shines(there.rgb)));
      covered.addAssign(isNearer.select(weight, 0));
    });
    Loop(FURTHER.points, ({ i }: { i: Node<'int'> }) => {
      const from = float(i).add(0.5).div(FURTHER.points).sqrt().mul(LETS_GO.most * FURTHER.reach);
      const turn = float(i).mul(GOLDEN);
      const there = seen.sample(uv().add(vec2(turn.cos().mul(size.y).div(size.x), turn.sin()).mul(from))).toVar();
      total.addAssign(vec4(there.rgb, 1).mul(step(pixel, spreadOf(there.a))).mul(FURTHER.counts).mul(shines(there.rgb)));
    });
    middle.rgb.assign(total.rgb.div(total.a));
    return vec4(middle.rgb, covered.clamp(0, 1));
  })();
}
