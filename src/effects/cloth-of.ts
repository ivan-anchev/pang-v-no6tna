import type { BufferGeometry, Mesh } from 'three';
import type { MeshPhysicalNodeMaterial } from 'three/webgpu';
import type { Fighter } from '../character';
import type { Zone } from '../fight/presence';
import type { Colour } from './puffs';

type Garment = Mesh<BufferGeometry, MeshPhysicalNodeMaterial>;

/** What he wears that was cut out of cloth and drapes. */
export function clothOf({ object }: Fighter): Garment[] {
  const found: Garment[] = [];
  object.traverse((part) => {
    const garment = part as Garment;
    if (garment.geometry?.hasAttribute('aCloth') && garment.material.colorNode) found.push(garment);
  });
  return found;
}

/** What colour the cloth is that covers each part of him: what he wears highest, and below his waist what he wears lowest. */
export function clothColours(fighter: Fighter): (zone: Zone) => Colour {
  const byHeight = clothOf(fighter).map(({ geometry, material }) => ({ height: middleOf(geometry), colour: material.color })).sort((one, other) => one.height - other.height);
  const [lowest, highest] = [byHeight[0]!, byHeight.at(-1)!].map(({ colour: { r, g, b } }): Colour => [r, g, b]) as [Colour, Colour];
  return (zone) => (zone === 'legs' ? lowest : highest);
}

/** Half way up a garment as it was cut out, in metres. */
function middleOf(geometry: BufferGeometry): number {
  const flat = geometry.getAttribute('aCloth');
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < flat.count; i++) [low, high] = [Math.min(low, flat.getY(i)), Math.max(high, flat.getY(i))];
  return (low + high) / 2;
}
