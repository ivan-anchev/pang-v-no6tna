import { gunzip } from '../../gzip.ts';

/** What `tooling/kostnitsa/small.py` packs at a time, in bytes, and what it says before each about how. */
const BLOCK = 49152;
const HEAD = 2;
const NUMBERS: Readonly<Record<number, new (of: ArrayBuffer, from: number, count: number) => Uint8Array | Uint16Array | Uint32Array>> = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array };

/** The numbers that `small.py` packed, every bit as they were. */
export async function unpack(file: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  const packed = await gunzip(file);
  const blocks = Math.ceil(packed.length / (HEAD + BLOCK));
  const whole = new ArrayBuffer(packed.length - blocks * HEAD);
  for (let i = 0; i < blocks; i++) turnBack(packed.subarray(i * (HEAD + BLOCK), (i + 1) * (HEAD + BLOCK)), whole, i * BLOCK);
  return whole;
}

/** Puts a block back `at` where it was. It says how many bytes make up a number and how far back the one is that it is told from, and has the first bytes of all of them, then the second ones and so on. */
function turnBack(block: Uint8Array, whole: ArrayBuffer, at: number): void {
  const [wide, back] = [block[0]!, block[1]!];
  const bytes = block.subarray(HEAD);
  const count = Math.floor(bytes.length / wide);
  const numbers = new NUMBERS[wide]!(whole, at, count);
  for (let i = 0; i < count; i++) {
    let number = 0;
    for (let place = 0; place < wide; place++) number |= bytes[place * count + i]! << (8 * place);
    numbers[i] = back ? unfolded(number) + (numbers[i - back] ?? 0) : number;
  }
  new Uint8Array(whole, at + count * wide).set(bytes.subarray(count * wide));
}

/** 0 1 2 3 4 stand for 0 -1 1 -2 2, and so on. */
const unfolded = (folded: number): number => (folded >>> 1) ^ -(folded & 1);
