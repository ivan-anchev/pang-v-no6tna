import { Vector3 } from 'three';
import { float } from 'three/tsl';
import { PONYTAIL } from '../../../fighters/no6tna/head';
import { lerp, smoothstep } from '../../../geometry/sdf';
import type { HairPaint } from '../hair/material';
import { modelBand, modelPonytail } from '../hair/tied';
import type { HeadDesign } from '../head/design';
import { alongStroke, arch, atNape, browTufts, hangingTufts, moustacheTufts } from '../head/shapes';
import type { Part } from '../part';

const BLACK: HairPaint = { colour: 0x2a1f1b, deep: 0x0d0909, sheen: 0x8f9dbb, shine: 0.05, strands: 5, cut: 0.05 };
const STUBBLE: HairPaint = { ...BLACK, colour: 0x47322a, deep: 0x38261d, shine: 0.04, strands: 4, cut: 0.03 };

const [TIE, NEXT] = PONYTAIL.middle;

/** Lean, with a grin, dark curls and a short beard. */
const HEAD: HeadDesign = {
  skin: { skin: 0xc08e70, flush: 0xb2563c, lips: 0xa8664f, shade: 0x64452f },
  flush: [
    { at: [4.6, -2.2, 8.2], reach: [2, 1.4, 3], share: 0.45 },
    { at: [0, -2.6, 12], reach: [1.4, 1.3, 2], share: 0.42 },
    { at: [8.4, 0, -1.5], reach: [1.4, 4, 3], share: 0.75 },
  ],
  smoothed: 24,
  pushes: [
    { at: [3.08, 0, 7.35], reach: 2.6, firm: true, grow: 0.3 },
    { at: [3.08, -0.75, 9], reach: [1.6, 0.5, 1.2], by: [0, 0.27, 0] },
    // Lean cheeks under high cheekbones, and a narrow jaw.
    { at: [5.6, -1.9, 7], reach: [1.9, 1.3, 2.6], by: [0.22, 0.1, 0.22] },
    { at: [5.8, -5.6, 6], reach: [2, 2, 3], by: [-0.45, 0, -0.1] },
    { at: [6, -9.5, 3], reach: [3, 2.6, 4], by: [-0.6, 0, 0] },
    { at: [0, -10.6, 9.5], reach: [2.2, 1.8, 2.4], by: [0, -0.35, 0.25] },
    // The corners of his grin.
    { at: [2.7, -6.5, 9.6], reach: [1.2, 1, 1.6], by: [0.42, 0.62, -0.05] },
    { at: [4, -3.7, 9], reach: [1.7, 1.3, 2.2], by: [0.1, 0.25, 0.32] },
  ],
  eyes: { size: 1.28, open: 0.5, iris: 0x7a4c28, rim: 0x24140c, irisSize: 0.52, pupilSize: 0.23, lashes: { out: 0.36, thickness: 0.2 }, lash: 0x120c0b },
  furs: [
    {
      grows: { asHisBeard: 14 }, edge: [0.35, 1.05], furrows: 0.5, shade: 0.7, paint: STUBBLE,
      depth: ([, y]) => 0.1 + 0.1 * smoothstep(-8, -10.5, y), hang: () => [0, -0.3, 0], tuft: hangingTufts(10),
    },
    {
      grows: alongStroke({ from: 0.1, to: 3, height: (x) => -5.2 - 0.075 * x ** 1.9, half: (x) => 0.62 - 0.08 * x }), edge: [0, 0.7], furrows: 0.2, shade: 0.85, paint: { ...STUBBLE, deep: 0x33221a, colour: 0x3a2820 },
      depth: () => 0.32, hang: ([x]) => [0.35 * Math.sign(x) * smoothstep(0.2, 1, Math.abs(x)), -0.35, 0.1], tuft: moustacheTufts,
    },
    {
      grows: alongStroke({ from: 1.2, to: 5.4, height: (x) => 2.62 + 0.42 * arch(x, 0.6, 4, 7), half: (x) => 0.7 - 0.09 * x }), edge: [0, 0.8], furrows: 0.08, shade: 0.4, paint: { ...BLACK, shine: 0.03, strands: 4 },
      depth: () => 0.22, hang: ([x]) => [0.3 * Math.sign(x), 0.1, 0], tuft: browTufts,
    },
  ],
  hair: {
    // Low, so that no lock has to start straight opposite the tie, where they would all meet.
    middle: [0, -2, -0.4],
    paint: BLACK,
    swept: { tie: TIE, locks: 30, loft: (along, top) => 1 + 0.55 * smoothstep(0, 0.3, along) * smoothstep(1, 0.55, along) * (0.6 + 0.4 * top), scallop: 1, forward: (turn) => 0.8 - 2.2 * atNape(turn), reaches: [{ at: [0, 7.2, 8.9], within: 0.03 }, { at: [6.9, 4.4, 4.9], within: 0.1 }, { at: [7.4, 1.6, 2.6], within: 0.06 }], furrows: 0.42, sway: 1.1, parting: 0.09 },
    tied: ({ carries }, paint) => [
      modelBand(TIE, new Vector3(...NEXT).sub(new Vector3(...TIE)), [1.05, 0.36], 0x141414),
      modelPonytail({
        middle: PONYTAIL.middle, locks: 17, width: 1.05, curl: { by: 0.75, turns: 2.6 },
        spread: (along) => lerp(0.35, 2.5, smoothstep(0, 0.35, along)) * lerp(1, 0.45, smoothstep(0.55, 1, along)),
      }, paint, carries['tail']),
    ],
  },
};

/** Long and light on his feet, in a loose T-shirt. */
export const NO6TNA: Part = {
  shape: { tall: 1.03, head: 1.27, hands: 1.18, calmFolds: 1 },
  head: HEAD,
  skin: HEAD.skin.skin,
  roomy: () => float(0.005),
};
