import { Vector3 } from 'three';
import type { Vec3 } from '../../../geometry/sdf';
import { vertexNormals } from '../../../geometry/topology';
import { BIND_JOINTS, type BodyBone } from '../../rig/skeleton';
import { finer } from './finer';
import type { StandingBody } from './stand';

/** What lies under the skin of a lean man's limbs, which the packed human is too smooth to show: muscles, tendons, and bone near the skin. */

/** A swelling (`rise` above 0) or a hollow, by where its middle is on a limb and how far it reaches from there, in metres. */
interface Form {
  /** Share of the way down the bone. */
  down: number;
  /** Which way round the limb, in degrees: 0 in front, 90 on the outside, 180 behind, -90 on the inside. */
  round: number;
  long: number;
  wide: number;
  rise: number;
}

const form = (down: number, round: number, long: number, wide: number, rise: number): Form => ({ down, round, long, wide, rise });

const UPPER_ARM: readonly Form[] = [
  // The deltoid, and how its two edges run together half-way down the arm.
  form(0.2, 90, 0.05, 0.04, 0.0028), form(0.4, 45, 0.045, 0.012, -0.0028), form(0.4, 138, 0.045, 0.012, -0.003), form(0.5, 92, 0.02, 0.014, -0.002),
  // Biceps, with a groove down either side.
  form(0.62, -8, 0.05, 0.026, 0.0048), form(0.68, 62, 0.06, 0.01, -0.0032), form(0.64, -72, 0.07, 0.011, -0.003), form(0.92, 0, 0.018, 0.02, -0.0025),
  // Triceps: a head on either side of the flat tendon above the elbow.
  form(0.46, 145, 0.05, 0.02, 0.0038), form(0.5, -145, 0.055, 0.024, 0.0036), form(0.76, 180, 0.04, 0.015, -0.0036),
  // The bones either side of the elbow.
  form(0.97, 105, 0.011, 0.011, 0.0032), form(0.955, -100, 0.012, 0.012, 0.0055),
];

const FOREARM: readonly Form[] = [
  // The point of the elbow, and the hollows beside it.
  form(-0.02, 180, 0.013, 0.011, 0.0085), form(-0.03, 128, 0.013, 0.008, -0.0035), form(-0.03, -128, 0.013, 0.008, -0.0035), form(0.14, 180, 0.03, 0.006, 0.0018),
  // The muscles that bend it and those that lift the hand, with a line between them down to the wrist.
  form(0.16, 55, 0.05, 0.02, 0.0042), form(0.26, 125, 0.05, 0.016, 0.0028), form(0.24, 92, 0.055, 0.007, -0.002), form(0.24, -75, 0.055, 0.026, 0.0036),
  form(0.42, 158, 0.08, 0.007, -0.0022), form(0.1, -5, 0.028, 0.012, -0.003),
  // It narrows late: the bellies of the long muscles run on past the middle.
  form(0.62, 95, 0.05, 0.03, 0.0035), form(0.62, -85, 0.05, 0.03, 0.0035),
  // The knob over the little finger's side of the wrist, and tendons inside it.
  form(0.93, 150, 0.01, 0.01, 0.0055), form(0.92, 45, 0.014, 0.012, 0.0022), form(0.88, -82, 0.035, 0.004, 0.0016), form(0.88, -110, 0.035, 0.005, -0.0014),
];

const THIGH: readonly Form[] = [
  form(0.87, -48, 0.032, 0.02, 0.0065), form(0.8, 45, 0.045, 0.02, 0.004), form(0.89, 0, 0.014, 0.018, -0.003), form(0.82, 88, 0.06, 0.01, -0.0025),
  // The hamstrings' tendons, either side of the hollow of the knee.
  form(0.95, 142, 0.035, 0.008, 0.0042), form(0.95, -140, 0.035, 0.009, 0.0042),
];

