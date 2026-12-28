import type { Node } from 'three/webgpu';
import { smoothstep } from 'three/tsl';
import type { HeadLook } from '../../character/definition';
import { cheekShare } from '../../character/head/cheeks';
import type { Strays } from '../../character/hair/strays';
import { Swing } from '../../character/head/swing';
import { HEAD_SPACE, NECK } from './head-seat';

/** Where the bun starts and how far back it goes, along z in head space. */
const [TIED_AT, FURTHEST_BACK] = [-8.6, -14.5];

/** His hair is combed back tight: a few short hairs stand off it, most of them by the bun, and none at his temples. */
const STRAYS: Strays = { from: 0.3, upTo: 1, kept: ([, , z]) => (z > 2 ? 0 : z > -5 ? 0.35 : 0.65) };

export const HEAD: HeadLook = {
  space: HEAD_SPACE,
  neck: NECK,
  // Light: a little amber round the pupil, grey-green further out.
  eyes: { inner: [128, 111, 80], outer: [116, 119, 97], white: [204, 190, 176], lids: { upper: 0.16, lower: -0.44 } },
  atRest: { atEase: 1, grin: 0.3, blink: -0.32 },
  cheeks: { middle: [0, -6, 6], perSecond: 6, damping: 0.4, give: 0.0035 },
  oil: 0,
  createHair: (cheeks) => {
    const bun = new Swing(HEAD_SPACE, { middle: [0, 2, -12], perSecond: 3.2, damping: 0.2, give: 0.02 });
    return {
      regions: {
        scalp: { shine: 1, scatter: 0.4, cover: 1.2, body: 'mass' },
        // Hairs that escape the comb or thin out along the hairline. Most are short, but the few long ones have to bend smoothly.
        loose: { shine: 1.4, scatter: 0.6, cover: 1.6, body: 'wisps', glows: 0.65, curl: 6, carry: bun.carrying(flyaway), strays: STRAYS },
        // The length wound up at the back.
        bun: { shine: 0.85, cover: 2, body: 'mass', carry: bun.carrying(hanging) },
        beard: { shine: 0.35, cover: 1, body: 'wisps', carry: cheeks.carrying(cheekShare) },
        // With the lashes.
        brows: { shine: 0.35, cover: 1, body: 'wisps' },
      },
      followers: [bun],
      worn: [],
    };
  },
};

/** The bun gives more the further it hangs out from where it is tied. */
const hanging = (at: Node<'vec3'>) => smoothstep(FURTHEST_BACK, TIED_AT, at.z).oneMinus();
const flyaway = (_at: Node<'vec3'>, along: Node<'float'>) => along.mul(along).mul(0.8);
