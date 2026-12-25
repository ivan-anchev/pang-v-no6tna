import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Channel, Pose } from '../rig/pose';
import { chestPlace } from '../rig/trunk';

/** The channels that say where the hand he guards with is and how it is held. */
const HAND = { place: 'wristL', ways: ['elbowL', 'knucklesL', 'backL'] } as const satisfies { place: Channel; ways: readonly Channel[] };

/** `pose` with its guarding hand as his chest sees it, for mixing it with others wherever his chest is. */
export const seenFromChest = (pose: Pose): Pose => withHandMoved(pose, chestPlace(pose).invert());

/** The other way round: puts the hand of a pose from `seenFromChest` back in front of his chest. */
export const backOnChest = (pose: Pose): Pose => withHandMoved(pose, chestPlace(pose));

function withHandMoved(pose: Pose, move: Matrix4): Pose {
  const turn = new Quaternion().setFromRotationMatrix(move);
  const turned = Object.fromEntries(HAND.ways.map((way) => [way, new Vector3(...pose[way]).applyQuaternion(turn).toArray()]));
  return { ...pose, ...turned, [HAND.place]: new Vector3(...pose[HAND.place]).applyMatrix4(move).toArray() };
}
