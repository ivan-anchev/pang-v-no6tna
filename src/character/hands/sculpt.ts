import { ellipsoid, roundedBox, smax, smin, smoothstep, sphere, taperedCapsule, type Sdf, type Vec3 } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';
import type { Finger, FingerJoints } from '../rig/skeleton';

/**
 * Hand space is in centimetres from the wrist: a towards the knuckles, b towards the back of the
 * hand (palm is negative), c towards the thumb. Mirroring happens when it is placed on an arm.
 * Hands are sculpted already closed, because a fist bent from an open hand folds badly.
 */
export type HandShape = 'fist' | 'grip';

/** The IQOS lies across the palm in this box, long side along c. The grip is shaped around it. */
export const GRIPPED_BOX = { centre: [7.45, -2.55, 2.85] as Vec3, half: [1.53, 0.82, 6.08] as Vec3, tilt: 0.1 };

interface FingerPose {
  /** Knuckle, two finger joints, then the fingertip. */
  points: readonly [Vec3, Vec3, Vec3, Vec3];
  radii: readonly [number, number, number, number];
}

type HandPose = Record<Finger, FingerPose>;

const FIST: HandPose = {
  index: { points: [[9.0, 0.35, 2.85], [10.35, -4.0, 2.75], [7.6, -4.55, 2.6], [6.7, -2.75, 2.5]], radii: [1.12, 0.98, 0.88, 0.76] },
  middle: { points: [[9.35, 0.5, 0.85], [10.75, -4.15, 0.8], [7.7, -4.85, 0.75], [6.7, -2.9, 0.75]], radii: [1.14, 1.0, 0.9, 0.78] },
  ring: { points: [[8.95, 0.35, -1.15], [10.2, -4.0, -1.1], [7.3, -4.65, -1.05], [6.4, -2.85, -1.0]], radii: [1.08, 0.94, 0.85, 0.74] },
  little: { points: [[8.2, 0.05, -2.95], [9.3, -3.45, -2.85], [6.95, -4.05, -2.75], [6.2, -2.65, -2.65]], radii: [0.98, 0.82, 0.74, 0.66] },
  thumb: { points: [[2.6, -0.9, 2.9], [5.7, -3.3, 4.55], [8.3, -5.5, 3.9], [9.5, -6.0, 1.7]], radii: [1.55, 1.2, 1.08, 0.88] },
};

const GRIP: HandPose = {
  index: { points: [[9.0, 0.35, 2.85], [10.2, -3.6, 3.0], [8.0, -4.35, 3.0], [5.75, -4.0, 2.9]], radii: [1.12, 0.96, 0.87, 0.76] },
  middle: { points: [[9.35, 0.5, 0.85], [10.3, -3.75, 0.95], [7.8, -4.45, 0.95], [5.45, -3.75, 0.9]], radii: [1.14, 0.98, 0.89, 0.78] },
  ring: { points: [[8.95, 0.35, -1.15], [10.0, -3.65, -1.0], [7.55, -4.35, -0.95], [5.3, -3.55, -0.95]], radii: [1.08, 0.93, 0.84, 0.74] },
  little: { points: [[8.2, 0.05, -2.95], [9.45, -3.2, -2.75], [7.3, -4.15, -2.65], [5.45, -3.4, -2.6]], radii: [0.98, 0.82, 0.74, 0.66] },
  thumb: { points: [[2.6, -0.9, 2.9], [5.1, -3.0, 4.75], [7.5, -4.3, 5.35], [9.7, -4.35, 5.0]], radii: [1.55, 1.18, 1.05, 0.85] },
};

const POSES: Record<HandShape, HandPose> = { fist: FIST, grip: GRIP };
const LONG_FINGERS = ['index', 'middle', 'ring', 'little'] as const;

export const FOREARM_INSIDE_SLEEVE = -7;

export function fingerJoints(shape: HandShape): Record<Finger, readonly [Vec3, Vec3, Vec3]> {
  return Object.fromEntries(
    Object.entries(POSES[shape]).map(([finger, { points }]) => [finger, points.slice(0, 3)]),
  ) as unknown as FingerJoints;
}

