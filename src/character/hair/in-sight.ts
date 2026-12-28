import { length, type Vec3 } from '../../geometry/sdf';
import { shareDrawn, type HairLook } from '../materials/hair';
import { boxRound, type MixedStrands } from './packed';
import { EVERY_SIDE, sidesRound, spreadOut } from './sides';

/** One region of the hair on a head. */
export interface Region {
  strands: MixedStrands;
  look: HairLook;
}

export interface Skin {
  positions: Float32Array;
  indices: ArrayLike<number>;
}

/** How large a centimetre is on the screen, in pixels: from his face filling the picture to the far end of the stage. */
const SIZES = [32, 16, 8, 4];
/** How many ways it is looked at from. */
const LOOKS = 200;
/** From nearby, his hair is seen from this much further round at one end than in the middle, in radians. */
const ROUND_IT = 0.17;
/** Skin and other hair move a little against the hair as he does, and only hide what is this far behind them, in centimetres. */
const GIVES = 0.5;
/** Hairs this close behind one another count as side by side, in centimetres. */
const HAIR_BREADTH = 0.012;
/** The part of every hair in a mass that is there however short it is cut off. See `createHairMaterial`. */
const ALWAYS_THERE = { from: 0.08, to: 0.72 };

/**
 * The sides each hair of a region can be seen from, one bit each: none for a hair that others always cover, which nobody
 * misses. It is found out by looking at the head from all round, at every size, with as many hairs as are drawn at that size.
 */
export function sidesInSight(hair: Region, head: readonly Region[], skin: Skin): Uint32Array {
  const { strands: { positions, strandCount }, look } = hair;
  // What hangs free turns another way than the head.
  if (look.hangsFree) return new Uint32Array(strandCount).fill(EVERY_SIDE);
  const inFront = head.filter((other) => other !== hair && other.look.body === 'mass' && !other.look.carry);
  const { middle, reach } = roomFor(positions);
  // Those only drawn from nearer than it is looked at from here are always there.
  const inSight = new Uint32Array(strandCount).fill(EVERY_SIDE, drawnAt(hair, SIZES[0]!));
  for (const way of spreadOut(LOOKS)) {
    const sides = sidesRound(way, ROUND_IT);
    for (const size of SIZES) {
      const view = new View(way, middle, reach, size);
      view.coverWithSkin(skin);
      for (const other of inFront) view.coverWithHair(other);
      view.moveBack(GIVES);
      if (look.body === 'mass') view.coverWithHair(hair);
      view.lookFor(hair, (strand) => (inSight[strand]! |= sides));
    }
  }
  return inSight;
}

/** How many hairs are drawn when a centimetre is `size` pixels. */
function drawnAt({ strands, look }: Region, size: number): number {
  return Math.ceil(strands.strandCount * shareDrawn(look, strands.typical.width * size));
}

function roomFor(positions: Float32Array): { middle: Vec3; reach: number } {
  const { corner, size } = boxRound(positions);
  return { middle: [corner[0] + size[0] / 2, corner[1] + size[1] / 2, corner[2] + size[2] / 2], reach: length(...size) / 2 };
}

/** What is nearest in every pixel, looking at the hair from one way, from so far off that everything keeps its size. */
class View {
  private readonly width: number;
  /** How near what is seen in each pixel is, in centimetres towards whoever looks. */
  private readonly nearest: Float32Array;
  private readonly across: Vec3;
  private readonly up: Vec3;

  constructor(private readonly way: Vec3, private readonly middle: Vec3, reach: number, private readonly size: number) {
    this.width = Math.ceil(reach * size * 2) + 2;
    this.nearest = new Float32Array(this.width * this.width).fill(-Infinity);
    const flat = Math.hypot(way[0], way[2]) || 1;
    this.across = [way[2] / flat, 0, -way[0] / flat];
    const [a, w] = [this.across, way];
    this.up = [w[1] * a[2] - w[2] * a[1], w[2] * a[0] - w[0] * a[2], w[0] * a[1] - w[1] * a[0]];
  }

