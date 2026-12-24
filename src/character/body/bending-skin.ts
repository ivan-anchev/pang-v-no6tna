import { Mesh, Vector4 } from 'three';
import type { MeshPhysicalNodeMaterial, Node, UniformArrayNode } from 'three/webgpu';
import { Fn, attribute, cross, dot, length, normalGeometry, normalLocal, positionGeometry, select, uniformArray, vec4 } from 'three/tsl';
import { Detail } from '../detail';
import type { Follower, Stance } from '../following';
import { movedFrom } from '../materials/moved-from';
import { PER_BONE, toRigids } from '../rig/dual-quaternion';
import { BONE_NAMES } from '../rig/skeleton';
import type { SkinnedPart } from '../skinned-part';
import { toSkinnedGeometry } from '../to-buffer-geometry';

/** Each bone's turn and shift, one after the other. */
type Rigids = UniformArrayNode<'vec4'>;
const PER_RIGID = PER_BONE / 4;

/**
 * Bare skin that keeps its thickness however far a joint bends or twists: see `dual-quaternion.ts`. It is drawn in the space he
 * walks about in, not hung on his bones.
 */
export class BendingSkin implements Follower {
  readonly object: Mesh;
  private readonly now = rigids();
  private readonly before = rigids();
  private readonly bones: Record<'now' | 'before', Rigids>;
  private readonly detail: Detail | undefined;

  constructor(part: SkinnedPart, material: MeshPhysicalNodeMaterial) {
    this.bones = { now: uniformArray<'vec4'>(this.now, 'vec4'), before: uniformArray<'vec4'>(this.before, 'vec4') };
    material.positionNode = movedFrom(bent(this.bones.before).place, bentWithNormal(this.bones.now));
    const geometry = toSkinnedGeometry(part);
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
    this.now.forEach((value, i) => value.fromArray(numbers, i * 4));
  }
}

const rigids = () => Array.from({ length: BONE_NAMES.length * PER_RIGID }, () => new Vector4());

function bentWithNormal(bones: Rigids): Node<'vec3'> {
  return Fn(() => {
    const { place, turn } = bent(bones);
    normalLocal.assign(turned(turn, normalGeometry));
    return place;
  })();
}

/** Where the bones have carried a vertex, and how they turned it there. */
function bent(bones: Rigids): { place: Node<'vec3'>; turn: Node<'vec4'> } {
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
