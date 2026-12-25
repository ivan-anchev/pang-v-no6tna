import type { NeckBend } from '../../character/body/neck';
import { HeadSpace } from '../../character/head/head-space';
import type { Vec3 } from '../../geometry/sdf';

export const HEAD_SPACE = new HeadSpace([0, 1.742, 0.022]);
export const NECK: NeckBend = { toHead: [1.6, 1.665], toNeck: [1.542, 1.592] };

/** Where his breath leaves his lips, and how far in between them a stick goes, in head space. */
export const LIPS: Vec3 = [0, -6.75, 10.9];
export const BETWEEN_HIS_LIPS: Vec3 = [0.1, -6.78, 10.1];
