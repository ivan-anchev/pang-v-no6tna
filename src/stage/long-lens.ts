import type { Node, NodeBuilder } from 'three/webgpu';
import { Fn, If, Loop, convertToTexture, float, mix, step, textureSize, uv, vec2, vec4 } from 'three/tsl';
import { GOLDEN } from './disc';

/** How far from its middle a point behind the men spreads, for each metre and over the difference in one over the distance: the lens is this open. As a share of the picture's height, as are the others. */
const OPENING = 0.0287;
/** A point that spreads this far still counts as sharp, and none gets wider than the second. */
const SHARP = 0.0008;
const WIDEST = 0.003;
/** What is drawn this far off, in metres, is the backdrop or on it, whatever it shows. */
const BACKDROP = 400;
const TAPS = 16;

/**
 * Lets go of what is far behind, as a long lens does: everything up to `sharpUpTo` metres off is sharp, and from there on ever softer.
 * `soften` does it for solid things in a picture of them, and leaves whatever is nearer as it is, up to its edges. A backdrop that
 * knows better than the picture how far off everything in it is does it by itself, with `spreadIn`.
 */
export class LongLens {
  /** `lens` is how much of the picture's height something takes up that is as high as it is far off. */
  constructor(private readonly sharpUpTo: Node<'float'>, private readonly lens: Node<'float'>) {}

  /** `awayAt` says how far off things are at a spot of the picture. */
  soften(picture: Node<'vec4'>, awayAt: (at: Node<'vec2'>) => Node<'float'>): Node<'vec4'> {
    const sharp = convertToTexture(picture);
    /** How far what is there spreads, and whether it is the backdrop, which has done so already. */
    const at = (spot: Node<'vec2'>) => {
      const away = awayAt(spot).toVar();
      return { spread: this.spread(away), isBackdrop: step(BACKDROP, away) };
    };
    return Fn(() => {
      const middle = sharp.sample(uv()).toVar();
      const own = at(uv());
      const far = own.spread.toVar();
      If(far.greaterThan(SHARP / 4), () => {
        const size = vec2(textureSize(sharp, 0));
        const total = vec4(middle.rgb, 1).toVar();
        const solids = own.isBackdrop.oneMinus().toVar();
        Loop(TAPS, ({ i }: { i: Node<'int'> }) => {
          const share = float(i).add(0.7).div(TAPS).sqrt();
          const turn = float(i).mul(GOLDEN);
          const spot = uv().add(vec2(turn.cos().mul(size.y).div(size.x), turn.sin()).mul(share).mul(far)).toVar();
          const there = at(spot);
          // Light from something sharp stays where it is.
          const counts = step(share.mul(far).mul(0.6), there.spread).toVar();
          total.addAssign(vec4(sharp.sample(spot).rgb, 1).mul(counts));
          solids.addAssign(counts.mul(there.isBackdrop.oneMinus()));
        });
        // Next to something sharp a pixel has some of its colour, which is what makes the edge of that smooth.
        const besideSharp = total.a.sub(1).div(TAPS).oneMinus().mul(2).min(1);
        // Where there is nothing but backdrop it is soft enough already.
        middle.rgb.assign(mix(middle.rgb, total.rgb.div(total.a), besideSharp.oneMinus().mul(solids.min(1))));
      });
      return middle;
    })();
  }

  /** What a pass has to tell the materials in it for `spreadIn`. */
  get told(): Told {
    return { spreadOf: (away) => this.spread(away).div(this.lens) };
  }

  private spread(away: Node<'float'>): Node<'float'> {
    return float(1).div(this.sharpUpTo).sub(float(1).div(away)).mul(OPENING).sub(SHARP).clamp(0, WIDEST);
  }
}

interface Told {
  spreadOf: (away: Node<'float'>) => Node<'float'>;
}

/** How far a point spreads that is `away` metres off, in radians. Nothing does in a pass that isn't filmed through a long lens. */
export const spreadIn = ({ context }: NodeBuilder, away: Node<'float'>): Node<'float'> => (context as Partial<Told>).spreadOf?.(away) ?? float(0);
