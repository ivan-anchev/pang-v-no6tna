import { Mesh, Vector4 } from 'three';
import type { MeshPhysicalNodeMaterial, Node, UniformArrayNode } from 'three/webgpu';
import { Fn, attribute, cross, dot, exp, int, length, log, normalGeometry, normalLocal, normalize, positionGeometry, select, sign, uniformArray, vec4 } from 'three/tsl';
import { Detail } from '../detail';
import type { Follower, Stance } from '../following';
import { movedFrom } from '../materials/moved-from';
import { beforeSetBack, setBack } from '../materials/set-back';
import { PER_BONE, toRigids } from '../rig/dual-quaternion';
import { BONE_NAMES } from '../rig/skeleton';
import type { SkinnedPart } from '../skinned-part';
import { toSkinnedGeometry } from '../to-buffer-geometry';
import { FOLD_COUNT, FOLD_SOFTNESS, foldPlanes, foldShares } from './folds';

/** Where he is: each bone's turn and shift, one after the other, then a point and a way for each fold of his limbs. */
type Carried = UniformArrayNode<'vec4'>;
const PER_RIGID = PER_BONE / 4;
const FIRST_FOLD = BONE_NAMES.length * PER_RIGID;

/**
 * Bare skin that keeps its thickness however far a joint bends or twists (see `dual-quaternion.ts`), and whose limbs press flat
 * where they fold (see `folds.ts`). Where a part says how far, in `aUnder`, it is set back under his clothes. It is drawn in the space he walks about in, not hung on his bones.
 */
export class BendingSkin implements Follower {
  readonly object: Mesh;
  private readonly now = nowhere();
  private readonly before = nowhere();
  private readonly detail: Detail | undefined;

  constructor(part: SkinnedPart, material: MeshPhysicalNodeMaterial) {
    const [now, before] = [this.now, this.before].map((values) => uniformArray<'vec4'>(values, 'vec4')) as [Carried, Carried];
    const under = part.extras['aUnder'] && attribute<'float'>('aUnder', 'float');
    const seen = (place: Node<'vec3'>) => (under ? setBack(place, under) : place);
    material.positionNode = movedFrom(seen(pressed(bent(before), before).place), seen(pressedWithNormal(now)));
    if (under) material.receivedShadowPositionNode = beforeSetBack(under);
    const geometry = toSkinnedGeometry(withFolds(part));
    if (part.coarseIndices) this.detail = new Detail(geometry, part.coarseIndices);
    this.object = new Mesh(geometry, material);
    this.object.frustumCulled = false;
    this.object.castShadow = this.object.receiveShadow = true;
  }

  seenClose(close: boolean): void {
    this.detail?.show(close);
  }

  advance(_seconds: number, { matrices }: Stance): void {
    this.now.forEach((value, i) => this.before[i]!.copy(value));
    this.put(matrices);
  }

  settle({ matrices }: Stance): void {
    this.put(matrices);
    this.now.forEach((value, i) => this.before[i]!.copy(value));
  }

  private put(matrices: Stance['matrices']): void {
    const numbers = toRigids(matrices);
    for (let i = 0; i < FIRST_FOLD; i++) this.now[i]!.fromArray(numbers, i * 4);
    foldPlanes(matrices).forEach(({ point, towardsUpper }, fold) => {
      this.now[FIRST_FOLD + fold * 2]!.set(...point.toArray(), 0);
      this.now[FIRST_FOLD + fold * 2 + 1]!.set(...towardsUpper.toArray(), 0);
    });
  }
}

const nowhere = () => Array.from({ length: FIRST_FOLD + FOLD_COUNT * 2 }, () => new Vector4());

function withFolds(part: SkinnedPart): SkinnedPart {
  const shares = foldShares(part.positions, { indices: part.skinIndices, weights: part.skinWeights });
  return { ...part, extras: { ...part.extras, aFold: { array: shares, size: 2 } } };
}

function pressedWithNormal(carried: Carried): Node<'vec3'> {
  return Fn(() => {
    const bend = bent(carried);
    const { place, along, squeezed } = pressed(bend, carried);
    const normal = turned(bend.turn, normalGeometry);
    // What is pressed flat faces the other half: the more squeezed, the more nearly.
    normalLocal.assign(normalize(normal.add(along.mul(dot(normal, along)).mul(squeezed.div(squeezed.oneMinus())))));
    return place;
  })();
}

interface Bend {
  place: Node<'vec3'>;
  turn: Node<'vec4'>;
}

/** Keeps a vertex on its own half of a limb that folds. `squeezed` is how much of the depth `along` the way between the halves is gone: 0 none. */
function pressed({ place }: Bend, carried: Carried) {
  const [fold, share] = [int(attribute<'vec2'>('aFold', 'vec2').x), attribute<'vec2'>('aFold', 'vec2').y];
  const at = fold.mul(2).add(FIRST_FOLD);
  const [point, along] = [carried.element(at).xyz, carried.element(at.add(1)).xyz];
  const over = exp(dot(place.sub(point), along).mul(sign(share)).div(-FOLD_SOFTNESS));
  return {
    place: place.add(along.mul(share.mul(FOLD_SOFTNESS).mul(log(over.add(1))))),
    along,
    squeezed: share.abs().mul(over.div(over.add(1))).min(0.95),
  };
}

/** Where the bones have carried a vertex, and how they turned it there. */
function bent(bones: Carried): Bend {
  const [carriers, shares] = [attribute('skinIndex', 'uvec4'), attribute('skinWeight', 'vec4')];
  const rigidOf = (slot: 'x' | 'y' | 'z' | 'w') => {
    const at = carriers[slot].mul(PER_RIGID);
    return { turn: bones.element(at), shift: bones.element(at.add(1)) };
  };
  const first = rigidOf('x');
  const terms = (['x', 'y', 'z', 'w'] as const).map((slot) => {
    const { turn, shift } = rigidOf(slot);
    // Of the two quaternions that say the same turn, the one nearest the first bone's.
    const share = shares[slot].mul(select(dot(turn, first.turn).lessThan(0), -1, 1));
    return { turn: turn.mul(share), shift: shift.mul(share) };
  });
  const sum = (part: 'turn' | 'shift') => terms.map((term) => term[part]).reduce((total, term) => total.add(term)) as Node<'vec4'>;
  const size = length(sum('turn'));
  const [turn, shift] = [sum('turn').div(size), sum('shift').div(size)];
  const along = shift.xyz.mul(turn.w).sub(turn.xyz.mul(shift.w)).add(cross(turn.xyz, shift.xyz)).mul(2);
  return { place: turned(turn, positionGeometry).add(along), turn: vec4(turn) };
}

const turned = (by: Node<'vec4'>, v: Node<'vec3'>): Node<'vec3'> => v.add(cross(by.xyz, cross(by.xyz, v).add(v.mul(by.w))).mul(2));
