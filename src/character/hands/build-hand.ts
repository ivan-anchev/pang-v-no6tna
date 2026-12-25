import { Vector3 } from 'three';
import { ambientLight } from '../../geometry/occlusion';
import { clamp, lerp, smoothstep, type Sdf, type Vec3 } from '../../geometry/sdf';
import { fbm3 } from '../../geometry/noise';
import { meshSdf, snapToSurface, surfaceNormals, type SurfaceMesh } from '../../geometry/surface-nets';
import { OFF_FINGERS, fingerPlace, type Joints } from '../body/human/fingers';
import { BONE_INDEX, type Finger, type Side } from '../rig/skeleton';
import { bindToInfluences, skinPositions, unskin, type SkinWeights } from '../rig/skinning';
import { joinSkinned, type Morph, type SkinnedPart } from '../skinned-part';
import { lettingGoMatrices } from './letting-go';
import { directionToCharacter, handFromCharacter, handToCharacter } from './placement';
import { FOREARM_INSIDE_SLEEVE, curledFlesh, digitSegments, fingerPoints, nailPlates, onNail, palm, sculptHand, type HandShape, type OnNail } from './sculpt';

const SCULPT_CELL = 0.1;
/** How gradually skin passes from one bone to the next: a held hand never moves, one that opens does. */
const JOINT_SOFTNESS = { grip: 0.18, fist: 0.18, loose: 0.4 };
/** How far skin folded out of the open hand may still be from the fist it belongs on, in centimetres. */
const FOLDING_ERROR = 0.35;

/** The left hand, closed for good: round something, or into a fist. */
export function buildHeldHand(shape: 'grip' | 'fist'): SkinnedPart {
  const { positions, normals, indices, sdf } = sculpted(shape);
  return {
    positions: placed('L', positions),
    normals: turned('L', normals),
    indices,
    extras: complexion(positions, shape, positions, ambientLight(sdf, positions, normals, LIGHT_REACH)),
    ...bound(positions, 'L', shape),
    morphs: [],
  };
}

/** The right hand: a fist, with a morph that corrects it where the finger bones let go. */
export function buildFist(): SkinnedPart {
  return joinSkinned(foldedFist(), pressedFlesh());
}

/** The skin is made on the open hand, where every side of a finger can be reached, and folded from there onto the sculpted fist. */
function foldedFist(): SkinnedPart {
  const open = sculpted('loose');
  const skin = bound(open.positions, 'R', 'loose');
  const weights: SkinWeights = { indices: skin.skinIndices, weights: skin.skinWeights };
  const letGo = lettingGoMatrices();
  const openPlaced = { positions: placed('R', open.positions), normals: turned('R', open.normals) };

  const folded = new Float32Array(openPlaced.positions.length);
  skinPositions(openPlaced.positions, weights, letGo.map((matrix) => matrix.clone().invert()), folded);
  const fist = sculptHand('fist');
  const closed = mapPoints(folded, (point) => handFromCharacter('R', point));
  snapToSurface(fist, closed, FOLDING_ERROR);
  const closedNormals = surfaceNormals(fist, closed, SCULPT_CELL * 0.5);
  const ambient = ambientLight(fist, closed, closedNormals, LIGHT_REACH);

  const [positions, normals] = [placed('R', closed), turned('R', closedNormals)];
  const back = unskin(openPlaced, weights, letGo);
  const correction: Morph = {
    positions: back.positions.map((value, i) => value - positions[i]!),
    normals: back.normals.map((value, i) => value - normals[i]!),
    colours: brightening(ambient, ambientLight(open.sdf, open.positions, open.normals, LIGHT_REACH)),
  };
  // Placing a right hand mirrors it, which turns its triangles inside out.
  return { positions, normals, indices: flipTriangles(open.indices), extras: complexion(open.positions, 'loose', closed, ambient), ...skin, morphs: [correction] };
}

