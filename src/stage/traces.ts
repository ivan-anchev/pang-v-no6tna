import { Layers } from 'three';
import type { NodeBuilder } from 'three/webgpu';

/** The pass that finds out how things moved leaves out what is see-through. Whatever stands in for that there is on this layer, which no other pass sees. */
export const TRACE = 3;

/** What that pass tells the materials in it. */
export const COLOURLESS = { isColourless: true };

/** Whether nobody will see the colours of a material that is being built. Three.js leaves out most of what they take by itself, but no loops. */
export const isColourless = ({ context }: NodeBuilder): boolean => (context as Partial<typeof COLOURLESS>).isColourless ?? false;

/** What that pass sees: all that is solid, and the traces. */
export function withTraces(): Layers {
  const layers = new Layers();
  layers.enable(TRACE);
  return layers;
}
