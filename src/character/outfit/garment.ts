import { Matrix4, Vector3 } from 'three';
import { lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import { collectEdges, compact, subdivide, vertexNormals, type Edge, type Subdivision } from '../../geometry/topology';
import { BODY, type BodyPart } from '../body/build';
import { CUTTING_BODY, standForCutting } from '../body/cutting-stance';
import type { Pose } from '../rig/pose';
import type { Rig } from '../rig/rig';
import { BONE_INDEX, BONE_NAMES } from '../rig/skeleton';
import { averageWeights, skinPositions, unskin, unskinPositions, type SkinWeights } from '../rig/skinning';
import type { Morph, SkinnedPart } from '../skinned-part';
import { ClothSim, type Collider } from './cloth-sim';
import { foldOpenings } from './openings';
import type { GarmentPattern } from './patterns';

const FABRIC_CELL = 0.0135;
const MOVE_STEPS = 45;
const SETTLE_STEPS = 45;

/**
 * Cuts a garment around the cutting stance, then drapes it over the body in each pose with a cloth
 * simulation. The first pose becomes the base shape and the others become morphs of it.
 */
export function buildGarment(pattern: GarmentPattern, rig: Rig, poses: readonly Pose[]): SkinnedPart {
  const cut = cutFabric(pattern);
  const skin = pattern.bind(cut.positions);
  const fine = subdivide(cut.indices, cut.positions.length / 3);
  const fineSkin = averageWeights(skin, fine.parents);

  const drapes = drapeOverPoses(pattern, cut, skin, rig, poses).map(({ positions, matrices }) => {
    const posed = fine.smooth(evenHems(pressFlat(relaxStrain(positions, cut, pattern), cut, pattern), cut, pattern));
    const normals = vertexNormals(posed, fine.indices);
    return { hollow: foldDepth(posed, normals, fine.indices), ...unskin({ positions: posed, normals }, fineSkin, matrices) };
  });
  return finishGarment(pattern, cut.positions, fine, fineSkin, drapes);
}

/** Morphs from the garment as it hangs in `base` to how it hangs in each of `poses`. */
export function drapeFurther(pattern: GarmentPattern, rig: Rig, base: Pose, poses: readonly Pose[]): Morph[] {
  return buildGarment(pattern, rig, [base, ...poses]).morphs;
}

interface Fabric {
  positions: Float32Array;
  indices: Uint32Array;
}

function cutFabric({ shape, bounds, cut }: GarmentPattern): Fabric {
  const solid = meshSdf(shape, bounds, FABRIC_CELL);
  const outside = (v: number) => cut(solid.positions[v * 3]!, solid.positions[v * 3 + 1]!, solid.positions[v * 3 + 2]!) > 0;
  const fabric = compact(solid, (a, b, c) => !(outside(a) && outside(b) && outside(c)));
  trimToCut(fabric.positions, cut);
  return fabric;
}

/** Slides vertices that overhang the cut back onto it, leaving a clean opening. */
function trimToCut(positions: Float32Array, cut: GarmentPattern['cut']): void {
  const e = 1e-4;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!, y = positions[i + 1]!, z = positions[i + 2]!;
    const over = cut(x, y, z);
    if (over <= 0) continue;
    positions[i]! -= over * ((cut(x + e, y, z) - cut(x - e, y, z)) / (2 * e));
    positions[i + 1]! -= over * ((cut(x, y + e, z) - cut(x, y - e, z)) / (2 * e));
    positions[i + 2]! -= over * ((cut(x, y, z + e) - cut(x, y, z - e)) / (2 * e));
  }
}

interface Drape {
  positions: Float32Array;
  matrices: Matrix4[];
}

