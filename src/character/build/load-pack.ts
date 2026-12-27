import { downloadBytes } from '../../download';
import { aside } from '../aside';

/** Fetches what was made ahead of time and written with `writeSmallPack`, in one piece or several. The caller knows what that was. */
export async function loadPack<Data>(...addresses: readonly string[]): Promise<Data> {
  const pieces = await Promise.all(addresses.map(downloadBytes));
  return await aside('readSmallPack', new Uint8Array(await new Blob(pieces).arrayBuffer())) as Data;
}
