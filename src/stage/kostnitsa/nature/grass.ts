import { Vector3 } from 'three';
import { createRandom } from '../../../geometry/noise';
import { PLATFORM, squareTo } from '../layout';
import { CORNERS, PLINTH } from '../memorial/platform';
import { SLAB } from '../solid/materials';
import type { Foliage, Shades } from './foliage';

const GRASS: Shades = { dark: 0x24351a, light: 0x4a5f27 };
/** The nearest joint behind the men that has any, in rows of slabs: none grows where they walk. */
const BEHIND = 3;

/** Small tufts of grass in a few cracks: between the slabs well behind the men, round the foot of the monument, and where each step meets the next. */
export function plantGrass(foliage: Foliage): void {
  const random = createRandom(12);
  const tuft = (at: Vector3) => foliage.tuft(at, 7 + Math.floor(random() * 9), 0.05 + random() * 0.06, GRASS);
  const between = (from: number, to: number) => from + random() * (to - from);
  for (let row = BEHIND; row < 15; row++) for (let i = 0; i < 2; i++) tuft(new Vector3(between(PLATFORM.left + 1, 13), 0, -row * SLAB.deep));
  const plinth = squareTo(PLINTH.corner);
  for (let i = 0; i < 9; i++) tuft(new Vector3(between(PLINTH.from, PLINTH.to), 0, -PLINTH.from + 0.012).applyMatrix4(plinth).setY(0));
  for (const { up, out } of CORNERS) for (let i = 0; i < 11; i++) tuft(new Vector3(between(PLATFORM.left + 3.5, 14), up, PLATFORM.front + out + 0.012));
}
