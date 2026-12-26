import { limb, type OnLimb } from '../../../character/body/limb';

/** Where his sleeves end, which the shirt and his bare arms both go by. He pushed the right one up. */

/** How far down his arm the left one comes, in metres from the shoulder joint. */
export const LEFT_SLEEVE = 0.185;

/** How much further up the right one lies on top of the shoulder than in the armpit, either way from the middle, in metres. */
export const ROLL_SLANT = 0.012;
/** Where the right one ends, in metres down his arm from the shoulder joint: he shoved it right up onto the shoulder. */
export const ROLL_END = 0.012;

export const UPPER_ARM = limb('upperArmL', 'forearmL');

/** How far down the arm a place is, measured along the slant. */
export const alongRoll = ({ down, out, away }: OnLimb) => down + (ROLL_SLANT * out) / away;
