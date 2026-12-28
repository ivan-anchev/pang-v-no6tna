import { BufferAttribute, type BufferGeometry } from 'three';
import type { SweptStrands } from '../hair/packed';
import { ACTING_MOVES, type ActingMove } from './face-moves';

/** How far each point of something goes with one move of his face, in centimetres, and how the way it faces changes. */
export interface Shift {
  positions: Float32Array;
  normals: Float32Array;
}

/** The parts of his head that go along when he acts. */
export type ActingPart = 'skin' | 'teeth' | 'gums' | 'tear';

/** What `pnpm pack-acting` makes: how all of his head goes with each of `ACTING_MOVES`. */
export interface Acting {
  parts: Record<ActingPart, Record<ActingMove, Shift>>;
  /** The hair that grows on his face, by region. */
  hair: Record<string, SweptStrands>;
}

/** Has `geometry` go with his face when he acts, after whatever moves it has already. */
export function learnActing(geometry: BufferGeometry, shifts: Record<ActingMove, Shift>): void {
  const { morphAttributes } = geometry;
  geometry.morphTargetsRelative = true;
  for (const [name, from] of [['position', 'positions'], ['normal', 'normals']] as const) {
    morphAttributes[name] = [...(morphAttributes[name] ?? []), ...ACTING_MOVES.map((move) => new BufferAttribute(shifts[move][from], 3))];
  }
}
