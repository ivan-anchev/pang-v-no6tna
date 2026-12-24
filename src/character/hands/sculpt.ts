import { length, clamp, ellipsoid, lerp, roundedBox, smax, smin, smoothstep, taperedCapsule, type Sdf, type Vec3 } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';
import type { Finger, FingerPoints } from '../rig/skeleton';

/**
 * Hand space is in centimetres from the wrist: a towards the knuckles, b towards the back of the
 * hand (palm is negative), c towards the thumb. Mirroring happens when it is placed on an arm.
 * Each shape is sculpted as it is, because a fist bent from an open hand folds badly.
 */
export type HandShape = 'fist' | 'grip' | 'loose';

/** The IQOS lies across the palm in this box, long side along c. The grip is shaped around it. */
export const GRIPPED_BOX = { centre: [7.5, -2.55, 3.3] as Vec3, half: [1.53, 0.82, 6.08] as Vec3, tilt: 0.1 };

interface FingerPose {
  /** Knuckle, two finger joints, then the fingertip. */
  points: readonly [Vec3, Vec3, Vec3, Vec3];
  /** Half the thickness at each point, from the back of the finger to its pad. */
  radii: readonly [number, number, number, number];
}

type LongFinger = Exclude<Finger, 'thumb'>;
type HandPose = Record<Finger, FingerPose>;

/** Half the width of each long finger. Neighbours lie closer than the two halves, so closed fingers press flat together. */
const HALF_WIDTH: Record<LongFinger, number> = { index: 1.1, middle: 1.11, ring: 1.07, little: 0.98 };

/** Thick, soft fingers that hardly narrow from joint to joint: he is a heavy man. */
const LONG_RADII: Record<LongFinger, FingerPose['radii']> = {
  index: [1.16, 1.08, 1.0, 0.88],
  middle: [1.18, 1.1, 1.02, 0.9],
  ring: [1.13, 1.05, 0.98, 0.87],
  little: [1.02, 0.94, 0.88, 0.8],
};

const FIST: HandPose = {
  index: { points: [[8.75, 0.12, 3.15], [10.2, -3.75, 3.05], [7.6, -4.6, 2.9], [6.7, -2.75, 2.8]], radii: LONG_RADII.index },
  middle: { points: [[9.05, 0.28, 1.05], [10.6, -3.85, 1.0], [7.7, -4.75, 0.95], [6.7, -2.9, 0.95]], radii: LONG_RADII.middle },
  ring: { points: [[8.7, 0.15, -1.05], [10.15, -3.75, -1.03], [7.3, -4.6, -0.97], [6.4, -2.85, -0.95]], radii: LONG_RADII.ring },
  little: { points: [[8.0, -0.15, -3.02], [9.3, -3.4, -2.96], [6.95, -4.15, -2.85], [6.2, -2.65, -2.75]], radii: LONG_RADII.little },
  thumb: { points: [[2.7, -1.2, 2.9], [5.5, -3.7, 4.55], [8.1, -6.2, 4.0], [9.55, -6.75, 2.0]], radii: [1.9, 1.38, 1.24, 1.04] },
};

const GRIP: HandPose = {
  index: { points: [[8.75, 0.12, 3.15], [10.25, -3.55, 3.15], [8.0, -4.42, 3.1], [5.75, -4.15, 3.0]], radii: LONG_RADII.index },
  middle: { points: [[9.05, 0.28, 1.05], [10.4, -3.65, 1.05], [7.8, -4.48, 1.02], [5.45, -3.95, 1.0]], radii: LONG_RADII.middle },
  ring: { points: [[8.7, 0.15, -1.05], [10.15, -3.55, -1.03], [7.55, -4.42, -1.0], [5.3, -3.8, -0.97]], radii: LONG_RADII.ring },
  little: { points: [[8.0, -0.15, -3.02], [9.5, -3.15, -2.93], [7.3, -4.15, -2.87], [5.45, -3.6, -2.8]], radii: LONG_RADII.little },
  thumb: { points: [[2.7, -1.2, 2.9], [5.0, -3.25, 4.85], [7.4, -4.58, 5.5], [9.6, -4.45, 5.25]], radii: [1.9, 1.36, 1.22, 1.0] },
};

/** The same fingers as in the fist, let go: they hang half curled, the little one most. */
const LOOSE: HandPose = {
  index: letGo('index', [0.5, 0.62, 0.34]),
  middle: letGo('middle', [0.6, 0.7, 0.4]),
  ring: letGo('ring', [0.68, 0.76, 0.42]),
  little: letGo('little', [0.72, 0.74, 0.44]),
  thumb: along(FIST.thumb, [[2.95, -1.75, 2.1], [3.2, -1.5, 0.35], [2.4, -0.75, -0.35]]),
};

