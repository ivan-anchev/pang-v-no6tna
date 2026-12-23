import { clamp, smin, smoothstep, taperedCapsule, type Sdf, type Vec3 } from '../../geometry/sdf';
import type { Bounds } from '../../geometry/surface-nets';
import { BIND_JOINTS } from '../rig/skeleton';

/** How a garment is cut: its shape around the bind pose, its openings, and where fabric is spare or sewn. */
export interface GarmentPattern {
  shape: Sdf;
  bounds: Bounds;
  /** Positive where the garment has been cut away. */
  cut: Sdf;
  /** How much longer than the shape the fabric is, across and along the limb. */
  slack: (x: number, y: number, z: number) => { along: number; across: number };
  /** 1 where elastic or a seam keeps the cloth on the body, 0 where it hangs free. */
  hold: Sdf;
  /** Distance to the nearest sewn line, with opposite signs on its two sides. */
  seam: Sdf;
  /** 1 on ribbed knit, with the angle round the opening that the ribs count. */
  rib: (x: number, y: number, z: number) => { amount: number; angle: number };
  /** Extra room over the hips and thighs for clothes worn underneath. */
  overHips: number;
  /** Direction the knit runs: down the body, or down a sleeve. */
  grain: (x: number, y: number, z: number) => Vec3;
}

export const HOODIE_HEM = 0.93;
const HEM_RIB = 0.065;
const CUFF_RIB = 0.062;
const TROUSER_CUFF = 0.105;
const TROUSER_WAIST = 0.995;

/** A trace of the cut shape keeps loose fabric from creeping while the drape settles. */
const SHAPE_MEMORY = 0.012;

const J = BIND_JOINTS;
const SHOULDER = J.upperArmL;
const ELBOW = J.forearmL;
const WRIST = J.handL;
const ARM: Vec3 = normalize([WRIST[0] - SHOULDER[0], WRIST[1] - SHOULDER[1], WRIST[2] - SHOULDER[2]]);
const SLEEVE_LENGTH = Math.hypot(WRIST[0] - SHOULDER[0], WRIST[1] - SHOULDER[1], WRIST[2] - SHOULDER[2]) - 0.002;

/** Distance down the arm from the shoulder joint, for either arm. */
function downSleeve(x: number, y: number, z: number): number {
  return (Math.abs(x) - SHOULDER[0]) * ARM[0] + (y - SHOULDER[1]) * ARM[1] + (z - SHOULDER[2]) * ARM[2];
}

function sleeve(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  const toCuff = SLEEVE_LENGTH - downSleeve(x, y, z);
  const gather = 1 - smoothstep(CUFF_RIB * 0.75, CUFF_RIB + 0.055, toCuff);
  const upper = taperedCapsule(ax, y, z, 0.15, 1.458, -0.012, ELBOW[0], ELBOW[1], ELBOW[2], 0.094, 0.076);
  const lower = taperedCapsule(ax, y, z, ELBOW[0], ELBOW[1], ELBOW[2], 0.61, 0.998, -0.012, 0.076, 0.058);
  return smin(upper, lower, 0.03) + gather * 0.026;
}

function torso(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  // Boxy sweatshirt body: chest, then straight down over the belly to a gathered hem.
  let d = taperedCapsule(ax, y, z, 0, 1.36, 0.002, 0.095, 1.36, 0.0, 0.155, 0.152);
  d = smin(d, taperedCapsule(ax, y, z, 0, 1.17, 0.044, 0.085, 1.17, 0.036, 0.177, 0.168), 0.09);
  d = smin(d, taperedCapsule(ax, y, z, 0, 1.04, 0.044, 0.09, 1.04, 0.024, 0.178, 0.166), 0.09);
  d = smin(d, taperedCapsule(ax, y, z, 0.03, 1.502, -0.025, 0.155, 1.466, -0.018, 0.062, 0.076), 0.06);
  d = smin(d, taperedCapsule(ax, y, z, 0, 0.9, -0.01, 0.092, 0.9, -0.012, 0.168, 0.162), 0.05);
  const gather = 1 - smoothstep(HOODIE_HEM + HEM_RIB * 0.7, HOODIE_HEM + HEM_RIB + 0.05, y);
  return d + gather * 0.008;
}

/** 0 on the body of the hoodie, 1 down the sleeve, switching at the drop-shoulder seam. */
function armhole(x: number, y: number, z: number): number {
  return downSleeve(x, y, z) - 0.005 - 0.12 * smoothstep(1.5, 1.38, y) * 0.35;
}

const NECK_HOLE: Sdf = (x, y, z) => 0.092 - taperedCapsule(x, y, z, 0, 1.49, 0.02, 0, 1.75, -0.02, 0, 0);

