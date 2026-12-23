import { noise3 } from '../../geometry/noise';
import { clamp, ellipsoid, smax, smin, smoothstep, sphere, taperedCapsule } from '../../geometry/sdf';

/**
 * Head space is in centimetres: x to his left, y up from the eye line, z forward from the ears.
 * The sculpt is written for his left half and mirrored; `sculptHead` adds the small asymmetries.
 */
export const HEAD = {
  eye: { x: 3.15, y: 0, z: 7.35, radius: 1.18 },
  ear: { x: 7.0, y: -1.9, z: -0.9 },
  neckBottom: -28,
} as const;

/** Lip line height; the corners lift into an easy smile. */
export function mouthLineY(ax: number): number {
  return -7.05 + 0.34 * smoothstep(0.6, 3.0, ax) - 0.05 * Math.exp(-ax * ax * 6);
}

export function sculptHead(x: number, y: number, z: number): number {
  const lean = 0.06 * smoothstep(1, -8, y);
  const ax = Math.sqrt((x - lean) * (x - lean) + 0.0004);
  const lift = x > 0 ? 0.07 : -0.05;
  return halfHead(ax, y - lift * smoothstep(5, 1.5, Math.abs(y + 7)) * smoothstep(1, 3, ax), z);
}

/** The skull without face or ears: a cheap stand-in for combing hair over. */
export function sculptScalp(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  return smin(skullAndNeck(ax, y, z), facialMass(ax, y, z), 1.6);
}

function halfHead(x: number, y: number, z: number): number {
  let d = smin(skullAndNeck(x, y, z), facialMass(x, y, z), 1.6);
  if (z > 4 && y > -12 && y < 6) d = features(x, y, z, d);
  if (x > 4.5 && z < 4 && z > -6 && y > -8 && y < 4) d = smin(d, ear(x, y, z), 0.45);
  return d;
}

function skullAndNeck(x: number, y: number, z: number): number {
  let d = ellipsoid(x, y, z, 0, 3.3, -1.3, 7.5, 8.6, 9.0);
  d = smin(d, ellipsoid(x, y, z, 0, 3.9, 2.3, 6.5, 7.0, 6.65), 1.8);
  d = smin(d, ellipsoid(x, y, z, 0, 0.0, -5.2, 6.2, 5.2, 4.9), 2.0);
  return smin(d, neck(x, y, z), 2.4);
}

function neck(x: number, y: number, z: number): number {
  let d = taperedCapsule(x * 0.98, y, z, 0, -6, -2.3, 0, -28, -4.2, 5.95, 8.0);
  // Sternomastoid from behind the ear to the pit of the neck.
  d = smin(d, taperedCapsule(x, y, z, 5.5, -5.5, -1.6, 1.7, -19.5, 2.9, 1.2, 1.0), 2.2);
  d = smin(d, ellipsoid(x, y, z, 0, -15.2, 1.7, 1.7, 1.7, 1.5), 1.6);
  return d;
}

function facialMass(x: number, y: number, z: number): number {
  let d = ellipsoid(x, y, z, 0, -3.4, 2.3, 6.1, 7.0, 6.5);
  // Cheekbone running back towards the ear.
  d = smin(d, taperedCapsule(x, y, z, 4.2, -2.6, 6.0, 6.0, -1.7, 1.8, 1.45, 0.9), 1.6);
  // Fuller cheeks and jowls than in the photos.
  d = smin(d, ellipsoid(x, y, z, 3.9, -5.3, 4.7, 2.5, 2.7, 3.0), 1.8);
  d = smin(d, ellipsoid(x, y, z, 4.5, -7.0, 2.2, 1.9, 2.4, 3.3), 1.8);
  d = smin(d, taperedCapsule(x, y, z, 5.0, -6.9, 0.2, 1.7, -10.3, 6.7, 1.45, 1.5), 1.6);
  d = smin(d, ellipsoid(x, y, z, 0, -7.3, 5.6, 3.5, 3.3, 4.15), 1.6);
  d = smin(d, ellipsoid(x, y, z, 0, -10.5, 7.3, 2.2, 1.5, 2.2), 1.3);
  // Soft weight under the chin.
  return smin(d, ellipsoid(x, y, z, 0, -10.9, 2.6, 4.5, 2.9, 4.8), 2.4);
}

function features(x: number, y: number, z: number, d: number): number {
  d = brow(x, y, z, d);
  d = eyes(x, y, z, d);
  d = nose(x, y, z, d);
  d = mouth(x, y, z, d);
  return skinLines(x, y, z, smileFolds(x, y, z, d));
}

