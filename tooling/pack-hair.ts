/**
 * Packs the hair of a likeness into the file the page loads: `pnpm pack-hair xiao-pang` turns
 * local-assets/xiao-pang/hair.glb into local-assets/xiao-pang/hair.pack. It looks at the head from all round to find out
 * which hairs show from where, which takes a minute or two. Run it again whenever hair.glb or head.glb changes.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Mesh } from 'three';
import { runnerImport } from 'vite';
import type { Skin } from '../src/character/hair/in-sight';
import type { LikenessMove } from '../src/character/head/face-moves';
import type { LooseStrands } from '../src/character/hair/packed';
import { meshesIn, readGlb } from './read-glb.ts';

const { module: { mixedUp, packStrands } } = await runnerImport<typeof import('../src/character/hair/packed')>('./src/character/hair/packed.ts');
const { module: { storeStrands } } = await runnerImport<typeof import('../src/character/hair/stored')>('./src/character/hair/stored.ts');
const { module: { sidesInSight } } = await runnerImport<typeof import('../src/character/hair/in-sight')>('./src/character/hair/in-sight.ts');
const { module: { thinStrays } } = await runnerImport<typeof import('../src/character/hair/strays')>('./src/character/hair/strays.ts');
const { module: { Swing } } = await runnerImport<typeof import('../src/character/head/swing')>('./src/character/head/swing.ts');
const { module: { writeSmallPack } } = await runnerImport<typeof import('../src/character/small-pack')>('./src/character/small-pack.ts');
const { module: { createRandom } } = await runnerImport<typeof import('../src/geometry/noise')>('./src/geometry/noise.ts');

const [fighter] = process.argv.slice(2);
if (!fighter) throw new Error('Usage: pnpm pack-hair <fighter>');
const folder = join(import.meta.dirname, '../local-assets', fighter);
const { module: { HEAD } } = await runnerImport<typeof import('../src/fighters/xiao-pang/head')>(`./src/fighters/${fighter}/head.ts`);

const looks = HEAD.createHair(new Swing(HEAD.space, HEAD.cheeks)).regions;
const [hair, head] = await Promise.all(['hair.glb', 'head.glb'].map(async (file) => meshesIn(await readGlb(join(folder, file)))));
const random = createRandom(5);
const regions = Object.values(hair!).map((mesh) => {
  const look = looks[mesh.name];
  if (!look) throw new Error(`He has no look for his "${mesh.name}" hair`);
  return { name: mesh.name, strands: mixedUp(looseStrands(mesh), random), look };
});
const skin = skinOf(head!['skin']!);
const combed = pointsOf([skin.positions, ...regions.filter(({ look }) => look.body === 'mass').map(({ strands }) => strands.positions)]);
const worn = regions.map(({ strands, look, ...region }) => ({ ...region, look, strands: look.strays ? thinStrays(strands, combed, look.strays, random) : strands }));
const pack = await writeSmallPack(Object.fromEntries(worn.map((region) => [region.name, storeStrands(packStrands(region.strands, sidesInSight(region, worn, skin)))])));
await writeFile(join(folder, 'hair.pack'), pack);
console.log(`hair.pack: ${(pack.byteLength / 1e6).toFixed(1)} MB`);

/** The points of all of them, one after another. */
function pointsOf(arrays: readonly Float32Array[]): Float32Array {
  const all = new Float32Array(arrays.reduce((sum, { length }) => sum + length, 0));
  arrays.reduce((from, array) => (all.set(array, from), from + array.length), 0);
  return all;
}

function skinOf({ geometry }: Mesh): Skin {
  return { positions: Float32Array.from(geometry.getAttribute('position').array), indices: geometry.index!.array };
}

function looseStrands({ geometry, morphTargetDictionary = {} }: Mesh): LooseStrands {
  const array = (name: string) => Float32Array.from(geometry.getAttribute(name).array);
  return {
    pointsPerStrand: geometry.userData['pointsPerStrand'],
    positions: array('position'), normals: array('normal'), colours: array('color'), looks: array('_strand'),
    moves: Object.fromEntries(Object.entries(morphTargetDictionary).map(([name, at]) => [name as LikenessMove, Float32Array.from(geometry.morphAttributes.position![at]!.array)])),
  };
}