/** A finger of the fist straightened until each joint folds this far towards the palm, in radians. */
function letGo(finger: LongFinger, folds: Vec3): FingerPose {
  const { points } = FIST[finger];
  let fold = 0;
  return along(FIST[finger], folds.map((further, i): Vec3 => {
    fold += further;
    const [from, to] = [points[i]!, points[i + 1]!];
    const reach = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [reach * Math.cos(fold), -reach * Math.sin(fold), to[2] - from[2]];
  }));
}

/** The same finger from the same knuckle, its phalanges as long as they were but pointing other ways. */
function along({ points, radii }: FingerPose, ways: readonly Vec3[]): FingerPose {
  const placed: Vec3[] = [points[0]];
  ways.forEach((way, i) => {
    const [from, to, at] = [points[i]!, points[i + 1]!, placed[i]!];
    const stretch = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / Math.hypot(...way);
    placed.push([at[0] + way[0] * stretch, at[1] + way[1] * stretch, at[2] + way[2] * stretch]);
  });
  return { points: placed as unknown as FingerPose['points'], radii };
}

const POSES: Record<HandShape, HandPose> = { fist: FIST, grip: GRIP, loose: LOOSE };
const LONG_FINGERS = ['index', 'middle', 'ring', 'little'] as const;

export const FOREARM_INSIDE_SLEEVE = -7;

/** Knuckle, two finger joints and the fingertip, per finger. */
export function fingerPoints(shape: HandShape): FingerPoints {
  return Object.fromEntries(Object.entries(POSES[shape]).map(([finger, { points }]) => [finger, points])) as FingerPoints;
}

