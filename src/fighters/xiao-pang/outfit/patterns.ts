import { clamp, lerp, smin, smoothstep, taperedCapsule, type Sdf, type Vec3 } from '../../../geometry/sdf';
import { inCuttingStance, withArmRaised } from '../../../character/body/cutting-stance';
import { bindToFlesh } from '../../../character/body/flesh';
import { BIND_JOINTS } from '../../../character/rig/skeleton';
import { bindTrousers } from '../../../character/outfit/trouser-binding';
import type { GarmentPattern } from '../../../character/outfit/pattern';
import { slitPocket } from '../../../character/outfit/trims';
import { BODY } from '../body/build';
import { ZIP_TOP, aboveSeam, atNeckline, bindOuterwear, insideOpening, neckColumn } from './neckline';

/** A soft, heavy knit folds readily: this only keeps a fold from closing to a crease. */
const KNIT_FIRMNESS = 0.045;
const KNIT_MESH = 0.0116;
export const JACKET_HEM = 0.93;
const HEM_RIB = 0.065;
const CUFF_RIB = 0.062;
/** The line of stitching either side of the zip. */
const ZIP_STITCHING = 0.0195;
/** Above his hip joints by more than a thigh is thick, so that a raised knee never rides over it. The jacket covers it. */
const TROUSER_WAIST = 1.06;

const J = BIND_JOINTS;
const SHOULDER = J.upperArmL;
const ELBOW = withArmRaised(J.forearmL, 'L');
const WRIST = withArmRaised(J.handL, 'L');
const BEYOND_WRIST = withArmRaised([0.61, 0.965, -0.012], 'L');
const ARM: Vec3 = normalize([WRIST[0] - SHOULDER[0], WRIST[1] - SHOULDER[1], WRIST[2] - SHOULDER[2]]);
/** How far out a sleeve runs for each metre of its length. */
export const SLEEVE_LEAN = ARM[0];
const SLEEVE_LENGTH = Math.hypot(WRIST[0] - SHOULDER[0], WRIST[1] - SHOULDER[1], WRIST[2] - SHOULDER[2]) - 0.002;

/** Distance down the arm from the shoulder joint, for either arm. */
function downSleeve(x: number, y: number, z: number): number {
  return (Math.abs(x) - SHOULDER[0]) * ARM[0] + (y - SHOULDER[1]) * ARM[1] + (z - SHOULDER[2]) * ARM[2];
}

function sleeve(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  const toCuff = SLEEVE_LENGTH - downSleeve(x, y, z);
  const gather = 1 - smoothstep(CUFF_RIB * 0.75, CUFF_RIB + 0.055, toCuff);
  const upper = taperedCapsule(ax, y, z, 0.15, 1.43, -0.012, ELBOW[0], ELBOW[1], ELBOW[2], 0.093, 0.0795);
  const lower = taperedCapsule(ax, y, z, ELBOW[0], ELBOW[1], ELBOW[2], ...BEYOND_WRIST, 0.0795, 0.061);
  return smin(upper, lower, 0.03) + gather * 0.02;
}

function torso(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  // Boxy track jacket: over a broad back and chest, then straight down round the belly to a gathered hem.
  let d = taperedCapsule(ax, y, z, 0, 1.36, 0.005, 0.097, 1.355, 0.0, 0.162, 0.1535);
  d = smin(d, taperedCapsule(ax, y, z, 0, 1.18, 0.044, 0.088, 1.18, 0.027, 0.178, 0.163), 0.09);
  d = smin(d, taperedCapsule(ax, y, z, 0, 1.055, 0.04, 0.0925, 1.055, 0.017, 0.1805, 0.1635), 0.09);
  d = smin(d, taperedCapsule(ax, y, z, 0.045, 1.5, -0.027, 0.162, 1.438, -0.018, 0.063, 0.079), 0.06);
  d = smin(d, taperedCapsule(ax, y, z, 0, 0.9, -0.008, 0.093, 0.9, -0.013, 0.169, 0.16), 0.05);
  // In front straight down to the hem: cut in under his belly, its ribbing would face the ground, in the shade of the cloth above.
  d = smin(d, taperedCapsule(ax, y, z, 0, 0.9, 0.03, 0.065, 0.9, 0.012, 0.195, 0.185), 0.04);
  const gather = 1 - smoothstep(JACKET_HEM + HEM_RIB * 0.7, JACKET_HEM + HEM_RIB + 0.05, y);
  return d + gather * 0.008;
}