/** Lines his skin has earned: across the forehead, between the brows and fanning from the eyes. */
function skinLines(x: number, y: number, z: number, d: number): number {
  if (Math.abs(d) > 0.4) return d;
  const wander = noise3(x * 0.7, y * 0.8, 2) * 0.6;
  const forehead = smoothstep(4.6, 2.2, x) * smoothstep(2.9, 3.6, y) * smoothstep(7.4, 6.2, y);
  const across = Math.sin((y + wander + 0.06 * x * x) * 5.6) ** 8;
  const frown = Math.exp(-((x - 0.62 - 0.1 * (y - 2)) ** 2) * 90) * smoothstep(1.1, 1.7, y) * smoothstep(3.2, 2.4, y);
  const fan = Math.atan2(y - 0.1, x - 4.2);
  const crow = x > 4.9 && z > 3 ? Math.sin(fan * 11 + 1) ** 6 * smoothstep(4.9, 5.4, x) * smoothstep(7, 6.2, x) * smoothstep(1.4, 0.7, Math.abs(y)) : 0;
  const uneven = 0.03 * noise3(x * 0.9, y * 0.9, z * 0.9) + 0.012 * noise3(x * 2.6, y * 2.6, z * 2.6);
  return d + 0.017 * forehead * across * smoothstep(-0.5, 0.4, noise3(x * 0.8, y * 1.7, 9)) + 0.05 * frown + 0.028 * crow + uneven;
}

function brow(x: number, y: number, z: number, d: number): number {
  d = smin(d, taperedCapsule(x, y, z, 1.4, 1.55, 8.15, 4.9, 1.95, 6.25, 0.6, 0.55), 1.7);
  return smin(d, ellipsoid(x, y, z, 0, 1.9, 7.9, 1.5, 0.9, 1.0), 1.4);
}

function eyes(x: number, y: number, z: number, d: number): number {
  const eye = HEAD.eye;
  d = smax(d, -ellipsoid(x, y, z, 3.1, -0.15, 9.5, 2.2, 1.3, 1.9), 1.3);
  const dx = x - eye.x;
  const lids = sphere(x, y, z, eye.x, eye.y, eye.z, eye.radius + 0.17);
  d = smin(d, lids, 0.6);
  // Almond opening between the lids, narrowed by the smile.
  const almond = clamp(1 - (dx * dx) / 2.1, 0, 1);
  const upper = 0.4 * almond + 0.03 - 0.03 * dx;
  const lower = -0.33 * almond + 0.02;
  // Only skin deep: the eyeball, a separate mesh, fills the opening from behind.
  const behindLids = eye.radius - 0.1 - Math.hypot(dx, y - eye.y, z - eye.z);
  if (z > eye.z) d = smax(d, -Math.max(y - upper, lower - y, Math.abs(dx) - 1.3, behindLids), 0.1);
  // Upper lid crease and the soft bag beneath the eye.
  d = smax(d, -taperedCapsule(x, y, z, 2.1, 0.66, 8.6, 4.2, 0.6, 8.0, 0.08, 0.06), 0.3);
  return smin(d, taperedCapsule(x, y, z, 2.3, -1.25, 7.95, 4.0, -1.3, 7.35, 0.3, 0.22), 0.9);
}

function nose(x: number, y: number, z: number, d: number): number {
  let n = taperedCapsule(x, y, z, 0, 0.9, 8.15, 0, -3.5, 10.85, 0.72, 0.72);
  n = smin(n, taperedCapsule(x, y, z, 0.45, -0.6, 8.3, 0.66, -3.7, 9.9, 0.68, 0.74), 0.9);
  n = smin(n, sphere(x, y, z, 0.24, -4.1, 11.1, 0.72), 0.6);
  n = smin(n, ellipsoid(x, y, z, 1.25, -4.4, 9.6, 0.52, 0.62, 0.95), 0.6);
  n = smin(n, taperedCapsule(x, y, z, 0, -4.75, 10.9, 0, -5.2, 9.6, 0.36, 0.42), 0.4);
  d = smin(d, n, 0.9);
  const nostril = ellipsoid(x + (z - 10.3) * 0.25, y, z, 0.74, -5.08, 10.3, 0.33, 0.4, 0.66);
  d = smax(d, -nostril, 0.2);
  // Crease where the wing of the nose meets the cheek.
  return smax(d, -taperedCapsule(x, y, z, 2.05, -3.8, 9.0, 1.95, -4.95, 8.95, 0.1, 0.08), 0.45);
}

