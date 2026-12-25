import type { Node, TextureNode } from 'three/webgpu';
import { Fn, If, Loop, cameraFar, cameraNear, convertToTexture, deltaTime, float, max, min, mix, perspectiveDepthToViewZ, step, textureSize, uv, vec2, vec3, vec4 } from 'three/tsl';

/** How wide a point far behind the men is on the picture, for each metre and over the difference in one over the distance: the lens is this open. A share of the picture's height. */
const OPENING = 0.02;
/** A point this wide still counts as sharp, and none gets wider than the second, as shares of the picture's height. */
const SHARP = 0.0005;
const WIDEST = 0.0026;
const TAPS = 18;
/** The angle that keeps turning points apart, so that they fill a disc evenly. */
const GOLDEN = 2.39996;

/** Lets what is far behind go a little soft, as a lens does that is set to `distance` metres. Whatever is nearer than that stays sharp, and never spills over its edges. */
export function focusOn(picture: Node<'vec4'>, depth: TextureNode, distance: Node<'float'>): Node<'vec4'> {
  const sharp = convertToTexture(picture);
  /** How wide a point at that spot of the picture comes out. */
  const widthAt = (at: Node<'vec2'>): Node<'float'> => {
    const away = perspectiveDepthToViewZ(depth.sample(at).r, cameraNear, cameraFar).negate();
    return float(1).div(distance).sub(float(1).div(away)).mul(OPENING).sub(SHARP).clamp(0, WIDEST);
  };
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

/** How long the shutter is open in seconds, and at most as a share of the time between two pictures. */
const SHUTTER = { open: 1 / 125, most: 0.5 };
const STEPS = 11;
/** What moves less than this many pixels while it is open is as good as still. */
const STILL = 1.2;
/** How far round a pixel something fast is looked for, as shares of how far it can smear. */
const LOOKED_FOR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const FURTHEST_SMEAR = 14;

/** Smears what moves while the shutter is open, fists and feet above all. */
export function smear(picture: Node<'vec4'>, movement: TextureNode<'vec4'>): Node<'vec4'> {
  const still = convertToTexture(picture);
  return Fn(() => {
    const size = vec2(textureSize(still, 0));
    // Slow pictures lie further apart, but none is exposed for longer.
    const open = min(float(SHUTTER.open).div(deltaTime.max(1e-3)), SHUTTER.most).toVar();
    /** How many pixels whatever is there moves while the shutter is open. */
    const pathAt = (at: Node<'vec2'>): Node<'vec2'> => movement.sample(at).xy.mul(vec2(0.5, -0.5)).mul(open).mul(size);
    const own = pathAt(uv()).toVar();
    const path = own.toVar();
    for (const [x, y] of LOOKED_FOR) {
      const there = pathAt(uv().add(vec2(x, y).mul(FURTHEST_SMEAR / 2).div(size))).toVar();
      If(there.length().greaterThan(path.length()), () => {
        path.assign(there);
      });
    }
    const colour = still.sample(uv()).toVar();
    If(path.length().greaterThan(STILL), () => {
      const long = min(path.length(), FURTHEST_SMEAR * 2);
      path.assign(path.normalize().mul(long));
      const total = vec3(0).toVar();
      Loop(STEPS, ({ i }: { i: Node<'int'> }) => {
        const share = float(i).add(0.5).div(STEPS).sub(0.5);
        const at = uv().add(path.mul(share).div(size));
        // It passes over this pixel if it moves far enough to get here, or if this one is what moves. For as long as nothing does, one sees what is here.
        const reaches = max(pathAt(at).length(), own.length());
        const passes = step(share.abs().mul(long).mul(0.8), reaches.mul(0.5).add(0.3));
        total.addAssign(mix(colour.rgb, still.sample(at).rgb, passes));
      });
      colour.rgb.assign(total.div(STEPS));
    });
    return colour;
  })();
}
