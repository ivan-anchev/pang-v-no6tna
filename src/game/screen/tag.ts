import type { Tag } from '../setup';
import { element } from './element';

/** Who has a man, lettered like the bars: light for whoever plays here, dark for anybody else. */
export const tag = ({ says, isHere }: Tag): HTMLElement => element('b', `tag ${isHere ? '' : 'other'}`, element('span', '', says));
