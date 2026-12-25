import { bindToBody } from '../../../character/body/body-part';
import { inCuttingStance, withArmRaised } from '../../../character/body/cutting-stance';
import { bindNeck } from '../../../character/body/neck';
import type { GarmentPattern } from '../../../character/outfit/pattern';
import { mixWeights } from '../../../character/rig/skinning';
import { BIND_JOINTS } from '../../../character/rig/skeleton';
import { clamp, length, lerp, smin, smoothstep, taperedCapsule, type Vec3 } from '../../../geometry/sdf';
import { BODY } from '../body/build';
import { aboveCollar } from './collar';
import { LEFT_SLEEVE, ROLL_END, ROLL_SLANT } from './sleeves';
import { NECK } from '../head-seat';

const HEM = 0.915;
/** A raised thigh pushes the shirt's hem up; it doesn't carry it along. */
const ABOVE_LEGS = BODY.filter(({ bone }) => !/^(thigh|shin|foot)/.test(bone));
const NECKBAND = 0.019;
/** Over 2, the outline of his neck is fuller than an ellipse: it makes room for the ends of his collarbones in front, and behind for the muscles that run down to his shoulders. */
const NECK_FULLNESS = { front: 2.5, behind: 2.35 };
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
/** How far a place is from the middle of the right arm, and which way round it: 1 on top of the arm, -1 in his armpit. */
function roundArm(x: number, y: number, z: number): { away: number; onTop: number } {
  const [out, up, forward] = [-x - SHOULDER[0], y - SHOULDER[1], z - SHOULDER[2]];
  const top = up * ARM[0] - out * ARM[1];
  const away = Math.max(0.03, Math.hypot(top, forward));
  return { away, onTop: top / away };
}
/** Distance past the end of a sleeve. His side and his hips, which lie as far down as his arm does, are never past it. */
function pastSleeve(x: number, y: number, z: number): number {
  if (x > 0) return Math.min(downSleeve(x, y, z) - LEFT_SLEEVE, x - 0.2, y - 1.2);
  const { away, onTop } = roundArm(x, y, z);
  return Math.min(downSleeve(x, y, z) + ROLL_SLANT * onTop - ROLL_END, 0.088 - away);
}

/** Distance from the sleeve of cloth round the bottom of his neck. */
function neckColumn(x: number, z: number): number {
  const [halfWidth, depth] = [0.0585, 0.056];
  const full = lerp(NECK_FULLNESS.behind, NECK_FULLNESS.front, smoothstep(-0.03, 0.01, z));
  return ((Math.abs(x / halfWidth) ** full + Math.abs((z + 0.01) / depth) ** full) ** (1 / full) - 1) * depth;
}
/** The cloth follows his neck as it spreads into his collarbones and shoulders. It is a little looser in front and at the nape than at the sides, where any gap shows against his shoulder. */
function neckline(x: number, y: number, z: number): number {
  const loose = 0.012 * smoothstep(0, 0.04, z) + 0.006 * smoothstep(-0.03, -0.055, z);
  return neckColumn(x, z) - 0.75 * clamp(loose - aboveCollar(x, y, z), 0, 0.045) - 0.002;
}
const nearNeck = (x: number, y: number, z: number) => smoothstep(0.05, 0.035, neckColumn(x, z)) * smoothstep(-0.05, -0.02, aboveCollar(x, y, z));

/** Pushed up, the sleeve's hem is stretched over his shoulder and grips it: how much shorter it is than what it goes round. */
const ROLL_PULLS = 0.2;
const nearRoll = (x: number, y: number, z: number) => (x < 0 ? smoothstep(-0.035, -0.012, pastSleeve(x, y, z)) : 0);

function torso(x: number, y: number, z: number): number {
  let d = taperedCapsule(x, y, z, 0, 1.375, -0.002, 0.075, 1.37, -0.006, 0.127, 0.119);
  d = smin(d, taperedCapsule(x, y, z, 0, 1.17, 0.02, 0.08, 1.17, 0.014, 0.121, 0.117), 0.09);
  d = smin(d, taperedCapsule(x, y, z, 0, 1.03, 0.026, 0.07, 1.03, 0.014, 0.126, 0.122), 0.08);
  d = smin(d, taperedCapsule(x, y, z, 0, 0.88, 0.018, 0.056, 0.88, 0.01, 0.119, 0.118), 0.06);
  return smin(d, taperedCapsule(x, y, z, 0.045, 1.492, -0.034, 0.17, 1.448, -0.015, 0.051, 0.067), 0.05);
}

