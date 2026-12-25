import { float } from 'three/tsl';
import { lerp, smoothstep } from '../../../geometry/sdf';
import type { Growth } from '../hair/growth';
import type { HeadDesign } from '../head/design';
import type { HairPaint } from '../hair/material';
import { isBrow, isUpperLash } from '../head/places';
import type { Part } from '../part';

const BLACK: HairPaint = { lighter: 0.27, richer: 0.65, deep: 0.6, sheen: 0x8f8a94, shine: 0.05, strands: 6, cut: 0.02, shade: 0.75 };
const STUBBLE: HairPaint = { ...BLACK, lighter: 0.8, deep: 1, shine: 0.02, strands: 1.5, cut: 0, shade: 1 };
const LASH: HairPaint = { ...STUBBLE, lighter: 0.2 };

/** Denser than the rest: from the middle under his nose out and down to beyond the corners of his mouth. */
const MOUSTACHE: Growth = {
  hairs: 2600, long: 0.42, colour: 0x2b211d,
  cover: ([x, y, z]) => {
    const [aside, middle] = [Math.abs(x), -5.15 - 0.1 * x * x];
    return z < 5 ? 0 : smoothstep(0.62, 0.3, Math.abs(y - middle)) * smoothstep(3.7, 2.9, aside) * lerp(0.55, 1, smoothstep(0.1, 0.8, aside));
  },
  way: ([x]) => [Math.sign(x) * smoothstep(0, 1.2, Math.abs(x)) * 0.9, -1, 0],
};

/** Broad cheeks and a grin, dark narrow eyes under strong straight brows, stubble, and black hair swept back from a parting. */
const HEAD: HeadDesign = {
  skin: { skin: 0xa67b69, richer: 0.85, shade: 0.7 },
  smoothed: 6,
  pushes: [
    // Brows that come down to his nose.
    { at: [1.9, 1.9, 9.8], reach: [1.7, 1, 2], by: [0, -0.2, 0.05] },
    { at: [4.2, 2.1, 8.8], reach: [1.8, 1, 2], by: [0, -0.1, 0.04] },
    // A grin that lifts his cheeks.
    { at: [2.7, -6.5, 9.4], reach: [1.1, 0.9, 1.5], by: [0.32, 0.36, -0.05] },
    { at: [4.3, -3.6, 8.6], reach: [1.8, 1.5, 2.2], by: [0.12, 0.26, 0.26] },
  ],
  eyes: { size: 1.04, open: 0, iris: 0x4a2f20, rim: 0x180e0a, irisSize: 0.42, pupilSize: 0.17 },
  hair: [
    { from: 'scalp', astray: 0.7, rows: 18, even: 0.5, paint: BLACK, sizes: [
      { apart: 0.34, width: 0.8, thickness: 0.12, lift: 0.01, long: 1 },
      { apart: 0.42, width: 0.42, thickness: 0.11, lift: 0.06, long: 1 },
      { apart: 0.65, width: 0.14, thickness: 0.05, lift: 0.14, long: 1 },
    ] },
    { from: 'loose', astray: 0.9, rows: 10, even: 0.5, paint: BLACK, sizes: [{ apart: 0.2, width: 0.08, thickness: 0.04, lift: 0.01, long: 1 }] },
    { from: 'tail', rows: 30, even: 0.4, paint: BLACK, sizes: [{ apart: 0.1, width: 0.95, thickness: 0.26, lift: 0, long: 1 }, { apart: 0.17, width: 0.35, thickness: 0.14, lift: 0.08, long: 1 }] },
    { from: 'beard', rows: 4, even: 0.6, paint: STUBBLE, onFace: 0.4, sizes: [{ apart: 0.13, width: 0.05, thickness: 0.012, lift: 0.01, long: 1.05 }] },
    { from: MOUSTACHE, rows: 4, even: 0, paint: STUBBLE, onFace: 0.15, sizes: [{ apart: 0.1, width: 0.06, thickness: 0.015, lift: 0.01, long: 1 }] },
    { from: 'brows', where: isBrow, rows: 5, even: 0.7, paint: STUBBLE, onFace: 0.1, sizes: [{ apart: 0.06, width: 0.065, thickness: 0.02, lift: 0.02, long: 0.95 }] },
    { from: 'brows', where: isUpperLash, rows: 4, even: 1, paint: LASH, onFace: 0, sizes: [{ apart: 0.05, width: 0.06, thickness: 0.03, lift: 0, long: 0.5 }] },
  ],
  tie: { at: [0, -4, -9.26], way: [0.04, -1.27, -2.31], radius: 1.0, thickness: 0.32, colour: 0x141414 },
};

/** Long and light on his feet, in a loose T-shirt. */
export const NO6TNA: Part = {
  shape: { tall: 1.03, head: 1.27, hands: 1.18, calmFolds: 1 },
  head: HEAD,
  skin: HEAD.skin.skin,
  roomy: () => float(0.005),
};
