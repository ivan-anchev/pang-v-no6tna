import { ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, SRGBColorSpace, Texture } from 'three';
import { download, downloadBytes } from '../../download';
import { unpack } from './unpack';

const FILES = import.meta.glob<string>('./taken/*.{avif,webp,bin}', { eager: true, query: '?url', import: 'default' });

function urlOf(name: string, ...kinds: readonly string[]): string {
  const [url] = kinds.flatMap((kind) => FILES[`./taken/${name}.${kind}`] ?? []);
  if (!url) throw new Error(`Костницата has no file ${name}`);
  return url;
}

/** What a picture holds: colours as a screen keeps them, or plain numbers. */
type Holds = 'colours' | 'numbers';

/** Fetches a picture that was made in Blender. `repeats` if it lies side by side without a seam. */
export async function loadPicture(name: string, holds: Holds, { repeats = false } = {}): Promise<Texture> {
  const file = await (await download(urlOf(name, 'avif', 'webp'))).blob();
  const picture = new Texture(await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' }));
  picture.colorSpace = holds === 'colours' ? SRGBColorSpace : NoColorSpace;
  picture.flipY = false;
  picture.wrapS = picture.wrapT = repeats ? RepeatWrapping : ClampToEdgeWrapping;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 16;
  picture.needsUpdate = true;
  return picture;
}

export async function loadBytes(name: string): Promise<ArrayBuffer> {
  return unpack(await downloadBytes(urlOf(name, 'bin')));
}

/** Numbers finer than a picture can hold, four to a place, row by row. */
export async function loadNumbers(name: string, [wide, high]: readonly [number, number]): Promise<DataTexture> {
  const texture = new DataTexture(new Uint16Array(await loadBytes(name)), wide, high, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
