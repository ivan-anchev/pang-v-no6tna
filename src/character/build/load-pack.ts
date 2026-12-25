import { aside } from '../aside';

/** Fetches what was made ahead of time and written with `writeSmallPack`. The caller knows what that was. */
export async function loadPack<Data>(address: string): Promise<Data> {
  return await aside('fetchPack', new URL(address, location.href).href) as Data;
}
