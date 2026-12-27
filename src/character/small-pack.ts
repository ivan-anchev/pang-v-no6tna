import { readPack, writePack } from './pack-file.ts';

/** An array of numbers cut down to 16 bits each: `least` is what 0 stands for, and `step` how much more every 1 is. */
interface Shrunk {
  $shrunk: 'Float32Array' | 'Uint32Array';
  least: number;
  step: number;
  /** The low bytes of all its numbers, then the high ones, each number as how far it is from the one `STRIDE` before. */
  bytes: Uint8Array;
}

const MOST = 0xffff;
/** Most arrays hold three numbers for each vertex, and vertices lie next to each other in the order they come in. */
const STRIDE = 3;

/** What the arrays that go by some names may be rounded to, whatever they are in. */
export type Grains = Readonly<Record<string, number>>;

/**
 * A pack a quarter as big, for what is made once and downloaded. Fractions come back to within a 65,000th of how far
 * their array reaches: less than the width of a hair for a place on his clothes. Whole numbers come back as they were.
 */
export async function writeSmallPack(data: unknown, grains: Grains = {}): Promise<Uint8Array<ArrayBuffer>> {
  return through(new CompressionStream('gzip'), writePack(eachArray(data, (array, name) => shrink(array, grains[name] ?? 0))));
}

/** Reads back what `writeSmallPack` was given. The caller knows what that was. */
export async function readSmallPack<Data>(file: Uint8Array<ArrayBuffer>): Promise<Data> {
  const pack = await through(new DecompressionStream('gzip'), file);
  return grow(readPack(pack.buffer)) as Data;
}

async function through(stream: CompressionStream | DecompressionStream, bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

/** What a vertex attribute keeps its numbers under, beside how many of them each vertex has: it goes by the attribute's own name. */
const NUMBERS = 'array';

/** `name` is that of the list an array is in, or its own. */
function eachArray(value: unknown, change: (array: ArrayBufferView, name: string) => unknown, name = ''): unknown {
  if (ArrayBuffer.isView(value)) return change(value, name);
  if (Array.isArray(value)) return value.map((each) => eachArray(each, change, name));
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, eachArray(each, change, key === NUMBERS ? name : key)]));
}

function shrink(array: ArrayBufferView, grain: number): ArrayBufferView | Shrunk {
  if (!(array instanceof Float32Array || array instanceof Uint32Array)) return array;
  const [least, most] = rangeOf(array);
  const step = Math.max((most - least) / MOST, grain) || 1;
  if (array instanceof Float32Array) return { $shrunk: 'Float32Array', least, step, bytes: inPlanes(array, least, step) };
  return most > MOST ? array : { $shrunk: 'Uint32Array', least: 0, step: 1, bytes: inPlanes(array, 0, 1) };
}

function rangeOf(array: Float32Array | Uint32Array): [number, number] {
  if (array.length === 0) return [0, 0];
  let [least, most] = [Infinity, -Infinity];
  for (const value of array) [least, most] = [Math.min(least, value), Math.max(most, value)];
  return [least, most];
}

function inPlanes(array: Float32Array | Uint32Array, least: number, step: number): Uint8Array {
  const steps = Uint16Array.from(array, (value) => Math.round((value - least) / step));
  const bytes = new Uint8Array(steps.length * 2);
  steps.forEach((value, i) => {
    const further = folded(value - (steps[i - STRIDE] ?? 0));
    bytes[i] = further & 0xff;
    bytes[steps.length + i] = further >> 8;
  });
  return bytes;
}

/** Differences either way round 0 as small numbers, 0 -1 1 -2 2 …, so that their high bytes are mostly 0. */
const folded = (difference: number) => {
  const signed = (difference << 16) >> 16;
  return ((signed << 1) ^ (signed >> 15)) & MOST;
};
const unfolded = (value: number) => (value >>> 1) ^ -(value & 1);

function grow(value: unknown): unknown {
  if (isShrunk(value)) return grown(value);
  if (Array.isArray(value)) return value.map(grow);
  if (typeof value !== 'object' || value === null || ArrayBuffer.isView(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([name, each]) => [name, grow(each)]));
}

function grown({ $shrunk, least, step, bytes }: Shrunk): Float32Array | Uint32Array {
  const length = bytes.length / 2;
  const steps = new Uint16Array(length);
  const array = $shrunk === 'Float32Array' ? new Float32Array(length) : new Uint32Array(length);
  for (let i = 0; i < length; i++) {
    steps[i] = (steps[i - STRIDE] ?? 0) + unfolded(bytes[i]! | (bytes[length + i]! << 8));
    array[i] = least + steps[i]! * step;
  }
  return array;
}

function isShrunk(value: unknown): value is Shrunk {
  return typeof value === 'object' && value !== null && '$shrunk' in value;
}
