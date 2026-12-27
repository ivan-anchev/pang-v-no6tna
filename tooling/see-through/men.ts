import { limb } from '../../src/character/body/limb';
import type { BodyPart } from '../../src/character/body/body-part';
import type { WornGarment } from '../../src/character/cloth/worn-garment';
import type { Rig } from '../../src/character/rig/rig';
import type { SkinnedPart } from '../../src/character/skinned-part';
import { BODY as NO6TNAS_BODY } from '../../src/fighters/no6tna/body/build';
import { wornGarments as wornByNo6tna } from '../../src/fighters/no6tna/cloth/worn';
import { SKULL as NO6TNAS_SKULL } from '../../src/fighters/no6tna/head-seat';
import { MOVES as NO6TNAS } from '../../src/fighters/no6tna/motion';
import { aboveCollar } from '../../src/fighters/no6tna/outfit/collar';
import { aboveHem } from '../../src/fighters/no6tna/outfit/hems';
import { LEFT_SLEEVE, ROLL_END, UPPER_ARM, alongRoll } from '../../src/fighters/no6tna/outfit/sleeves';
import { SHIRT_HEM } from '../../src/fighters/no6tna/outfit/t-shirt';
import type { Parts as No6tnasParts } from '../../src/fighters/no6tna/parts';
import { createCharacterRig as createNo6tnasRig } from '../../src/fighters/no6tna/rig';
import { STATURE as NO6TNAS_STATURE } from '../../src/fighters/no6tna/stature';
import { BODY as XIAO_PANGS_BODY } from '../../src/fighters/xiao-pang/body/build';
import { wornGarments as wornByXiaoPang } from '../../src/fighters/xiao-pang/cloth/worn';
import { SKULL as XIAO_PANGS_SKULL } from '../../src/fighters/xiao-pang/head-seat';
import { MOVES as XIAO_PANGS } from '../../src/fighters/xiao-pang/motion';
import { aboveSeam } from '../../src/fighters/xiao-pang/outfit/neckline';
import { JACKET_HEM } from '../../src/fighters/xiao-pang/outfit/patterns';
import type { Parts as XiaoPangsParts } from '../../src/fighters/xiao-pang/parts';
import { createCharacterRig as createXiaoPangsRig } from '../../src/fighters/xiao-pang/rig';
import { STATURE as XIAO_PANGS_STATURE } from '../../src/fighters/xiao-pang/stature';
import type { Sdf } from '../../src/geometry/sdf';
import type { Mover } from './moments';

/** What lies under his clothes, and how far up them a place on it is in the bind pose, in metres: less than 0 where it is bare. */
export interface Beneath {
  part: SkinnedPart;
  hidden: Sdf;
}

/** Everything of a man that decides whether his clothes cover him. */
export interface Wearer {
  rig: Rig;
  worn: readonly WornGarment[];
  beneath: readonly Beneath[];
  /** How far up under his other garment a place on the one he wears underneath was cut to be, in metres. */
  upOver: Sdf;
  /** What isn't in his parts, in round shapes: his neck and his head, which close his collar. */
  head: readonly BodyPart[];
}

export interface Man extends Mover {
  dressedIn: (parts: unknown) => Wearer;
}

/** Wide enough for his trunk, which only a collar or a hem shows. */
const TRUNK = 0.19;
const FAR_UP = 1;
const FOREARM = limb('forearmL', 'handL');

const underCottons: Sdf = (x, y, z) => {
  const isLeg = y < 0.98 && Math.abs(x) < 0.33;
  const onArm = UPPER_ARM.at(x, y, z);
  const upSleeve = Math.abs(x) < TRUNK ? FAR_UP : x > 0 ? LEFT_SLEEVE - onArm.down : ROLL_END - alongRoll(onArm);
  return Math.min(isLeg ? aboveHem(y, z) : upSleeve, -aboveCollar(x, y, z));
};
const upCuff: Sdf = (x, y, z) => FOREARM.length - FOREARM.at(x, y, z).down;
/** Its neckband shows in the open collar, and in front as much of it as the zip leaves. */
const underJacket: Sdf = (x, y, z) => (z > 0 ? 0 : -aboveSeam(x, y, z));

const neckOf = (body: readonly BodyPart[]) => body.filter(({ bone }) => bone === 'neck');

const NO6TNA: Man = {
  moves: NO6TNAS, guards: 'R', stature: NO6TNAS_STATURE,
  dressedIn: (made) => {
    const parts = made as No6tnasParts;
    return { rig: createNo6tnasRig(parts.hands), worn: wornByNo6tna(parts), beneath: [{ part: parts.skin, hidden: underCottons }], upOver: (_x, y) => y - SHIRT_HEM, head: [...neckOf(NO6TNAS_BODY), NO6TNAS_SKULL] };
  },
};
const XIAO_PANG: Man = {
  moves: XIAO_PANGS, guards: 'L', stature: XIAO_PANGS_STATURE,
  dressedIn: (made) => {
    const parts = made as XiaoPangsParts;
    const hands = [parts.handL, parts.handR].map((part) => ({ part, hidden: upCuff }));
    return { rig: createXiaoPangsRig(), worn: wornByXiaoPang(parts), beneath: [...hands, { part: parts.tShirt, hidden: underJacket }], upOver: (_x, y) => y - JACKET_HEM, head: [...neckOf(XIAO_PANGS_BODY), XIAO_PANGS_SKULL] };
  },
};

/** The two of them, each with the other. */
export const MEN: Record<string, { man: Man; other: Man }> = { no6tna: { man: NO6TNA, other: XIAO_PANG }, 'xiao-pang': { man: XIAO_PANG, other: NO6TNA } };
