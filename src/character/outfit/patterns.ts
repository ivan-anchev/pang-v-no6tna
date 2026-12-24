import { clamp, lerp, smin, smoothstep, taperedCapsule, type Sdf, type Vec3 } from '../../geometry/sdf';
import type { Bounds } from '../../geometry/surface-nets';
import { CUTTING_BODY, withArmRaised } from '../body/cutting-stance';
import { bindToFlesh } from '../body/flesh';
import { BIND_JOINTS } from '../rig/skeleton';
import type { SkinWeights } from '../rig/skinning';
import { bindTrousers } from './trouser-binding';
import { ZIP_TOP, aboveSeam, atNeckline, bindOuterwear, insideOpening, neckColumn } from './neckline';

/** How a garment is cut: its shape around the cutting stance, its openings, and where fabric is spare or sewn. */
export interface GarmentPattern {
  shape: Sdf;
  bounds: Bounds;
  /** Positive where the garment has been cut away. */
  cut: Sdf;
  /** How much longer than the shape the fabric is, across and along the limb. */
  slack: (x: number, y: number, z: number) => { along: number; across: number };
  /** How strongly the fabric resists folding, from 0 to 1: more along a zip or in doubled ribbing. */
  firmness: Sdf;
  /** 1 where elastic or a seam keeps the cloth on the body, 0 where it hangs free. */
  hold: Sdf;
  /** How far the cloth can swing from the way it hangs, in metres, where nothing holds it. */
  give: Sdf;
  /** 1 where another garment covers it and it lies flat on his hips. */
  tucked: Sdf;
  /** How much of an opening's edge is turned back inside: 1 where it shows, less where another piece covers it. */
  hem: Sdf;
  /** Distance to the nearest sewn line, with opposite signs on its two sides. */
  seam: Sdf;
  /** Distance across from the middle of a closed zip, and how far inside the opening above it; far off where there is none. */
  zip: (x: number, y: number, z: number) => { across: number; parted: number };
  /** 1 on ribbed knit, with the angle round the opening that the ribs count. */
  rib: (x: number, y: number, z: number) => { amount: number; angle: number };
  /** How it follows the body between the poses it was draped in. */
  bind: (positions: Float32Array) => SkinWeights;
  /** Extra room over the hips and thighs for clothes worn underneath. */
  overHips: number;
  /** Direction the knit runs: down the body, or down a sleeve. */
  grain: (x: number, y: number, z: number) => Vec3;
}

const KNIT_FIRMNESS = 0.2;
const JACKET_HEM = 0.93;
const HEM_RIB = 0.065;
const CUFF_RIB = 0.062;
/** The line of stitching either side of the zip. */
const ZIP_STITCHING = 0.013;
/** Above his hip joints by more than a thigh is thick, so that a raised knee never rides over it. The jacket covers it. */
const TROUSER_WAIST = 1.06;

/** A trace of the cut shape keeps loose fabric from creeping while the drape settles. */
const SHAPE_MEMORY = 0.012;

const J = BIND_JOINTS;
const SHOULDER = J.upperArmL;
const ELBOW = withArmRaised(J.forearmL, 'L');
const WRIST = withArmRaised(J.handL, 'L');
const BEYOND_WRIST = withArmRaised([0.61, 0.998, -0.012], 'L');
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
  const upper = taperedCapsule(ax, y, z, 0.15, 1.458, -0.012, ELBOW[0], ELBOW[1], ELBOW[2], 0.089, 0.076);
  const lower = taperedCapsule(ax, y, z, ELBOW[0], ELBOW[1], ELBOW[2], ...BEYOND_WRIST, 0.076, 0.06);
  return smin(upper, lower, 0.03) + gather * 0.02;
}

function torso(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  // Boxy track jacket: chest, then straight down over the belly to a gathered hem.
  let d = taperedCapsule(ax, y, z, 0, 1.36, 0.002, 0.092, 1.36, 0.0, 0.152, 0.147);
  d = smin(d, taperedCapsule(ax, y, z, 0, 1.17, 0.032, 0.078, 1.17, 0.026, 0.163, 0.156), 0.09);
  d = smin(d, taperedCapsule(ax, y, z, 0, 1.04, 0.028, 0.083, 1.04, 0.014, 0.166, 0.157), 0.09);
  d = smin(d, taperedCapsule(ax, y, z, 0.03, 1.502, -0.025, 0.155, 1.466, -0.018, 0.062, 0.076), 0.06);
  d = smin(d, taperedCapsule(ax, y, z, 0, 0.9, -0.012, 0.086, 0.9, -0.014, 0.16, 0.154), 0.05);
  const gather = 1 - smoothstep(JACKET_HEM + HEM_RIB * 0.7, JACKET_HEM + HEM_RIB + 0.05, y);
  return d + gather * 0.008;
}

