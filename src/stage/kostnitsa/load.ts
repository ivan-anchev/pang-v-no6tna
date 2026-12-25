import { ClampToEdgeWrapping, DataTexture, HalfFloatType, ImageBitmapLoader, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, SRGBColorSpace, Texture } from 'three';

const FILES = import.meta.glob<string>('./taken/*.{webp,bin}', { eager: true, query: '?url', import: 'default' });

function urlOf(name: string): string {
  const url = FILES[`./taken/${name}`];
  if (!url) throw new Error(`Костницата has no file ${name}`);
  return url;
}

/** What a picture holds: colours as a screen keeps them, or plain numbers. */
type Holds = 'colours' | 'numbers';

/** Fetches a picture that was made in Blender. `repeats` if it lies side by side without a seam. */
export async function loadPicture(name: string, holds: Holds, { repeats = false } = {}): Promise<Texture> {
  const loader = new ImageBitmapLoader();
  loader.setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' });
  const picture = new Texture(await loader.loadAsync(urlOf(`${name}.webp`)));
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
  const answer = await fetch(urlOf(`${name}.bin`));
  if (!answer.ok) throw new Error(`${name}.bin: ${answer.status}`);
  return answer.arrayBuffer();
}

/** Numbers finer than a picture can hold, four to a place, from the top row down. */
export async function loadNumbers(name: string, [wide, high]: readonly [number, number]): Promise<DataTexture> {
  const texture = new DataTexture(new Uint16Array(await loadBytes(name)), wide, high, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
