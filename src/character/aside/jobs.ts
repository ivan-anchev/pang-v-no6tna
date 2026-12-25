import { coarserTriangles } from '../../geometry/coarser';
import { layOutClothes } from '../cloth/layout';
import { drawIris, drawWhite } from '../materials/eye-picture';
import { drawCreases, drawSkinRelief } from '../materials/relief-picture';
import { readSmallPack } from '../small-pack';

/** What takes too long to do between two frames. Each of these needs only what it is given, and gives back plain data. */
export const JOBS = { coarserTriangles, drawCreases, drawIris, drawSkinRelief, drawWhite, fetchPack, layOutClothes };
export type Jobs = typeof JOBS;

/** Fetches what `writeSmallPack` wrote. `address` is a whole one, as jobs aren't done where the page is. */
async function fetchPack(address: string): Promise<unknown> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${response.status} from ${address}`);
  return readSmallPack(new Uint8Array(await response.arrayBuffer()));
}
