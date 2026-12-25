/**
 * Packs the hair of a likeness into the file the page loads: `pnpm pack-hair xiao-pang` turns
 * local-assets/xiao-pang/hair.glb into local-assets/xiao-pang/hair.pack. It looks at the head from all round to find out
 * which hairs show from where, which takes a minute or two. Run it again whenever hair.glb or head.glb changes.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { runnerImport } from 'vite';
import type { Skin } from '../src/character/hair/in-sight';
import type { LikenessMove } from '../src/character/head/face-moves';
import type { LooseStrands } from '../src/character/hair/packed';

const { module: { mixedUp, packStrands } } = await runnerImport<typeof import('../src/character/hair/packed')>('./src/character/hair/packed.ts');
const { module: { sidesInSight } } = await runnerImport<typeof import('../src/character/hair/in-sight')>('./src/character/hair/in-sight.ts');
const { module: { Swing } } = await runnerImport<typeof import('../src/character/head/swing')>('./src/character/head/swing.ts');
const { module: { writeSmallPack } } = await runnerImport<typeof import('../src/character/small-pack')>('./src/character/small-pack.ts');
const { module: { createRandom } } = await runnerImport<typeof import('../src/geometry/noise')>('./src/geometry/noise.ts');

const [fighter] = process.argv.slice(2);
if (!fighter) throw new Error('Usage: pnpm pack-hair <fighter>');
const folder = join(import.meta.dirname, '../local-assets', fighter);
const { module: { HEAD } } = await runnerImport<typeof import('../src/fighters/xiao-pang/head')>(`./src/fighters/${fighter}/head.ts`);

const looks = HEAD.createHair(new Swing(HEAD.space, HEAD.cheeks)).regions;
const [hair, head] = await Promise.all(['hair.glb', 'head.glb'].map(read));
const random = createRandom(5);
const regions = meshesIn(hair!).map((mesh) => {
  const look = looks[mesh.name];
  if (!look) throw new Error(`He has no look for his "${mesh.name}" hair`);
  return { name: mesh.name, strands: mixedUp(looseStrands(mesh), random), look };
});
const skin = skinOf(head!);
const pack = await writeSmallPack(Object.fromEntries(regions.map((region) => [region.name, packStrands(region.strands, sidesInSight(region, regions, skin))])));
await writeFile(join(folder, 'hair.pack'), pack);
console.log(`hair.pack: ${(pack.byteLength / 1e6).toFixed(1)} MB`);

async function read(file: string): Promise<Object3D> {
  const glb = await readFile(join(folder, file));
  return (await new GLTFLoader().parseAsync(new Uint8Array(glb).buffer, '')).scene;
}

function meshesIn(scene: Object3D): Mesh[] {
  return scene.children.filter((child) => child instanceof Mesh);
}

function skinOf(scene: Object3D): Skin {
  const skin = meshesIn(scene).find(({ name }) => name === 'skin');
  if (!skin?.geometry.index) throw new Error('head.glb has no skin');
  return { positions: Float32Array.from(skin.geometry.getAttribute('position').array), indices: skin.geometry.index.array };
}

function looseStrands({ geometry, morphTargetDictionary = {} }: Mesh): LooseStrands {
  const array = (name: string) => Float32Array.from(geometry.getAttribute(name).array);
  return {
    pointsPerStrand: geometry.userData['pointsPerStrand'],
    positions: array('position'), normals: array('normal'), colours: array('color'), looks: array('_strand'),
    moves: Object.fromEntries(Object.entries(morphTargetDictionary).map(([name, at]) => [name as LikenessMove, Float32Array.from(geometry.morphAttributes.position![at]!.array)])),
  };
}
