import type { Grains } from '../src/character/small-pack.ts';

/** How finely the shape of a face and how it moves are kept: to three thousandths of a millimetre, as it is in centimetres, and as little of the way it faces. */
export const FACE_GRAINS: Grains = { positions: 3e-4, normals: 1 / 2000 };
