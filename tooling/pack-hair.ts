/**
 * Packs the hair of a likeness into the file the page loads: `pnpm pack-hair` turns
 * local-assets/xiao-pang/hair.glb into local-assets/xiao-pang/hair.pack. Run it again whenever hair.glb changes.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { runnerImport } from 'vite';
import type { FaceMove } from '../src/character/head/face-moves';
import type { LooseStrands } from '../src/character/hair/packed';

const { module: { packStrands } } = await runnerImport<typeof import('../src/character/hair/packed')>('./src/character/hair/packed.ts');
const { module: { writePack } } = await runnerImport<typeof import('../src/character/pack-file')>('./src/character/pack-file.ts');
const { module: { createRandom } } = await runnerImport<typeof import('../src/geometry/noise')>('./src/geometry/noise.ts');

const REGIONS = ['scalp', 'loose', 'bun', 'beard', 'brows'];
const folder = join(import.meta.dirname, '../local-assets/xiao-pang');

const glb = await readFile(join(folder, 'hair.glb'));
const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(glb).buffer, '');
const random = createRandom(5);
const pack = writePack(Object.fromEntries(REGIONS.map((name) => {
  const mesh = scene.getObjectByName(name) as Mesh | undefined;
  if (!mesh) throw new Error(`hair.glb has no "${name}"`);
  return [name, packStrands(looseStrands(mesh), random)];
})));
await writeFile(join(folder, 'hair.pack'), pack);
console.log(`hair.pack: ${(pack.byteLength / 1e6).toFixed(1)} MB, from ${(glb.byteLength / 1e6).toFixed(1)} MB`);

function looseStrands({ geometry, morphTargetDictionary = {} }: Mesh): LooseStrands {
  const array = (name: string) => Float32Array.from(geometry.getAttribute(name).array);
  return {
    pointsPerStrand: geometry.userData['pointsPerStrand'],
    positions: array('position'), normals: array('normal'), colours: array('color'), looks: array('_strand'),
    moves: Object.fromEntries(Object.entries(morphTargetDictionary).map(([name, at]) => [name as FaceMove, Float32Array.from(geometry.morphAttributes.position![at]!.array)])),
  };
}
