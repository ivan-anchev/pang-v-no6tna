import type { BodyPart } from '../../character/body/body-part';
import type { NeckBend } from '../../character/body/neck';
import { HeadSpace } from '../../character/head/head-space';
import type { Vec3 } from '../../geometry/sdf';

export const HEAD_SPACE = new HeadSpace([0, 1.742, 0.022]);
export const NECK: NeckBend = { toHead: [1.6, 1.665], toNeck: [1.542, 1.592] };

/** Where his breath leaves his lips, and how far in between them a stick goes, in head space. */
export const LIPS: Vec3 = [0, -6.75, 10.9];
export const BETWEEN_HIS_LIPS: Vec3 = [0.1, -6.78, 10.1];
/** His head in one round shape, without his hair or his nose. */
export const SKULL: BodyPart = { bone: 'head', from: HEAD_SPACE.toCharacter([0, -5.4, 3.6]), to: HEAD_SPACE.toCharacter([0, 1.6, -0.6]), fromRadius: 0.068, toRadius: 0.096 };
const NOSE: BodyPart = { bone: 'head', from: HEAD_SPACE.toCharacter([0, -3.4, 10.6]), to: HEAD_SPACE.toCharacter([0, 0.5, 9]), fromRadius: 0.021, toRadius: 0.015 };
/** All of his head that a blow can land on. */
export const SKULL_AND_NOSE: readonly BodyPart[] = [SKULL, NOSE];
