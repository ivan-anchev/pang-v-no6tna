/**
 * Packs the hair of a likeness into the file the page loads: `pnpm pack-hair xiao-pang` turns
 * local-assets/xiao-pang/hair.glb into local-assets/xiao-pang/hair.pack. Run it again whenever hair.glb changes.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { runnerImport } from 'vite';
import type { LikenessMove } from '../src/character/head/face-moves';
import type { LooseStrands } from '../src/character/hair/packed';

const { module: { packStrands } } = await runnerImport<typeof import('../src/character/hair/packed')>('./src/character/hair/packed.ts');
const { module: { writeSmallPack } } = await runnerImport<typeof import('../src/character/small-pack')>('./src/character/small-pack.ts');
const { module: { createRandom } } = await runnerImport<typeof import('../src/geometry/noise')>('./src/geometry/noise.ts');

const [fighter] = process.argv.slice(2);
if (!fighter) throw new Error('Usage: pnpm pack-hair <fighter>');
const folder = join(import.meta.dirname, '../local-assets', fighter);

const glb = await readFile(join(folder, 'hair.glb'));
const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(glb).buffer, '');
const random = createRandom(5);
const regions = scene.children.filter((child) => child instanceof Mesh);
const pack = await writeSmallPack(Object.fromEntries(regions.map((mesh) => [mesh.name, packStrands(looseStrands(mesh), random)])));
await writeFile(join(folder, 'hair.pack'), pack);
console.log(`hair.pack: ${(pack.byteLength / 1e6).toFixed(1)} MB, from ${(glb.byteLength / 1e6).toFixed(1)} MB`);

function looseStrands({ geometry, morphTargetDictionary = {} }: Mesh): LooseStrands {
  const array = (name: string) => Float32Array.from(geometry.getAttribute(name).array);
  return {
    pointsPerStrand: geometry.userData['pointsPerStrand'],
    positions: array('position'), normals: array('normal'), colours: array('color'), looks: array('_strand'),
    moves: Object.fromEntries(Object.entries(morphTargetDictionary).map(([name, at]) => [name as LikenessMove, Float32Array.from(geometry.morphAttributes.position![at]!.array)])),
  };
}
