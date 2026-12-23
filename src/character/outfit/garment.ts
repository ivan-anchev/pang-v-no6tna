import { Matrix4, Quaternion, Vector3 } from 'three';
import { smoothstep, type Vec3 } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import { collectEdges, compact, subdivide, vertexNormals, type Subdivision } from '../../geometry/topology';
import { BODY, distanceToPart, type BodyPart } from '../body/build';
import type { Pose } from '../rig/pose';
import type { Rig } from '../rig/rig';
import { BONE_INDEX, BONE_NAMES } from '../rig/skeleton';
import { averageWeights, bindToInfluences, skinPositions, unskin, type SkinWeights } from '../rig/skinning';
import type { SkinnedPart } from '../skinned-part';
import { ClothSim, type Collider } from './cloth-sim';
import type { GarmentPattern } from './patterns';

const FABRIC_CELL = 0.0135;
const JOINT_SOFTNESS = 0.018;
const MOVE_STEPS = 45;
const SETTLE_STEPS = 45;
const EDGE_FOLD = [
  { inward: 0.0035, back: 0.0005 },
  { inward: 0.006, back: 0.005 },
  { inward: 0.007, back: 0.03 },
] as const;

/**
 * Cuts a garment around the bind pose, then drapes it over the body in each pose with a cloth
 * simulation. The first pose becomes the base shape and the others become morphs of it.
 */
export function buildGarment(pattern: GarmentPattern, rig: Rig, poses: readonly Pose[]): SkinnedPart {
  const cut = cutFabric(pattern);
  const skin = bindToInfluences(cut.positions, BODY.map(toInfluence), JOINT_SOFTNESS);
  const fine = subdivide(cut.indices, cut.positions.length / 3);
  const fineSkin = averageWeights(skin, fine.parents);

  const drapes = drapeOverPoses(pattern, cut, skin, rig, poses).map(({ positions, matrices }) => {
    const posed = fine.smooth(positions);
    const normals = vertexNormals(posed, fine.indices);
    return { hollow: foldDepth(posed, normals, fine.indices), ...unskin({ positions: posed, normals }, fineSkin, matrices) };
  });
  return finishGarment(pattern, cut.positions, fine, fineSkin, drapes);
}

function toInfluence(part: BodyPart) {
  return { bone: BONE_INDEX[part.bone], distance: (x: number, y: number, z: number) => distanceToPart(part, x, y, z) };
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
    hold: Float32Array.from({ length: count }, (_, v) => pattern.hold(...at(v))),
    limb: Uint8Array.from({ length: count }, (_, v) => limbOf(BONE_NAMES[skin.indices[v * 4]!]!)),
  });
  const colliders = BODY.map((part): Collider => ({
    from: Float64Array.from(part.from), to: Float64Array.from(part.to),
    previousFrom: Float64Array.from(part.from), previousTo: Float64Array.from(part.to),
    fromRadius: part.fromRadius, toRadius: part.toRadius, limb: limbOf(part.bone),
  }));

  let anchors = fabric.positions.slice();
  const moveTo = (matrices: readonly Matrix4[]) => {
    const next = new Float32Array(anchors.length);
    skinPositions(fabric.positions, skin, matrices, next);
    sim.carry(next, anchors);
    anchors = next;
    colliders.forEach((collider, i) => moveCollider(collider, BODY[i]!, matrices[BONE_INDEX[BODY[i]!.bone]]!));
  };

  let from = BONE_NAMES.map(() => new Quaternion());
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

