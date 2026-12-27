import { coarserTriangles } from '../../geometry/coarser';
import { readParts } from '../build/parts-file';
import { layOutClothes } from '../cloth/layout';
import type { PackedStrands } from '../hair/packed';
import { readStrands, type StoredStrands } from '../hair/stored';
import { drawIris, drawWhite } from '../materials/eye-picture';
import { drawCreases, drawSkinRelief } from '../materials/relief-picture';
import { readSmallPack } from '../small-pack';

/** What takes too long to do between two frames. Each of these needs only what it is given, and gives back plain data. */
export const JOBS = { coarserTriangles, drawCreases, drawIris, drawSkinRelief, drawWhite, fetchHair, fetchPack, fetchParts, layOutClothes };
export type Jobs = typeof JOBS;

/** Fetches what `writeSmallPack` wrote. `address` is a whole one, as jobs aren't done where the page is. */
async function fetchPack(address: string): Promise<unknown> {
  return readSmallPack(await download(address));
}

/** Fetches what `writeParts` wrote and `inPieces` cut up. */
async function fetchParts(addresses: readonly string[]): Promise<Record<string, unknown>> {
  return readParts(new Uint8Array(await new Blob(await Promise.all(addresses.map(download))).arrayBuffer()));
}

async function download(address: string): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${response.status} from ${address}`);
  return new Uint8Array(await response.arrayBuffer());
}

/** Fetches a head of hair, region by region. */
async function fetchHair(address: string): Promise<Record<string, PackedStrands>> {
  const regions = await fetchPack(address) as Record<string, StoredStrands>;
  return Object.fromEntries(Object.entries(regions).map(([region, stored]) => [region, readStrands(stored)]));
}
