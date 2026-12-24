import { Matrix4, Vector3 } from 'three';
import { lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import { applyStencil, blendAt, collectEdges, compact, createStencil, subdivide, type Edge, type Share, type Stencil } from '../../geometry/topology';
import type { BodyPart } from '../body/body-part';
import { inCuttingStance, standForCutting } from '../body/cutting-stance';
import type { Pose } from '../rig/pose';
import type { Rig } from '../rig/rig';
import { BONE_INDEX, BONE_NAMES } from '../rig/skeleton';
import { skinPositions, unskinPositions, type SkinWeights } from '../rig/skinning';
import type { PartGeometry } from '../skinned-part';
import { linkCloth, type ClothLinks, type Fabric } from './cloth-links';
import { ClothSim, type Collider } from './cloth-sim';
import { foldOpenings, type Lip } from './openings';
import type { GarmentPattern } from './pattern';
import { buildTrims, type Trims } from './trims';
import { tuckIn } from './tuck-in';

const FABRIC_CELL = 0.0135;
const MOVE_STEPS = 45;
const SETTLE_STEPS = 45;

/** A garment ready to be worn: a coarse cloth that moves, and the fine surface that goes along with it. */
export interface Garment {
  cloth: GarmentCloth;
  surface: GarmentSurface;
}

/** What moves. Everything here is per vertex of the coarse cloth. */
export interface GarmentCloth {
  skin: SkinWeights;
  links: ClothLinks;
  /** How firmly it is sewn to the body, from 0 to 1. */
  hold: Float32Array;
  /** How far it can swing from the way it hangs, in metres. */
  give: Float32Array;
  /** The limb it is worn on. */
  limb: Uint8Array;
  /** Room it leaves over the hips and thighs for clothes worn underneath, in metres. */
  overHips: number;
}

/** What is seen. Its vertices blend those of the cloth; the ones that stand off it, in turned-in edges and in what is sewn on, come last. */
export interface GarmentSurface {
  indices: Uint32Array;
  /** The triangles made of metal. */
  metal: Uint32Array;
  /** Where each vertex lies on the cloth, or the place on it that one standing off it belongs to. */
  stencil: Stencil;
  /** How many vertices there are before those that stand off. */
  outerCount: number;
  /** For each vertex that does: the surface's vertex whose facing it goes by, how far out it stands, less than 0 for behind the cloth, and the vertex above it if it is on the very rim. */
  off: { nearest: Uint32Array; out: Float32Array; rimBelow: Uint32Array };
  extras: PartGeometry['extras'];
}

/** Stands in `rimBelow` for a vertex that isn't on the rim. */
export const NOT_ON_RIM = 0xffffffff;

/** Cuts a garment out around the cutting stance and sews on its edges. */
export function buildGarment(pattern: GarmentPattern): Garment {
  const fabric = cutFabric(pattern);
  const skin = pattern.bind(fabric.positions);
  const at = placeOf(fabric);
  const each = <Result>(of: (...place: Vec3) => Result) => Array.from({ length: fabric.positions.length / 3 }, (_, v) => of(...at(v)));
  return {
    cloth: {
      skin,
      links: linkCloth(fabric, weaveOf(pattern, fabric)),
      hold: Float32Array.from(each(pattern.hold)),
      give: Float32Array.from(each(pattern.give)),
      limb: limbsOf(skin),
      overHips: pattern.overHips,
    },
    surface: finishSurface(pattern, fabric),
  };
}

/** How the garment hangs on him in each of `poses`, coming from `base` one after the other: positions of the coarse cloth, in the bind pose. */
export function drapeGarment(pattern: GarmentPattern, rig: Rig, base: Pose, poses: readonly Pose[]): Float32Array[] {
  const fabric = cutFabric(pattern);
  const skin = pattern.bind(fabric.positions);
  const at = placeOf(fabric);
  const tucked = Float32Array.from({ length: fabric.positions.length / 3 }, (_, v) => pattern.tucked(...at(v)));
  return drapeOverPoses(pattern, fabric, skin, rig, [base, ...poses]).slice(poses.length === 0 ? 0 : 1).map(({ positions, matrices }) => {
    const finished = evenHems(pressFlat(relaxStrain(positions, fabric, pattern), fabric, pattern), fabric, pattern);
    return unskinPositions(tuckIn(finished, tucked, pattern.body, matrices), skin, matrices);
  });
}

function placeOf({ positions }: Fabric): (v: number) => Vec3 {
  return (v) => [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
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

function weaveOf(pattern: GarmentPattern, fabric: Fabric) {
  const at = placeOf(fabric);
  return {
    slack: (a: number, b: number) => edgeSlack(pattern, at(a), at(b)),
    firmness: (a: number, b: number) => pattern.firmness(...middle(at(a), at(b))),
  };
}

function limbsOf(skin: SkinWeights): Uint8Array {
  return Uint8Array.from({ length: skin.weights.length / 4 }, (_, v) => limbOf(BONE_NAMES[skin.indices[v * 4]!]!));
}

interface Drape {
  positions: Float32Array;
  matrices: Matrix4[];
}

function drapeOverPoses(pattern: GarmentPattern, fabric: Fabric, skin: SkinWeights, rig: Rig, poses: readonly Pose[]): Drape[] {
  const at = placeOf(fabric);
  const sim = new ClothSim({
    positions: fabric.positions,
    indices: fabric.indices,
    links: linkCloth(fabric, weaveOf(pattern, fabric)),
    hold: Float32Array.from({ length: fabric.positions.length / 3 }, (_, v) => pattern.hold(...at(v))),
    limb: limbsOf(skin),
  });
  standForCutting(rig.bones);
  const bind = unskinPositions(fabric.positions, skin, rig.skinMatrices());
  const colliders = inCuttingStance(pattern.body).map((part): Collider => ({
    from: Float64Array.from(part.from), to: Float64Array.from(part.to),
    previousFrom: Float64Array.from(part.from), previousTo: Float64Array.from(part.to),
    fromRadius: part.fromRadius, toRadius: part.toRadius, limb: limbOf(part.bone), pushes: (limb) => pushes(part.bone, limb),
    padding: isUnderTrousers(part.bone) ? pattern.overHips : 0,
  }));

  let anchors = fabric.positions.slice();
  const moveTo = (matrices: readonly Matrix4[]) => {
    const next = new Float32Array(anchors.length);
    skinPositions(bind, skin, matrices, next);
    sim.carry(next, anchors);
    anchors = next;
    colliders.forEach((collider, i) => moveCollider(collider, pattern.body[i]!, matrices[BONE_INDEX[pattern.body[i]!.bone]]!));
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

/** 0 for the trunk, then one number for each arm and leg. */
export function limbOf(bone: string): number {
  if (/^(upperArm|forearm|wrist|hand)/.test(bone)) return bone.endsWith('L') ? 1 : 2;
  if (/^(thigh|shin|foot|toes)/.test(bone)) return bone.endsWith('L') ? 3 : 4;
  return 0;
}

/** Whether cloth on `limb` minds this part of him. His belly rests on a raised thigh with the trousers squeezed flat in between, so it never pushes them out. */
export function pushes(bone: string, limb: number): boolean {
  return limb < 3 || !/^(spine|belly)/.test(bone);
}

export function isUnderTrousers(bone: string): boolean {
  return /^(hips|spine|thigh)/.test(bone);
}

function moveCollider(collider: Collider, part: BodyPart, matrix: Matrix4): void {
  collider.previousFrom.set(collider.from);
  collider.previousTo.set(collider.to);
  new Vector3(...part.from).applyMatrix4(matrix).toArray(collider.from);
  new Vector3(...part.to).applyMatrix4(matrix).toArray(collider.to);
}

/** The surface that is seen: the cloth made smooth, with its edges turned in, and what the knit needs to know about each place on it. */
function finishSurface(pattern: GarmentPattern, fabric: Fabric): GarmentSurface {
  const fine = subdivide(fabric.indices, fabric.positions.length / 3);
  const flat = applyStencil(fine.stencil, fabric.positions);
  const outerCount = flat.length / 3;
  const lip = foldOpenings({ positions: flat, indices: fine.indices }, pattern.hem);
  const trims = buildTrims(pattern, { positions: flat, indices: fine.indices });
  const { turned } = lip;
  const sewnOn = (corner: number) => outerCount + turned.length + corner;
  return {
    indices: Uint32Array.from([...lip.indices, ...trims.cloth.map(sewnOn)]),
    metal: Uint32Array.from(trims.metal, sewnOn),
    outerCount,
    stencil: createStencil([
      ...Array.from({ length: outerCount }, (_, v) => blendAt(fine.stencil, v)),
      ...turned.map(({ behind }) => blendOfBlends(behind, fine.stencil)),
      ...trims.vertices.map(({ on }) => blendOfBlends(on, fine.stencil)),
    ]),
    off: {
      nearest: Uint32Array.from([...turned, ...trims.vertices], ({ nearest }) => nearest),
      out: Float32Array.from([...turned.map(({ inward }) => -inward), ...trims.vertices.map(({ height }) => height)]),
      rimBelow: Uint32Array.from([...turned.map(({ rimBelow }) => rimBelow ?? NOT_ON_RIM), ...trims.vertices.map(() => NOT_ON_RIM)]),
    },
    extras: describeCloth(pattern, flat, lip, trims),
  };
}

/** A blend of points that are themselves blends, in terms of what those are made of. */
function blendOfBlends(blend: readonly Share[], stencil: Stencil): Share[] {
  const total = new Map<number, number>();
  for (const [point, share] of blend) for (const [from, weight] of blendAt(stencil, point)) total.set(from, (total.get(from) ?? 0) + weight * share);
  return [...total];
}

/** What the cashmere looks like at each vertex, which goes by where that lay on the flat garment. */
function describeCloth(pattern: GarmentPattern, flat: Float32Array, { turned }: Lip, { vertices }: Trims): PartGeometry['extras'] {
  const onCloth = Array.from({ length: flat.length / 3 }, (_, v) => v);
  const place = (v: number): Vec3 => [flat[v * 3]!, flat[v * 3 + 1]!, flat[v * 3 + 2]!];
  const places = [
    ...onCloth.map((v) => ({ at: place(v), inside: 0, sewnOn: false })),
    ...turned.map(({ edge, depth }) => ({ at: place(edge), inside: depth, sewnOn: false })),
    ...vertices.map(({ at, inside }) => ({ at, inside, sewnOn: true })),
  ];
  const each = (size: number, of: (each: (typeof places)[number]) => readonly number[]) => ({ size, array: Float32Array.from(places.flatMap(of)) });
  return {
    // Where the vertex was on the flat garment: xyz drives the knit, w tells sleeves from body.
    aCloth: each(4, ({ at }) => [...at, pattern.grain(...at)[0]]),
    aFinish: each(3, ({ at, inside, sewnOn }) => [sewnOn ? 1 : pattern.seam(...at), pattern.rib(...at).amount, inside]),
    aRib: each(2, ({ at }) => [Math.cos(pattern.rib(...at).angle), Math.sin(pattern.rib(...at).angle)]),
    aZip: each(2, ({ at, sewnOn }) => (sewnOn ? [1, -1] : [pattern.zip(...at).across, pattern.zip(...at).parted])),
  };
}
