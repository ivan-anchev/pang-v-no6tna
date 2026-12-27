import { downloadBytes } from '../../download';
import { aside } from '../aside';
import type { PackedStrands } from '../hair/packed';

/** Fetches what was made ahead of time and written with `writeSmallPack`. The caller knows what that was. */
export async function loadPack<Data>(address: string): Promise<Data> {
  return await aside('readSmallPack', await downloadBytes(address)) as Data;
}

/** Fetches a head of hair, region by region. */
export const loadHair = async (address: string): Promise<Record<string, PackedStrands>> => aside('readHair', await downloadBytes(address));

/** Fetches a fighter's parts, in as many pieces as they are served in. `parts.ts` says the kinds of them. */
export async function loadParts<Parts>(addresses: readonly string[]): Promise<Parts> {
  const pieces = await Promise.all(addresses.map(downloadBytes));
  return await aside('readParts', new Uint8Array(await new Blob(pieces).arrayBuffer())) as Parts;
}