function drapeOverPoses(pattern: GarmentPattern, fabric: Fabric, skin: SkinWeights, rig: Rig, poses: readonly Pose[]): Drape[] {
  const count = fabric.positions.length / 3;
  const at = (v: number): Vec3 => [fabric.positions[v * 3]!, fabric.positions[v * 3 + 1]!, fabric.positions[v * 3 + 2]!];
  const sim = new ClothSim({
    ...fabric,
    slack: (a, b) => edgeSlack(pattern, at(a), at(b)),
    firmness: (a, b) => pattern.firmness(...middle(at(a), at(b))),
    hold: Float32Array.from({ length: count }, (_, v) => pattern.hold(...at(v))),
    limb: Uint8Array.from({ length: count }, (_, v) => limbOf(BONE_NAMES[skin.indices[v * 4]!]!)),
  });
  standForCutting(rig.bones);
  const bind = unskinPositions(fabric.positions, skin, rig.skinMatrices());
  const colliders = CUTTING_BODY.map((part): Collider => ({
    from: Float64Array.from(part.from), to: Float64Array.from(part.to),
    previousFrom: Float64Array.from(part.from), previousTo: Float64Array.from(part.to),
    fromRadius: part.fromRadius, toRadius: part.toRadius, limb: limbOf(part.bone),
    padding: /^(hips|spine|thigh)/.test(part.bone) ? pattern.overHips : 0,
  }));

  let anchors = fabric.positions.slice();
  const moveTo = (matrices: readonly Matrix4[]) => {
    const next = new Float32Array(anchors.length);
    skinPositions(bind, skin, matrices, next);
    sim.carry(next, anchors);
    anchors = next;
    colliders.forEach((collider, i) => moveCollider(collider, BODY[i]!, matrices[BONE_INDEX[BODY[i]!.bone]]!));
  };

  let from = BONE_NAMES.map((name) => rig.bones[name].quaternion.clone());
  let fromHips = rig.root.position.clone();
  return poses.map((pose) => {
    rig.apply(pose);
    const to = BONE_NAMES.map((name) => rig.bones[name].quaternion.clone());
    const toHips = rig.root.position.clone();
    for (let i = 1; i <= MOVE_STEPS + SETTLE_STEPS; i++) {
      const t = smoothstep(0, 1, i / MOVE_STEPS);
      BONE_NAMES.forEach((name, b) => rig.bones[name].quaternion.slerpQuaternions(from[b]!, to[b]!, t));
      rig.root.position.lerpVectors(fromHips, toHips, t);
      moveTo(rig.skinMatrices());
      sim.step(anchors, colliders);
    }
    from = to;
    fromHips = toHips;
    return { positions: sim.positions.slice(), matrices: rig.skinMatrices() };
  });
}

const RELAX_PASSES = 40;

/** Evens out cloth where the simulation left it crushed or overstretched next to a fold, as it does round the armholes. Sewn edges stay put. */
function relaxStrain(draped: Float32Array, fabric: Fabric, pattern: GarmentPattern): Float32Array {
  const edges = [...collectEdges(fabric.indices).values()].filter(({ opposite }) => opposite.length === 2);
  const strain = new Float32Array(draped.length / 3);
  for (const { a, b } of edges) {
    const strained = Math.abs(edgeLength(draped, a, b) / edgeLength(fabric.positions, a, b) - 1);
    for (const v of [a, b]) strain[v] = Math.max(strain[v]!, strained);
  }
  const share = freedom(fabric, pattern).map((free, v) => 0.7 * smoothstep(0.12, 0.45, strain[v]!) * free);
  return settleTowardsNeighbours(draped, edges, share, RELAX_PASSES);
}

const PRESS_PASSES = 3;

/** Takes out the crinkles between neighbouring vertices, which are the simulation's and not the cloth's. Folds are far wider. */
function pressFlat(draped: Float32Array, fabric: Fabric, pattern: GarmentPattern): Float32Array {
  const edges = [...collectEdges(fabric.indices).values()].filter(({ opposite }) => opposite.length === 2);
  return settleTowardsNeighbours(draped, edges, freedom(fabric, pattern).map((free) => 0.4 * free), PRESS_PASSES);
}

