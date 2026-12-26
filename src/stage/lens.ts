import type { Node, RTTNode, TextureNode } from 'three/webgpu';
import { Fn, If, Loop, convertToTexture, float, max, min, mix, rtt, smoothstep, step, textureSize, uv, vec2, vec4 } from 'three/tsl';

/** How wide a point far behind the men is on the picture, for each metre and over the difference in one over the distance: the lens is this open. A share of the picture's height. */
const OPENING = 0.008;
/** A point this wide still counts as sharp, and none gets wider than the second, as shares of the picture's height. */
const SHARP = 0.0005;
const WIDEST = 0.0026;
const TAPS = 18;
/** The angle that keeps turning points apart, so that they fill a disc evenly. */
const GOLDEN = 2.39996;

/** Lets what is far behind go a little soft, as a lens does that is set to `distance` metres. Whatever is nearer than that stays sharp, and never spills over its edges. `awayAt` says how far off things are at a spot of the picture. */
export function focusOn(picture: Node<'vec4'>, awayAt: (at: Node<'vec2'>) => Node<'float'>, distance: Node<'float'>): Node<'vec4'> {
  const sharp = convertToTexture(picture);
  /** How wide a point at that spot of the picture comes out. */
  const widthAt = (at: Node<'vec2'>): Node<'float'> => float(1).div(distance).sub(float(1).div(awayAt(at))).mul(OPENING).sub(SHARP).clamp(0, WIDEST);
  return Fn(() => {
    const middle = sharp.sample(uv()).toVar();
    const width = widthAt(uv()).toVar();
    If(width.greaterThan(SHARP / 2), () => {
      const size = vec2(textureSize(sharp, 0));
      const total = vec4(middle.rgb, 1).toVar();
      Loop(TAPS, ({ i }: { i: Node<'int'> }) => {
        const share = float(i).add(0.7).div(TAPS).sqrt();
        const turn = float(i).mul(GOLDEN);
        const at = uv().add(vec2(turn.cos().mul(size.y).div(size.x), turn.sin()).mul(share).mul(width));
        // Light from something sharp stays where it is.
        const counts = step(share.mul(width).mul(0.6), widthAt(at));
        total.addAssign(vec4(sharp.sample(at).rgb, 1).mul(counts));
      });
      middle.rgb.assign(total.rgb.div(total.a));
    });
    return middle;
  })();
}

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

/** A picture through a film camera's lens, and the passes that make it. They needn't be drawn while the lens is closed. */
interface Filmed {
  picture: Node<'vec4'>;
  passes: readonly RTTNode[];
}

/**
 * What a film camera sees whose lens is open `aperture` metres wide and set to `distance`: only what is that far off is sharp. A point nearer or further
 * off spreads to a disc, and what is near spreads over what is behind it. `awayAt` says how far off things are at a spot of the picture, and `lens` how
 * much of its height something takes up that is as high as it is far off.
 */
export function filmed(picture: Node<'vec4'>, awayAt: (at: Node<'vec2'>) => Node<'float'>, lens: Node<'float'>, distance: Node<'float'>, aperture: Node<'float'>): Filmed {
  const sharp = convertToTexture(picture);
  const nearnessAt = (at: Node<'vec2'>): Node<'float'> => float(1).div(awayAt(at)).clamp(NEARNESS.least, NEARNESS.most);
  /** How far from its middle a point that near spreads. */
  const spreadOf = (nearness: Node<'float'>): Node<'float'> => float(1).div(distance).sub(nearness).abs().mul(aperture).mul(lens).mul(0.5).min(LETS_GO.most);
  // Each colour with how near it is, so that one look tells both.
  const seen = rtt(vec4(sharp.sample(uv()).rgb, nearnessAt(uv())), null, null, { resolutionScale: LET_GO_SCALE });
  const spread = rtt(letGo(seen, spreadOf), null, null, { resolutionScale: LET_GO_SCALE });
  const through = Fn(() => {
    const colour = sharp.sample(uv()).toVar();
    If(aperture.greaterThan(0), () => {
      const pixel = vec2(1).div(vec2(textureSize(spread, 0))).toVar();
      // The points it was spread into run into each other between here and there.
      const soft = vec4(0).toVar();
      for (const [x, y] of ROUND_IT) soft.addAssign(spread.sample(uv().add(pixel.mul(vec2(x, y)))).div(ROUND_IT.length));
      // Up to one pixel wide it counts as sharp, and what it was spread into shows only what lies behind it.
      const own = smoothstep(pixel.y, pixel.y.mul(2), spreadOf(nearnessAt(uv())));
      colour.rgb.assign(mix(colour.rgb, soft.rgb, max(own, soft.a)));
    });
    return colour;
  })();
  return { picture: through, passes: [seen, spread] };
}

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
      const isNearer = there.a.greaterThan(middle.a.mul(1.03)).toVar();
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
