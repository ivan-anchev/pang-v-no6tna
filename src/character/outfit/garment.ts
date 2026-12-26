import type { Matrix4 } from 'three';
import { smoothstep, type Vec3 } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import { applyStencil, blendAt, blendOfBlends, compact, createStencil, subdivide, type Stencil } from '../../geometry/topology';
import { endsOf, type FleshPart } from '../body/body-part';
import { inCuttingStance, standForCutting } from '../body/cutting-stance';
import { asWritten, type Pose, type Posture } from '../rig/pose';
import type { Rig } from '../rig/rig';
import { BONE_NAMES } from '../rig/skeleton';
import { skinPositions, unskinPositions, type SkinWeights } from '../rig/skinning';
import type { PartGeometry } from '../skinned-part';
import { poseSkin, type BareSkin } from './bare-skin';
import { linkCloth, type ClothLinks, type Fabric } from './cloth-links';
import { ClothSim, type ClothState, type Collider } from './cloth-sim';
import { isUnderTrousers, keepOffFloor, limbOf, pushes } from './contact';
import { evenEdges } from './even-edges';
import { evenHems, pressFlat } from './finishing';
import { keepOutside } from './keep-outside';
import { foldOpenings, type Lip } from './openings';
import type { GarmentPattern } from './pattern';
import { pressUnder } from './press-under';
import { buildTrims, type Trims } from './trims';
import { tuckIn } from './tuck-in';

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
  /** The same in a quarter of the triangles, those the cloth was cut in, for when it is too far off to tell. */
  fromAfar: Uint32Array;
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

/** What a garment is draped on: him, moving from `base` into each of `postures` in turn, and what he wears over it. */
export interface DrapedOn {
  /** Each garment is draped with a rig of its own, as it starts from how that one stands. */
  createRig: () => Rig;
  base: Pose;
  postures: readonly Posture[];
  over?: GarmentPattern | undefined;
  /** His skin, where the round shapes of a pattern's `body` aren't enough. */
  skin?: BareSkin | undefined;
}

/** How the garment hangs on him in each of `postures`, or in `base` if there are none: positions of the coarse cloth, in the bind pose. */
export function drapeGarment(pattern: GarmentPattern, on: DrapedOn): Float32Array[] {
  const { skin, drapes } = drapeAlone(pattern, on);
  const covered = on.over && drapeAlone(on.over, on);
  return drapes.map(({ positions, matrices }, i) => (
    unskinPositions(covered ? pressUnder(positions, { positions: covered.drapes[i]!.positions, indices: covered.fabric.indices }) : positions, skin, matrices)
  ));
}

/** Drapes a garment and finishes it as it would be worn by itself: its hems even, pressed, and all of it outside him. */
function drapeAlone(pattern: GarmentPattern, on: DrapedOn): { fabric: Fabric; skin: SkinWeights; drapes: Drape[] } {
  const fabric = cutFabric(pattern);
  const skin = pattern.bind(fabric.positions);
  const at = placeOf(fabric);
  const tucked = Float32Array.from({ length: fabric.positions.length / 3 }, (_, v) => pattern.tucked(...at(v)));
  const drapes = drapeOverPoses(pattern, fabric, skin, on).slice(on.postures.length === 0 ? 0 : 1).map(({ positions, matrices }) => {
    const laid = tuckIn(positions, tucked, pattern.body, matrices);
    const pressed = pressFlat(evenHems(laid, fabric, pattern), fabric, pattern);
    const kept = keepOutside(pressed, laid, limbsOf(skin), pattern.body, matrices);
    keepOffFloor(kept);
    return { positions: kept, matrices };
  });
  return { fabric, skin, drapes };
}

