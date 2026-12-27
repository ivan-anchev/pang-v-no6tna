/**
 * Packs how a likeness moves when he acts into the file the page loads: `pnpm pack-acting xiao-pang` turns
 * local-assets/xiao-pang/acting.glb into acting.pack beside it. Run it again whenever acting.glb or hair.pack changes.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Mesh } from 'three';
import { runnerImport } from 'vite';
import type { StoredStrands } from '../src/character/hair/stored';
import type { ActingPart, Shift } from '../src/character/head/acting';
import type { ActingMove } from '../src/character/head/face-moves';
import { FACE_GRAINS } from './face-grains.ts';
import { meshesIn, readGlb } from './read-glb.ts';

const { module: { sweepStrands } } = await runnerImport<typeof import('../src/character/hair/packed')>('./src/character/hair/packed.ts');
const { module: { readStrands } } = await runnerImport<typeof import('../src/character/hair/stored')>('./src/character/hair/stored.ts');
const { module: { readSmallPack, writeSmallPack } } = await runnerImport<typeof import('../src/character/small-pack')>('./src/character/small-pack.ts');
const { module: { ACTING_MOVES } } = await runnerImport<typeof import('../src/character/head/face-moves')>('./src/character/head/face-moves.ts');

type Vec3 = [number, number, number];

/** The hair that grows where his face moves. */
const ON_HIS_FACE = ['beard', 'brows'];

const [fighter] = process.argv.slice(2);
if (!fighter) throw new Error('Usage: pnpm pack-acting <fighter>');
const folder = join(import.meta.dirname, '../local-assets', fighter);

const strands = await readSmallPack<Record<string, StoredStrands>>(new Uint8Array(await readFile(join(folder, 'hair.pack'))));
const meshes = meshesIn(await readGlb(join(folder, 'acting.glb')));
const parts = Object.fromEntries(Object.entries(meshes).map(([name, mesh]) => [name, eachMove((move) => shiftOf(mesh, move))])) as Record<ActingPart, Record<ActingMove, Shift>>;
const under = nearestOn(meshes['skin']!.geometry.getAttribute('position').array as Float32Array);
const hair = Object.fromEntries(ON_HIS_FACE.map((region) => [region, sweepStrands(readStrands(strands[region]!), (root) => {
  const point = under(root);
  return eachMove((move) => vectorAt(parts.skin[move].positions, point));
})]));

const pack = await writeSmallPack({ parts, hair }, FACE_GRAINS);
await writeFile(join(folder, 'acting.pack'), pack);
console.log(`acting.pack: ${(pack.byteLength / 1e6).toFixed(1)} MB`);

function eachMove<Value>(of: (move: ActingMove) => Value): Record<ActingMove, Value> {
  return Object.fromEntries(ACTING_MOVES.map((move) => [move, of(move)])) as Record<ActingMove, Value>;
}

function shiftOf({ geometry, morphTargetDictionary }: Mesh, move: ActingMove): Shift {
  const at = morphTargetDictionary![move]!;
  const { position, normal } = geometry.morphAttributes;
  const positions = Float32Array.from(position![at]!.array);
  return { positions, normals: normal ? Float32Array.from(normal[at]!.array) : new Float32Array(positions.length) };
}

function vectorAt(array: Float32Array, i: number): Vec3 {
  return [array[i * 3]!, array[i * 3 + 1]!, array[i * 3 + 2]!];
}

/** Finds the point of `positions` nearest to another, which has to lie within a cell of one. */
function nearestOn(positions: Float32Array): (at: Vec3) => number {
  const CELL = 0.5;
  const cells = new Map<string, number[]>();
  const cellOf = (at: Vec3) => at.map((value) => Math.floor(value / CELL)) as Vec3;
  for (let i = 0; i < positions.length / 3; i++) {
    const name = cellOf(vectorAt(positions, i)).join();
    cells.set(name, [...(cells.get(name) ?? []), i]);
  }
  const steps = [-1, 0, 1];
  const round = steps.flatMap((x) => steps.flatMap((y) => steps.map((z) => [x, y, z] as Vec3)));
  return (at) => {
    const [x, y, z] = cellOf(at);
    const near = round.flatMap(([a, b, c]) => cells.get([x + a, y + b, z + c].join()) ?? []);
    const far = (i: number) => Math.hypot(...vectorAt(positions, i).map((value, axis) => value - at[axis]!));
    if (!near.length) throw new Error(`No skin within ${CELL} cm of a hair at ${at.join(', ')}`);
    return near.reduce((best, i) => (far(i) < far(best) ? i : best));
  };
}
