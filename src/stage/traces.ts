import { Layers } from 'three';

/** The pass that finds out how things moved leaves out what is see-through. Whatever stands in for that there is on this layer, which no other pass sees. */
export const TRACE = 3;

/** What that pass sees: all that is solid, and the traces. */
export function withTraces(): Layers {
  const layers = new Layers();
  layers.enable(TRACE);
  return layers;
}
