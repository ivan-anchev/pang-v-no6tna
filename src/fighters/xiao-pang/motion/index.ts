import type { MoveSet } from '../../../character/motion/move-set';
import { DRAWN_IN, GUARD } from './guard';
import { IDLE } from './idle';
import { ENDINGS } from './moves/endings';
import { ENTRANCE } from './moves/entrance';
import { HEAVY } from './moves/heavy';
import { LIGHTS } from './moves/light';
import { JUMP_BACK, JUMP_FORWARD, LANDED, createJump } from './moves/jump';
import { LEAP_FORWARD, LEAP_LANDED, LEAP_STRIKES, OPEN_ARMS, createLeap, cutShort } from './moves/leap';
import { OVER } from './moves/over';
import { REELS } from './moves/reels';
import { SMOKE } from './moves/smoke';
import { SHUT, SHUT_LOW } from './moves/shut';
import { CROUCHED } from './moves/stances';
import { WALK_BACK, WALK_FORWARD } from './moves/walk';

export const MOVES: MoveSet = {
  guard: GUARD,
  crouched: CROUCHED,
  drawnIn: DRAWN_IN,
  idle: IDLE,
  shut: { standing: SHUT, low: SHUT_LOW },
  walk: { forward: WALK_FORWARD, back: WALK_BACK },
  jump: { create: createJump, reach: { held: { forward: JUMP_FORWARD, back: JUMP_BACK }, free: 0 }, lands: LANDED },
  // A leap goes forward unless he is held back. There is no leaping backwards: he would land on the wrong foot.
  leap: {
    create: createLeap, reach: { held: { forward: LEAP_FORWARD, back: 0 }, free: LEAP_FORWARD }, lands: LEAP_LANDED, called: 'Leap', arms: OPEN_ARMS,
    strikes: LEAP_STRIKES, cutShort,
  },
  over: OVER,
  acts: { light: LIGHTS, heavy: [HEAVY], trick: [SMOKE] },
  strikesWith: { light: 'fist', heavy: 'fist' },
  reels: REELS,
  endings: ENDINGS,
  entrance: ENTRANCE,
};
