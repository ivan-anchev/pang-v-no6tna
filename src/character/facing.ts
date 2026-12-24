import type { Side } from './rig/skeleton';

/** Which way he faces along the stage, as the side camera sees it. */
export type Facing = 'left' | 'right';

/** Which way along the stage's x that is. */
export const TOWARDS: Record<Facing, -1 | 1> = { left: -1, right: 1 };

/** The foot he puts in front, so that his chest and face are open to the side camera. */
export const LEADING_FOOT: Record<Facing, Side> = { left: 'R', right: 'L' };