  coverWithHair(hair: Region): void {
    const { nearest } = this;
    this.along(hair, ALWAYS_THERE.from, ALWAYS_THERE.to, (_strand, pixel, near) => {
      if (near > nearest[pixel]!) nearest[pixel] = near;
      return true;
    });
  }

  coverWithSkin({ positions, indices }: Skin): void {
    const seen = new Float32Array(positions.length);
    for (let i = 0; i < positions.length; i += 3) this.place(positions, i, seen);
    for (let i = 0; i < indices.length; i += 3) this.coverWithTriangle(seen, indices[i]! * 3, indices[i + 1]! * 3, indices[i + 2]! * 3);
  }

  moveBack(by: number): void {
    for (let pixel = 0; pixel < this.nearest.length; pixel++) this.nearest[pixel]! -= by;
  }

  /** Tells which hairs aren't covered all along. */
  lookFor(hair: Region, tell: (strand: number) => void): void {
    const { nearest } = this;
    this.along(hair, 0, 1, (strand, pixel, near) => {
      if (near < nearest[pixel]! - HAIR_BREADTH) return true;
      tell(strand);
      return false;
    });
  }

  /** Goes along every hair that is drawn at this size, a pixel at a time, until `visit` has had enough of it. */
  private along(hair: Region, from: number, to: number, visit: (strand: number, pixel: number, near: number) => boolean): void {
    const { width } = this;
    const { positions, pointsPerStrand } = hair.strands;
    const strandCount = drawnAt(hair, this.size);
    const seen = new Float32Array(pointsPerStrand * 3);
    const [first, last] = [from * (pointsPerStrand - 1), to * (pointsPerStrand - 1)];
    for (let strand = 0; strand < strandCount; strand++) {
      for (let point = 0; point < pointsPerStrand; point++) this.place(positions, (strand * pointsPerStrand + point) * 3, seen, point * 3);
      let goesOn = true;
      for (let point = Math.floor(first); point < last && goesOn; point++) {
        const a = point * 3;
        const [dx, dy, dz] = [seen[a + 3]! - seen[a]!, seen[a + 4]! - seen[a + 1]!, seen[a + 5]! - seen[a + 2]!];
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
        for (let step = 0; step < steps && goesOn; step++) {
          const by = step / steps;
          if (point + by < first || point + by > last) continue;
          const [x, y] = [Math.floor(seen[a]! + dx * by), Math.floor(seen[a + 1]! + dy * by)];
          if (x >= 0 && y >= 0 && x < width && y < width) goesOn = visit(strand, y * width + x, seen[a + 2]! + dz * by);
        }
      }
    }
  }

  private coverWithTriangle(seen: Float32Array, a: number, b: number, c: number): void {
    const { width, nearest } = this;
    const [ax, ay, bx, by, cx, cy] = [seen[a]!, seen[a + 1]!, seen[b]!, seen[b + 1]!, seen[c]!, seen[c + 1]!];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (area === 0) return;
    const [left, right] = [Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), Math.min(width - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))];
    const [low, high] = [Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), Math.min(width - 1, Math.floor(Math.max(ay, by, cy) - 0.5))];
    for (let y = low; y <= high; y++) {
      for (let x = left; x <= right; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const u = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area;
        const v = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const near = seen[a + 2]! + (seen[b + 2]! - seen[a + 2]!) * u + (seen[c + 2]! - seen[a + 2]!) * v;
        if (near > nearest[y * width + x]!) nearest[y * width + x] = near;
      }
    }
  }

  /** Where a point is in the picture, in pixels, and how near, in centimetres. */
  private place(positions: Float32Array, from: number, seen: Float32Array, to = from): void {
    const [x, y, z] = [positions[from]! - this.middle[0], positions[from + 1]! - this.middle[1], positions[from + 2]! - this.middle[2]];
    seen[to] = (x * this.across[0] + z * this.across[2]) * this.size + this.width / 2;
    seen[to + 1] = (x * this.up[0] + y * this.up[1] + z * this.up[2]) * this.size + this.width / 2;
    seen[to + 2] = x * this.way[0] + y * this.way[1] + z * this.way[2];
  }
}
