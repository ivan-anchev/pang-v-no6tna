import type { Vec3 } from '../../../geometry/sdf';

/** A little more than what lies between two neighbours on a face, in centimetres. */
const BETWEEN = 0.4;

/** Finds which of many points is nearest to a place. They are sorted into boxes, and those round the place are looked through: it is quick for places no further from the points than a box is big. */
export class Nearest {
  private readonly low: Vec3;
  private readonly size: Vec3;
  /** The points in order of their boxes, and where in them each box starts. */
  private readonly sorted: Uint32Array;
  private readonly start: Uint32Array;

  constructor(private readonly points: Float32Array, private readonly box = BETWEEN) {
    const count = points.length / 3;
    const [low, high] = [new Float32Array(3).fill(Infinity), new Float32Array(3).fill(-Infinity)];
    points.forEach((value, i) => {
      low[i % 3] = Math.min(low[i % 3]!, value);
      high[i % 3] = Math.max(high[i % 3]!, value);
    });
    const boxesAlong = (axis: number) => Math.floor((high[axis]! - low[axis]!) / box) + 1;
    this.low = [low[0]!, low[1]!, low[2]!];
    this.size = [boxesAlong(0), boxesAlong(1), boxesAlong(2)];
    const boxes = Uint32Array.from({ length: count }, (_, i) => this.boxAt(...this.boxOf(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!)));
    this.start = new Uint32Array(this.size[0] * this.size[1] * this.size[2] + 1);
    for (const box of boxes) this.start[box + 1]!++;
    for (let box = 1; box < this.start.length; box++) this.start[box]! += this.start[box - 1]!;
    const filled = this.start.slice();
    this.sorted = new Uint32Array(count);
    boxes.forEach((box, i) => (this.sorted[filled[box]!++] = i));
  }

  to([x, y, z]: Vec3): number {
    const { points, sorted, start, size } = this;
    const [bx, by, bz] = this.boxOf(x, y, z);
    let best = -1;
    let least = Infinity;
    const look = (from: number, to: number) => {
      for (let n = from; n < to; n++) {
        const i = sorted[n]!;
        const dx = points[i * 3]! - x, dy = points[i * 3 + 1]! - y, dz = points[i * 3 + 2]! - z;
        const away = dx * dx + dy * dy + dz * dz;
        if (away >= least) continue;
        best = i;
        least = away;
      }
    };
    const [front, back] = [Math.max(bz - 1, 0), Math.min(bz + 1, size[2] - 1)];
    // Boxes in a row along z are next to each other.
    if (front <= back)
      for (let i = Math.max(bx - 1, 0); i <= Math.min(bx + 1, size[0] - 1); i++)
        for (let j = Math.max(by - 1, 0); j <= Math.min(by + 1, size[1] - 1); j++) look(start[this.boxAt(i, j, front)]!, start[this.boxAt(i, j, back) + 1]!);
    if (best < 0) look(0, sorted.length);
    return best;
  }

  private boxOf(x: number, y: number, z: number): Vec3 {
    const { low, box } = this;
    return [Math.floor((x - low[0]) / box), Math.floor((y - low[1]) / box), Math.floor((z - low[2]) / box)];
  }

  private boxAt(x: number, y: number, z: number): number {
    return (x * this.size[1] + y) * this.size[2] + z;
  }
}
