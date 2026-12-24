import { bindToBody } from '../../../character/body/body-part';
import { inCuttingStance, withArmRaised } from '../../../character/body/cutting-stance';
import { bindNeck } from '../../../character/body/neck';
import type { GarmentPattern } from '../../../character/outfit/pattern';
import { mixWeights } from '../../../character/rig/skinning';
import { BIND_JOINTS } from '../../../character/rig/skeleton';
import { clamp, length, lerp, smin, smoothstep, taperedCapsule, type Vec3 } from '../../../geometry/sdf';
import { BODY } from '../body/build';

const HEM = 0.885;
/** How far down his arm each sleeve comes, in metres from the shoulder joint. The right one ends inside its own roll: see `rolled-sleeve.ts`. */
const SLEEVES = { left: 0.185, right: 0.035 };
/** A raised thigh pushes the shirt's hem up; it doesn't carry it along. */
const ABOVE_LEGS = BODY.filter(({ bone }) => !/^(thigh|shin|foot)/.test(bone));
const NECKBAND = 0.019;
/** Over 2, the outline of his neck is fuller than an ellipse: it makes room for the muscles that run down to his shoulders. */
const NECK_FULLNESS = 2.4;
/** A trace of the cut shape keeps loose fabric from creeping while the drape settles. */
const SHAPE_MEMORY = 0.02;

const SHOULDER = BIND_JOINTS.upperArmL;
const ELBOW = withArmRaised(BIND_JOINTS.forearmL, 'L');
const UPPER_ARM = length(ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1], ELBOW[2] - SHOULDER[2]);
const ARM: Vec3 = [(ELBOW[0] - SHOULDER[0]) / UPPER_ARM, (ELBOW[1] - SHOULDER[1]) / UPPER_ARM, (ELBOW[2] - SHOULDER[2]) / UPPER_ARM];
/** How far out a sleeve runs for each metre of its length. */
export const SLEEVE_LEAN = ARM[0];

/** Distance down the arm from the shoulder joint, for either arm. */
function downSleeve(x: number, y: number, z: number): number {
  return (Math.abs(x) - SHOULDER[0]) * ARM[0] + (y - SHOULDER[1]) * ARM[1] + (z - SHOULDER[2]) * ARM[2];
}
/** Distance past the end of a sleeve. His side and his hips, which lie as far down as his arm does, are never past it. */
const pastSleeve = (x: number, y: number, z: number) => (
  Math.min(downSleeve(x, y, z) - (x > 0 ? SLEEVES.left : SLEEVES.right), Math.abs(x) - 0.2, y - 1.2)
);

/** Height above the top of the neckband, which lies on his collarbones and rides up at the nape. */
const aboveNeck = (y: number, z: number) => y - 1.521 - 0.32 * (0.07 - z);

/** Distance from the sleeve of cloth round the bottom of his neck. */
function neckColumn(x: number, z: number): number {
  const [halfWidth, depth] = [0.083, 0.08];
  return ((Math.abs(x / halfWidth) ** NECK_FULLNESS + Math.abs((z + 0.018) / depth) ** NECK_FULLNESS) ** (1 / NECK_FULLNESS) - 1) * depth;
}
/** The cloth follows his neck as it spreads into his collarbones and shoulders. */
const neckline = (x: number, y: number, z: number) => neckColumn(x, z) - 0.75 * clamp(0.014 - aboveNeck(y, z), 0, 0.045) - 0.002;
const nearNeck = (x: number, y: number, z: number) => smoothstep(0.05, 0.035, neckColumn(x, z)) * smoothstep(-0.05, -0.02, aboveNeck(y, z));

function torso(x: number, y: number, z: number): number {
  let d = taperedCapsule(x, y, z, 0, 1.375, -0.002, 0.075, 1.37, -0.006, 0.127, 0.119);
  d = smin(d, taperedCapsule(x, y, z, 0, 1.17, 0.012, 0.068, 1.17, 0.009, 0.123, 0.119), 0.09);
  d = smin(d, taperedCapsule(x, y, z, 0, 0.98, 0.011, 0.07, 0.98, 0.007, 0.127, 0.124), 0.08);
  d = smin(d, taperedCapsule(x, y, z, 0, 0.86, 0.008, 0.072, 0.86, 0.005, 0.13, 0.127), 0.05);
  return smin(d, taperedCapsule(x, y, z, 0.05, 1.488, -0.034, 0.17, 1.448, -0.015, 0.057, 0.067), 0.05);
}

