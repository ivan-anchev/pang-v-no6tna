import { ImageBitmapLoader, LinearMipmapLinearFilter, Texture } from 'three';

/** A picture to wrap something in, unpacked before the page has to touch it: an `Image` would hold the page up when it is first drawn. */
export async function loadTexture(address: string): Promise<Texture> {
  const picture = await new ImageBitmapLoader().setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).loadAsync(address);
  const texture = new Texture(picture);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
