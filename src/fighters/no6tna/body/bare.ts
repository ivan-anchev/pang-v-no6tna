import { withCoarse } from '../../../character/build/parts';
import { buildSkin, type Complexion } from '../../../character/body/human/skin';
import { limb } from '../../../character/body/limb';
import type { SkinnedPart } from '../../../character/skinned-part';
import { lerp, smoothstep, type Sdf } from '../../../geometry/sdf';
import { aboveCollar } from '../outfit/collar';
import { aboveHem } from '../outfit/hems';
import { LEFT_SLEEVE, ROLL_END, UPPER_ARM, alongRoll } from '../outfit/sleeves';
import { standingBody } from './standing';

const FOREARM = limb('forearmL', 'handL');

/** Thick on his shins and the outside of his forearms, thin on his calves, over his knees, which are all but bare, and inside his arms, and none on his hands. */
const hairy: Sdf = (x, y, z) => {
  if (y < 0.8) return lerp(0.55, 1, smoothstep(-0.05, 0.01, z)) * lerp(1, 0.12, smoothstep(0.075, 0.03, Math.abs(y - 0.53)) * smoothstep(0, 0.04, z));
  const { down, out } = FOREARM.at(x, y, z);
  return smoothstep(-0.05, 0.05, down) * smoothstep(0.235, 0.2, down) * lerp(0.15, 0.85, smoothstep(-0.02, 0.025, out));
};

const COMPLEXION: Complexion = { pale: [0.505, 0.322, 0.248], flushed: [0.485, 0.262, 0.2], hairy };

/** Metres from the ground: his socks end a hand's breadth over his ankles. */
export const SOCK_TOP = 0.212;

/** The tops of his shoulders, which can be looked down on inside his collar. His neck itself comes with his head. */
const insideCollar: Sdf = (x, y, z) => Math.max(aboveCollar(x, y, z) + 0.004, -0.09 - aboveCollar(x, y, z), Math.hypot(x, z + 0.015) - 0.12);

/** Lower than his shirt goes. His hands hang there too, further out. */
const isLeg = (x: number, y: number) => y < 0.98 && Math.abs(x) < 0.33;
/** Further up the legs of his shorts than anyone can see, in metres above their hems. */
const OUT_OF_SIGHT = 0.42;

/** Where his clothes always hide him: his trunk, his seat, and his feet. */
const covered: Sdf = (x, y, z) => {
  // Down to his armpit, which a sleeve may show. The rolled one shows his ribs and the front of his shoulder as well when he reaches.
  const underArm = x > 0 ? lerp(0.205, 0.183, smoothstep(1.34, 1.38, y)) : lerp(0.205, 0.12, smoothstep(1.2, 1.23, y));
  const side = y > 1.5 ? 0.15 : underArm;
  const onTrunk = y > 0.98 && Math.abs(x) < side && insideCollar(x, y, z) > 0;
  const upHisShorts = isLeg(x, y) && aboveHem(y, z) > OUT_OF_SIGHT;
  return onTrunk || upHisShorts || y < SOCK_TOP - 0.03 ? 1 : -1;
};

/** How far up from the end of a sleeve or a leg skin starts to count as under it, and where all of it does, in metres. Both lie below that end, or his skin would come through the very edge of the cloth. */
const HIDES = { from: -0.045, wholly: -0.012 };
/** How far he is set back under his clothes, in metres: less than a sleeve is wide. */
const SET_BACK = 0.055;

/** How far up his sleeve a place on either arm is, in metres. */
function upSleeve(x: number, y: number, z: number): number {
  const onArm = UPPER_ARM.at(x, y, z);
  return x > 0 ? LEFT_SLEEVE - onArm.down : ROLL_END - alongRoll(onArm);
}
const onTrunk = (x: number) => smoothstep(0.2, 0.18, Math.abs(x));

/** The other sleeve can be looked up into as he raises that arm: set back far, his arm would lie behind the far side of the sleeve there. It sinks deep into him at his armpit then, so further in he goes twice as far back. */
const underSleeve = (up: number) => 0.2 * smoothstep(HIDES.from, HIDES.wholly, up) + 0.8 * smoothstep(0.085, 0.13, up) + smoothstep(0.1, 0.14, up);

/** The rolled sleeve stands open round his shoulder, so a sudden step back would show there, as a dark pit in his skin: he goes back a little at its edge, and the rest of the way out of sight. */
const underRoll = (up: number) => 0.2 * smoothstep(HIDES.from, HIDES.wholly, up) + 0.8 * smoothstep(0.01, 0.07, up);

/** So do the legs of his shorts, which can be looked up into as he lies there: his thigh is still there behind the cloth, and goes the rest of the way back only further in. */
const inShorts = (up: number) => 0.45 * smoothstep(HIDES.from, HIDES.wholly, up) + 0.55 * smoothstep(0.1, 0.22, up);

const under: Sdf = (x, y, z) => {
  if (isLeg(x, y)) return SET_BACK * inShorts(aboveHem(y, z));
  const up = upSleeve(x, y, z);
  return SET_BACK * Math.max(x > 0 ? underSleeve(up) : underRoll(up), onTrunk(x)) * smoothstep(0.004, -0.012, aboveCollar(x, y, z));
};

/** Being set back doesn't hide what sticks out past the outline of his clothes, so where they lie closest he is thinner as well. */
const drawnIn: Sdf = (x, y, z) => {
  if (isLeg(x, y)) return Math.max(0.034 * lerp(0.4, 1, smoothstep(0.64, 0.8, y)) * smoothstep(0.6, 0.66, y), 0.003 * smoothstep(SOCK_TOP - 0.005, SOCK_TOP - 0.02, y));
  const { out, away } = UPPER_ARM.at(x, y, z);
  const up = upSleeve(x, y, z);
  // His chest swells in front of the pushed-up sleeve when that arm goes back. Behind, where the sleeve stands open as he reaches, he keeps his shape.
  const inFront = smoothstep(-0.05, 0, z);
  const [near, deep] = x > 0 ? [0.066, 0.024] : [lerp(0.06, 0.032, inFront), lerp(0.012, 0.045, inFront)];
  const inShirt = y > 1.1 && out < 0 ? deep * smoothstep(near, near + 0.022, away) * Math.max(smoothstep(0, 0.03, up), onTrunk(x)) * smoothstep(0, 0.03, insideCollar(x, y, z)) : 0;
  const inSleeve = x > 0 ? 0.034 * smoothstep(0.08, 0.13, up) : Math.max(0.017 * smoothstep(0.03, 0.1, up), 0.003 * smoothstep(-0.006, 0, up));
  return y > 1.1 ? Math.max(inShirt, inSleeve, 0.007 * smoothstep(0.03, 0, insideCollar(x, y, z))) : 0;
};

export const buildBareSkin = (): SkinnedPart => withCoarse(buildSkin(standingBody(), COMPLEXION, { covered, under, drawnIn }), 0.0055);
