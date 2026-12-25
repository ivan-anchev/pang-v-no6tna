import type { HairDesign, Tie } from '../hair/design';
import type { EyePaint, SkinPaint } from './materials';
import type { Push } from './push';

/** How one man's own head is drawn. All places are in head space, in centimetres. */
export interface HeadDesign {
  skin: SkinPaint;
  /** How often small bumps are drawn towards what is round them. His features stay as they are. */
  smoothed: number;
  /** What is made a little more like him. Nothing goes further than a few millimetres. */
  pushes: readonly Push[];
  eyes: EyePaint & {
    /** How many times its own size an eye is. */
    size: number;
    /** How much further his lids are open, as a share of how far they close when he blinks. */
    open: number;
  };
  /** How his hair is modelled in locks. Left out where his own fine strands stay. */
  hair?: readonly HairDesign[];
  tie?: Tie;
}
