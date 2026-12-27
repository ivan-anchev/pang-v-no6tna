import { aside } from '../aside';

/** Fetches what was made ahead of time and written with `writeSmallPack`. The caller knows what that was. */
export async function loadPack<Data>(address: string): Promise<Data> {
  return await aside('fetchPack', wholeAddress(address)) as Data;
}

/** Fetches a fighter's parts, which `parts.ts` says the kinds of. */
export async function loadParts<Parts>(addresses: readonly string[]): Promise<Parts> {
  return await aside('fetchParts', addresses.map(wholeAddress)) as Parts;
}

/** Jobs aren't done where the page is, so they need all of an address. */
export const wholeAddress = (address: string) => new URL(address, location.href).href;
