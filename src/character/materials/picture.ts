import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat } from 'three';

/** A square picture, four bytes a pixel. Unlike a texture it can be drawn on another thread. */
export interface Picture {
  size: number;
  pixels: Uint8Array;
}

/** `sharp` says how well it holds up seen at a slant, from 1. */
export function toTexture({ size, pixels }: Picture, sharp: number): DataTexture {
  const texture = new DataTexture(pixels as Uint8Array<ArrayBuffer>, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = sharp;
  texture.needsUpdate = true;
  return texture;
}
