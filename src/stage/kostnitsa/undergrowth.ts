import { DoubleSide, Mesh, type DirectionalLight, type Texture } from 'three';
import { MeshLambertNodeMaterial, type Node } from 'three/webgpu';
import { lights, positionWorld, texture, uv } from 'three/tsl';
import { loadBytes, loadPicture } from './load';
import { cornerColours, readShape } from './shape';
import { LITTER, PLANTS, WHITE, placeOn, sheet } from './taken';

/** Grass and dandelions in the joints of the steps, and what the wind has left on the platform. They are close enough to the men to have their shadows on them. */
export async function createUndergrowth(key: DirectionalLight): Promise<Mesh[]> {
  const light = await loadPicture('floor-light', 'colours');
  const litter = async () => stand(readShape(await loadBytes(LITTER.name), LITTER, ['colours']), litUp(key, light, cornerColours()));
  return Promise.all([litter(), ...PLANTS.map(async (plants) => {
    const [bytes, leaves] = await Promise.all([loadBytes(plants.name), loadPicture(`${plants.name}-leaves`, 'colours')]);
    const material = litUp(key, light, texture(leaves, uv()));
    material.alphaTest = 0.4;
    return stand(readShape(bytes, plants, ['places']), material);
  })]);
}

/** In the light that the stone under it has. */
function litUp(key: DirectionalLight, light: Texture, colour: Node<'vec4'>): MeshLambertNodeMaterial {
  const material = new MeshLambertNodeMaterial({ side: DoubleSide });
  material.lightsNode = lights([key]);
  material.colorNode = colour;
  material.lightMapNode = texture(light, placeOn(sheet('floor-light'), positionWorld)).rgb.mul(WHITE * Math.PI);
  return material;
}

function stand(...parts: ConstructorParameters<typeof Mesh>): Mesh {
  const mesh = new Mesh(...parts);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