export function sculptHand(shape: HandShape): Sdf {
  const pose = POSES[shape];
  const nails = nailPlates(shape);
  return (a, b, c) => {
    const fingers = LONG_FINGERS.map((finger) => longFinger(a, b, c, pose[finger], HALF_WIDTH[finger]));
    // Skin runs smoothly over the knuckles; past them the fingers are separate and only press together.
    const atKnuckles = smoothstep(-1.6, 0.3, b);
    let d = palm(a, b, c);
    d = smin(d, fingers.reduce((near, finger) => smin(near, finger, lerp(0.16, 0.7, atKnuckles))), lerp(0.18, 1.3, atKnuckles));
    d = smin(d, thumb(a, b, c, pose.thumb), lerp(0.2, 1.1, smoothstep(6.4, 4, a)));
    if (shape === 'fist') d = smin(d, curledFlesh(a, b, c), 0.5);
    for (const nail of nails) d += nailRelief(nail, a, b, c);
    d += skinFolds(a, b, c) + wristFolds(a, b, c);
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

function grippedBox(a: number, b: number, c: number): number {
  const { centre, half, tilt } = GRIPPED_BOX;
  const da = a - centre[0], dc = c - centre[2];
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  return roundedBox(da * cos - dc * sin, b - centre[1], dc * cos + da * sin, half[0], half[1], half[2], 0.78) - 0.01;
}

/** Wrist, back and heel of the hand as one padded slab, arched across, with no bones or tendons showing. */
export function palm(a: number, b: number, c: number): number {
  const down = smoothstep(-1.5, 6.5, a);
  const sleeve = smoothstep(-1, -7, a);
  const halfWidth = lerp(3.05, 4.1, down) + 0.35 * sleeve;
  const halfThickness = lerp(2.4, 1.55, down) + 0.3 * sleeve;
  const arch = 0.03 * c * c * down;
  const across = roundedRectangle(b + lerp(0.15, 0.4, down) + arch, c - 0.08 * down, halfThickness, halfWidth, lerp(2.2, 1.4, down));
  let d = smax(across, a - 8.5, 1.8);
  d = smin(d, ellipsoid(a, b, c, 3.9, -1.75, 2.55, 3.3, 1.75, 1.95), 1.2);
  return smin(d, ellipsoid(a, b, c, 3.8, -1.6, -2.35, 3.7, 1.6, 1.65), 1.2);
}

function roundedRectangle(x: number, y: number, halfX: number, halfY: number, rounding: number): number {
  const qx = Math.abs(x) - halfX + rounding, qy = Math.abs(y) - halfY + rounding;
  return length(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rounding;
}

/** So far from a finger's side that nothing blends with it any more, in centimetres. */
const OUT_OF_REACH = 1.5;

/** How far to the side of the whole finger's middle line a point is, at least. */
function asideFrom([a, b, c, d]: FingerPose['points'], side: number): number {
  return Math.max(Math.min(a[2], b[2], c[2], d[2]) - side, side - Math.max(a[2], b[2], c[2], d[2]));
}

/** A finger bends in its own flat slice of the hand, so its sides can lie against its neighbours. */
function longFinger(a: number, b: number, c: number, { points, radii }: FingerPose, halfWidth: number): number {
  const beside = asideFrom(points, c) - halfWidth;
  if (beside > OUT_OF_REACH) return beside;
  let profile = Infinity;
  let sideways = 0;
  let total = 0;
  for (let phalanx = 0; phalanx < 3; phalanx++) {
    const from = points[phalanx]!, to = points[phalanx + 1]!;
    const da = to[0] - from[0], db = to[1] - from[1];
    const t = clamp(((a - from[0]) * da + (b - from[1]) * db) / (da * da + db * db), 0, 1);
    const padding = 0.07 * Math.sin(Math.PI * t);
    const d = length(a - from[0] - da * t, b - from[1] - db * t) - lerp(radii[phalanx]!, radii[phalanx + 1]!, t) - padding;
    profile = smin(profile, d, 0.35);
    const narrowed = lerp(1, 0.92, smoothstep(1.6, 3, phalanx + t));
    // Where the finger folds back on itself, its sides pass gradually from one segment to the next.
    const pull = Math.exp(-clamp(d, -1.2, 20) * 5);
    sideways += pull * (Math.abs(c - lerp(from[2], to[2], t)) - halfWidth * narrowed);
    total += pull;
  }
  return smax(profile, sideways / total, 1) + creases(a, b, c, points[1], 0.016) + creases(a, b, c, points[2], 0.011);
}

/** The folds in the skin over a finger joint: a few lines across the finger, that wander, fork and give out. */
function creases(a: number, b: number, c: number, [ja, jb]: Vec3, depth: number): number {
  const near = smoothstep(1.6, 0.95, length(a - ja, b - jb));
  if (near === 0) return 0;
  const uneven = noise3(a * 1.3, b * 1.3, c * 1.9);
  const line = Math.cos(Math.atan2(b - jb, a - ja) * 13 + 2.6 * uneven);
  return depth * near * clamp(0.75 + uneven, 0, 1) * Math.max(0, line) ** 3;
}

/** Two folds round the inside of a plump wrist, where the hand bends on the arm. */
function wristFolds(a: number, b: number, c: number): number {
  const inside = smoothstep(1.4, -0.6, b);
  const wander = 0.16 * noise3(c * 0.7, b * 0.7, 3) + 0.05 * c * 0.3;
  const fold = (at: number, depth: number) => depth * Math.exp(-(((a - at - wander) / 0.13) ** 2));
  return inside * (fold(-0.35, 0.07) + fold(-1.35, 0.05));
}

function thumb(a: number, b: number, c: number, { points: [k, p, m, t], radii: [rk, rp, rm, rt] }: FingerPose): number {
  let d = taperedCapsule(a, b, c, ...k, ...p, rk, rp);
  d = smin(d, taperedCapsule(a, b, c, ...p, ...m, rp, rm), 0.5);
  return smin(d, taperedCapsule(a, b, c, ...m, ...t, rm, rt), 0.35);
}

interface NailPlate {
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

/** Where a point is on a nail. */
export interface OnNail {
  /** 0 at the middle, 1 at the edge, more beyond; Infinity away from the nail's face of the finger. */
  edge: number;
  /** From -1 at the root to 1 at the tip. */
  forward: number;
}

const OFF_NAIL: OnNail = { edge: Infinity, forward: 0 };

export function onNail({ centre, along, up, halfWidth, halfLength }: NailPlate, [a, b, c]: Vec3): OnNail {
  const da = a - centre[0], db = b - centre[1], dc = c - centre[2];
  const square = da * da + db * db + dc * dc;
  if (square > 1.6) return OFF_NAIL;
  const height = da * up[0] + db * up[1] + dc * up[2];
  if (height < -0.42) return OFF_NAIL;
  const forward = da * along[0] + db * along[1] + dc * along[2];
  const sideways = Math.sqrt(Math.max(0, square - forward * forward - height * height));
  return { edge: ((sideways / halfWidth) ** 4 + (forward / halfLength) ** 4) ** 0.25, forward: forward / halfLength };
}

/** A plate sunk into a groove of skin at its sides and root, whose free edge stands clear of the fingertip. */
function nailRelief(nail: NailPlate, a: number, b: number, c: number): number {
  const { edge, forward } = onNail(nail, [a, b, c]);
  if (edge > 1.6) return 0;
  const free = smoothstep(0.55, 0.95, forward);
  const fold = -0.025 * (1 - free) * Math.exp(-((edge - 1.3) ** 2) * 60);
  return 0.055 * Math.exp(-((edge - 1.05) ** 2) * 90) + fold - (0.02 + 0.03 * free) * smoothstep(1, 0.9, edge);
}

/** The pads of the fingers and palm press together inside a closed fist, so no daylight shows through the curl. */
export function curledFlesh(a: number, b: number, c: number): number {
  return taperedCapsule(a, b, c, 8.45, -2.5, 2.35, 7.7, -2.3, -2.2, 1.3, 1.2);
}

function skinFolds(a: number, b: number, c: number): number {
  return 0.014 * noise3(a * 1.6, b * 1.6, c * 1.6) + 0.007 * noise3(a * 4.5, b * 4.5, c * 4.5);
}

function unit([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}
