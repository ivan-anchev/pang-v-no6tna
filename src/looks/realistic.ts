import { AS_HE_IS } from '../character';
import { grade } from '../stage/grade';
import { STUDIO } from '../stage/lights';
import { Photograph } from '../stage/photograph';
import type { Look } from './look';

/** Everything as it was made, photographed in a studio. */
export const REALISTIC: Look = {
  draw: (made) => made,
  shape: AS_HE_IS,
  lighting: STUDIO,
  takePictures: (renderer, scene, camera) => new Photograph(renderer, scene, camera, grade),
};
