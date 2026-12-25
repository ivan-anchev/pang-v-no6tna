import { exp, max, smoothstep as fade } from 'three/tsl';
import type { HeadDesign } from '../head/design';
import type { Part } from '../part';

/** Long and oval, with a straight nose, grey-green eyes, hair combed back from high corners, and a full dark brown beard that greys at the chin. */
const HEAD: HeadDesign = {
  skin: { skin: 0xa66f63, richer: 0.85, lips: 0x92605a, shade: 1, strokes: 30 },
  smoothed: 6,
  pushes: [],
  eyes: { size: 1.03, open: 0, iris: 0x484b47, rim: 0x232624, white: 0x7c6d68, irisSize: 0.45, pupilSize: 0.19 },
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
