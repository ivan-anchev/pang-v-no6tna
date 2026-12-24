import url from 'virtual:baked-parts';
import { readPack } from '../pack-file';
import type { Parts } from './parts';

/** Fetches the parts that were made ahead of time. */
export async function loadParts(): Promise<Parts> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`His clothes could not be loaded: ${response.status} from ${url}`);
  return readPack<Parts>(await response.arrayBuffer());
}
