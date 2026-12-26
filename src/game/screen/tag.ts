import type { Tag } from '../setup';
import { element } from './element';

/** Who has a man, lettered like the bars: light for whoever plays, dark for the computer. */
export const tag = (who: Tag): HTMLElement => element('b', `tag ${who === 'CPU' ? 'computer' : ''}`, element('span', '', who));
