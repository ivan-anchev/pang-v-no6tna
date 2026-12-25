import { Vector3 } from 'three';
import { exp, max, normalLocal, smoothstep as fade } from 'three/tsl';
import { smoothstep, type Vec3 } from '../../../geometry/sdf';
import type { HeadDesign } from '../head/design';
import { alongStroke, arch, atNape, browTufts, hangingTufts, moustacheTufts } from '../head/shapes';
import type { HairPaint } from '../hair/material';
import { modelBand, modelBun } from '../hair/tied';
import type { Part } from '../part';

const BROWN: HairPaint = { colour: 0x553826, deep: 0x23150e, sheen: 0xc99a70, shine: 0.1, strands: 5, cut: 0.05 };
const BEARD: HairPaint = { ...BROWN, colour: 0x583a28, deep: 0x2f1d14, shine: 0.05, strands: 4, cut: 0.05 };

const TIE: Vec3 = [0, 0.2, -9.4];
const BACKWARDS: Vec3 = [0, 0.12, -1];

/** Broad and soft, with a high forehead, heavy lids and a full brown beard. */
const HEAD: HeadDesign = {
  skin: { skin: 0xdb9f80, flush: 0xc9614c, lips: 0xbd7160, shade: 0x8a5a44 },
  flush: [
    { at: [4.6, -2.6, 8.2], reach: [2.4, 1.7, 3], share: 0.62 },
    { at: [0, -2.6, 12], reach: [1.6, 1.4, 2], share: 0.55 },
    { at: [8.6, 0, -1.5], reach: [1.4, 4, 3], share: 0.8 },
  ],
  smoothed: 26,
  pushes: [
    { at: [3.08, 0, 7.35], reach: 2.6, firm: true, grow: 0.32 },
    { at: [3.08, -0.75, 9], reach: [1.6, 0.5, 1.2], by: [0, 0.2, 0] },
    // His cheeks are full and his jaw is wide.
    { at: [5.2, -4.4, 6.6], reach: [2.6, 2.6, 3.4], by: [0.45, 0, 0.35] },
    { at: [6, -8.5, 3.5], reach: [3, 3, 4], by: [0.6, 0, 0] },
    // The corners of a warm smile.
    { at: [2.5, -6.6, 9.6], reach: [1.1, 1, 1.4], by: [0.15, 0.32, 0] },
    { at: [0, -2.9, 12], reach: [1.5, 1.3, 1.6], by: [0, 0, 0.12], grow: [0.16, 0.12, 0] },
  ],
  eyes: { size: 1.3, open: 0.4, iris: 0x8a6a3c, rim: 0x2a2015, irisSize: 0.52, pupilSize: 0.23, lashes: { out: 0.34, thickness: 0.2 }, lash: 0x1d120d },
  furs: [
    {
      grows: { asHisBeard: 14 }, edge: [0.28, 0.85], furrows: 0.4, shade: 0.85, paint: BEARD,
      depth: ([, y, z]) => 0.4 + 0.55 * smoothstep(-7, -11, y) * smoothstep(0, 7, z),
      hang: ([, y, z]) => [0, -0.5 * smoothstep(-8, -11, y), 0.15 * smoothstep(5, 9, z)],
      tuft: hangingTufts(8),
    },
    {
      grows: alongStroke({ from: 0, to: 3.1, height: (x) => -5.3 - 0.13 * x ** 1.9, half: (x) => 0.78 - 0.1 * x }), edge: [0, 0.7], furrows: 0.2, shade: 0.8, paint: BEARD,
      depth: () => 0.5, hang: ([x]) => [0.35 * Math.sign(x) * smoothstep(0.2, 1, Math.abs(x)), -0.4, 0.1], tuft: moustacheTufts,
    },
    {
      grows: alongStroke({ from: 1.35, to: 5.1, height: (x) => 2.62 + 0.42 * arch(x, 0.6, 3.3, 6.4), half: (x) => 0.6 - 0.08 * x }), edge: [0, 0.8], furrows: 0.08, shade: 0.4, paint: { ...BEARD, strands: 4 },
      depth: () => 0.2, hang: ([x]) => [0.3 * Math.sign(x), 0.1, 0], tuft: browTufts,
    },
  ],
  hair: {
    middle: [0, 1.6, -1.2],
    paint: BROWN,
    swept: { tie: TIE, locks: 30, loft: (along, top) => 0.55 + 0.2 * top + 0.5 * top * smoothstep(0, 0.35, along) * smoothstep(1, 0.6, along), scallop: 0.9, forward: (turn) => 0.5 - 3.4 * atNape(turn), reaches: [{ at: [7.2, 1.8, 3.4], within: 0.07 }], furrows: 0.4, sway: 0.8 },
    tied: ({ carries }, paint) => [
      modelBand(TIE, new Vector3(...BACKWARDS), [1.25, 0.34], 0x17120f),
      modelBun({ middle: [0, 0.35, -11.6], way: BACKWARDS, size: [2.5, 2.3], locks: 5, turns: 0.75 }, paint, carries['bun']),
    ],
  },
};

/** Round and heavy, low to the ground, in a thick purple-brown tracksuit. */
export const XIAO_PANG: Part = {
  shape: { tall: 0.975, head: 1.32, hands: 1.22, calmFolds: 1 },
  head: HEAD,
  skin: HEAD.skin.skin,
  cloth: 0x685060,
  roomy: (flat) => {
    const belly = exp(flat.y.sub(1.12).div(0.16).pow(2).negate()).mul(fade(0.34, 0.24, flat.x.abs()));
    return belly.mul(max(normalLocal.z, 0).mul(0.034).add(0.006)).add(0.008);
  },
};