function mouth(x: number, y: number, z: number, d: number): number {
  if (x > 4.5 || y > -5 || y < -10.5) return d;
  const line = mouthLineY(x);
  const depth = 9.72 - 0.13 * x * x - 0.02 * x * x * x;
  const taper = Math.sqrt(clamp(1 - (x / 2.5) ** 2, 0, 1));
  // Philtrum.
  d = smax(d, -taperedCapsule(x, y, z, 0, -5.6, 10.35, 0, -6.35, 10.4, 0.18, 0.24), 0.4);
  const bow = 0.09 * Math.exp(-((x - 0.55) ** 2) * 5) - 0.07 * Math.exp(-x * x * 14);
  const upper = lipRoll(y - (line + 0.3 + bow * taper), z - (depth - 0.12), 0.27 * taper);
  const lower = lipRoll(y - (line - 0.42), z - (depth - 0.06), 0.36 * taper);
  if (x < 2.5) d = smin(smin(d, upper, 0.45), lower, 0.45);
  const seam = Math.hypot(y - line, (z - depth - 0.33) * 0.4) - 0.05;
  if (x < 3) d = smax(d, -seam, 0.18);
  // Dimple at the corner and the hollow above the chin.
  d = smax(d, -sphere(x, y, z, 2.8, mouthLineY(2.8) - 0.02, 9.1, 0.2), 0.8);
  return smax(d, -taperedCapsule(x, y, z, 0, -8.85, 10.3, 1.4, -8.8, 9.95, 0.3, 0.2), 1.1);
}

function lipRoll(dy: number, dz: number, radius: number): number {
  return Math.hypot(dy, dz * 0.85) - radius;
}

function smileFolds(x: number, y: number, z: number, d: number): number {
  const fold = taperedCapsule(x, y, z, 2.2, -4.5, 9.0, 3.6, -6.9, 8.05, 0.05, 0.08);
  d = smax(d, -fold, 0.9);
  return smin(d, ellipsoid(x, y, z, 3.6, -4.1, 7.1, 1.3, 1.25, 1.1), 1.4);
}

function ear(px: number, py: number, pz: number): number {
  // Ear space: u backwards along the ear, v up, w outward. The ear stands off the skull and leans back.
  const e = HEAD.ear;
  const flare = 0.36;
  const rx = px - e.x, ry = py - e.y, rz = pz - e.z;
  const w = rx * Math.cos(flare) + rz * Math.sin(flare);
  const back = -rz * Math.cos(flare) + rx * Math.sin(flare);
  const tilt = 0.16;
  const u = back * Math.cos(tilt) - ry * Math.sin(tilt);
  const v = ry * Math.cos(tilt) + back * Math.sin(tilt);

  const width = v > 0 ? 1.75 : 1.75 + v * 0.2;
  const rim = Math.hypot((u - 0.8) / width, v / 3.05);
  const outline = (rim - 1) * Math.min(width, 3.05);
  let d = smax(outline, Math.abs(w - 0.15 - rim * rim * 0.35) - 0.2, 0.25);
  // Helix rolls over the edge from the front of the ear round to the lobe.
  const frontGap = smoothstep(-0.4, -1.4, v) * smoothstep(0.8, -0.2, u);
  const helix = Math.hypot(outline + 0.16, w - 0.62) - (0.25 - 0.12 * frontGap);
  d = smin(d, helix, 0.18);
  const antihelix = Math.hypot((Math.hypot((u - 0.55) / 1.0, (v + 0.35) / 1.75) - 1) * 0.95, w - 0.42) - 0.2;
  if (u > 0.35) d = smin(d, antihelix, 0.3);
  const concha = ellipsoid(u, v, w, 0.25, -0.65, 0.6, 0.72, 1.1, 0.6);
  d = smax(d, -concha, 0.25);
  // The back of the ear runs into the skull.
  d = smin(d, ellipsoid(u, v, w, 0.1, -0.5, -0.75, 0.9, 1.7, 0.7), 0.4);
  d = smin(d, ellipsoid(u, v, w, -0.62, -0.75, 0.42, 0.42, 0.6, 0.3), 0.25);
  return smin(d, ellipsoid(u, v, w, 0.35, -2.75, 0.3, 0.85, 0.85, 0.36), 0.3);
}
