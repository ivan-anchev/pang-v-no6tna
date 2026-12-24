import type { MoveSet } from '../../../character/motion/move-set';
import { GUARD } from './guard';
import { ATTACKS } from './moves/attacks';
import { JUMP_BACK, JUMP_FORWARD, LANDED, createJump } from './moves/jump';
import { LEAP_FORWARD, LEAP_LANDED, OPEN_ARMS, createLeap } from './moves/leap';
import { SMOKE } from './moves/smoke';
import { CROUCHED } from './moves/stances';
import { WALK_BACK, WALK_FORWARD } from './moves/walk';

export const MOVES: MoveSet = {
  guard: GUARD,
  crouched: CROUCHED,
  walk: { forward: WALK_FORWARD, back: WALK_BACK },
  jump: { create: createJump, reach: { held: { forward: JUMP_FORWARD, back: JUMP_BACK }, free: 0 }, lands: LANDED },
  // A leap goes forward unless he is held back. There is no leaping backwards: he would land on the wrong foot.
  leap: { create: createLeap, reach: { held: { forward: LEAP_FORWARD, back: 0 }, free: LEAP_FORWARD }, lands: LEAP_LANDED },
  acts: { ...ATTACKS, trick: SMOKE, 'open-arms': OPEN_ARMS },
};
