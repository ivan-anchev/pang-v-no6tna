import { withArmRaised } from '../../../character/body/cutting-stance';
import { limb, type OnLimb } from '../../../character/body/limb';
import { BIND_JOINTS } from '../../../character/rig/skeleton';
import type { Vec3 } from '../../../geometry/sdf';
import { normalize, subtract } from '../../../geometry/vec';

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

/** Where his left elbow is as the shirt is cut, and the way his arm runs down to it. */
export const ELBOW = withArmRaised(BIND_JOINTS.forearmL, 'L');
export const ARM: Vec3 = normalize(subtract(ELBOW, BIND_JOINTS.upperArmL));
/** How far out a sleeve runs for each metre of its length. */
export const SLEEVE_LEAN = ARM[0];