const HEM_PASSES = 40;

/** Straightens the zigzag the simulation leaves along open edges, which would push the turned-in side of a hem out through the cloth. */
function evenHems(draped: Float32Array, fabric: Fabric, pattern: GarmentPattern): Float32Array {
  const rim = [...collectEdges(fabric.indices).values()].filter(({ opposite }) => opposite.length === 1);
  return settleTowardsNeighbours(draped, rim, freedom(fabric, pattern).map((free) => 0.5 * free), HEM_PASSES);
}

/** How far each vertex may be moved after the simulation: 0 where the cloth is sewn in place, 1 where it hangs. */
function freedom({ positions }: Fabric, pattern: GarmentPattern): Float32Array {
  return Float32Array.from({ length: positions.length / 3 }, (_, v) => 1 - pattern.hold(positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!));
}

/** Moves every vertex its `share` of the way to the average of those it has an edge to, again and again. */
function settleTowardsNeighbours(start: Float32Array, edges: readonly Edge[], share: Float32Array, passes: number): Float32Array {
  const degree = new Uint8Array(share.length);
  for (const { a, b } of edges) {
    degree[a]!++;
    degree[b]!++;
  }
  let positions = start;
  for (let pass = 0; pass < passes; pass++) {
    const sum = new Float32Array(positions.length);
    for (const { a, b } of edges)
      for (let axis = 0; axis < 3; axis++) {
        sum[a * 3 + axis]! += positions[b * 3 + axis]!;
        sum[b * 3 + axis]! += positions[a * 3 + axis]!;
      }
    positions = positions.map((value, i) => {
      const v = (i / 3) | 0;
      return degree[v] === 0 ? value : lerp(value, sum[i]! / degree[v]!, share[v]!);
    });
  }
  return positions;
}

function edgeLength(positions: Float32Array, a: number, b: number): number {
  return Math.hypot(
    positions[a * 3]! - positions[b * 3]!,
    positions[a * 3 + 1]! - positions[b * 3 + 1]!,
    positions[a * 3 + 2]! - positions[b * 3 + 2]!,
  );
}

function middle(a: Vec3, b: Vec3): Vec3 {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
}

function edgeSlack(pattern: GarmentPattern, a: Vec3, b: Vec3): number {
  const [x, y, z] = middle(a, b);
  const { along, across } = pattern.slack(x, y, z);
  const grain = pattern.grain(x, y, z);
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const cos = (d[0] * grain[0] + d[1] * grain[1] + d[2] * grain[2]) / Math.hypot(...d);
  return Math.sqrt((along * cos) ** 2 + across * across * (1 - cos * cos));
}

function limbOf(bone: string): number {
  if (/^(upperArm|forearm|wrist|hand)/.test(bone)) return bone.endsWith('L') ? 1 : 2;
  if (/^(thigh|shin|foot|toes)/.test(bone)) return bone.endsWith('L') ? 3 : 4;
  return 0;
}

function moveCollider(collider: Collider, part: BodyPart, matrix: Matrix4): void {
  collider.previousFrom.set(collider.from);
  collider.previousTo.set(collider.to);
  new Vector3(...part.from).applyMatrix4(matrix).toArray(collider.from);
  new Vector3(...part.to).applyMatrix4(matrix).toArray(collider.to);
}

