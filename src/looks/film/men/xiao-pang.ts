import { exp, max, smoothstep as fade } from 'three/tsl';
import type { Part } from '../part';

/** Round and heavy, low to the ground, in a thick purple-brown tracksuit. */
export const XIAO_PANG: Part = {
  shape: { tall: 0.975, head: 1.32, hands: 1.22, calmFolds: 1 },
  skin: 0x9c6c60,
  cloth: 0x5e4d54,
  roomy: (flat, out) => {
    const belly = exp(flat.y.sub(1.12).div(0.16).pow(2).negate()).mul(fade(0.34, 0.24, flat.x.abs()));
    return belly.mul(max(out.z, 0).mul(0.034).add(0.006)).add(0.008);
  },
};
