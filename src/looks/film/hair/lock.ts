import { Vector3, type BufferGeometry } from 'three';
import { lerp } from '../../../geometry/sdf';
import { hairSheet } from './sheet';

/** One lock of hair by itself: a long, flattened drop that bends along a line. */
export interface Lock {
  /** Its middle, from root to tip, in centimetres. */
  line: readonly Vector3[];
  /** What it lies on is on the other side of this, at each point of the line. */
  outwards: (point: number) => Vector3;
  /** Half of how wide and how thick it is, that far along from 0 to 1. */
  width: (along: number) => number;
  thickness: (along: number) => number;
  /** Tells it apart from other locks: a whole number. */
  number: number;
}

const ROUND = 14;

export function modelLock({ line, outwards, width, thickness, number }: Lock): BufferGeometry {
  const lengths = line.map((point, i) => (i === 0 ? 0 : point.distanceTo(line[i - 1]!)));
  const sofar = lengths.map((_, i) => lengths.slice(0, i + 1).reduce((sum, length) => sum + length, 0));
  const frames = line.map((_, i) => {
    const way = line[Math.min(i + 1, line.length - 1)]!.clone().sub(line[Math.max(i - 1, 0)]!).normalize();
    const side = new Vector3().crossVectors(way, outwards(i)).normalize();
    return { side, out: new Vector3().crossVectors(side, way) };
  });
  return hairSheet(line.length, ROUND + 1, true, (row, column) => {
    const [along, turn] = [row / (line.length - 1), (-column / ROUND) * 2 * Math.PI];
    const { side, out } = frames[row]!;
    const at = line[row]!.clone().addScaledVector(side, Math.cos(turn) * width(along)).addScaledVector(out, Math.sin(turn) * thickness(along));
    return { at: at.toArray(), across: number + (Math.cos(turn) + 1) / 2, along: sofar[row]!, raised: lerp(0.45, 1, Math.max(0, Math.sin(turn))) };
  });
}
