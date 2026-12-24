import { withCoarse } from '../../../character/build/parts';
import { buildSkin, type Complexion } from '../../../character/body/human/skin';
import { limb } from '../../../character/body/limb';
import type { SkinnedPart } from '../../../character/skinned-part';
import { lerp, smoothstep, type Sdf } from '../../../geometry/sdf';
import { aboveCollar } from '../outfit/collar';
import { ROLL_END, UPPER_ARM, alongRoll } from '../outfit/roll';
import { standingBody } from './standing';

const FOREARM = limb('forearmL', 'handL');

/** Thick on his shins and the outside of his forearms, thin on his calves, over his knees and inside his arms, and none on his hands. */
const hairy: Sdf = (x, y, z) => {
  if (y < 0.8) return lerp(0.55, 1, smoothstep(-0.05, 0.01, z)) * lerp(1, 0.5, smoothstep(0.03, 0.015, Math.abs(y - 0.53)) * smoothstep(0.02, 0.05, z));
  const { down, out } = FOREARM.at(x, y, z);
  return smoothstep(-0.05, 0.05, down) * smoothstep(0.235, 0.2, down) * lerp(0.1, 0.6, smoothstep(-0.02, 0.025, out));
};

const COMPLEXION: Complexion = { pale: [0.468, 0.287, 0.22], flushed: [0.438, 0.217, 0.162], hairy };

/** Metres from the ground: his socks end a hand's breadth over his ankles. */
export const SOCK_TOP = 0.212;

/** The tops of his shoulders, which can be looked down on inside his collar. His neck itself comes with his head. */
const insideCollar: Sdf = (x, y, z) => Math.max(aboveCollar(x, y, z) + 0.004, -0.09 - aboveCollar(x, y, z), Math.hypot(x, z + 0.015) - 0.12);

/** Where his clothes always hide him: his trunk, and his feet. */
const covered: Sdf = (x, y, z) => {
  // Down to his armpit, which a sleeve may show. The rolled one shows his ribs as well when he reaches, but not his chest, which that arm takes along.
  const beside = lerp(0.12, 0.2, smoothstep(1.31, 1.335, y) * smoothstep(0.012, 0.022, z));
  const underArm = x > 0 ? lerp(0.205, 0.183, smoothstep(1.34, 1.38, y)) : lerp(0.205, beside, smoothstep(1.2, 1.23, y));
  const side = y > 1.5 ? 0.15 : underArm;
  const onTrunk = y > 0.98 && Math.abs(x) < side && insideCollar(x, y, z) > 0;
  return onTrunk || y < SOCK_TOP - 0.03 ? 1 : -1;
};

/** Under the shirt and the shorts, from a hand's breadth in from where they end. */
const drawnIn: Sdf = (x, y, z) => {
  const underShorts = lerp(0.4, 1, smoothstep(0.64, 0.8, y)) * smoothstep(0.6, 0.66, y) * smoothstep(0.3, 0.25, Math.abs(x) + Math.max(0, y - 1));
  const onArm = UPPER_ARM.at(x, y, z);
  const { out, away } = onArm;
  const toEnd = x > 0 ? 0.188 - onArm.down : ROLL_END - alongRoll(onArm);
  // Behind the shoulder, which comes back when he reaches, sooner than on top of it.
  const from = x > 0 ? 0.03 : lerp(0.012, 0.055, smoothstep(-0.055, -0.03, onArm.front));
  const underSleeve = y > 1.1 ? smoothstep(from, from + 0.02, toEnd) : 0;
  // His chest swells in front of the pushed-up sleeve when that arm goes back. Not the bare arm below it, which has an inner side of its own.
  const [near, deep] = x > 0 ? [0.066, 0.024] : [0.032, 0.045];
  const underShirt = y > 1.1 && out < 0 ? deep * smoothstep(near, near + 0.022, away) * smoothstep(0, 0.03, toEnd) : 0;
  // The roll and the socks lie close on him where they end.
  const underRoll = x < 0 && y > 1.1 ? smoothstep(-0.006, 0, toEnd) : 0;
  return Math.max(0.034 * underShorts, underShirt * smoothstep(0, 0.03, insideCollar(x, y, z)), 0.004 * smoothstep(0.03, 0, insideCollar(x, y, z)), (x > 0 ? 0.034 : lerp(0.017, 0.025, smoothstep(0, 0.03, onArm.front))) * underSleeve, 0.003 * underRoll, 0.003 * smoothstep(SOCK_TOP, SOCK_TOP - 0.006, y));
};

export const buildBareSkin = (): SkinnedPart => withCoarse(buildSkin(standingBody(), COMPLEXION, { covered, drawnIn }), 0.0055);
