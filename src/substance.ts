import type { Material, Texture } from 'three';
import type { Node } from 'three/webgpu';
import type { HairRegion, Ribbon } from './character/materials/hair';

/**
 * What something on the stage is, apart from how it is lit and drawn. Whoever makes a material `describe`s it, so that a look
 * can draw the same thing its own way. Colours are the plain ones, without weave, pores, dirt or light.
 */
export type Substance =
  | { kind: 'face'; albedo: Texture; open: Node<'float'> }
  | { kind: 'skin'; colour: Node<'vec3'> }
  | { kind: 'hair'; region: HairRegion; ribbon: (wider: number) => Ribbon }
  | { kind: 'cloth'; colour: Node<'vec3'>; sewn: Sewn }
  /** Rubber, plastic, laces: whatever has one plain colour. */
  | { kind: 'thing'; colour: Node<'vec3'> }
  | { kind: 'glass'; colour: Node<'vec3'> }
  | { kind: 'eye'; iris: Node<'vec3'>; irisRadius: number; pupilRadius: number }
  /** `cover` is how much of what is behind it a place in a puff hides, from 0 to 1. */
  | { kind: 'smoke'; cover: Node<'float'>; puff: Puff }
  /** Loose fibres that only soften an edge. */
  | { kind: 'fuzz' }
  /** The grey studio, which each look paints as a backdrop of its own. */
  | { kind: 'set'; piece: 'floor' | 'wall' | 'marks' }
  /** Anything that stands or lies outside, in its own colours. */
  | { kind: 'scenery'; colour: Node<'vec3'> }
  /** What is behind everything, which no lamp lights. */
  | { kind: 'sky'; colour: Node<'vec3'> };

/** One of the many puffs that smoke is made of, for whoever draws them another size. Each is a quad of its own. */
export interface Puff {
  at: Node<'vec3'>;
  /** In metres. */
  radius: Node<'float'>;
  /** From 0, let go, to 1, gone. */
  age: Node<'float'>;
  /** A number that it keeps, different for each. */
  seed: Node<'float'>;
  /** How far it was let go from the one before it, in metres. The faster what it comes off moves, the more the smoke is drawn out. */
  apart: Node<'float'>;
}

/** Where a garment was sewn. */
export interface Sewn {
  /** Where a point lies on the garment as it was cut out, in metres. It stays there however the cloth moves. */
  flat: Node<'vec3'>;
  /** Metres to the nearest seam. */
  seam: Node<'float'>;
  /** 1 in the grooves of a ribbed cuff, hem or neckband, 0 elsewhere. */
  groove: Node<'float'>;
}

const described = new WeakMap<Material, Substance>();

/** Says what a material stands for, and hands it back. */
export function describe<Made extends Material>(material: Made, substance: Substance): Made {
  described.set(material, substance);
  return material;
}

/** Nothing where nobody said: then it is a thing in the colours of its material. */
export const substanceOf = (material: Material): Substance | undefined => described.get(material);
