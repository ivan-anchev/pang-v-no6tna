import { limb, type OnLimb } from '../../../character/body/limb';

/** Where the right sleeve is pushed up to, which the shirt and the bare arm both go by. */

/** How much further up it lies on top of the shoulder than in the armpit, either way from the middle, in metres. */
export const ROLL_SLANT = 0.022;
/** Where it ends, in metres down his arm from the shoulder joint. */
export const ROLL_END = 0.03;

export const UPPER_ARM = limb('upperArmL', 'forearmL');

/** How far down the arm a place is, measured along the slant. */
export const alongRoll = ({ down, out, away }: OnLimb) => down + (ROLL_SLANT * out) / away;
