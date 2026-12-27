import { readSmallPack, writeSmallPack } from '../small-pack.ts';

/** How finely the numbers of his parts are kept, by what they are called, where that is less than a small pack could hold: nobody could tell any finer. */
const GRAINS = {
  /** A twentieth of a millimetre. */
  further: 5e-5,
  normals: 1 / 2000,
  color: 1 / 1000,
  colours: 1 / 1000,
  aRib: 1 / 1000,
};

/** How a garment hangs in one pose, told from how it hangs in another: they are much alike. */
interface ToldFrom {
  /** Which of the drapes of the same garment before it, in the order of the file, or -1 for the first. */
  other: number;
  /** How much further each number of it is than that one's, in metres. */
  further: Float32Array;
}

/** One file for everything a fighter's `parts.ts` makes. */
export function writeParts(parts: Record<string, unknown>): Promise<Uint8Array<ArrayBuffer>> {
  const before = new Map<string, Float32Array[]>();
  return writeSmallPack(mapped(parts, (part, name) => (isDrapes(part) ? part.map((drape) => toldFrom(drape, drapesOf(name, before))) : part)), GRAINS);
}

/** Reads back what `writeParts` was given. The caller knows what that was. */
export async function readParts(file: Uint8Array<ArrayBuffer>): Promise<Record<string, unknown>> {
  const before = new Map<string, Float32Array[]>();
  return mapped(await readSmallPack<Record<string, unknown>>(file), (part, name) => (areToldFrom(part) ? part.map((each) => put(each, drapesOf(name, before))) : part));
}

const mapped = (parts: Record<string, unknown>, change: (part: unknown, name: string) => unknown) => (
  Object.fromEntries(Object.entries(parts).map(([name, part]) => [name, change(part, name)]))
);

const isDrapes = (part: unknown): part is Float32Array[] => Array.isArray(part) && part[0] instanceof Float32Array;
const areToldFrom = (part: unknown): part is ToldFrom[] => Array.isArray(part) && typeof part[0] === 'object' && 'further' in part[0];

/** The drapes there have been so far of the garment that one called `name` is of, as in `shirt guard left`. */
function drapesOf(name: string, before: Map<string, Float32Array[]>): Float32Array[] {
  const [garment] = name.split(' ') as [string];
  if (!before.has(garment)) before.set(garment, []);
  return before.get(garment)!;
}

function toldFrom(drape: Float32Array, before: Float32Array[]): ToldFrom {
  const other = before.reduce((nearest, each, i) => (apart(each, drape) < apart(before[nearest]!, drape) ? i : nearest), before.length ? 0 : -1);
  const from = before[other];
  const further = drape.map((value, i) => onGrid(value) - (from?.[i] ?? 0));
  before.push(drape.map(onGrid));
  return { other, further };
}

function put({ other, further }: ToldFrom, before: Float32Array[]): Float32Array {
  const from = before[other];
  const drape = from ? further.map((value, i) => from[i]! + value) : further;
  before.push(drape);
  return drape;
}

const onGrid = (value: number) => Math.round(value / GRAINS.further) * GRAINS.further;

/** Roughly how different two drapes are: only some of their numbers are looked at. */
function apart(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 7) sum += Math.abs(a[i]! - b[i]!);
  return sum;
}