/** What fills the curl of the fist, where pads and palm press together. It sinks into the palm as the hand opens. */
function pressedFlesh(): SkinnedPart {
  const { positions, normals, indices } = meshSdf(curledFlesh, { min: [5, -5, -4.5], max: [11, 0, 4.5] }, 2 * SCULPT_CELL);
  const ambient = ambientLight(sculptHand('fist'), positions, normals, LIGHT_REACH);
  const sunken = mapPoints(positions, ([a, b, c]) => [6 + 0.15 * (a - 8), -0.4 + 0.15 * (b + 2.4), 0.6 * c]);
  const [closed, open] = [placed('R', positions), placed('R', sunken)];
  const count = ambient.length;
  return {
    positions: closed,
    normals: turned('R', normals),
    indices: flipTriangles(indices),
    extras: complexion(positions, 'fist', positions, ambient),
    skinIndices: Uint16Array.from({ length: count * 4 }, () => BONE_INDEX.handR),
    skinWeights: Float32Array.from({ length: count * 4 }, (_, slot) => (slot % 4 === 0 ? 1 : 0)),
    morphs: [{ positions: open.map((value, i) => value - closed[i]!), normals: new Float32Array(count * 3), colours: new Float32Array(count * 4) }],
  };
}

/** How far around it skin looks for what shades it, in centimetres. */
const LIGHT_REACH = 1.1;

function sculpted(shape: HandShape): SurfaceMesh & { sdf: Sdf } {
  const sdf = sculptHand(shape);
  return { sdf, ...meshSdf(sdf, { min: [FOREARM_INSIDE_SLEEVE, -8.3, -5.4], max: [16.5, 3.2, 8] }, SCULPT_CELL) };
}

function bound(positions: Float32Array, side: Side, shape: keyof typeof JOINT_SOFTNESS): Pick<SkinnedPart, 'skinIndices' | 'skinWeights'> {
  const { indices, weights } = bindToInfluences(
    positions,
    [
      { bone: BONE_INDEX[`wristTwist${side}`], distance: (a) => a + 2.5 },
      { bone: BONE_INDEX[`hand${side}`], distance: (a, b, c) => Math.max(palm(a, b, c), -2.5 - a) },
      ...digitSegments(shape).map(({ finger, phalanx, distance }) => ({ bone: BONE_INDEX[`${finger}${phalanx}${side}`], distance })),
    ],
    JOINT_SOFTNESS[shape],
  );
  return { skinIndices: indices, skinWeights: weights };
}

function mapPoints(points: Float32Array, map: (point: Vec3) => Vec3): Float32Array {
  const out = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) out.set(map([points[i]!, points[i + 1]!, points[i + 2]!]), i);
  return out;
}

const placed = (side: Side, points: Float32Array) => mapPoints(points, (point) => handToCharacter(side, point));
const turned = (side: Side, directions: Float32Array) => mapPoints(directions, (direction) => directionToCharacter(side, direction));

function flipTriangles(indices: Uint32Array): Uint32Array {
  const out = indices.slice();
  for (let t = 0; t < out.length; t += 3) [out[t + 1], out[t + 2]] = [out[t + 2]!, out[t + 1]!];
  return out;
}

/** What skin looks like. Nails are found on the hand as it was sculpted, stretched knuckles on the hand as it is closed. */
function complexion(sculpted: Float32Array, shape: HandShape, closed: Float32Array, ambient: Float32Array): SkinnedPart['extras'] {
  const nails = nailPlates(shape);
  const count = ambient.length;
  const colour = new Float32Array(count * 4);
  const surface = new Float32Array(count * 4);
  const fingers = new Float32Array(count * 3);
  const hair = new Float32Array(count);
  const placeOf = placesOnFingers(shape);
  const pointOf = (points: Float32Array, v: number): Vec3 => [points[v * 3]!, points[v * 3 + 1]!, points[v * 3 + 2]!];
  for (let v = 0; v < count; v++) {
    const point = pointOf(closed, v);
    const at = nails.map((plate) => onNail(plate, pointOf(sculpted, v))).reduce((near, other) => (other.edge < near.edge ? other : near));
    const nail = smoothstep(1.03, 0.96, at.edge);
    colour.set([...mix3(skinTone(point), nailTone(at), nail), ambient[v]!], v * 4);
    surface.set([lerp(lerp(0.74, 0.86, overKnuckles(point)), 0.36, nail), 1, 0.12, 0.9 * (1 - nail)], v * 4);
    fingers.set(placeOf(pointOf(sculpted, v)), v * 3);
    hair[v] = hairiness(...pointOf(sculpted, v));
  }
  return {
    color: { array: colour, size: 4 }, aSurface: { array: surface, size: 4 },
    aFinger: { array: fingers, size: 3 }, aHair: { array: hair, size: 1 },
  };
}

