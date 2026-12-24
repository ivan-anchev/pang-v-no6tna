import type { WebGPURenderer } from 'three/webgpu';
import { createFighter, type Facing, type Fighter, type FighterDefinition } from '../character';
import { NO6TNA } from './no6tna';
import { XIAO_PANG } from './xiao-pang';

/** Someone who can be picked. */
export interface Contender extends Pick<FighterDefinition<never>, 'name' | 'title' | 'calls'> {
  /** Which way he faces from his side of the stage. */
  faces: Facing;
  create: (renderer: WebGPURenderer) => Promise<Fighter>;
}

/** Who is on together: one man, or two facing each other. */
export type Cast = readonly [Contender] | readonly [Contender, Contender];

function contender<Parts>(definition: FighterDefinition<Parts>, faces: Facing): Contender {
  const { name, title, calls } = definition;
  return { name, title, calls, faces, create: (renderer) => createFighter(renderer, definition) };
}

/** The first one is there when nobody has been picked, and has the left side of the stage. */
export const ROSTER: readonly [Contender, Contender] = [contender(XIAO_PANG, 'right'), contender(NO6TNA, 'left')];
