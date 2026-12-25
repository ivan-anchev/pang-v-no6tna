import type { Vec3 } from '../../../geometry/sdf';

/** A little more than what lies between two neighbours on a face, in centimetres. */
const BOX = 0.4;

const keyOf = (x: number, y: number, z: number) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512;

/** Finds which of many points is nearest to a place. */
export class Nearest {
  private readonly boxes = new Map<number, number[]>();

  constructor(private readonly points: Float32Array) {
    for (let i = 0; i < points.length / 3; i++) {
      const key = keyOf(...boxOf([points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!]));
      const box = this.boxes.get(key);
      if (box) box.push(i);
      else this.boxes.set(key, [i]);
    }
  }

  to(place: Vec3): number {
    const close = this.around(place);
    return this.nearestOf(close.length > 0 ? close : [...this.boxes.values()].flat(), place);
  }

  private around(place: Vec3): number[] {
    const [x, y, z] = boxOf(place);
    const found: number[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) found.push(...(this.boxes.get(keyOf(x + dx, y + dy, z + dz)) ?? []));
    return found;
  }

  private nearestOf(points: readonly number[], place: Vec3): number {
    let [best, least] = [0, Infinity];
    for (const i of points) {
      const away = (this.points[i * 3]! - place[0]) ** 2 + (this.points[i * 3 + 1]! - place[1]) ** 2 + (this.points[i * 3 + 2]! - place[2]) ** 2;
      if (away < least) [best, least] = [i, away];
    }
    return best;
  }
}

function boxOf(place: Vec3): Vec3 {
  return [Math.floor(place[0] / BOX), Math.floor(place[1] / BOX), Math.floor(place[2] / BOX)];
}