export function sculptHand(shape: HandShape): Sdf {
  const pose = POSES[shape];
  const nails = nailPlates(shape);
  return (a, b, c) => {
    let d = palm(a, b, c, pose);
    for (const finger of LONG_FINGERS) d = smin(d, digit(a, b, c, pose[finger]), 0.22);
    d = smin(d, thumb(a, b, c, pose.thumb), 0.3);
    for (const nail of nails) d += nailRelief(nail, a, b, c);
    d += skinFolds(a, b, c);
    return shape === 'grip' ? smax(d, -grippedBox(a, b, c), 0.12) : d;
  };
}

/** Which bone a point on the hand should follow, as distances to each finger segment. */
export function digitSegments(shape: HandShape): { finger: Finger; phalanx: 1 | 2 | 3; distance: Sdf }[] {
  return Object.entries(POSES[shape]).flatMap(([finger, { points, radii }]) =>
    ([1, 2, 3] as const).map((phalanx) => ({
      finger: finger as Finger,
      phalanx,
      distance: (a: number, b: number, c: number) =>
        taperedCapsule(a, b, c, ...points[phalanx - 1]!, ...points[phalanx]!, radii[phalanx - 1]!, radii[phalanx]!),
    })),
  );
}

export function sculptPalm(shape: HandShape): Sdf {
  return (a, b, c) => palm(a, b, c, POSES[shape]);
}

function grippedBox(a: number, b: number, c: number): number {
  const { centre, half, tilt } = GRIPPED_BOX;
  const da = a - centre[0], dc = c - centre[2];
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  return roundedBox(da * cos - dc * sin, b - centre[1], dc * cos + da * sin, half[0], half[1], half[2], 0.78) - 0.01;
}

function palm(a: number, b: number, c: number, pose: HandPose): number {
  let d = wrist(a, b, c);
  for (const finger of LONG_FINGERS) {
    const [ka, kb, kc] = pose[finger].points[0];
    d = smin(d, taperedCapsule(a, b, c, 1.2, -0.1, kc * 0.55, ka - 0.3, kb - 0.45, kc * 0.97, 1.15, 1.12), 0.9);
    d = smin(d, sphere(a, b, c, ka - 0.05, kb + 0.16, kc, 1.0), 0.35);
    // Tendon fanning over the back of the hand.
    d = smin(d, taperedCapsule(a, b, c, 2.2, 0.86, kc * 0.35, ka - 1, kb + 0.55, kc * 0.95, 0.14, 0.2), 0.45);
  }
  d = smin(d, ellipsoid(a, b, c, 3.9, -1.35, 2.5, 3.0, 1.5, 1.7), 0.9);
  return smin(d, ellipsoid(a, b, c, 3.7, -1.2, -2.3, 3.4, 1.25, 1.35), 0.9);
}

function wrist(a: number, b: number, c: number): number {
  const spread = 0.78 + 0.08 * smoothstep(-1, -7, a);
  const d = taperedCapsule(a, b, c * spread, FOREARM_INSIDE_SLEEVE - 3, 0, 0, 1, -0.25, 0, 2.75, 2.1);
  return smin(d, sphere(a, b, c, -0.6, 1.05, -2.0, 0.85), 0.8);
}

function digit(a: number, b: number, c: number, { points: [k, p, m, t], radii: [rk, rp, rm, rt] }: FingerPose): number {
  let d = taperedCapsule(a, b, c, ...k, ...p, rk * 0.93, rp * 0.95);
  d = smin(d, sphere(a, b, c, ...p, rp * 1.02), 0.25);
  d = smin(d, taperedCapsule(a, b, c, ...p, ...m, rp * 0.93, rm * 0.95), 0.18);
  d = smin(d, sphere(a, b, c, ...m, rm * 1.01), 0.2);
  d = smin(d, taperedCapsule(a, b, c, ...m, ...t, rm * 0.93, rt), 0.16);
  return knuckleCreases(a, b, c, d, k, p, m);
}

