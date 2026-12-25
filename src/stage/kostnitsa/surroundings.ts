import { EquirectangularReflectionMapping, type Texture } from 'three';
import { PMREMGenerator, type WebGPURenderer } from 'three/webgpu';
import { loadNumbers } from './load';
import { PROBE } from './taken';

/** What a man in the middle of the platform has all round him, without the sun itself: the key light is that. */
export async function loadSurroundings(renderer: WebGPURenderer): Promise<Texture> {
  const probe = await loadNumbers('probe', PROBE);
  probe.mapping = EquirectangularReflectionMapping;
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromEquirectangular(probe);
  generator.dispose();
  probe.dispose();
  return texture;
}
