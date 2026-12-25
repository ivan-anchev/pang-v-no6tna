import type { Shape } from '../../character';
import { Photograph } from '../../stage/photograph';
import type { Figure, Look } from '../look';
import type { HeadDesign } from './head/design';
import { modelHead } from './head/model-head';
import { NO6TNA } from './men/no6tna';
import { XIAO_PANG } from './men/xiao-pang';
import { drawMan, drawModelled, type ManPaint } from './models';
import { print } from './print';

/** One man as this film has him. */
export interface Part extends ManPaint {
  shape: Omit<Shape, 'remodel'>;
  head: HeadDesign;
}

/** Skin throws red light onto skin. All of it would make his sockets look sore. */
const SKIN_BOUNCE = 0.4;

const cast = (part: Part): Figure => ({ draw: drawMan(part), shape: { ...part.shape, remodel: (his) => modelHead(his, part.head) } });

/** A 3D animated film: men modelled from big simple forms, with hair in heavy locks, thick soft clothes, and warm light against cool. */
export const FILM: Look = {
  draw: drawModelled,
  // For anybody who has no part in it yet.
  shape: { tall: 1, head: 1.13, hands: 1.12, calmFolds: 1 },
  men: { 'xiao-pang': cast(XIAO_PANG), no6tna: cast(NO6TNA) },
  lighting: {
    key: { colour: 0xffeedd, intensity: 2.5, width: 0.085 },
    rims: [{ colour: 0x9fc4ff, intensity: 2.6 }, { colour: 0xffc890, intensity: 1.7 }],
    allRound: 0.9,
  },
  takePictures: (renderer, scene, camera) => new Photograph(renderer, scene, camera, print, SKIN_BOUNCE),
};
