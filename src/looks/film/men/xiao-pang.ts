import { exp, max, normalLocal, smoothstep as fade } from 'three/tsl';
import { lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import type { HeadDesign } from '../head/design';
import type { HairPaint } from '../hair/material';
import { browCover, upperLashCover } from '../head/places';
import type { Part } from '../part';

const BROWN: HairPaint = { lighter: 0.5, richer: 0.9, deep: 0.8, sheen: 0xa88a70, shine: 0.03, strands: 6, cut: 0.012, shade: 0.8 };
const BEARD: HairPaint = { ...BROWN, lighter: 0.6, richer: 0.65, deep: 1, shine: 0, strands: 1.5, cut: 0, shade: 1 };
const BROW: HairPaint = { ...BEARD, lighter: 0.9 };
const LASH: HairPaint = { ...BEARD, lighter: 0.2 };

/** Full on his jaw, his chin and over his lip, and thin up on his cheeks. */
const beardCover = ([x, y, z]: Vec3): number => lerp(1, smoothstep(-2.5, -6.5, y), smoothstep(3, 4.5, Math.abs(x)) * smoothstep(3, 5, z));
const chinGrey = ([x, y]: Vec3): number => 0.05 + 0.3 * smoothstep(-8, -9.5, y) * smoothstep(3.5, 1.5, Math.abs(x));

/** Long and full-cheeked, with a straight nose, grey-green eyes under heavy brows, and a short beard that greys at the chin. */
const HEAD: HeadDesign = {
  skin: { skin: 0x9c6c60, richer: 0.85, lips: 0x8f5a54, shade: 0.5 },
  smoothed: 6,
  pushes: [
    // A tip that hangs a little.
    { at: [0, -3.5, 12.2], reach: [1.1, 0.9, 1.4], by: [0, -0.18, 0.05] },
    // The smile he has on every photo: the corners of his mouth go out, up and back, and push his cheeks up under his eyes.
    { at: [2.3, -6.6, 10], reach: [1.3, 0.8, 2.2], by: [0.55, 0.68, -0.25] },
    { at: [3.9, -3.7, 9], reach: [1.6, 1.4, 2.2], by: [0.12, 0.42, 0.42] },
    { at: [3.1, -0.9, 9], reach: [1.6, 0.5, 1.4], by: [0, 0.14, 0.12] },
    // Lips that are drawn wide are thin.
    { at: [0, -7.5, 10.8], reach: [2, 0.5, 1.6], by: [0, 0.16, -0.14] },
  ],
  eyes: { size: 1.05, open: 0.1, iris: 0x555856, rim: 0x232624, irisSize: 0.45, pupilSize: 0.19 },
  hair: [
    { from: 'scalp', on: 'skull', astray: 0.6, rows: 20, even: 0.6, soft: 0.65, fade: 0.9, paint: BROWN, sizes: [
      { apart: 0.4, width: 0.9, thickness: 0.07, lift: 0.01, long: 1 },
      { apart: 0.34, width: 0.3, thickness: 0.05, lift: 0.04, long: 1 },
      { apart: 0.3, width: 0.07, thickness: 0.03, lift: 0.07, long: 1 },
    ] },
    // His hairline, and where it thins out at the temples.
    { from: 'loose', on: 'skull', astray: 0.3, longest: 3, rows: 7, even: 0.6, soft: 0.8, fade: 0.8, paint: BROWN, sizes: [{ apart: 0.09, width: 0.045, thickness: 0.02, lift: 0.01, long: 1 }] },
    { from: 'bun', on: 'nothing', rows: 14, even: 0.6, soft: 0.5, paint: BROWN, sizes: [{ apart: 0.34, width: 0.62, thickness: 0.12, lift: 0.02, long: 1 }, { apart: 0.4, width: 0.16, thickness: 0.05, lift: 0.06, long: 1 }] },
    { from: 'beard', on: 'face', rows: 4, even: 0.6, soft: 0.85, fade: 0.7, cover: beardCover, grey: chinGrey, paint: BEARD, sizes: [{ apart: 0.085, width: 0.05, thickness: 0.015, lift: 0, long: 0.65 }] },
    { from: 'brows', on: 'face', cover: browCover, rows: 5, even: 0.7, soft: 0.85, fade: 0.6, paint: BROW, sizes: [{ apart: 0.07, width: 0.045, thickness: 0.015, lift: 0, long: 0.9 }] },
    { from: 'brows', on: 'face', cover: upperLashCover, rows: 4, even: 1, soft: 0.5, paint: LASH, sizes: [{ apart: 0.05, width: 0.06, thickness: 0.03, lift: 0, long: 0.6 }] },
  ],
};

/** Round and heavy, low to the ground, in a thick purple-brown tracksuit. */
export const XIAO_PANG: Part = {
  shape: { tall: 0.975, head: 1.32, hands: 1.22, calmFolds: 1 },
  head: HEAD,
  skin: HEAD.skin.skin,
  cloth: 0x5e4d54,
  roomy: (flat) => {
    const belly = exp(flat.y.sub(1.12).div(0.16).pow(2).negate()).mul(fade(0.34, 0.24, flat.x.abs()));
    return belly.mul(max(normalLocal.z, 0).mul(0.034).add(0.006)).add(0.008);
  },
};
