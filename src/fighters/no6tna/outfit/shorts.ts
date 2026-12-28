import type { GarmentPattern } from '../../../character/outfit/pattern';
import { bindTrousers } from '../../../character/outfit/trouser-binding';
import { BIND_JOINTS } from '../../../character/rig/skeleton';
import { lerp, smin, smoothstep, taperedCapsule } from '../../../geometry/sdf';
import { BODY, UNDER_CLOTHES } from '../body/build';
import { aboveHem } from './hems';

/** Over his hip joints by more than a thigh is thick, so that a raised knee never rides over it. The shirt covers it. */
const WAIST = 1.045;
const WAISTBAND = 0.038;
const HEM = 0.028;
const [HIP, KNEE] = [BIND_JOINTS.thighL, BIND_JOINTS.shinL];

function seat(x: number, y: number, z: number): number {
  const waist = taperedCapsule(x, y, z, 0, 1.03, 0.014, 0.048, 1.03, 0.01, 0.106, 0.104);
  return smin(waist, taperedCapsule(x, y, z, 0.01, 0.935, 0.004, 0.077, 0.935, -0.002, 0.111, 0.107), 0.06);
}

/** Cut wide enough for the thigh to move about in. */
const leg = (x: number, y: number, z: number) => (
  taperedCapsule(x, y, z, HIP[0] + 0.022, 0.86, 0.014, KNEE[0] + 0.007, 0.5, 0.006, 0.103, 0.099)
);

/** The slanting edge of a front pocket, from the outside of his thigh up towards the waistband. It lies flat, so that nothing of it comes through the shirt. */
const POCKET = { from: [0.186, 0.83], to: [0.135, 0.95] } as const;
function toPocket(x: number, y: number): number {
  const [[x0, y0], [x1, y1]] = [POCKET.from, POCKET.to];
  const [dx, dy] = [x1 - x0, y1 - y0];
  const long = Math.hypot(dx, dy);
  const up = ((x - x0) * dx + (y - y0) * dy) / long;
  const [beside, past] = [((x - x0) * dy - (y - y0) * dx) / long, Math.max(-up, up - long, 0)];
  return Math.hypot(beside, past) * (Math.sign(beside) || 1);
}

const inTheMiddle = (x: number) => smoothstep(0.09, 0.04, Math.abs(x));
/** Between his legs, where four panels meet and no cloth is spare. */
const gusset = (x: number, y: number) => inTheMiddle(x) * smoothstep(0.92, 0.88, y);

/** The inside of each leg. Where he lies on his side, that of the upper one hangs down between his thighs with nothing under it. */
const insideOfLeg = (x: number, y: number) => smoothstep(HIP[0] + 0.03, HIP[0] - 0.01, Math.abs(x)) * smoothstep(0.86, 0.76, y);

export const SHORTS: GarmentPattern = {
  body: UNDER_CLOTHES,
  shape: (x, y, z) => smin(seat(Math.abs(x), y, z), leg(Math.abs(x), y, z), 0.06),
  mesh: 0.0095,
  bounds: { min: [-0.32, 0.48, -0.2], max: [0.32, 1.1, 0.2] },
  cut: (_x, y, z) => Math.max(-aboveHem(y, z), y - WAIST),
  slack: (x, y, z) => {
    const free = smoothstep(0.02, 0.05, aboveHem(y, z)) * smoothstep(0.98, 0.9, y) * (1 - gusset(x, y));
    return { along: 1 + free * 0.022, across: 1 + free * 0.02 };
  },
  // Stiff woven cotton makes few folds, and its doubled hem and waistband none.
  firmness: (_x, y, z) => 0.08 + 0.12 * smoothstep(0.04, 0.02, aboveHem(y, z)) + 0.12 * smoothstep(WAIST - 0.06, WAIST - 0.03, y),
  hold: (_x, y) => smoothstep(WAIST - 0.06, WAIST - 0.03, y),
  give: (_x, y) => 0.004 + 0.01 * smoothstep(0.9, 0.82, y) + 0.018 * smoothstep(0.88, 0.62, y),
  strays: 0.08,
  // In front the shirt lies over a raised thigh as well. It goes over from the one to the other gradually, or a step shows down his side. Between his legs it covers nothing, and there cloth laid against him would be stretched.
  tucked: (x, y, z) => lerp(lerp(smoothstep(0.86, 0.96, y), smoothstep(0.76, 0.88, y), smoothstep(-0.08, 0.08, z)), smoothstep(0.9, 1.03, y), inTheMiddle(x)),
  hem: () => 1,
  hemThickness: 1,
  evenEdges: 0.009,
  seam: (x, y, z) => {
    const ax = Math.abs(x);
    const outseam = ax > KNEE[0] ? z - 0.004 : 1;
    const inseam = y < 0.82 && ax < KNEE[0] ? z - 0.004 : 1;
    // From the fly, between his legs, to the back of the waistband.
    const middle = ax + 0.002;
    return [outseam, inseam, middle, z > 0 ? toPocket(ax, y) : 1, aboveHem(y, z) - HEM, WAIST - WAISTBAND - y].reduce((nearest, seam) => (Math.abs(seam) < Math.abs(nearest) ? seam : nearest));
  },
  zip: () => ({ across: 1, parted: -1 }),
  rib: () => ({ amount: 0, angle: 0 }),
  strips: [],
  bind: (positions) => bindTrousers(positions, BODY, { from: 0.92, to: 0.99, distrust: { behind: 0.15, front: 0.1 } }),
  pressed: (x, y) => 40 * insideOfLeg(x, y),
  overHips: 0,
  grain: () => [0, -1, 0],
};
