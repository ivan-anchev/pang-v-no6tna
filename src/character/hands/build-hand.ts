import { ambientLight } from '../../geometry/occlusion';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { fbm3 } from '../../geometry/noise';
import { meshSdf } from '../../geometry/surface-nets';
import { BIND_JOINTS, BONE_INDEX, bindHandFrame, type Finger, type FingerJoints, type Side } from '../rig/skeleton';
import { bindToInfluences } from '../rig/skinning';
import type { SkinnedPart } from '../skinned-part';
import { FOREARM_INSIDE_SLEEVE, digitSegments, fingerJoints, nailEdge, nailPlates, palm, sculptHand, type HandShape } from './sculpt';

/** The free right hand is a fist; the left closes round the IQOS. */
const HAND_SHAPE: Record<Side, HandShape> = { L: 'grip', R: 'fist' };

const CENTIMETRE = 0.01;
const SCULPT_CELL = 0.085;
const JOINT_SOFTNESS = 0.18;

export function characterFingerJoints(): Record<Side, FingerJoints> {
  const place = (side: Side) =>
    Object.fromEntries(
      Object.entries(fingerJoints(HAND_SHAPE[side])).map(([finger, joints]) => [finger, joints.map((p) => handToCharacter(side, p))]),
    ) as unknown as Record<Finger, readonly [Vec3, Vec3, Vec3]>;
  return { L: place('L'), R: place('R') };
}

/** Moves a point from hand space (centimetres) onto the bind pose's wrist. */
export function handToCharacter(side: Side, [a, b, c]: Vec3): Vec3 {
  const { out, back, thumb } = bindHandFrame(side);
  const at = out.clone().multiplyScalar(a).addScaledVector(back, b).addScaledVector(thumb, c).multiplyScalar(CENTIMETRE);
  const wrist = BIND_JOINTS[`hand${side}`];
  return [wrist[0] + at.x, wrist[1] + at.y, wrist[2] + at.z];
}

export function buildHand(side: Side): SkinnedPart {
  const shape = HAND_SHAPE[side];
  const sdf = sculptHand(shape);
  const { positions, normals, indices } = meshSdf(sdf, { min: [FOREARM_INSIDE_SLEEVE, -8.3, -5.4], max: [12.5, 3.2, 7.6] }, SCULPT_CELL);
  const count = positions.length / 3;
  const skin = bindToInfluences(
    positions,
    [
      { bone: BONE_INDEX[`wristTwist${side}`], distance: (a) => a + 2.5 },
      { bone: BONE_INDEX[`hand${side}`], distance: (a, b, c) => Math.max(palm(a, b, c), -2.5 - a) },
      ...digitSegments(shape).map(({ finger, phalanx, distance }) => ({ bone: BONE_INDEX[`${finger}${phalanx}${side}`], distance })),
    ],
    JOINT_SOFTNESS,
  );

  const ambient = ambientLight(sdf, positions, normals, 1.1);
  const nails = nailPlates(shape);
  const colour = new Float32Array(count * 3);
  const surface = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const point: Vec3 = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    const nail = smoothstep(1.03, 0.96, Math.min(...nails.map((plate) => nailEdge(plate, ...point))));
    colour.set(handColour(point, nail), v * 3);
    surface.set([lerp(lerp(0.84, 0.95, overKnuckles(point)), 0.42, nail), ambient[v]!, 0.12, 0.7 * (1 - nail)], v * 4);
  }
  return {
    positions: placePoints(side, positions),
    normals: placeDirections(side, normals),
    // Placing a right hand mirrors it, which turns its triangles inside out.
    indices: side === 'L' ? indices : flipTriangles(indices),
    extras: { aTone: { array: colour, size: 3 }, aSurface: { array: surface, size: 4 } },
    skinIndices: skin.indices,
    skinWeights: skin.weights,
    morphs: [],
  };
}

function placePoints(side: Side, points: Float32Array): Float32Array {
  const out = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) out.set(handToCharacter(side, [points[i]!, points[i + 1]!, points[i + 2]!]), i);
  return out;
}

function placeDirections(side: Side, directions: Float32Array): Float32Array {
  const { out, back, thumb } = bindHandFrame(side);
  const placed = new Float32Array(directions.length);
  for (let i = 0; i < directions.length; i += 3)
    out.clone().multiplyScalar(directions[i]!)
      .addScaledVector(back, directions[i + 1]!)
      .addScaledVector(thumb, directions[i + 2]!)
      .toArray(placed, i);
  return placed;
}

function flipTriangles(indices: Uint32Array): Uint32Array {
  const out = indices.slice();
  for (let t = 0; t < out.length; t += 3) [out[t + 1], out[t + 2]] = [out[t + 2]!, out[t + 1]!];
  return out;
}

/** 1 on the skin stretched over the knuckles and the first finger joints. */
function overKnuckles([a, b]: Vec3): number {
  return Math.max(smoothstep(7.2, 8.6, a) * smoothstep(0.2, 1, b), smoothstep(9.8, 10.9, a) * smoothstep(-2.2, -3.2, b));
}

/** The colour of his face and neck, slightly redder at the knuckles and fingertips, paler and pinker under the nails. */
function handColour(point: Vec3, nail: number): Vec3 {
  const [a, b, c] = point;
  const mottle = fbm3(a * 0.8, b * 0.8, c * 0.8, 3);
  const flush = clamp(0.2 + 0.4 * overKnuckles(point) + 0.25 * smoothstep(-3, -5.5, b) + 0.4 * mottle, 0, 1);
  const skin: Vec3 = [lerp(0.5, 0.49, flush), lerp(0.285, 0.195, flush), lerp(0.235, 0.165, flush)];
  return [lerp(skin[0], 0.58, nail), lerp(skin[1], 0.36, nail), lerp(skin[2], 0.3, nail)];
}
