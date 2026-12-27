import type { MoveSet } from '../../../character/motion/move-set';
import { ROUND_BY_THE_ANKLES } from '../../throws/round-by-the-ankles';
import { DRAWN_IN, GUARD } from './guard';
import { IDLE } from './idle';
import { BREATHER } from './moves/breather';
import { DASH_BACK, DASH_FORWARD } from './moves/dash';
import { ENDINGS } from './moves/endings';
import { ENTRANCE } from './moves/entrance';
import { HIT } from './moves/hit';
import { JUMP } from './moves/jump';
import { CHARGED_KICK } from './moves/charged-kick';
import { KICK } from './moves/kick';
import { LIGHTS } from './moves/light';
import { LUNGING_KICK } from './moves/lunging-kick';
import { OVER } from './moves/over';
import { REELS } from './moves/reels';
import { RISING_KNEE } from './moves/rising-knee';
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
  over: OVER,
  specials: { ahead: LUNGING_KICK, up: RISING_KNEE },
  acts: { light: LIGHTS, heavy: [KICK], trick: [HIT] },
  charged: CHARGED_KICK,
  strikesWith: { light: 'fist', heavy: 'leg' },
  heavyFromBelow: 'low',
  weight: WEIGHT,
  reels: REELS,
  throws: ROUND_BY_THE_ANKLES,
  // The front of his shirt, on the side across from the free hand of the other man.
  heldAt: { at: [0.044, 1.418, 0.103], out: [0.15, 0.38, 0.91] },
  endings: ENDINGS,
  entrance: ENTRANCE,
  breather: BREATHER,
};
