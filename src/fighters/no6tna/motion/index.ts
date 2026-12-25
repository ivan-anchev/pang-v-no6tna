import type { MoveSet } from '../../../character/motion/move-set';
import { GUARD } from './guard';
import { IDLE } from './idle';
import { HIT } from './moves/hit';
import { JUMP } from './moves/jump';
import { KICK } from './moves/kick';
import { LIGHT } from './moves/light';
import { REELS } from './moves/reels';
import { CROUCHED } from './moves/stances';
import { WALK_BACK, WALK_FORWARD } from './moves/walk';

export const MOVES: MoveSet = {
  guard: GUARD,
  crouched: CROUCHED,
  idle: IDLE,
  walk: { forward: WALK_FORWARD, back: WALK_BACK },
  jump: JUMP,
  acts: { light: LIGHT, heavy: KICK, trick: HIT },
  strikesWith: { light: 'fist', heavy: 'leg' },
  reels: REELS,
};
