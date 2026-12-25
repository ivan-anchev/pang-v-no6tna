import { AS_HE_IS } from '../../character';
import { DrawnPicture } from '../drawing/drawn-picture';
import type { Look } from '../look';
import { varnished } from './canvas';
import { drawPainted } from './paintwork';

/** Painted by hand: broad strokes of colour, warm light, cool shade and a bright edge from behind. */
export const PAINTED: Look = {
  draw: drawPainted,
  shape: { ...AS_HE_IS, calmFolds: 0.9 },
  lighting: {
    key: { colour: 0xffffff, intensity: 1, width: 0.05 },
    rims: [{ colour: 0xffffff, intensity: 1 }, { colour: 0xffffff, intensity: 1 }],
    allRound: 0,
  },
  takePictures: (renderer, scene, camera) => new DrawnPicture(renderer, scene, camera, { draw: ({ colour }) => colour, finish: varnished }),
};
