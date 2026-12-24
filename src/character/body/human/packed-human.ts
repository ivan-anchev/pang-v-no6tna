/** A human body without a head, as MakeHuman models it and `pnpm pack-human` keeps it. Lengths are metres; he stands facing +z with his left at +x. */
export interface PackedHuman {
  /** Whole numbers from 0 to 65535 along each axis, over the box below. */
  positions: Uint16Array;
  box: { min: readonly number[]; size: readonly number[] };
  /** Four corners each. */
  quads: Uint16Array;
  /** What `skinIndices` count. */
  bones: readonly string[];
  /** Up to four bones a vertex, with weights from 0 to 255. */
  skinIndices: Uint8Array;
  skinWeights: Uint8Array;
  /** Where the bones meet, in the body as it is without any shape added. */
  joints: Readonly<Record<string, readonly number[]>>;
  shapes: Readonly<Record<string, PackedShape>>;
}

/** One way his body can differ: how far each vertex it moves goes. */
export interface PackedShape {
  vertices: Uint16Array;
  /** Whole numbers from 0 to 65535 for offsets from `-reach` to `reach` metres. */
  offsets: Uint16Array;
  reach: number;
  joints: Readonly<Record<string, readonly number[]>>;
}