/** Distance past the seam a sleeve is set in with. The shoulder is cut wide, so it lies a little way down his arm and runs out under it. */
function armhole(x: number, y: number): number {
  return Math.abs(x) - 0.223 - 0.079 * smoothstep(1.44, 1.22, y);
}

/** 1 on the hem of the jacket's body, up to `whole` above its edge, fading out until `none`, in metres. */
const nearHem = (x: number, y: number, whole: number, none: number): number => smoothstep(none, whole, y - JACKET_HEM) * smoothstep(0.31, 0.25, Math.abs(x));

/** The cloth just above his hips is knitted this much shorter than it was cut, all of it up to `whole` above the hem and less up to `none`, in metres. Else it would sag over the ribbing once he stands up straight. */
const SHORTER = { by: 0.2, whole: 0.18, none: 0.32 };
const overRibbing = (x: number, y: number): number => nearHem(x, y, SHORTER.whole, SHORTER.none);

/** 1 on a sleeve round his elbow, fading out towards his shoulder and his cuff. */
function roundElbow(x: number, y: number, z: number): number {
  const down = downSleeve(x, y, z) - downSleeve(...ELBOW);
  return smoothstep(-0.15, -0.09, down) * smoothstep(0.17, 0.1, down) * smoothstep(0, 0.03, armhole(x, y));
}

/** How much of the way back to where it is worn the hem is pulled in front, in each of the simulation's short steps: so little that it drops onto his belly when he lies on his back. Held as firmly as behind, it would stand open over him. */
const HEMS_GRIP_IN_FRONT = 0.0005;

/** Where `places` on the jacket as it was cut, four numbers each, come to lie once its cloth is as short as it was knitted. */
export function asKnitted(places: Float32Array): Float32Array {
  const { by, whole, none } = SHORTER;
  return places.map((value, i) => {
    if (i % 4 !== 1) return value;
    const up = value - JACKET_HEM;
    const into = clamp((none - up) / (none - whole), 0, 1);
    // How much of the cloth above this place is shorter: `overRibbing` added up from here to where it ends.
    const above = (none - whole) * (into ** 3 - into ** 4 / 2) + Math.max(0, whole - up);
    return value + by * above * nearHem(places[i - 1]!, JACKET_HEM, whole, none);
  });
}

/** The body stops just above the seam, inside the collar, and stays open where the zip is. */
const neckHole: Sdf = (x, y, z) => Math.max(Math.min(aboveSeam(x, y, z) - 0.006, 0.03 - neckColumn(x, y, z)), insideOpening(x, y, z));

