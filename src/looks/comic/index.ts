import { AS_HE_IS } from '../../character';
import { DrawnPicture } from '../drawing/drawn-picture';
import type { Look } from '../look';
import { inked } from './ink';
import { drawFlat } from './flat';

/** A printed comic: flat colours in two tones, dots in the shadows and ink lines round everything. */
export const COMIC: Look = {
  draw: drawFlat,
  shape: { ...AS_HE_IS, head: 1.04, calmFolds: 1 },
  lighting: {
    // A bare lamp, so that shadows have an edge to draw.
    key: { colour: 0xffffff, intensity: 1, width: 0.012 },
    rims: [{ colour: 0xffffff, intensity: 1 }, { colour: 0xffffff, intensity: 1 }],
    allRound: 0,
  },
  takePictures: (renderer, scene, camera) => new DrawnPicture(renderer, scene, camera, { draw: inked, finish: (picture) => picture }),
};
