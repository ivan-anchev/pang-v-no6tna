import { exp, max, smoothstep as fade } from 'three/tsl';
import { smoothstep, type Vec3 } from '../../../geometry/sdf';
import type { HeadDesign } from '../head/design';
import type { Part } from '../part';

/** Under his brows, which would shade the skin twice. */
const underBrows = ([x, y, z]: Vec3): number => 0.9 * smoothstep(5.6, 4.6, Math.abs(x)) * smoothstep(0.2, 0.6, y) * smoothstep(2.9, 2.2, y) * smoothstep(5, 6.5, z);

/** Softly on the tip of his nose and the apples of his cheeks. */
const blush = ([x, y, z]: Vec3): number =>
  0.15 * Math.exp(-((x / 1.5) ** 2 + ((y + 3.4) / 1.3) ** 2 + ((z - 11.6) / 1.8) ** 2)) + 0.35 * Math.exp(-(((Math.abs(x) - 4.6) / 1.8) ** 2 + ((y + 3) / 1.5) ** 2)) * smoothstep(3, 6, z);

/** Long and oval, with a straight nose, grey-green eyes, hair combed back from high corners, and a full dark brown beard that greys at the chin. */
const HEAD: HeadDesign = {
  skin: {
    skin: 0x9f7161, richer: 0.95, lips: 0x98605a, shade: 0.05, strokes: 90, blush, bare: underBrows,
    creases: [
      { from: [-3.2, 5.3, 8.9], to: [3.2, 5.3, 8.9], bend: 0.25, width: 0.17, deep: 0.45 },
      { from: [-2.6, 6.4, 8.6], to: [2.6, 6.4, 8.6], bend: 0.25, width: 0.17, deep: 0.35 },
    ],
  },
  smoothed: 6,
  pushes: [],
  eyes: { size: 1.03, open: 0, iris: 0x5a5f58, rim: 0x232624, irisSize: 0.45, pupilSize: 0.19 },
};

/** Round and heavy, low to the ground, in a thick purple-brown tracksuit. */
export const XIAO_PANG: Part = {
  shape: { tall: 0.975, head: 1.32, hands: 1.22, calmFolds: 1 },
  head: HEAD,
  skin: HEAD.skin.skin,
  cloth: 0x5e4d54,
  roomy: (flat, out) => {
    const belly = exp(flat.y.sub(1.12).div(0.16).pow(2).negate()).mul(fade(0.34, 0.24, flat.x.abs()));
    return belly.mul(max(out.z, 0).mul(0.034).add(0.006)).add(0.008);
  },
};