export const HOODIE: GarmentPattern = {
  shape: (x, y, z) => smin(torso(x, y, z), sleeve(x, y, z), 0.05),
  bounds: { min: [-0.7, 0.84, -0.26], max: [0.7, 1.68, 0.3] },
  cut: (x, y, z) => Math.max(HOODIE_HEM - y, downSleeve(x, y, z) - SLEEVE_LENGTH, NECK_HOLE(x, y, z)),
  slack: (x, y, z) => {
    const onSleeve = smoothstep(0.02, 0.12, downSleeve(x, y, z));
    const { amount } = hoodieRib(x, y, z);
    return {
      along: 1 + (1 - amount) * (0.03 + 0.04 * onSleeve),
      across: 1 + (1 - amount) * 0.02,
    };
  },
  hold: (x, y, z) => {
    const cuff = smoothstep(CUFF_RIB, CUFF_RIB * 0.6, SLEEVE_LENGTH - downSleeve(x, y, z));
    const hem = smoothstep(HEM_RIB * 0.9, HEM_RIB * 0.4, y - HOODIE_HEM);
    const neck = smoothstep(-0.045, -0.015, NECK_HOLE(x, y, z));
    return clamp(Math.max(cuff * 0.6, hem * 0.35, neck, SHAPE_MEMORY), 0, 1);
  },
  seam: (x, y, z) =>
    nearestSeam(
      armhole(x, y, z),
      y - HOODIE_HEM - HEM_RIB,
      SLEEVE_LENGTH - CUFF_RIB - downSleeve(x, y, z),
      kangarooPocket(x, y, z),
    ),
  rib: hoodieRib,
  overHips: 0.026,
  grain: (x, y, z) => (armhole(x, y, z) > 0 ? [ARM[0] * Math.sign(x), ARM[1], ARM[2]] : [0, -1, 0]),
};

function hoodieRib(x: number, y: number, z: number): { amount: number; angle: number } {
  const down = downSleeve(x, y, z);
  if (down > SLEEVE_LENGTH - CUFF_RIB - 0.02) {
    const outward = (Math.abs(x) - SHOULDER[0]) * -ARM[1] + (y - SHOULDER[1]) * ARM[0];
    return { amount: smoothstep(CUFF_RIB + 0.002, CUFF_RIB - 0.002, SLEEVE_LENGTH - down), angle: Math.atan2(z - SHOULDER[2], outward) };
  }
  return { amount: smoothstep(HEM_RIB + 0.002, HEM_RIB - 0.002, y - HOODIE_HEM), angle: Math.atan2(x, z) };
}

/** Outline of the front pouch pocket: slanted hand openings either side of a stitched top edge. */
function kangarooPocket(x: number, y: number, z: number): number {
  if (z < 0.02) return 1;
  const ax = Math.abs(x);
  const slant = stitchedWithin((ax - 0.155) * 0.86 + (y - 1.02) * 0.5, Math.max(1.02 - y, y - 1.135));
  const top = stitchedWithin(y - 1.135, ax - 0.088);
  return nearestSeam(slant, top);
}

const HIP = J.thighL;
const KNEE = J.shinL;
const ANKLE = J.footL;

function trouserLeg(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  const gather = 1 - smoothstep(TROUSER_CUFF + 0.03, TROUSER_CUFF + 0.09, y);
  let d = taperedCapsule(ax, y, z, HIP[0] + 0.024, 0.86, -0.008, KNEE[0] + 0.004, KNEE[1], KNEE[2] - 0.004, 0.118, 0.1);
  d = smin(d, taperedCapsule(ax, y, z, KNEE[0] + 0.004, KNEE[1], KNEE[2] - 0.004, ANKLE[0], 0.05, ANKLE[2] - 0.006, 0.1, 0.094), 0.03);
  return d + gather * 0.028;
}

export const TROUSERS: GarmentPattern = {
  shape: (x, y, z) => {
    const ax = Math.abs(x);
    let seat = taperedCapsule(ax, y, z, 0, 1.0, 0.004, 0.08, 1.0, -0.01, 0.136, 0.133);
    seat = smin(seat, taperedCapsule(ax, y, z, 0.02, 0.9, -0.03, 0.09, 0.9, -0.04, 0.135, 0.13), 0.05);
    return smin(seat, trouserLeg(x, y, z), 0.045);
  },
  bounds: { min: [-0.36, 0.0, -0.24], max: [0.36, 1.2, 0.24] },
  cut: (_x, y) => Math.max(TROUSER_CUFF - y, y - TROUSER_WAIST),
  slack: (_x, y) => {
    const free = smoothstep(TROUSER_CUFF + 0.02, TROUSER_CUFF + 0.05, y) * smoothstep(0.95, 0.88, y);
    const lowerLeg = smoothstep(0.62, 0.3, y);
    return { along: 1 + free * (0.03 + 0.045 * lowerLeg), across: 1 + free * 0.02 };
  },
  hold: (_x, y) => Math.max(SHAPE_MEMORY, smoothstep(TROUSER_CUFF + 0.035, TROUSER_CUFF + 0.01, y) * 0.5, smoothstep(0.93, 0.965, y)),
  seam: (x, y, z) => {
    const ax = Math.abs(x);
    const outseam = y < 0.8 && ax > KNEE[0] ? z + 0.012 : 1;
    const pocket = z > -0.02 && y > 0.8 ? stitchedWithin(Math.hypot((ax - 0.25) * 1.1, (y - 0.99) * 0.75) - 0.115, 0.82 - y) : 1;
    return nearestSeam(outseam, pocket, y - TROUSER_CUFF - 0.035);
  },
  rib: (x, y, z) => ({
    amount: smoothstep(TROUSER_CUFF + 0.037, TROUSER_CUFF + 0.033, y),
    angle: Math.atan2(Math.abs(x) - ANKLE[0], z - ANKLE[2]),
  }),
  overHips: 0,
  grain: () => [0, -1, 0],
};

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
