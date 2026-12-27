import type { MoveSet } from '../../../character/motion/move-set';
import { UP_AND_BELLY } from '../../throws/up-and-belly';
import { DRAWN_IN, GUARD } from './guard';
import { IDLE } from './idle';
import { BREATHER } from './moves/breather';
import { DASH_BACK, DASH_FORWARD } from './moves/dash';
import { ENDINGS } from './moves/endings';
import { ENTRANCE } from './moves/entrance';
import { CHARGED_HEAVY } from './moves/charged-heavy';
import { HEAVY } from './moves/heavy';
import { LIGHTS } from './moves/light';
import { JUMP } from './moves/jump';
import { LEAP_FORWARD, LEAP_LANDED, LEAP_RISES, LEAP_STRIKES, OPEN_ARMS, createLeap, cutShort } from './moves/leap';
import { OVER } from './moves/over';
import { REELS } from './moves/reels';
import { SHOULDER_CHARGE } from './moves/shoulder-charge';
import { SMOKE } from './moves/smoke';
import { SHUT, SHUT_LOW } from './moves/shut';
import { CROUCHED } from './moves/stances';
import { WALK_BACK, WALK_FORWARD } from './moves/walk';
import { WEIGHT } from './timing';

export const MOVES: MoveSet = {
  guard: GUARD,
  crouched: CROUCHED,
  drawnIn: DRAWN_IN,
  idle: IDLE,
  shut: { standing: SHUT, low: SHUT_LOW },
  walk: { forward: WALK_FORWARD, back: WALK_BACK },
  dash: { forward: DASH_FORWARD, back: DASH_BACK },
  jump: JUMP,
  // A leap goes forward unless he is held back. There is no leaping backwards: he would land on the wrong foot.
  leap: {
    create: createLeap, reach: { held: { forward: LEAP_FORWARD, back: 0 }, free: LEAP_FORWARD }, lands: LEAP_LANDED, rises: LEAP_RISES, called: 'Leap', arms: OPEN_ARMS,
    strikes: LEAP_STRIKES, cutShort,
  },
  over: OVER,
  specials: { ahead: SHOULDER_CHARGE },
  acts: { light: LIGHTS, heavy: [HEAVY], trick: [SMOKE] },
  charged: CHARGED_HEAVY,
  strikesWith: { light: 'fist', heavy: 'fist' },
  heavyFromBelow: 'rising',
  weight: WEIGHT,
  reels: REELS,
  throws: UP_AND_BELLY,
  // The front of his jacket just under the collar: the collar itself is too stiff to gather in a fist.
  heldAt: { at: [-0.061, 1.453, 0.121], out: [-0.16, 0.62, 0.77] },
  endings: ENDINGS,
  entrance: ENTRANCE,
  breather: BREATHER,
};
