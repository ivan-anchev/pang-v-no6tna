import { smoothstep } from '../../geometry/sdf';
import { blend, distance } from '../../geometry/vec';
import type { Pose } from '../rig/pose';
import { handTowards, seenFromChest } from './on-chest';

/** From how near the other man on he has his guard all the way in, and from how far off he holds it out again, in metres. */
const NEAR = { all: 1, none: 1.3 };

/** How far his free arm may be from where he guards with it, in radians, to come in all the way, and from when on it is busy with something else. */
const FREE_ARM = { guards: 0.3, busy: 0.8 };

/** The same for the hand he guards with, in metres, as his chest sees it: he may have shut his guard. */
const GUARDING_HAND = { guards: 0.14, busy: 0.19 };

/** `pose` with his hands drawn in towards where `close` has them, as the other man is only `apart` metres off. A hand on its way to his lips stays, one that strikes does, and so do both once he is off his feet. */
export function drawnIn(pose: Pose, close: Pose, apart: number): Pose {
  const share = (1 - smoothstep(NEAR.all, NEAR.none, apart)) * (1 - pose.kick[2]);
  return share === 0 ? pose : handTowards(freeArmTowards(pose, close, share), close, share * (1 - pose.stickToLips[0]) * isGuarding(pose, close));
}

/** How far the hand he guards with is only on guard, from 0 to 1. */
function isGuarding(pose: Pose, close: Pose): number {
  const off = distance(seenFromChest(pose).wristL, seenFromChest(close).wristL);
  return 1 - smoothstep(GUARDING_HAND.guards, GUARDING_HAND.busy, off);
}

function freeArmTowards(pose: Pose, close: Pose, share: number): Pose {
  const off = distance(pose.upperArmR, close.upperArmR) + distance(pose.forearmR, close.forearmR);
  const comes = share * (1 - smoothstep(FREE_ARM.guards, FREE_ARM.busy, off));
  return { ...pose, upperArmR: blend(pose.upperArmR, close.upperArmR, comes), forearmR: blend(pose.forearmR, close.forearmR, comes) };
}