/** Distance past the seam a sleeve is set in with: straight down from the point of the shoulder, then out under the arm. */
function armhole(x: number, y: number): number {
  return Math.abs(x) - 0.205 - 0.09 * smoothstep(1.46, 1.24, y);
}

/** The body stops just above the seam, inside the collar, and stays open where the zip is. */
const neckHole: Sdf = (x, y, z) => Math.max(Math.min(aboveSeam(x, y, z) - 0.006, 0.03 - neckColumn(x, y, z)), insideOpening(x, y, z));

export const JACKET: GarmentPattern = {
  shape: (x, y, z) => smin(smin(torso(x, y, z), sleeve(x, y, z), 0.05), neckColumn(x, y, z), 0.035),
  bounds: { min: [-0.8, 0.84, -0.26], max: [0.8, 1.62, 0.3] },
  cut: (x, y, z) => Math.max(JACKET_HEM - y, downSleeve(x, y, z) - SLEEVE_LENGTH, neckHole(x, y, z)),
  slack: (x, y, z) => {
    const onSleeve = smoothstep(0.02, 0.12, downSleeve(x, y, z));
    const { amount } = jacketRib(x, y, z);
    const spare = (1 - amount) * (1 - alongZip(x, y, z));
    return {
      along: 1 + spare * (0.03 + 0.04 * onSleeve),
      // The hem's ribbing is knitted shorter than the cloth above it, so it grips his hips and the cloth blouses over it.
      across: 1 + spare * 0.02 - 0.13 * smoothstep(HEM_RIB + 0.01, HEM_RIB - 0.01, y - JACKET_HEM) * (1 - onSleeve),
    };
  },
  firmness: (x, y, z) => KNIT_FIRMNESS + 0.4 * alongZip(x, y, z) + 0.2 * jacketRib(x, y, z).amount,
  hold: (x, y, z) => {
    const cuff = smoothstep(CUFF_RIB, CUFF_RIB * 0.6, SLEEVE_LENGTH - downSleeve(x, y, z));
    const hem = smoothstep(HEM_RIB * 0.9, HEM_RIB * 0.4, y - JACKET_HEM);
    return clamp(Math.max(cuff * 0.6, hem * 0.12, atNeckline(x, y, z), SHAPE_MEMORY), 0, 1);
  },
  // Sleeves have the most room; over his shoulders the cloth lies on him.
  give: (x, y, z) => lerp(lerp(0.012, 0.034, smoothstep(1.44, 1.2, y)), 0.034, smoothstep(0.02, 0.2, downSleeve(x, y, z))),
  tucked: () => 0,
  hem: (x, y, z) => 1 - atNeckline(x, y, z),
  seam: (x, y, z) =>
    nearestSeam(
      armhole(x, y),
      y - JACKET_HEM - HEM_RIB,
      SLEEVE_LENGTH - CUFF_RIB - downSleeve(x, y, z),
      z > 0 ? stitchedWithin(Math.abs(x) - ZIP_STITCHING, y - ZIP_TOP) : 1,
      sidePocket(x, y, z),
    ),
  // The cloth stops under the zip's edges, a little short of the opening.
  zip: (x, y, z) => ({ across: z > 0 && y < ZIP_TOP ? x : 1, parted: insideOpening(x, y, z) + 0.0035 }),
  rib: jacketRib,
  bind: (positions) => bindToFlesh(positions, bindOuterwear(positions, CUTTING_BODY)),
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
  return { amount: smoothstep(HEM_RIB + 0.002, HEM_RIB - 0.002, y - JACKET_HEM), angle: Math.atan2(x, z) };
}

/** A slanted welt pocket low on each side of the front. */
function sidePocket(x: number, y: number, z: number): number {
  if (z < 0.02) return 1;
  const across = (Math.abs(x) - 0.157) * 0.93 + (y - 1.07) * 0.37;
  return stitchedWithin(Math.abs(across) - 0.007, Math.abs(y - 1.07) - 0.065);
}

const HIP = J.thighL;
const KNEE = J.shinL;
const ANKLE = J.footL;

/** Height above the opening round his ankle, which sits on the laces in front and hangs over the heel behind. */
function aboveCuff(y: number, z: number): number {
  return y - 0.1 - 0.42 * (z - ANKLE[2]);
}

function trouserLeg(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  const gather = 1 - smoothstep(0.03, 0.09, aboveCuff(y, z));
  let d = taperedCapsule(ax, y, z, HIP[0] + 0.024, 0.86, -0.008, KNEE[0] + 0.004, KNEE[1], KNEE[2] - 0.004, 0.115, 0.099);
  d = smin(d, taperedCapsule(ax, y, z, KNEE[0] + 0.004, KNEE[1], KNEE[2] - 0.004, ANKLE[0], 0.04, ANKLE[2] - 0.01, 0.099, 0.096), 0.03);
  return d + gather * 0.016 - stackedFolds(x, y, z);
}

