import type { WebGPURenderer } from 'three/webgpu';
import { createFighter, type Facing, type Fighter, type FighterDefinition } from '../character';
import { NO6TNA } from './no6tna';
import { XIAO_PANG } from './xiao-pang';

/** Someone who can be picked. */
export interface Contender extends Pick<FighterDefinition<never>, 'name' | 'title' | 'trick'> {
  /** What the controls call what only he has: with the special key alone, and with forward held as well. */
  specials: { up: string; ahead: string };
  /** Which way he faces from his side of the stage. */
  faces: Facing;
  create: (renderer: WebGPURenderer) => Promise<Fighter>;
}

/** Who is on together: one man, or two facing each other. */
export type Cast = readonly [Contender] | readonly [Contender, Contender];

export const sameCast = (one: readonly Contender[], other: readonly Contender[]): boolean => one.length === other.length && one.every((each, i) => each === other[i]);

function contender<Parts>(definition: FighterDefinition<Parts>, faces: Facing): Contender {
  const { name, title, trick, moves } = definition;
  return { name, title, trick, specials: { up: moves.leap ? moves.leap.called : moves.specials.up.called, ahead: moves.specials.ahead.called }, faces, create: (renderer) => createFighter(renderer, definition) };
}

/** The first one is there when nobody has been picked, and has the left side of the stage. */
export const ROSTER: readonly [Contender, Contender] = [contender(XIAO_PANG, 'right'), contender(NO6TNA, 'left')];
