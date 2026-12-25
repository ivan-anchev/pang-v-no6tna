import { readSmallPack } from '../small-pack';

/** Fetches the parts of a fighter that were made ahead of time. */
export async function loadParts<Parts>(url: string): Promise<Parts> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`His clothes could not be loaded: ${response.status} from ${url}`);
  return readSmallPack<Parts>(new Uint8Array(await response.arrayBuffer()));
}