const SHIN: readonly Form[] = [
  // The kneecap, the hollows round it, and its tendon down to the shin.
  form(-0.015, 0, 0.017, 0.018, 0.0075), form(0.012, 58, 0.022, 0.011, -0.0055), form(0.012, -58, 0.022, 0.011, -0.0052), form(0.055, 0, 0.014, 0.007, 0.0022),
  form(0.052, 34, 0.009, 0.007, -0.0018), form(0.052, -34, 0.009, 0.007, -0.0018), form(0.105, 2, 0.012, 0.01, 0.0042), form(0.06, 108, 0.011, 0.01, 0.0042),
  form(0.0, 180, 0.026, 0.018, -0.0045),
  // The edge of the shin bone, its flat inner side, and the muscle outside it.
  form(0.26, 6, 0.045, 0.006, 0.0022), form(0.5, 4, 0.07, 0.006, 0.0024), form(0.42, -32, 0.1, 0.013, -0.0034), form(0.3, 34, 0.07, 0.014, 0.0034), form(0.36, 78, 0.09, 0.008, -0.0022),
  // Calf: two heads, the inner one bigger and lower, that end above the long tendon.
  form(0.27, -145, 0.052, 0.024, 0.0068), form(0.23, 145, 0.045, 0.022, 0.005), form(0.27, 180, 0.05, 0.007, -0.0024), form(0.51, -150, 0.022, 0.02, -0.0036), form(0.46, 148, 0.022, 0.02, -0.0032),
  form(0.8, 90, 0.05, 0.03, 0.002), form(0.8, -90, 0.05, 0.03, 0.002), form(0.86, 180, 0.05, 0.008, 0.004), form(0.86, 138, 0.05, 0.01, -0.0042), form(0.86, -138, 0.05, 0.01, -0.0042),
  // The two ankle bones, the outer one lower.
  form(0.985, -92, 0.013, 0.014, 0.0035), form(1.02, 98, 0.015, 0.014, 0.0035),
];

/** One limb between two joints of the left side, with its forms set out along it. */
interface Limb {
  from: Vector3;
  along: Vector3;
  front: Vector3;
  outside: Vector3;
  forms: readonly Form[];
  length: number;
}

const LIMBS = [limb('upperArmL', 'forearmL', UPPER_ARM), limb('forearmL', 'handL', FOREARM), limb('thighL', 'shinL', THIGH), limb('shinL', 'footL', SHIN)];

function limb(from: BodyBone, to: BodyBone, forms: readonly Form[]): Limb {
  const start = new Vector3(...BIND_JOINTS[from]);
  const along = new Vector3(...BIND_JOINTS[to]).sub(start);
  const length = along.length();
  along.normalize();
  const front = new Vector3(0, 0, 1);
  front.addScaledVector(along, -front.dot(along)).normalize();
  return { from: start, along, front, outside: new Vector3().crossVectors(along, front).negate(), forms, length };
}

/** How far from its bone the skin of a limb can be, in metres. */
const REACH = 0.1;

/**
 * A body with its muscles, tendons and bones showing through its skin, and four triangles for each one it had, to hold them.
 * `definition` is how clearly: 0 not at all, 1 as on a lean man.
 */
export function withAnatomy(body: StandingBody, definition: number): StandingBody {
  const { positions, indices, skin } = finer(body);
  const normals = vertexNormals(positions, indices);
  const lifted = positions.slice();
  for (let i = 0; i < positions.length; i += 3) {
    const lift = definition * liftOfSkin([positions[i]!, positions[i + 1]!, positions[i + 2]!]);
    for (const axis of [0, 1, 2]) lifted[i + axis]! += normals[i + axis]! * lift;
  }
  return { ...body, positions: lifted, indices, skin };
}

/** How far the skin of a body in its bind pose is lifted at a point by what lies under it. */
function liftOfSkin([x, y, z]: Vec3): number {
  const at = new Vector3(Math.abs(x), y, z);
  return LIMBS.reduce((total, limb) => total + liftOnLimb(at.clone().sub(limb.from), limb), 0);
}

function liftOnLimb(offset: Vector3, { along, front, outside, forms, length }: Limb): number {
  const [down, before, out] = [offset.dot(along), offset.dot(front), offset.dot(outside)];
  const radius = Math.hypot(before, out);
  if (radius > REACH || down < -REACH || down > length + REACH) return 0;
  const angle = Math.atan2(out, before);
  return forms.reduce((total, { down: at, round, long, wide, rise }) => {
    const across = turnsApart(angle, (round * Math.PI) / 180) * radius;
    return total + rise * Math.exp(-0.5 * (((down - at * length) / long) ** 2 + (across / wide) ** 2));
  }, 0);
}

function turnsApart(a: number, b: number): number {
  const apart = Math.abs(a - b) % (2 * Math.PI);
  return Math.min(apart, 2 * Math.PI - apart);
}