/** A loose sleeve widens towards its hem; a rolled one is pulled tight over the shoulder. */
function sleeve(x: number, y: number, z: number, ofLeft: boolean): number {
  const [top, bottom] = ofLeft ? [0.074, 0.083] : [0.071, 0.068];
  return taperedCapsule(x, y, z, 0.165, 1.44, -0.014, ELBOW[0], ELBOW[1], ELBOW[2], top, bottom);
}

/** Distance past the seam a sleeve is set in with. */
const armhole = (x: number, y: number) => Math.abs(x) - 0.205 - 0.05 * smoothstep(1.42, 1.24, y);

export const T_SHIRT: GarmentPattern = {
  body: BODY,
  shape: (x, y, z) => smin(smin(torso(Math.abs(x), y, z), sleeve(Math.abs(x), y, z, x > 0), 0.045), neckline(x, y, z) + Math.max(0, 1.45 - y), 0.02),
  mesh: 0.0118,
  bounds: { min: [-0.5, 0.8, -0.22], max: [0.62, 1.63, 0.22] },
  cut: (x, y, z) => Math.max(HEM - y, pastSleeve(x, y, z), Math.min(aboveNeck(y, z), 0.04 - neckColumn(x, z))),
  slack: (x, y, z) => {
    const spare = 1 - nearNeck(x, y, z);
    const onSleeve = smoothstep(0, 0.08, downSleeve(x, y, z));
    return { along: 1 + spare * (0.015 + 0.03 * onSleeve), across: 1 + spare * 0.03 };
  },
  firmness: (x, y, z) => 0.05 + 0.35 * nearNeck(x, y, z),
  hold: (x, y, z) => Math.max(nearNeck(x, y, z), x < 0 ? 0.9 * smoothstep(-0.05, -0.02, pastSleeve(x, y, z)) : 0, SHAPE_MEMORY),
  give: (x, y, z) => {
    const onShoulders = smoothstep(1.42, 1.48, y) * smoothstep(0.1, 0, downSleeve(x, y, z));
    return lerp(lerp(0.018, 0.04, smoothstep(1.4, 1.0, y)), 0.008, onShoulders);
  },
  tucked: () => 0,
  hem: (x, y, z) => 1 - 0.5 * nearNeck(x, y, z),
  seam: (x, y, z) => nearestSeam(
    armhole(x, y),
    y - HEM - 0.02,
    x > 0 && y > 1.2 ? -pastSleeve(x, y, z) - 0.02 : 1,
    aboveNeck(y, z) + NECKBAND + 0.4 * Math.max(0, neckColumn(x, z) - 0.04),
    // Over the shoulders, from the neck to the sleeve.
    y > 1.45 && Math.abs(x) > 0.08 ? z + 0.022 : 1,
  ),
  zip: () => ({ across: 1, parted: -1 }),
  rib: (x, y, z) => ({
    amount: smoothstep(-NECKBAND - 0.001, -NECKBAND + 0.001, aboveNeck(y, z)) * smoothstep(0.05, 0.04, neckColumn(x, z)),
    angle: 1.6 * Math.atan2(x, z + 0.018),
  }),
  strips: [],
  bind: (positions) => mixWeights(bindToBody(positions, inCuttingStance(ABOVE_LEGS)), bindNeck(positions), (v) => (
    nearNeck(positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!)
  )),
  overHips: 0.008,
  grain: (x, y) => (armhole(x, y) > 0 ? [ARM[0] * Math.sign(x), ARM[1], ARM[2]] : [0, -1, 0]),
};

function nearestSeam(...signed: number[]): number {
  return signed.reduce((nearest, seam) => (Math.abs(seam) < Math.abs(nearest) ? seam : nearest));
}
