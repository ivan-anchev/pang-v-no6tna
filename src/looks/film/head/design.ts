import type { Vec3 } from '../../../geometry/sdf';
import type { ModelledHair } from '../hair/design';
import type { HairPaint } from '../hair/material';
import type { Fur } from './fur';
import type { LashLine } from './lids';
import type { EyePaint, SkinPaint } from './materials';
import type { Push } from './push';

/** How one man's head is modelled. All places are in head space, in centimetres. */
export interface HeadDesign {
  skin: SkinPaint;
  /** Where blood is near the surface, and how near. */
  flush: readonly { at: Vec3; reach: Vec3; share: number }[];
  /** How often every bump and crease is drawn towards its neighbours before anything is put back on purpose. */
  smoothed: number;
  pushes: readonly Push[];
  eyes: EyePaint & {
    /** How many times its own size an eye is. */
    size: number;
    /** How much further his lids are open, as a share of how far they close when he blinks. */
    open: number;
    lashes: LashLine;
    lash: number;
  };
  /** Beard, moustache and brows. */
  furs: readonly FurDesign[];
  hair: ModelledHair;
}

export interface FurDesign extends Omit<Fur, 'cover'> {
  /** Where it grows: where his own beard does, with its edge evened out so far, or wherever this says, from 0 to 1. */
  grows: { asHisBeard: number } | ((at: Vec3) => number);
  /** How much of its colour is on the skin under it, from 0 to 1. */
  shade: number;
  paint: HairPaint;
}
