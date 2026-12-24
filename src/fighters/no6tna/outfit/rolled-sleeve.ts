import type { SkinnedPart } from '../../../character/skinned-part';
import { layOverSkin } from '../../../character/outfit/skin-layer';
import { limb, type OnLimb } from '../../../character/body/limb';
import { noise3 } from '../../../geometry/noise';
import { clamp, lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import { standingBody } from '../body/standing';
import { SLEEVE_LEAN } from './t-shirt';

/** The right sleeve, rolled up over the shoulder: folds of jersey wound round the top of his arm. The shirt's own cloth ends inside. */

/** Where it starts and ends, in metres down his arm from the shoulder joint. */
const [FROM, TO] = [-0.016, 0.047];
/** How far from the middle of the arm it goes: behind him on to his back, so that his armpit stays closed when he reaches forward. */
const reach = ({ front, away }: OnLimb) => lerp(0.11, 0.082, smoothstep(-0.4, 0.3, front / away));
const THICK = 0.0145;
/** How far from its end it starts to curve in. */
const EDGE = 0.013;
/** How far off his skin it starts, where the shirt covers it, and ends. */
const [UNDER_SHIRT, HEM] = [-0.004, 0.0024];
/** Turns of the roll that show, side by side. */
const TURNS = 2.8;
/** How deep the fold between two turns is. */
const FOLD = 0.0042;

const UPPER_ARM = limb('upperArmL', 'forearmL');

/** How it is folded at a place: thickness in metres, and from 0 on top of a turn to 1 down between two. */
function folds(x: number, y: number, z: number): { thick: number; between: number } {
  const place = UPPER_ARM.at(x, y, z);
  const { down, away } = place;
  // How far round it lies towards the front, and towards the outside, from -1 in his armpit to 1.
  const [front, outward] = [place.front / away, place.out / away];
  const wander = 0.55 * noise3(x * 26, y * 26, z * 26) + 0.25 * noise3(x * 70 + 9, y * 70, z * 70);
  const share = clamp((down - FROM) / (TO - FROM), 0, 1);
  // The turns are wound at a slant, so that they come and go round the arm.
  const turn = share * TURNS + 0.35 * front + 0.3 * outward + wander;
  const between = (1 - Math.abs(Math.sin(Math.PI * turn))) ** 2;
  // It comes out of the shirt gently, and curves back in to the arm where it ends.
  const out = smoothstep(0, 0.28, share) * smoothstep(reach(place), reach(place) - 0.035, away);
  const rounded = out * Math.sin((Math.PI / 2) * Math.min(1, (TO - down) / EDGE));
  const full = lerp(0.4, 1, smoothstep(-0.9, 0.2, outward)) * (1 + 0.35 * wander);
  return { thick: lerp(UNDER_SHIRT, HEM, out) + full * rounded * (THICK - FOLD * between), between: Math.max(between, 1 - rounded) };
}

export function buildRolledSleeve(): SkinnedPart {
  const { positions, normals, indices, skin } = layOverSkin(standingBody(), {
    cut: (x, y, z) => {
      const place = UPPER_ARM.at(x, y, z);
      return x > 0 ? 1 : Math.max(place.down - TO, FROM - place.down, place.away - reach(place));
    },
    height: (...at) => folds(...at).thick,
    fineness: 2,
  });
  const count = positions.length / 3;
  const each = (size: number, of: (at: Vec3) => readonly number[]) => ({
    size, array: Float32Array.from(Array.from({ length: count }, (_, v) => of([positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!])).flat()),
  });
  return {
    positions, normals, indices, skinIndices: skin.indices, skinWeights: skin.weights, morphs: [],
    extras: {
      // As in any garment, but with no seam, rib or zip near.
      aCloth: each(4, (at) => [...at, -SLEEVE_LEAN]),
      aFinish: each(3, () => [1, 0, 0]),
      aRib: each(2, () => [1, 0]),
      aZip: each(2, () => [1, -1]),
      aFold: each(1, (at) => [0.006 * folds(...at).between]),
    },
  };
}
