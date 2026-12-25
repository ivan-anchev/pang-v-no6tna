import type { Node } from 'three/webgpu';
import { smoothstep } from 'three/tsl';
import type { HeadLook } from '../../character/definition';
import { cheekShare } from '../../character/head/cheeks';
import { Swing } from '../../character/head/swing';
import { HEAD_SPACE, NECK } from './head-seat';

/** Where the bun starts and how far back it goes, along z in head space. */
const [TIED_AT, FURTHEST_BACK] = [-9.4, -14.8];

export const HEAD: HeadLook = {
  space: HEAD_SPACE,
  neck: NECK,
  // Grey-green, browner round the pupil.
  eyes: { inner: [84, 70, 46], outer: [84, 92, 78], white: [158, 142, 132], lidLowered: 0.12, spark: 0.5, mirrors: 0.2 },
  cheeks: { middle: [0, -6, 6], perSecond: 6, damping: 0.4, give: 0.0035 },
  createHair: (cheeks) => {
    const bun = new Swing(HEAD_SPACE, { middle: [0, 0, -12], perSecond: 3.6, damping: 0.55, give: 0.012 });
    return {
      regions: {
        // Combed back and lying on his head: that stays where it is, whatever he does.
        scalp: { shine: 0.55, cover: 2, body: 'mass' },
        // Single hairs along the hairline, over the locks and round the ears. They lie still too.
        loose: { shine: 0.5, cover: 1, body: 'wisps' },
        // The few that are too short to be tied, behind his ears and at the nape.
        ends: { shine: 0.55, cover: 1.2, body: 'wisps', carry: bun.carrying(freeEnd) },
        // The length wound up at the back.
        bun: { shine: 0.55, cover: 2, body: 'mass', carry: bun.carrying(hanging) },
        beard: { shine: 0.3, cover: 1.1, body: 'wisps', carry: cheeks.carrying(cheekShare) },
        // With the lashes.
        brows: { shine: 0.3, cover: 1, body: 'wisps' },
      },
      followers: [bun],
      worn: [],
    };
  },
};

/** The bun gives more the further it hangs out from where it is tied. */
const hanging = (at: Node<'vec3'>) => smoothstep(FURTHEST_BACK, TIED_AT, at.z).oneMinus();
const freeEnd = (_at: Node<'vec3'>, along: Node<'float'>) => along.mul(along).mul(0.7);
