import { coarserTriangles } from '../../geometry/coarser';
import { layOutClothes } from '../cloth/layout';
import { drawIris, drawWhite } from '../materials/eye-picture';
import { drawCreases, drawSkinRelief } from '../materials/relief-picture';
import { readSmallPack } from '../small-pack';

/** What takes too long to do between two frames. Each of these needs only what it is given, and gives back plain data. */
export const JOBS = { coarserTriangles, drawCreases, drawIris, drawSkinRelief, drawWhite, layOutClothes, readSmallPack };
export type Jobs = typeof JOBS;
