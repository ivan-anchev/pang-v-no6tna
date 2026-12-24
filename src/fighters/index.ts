import type { WebGPURenderer } from 'three/webgpu';
import { createFighter, type Fighter, type FighterDefinition } from '../character';
import { NO6TNA } from './no6tna';
import { XIAO_PANG } from './xiao-pang';

/** Someone who can be picked. */
export interface Contender extends Pick<FighterDefinition<never>, 'name' | 'title' | 'calls'> {
  create: (renderer: WebGPURenderer) => Promise<Fighter>;
}

function contender<Parts>(definition: FighterDefinition<Parts>): Contender {
  const { name, title, calls } = definition;
  return { name, title, calls, create: (renderer) => createFighter(renderer, definition) };
}

/** The first one is there when nobody has been picked. */
export const ROSTER: readonly [Contender, ...Contender[]] = [contender(XIAO_PANG), contender(NO6TNA)];