function placeOf({ positions }: Fabric): (v: number) => Vec3 {
  return (v) => [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
}

function cutFabric({ shape, bounds, mesh, cut }: GarmentPattern): Fabric {
  const solid = meshSdf(shape, bounds, mesh);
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

/** How each garment came to hang in the pose all its other drapes start from. Settling takes as long as a drape does, and whoever makes one makes more. */
const SETTLED = new WeakMap<GarmentPattern, ClothState>();

/** How it hangs in `base`, and then in each of `postures`. */
function drapeOverPoses(pattern: GarmentPattern, fabric: Fabric, skin: SkinWeights, { createRig, base: baseAsWritten, postures, skin: bare }: DrapedOn): Drape[] {
  const [rig, base] = [createRig(), asWritten(baseAsWritten)];
  const skinIn = bare && poseSkin(bare, pattern.body);
  const at = placeOf(fabric);
  const sim = new ClothSim({
    positions: fabric.positions,
    indices: fabric.indices,
    links: linkCloth(fabric, weaveOf(pattern, fabric)),
    hold: Float32Array.from({ length: fabric.positions.length / 3 }, (_, v) => pattern.hold(...at(v))),
    limb: limbsOf(skin),
    strays: pattern.strays,
  });
  standForCutting(rig.bones);
  const bind = unskinPositions(fabric.positions, skin, rig.skinMatrices());
  const colliders = inCuttingStance(pattern.body).map((part): Collider => ({
    from: Float64Array.from(part.from), to: Float64Array.from(part.to),
    fromRadius: part.fromRadius, toRadius: part.toRadius, limbs: [limbOf(part.bone), limbOf(part.toBone ?? part.bone)], pushes: (limb) => pushes(part.bone, limb),
    padding: isUnderTrousers(part.bone) ? pattern.overHips : 0,
  }));

  let anchors = fabric.positions.slice();
  const wearAt = (matrices: readonly Matrix4[]) => {
    anchors = new Float32Array(anchors.length);
    skinPositions(bind, skin, matrices, anchors);
    colliders.forEach((collider, i) => moveCollider(collider, pattern.body[i]!, matrices));
  };
  const moveTo = (matrices: readonly Matrix4[]) => {
    const before = anchors;
    wearAt(matrices);
    sim.carry(anchors, before);
  };

  let from = BONE_NAMES.map((name) => rig.bones[name].quaternion.clone());
  let fromHips = rig.root.position.clone();
  const moveInto = (posture: Posture) => {
    rig.apply(posture);
    const to = BONE_NAMES.map((name) => rig.bones[name].quaternion.clone());
    const toHips = rig.root.position.clone();
    for (let i = 1; i <= MOVE_STEPS + SETTLE_STEPS; i++) {
      const t = smoothstep(0, 1, i / MOVE_STEPS);
      BONE_NAMES.forEach((name, b) => rig.bones[name].quaternion.slerpQuaternions(from[b]!, to[b]!, t));
      rig.root.position.lerpVectors(fromHips, toHips, t);
      const matrices = rig.skinMatrices();
      moveTo(matrices);
      sim.step(anchors, colliders, skinIn?.(matrices));
    }
    [from, fromHips] = [to, toHips];
  };
  const standIn = (posture: Posture, cloth: ClothState) => {
    rig.apply(posture);
    [from, fromHips] = [BONE_NAMES.map((name) => rig.bones[name].quaternion.clone()), rig.root.position.clone()];
    wearAt(rig.skinMatrices());
    sim.state = cloth;
  };
  const asDraped = (): Drape => ({ positions: sim.positions.slice(), matrices: rig.skinMatrices() });

  const settled = SETTLED.get(pattern);
  if (settled) standIn(base, settled);
  else moveInto(base);
  SETTLED.set(pattern, sim.state);
  return [asDraped(), ...postures.map((posture) => {
    moveInto(posture);
    return asDraped();
  })];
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

function moveCollider(collider: Collider, part: FleshPart, matrices: readonly Matrix4[]): void {
  const [from, to] = endsOf(part, matrices);
  from.toArray(collider.from);
  to.toArray(collider.to);
}

/** The surface that is seen: the cloth made smooth, with its edges turned in, and what the knit needs to know about each place on it. */
function finishSurface(pattern: GarmentPattern, fabric: Fabric): GarmentSurface {
  const fine = subdivide(fabric.indices, fabric.positions.length / 3);
  const stencil = evenEdges(fine.stencil, fine.indices, fabric.positions, pattern.evenEdges);
  const flat = applyStencil(stencil, fabric.positions);
  const outerCount = flat.length / 3;
  const lip = foldOpenings({ positions: flat, indices: fine.indices }, pattern);
  const trims = buildTrims(pattern, { positions: flat, indices: fine.indices });
  const { turned } = lip;
  const sewnOn = (corner: number) => outerCount + turned.length + corner;
  const added = [...lip.indices.subarray(fine.indices.length), ...trims.cloth.map(sewnOn)];
  return {
    indices: Uint32Array.from([...fine.indices, ...added]),
    fromAfar: Uint32Array.from([...fabric.indices, ...added]),
    metal: Uint32Array.from(trims.metal, sewnOn),
    outerCount,
    stencil: createStencil([
      ...Array.from({ length: outerCount }, (_, v) => blendAt(stencil, v)),
      ...turned.map(({ behind }) => blendOfBlends(behind, stencil)),
      ...trims.vertices.map(({ on }) => blendOfBlends(on, stencil)),
    ]),
    off: {
      nearest: Uint32Array.from([...turned, ...trims.vertices], ({ nearest }) => nearest),
      out: Float32Array.from([...turned.map(({ inward }) => -inward), ...trims.vertices.map(({ height }) => height)]),
      rimBelow: Uint32Array.from([...turned.map(({ rimBelow }) => rimBelow ?? NOT_ON_RIM), ...trims.vertices.map(() => NOT_ON_RIM)]),
    },
    extras: describeCloth(pattern, flat, lip, trims),
  };
}

/** What the cashmere looks like at each vertex, which goes by where that lay on the flat garment. */
function describeCloth(pattern: GarmentPattern, flat: Float32Array, { turned }: Lip, { vertices }: Trims): PartGeometry['extras'] {
  const onCloth = Array.from({ length: flat.length / 3 }, (_, v) => v);
  const place = (v: number): Vec3 => [flat[v * 3]!, flat[v * 3 + 1]!, flat[v * 3 + 2]!];
  const places = [
    ...onCloth.map((v) => ({ at: place(v), inside: 0, sewnOn: false })),
    ...turned.map(({ flat: at, depth }) => ({ at, inside: depth, sewnOn: false })),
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
