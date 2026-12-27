/**
 * Packs the shape of a head into the file the page loads: `pnpm pack-head xiao-pang` turns local-assets/xiao-pang/head.glb
 * into head.pack beside it. Run it again whenever head.glb changes.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Mesh, Object3D } from 'three';
import { runnerImport } from 'vite';
import type { ActingPart } from '../src/character/head/acting';
import type { EyePlace, PackedHead, PackedMesh } from '../src/character/head/packed-head';
import { writeSmallPack } from '../src/character/small-pack.ts';
import { FACE_GRAINS } from './face-grains.ts';
import { meshesIn, readGlb } from './read-glb.ts';

const { module: { LIKENESS_MOVES } } = await runnerImport<typeof import('../src/character/head/face-moves')>('./src/character/head/face-moves.ts');
const PARTS: readonly ActingPart[] = ['skin', 'teeth', 'gums', 'tear'];

const [fighter] = process.argv.slice(2);
if (!fighter) throw new Error('Usage: pnpm pack-head <fighter>');
const folder = join(import.meta.dirname, '../local-assets', fighter);

const scene = await readGlb(join(folder, 'head.glb'));
const meshes = meshesIn(scene);
const head: PackedHead = {
  meshes: Object.fromEntries(PARTS.map((part) => [part, packed(meshes[part]!)])) as PackedHead['meshes'],
  eyes: { L: placeOf(scene.getObjectByName('eyeL')!), R: placeOf(scene.getObjectByName('eyeR')!) },
};
const pack = await writeSmallPack(head, FACE_GRAINS);
await writeFile(join(folder, 'head.pack'), pack);
console.log(`head.pack: ${(pack.byteLength / 1e6).toFixed(1)} MB`);

function packed({ geometry, morphTargetDictionary }: Mesh): PackedMesh {
  const { position, normal } = geometry.morphAttributes;
  return {
    indices: Uint32Array.from(geometry.index!.array),
    attributes: Object.fromEntries(Object.entries(geometry.attributes).map(([name, { array, itemSize }]) => [name, { array: Float32Array.from(array), size: itemSize }])),
    moves: position ? LIKENESS_MOVES.map((move) => {
      const at = morphTargetDictionary![move]!;
      return { positions: Float32Array.from(position[at]!.array), normals: Float32Array.from(normal![at]!.array) };
    }) : [],
  };
}

function placeOf({ position, userData }: Object3D): EyePlace {
  return { at: position.toArray(), radius: userData['radius'] };
}
