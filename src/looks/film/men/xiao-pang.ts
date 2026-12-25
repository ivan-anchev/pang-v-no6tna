import { exp, max, normalLocal, smoothstep as fade } from 'three/tsl';
import type { HeadDesign } from '../head/design';
import type { HairPaint } from '../hair/material';
import { isBrow, isUpperLash } from '../head/places';
import type { Part } from '../part';

const BROWN: HairPaint = { lighter: 0.42, richer: 0.85, deep: 0.6, sheen: 0xa88a70, shine: 0.05, strands: 6, cut: 0.02, shade: 0.75 };
const BEARD: HairPaint = { ...BROWN, lighter: 0.75, richer: 0.8, deep: 1, shine: 0.02, strands: 1.5, cut: 0, shade: 1 };
const BROW: HairPaint = { ...BEARD, lighter: 0.55 };
const LASH: HairPaint = { ...BEARD, lighter: 0.2 };

/** Long and full-cheeked, with a straight nose, grey-green eyes under heavy brows, and a short beard that greys at the chin. */
const HEAD: HeadDesign = {
  skin: { skin: 0xb58978, richer: 0.85, shade: 0.5 },
  smoothed: 6,
  pushes: [
    // A tip that hangs a little.
    { at: [0, -3.5, 12.2], reach: [1.1, 0.9, 1.4], by: [0, -0.18, 0.05] },
    // Heavy brows, close over his eyes.
    { at: [3, 1.9, 9.3], reach: [2.6, 1.1, 2], by: [0, -0.2, 0.06] },
    { at: [3.7, 2, 8.9], reach: [0.9, 0.8, 1.6], by: [0, -0.14, 0] },
    // The smile he has on every photo: the corners of his mouth and his cheeks lift, and his lower lids with them.
    { at: [2.3, -6.6, 10], reach: [1.1, 0.8, 2.2], by: [0.36, 0.56, -0.15] },
    { at: [4.1, -3.9, 8.6], reach: [1.7, 1.5, 2.2], by: [0.1, 0.36, 0.32] },
    { at: [3.1, -0.9, 9], reach: [1.6, 0.5, 1.4], by: [0, 0.16, 0.03] },
  ],
  eyes: { size: 1.05, open: 0.1, iris: 0x555856, rim: 0x232624, irisSize: 0.45, pupilSize: 0.19 },
  hair: [
    { from: 'scalp', astray: 0.6, rows: 20, even: 0.5, paint: BROWN, sizes: [
      { apart: 0.36, width: 0.8, thickness: 0.12, lift: 0.01, long: 1 },
      { apart: 0.42, width: 0.42, thickness: 0.1, lift: 0.05, long: 1 },
      { apart: 0.7, width: 0.14, thickness: 0.05, lift: 0.07, long: 1 },
    ] },
    { from: 'loose', astray: 0.35, longest: 2.5, rows: 8, even: 0.5, paint: BROWN, sizes: [{ apart: 0.34, width: 0.09, thickness: 0.04, lift: 0.01, long: 1 }] },
    { from: 'bun', rows: 14, even: 0.5, paint: BROWN, sizes: [{ apart: 0.34, width: 0.62, thickness: 0.16, lift: 0.02, long: 1 }, { apart: 0.5, width: 0.28, thickness: 0.1, lift: 0.08, long: 1 }] },
    { from: 'beard', rows: 5, even: 0.55, paint: BEARD, onFace: 0.25, sizes: [{ apart: 0.1, width: 0.075, thickness: 0.018, lift: 0.01, long: 0.85 }] },
    { from: 'brows', where: isBrow, rows: 5, even: 0.7, paint: BROW, onFace: 0.1, sizes: [{ apart: 0.06, width: 0.075, thickness: 0.02, lift: 0.02, long: 1.05 }] },
    { from: 'brows', where: isUpperLash, rows: 4, even: 1, paint: LASH, onFace: 0, sizes: [{ apart: 0.05, width: 0.07, thickness: 0.03, lift: 0, long: 0.6 }] },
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
