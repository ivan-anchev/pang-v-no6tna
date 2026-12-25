import { SRGBColorSpace, type Texture } from 'three';
import { aside } from '../aside';
import type { EyeColours } from './eye-picture';
import { toTexture, type Picture } from './picture';

/** What is painted on both of a man's eyes. */
export interface EyePaint {
  iris: Texture;
  white: Texture;
}

export async function paintEyes({ inner, outer, white }: EyeColours): Promise<EyePaint> {
  const colours = { inner, outer, white };
  const [iris, ball] = await Promise.all([aside('drawIris', colours), aside('drawWhite', colours)]);
  return { iris: inColour(iris), white: inColour(ball) };
}

function inColour(picture: Picture): Texture {
  const texture = toTexture(picture, 4);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
