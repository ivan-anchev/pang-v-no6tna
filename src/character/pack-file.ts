/** The kinds of number arrays a pack can hold. */
const ARRAYS = { Float32Array, Uint32Array, Uint16Array, Uint8Array };
type NumberArray = InstanceType<(typeof ARRAYS)[keyof typeof ARRAYS]>;

/** Stands in the header for an array: what kind it is, how many numbers it has, and where they start after the header. */
interface ArrayStub {
  $array: keyof typeof ARRAYS;
  length: number;
  at: number;
}

/** Arrays start on a multiple of this many bytes, so that any kind can be read where it lies. */
const ALIGNMENT = 4;

const aligned = (bytes: number) => Math.ceil(bytes / ALIGNMENT) * ALIGNMENT;

/**
 * One file for plain data that is mostly big arrays of numbers: the length of a JSON header, the header with a stub in
 * place of each array, then the arrays themselves, which are read back without being copied.
 */
export function writePack(data: unknown): Uint8Array<ArrayBuffer> {
  const arrays: { array: NumberArray; at: number }[] = [];
  let size = 0;
  const header = JSON.stringify(data, (_key, value: unknown) => {
    if (!isNumberArray(value)) return value;
    const stub: ArrayStub = { $array: value.constructor.name as ArrayStub['$array'], length: value.length, at: size };
    arrays.push({ array: value, at: size });
    size += aligned(value.byteLength);
    return stub;
  });
  const headerBytes = new TextEncoder().encode(header);
  const start = aligned(ALIGNMENT + headerBytes.length);
  const file = new Uint8Array(start + size);
  new DataView(file.buffer).setUint32(0, headerBytes.length, true);
  file.set(headerBytes, ALIGNMENT);
  for (const { array, at } of arrays) file.set(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), start + at);
  return file;
}

/** Reads back what `writePack` was given. The caller knows what that was. */
export function readPack<Data>(file: ArrayBuffer): Data {
  const headerLength = new DataView(file).getUint32(0, true);
  const start = aligned(ALIGNMENT + headerLength);
  const header = new TextDecoder().decode(new Uint8Array(file, ALIGNMENT, headerLength));
  return JSON.parse(header, (_key, value: unknown) => {
    if (!isStub(value)) return value;
    return new ARRAYS[value.$array](file, start + value.at, value.length);
  }) as Data;
}

function isNumberArray(value: unknown): value is NumberArray {
  return Object.values(ARRAYS).some((kind) => value instanceof kind);
}

function isStub(value: unknown): value is ArrayStub {
  return typeof value === 'object' && value !== null && '$array' in value;
}
