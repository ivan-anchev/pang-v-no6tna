import { Vector3 } from 'three';
import { smoothstep, type Vec3 } from '../../../geometry/sdf';
import { BONE_INDEX, FINGERS, PHALANGES, SIDES, type Finger, type Side } from '../../rig/skeleton';
import type { StandingBody } from './stand';

/** Where a point is on a finger that is a little bent, as every finger is in the bind pose. */
interface OnFinger {
  /** Joints from the knuckle: 0 at the knuckle, 1 and 2 at the joints after it, 3 at the end of the last bone. */
  along: number;
  /** The nearest point on the bone, and from there the ways to one side and out of the back of the finger. */
  bone: Vector3;
  side: Vector3;
  back: Vector3;
}

/** The knuckle, the two joints after it, and the end of the finger. */
export type Joints = readonly [Vector3, Vector3, Vector3, Vector3];

function placeOnFinger(joints: Joints, point: Vector3): OnFinger {
  const parts = PHALANGES.map((n) => {
    const [from, to] = [joints[n - 1]!, joints[n]!];
    const run = to.clone().sub(from);
    const share = point.clone().sub(from).dot(run) / run.lengthSq();
    const bone = from.clone().addScaledVector(run, Math.min(Math.max(share, 0), 1));
    return { n, run, share, bone, away: bone.distanceTo(point) };
  });
  const { n, run, share, bone } = parts.reduce((nearest, part) => (part.away < nearest.away ? part : nearest));
  const side = joints[1].clone().sub(joints[0]).cross(joints[2].clone().sub(joints[1])).normalize();
  // Past either end it goes on along the bone it is nearest to.
  const beyond = (n === 1 && share < 0) || (n === 3 && share > 1);
  return { along: n - 1 + (beyond ? share : Math.min(Math.max(share, 0), 1)), bone, side, back: run.clone().cross(side).normalize() };
}

/** How far along its finger a point is, and how far round to one side and to the back, -1 to 1: what `drawHands` goes by. */
export function fingerPlace(joints: Joints, point: Vector3): Vec3 {
  const { along, bone, side, back } = placeOnFinger(joints, point);
  const out = point.clone().sub(bone).normalize();
  return [along, out.dot(side), out.dot(back)];
}

/** Calls `each` for every vertex a finger has a hold on, with how much of one. */
function eachOnFingers({ positions, skin, hands }: StandingBody, each: (vertex: number, point: Vector3, joints: Joints, held: number) => void): void {
  const fingers = SIDES.flatMap((side) => FINGERS.map((finger) => ({
    bones: bonesOf(finger, side), joints: hands.fingers[side][finger].map((joint: Vec3) => new Vector3(...joint)) as unknown as Joints,
  })));
  for (let v = 0; v < positions.length / 3; v++) {
    const held = fingers.map(({ bones }) => [0, 1, 2, 3].reduce((sum, slot) => sum + (bones.has(skin.indices[v * 4 + slot]!) ? skin.weights[v * 4 + slot]! : 0), 0));
    const most = Math.max(...held);
    if (most < 0.02) continue;
    const point = new Vector3().fromArray(positions, v * 3);
    each(v, point, fingers[held.indexOf(most)]!.joints, most);
  }
}

const bonesOf = (finger: Finger, side: Side) => new Set(PHALANGES.map((n) => BONE_INDEX[`${finger}${n}${side}`]));

/** The same body with fingers thinner by `share`, less so at their joints, where the bone is wide. */
export function slimmerFingers(body: StandingBody, share: number): StandingBody {
  const positions = body.positions.slice();
  eachOnFingers(body, (v, point, joints, held) => {
    const { along, bone } = placeOnFinger(joints, point);
    const fromJoint = Math.min(Math.abs(along - 1), Math.abs(along - 2));
    const thinner = share * smoothstep(0, 0.45, along) * (0.45 + 0.55 * smoothstep(0.08, 0.32, fromJoint)) * smoothstep(0.3, 0.9, held);
    point.lerp(bone, thinner).toArray(positions, v * 3);
  });
  return { ...body, positions };
}

/** What `along` is off his fingers. */
export const OFF_FINGERS = -9;

/** The `fingerPlace` of each vertex. */
export function fingerPlaces(body: StandingBody): Float32Array {
  const out = new Float32Array(body.positions.length).fill(0).map((_, i) => (i % 3 === 0 ? OFF_FINGERS : 0));
  eachOnFingers(body, (v, point, joints, held) => {
    if (held >= 0.5) out.set(fingerPlace(joints, point), v * 3);
  });
  return out;
}
