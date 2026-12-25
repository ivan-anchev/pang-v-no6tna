import type { Shape } from '../../character';
import type { HeadDesign } from './head/design';
import type { ManPaint } from './models';

/** One man as this film has him. */
export interface Part extends ManPaint {
  shape: Omit<Shape, 'remodel'>;
  /** How his head is modelled anew. Without it he keeps his own. */
  head?: HeadDesign;
}
