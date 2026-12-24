import { limb, type OnLimb } from '../../../character/body/limb';
import { layOverSkin } from '../../../character/outfit/skin-layer';
import type { SkinnedPart } from '../../../character/skinned-part';
import { standingBody } from '../body/standing';

/** A thin red string, tied round his right wrist just above the bone. */

/** Nothing further from the middle of his forearm is his wrist: his thigh hangs as low. */
const REACH = 0.05;
const HALF_WIDE = 0.0019;
const THICK = 0.0026;
/** How far down his forearm it lies, in metres, and how much lower it hangs on the outside. */
const [AT, SLACK] = [0.222, 0.004];
/** Turns of its two strands, all the way round. */
const TWISTS = 34;

const FOREARM = limb('forearmL', 'handL');

/** Distance along the arm from the middle of the string. */
const off = ({ down, out, away }: OnLimb) => down - AT - SLACK * (out / away);

export function buildBracelet(): SkinnedPart {
  const { positions, normals, indices, skin } = layOverSkin(standingBody(), {
    cut: (x, y, z) => {
      const place = FOREARM.at(x, y, z);
      return x > 0 ? 1 : Math.max(Math.abs(off(place)) - HALF_WIDE, place.away - REACH);
    },
    height: (x, y, z) => {
      const place = FOREARM.at(x, y, z);
      const across = off(place) / HALF_WIDE;
      const strands = 1 - 0.3 * Math.abs(Math.sin((Math.atan2(place.out, place.front) * TWISTS) / 2 + across * 1.2));
      return THICK * strands * Math.sqrt(Math.max(0, 1 - across ** 2));
    },
    fineness: 3,
  });
  return { positions, normals, indices, skinIndices: skin.indices, skinWeights: skin.weights, morphs: [], extras: {} };
}
