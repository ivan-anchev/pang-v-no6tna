import { coarserTriangles } from '../../geometry/coarser';
import { readParts } from '../build/parts-file';
import { layOutClothes } from '../cloth/layout';
import type { PackedStrands } from '../hair/packed';
import { readStrands, type StoredStrands } from '../hair/stored';
import { drawIris, drawWhite } from '../materials/eye-picture';
import { drawCreases, drawSkinRelief } from '../materials/relief-picture';
import { readSmallPack } from '../small-pack';

/** What takes too long to do between two frames. Each of these needs only what it is given, and gives back plain data. */
export const JOBS = { coarserTriangles, drawCreases, drawIris, drawSkinRelief, drawWhite, layOutClothes, readHair, readParts, readSmallPack };
export type Jobs = typeof JOBS;

/** Reads a head of hair, region by region. */
async function readHair(file: Uint8Array<ArrayBuffer>): Promise<Record<string, PackedStrands>> {
  const regions = await readSmallPack<Record<string, StoredStrands>>(file);
  return Object.fromEntries(Object.entries(regions).map(([region, stored]) => [region, readStrands(stored)]));
}
