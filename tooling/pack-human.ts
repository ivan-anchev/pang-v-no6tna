/**
 * Packs the parts of MakeHuman's base mesh that `src/character/body/human` needs into one small file.
 * Usage: pnpm pack-human <folder with makehuman/data from github.com/makehumancommunity/makehuman>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PackedHuman, PackedShape } from '../src/character/body/human/packed-human.ts';
import { writePack } from '../src/character/pack-file.ts';

const OUT = join(import.meta.dirname, '../src/character/body/human/human.pack');
/** MakeHuman counts in decimetres. */
const METRES = 0.1;
const YOUNG_MAN = 'macrodetails/caucasian-male-young';
const BUILD = 'macrodetails/universal-male-young-';

/** Every shape is what its files add up to. */
const SHAPES: Record<string, Partial<Record<string, number>>> = {
  average: { [`${BUILD}averagemuscle-averageweight`]: 1 },
  muscular: { [`${BUILD}maxmuscle-averageweight`]: 1, [`${BUILD}averagemuscle-averageweight`]: -1 },
  lean: { [`${BUILD}averagemuscle-minweight`]: 1, [`${BUILD}averagemuscle-averageweight`]: -1 },
  ideal: { 'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': 1 },
};

const [source] = process.argv.slice(2);
if (!source) throw new Error('Say where makehuman/data is');
const read = (path: string) => readFileSync(join(source, path), 'utf8').split('\n');

type Point = [number, number, number];
const { vertices, faces } = readMesh(read('3dobjs/base.obj'));
const skeleton = JSON.parse(readFileSync(join(source, 'rigs/default.mhskel'), 'utf8')) as Skeleton;
const { weights } = JSON.parse(readFileSync(join(source, 'rigs/default_weights.mhw'), 'utf8')) as { weights: Record<string, [number, number][]> };

interface Skeleton {
  bones: Record<string, { head: string; tail: string; parent: string | null }>;
  /** The vertices whose middle each joint is. */
  joints: Record<string, number[]>;
}

pack();

function pack(): void {
  const young = add(vertices, readTarget(YOUNG_MAN));
  const hold = boneShares();
  const body = faces.filter((face) => face.every((v) => !onHead(hold[v]!)));
  const kept = [...new Set(body.flat())].sort((a, b) => a - b);
  const place = new Map(kept.map((v, i) => [v, i]));
  const bones = [...new Set(kept.flatMap((v) => hold[v]!.map(([bone]) => bone)))].sort();
  const box = boxOf(kept.map((v) => young[v]!));
  const human: PackedHuman = {
    positions: Uint16Array.from(kept.flatMap((v) => young[v]!.map((at, axis) => Math.round(((at - box.min[axis]!) / box.size[axis]!) * 65535)))),
    box,
    quads: Uint16Array.from(body.flatMap((face) => face.map((v) => place.get(v)!))),
    bones,
    skinIndices: Uint8Array.from(kept.flatMap((v) => padded(hold[v]!.map(([bone]) => bones.indexOf(bone))))),
    skinWeights: Uint8Array.from(kept.flatMap((v) => padded(hold[v]!.map(([, share]) => Math.round(share * 255))))),
    joints: jointsOf(young),
    shapes: Object.fromEntries(Object.entries(SHAPES).map(([name, files]) => [name, packShape(sumOf(files), kept)])),
  };
  const file = writePack(human);
  writeFileSync(OUT, file);
  console.log(`human.pack: ${kept.length} vertices, ${body.length} faces, ${Object.keys(SHAPES).length} shapes, ${(file.length / 1e6).toFixed(2)} MB`);
}

