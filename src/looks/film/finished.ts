import type { Material } from 'three';

const finished = new WeakSet<Material>();

/** Says that something was made for this look, so that it is drawn with just that. */
export function finish<Made extends Material>(material: Made): Made {
  finished.add(material);
  return material;
}

export const isFinished = (material: Material): boolean => finished.has(material);
