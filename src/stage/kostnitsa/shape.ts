import { BufferAttribute, BufferGeometry } from 'three';
import { attribute, sRGBTransferEOTF, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { WHITE } from './taken';

/** How many corners and triangles a shape has. */
export interface Size {
  corners: number;
  triangles: number;
}

/** What `pack.py` can have written about each corner besides where it is and which way it faces: places in pictures, or its colour. */
const EXTRAS = {
  places: { attribute: 'uv', numbers: Float32Array, each: 2, isShare: false },
  light: { attribute: 'uv1', numbers: Uint16Array, each: 2, isShare: true },
  colours: { attribute: 'color', numbers: Uint8Array, each: 4, isShare: true },
} as const;

/** A shape as `pack.py` wrote it: a block of numbers for each thing it knows about the corners, `extras` in their order, then the triangles. */
export function readShape(bytes: ArrayBuffer, { corners, triangles }: Size, extras: readonly (keyof typeof EXTRAS)[]): BufferGeometry {
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(bytes, 0, corners * 3), 3));
  let at = corners * 12;
  shape.setAttribute('normal', new BufferAttribute(new Int8Array(bytes, at, corners * 4), 4, true));
  at += corners * 4;
  for (const extra of extras) {
    const { attribute, numbers, each, isShare } = EXTRAS[extra];
    shape.setAttribute(attribute, new BufferAttribute(new numbers(bytes, at, corners * each), each, isShare));
    at += corners * each * numbers.BYTES_PER_ELEMENT;
  }
  shape.setIndex(new BufferAttribute(new Uint32Array(bytes, at, triangles * 3), 1));
  return shape;
}

/** The colours of a shape's corners, as light. */
export const cornerColours = (): Node<'vec4'> => vec4((sRGBTransferEOTF(attribute('color', 'vec4').rgb) as Node<'vec3'>).mul(WHITE), 1);
