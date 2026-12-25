import { FACINGS, postureFacing } from './facing';
import type { MoveSet } from './motion/move-set';
import type { Rig } from './rig/rig';

/** How much air is left between two men's hands when they stand as near as they get, in metres. */
const BETWEEN_HANDS = 0.05;

/** How far in front of him his hands and what they hold come while he keeps his guard, on his feet or down, in metres. The rig is left like that. */
export function guardReach(rig: Rig, { guard, crouched }: MoveSet): number {
  return Math.max(...FACINGS.flatMap((facing) => [guard, crouched].map((pose) => {
    rig.apply(postureFacing(facing, rig.guards, pose, guard));
    return rig.handsReach();
  })));
}

/** How near two men who reach that far stand to each other at the least: neither's hands come into the other's guard. */
export const nearestApart = (one: number, other: number): number => one + other + BETWEEN_HANDS;