/** Broad folds the fabric is cut in: how high over the cuff, how tall and deep, how steeply each slants and where round the leg it is deepest. */
const STACKED_FOLDS = [
  { height: 0.07, breadth: 0.026, depth: 0.02, slant: 0.2, deepest: 0.6 },
  { height: 0.135, breadth: 0.028, depth: 0.017, slant: -0.35, deepest: 3.4 },
  { height: 0.2, breadth: 0.03, depth: 0.012, slant: 0.4, deepest: 1.6 },
] as const;

/** How far his trousers stand out where they stack up over the shoe. Cut like this they buckle there, and not all down his shin. */
function stackedFolds(x: number, y: number, z: number): number {
  const across = Math.sign(x) * (Math.abs(x) - ANKLE[0]);
  const around = Math.atan2(across, z - ANKLE[2]);
  return STACKED_FOLDS.reduce((sum, { height, breadth, depth, slant, deepest }) => {
    const above = (aboveCuff(y, z) - height - slant * across) / breadth;
    return sum + depth * Math.exp(-above * above) * (0.55 + 0.45 * Math.cos(around - deepest));
  }, 0);
}

export const TROUSERS: GarmentPattern = {
  shape: (x, y, z) => {
    const ax = Math.abs(x);
    let seat = taperedCapsule(ax, y, z, 0, 1.0, 0.0, 0.078, 1.0, -0.01, 0.13, 0.128);
    seat = smin(seat, taperedCapsule(ax, y, z, 0.02, 0.9, -0.03, 0.088, 0.9, -0.04, 0.131, 0.127), 0.05);
    return smin(seat, trouserLeg(x, y, z), 0.045);
  },
  bounds: { min: [-0.36, 0.0, -0.24], max: [0.36, 1.2, 0.24] },
  cut: (_x, y, z) => Math.max(-aboveCuff(y, z), y - TROUSER_WAIST),
  slack: (_x, y, z) => {
    const free = smoothstep(0.02, 0.05, aboveCuff(y, z)) * smoothstep(0.95, 0.88, y);
    const overShoe = smoothstep(0.24, 0.14, aboveCuff(y, z));
    return { along: 1 + free * (0.015 + 0.09 * overShoe), across: 1 + free * 0.05 };
  },
  firmness: (_x, y) => KNIT_FIRMNESS + 0.3 * smoothstep(0.6, 0.45, y),
  hold: (_x, y, z) => Math.max(SHAPE_MEMORY, smoothstep(0.035, 0.01, aboveCuff(y, z)) * 0.5, grippedWaist(y, z)),
  // The seat has little room, the legs have plenty, and what is under the jacket has none.
  give: (_x, y) => 0.004 + 0.012 * smoothstep(0.98, 0.93, y) + 0.016 * smoothstep(0.93, 0.8, y) + 0.013 * smoothstep(0.8, 0.55, y),
  tucked: (_x, y) => smoothstep(0.88, 0.95, y),
  hem: () => 1,
  seam: (x, y, z) => {
    const ax = Math.abs(x);
    const outseam = y < 0.8 && ax > KNEE[0] ? z + 0.012 : 1;
    const pocket = z > -0.02 && y > 0.8 ? stitchedWithin(Math.hypot((ax - 0.25) * 1.1, (y - 0.99) * 0.75) - 0.115, 0.82 - y) : 1;
    return nearestSeam(outseam, pocket, aboveCuff(y, z) - 0.03);
  },
  zip: () => ({ across: 1, parted: -1 }),
  rib: (x, y, z) => ({
    amount: smoothstep(0.032, 0.028, aboveCuff(y, z)),
    angle: Math.atan2(Math.abs(x) - ANKLE[0], z - ANKLE[2]),
  }),
  bind: bindTrousers,
  overHips: 0,
  grain: () => [0, -1, 0],
};

/** The waistband grips behind and at the sides. In front his belly hangs over it, and a raised thigh pushes it up. */
function grippedWaist(y: number, z: number): number {
  return smoothstep(TROUSER_WAIST - 0.09, TROUSER_WAIST - 0.045, y) * smoothstep(0.06, 0, z);
}

function nearestSeam(...signed: number[]): number {
  return signed.reduce((nearest, seam) => (Math.abs(seam) < Math.abs(nearest) ? seam : nearest));
}

/** A seam that stops where `outside` turns positive. */
function stitchedWithin(seam: number, outside: number): number {
  return outside > Math.abs(seam) ? outside : seam;
}

function normalize([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}