/** Shallow skin folds over the middle joint, on the side facing away from the palm. */
function knuckleCreases(a: number, b: number, c: number, d: number, k: Vec3, p: Vec3, m: Vec3): number {
  const near = Math.hypot(a - p[0], b - p[1], c - p[2]);
  if (near > 1.6 || d > 0.3) return d;
  const along = ((a - p[0]) * (m[0] - k[0]) + (b - p[1]) * (m[1] - k[1])) / Math.hypot(m[0] - k[0], m[1] - k[1]);
  return d + 0.05 * Math.cos(along * 11) * smoothstep(1.5, 0.8, near) * smoothstep(-0.2, 0.05, a - p[0] + 0.3);
}

function thumb(a: number, b: number, c: number, { points: [k, p, m, t], radii: [rk, rp, rm, rt] }: FingerPose): number {
  let d = taperedCapsule(a, b, c, ...k, ...p, rk, rp);
  d = smin(d, taperedCapsule(a, b, c, ...p, ...m, rp * 0.95, rm * 0.96), 0.4);
  d = smin(d, sphere(a, b, c, ...m, rm * 1.02), 0.25);
  return smin(d, taperedCapsule(a, b, c, ...m, ...t, rm * 0.95, rt), 0.2);
}

export interface NailPlate {
  centre: Vec3;
  /** Towards the fingertip, and outwards from the nail bed. */
  along: Vec3;
  up: Vec3;
  halfWidth: number;
  halfLength: number;
}

/** Nails sit on the outer face of each fingertip, away from the bend of the finger. */
export function nailPlates(shape: HandShape): NailPlate[] {
  return Object.entries(POSES[shape]).map(([finger, { points: [, p, m, t], radii }]) => {
    const along = unit([t[0] - m[0], t[1] - m[1], t[2] - m[2]]);
    const previous = unit([m[0] - p[0], m[1] - p[1], m[2] - p[2]]);
    const bend = previous[0] * along[0] + previous[1] * along[1] + previous[2] * along[2];
    const up = unit([previous[0] - along[0] * bend, previous[1] - along[1] * bend, previous[2] - along[2] * bend]);
    const tip = radii[3];
    const width = finger === 'thumb' ? 0.78 : 0.7;
    return {
      centre: [
        t[0] + along[0] * tip * 0.25 + up[0] * tip * 0.93,
        t[1] + along[1] * tip * 0.25 + up[1] * tip * 0.93,
        t[2] + along[2] * tip * 0.25 + up[2] * tip * 0.93,
      ],
      along, up, halfWidth: tip * width, halfLength: tip * 0.85,
    };
  });
}

/** 0 at the middle of a nail, 1 at its edge, more beyond; Infinity away from the nail's face of the finger. */
export function nailEdge({ centre, along, up, halfWidth, halfLength }: NailPlate, a: number, b: number, c: number): number {
  const da = a - centre[0], db = b - centre[1], dc = c - centre[2];
  const square = da * da + db * db + dc * dc;
  if (square > 1.6) return Infinity;
  const height = da * up[0] + db * up[1] + dc * up[2];
  if (height < -0.42) return Infinity;
  const forward = da * along[0] + db * along[1] + dc * along[2];
  const sideways = Math.sqrt(Math.max(0, square - forward * forward - height * height));
  return ((sideways / halfWidth) ** 4 + (forward / halfLength) ** 4) ** 0.25;
}

/** A flat plate sunk into a groove of skin. */
function nailRelief(nail: NailPlate, a: number, b: number, c: number): number {
  const edge = nailEdge(nail, a, b, c);
  if (edge > 1.6) return 0;
  return 0.045 * Math.exp(-((edge - 1.05) ** 2) * 90) - 0.02 * smoothstep(1, 0.9, edge);
}

function skinFolds(a: number, b: number, c: number): number {
  return 0.022 * noise3(a * 1.6, b * 1.6, c * 1.6) + 0.008 * noise3(a * 4.5, b * 4.5, c * 4.5);
}

function unit([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}
