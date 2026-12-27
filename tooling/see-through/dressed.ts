import { Matrix4 } from 'three';
import { standForCutting } from '../../src/character/body/cutting-stance';
import { foldPlanes, foldShares, pressFolds } from '../../src/character/body/folds';
import type { WornGarment } from '../../src/character/cloth/worn-garment';
import { NOT_ON_RIM, type GarmentSurface } from '../../src/character/outfit/garment';
import { bendPoints, toRigids } from '../../src/character/rig/dual-quaternion';
import type { Posture } from '../../src/character/rig/pose';
import { PoseProximity } from '../../src/character/rig/pose-proximity';
import { BONE_INDEX, type BodyBone } from '../../src/character/rig/skeleton';
import { skinPositions } from '../../src/character/rig/skinning';
import { applyStencil, vertexNormals } from '../../src/geometry/topology';
import type { Beneath, Wearer } from './men';

/** Some of what is seen of him, where a posture has it. */
interface Shape {
  positions: Float32Array;
  /** Where each vertex is as he stands to have his clothes cut. */
  asCut: Float32Array;
  indices: Uint32Array;
  /** How much further back than it is each vertex is drawn, in metres. */
  setBack: Float32Array;
}

/** Clothes that should cover him, what of him they should cover, or what is only in the way of seeing either. */
export type Layer = Shape & (
  | { as: 'clothes' | 'in the way' }
  /** How far up his clothes each vertex belongs, in metres: less than 0 for what may be seen, and 0 where that is all the same. */
  | { as: 'him'; hidden: Float32Array }
);

type Placed = (matrices: readonly Matrix4[]) => Layer;

/** What there is to look at for skin through his clothes, and for what he wears underneath through what he wears over it. */
export interface Dressed {
  him: Layer[];
  underneath: Layer[];
}

/** A man in his clothes, hanging as they do once he has stood still for a moment: worked out as the page does on the graphics card. */
export function dressed({ rig, worn, beneath, head, upOver }: Wearer): (posture: Posture) => Dressed {
  const clothes = worn.map((garment, i) => hanging(garment, i, new PoseProximity(garment.postures, garment.movedBy, rig)));
  standForCutting(rig.bones);
  const forCutting = toRigids(rig.skinMatrices());
  const others: Placed[] = [...beneath.map((each) => bending(each, forCutting)), ...head.map(({ bone, from, to, fromRadius, toRadius }) => rigid(bone, ball(from, to, fromRadius, toRadius)))];
  return (posture) => {
    rig.apply(posture);
    const matrices = rig.skinMatrices();
    const [over, under] = clothes.map((placed) => placed(matrices)) as [Layer, Layer];
    const upUnder = Float32Array.from({ length: under.positions.length / 3 }, (_, v) => upOver(under.asCut[v * 3]!, under.asCut[v * 3 + 1]!, under.asCut[v * 3 + 2]!));
    const rest = others.map((placed) => placed(matrices));
    // His neck fills the collar that his trousers would be seen through.
    return { him: [over, under, ...rest], underneath: [over, { ...under, as: 'him', hidden: upUnder }, ...rest.map((layer): Layer => ({ ...layer, as: 'in the way' }))] };
  };
}

/** What he wears under another garment is set back where that can hang over it, as his skin is: see `underShirt` in his clothes. */
const TUCKED_BACK = { by: 0.045, from: 0.7, wholly: 0.84 };

function hanging({ garment: { cloth, surface }, drapes }: WornGarment, order: number, closeness: PoseProximity): Placed {
  const { array: flat } = surface.extras['aCloth']!;
  const asCut = Float32Array.from({ length: (flat.length / 4) * 3 }, (_, i) => flat[Math.floor(i / 3) * 4 + (i % 3)]!);
  const share = (y: number) => Math.min(1, Math.max(0, (y - TUCKED_BACK.from) / (TUCKED_BACK.wholly - TUCKED_BACK.from)));
  const setBack = Float32Array.from({ length: flat.length / 4 }, (_, v) => (order === 0 ? 0 : TUCKED_BACK.by * share(flat[v * 4 + 1]!)));
  return (matrices) => {
    const inBind = new Float32Array(drapes[0]!.length);
    closeness.weights().forEach((weight, d) => {
      if (weight > 0) drapes[d]!.forEach((value, i) => { inBind[i]! += weight * value; });
    });
    const coarse = new Float32Array(inBind.length);
    skinPositions(inBind, cloth.skin, matrices, coarse);
    return { positions: standOff(surface, applyStencil(surface.stencil, coarse)), asCut, indices: surface.indices, setBack, as: 'clothes' };
  };
}

/** Moves turned-in edges behind the cloth, and what is sewn on in front of it. */
function standOff({ indices, outerCount, off }: GarmentSurface, positions: Float32Array): Float32Array {
  const cloth = indices.filter((_, i) => [0, 1, 2].every((corner) => indices[i - (i % 3) + corner]! < outerCount));
  const normals = vertexNormals(positions, cloth);
  off.nearest.forEach((nearest, i) => {
    if (off.rimBelow[i] !== NOT_ON_RIM && off.out[i] === 0) return;
    for (const axis of [0, 1, 2]) positions[(outerCount + i) * 3 + axis]! += normals[nearest * 3 + axis]! * off.out[i]!;
  });
  return positions;
}

function bending({ part, hidden }: Beneath, forCutting: Float32Array): Placed {
  const skin = { indices: part.skinIndices, weights: part.skinWeights };
  const shares = foldShares(part.positions, skin);
  const count = part.positions.length / 3;
  const setBack = part.extras['aUnder']?.array ?? new Float32Array(count);
  const upHisClothes = Float32Array.from({ length: count }, (_, v) => hidden(part.positions[v * 3]!, part.positions[v * 3 + 1]!, part.positions[v * 3 + 2]!));
  const asCut = bendPoints(part.positions, skin, forCutting);
  return (matrices) => {
    const positions = bendPoints(part.positions, skin, toRigids(matrices));
    pressFolds(positions, shares, foldPlanes(matrices));
    return { positions, asCut, indices: part.indices, setBack, as: 'him', hidden: upHisClothes };
  };
}

function rigid(bone: BodyBone, { positions, indices }: Pick<Shape, 'positions' | 'indices'>): Placed {
  const count = positions.length / 3;
  const skin = { indices: Uint16Array.from({ length: count * 4 }, () => BONE_INDEX[bone]), weights: Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0)) };
  const [setBack, hidden] = [new Float32Array(count), new Float32Array(count)];
  return (matrices) => ({ positions: bendPoints(positions, skin, toRigids(matrices)), asCut: positions, indices, setBack, as: 'him', hidden });
}

/** One round shape of a body as triangles. */
function ball(from: readonly number[], to: readonly number[], fromRadius: number, toRadius: number): Pick<Shape, 'positions' | 'indices'> {
  const [rings, round] = [12, 20];
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j < round; j++) {
      const [tilt, turn] = [(Math.PI * i) / rings, (2 * Math.PI * j) / round];
      const [end, radius] = i <= rings / 2 ? [to, toRadius] : [from, fromRadius];
      positions.push(end[0]! + radius * Math.sin(tilt) * Math.sin(turn), end[1]! + radius * Math.cos(tilt), end[2]! + radius * Math.sin(tilt) * Math.cos(turn));
      if (i === rings) continue;
      const [here, next] = [i * round + j, i * round + ((j + 1) % round)];
      indices.push(here, here + round, next, next, here + round, next + round);
    }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}