function edgeSlack(pattern: GarmentPattern, a: Vec3, b: Vec3): number {
  const [x, y, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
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

interface FineDrape {
  positions: Float32Array;
  normals: Float32Array;
  hollow: Float32Array;
}

function finishGarment(
  pattern: GarmentPattern, coarseBind: Float32Array, fine: Subdivision, skin: SkinWeights, drapes: readonly FineDrape[],
): SkinnedPart {
  const lip = foldOpenings(fine.indices, fine.parents.length);
  const base = drapes[0]!;
  const bind = fine.smooth(coarseBind);
  const lipped = drapes.map((drape) => lip.extend(drape.positions, drape.normals, bind, pattern));
  const source = (v: number) => lip.source[v]!;
  const total = lip.source.length;

  const extras: SkinnedPart['extras'] = {
    // Where the vertex was on the flat garment: xyz drives the knit, w tells sleeves from body.
    aCloth: { array: new Float32Array(total * 4), size: 4 },
    aFinish: { array: new Float32Array(total * 4), size: 4 },
    aRib: { array: new Float32Array(total * 2), size: 2 },
  };
  for (let v = 0; v < total; v++) {
    const s = source(v) * 3;
    const [x, y, z] = [bind[s]!, bind[s + 1]!, bind[s + 2]!];
    const grain = pattern.grain(x, y, z);
    const { amount, angle } = pattern.rib(x, y, z);
    const inside = lip.depth[v]!;
    extras['aCloth']!.array.set([x, y, z, grain[0]], v * 4);
    extras['aFinish']!.array.set([base.hollow[source(v)]!, pattern.seam(x, y, z), amount, inside], v * 4);
    extras['aRib']!.array.set([Math.cos(angle), Math.sin(angle)], v * 2);
  }

  const skinIndices = new Uint16Array(total * 4);
  const skinWeights = new Float32Array(total * 4);
  for (let v = 0; v < total; v++) {
    const s = source(v) * 4;
    skinIndices.set(skin.indices.subarray(s, s + 4), v * 4);
    skinWeights.set(skin.weights.subarray(s, s + 4), v * 4);
  }
  const [first, ...rest] = lipped;
  return {
    ...first!,
    indices: lip.indices,
    extras,
    skinIndices,
    skinWeights,
    morphs: rest.map((drape) => ({
      positions: drape.positions.map((value, i) => value - first!.positions[i]!),
      normals: drape.normals.map((value, i) => value - first!.normals[i]!),
    })),
  };
}

interface Lip {
  indices: Uint32Array;
  /** The outer vertex each vertex was copied from. */
  source: number[];
  /** 0 on the outside, rising to 1 up inside the opening. */
  depth: number[];
  extend: (
    positions: Float32Array, normals: Float32Array, bind: Float32Array, pattern: GarmentPattern,
  ) => { positions: Float32Array; normals: Float32Array };
}

/** Turns every open edge back into the garment, which gives hems and cuffs their thickness. */
function foldOpenings(indices: Uint32Array, vertexCount: number): Lip {
  const open = [...collectEdges(indices).values()].filter(({ opposite }) => opposite.length === 1);
  const rim = [...new Set(open.flatMap(({ a, b }) => [a, b]))];
  const slot = new Map(rim.map((v, i) => [v, i]));
  const ring = (level: number, v: number) => (level === 0 ? v : vertexCount + (level - 1) * rim.length + slot.get(v)!);
  const source = Array.from({ length: vertexCount }, (_, v) => v);
  const depth = source.map(() => 0);
  EDGE_FOLD.forEach((_, level) => rim.forEach((v) => {
    source.push(v);
    depth.push((level + 1) / EDGE_FOLD.length);
  }));
  const strip: number[] = [];
  for (const { a, b } of open)
    for (let level = 0; level < EDGE_FOLD.length; level++)
      strip.push(ring(level, b), ring(level, a), ring(level + 1, a), ring(level, b), ring(level + 1, a), ring(level + 1, b));

  return {
    indices: Uint32Array.from([...indices, ...strip]),
    source,
    depth,
    extend: (positions, normals, bind, pattern) => {
      const outPositions = new Float32Array(source.length * 3);
      const outNormals = new Float32Array(source.length * 3);
      outPositions.set(positions);
      outNormals.set(normals);
      EDGE_FOLD.forEach(({ inward, back }, level) => rim.forEach((v) => {
        const i = v * 3;
        const to = ring(level + 1, v) * 3;
        const into = intoGarment(pattern, bind[i]!, bind[i + 1]!, bind[i + 2]!);
        for (let axis = 0; axis < 3; axis++) {
          const n = normals[i + axis]!;
          outPositions[to + axis] = positions[i + axis]! - n * inward + into[axis]! * back;
          outNormals[to + axis] = level === 0 ? -into[axis]! : -n;
        }
      }));
      return { positions: outPositions, normals: outNormals };
    },
  };
}

/** Unit direction from an opening back into the garment. */
function intoGarment({ cut }: GarmentPattern, x: number, y: number, z: number): Vec3 {
  const e = 1e-3;
  const g: Vec3 = [cut(x - e, y, z) - cut(x + e, y, z), cut(x, y - e, z) - cut(x, y + e, z), cut(x, y, z - e) - cut(x, y, z + e)];
  const length = Math.hypot(...g) || 1;
  return [g[0] / length, g[1] / length, g[2] / length];
}
