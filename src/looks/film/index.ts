import type { Look } from '../look';
import { Photograph } from '../../stage/photograph';
import { drawModelled } from './models';
import { print } from './print';

/** A 3D animated film: simplified men with bigger heads, hands and eyes, chunky hair and plain cloth, in soft bright light. */
export const FILM: Look = {
  draw: drawModelled,
  shape: { head: 1.13, hands: 1.12, eyes: 1.24, calmFolds: 1 },
  lighting: {
    key: { colour: 0xfff0dc, intensity: 2.7, width: 0.085 },
    rims: [{ colour: 0xa9c8ff, intensity: 2.6 }, { colour: 0xffc890, intensity: 2.6 }],
    allRound: 1,
  },
  takePictures: (renderer, scene, camera) => new Photograph(renderer, scene, camera, print),
};
