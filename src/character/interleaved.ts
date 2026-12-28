import type { PartGeometry } from './skinned-part';

type Extras = PartGeometry['extras'];

/** Several inputs of a shader in one buffer, those of each vertex next to each other: a graphics card takes only eight buffers at a time. */
export interface Interleaved {
  array: Float32Array;
  /** How many numbers a vertex has. */
  stride: number;
  /** Where in those each input starts, and how many of them it is. */
  inputs: Record<string, { offset: number; size: number }>;
}

/** `pieces` are those of several geometries drawn as one, end to end. They all have the same extras. */
export function interleave(pieces: readonly Extras[]): Interleaved {
  const inputs: Interleaved['inputs'] = {};
  let stride = 0;
  for (const [name, { size }] of Object.entries(pieces[0]!)) {
    inputs[name] = { offset: stride, size };
    stride += size;
  }
  const counts = pieces.map((extras) => Math.max(0, ...Object.values(extras).map(({ array, size }) => array.length / size)));
  const array = new Float32Array(counts.reduce((sum, count) => sum + count, 0) * stride);
  let from = 0;
  pieces.forEach((extras, piece) => {
    for (const [name, { offset, size }] of Object.entries(inputs)) {
      const source = extras[name]!.array;
      for (let v = 0; v < counts[piece]!; v++) for (let c = 0; c < size; c++) array[(from + v) * stride + offset + c] = source[v * size + c]!;
    }
    from += counts[piece]!;
  });
  return { array, stride, inputs };
}