/** How far each vertex sits below its smoothed surroundings: positive in the valleys of folds. */
function foldDepth(positions: Float32Array, normals: Float32Array, indices: Uint32Array): Float32Array {
  const edges = [...collectEdges(indices).values()];
  const count = positions.length / 3;
  let smooth = positions;
  for (let pass = 0; pass < 14; pass++) {
    const sum = new Float32Array(positions.length);
    const degree = new Uint8Array(count);
    for (const { a, b } of edges) {
      degree[a]!++;
      degree[b]!++;
      for (let axis = 0; axis < 3; axis++) {
        sum[a * 3 + axis]! += smooth[b * 3 + axis]!;
        sum[b * 3 + axis]! += smooth[a * 3 + axis]!;
      }
    }
    smooth = sum.map((value, i) => value / degree[(i / 3) | 0]!);
  }
  return Float32Array.from({ length: count }, (_, v) => {
    const i = v * 3;
    return (
      (smooth[i]! - positions[i]!) * normals[i]! +
      (smooth[i + 1]! - positions[i + 1]!) * normals[i + 1]! +
      (smooth[i + 2]! - positions[i + 2]!) * normals[i + 2]!
    );
  });
}

/** Vertex colours that carry the depth of folds in their alpha, the only shader input that changes with the drape. */
function foldShades({ hollow }: FineDrape, source: readonly number[]): Float32Array {
  const shades = new Float32Array(source.length * 4).fill(1);
  source.forEach((from, v) => (shades[v * 4 + 3] = hollow[from]!));
  return shades;
}

interface FineDrape {
  positions: Float32Array;
  normals: Float32Array;
  hollow: Float32Array;
}

function finishGarment(
  pattern: GarmentPattern, coarseCut: Float32Array, fine: Subdivision, skin: SkinWeights, drapes: readonly FineDrape[],
): SkinnedPart {
  const lip = foldOpenings(fine.indices, fine.parents.length);
  const base = drapes[0]!;
  const flat = fine.smooth(coarseCut);
  const lipped = drapes.map((drape) => lip.extend(drape.positions, drape.normals, flat, pattern));
  const source = (v: number) => lip.source[v]!;
  const total = lip.source.length;

  const extras: SkinnedPart['extras'] = {
    // Where the vertex was on the flat garment: xyz drives the knit, w tells sleeves from body.
    aCloth: { array: new Float32Array(total * 4), size: 4 },
    aFinish: { array: new Float32Array(total * 3), size: 3 },
    color: { array: foldShades(base, lip.source), size: 4 },
    aRib: { array: new Float32Array(total * 2), size: 2 },
    aZip: { array: new Float32Array(total * 2), size: 2 },
  };
  for (let v = 0; v < total; v++) {
    const s = source(v) * 3;
    const [x, y, z] = [flat[s]!, flat[s + 1]!, flat[s + 2]!];
    const grain = pattern.grain(x, y, z);
    const { amount, angle } = pattern.rib(x, y, z);
    const inside = lip.depth[v]!;
    extras['aCloth']!.array.set([x, y, z, grain[0]], v * 4);
    extras['aFinish']!.array.set([pattern.seam(x, y, z), amount, inside], v * 3);
    extras['aRib']!.array.set([Math.cos(angle), Math.sin(angle)], v * 2);
    const { across, parted } = pattern.zip(x, y, z);
    extras['aZip']!.array.set([across, parted], v * 2);
  }

  const skinIndices = new Uint16Array(total * 4);
  const skinWeights = new Float32Array(total * 4);
  for (let v = 0; v < total; v++) {
    const s = source(v) * 4;
    skinIndices.set(skin.indices.subarray(s, s + 4), v * 4);
    skinWeights.set(skin.weights.subarray(s, s + 4), v * 4);
  }
  const [first, ...rest] = lipped.map((drape, i) => ({ ...drape, colours: foldShades(drapes[i]!, lip.source) }));
  const changeFrom = (before: Float32Array, after: Float32Array) => after.map((value, i) => value - before[i]!);
  return {
    positions: first!.positions,
    normals: first!.normals,
    indices: lip.indices,
    extras,
    skinIndices,
    skinWeights,
    morphs: rest.map((drape) => ({
      positions: changeFrom(first!.positions, drape.positions),
      normals: changeFrom(first!.normals, drape.normals),
      colours: changeFrom(first!.colours, drape.colours),
    })),
  };
}
