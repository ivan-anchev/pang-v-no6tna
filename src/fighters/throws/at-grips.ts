import { Matrix4, Vector3 } from 'three';
import { opposite, postureFacing, type Facing } from '../../character/facing';
import type { MoveSet } from '../../character/motion/move-set';
import { ankleHeld } from '../../character/ankle-held';
import { gripIn, type Grip, type GripName } from '../../character/motion/throw';
import type { HeldAt } from '../../character/holdable';
import type { Hold, Posture } from '../../character/rig/pose';
import type { BodyBone, Side } from '../../character/rig/skeleton';
import { createCharacterRig } from '../xiao-pang/rig';

/** One of the two in a throw. */
interface AtGrips {
  moves: MoveSet;
  /** The hand he guards with. His poses are written for the left. */
  guards: Side;
  stature: number;
}

/** Everybody has the same bones, so one skeleton says where the chest is of whoever takes a pose. */
const skeleton = createCharacterRig();
const ACROSS = new Matrix4().makeScale(-1, 1, 1);

/** How he who throws is posed so many seconds into it, with his hand on the clothes of the other man, wherever the throw has that one by then. */
export function throwing(thrower: AtGrips, thrown: AtGrips, seconds: number, facing: Facing): Posture {
  const { throws, guard } = thrower.moves;
  const posture = postureFacing(facing, thrower.guards, throws.throws(0).sample(seconds), guard);
  const grip = gripIn(throws, seconds);
  return grip ? { ...posture, holds: { ...holdOn(thrower, thrown, seconds, facing, grip.by), share: grip.share } } : posture;
}

/** Where the other man is held, as the poses of him who throws see it. */
function holdOn(thrower: AtGrips, thrown: AtGrips, seconds: number, facing: Facing, by: GripName): Omit<Hold, 'share'> {
  const { throws } = thrower.moves;
  const { guard, heldAt } = thrown.moves;
  skeleton.apply(postureFacing(opposite(facing), thrown.guards, throws.goesDown(0).sample(seconds), guard));
  const onHim = (bone: BodyBone): Matrix4 => {
    const carried = facingHim(thrower, thrown).multiply(asGuarding(thrown.guards, skeleton.carriedBy(thrown.guards === 'R' ? otherSide(bone) : bone)));
    return thrower.guards === 'R' ? carried.premultiply(ACROSS) : carried;
  };
  const { at, out, up } = by === 'ankle' ? ankleHeld(thrown.guards, onHim) : onChest(heldAt, onHim('chest'));
  return { at: at.toArray(), out: out.toArray(), up: up.toArray() };
}

const onChest = ({ at, out }: Grip, chest: Matrix4): HeldAt => (
  { at: new Vector3(...at).applyMatrix4(chest), out: new Vector3(...out).transformDirection(chest), up: new Vector3(0, 1, 0).transformDirection(chest) }
);
const otherSide = (bone: BodyBone) => bone.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L')) as BodyBone;

/** From the space one man is posed in to that of the other, who faces him. */
function facingHim({ moves, stature }: AtGrips, other: AtGrips): Matrix4 {
  return new Matrix4().makeTranslation(0, 0, moves.throws.apart / stature).multiply(new Matrix4().makeRotationY(Math.PI)).scale(new Vector3().setScalar(other.stature / stature));
}

/** Where a bone is on a man who guards with that hand, from where it is as his pose is written. */
const asGuarding = (guards: Side, bone: Matrix4): Matrix4 => (guards === 'R' ? bone.premultiply(ACROSS).multiply(ACROSS) : bone);
