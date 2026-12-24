import type { GarmentPattern } from '../../../character/outfit/pattern';
import { bindTrousers } from '../../../character/outfit/trouser-binding';
import { slitPocket } from '../../../character/outfit/trims';
import { BIND_JOINTS } from '../../../character/rig/skeleton';
import { lerp, smin, smoothstep, taperedCapsule } from '../../../geometry/sdf';
import { BODY } from '../body/build';

/** Over his hip joints by more than a thigh is thick, so that a raised knee never rides over it. The shirt covers it. */
const WAIST = 1.045;
const WAISTBAND = 0.038;
/** Just over the knee, a little lower behind. */
const aboveHem = (y: number, z: number) => y - 0.557 - 0.05 * (z - 0.01);
const HEM = 0.028;
const SHAPE_MEMORY = 0.012;
const [HIP, KNEE] = [BIND_JOINTS.thighL, BIND_JOINTS.shinL];

function seat(x: number, y: number, z: number): number {
  const waist = taperedCapsule(x, y, z, 0, 1.03, 0.014, 0.048, 1.03, 0.01, 0.106, 0.104);
  return smin(waist, taperedCapsule(x, y, z, 0.01, 0.915, 0.004, 0.077, 0.915, -0.002, 0.113, 0.107), 0.06);
}

/** Cut wide enough for the thigh to move about in. */
const leg = (x: number, y: number, z: number) => (
  taperedCapsule(x, y, z, HIP[0] + 0.022, 0.86, 0.014, KNEE[0] + 0.007, 0.5, 0.006, 0.103, 0.099)
);

export const SHORTS: GarmentPattern = {
  body: BODY,
  shape: (x, y, z) => smin(seat(Math.abs(x), y, z), leg(Math.abs(x), y, z), 0.035),
  mesh: 0.0125,
  bounds: { min: [-0.32, 0.48, -0.2], max: [0.32, 1.1, 0.2] },
  cut: (_x, y, z) => Math.max(-aboveHem(y, z), y - WAIST),
  slack: (_x, y, z) => {
    const free = smoothstep(0.02, 0.05, aboveHem(y, z)) * smoothstep(0.98, 0.9, y);
    return { along: 1 + free * 0.022, across: 1 + free * 0.02 };
  },
  // Stiff woven cotton makes few folds, and its doubled hem and waistband none.
  firmness: (_x, y, z) => 0.38 + 0.3 * smoothstep(0.04, 0.02, aboveHem(y, z)) + 0.3 * smoothstep(WAIST - 0.06, WAIST - 0.03, y),
  hold: (_x, y) => Math.max(SHAPE_MEMORY, smoothstep(WAIST - 0.06, WAIST - 0.03, y)),
  give: (_x, y) => 0.004 + 0.01 * smoothstep(0.9, 0.82, y) + 0.018 * smoothstep(0.88, 0.62, y),
  // In front the shirt lies over a raised thigh as well.
  tucked: (_x, y, z) => (z > 0 ? smoothstep(0.75, 0.82, y) : smoothstep(0.87, 0.93, y)),
  hem: () => 1,
  seam: (x, y, z) => {
    const ax = Math.abs(x);
    const outseam = ax > KNEE[0] ? z - 0.004 : 1;
    const inseam = y < 0.82 && ax < KNEE[0] ? z - 0.004 : 1;
    const middle = Math.min(ax + 0.002, 1) + smoothstep(0.84, 0.82, y);
    // The curve of stitching that holds the fly, on his left.
    const fly = z > 0 && y > 0.875 ? Math.abs(x - 0.034 * Math.min(1, Math.sqrt(Math.max(0, (y - 0.875) / 0.045)))) + 0.001 : 1;
    return [outseam, inseam, middle, fly, aboveHem(y, z) - HEM, WAIST - WAISTBAND - y].reduce((nearest, seam) => (Math.abs(seam) < Math.abs(nearest) ? seam : nearest));
  },
  zip: () => ({ across: 1, parted: -1 }),
  rib: () => ({ amount: 0, angle: 0 }),
  strips: slitPocket((t) => [lerp(0.19, 0.13, t), lerp(0.845, 0.965, t)], 24),
  bind: (positions) => bindTrousers(positions, BODY, { from: 0.92, to: 0.99, distrust: { behind: 0.15, front: 0.1 } }),
  overHips: 0,
  grain: () => [0, -1, 0],
};
