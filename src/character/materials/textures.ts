import { RepeatWrapping, type Texture } from 'three';
import { aside } from '../aside';
import { toTexture, type Picture } from './picture';
import type { SkinKind } from './relief-picture';

/** Each kind once it has been asked for. It is the same on everyone. */
const skinReliefs = new Map<SkinKind, Promise<Texture>>();

/** Pores and the fine crossed lines between them. */
export function skinRelief(of: SkinKind): Promise<Texture> {
  const relief = skinReliefs.get(of) ?? aside('drawSkinRelief', of).then(tiled);
  skinReliefs.set(of, relief);
  return relief;
}

/** Edge to edge of the relief of creases, in metres, and the steepest slope it holds: over the whole of it slopes come to about 1. */
export const CREASES = { tile: 0.26, steepest: 3 };

let creases: Promise<Texture> | undefined;

export function creaseRelief(): Promise<Texture> {
  creases ??= aside('drawCreases').then(tiled);
  return creases;
}

function tiled(picture: Picture): Texture {
  const texture = toTexture(picture, 8);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}
