import type { BufferGeometry } from 'three';
import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';
import { color, exp, float, positionGeometry } from 'three/tsl';

/** How far behind his front teeth the light has dropped to about a third, in centimetres. */
const LIGHT_REACHES = 1.7;
/** How much of it gets past his lips at all. */
const PAST_HIS_LIPS = 0.8;
/** How much of the sun does: his lips shade his teeth more finely than any shadow map. */
const SUN_PAST_HIS_LIPS = 0.16;

const ENAMEL = { color: 0xdac3b6, roughness: 0.28 } as const;
const GUM = { color: 0x8e564e, roughness: 0.34 } as const;

/** Teeth, and gums and tongue: what shows when his lips part, darker the further back it is. */
export function createMouthMaterials(teeth: BufferGeometry): { enamel: MeshPhysicalNodeMaterial; gum: MeshPhysicalNodeMaterial } {
  teeth.computeBoundingBox();
  const behind = float(teeth.boundingBox!.max.z).sub(positionGeometry.z).max(0);
  const light = exp(behind.div(-LIGHT_REACHES)).mul(PAST_HIS_LIPS);
  const wet = (look: typeof ENAMEL | typeof GUM) => {
    const material = new MeshPhysicalNodeMaterial({ roughness: look.roughness, envMapIntensity: 0.5 });
    material.colorNode = color(look.color).mul(light);
    material.specularIntensityNode = light.mul(0.12);
    material.receivedShadowNode = ((shadow: Node<'vec4'>) => shadow.mul(SUN_PAST_HIS_LIPS)) as never;
    return material;
  };
  return { enamel: wet(ENAMEL), gum: wet(GUM) };
}
