import { withCoarse } from '../../../character/build/parts';
import { buildSkin, type Complexion } from '../../../character/body/human/skin';
import { limb } from '../../../character/body/limb';
import type { SkinnedPart } from '../../../character/skinned-part';
import { lerp, smoothstep, type Sdf } from '../../../geometry/sdf';
import { standingBody } from './standing';

const [UPPER_ARM, FOREARM] = [limb('upperArmL', 'forearmL'), limb('forearmL', 'handL')];

/** Thick on his shins and the outside of his forearms, thin on his calves, over his knees and inside his arms, and none on his hands. */
const hairy: Sdf = (x, y, z) => {
  if (y < 0.8) return lerp(0.55, 1, smoothstep(-0.05, 0.01, z)) * lerp(1, 0.5, smoothstep(0.03, 0.015, Math.abs(y - 0.53)) * smoothstep(0.02, 0.05, z));
  const { down, out } = FOREARM.at(x, y, z);
  return smoothstep(-0.05, 0.05, down) * smoothstep(0.235, 0.2, down) * lerp(0.1, 0.6, smoothstep(-0.02, 0.025, out));
};

const COMPLEXION: Complexion = { pale: [0.468, 0.287, 0.22], flushed: [0.438, 0.217, 0.162], hairy };

/** Metres from the ground: his socks end a hand's breadth over his ankles. */
export const SOCK_TOP = 0.212;

/** Where his clothes always hide him: his trunk, and his feet. */
const covered: Sdf = (x, y) => {
  // Down to his armpit, which a sleeve may show. The rolled one shows his ribs as well when he reaches.
  const underArm = x > 0 ? lerp(0.205, 0.183, smoothstep(1.34, 1.38, y)) : lerp(0.205, 0.12, smoothstep(1.2, 1.23, y));
  const side = y > 1.5 ? 0.15 : underArm;
  const onTrunk = y > 0.98 && Math.abs(x) < side;
  return onTrunk || y < SOCK_TOP - 0.03 ? 1 : -1;
};

/** Under the shirt and the shorts, from a hand's breadth in from where they end. */
const drawnIn: Sdf = (x, y, z) => {
  const underShorts = lerp(0.4, 1, smoothstep(0.64, 0.8, y)) * smoothstep(0.6, 0.66, y) * smoothstep(0.3, 0.25, Math.abs(x) + Math.max(0, y - 1));
  const { down: downArm, out, away } = UPPER_ARM.at(x, y, z);
  const [from, to] = x > 0 ? [0.178, 0.14] : [0.04, 0.025];
  const underSleeve = y > 1.1 ? smoothstep(from, to, downArm) : 0;
  const underShirt = y > 1.1 && out < 0 ? smoothstep(0.066, 0.09, away) : 0;
  // The roll and the socks lie close on him where they end.
  const underRoll = x < 0 && y > 1.1 ? smoothstep(0.053, 0.047, downArm) : 0;
  return Math.max(0.034 * underShorts, 0.024 * underShirt, (x > 0 ? 0.034 : 0.022) * underSleeve, 0.003 * underRoll, 0.003 * smoothstep(SOCK_TOP, SOCK_TOP - 0.006, y));
};

export const buildBareSkin = (): SkinnedPart => withCoarse(buildSkin(standingBody(), COMPLEXION, { covered, drawnIn }), 0.0055);