/** How near a finger's middle line skin has to be to belong to it and not to the palm, against how thick the finger is there, in centimetres. */
const OF_THE_FINGER = 0.35;

/** Where each point of a hand is on the finger it belongs to. */
function placesOnFingers(shape: HandShape): (point: Vec3) => Vec3 {
  const segments = digitSegments(shape);
  const joints = Object.fromEntries(Object.entries(fingerPoints(shape)).map(([finger, points]) => (
    [finger, points.map((point) => new Vector3(...point)) as unknown as Joints]
  ))) as Record<Finger, Joints>;
  return (point) => {
    const { finger, away } = segments.map(({ finger, distance }) => ({ finger, away: distance(...point) }))
      .reduce((near, other) => (other.away < near.away ? other : near));
    return away < OF_THE_FINGER ? fingerPlace(joints[finger], new Vector3(...point)) : [OFF_FINGERS, 0, 0];
  };
}

/** Hair runs from his forearm onto the outside of his hand and thins out before his knuckles. */
const hairiness: Sdf = (a, b, c) => 0.42 * smoothstep(-0.4, 1, b) * smoothstep(6.5, 1, a) * lerp(0.35, 1, smoothstep(2, -2.5, c));

/** Changes to `color` that leave the skin's own colour alone and only let in more or less light. */
function brightening(before: Float32Array, after: Float32Array): Float32Array {
  const colours = new Float32Array(before.length * 4);
  before.forEach((value, v) => (colours[v * 4 + 3] = after[v]! - value));
  return colours;
}

/** 1 on the skin stretched over the knuckles and the first finger joints. */
function overKnuckles([a, b]: Vec3): number {
  return Math.max(smoothstep(7.2, 8.6, a) * smoothstep(0.2, 1, b), smoothstep(9.8, 10.9, a) * smoothstep(-2.2, -3.2, b));
}

/** Linear colours, measured on his face and neck so the hands belong to the same man: where little blood shows, and where much does. */
const [PALE, FLUSHED, SALLOW]: readonly Vec3[] = [[0.6, 0.36, 0.3], [0.53, 0.235, 0.195], [0.52, 0.34, 0.265]];

/** Blotched all over, redder at the knuckles, finger joints and fingertips. */
function skinTone(point: Vec3): Vec3 {
  const [a, b, c] = point;
  const blotches = fbm3(a * 0.9, b * 0.9, c * 0.9, 4);
  const flecks = fbm3(a * 2.6 + 9, b * 2.6, c * 2.6, 2);
  const flush = clamp(0.2 + 0.34 * overKnuckles(point) + 0.26 * smoothstep(-3, -5.5, b) + 1.05 * blotches + 0.35 * flecks, 0, 1);
  return mix3(mix3(PALE, FLUSHED, flush), SALLOW, clamp(0.25 - blotches, 0, 0.6));
}

/** Pink over the bed, with a pale half moon at the root and a paler free edge. */
function nailTone({ forward }: OnNail): Vec3 {
  const moon = mix3([0.64, 0.375, 0.31], [0.7, 0.5, 0.42], smoothstep(-0.55, -0.72, forward));
  return mix3(moon, [0.74, 0.66, 0.54], smoothstep(0.66, 0.78, forward));
}

function mix3(from: Vec3, to: Vec3, share: number): Vec3 {
  return [lerp(from[0], to[0], share), lerp(from[1], to[1], share), lerp(from[2], to[2], share)];
}