export const JACKET: GarmentPattern = {
  body: BODY,
  shape: (x, y, z) => smin(smin(torso(x, y, z), sleeve(x, y, z), 0.05), neckColumn(x, y, z), 0.035),
  mesh: KNIT_MESH,
  bounds: { min: [-0.82, 0.8, -0.28], max: [0.82, 1.62, 0.33] },
  cut: (x, y, z) => Math.max(JACKET_HEM - y, downSleeve(x, y, z) - SLEEVE_LENGTH, neckHole(x, y, z)),
  slack: (x, y, z) => {
    const onSleeve = smoothstep(0.02, 0.12, downSleeve(x, y, z));
    const { amount } = jacketRib(x, y, z);
    const spare = (1 - amount) * (1 - alongZip(x, y, z));
    return {
      along: 1 + spare * (0.03 + 0.04 * onSleeve) - SHORTER.by * overRibbing(x, y),
      // The hem's ribbing is knitted a little shorter than the cloth above it, so it grips his hips.
      across: 1 + spare * 0.02 - 0.03 * nearHem(x, y, HEM_RIB - 0.01, HEM_RIB + 0.01),
    };
  },
  firmness: (x, y, z) => KNIT_FIRMNESS + 0.2 * alongZip(x, y, z) + 0.05 * jacketRib(x, y, z).amount + 0.1 * overRibbing(x, y),
  hold: (x, y, z) => {
    const cuff = smoothstep(CUFF_RIB, CUFF_RIB * 0.6, SLEEVE_LENGTH - downSleeve(x, y, z));
    const hem = nearHem(x, y, HEM_RIB * 0.7, HEM_RIB * 1.2) * lerp(0.6, HEMS_GRIP_IN_FRONT, smoothstep(-0.06, 0.04, z));
    return clamp(Math.max(cuff * 0.6, hem, atNeckline(x, y, z)), 0, 1);
  },
  // Sleeves have the most room; over his shoulders the cloth lies on him.
  give: (x, y, z) => lerp(lerp(0.012, 0.034, smoothstep(1.44, 1.2, y)), 0.034, smoothstep(0.02, 0.2, downSleeve(x, y, z))),
  strays: 0.18,
  tucked: () => 0,
  hem: (x, y, z) => 1 - atNeckline(x, y, z),
  hemThickness: 1,
  evenEdges: 0,
  seam: (x, y, z) =>
    nearestSeam(
      armhole(x, y),
      y - JACKET_HEM - HEM_RIB,
      SLEEVE_LENGTH - CUFF_RIB - downSleeve(x, y, z),
      // Up beside the zip, and on along either edge of the opening above it.
      z > 0 ? Math.abs(x) - ZIP_STITCHING - 0.3 * Math.max(0, y - ZIP_TOP) : 1,
    ),
  // The cloth stops under the zip's edges, a little short of the opening. Off the zip the sides still differ, or cloth in between would seem to be on it.
  zip: (x, y, z) => ({ across: z > 0 && y < ZIP_TOP ? x : Math.sign(x) || 1, parted: insideOpening(x, y, z) + 0.0035 }),
  rib: jacketRib,
  strips: [
    ...slitPocket((t) => [0.16 - (t - 0.5) * 0.052, 1.07 + (t - 0.5) * 0.13], 26),
    // Beside the zip the cloth is folded back under itself.
    { line: (t) => [0.0066, lerp(JACKET_HEM + 0.003, ZIP_TOP - 0.004, t)], steps: 90, profile: [[0, 0], [0.0003, 0.0019], [0.0016, 0.0028], [0.0036, 0.0024], [0.0064, 0]] },
  ],
  teeth: { from: JACKET_HEM + 0.006, to: ZIP_TOP - 0.004 },
  bind: (positions) => bindToFlesh(positions, bindOuterwear(positions, inCuttingStance(BODY))),
  // In the crook of his elbow the narrow folds close up, and the shade in them looks like holes in the sleeve.
  pressed: (x, y, z) => 1 + Math.max(12 * overRibbing(x, y), 40 * roundElbow(x, y, z)),
  overHips: 0.018,
  grain: (x, y) => (armhole(x, y) > 0 ? [ARM[0] * Math.sign(x), ARM[1], ARM[2]] : [0, -1, 0]),
};

/** 1 on the closed zip, whose tape keeps the front straight, fading out beside it. */
function alongZip(x: number, y: number, z: number): number {
  return z > 0 && y < ZIP_TOP ? smoothstep(0.045, 0.015, Math.abs(x)) : 0;
}

function jacketRib(x: number, y: number, z: number): { amount: number; angle: number } {
  const down = downSleeve(x, y, z);
  if (down > SLEEVE_LENGTH - CUFF_RIB - 0.02) {
    const outward = (Math.abs(x) - SHOULDER[0]) * -ARM[1] + (y - SHOULDER[1]) * ARM[0];
    return { amount: smoothstep(CUFF_RIB + 0.002, CUFF_RIB - 0.002, SLEEVE_LENGTH - down), angle: Math.atan2(z - SHOULDER[2], outward) };
  }
  // Three times as far round his hips as a wrist, and the ribs are as wide.
  return { amount: smoothstep(HEM_RIB + 0.002, HEM_RIB - 0.002, y - JACKET_HEM), angle: 3 * Math.atan2(x, z) };
}

const HIP = J.thighL;
const KNEE = J.shinL;
const ANKLE = J.footL;

/** Height above the opening round his ankle, which sits on the laces in front and hangs over the heel behind. */
function aboveCuff(y: number, z: number): number {
  return y - 0.098 - 0.26 * (z - ANKLE[2]);
}

/** Cut straight from the thigh to the knee and narrower below it, down to a hem that is drawn in over the shoe. */
function trouserLeg(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  const d = taperedCapsule(ax, y, z, HIP[0] + 0.025, 0.86, -0.008, KNEE[0] + 0.005, KNEE[1], KNEE[2] - 0.005, 0.1195, 0.1);
  return smin(d, taperedCapsule(ax, y, z, KNEE[0] + 0.005, KNEE[1], KNEE[2] - 0.005, ANKLE[0], 0.04, ANKLE[2] + 0.004, 0.1, 0.085), 0.03);
}

/** In front a raised thigh pushes the waistband up under his belly, so there it goes with the thigh. */
const WAISTBAND = { from: 0.9, to: 0.97, distrust: { behind: 0.15, front: 0.015 } };