function readMesh(lines: string[]): { vertices: Point[]; faces: number[][] } {
  const found = { vertices: [] as Point[], faces: [] as number[][] };
  let group = '';
  for (const line of lines) {
    const [kind, ...rest] = line.trim().split(/\s+/);
    if (kind === 'v') found.vertices.push(rest.map((n) => Number(n) * METRES) as Point);
    if (kind === 'g') group = rest[0]!;
    if (kind === 'f' && group === 'body') found.faces.push(rest.map((corner) => parseInt(corner, 10) - 1));
  }
  return found;
}

function readTarget(name: string): Point[] {
  const offsets = vertices.map((): Point => [0, 0, 0]);
  for (const line of read(`targets/${name}.target`)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [vertex, ...offset] = line.trim().split(/\s+/).map(Number);
    offsets[vertex!] = offset.map((n) => n * METRES) as Point;
  }
  return offsets;
}

function sumOf(files: Partial<Record<string, number>>): Point[] {
  return Object.entries(files).reduce((sum, [file, share]) => add(sum, readTarget(file), share), vertices.map((): Point => [0, 0, 0]));
}

function add(points: Point[], offsets: Point[], share = 1): Point[] {
  return points.map((point, v) => point.map((at, axis) => at + share * offsets[v]![axis]!) as Point);
}

/** The four bones that hold each vertex most, with shares that add up to 1. */
function boneShares(): [bone: string, share: number][][] {
  const hold = vertices.map((): [string, number][] => []);
  for (const [bone, shares] of Object.entries(weights)) for (const [vertex, share] of shares) hold[vertex]!.push([bone, share]);
  return hold.map((shares) => {
    const most = shares.sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = most.reduce((sum, [, share]) => sum + share, 0);
    return most.map(([bone, share]) => [bone, share / total]);
  });
}

/** Everything above the lower half of his neck is left out: a fighter brings a head of his own. */
function onHead(shares: [string, number][]): boolean {
  const below = /^(root|spine|pelvis|breast|clavicle|shoulder|upperarm|lowerarm|wrist|metacarpal|finger|upperleg|lowerleg|foot|toe\d|neck01)/;
  return shares.reduce((sum, [bone, share]) => (below.test(bone) ? sum : sum + share), 0) > 0.5;
}

function jointsOf(points: Point[]): Record<string, Point> {
  const middle = (vertexIds: number[]) => [0, 1, 2].map((axis) => vertexIds.reduce((sum, v) => sum + points[v]![axis]!, 0) / vertexIds.length) as Point;
  const wanted = /^(root|spine|neck01|neck02|clavicle|upperarm01|lowerarm|wrist|metacarpal|finger|upperleg01|lowerleg01|foot|toe1-1|toe3-1)/;
  return Object.fromEntries(Object.entries(skeleton.bones).filter(([bone]) => wanted.test(bone)).flatMap(([bone, { head, tail }]) => {
    const joint = [bone, middle(skeleton.joints[head]!)] as const;
    return /^finger\d-3/.test(bone) ? [joint, [bone.replace('-3', '-tip'), middle(skeleton.joints[tail]!)] as const] : [joint];
  }));
}

function packShape(offsets: Point[], kept: number[]): PackedShape {
  const moved = kept.flatMap((v, i) => (Math.hypot(...offsets[v]!) > 5e-5 ? [[i, offsets[v]!] as const] : []));
  const reach = Math.max(...moved.flatMap(([, offset]) => offset.map(Math.abs)));
  return {
    vertices: Uint16Array.from(moved, ([i]) => i),
    offsets: Uint16Array.from(moved.flatMap(([, offset]) => offset.map((n) => Math.round((n / reach + 1) * 32767.5)))),
    reach,
    joints: jointsOf(offsets),
  };
}

function boxOf(points: Point[]) {
  const along = (axis: number) => points.map((point) => point[axis]!);
  const min = [0, 1, 2].map((axis) => Math.min(...along(axis)));
  return { min, size: min.map((low, axis) => Math.max(...along(axis)) - low) };
}

function padded(numbers: number[]): number[] {
  return [...numbers, 0, 0, 0, 0].slice(0, 4);
}