/** A loose sleeve widens towards its hem; a rolled one is pulled tight over the shoulder. */
function sleeve(x: number, y: number, z: number, ofLeft: boolean): number {
  const [top, bottom] = ofLeft ? [0.074, 0.083] : [0.071, 0.064];
  return taperedCapsule(x, y, z, 0.165, 1.44, -0.014, ELBOW[0], ELBOW[1], ELBOW[2], top, bottom);
}

/** Distance past the seam a sleeve is set in with. */
const armhole = (x: number, y: number) => Math.abs(x) - 0.205 - 0.05 * smoothstep(1.42, 1.24, y);

export const T_SHIRT: GarmentPattern = {
  body: BODY,
  shape: (x, y, z) => smin(smin(torso(Math.abs(x), y, z), sleeve(Math.abs(x), y, z, x > 0), 0.045), neckline(x, y, z) + Math.max(0, 1.45 - y), 0.012),
  mesh: 0.0104,
  bounds: { min: [-0.5, 0.8, -0.22], max: [0.62, 1.63, 0.22] },
  cut: (x, y, z) => Math.max(HEM - y, pastSleeve(x, y, z), Math.min(aboveCollar(x, y, z), 0.02 - neckColumn(x, z))),
  slack: (x, y, z) => {
    const spare = 1 - nearNeck(x, y, z);
    const onSleeve = smoothstep(0, 0.08, downSleeve(x, y, z));
    return { along: 1 + spare * (0.03 + 0.02 * onSleeve), across: 1 + spare * 0.03 - ROLL_PULLS * nearRoll(x, y, z) };
  },
  // Any softer, and it gathers into many small folds instead of a few long ones.
  firmness: (x, y, z) => lerp(0.45, 0.4, nearNeck(x, y, z)),
  hold: (x, y, z) => Math.max(nearNeck(x, y, z), 0.12 * nearRoll(x, y, z), SHAPE_MEMORY),
  give: (x, y, z) => {
    const onShoulders = smoothstep(1.42, 1.48, y) * smoothstep(0.1, 0, downSleeve(x, y, z));
    return lerp(lerp(0.018, 0.04, smoothstep(1.4, 1.0, y)), 0.008, onShoulders);
  },
  tucked: () => 0,
  // Any wider, and the side turned in would come through such thin cloth where it ripples.
  hem: () => 0.35,
  hemThickness: 0.28,
  evenEdges: 0.022,
  seam: (x, y, z) => nearestSeam(
    armhole(x, y),
    y - HEM - 0.02,
    x > 0 && y > 1.2 ? -pastSleeve(x, y, z) - 0.02 : 1,
    aboveCollar(x, y, z) + NECKBAND + 0.4 * Math.max(0, neckColumn(x, z) - 0.04),
    // Over the shoulders, from the neck to the sleeve.
    y > 1.45 && Math.abs(x) > 0.08 ? z + 0.022 : 1,
  ),
  zip: () => ({ across: 1, parted: -1 }),
  rib: (x, y, z) => ({
    amount: smoothstep(-NECKBAND - 0.001, -NECKBAND + 0.001, aboveCollar(x, y, z)) * smoothstep(0.05, 0.04, neckColumn(x, z)),
    angle: 3 * Math.atan2(x, z + 0.01),
  }),
  strips: [],
  pushedUp: {
    middle: [-SHOULDER[0], SHOULDER[1], SHOULDER[2]],
    down: [-ARM[0], ARM[1], ARM[2]],
    top: [ARM[1], ARM[0], 0],
    edge: (onTop) => ROLL_END - ROLL_SLANT * onTop,
    // The folds run together in his armpit.
    reach: (onTop) => lerp(0.014, 0.055, smoothstep(-0.7, 0.2, onTop)),
  },
  bind: (positions) => mixWeights(bindToBody(positions, inCuttingStance(ABOVE_LEGS)), bindNeck(positions, NECK), (v) => (
    nearNeck(positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!)
  )),
  pressed: 8,
  overHips: 0.02,
  grain: (x, y) => (armhole(x, y) > 0 ? [ARM[0] * Math.sign(x), ARM[1], ARM[2]] : [0, -1, 0]),
};

function nearestSeam(...signed: number[]): number {
  return signed.reduce((nearest, seam) => (Math.abs(seam) < Math.abs(nearest) ? seam : nearest));
}