/** How much shorter than the cloth above it the hem is, so that it closes round his ankle when his foot is off the floor. */
const DRAWN_IN = 0.3;
/** How much of the way back to where it is worn the hem is pulled in each of the simulation's short steps: just enough that it stays below the middle of his shin with his leg in the air. */
const CUFFS_GRIP = 0.0006;

export const TROUSERS: GarmentPattern = {
  body: BODY,
  shape: (x, y, z) => {
    const ax = Math.abs(x);
    let seat = taperedCapsule(ax, y, z, 0, 1.0, 0.0, 0.082, 1.0, -0.009, 0.135, 0.133);
    seat = smin(seat, taperedCapsule(ax, y, z, 0.02, 0.9, -0.032, 0.091, 0.9, -0.043, 0.1345, 0.1305), 0.05);
    return smin(seat, trouserLeg(x, y, z), 0.045);
  },
  mesh: KNIT_MESH,
  bounds: { min: [-0.38, 0.0, -0.26], max: [0.38, 1.22, 0.26] },
  cut: (_x, y, z) => Math.max(-aboveCuff(y, z), y - TROUSER_WAIST),
  slack: (_x, y, z) => {
    const free = smoothstep(0.02, 0.05, aboveCuff(y, z)) * smoothstep(0.95, 0.88, y);
    const overShoe = smoothstep(0.24, 0.14, aboveCuff(y, z));
    const belowKnee = smoothstep(0.42, 0.3, aboveCuff(y, z));
    return { along: 1 + free * (0.004 + 0.07 * belowKnee + 0.1 * overShoe), across: (1 + free * 0.02) * (1 - DRAWN_IN * smoothstep(0.045, 0.005, aboveCuff(y, z))) };
  },
  firmness: () => KNIT_FIRMNESS,
  hold: (_x, y, z) => grippedWaist(y, z) + CUFFS_GRIP * smoothstep(0.12, 0.02, aboveCuff(y, z)),
  // The seat has little room, the legs have plenty, and what is under the jacket and the drawn-in hem have next to none.
  give: (_x, y, z) => 0.004 + 0.012 * smoothstep(0.98, 0.93, y) + 0.016 * smoothstep(0.93, 0.8, y) + 0.013 * smoothstep(0.8, 0.55, y) - 0.033 * smoothstep(0.14, 0.02, aboveCuff(y, z)),
  strays: 0.18,
  tucked: (_x, y) => smoothstep(0.88, 0.95, y),
  hem: () => 1,
  hemThickness: 1,
  evenEdges: 0,
  seam: (x, y, z) => {
    const ax = Math.abs(x);
    const outseam = ax > KNEE[0] ? z + 0.012 : 1;
    const inseam = y < 0.83 && ax < KNEE[0] ? z + 0.012 : 1;
    // The fly was sewn shut, and is only stitched on.
    const middle = Math.min(Math.abs(x) + 0.002, 1) + smoothstep(0.86, 0.84, y);
    return nearestSeam(outseam, inseam, middle, aboveCuff(y, z) - 0.026);
  },
  zip: () => ({ across: 1, parted: -1 }),
  rib: () => ({ amount: 0, angle: 0 }),
  strips: slitPocket((t) => [lerp(0.219, 0.156, t), lerp(0.835, 0.975, t)], 28),
  bind: (positions) => bindTrousers(positions, BODY, WAISTBAND),
  pressed: () => 1,
  overHips: 0,
  grain: () => [0, -1, 0],
};

/**
 * The same trousers for where he crushes them: pressed until only the broad folds are left, and at the seat until none is left to
 * slip out over the hem of his jacket. Everywhere else that would take out the fine ones too.
 */
export const CRUSHED_TROUSERS: GarmentPattern = { ...TROUSERS, pressed: (_x, y, z) => 60 + 240 * overSeat(y, z) };

/** Behind, from under the seat up to where the waistband grips. */
function overSeat(y: number, z: number): number {
  return smoothstep(0.74, 0.8, y) * smoothstep(0.97, 0.9, y) * smoothstep(0.05, 0, z);
}

/** The waistband grips behind and at the sides. In front his belly hangs over it, and a raised thigh pushes it up. */
function grippedWaist(y: number, z: number): number {
  return smoothstep(TROUSER_WAIST - 0.09, TROUSER_WAIST - 0.045, y) * smoothstep(0.06, 0, z);
}

function nearestSeam(...signed: number[]): number {
  return signed.reduce((nearest, seam) => (Math.abs(seam) < Math.abs(nearest) ? seam : nearest));
}

function normalize([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}
