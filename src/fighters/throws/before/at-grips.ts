import { Matrix4, Vector3 } from 'three';
import { opposite, postureFacing, type Facing } from '../../../character/facing';
import type { MoveSet } from '../../../character/motion/move-set';
import { gripIn } from '../../../character/motion/throw';
import type { Throw } from './throw';
import type { Hold, Posture } from '../../../character/rig/pose';
import type { Side } from '../../../character/rig/skeleton';
import { createCharacterRig } from '../../xiao-pang/rig';

/** One of the two in a throw. */
interface AtGrips {
  moves: Pick<MoveSet, 'guard' | 'heldAt'> & { throws: Throw };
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
  const share = gripIn({ grips: [{ by: 'chest', from: 0, until: throws.letsGo }] }, seconds)?.share ?? 0;
  return share > 0 ? { ...posture, holds: { ...holdOn(thrower, thrown, seconds, facing), share } } : posture;
}

/** Where the other man's clothes are held, as the poses of him who throws see it. */
function holdOn(thrower: AtGrips, thrown: AtGrips, seconds: number, facing: Facing): Omit<Hold, 'share'> {
  const { throws } = thrower.moves;
  const { guard, heldAt } = thrown.moves;
  skeleton.apply(postureFacing(opposite(facing), thrown.guards, throws.goesDown(0).sample(seconds), guard));
  const chest = facingHim(thrower, thrown).multiply(asGuarding(thrown.guards, skeleton.carriedBy('chest')));
  const onHim = thrower.guards === 'R' ? chest.premultiply(ACROSS) : chest;
  const along = (way: Vector3) => way.transformDirection(onHim).toArray();
  return { at: new Vector3(...heldAt.at).applyMatrix4(onHim).toArray(), out: along(new Vector3(...heldAt.out)), up: along(new Vector3(0, 1, 0)) };
}

/** From the space one man is posed in to that of the other, who faces him. */
function facingHim({ moves, stature }: AtGrips, other: AtGrips): Matrix4 {
  return new Matrix4().makeTranslation(0, 0, moves.throws.apart / stature).multiply(new Matrix4().makeRotationY(Math.PI)).scale(new Vector3().setScalar(other.stature / stature));
}

/** Where a bone is on a man who guards with that hand, from where it is as his pose is written. */
const asGuarding = (guards: Side, bone: Matrix4): Matrix4 => (guards === 'R' ? bone.premultiply(ACROSS).multiply(ACROSS) : bone);
