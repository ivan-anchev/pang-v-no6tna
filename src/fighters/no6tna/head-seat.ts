import type { NeckBend } from '../../character/body/neck';
import { HeadSpace } from '../../character/head/head-space';

/** A short neck: his chin is about 7 cm above his collarbones. */
export const HEAD_SPACE = new HeadSpace([0, 1.702, 0.01]);
/** His turns run on into his shoulders. */
export const NECK: NeckBend = { toHead: [1.545, 1.625], toNeck: [1.5, 1.57] };
