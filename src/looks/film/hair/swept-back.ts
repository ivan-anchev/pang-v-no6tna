import type { BufferGeometry } from 'three';
import { clamp, lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import { noise3 } from '../../../geometry/noise';
import { add, dot, normalize, scale } from '../../../geometry/vec';
import { hairSheet } from './sheet';

/** Hair combed back from the hairline to where it is tied, as one modelled mass of locks. In head space, in centimetres. */
export interface SweptBack {
  /** Where it is tied. */
  tie: Vec3;
  /** How many locks lie side by side all the way round. */
  locks: number;
  /** How far it stands off his skull, by how far from the hairline (0) to the tie (1), and by how near the top of his head (1) or not (0). */
  loft: (along: number, top: number) => number;
  /** How far some locks start behind others, and how far their front ends are cut back at the sides, in centimetres. */
  scallop: number;
  /** How far in front of his own hairline it starts, in centimetres, by which way round his head. */
  forward: (turn: number) => number;
  /** Places it comes forward to all the same, and how far round his head from there that is still felt, in turns. The same on both sides. */
  reaches: readonly { at: Vec3; within: number }[];
  /** How deep the furrows between locks are, as a share of how thick the hair is. */
  furrows: number;
  /** How far locks drift sideways on their way, in locks. */
  sway: number;
  /** Hair that falls to both sides of a line on top: how far from it that is still felt, in turns round his head. Left out where he has none. */
  parting?: number;
}

/** What it grows on: a cloud of points on his skull, and the roots of his own hair. */
export interface Skull {
  middle: Vec3;
  points: Float32Array;
  roots: Float32Array;
}

const [ROWS, COLUMNS] = [110, 641];
/** Points this near the pole, in radians, are under the tie. */
const TIED = 0.06;
/** A gap in his hair this wide, in radians, is where it ends: an ear, or his forehead. */
const GAP = 0.22;

export function modelSweptBack(style: SweptBack, skull: Skull): BufferGeometry {
  const globe = new Globe(skull.middle, style.tie);
  const heights = new Heights(globe, skull.points);
  const hairline = drawnTo(globe, findHairline(globe, skull.roots), style.reaches);
  return hairSheet(ROWS, COLUMNS, true, (row, column) => {
    const turn = (column % (COLUMNS - 1)) / (COLUMNS - 1);
    const top = Math.max(0, Math.sin(turn * 2 * Math.PI));
    const line = hairline(turn) + style.forward(turn) / 9;
    // A little more than his hair, so that its front edge dives into the skin; and closer together there, where it bends most.
    const along = lerp(-0.06, 1, (row / (ROWS - 1)) ** 1.35);
    const down = lerp(line, TIED, along);
    const across = lockAt(style, turn, along);
    const middle = across - Math.floor(across) - 0.5;
    const number = Math.floor(across) % style.locks;
    const chance = (salt: number) => noise3(number * 7.31 + salt, salt * 3.7, 0.5);
    const surface = heights.at(turn, down);
    const from = along * line * surface - style.scallop * (0.4 + chance(1) + 0.8 * Math.abs(2 * middle) ** 1.6);
    // One side of a lock is steeper than the other, as if it lay over the next.
    const lean = 0.35 * (number % 2 === 0 ? 1 : -1);
    const aside = 2 * middle + lean * (1 - (2 * middle) ** 2);
    const back = 0.5 + 0.5 * Math.cos(aside * Math.PI);
    const sub = 0.5 + 0.5 * Math.cos(middle * 6 * Math.PI);
    const shape = 1 - style.furrows * (1 - back) * smoothstep(0, 2.5, from) - 0.05 * sub + 0.22 * chance(2) * back;
    const height = from < 0 ? Math.max(-0.35, from * 0.5) : style.loft(clamp(along, 0, 1), top) * shape * edge(from / 3.2);
    const parted = style.parting ? partingDip(turn, along, style.parting) : 1;
    return {
      at: globe.place(turn, down, surface + height * (height > 0 ? parted : 1)),
      across: (turn === 0 && column > 0 ? style.locks : 0) + across,
      along: along * line * surface,
      raised: clamp(back, 0, 1) * lerp(0.55, 1, smoothstep(0, 1.5, from)) * parted,
    };
  });
}

/** It rises off his skin steadily, then levels out. */
const edge = (share: number) => Math.sin((clamp(share, 0, 1) * Math.PI) / 2);

/** Which lock lies there, and how far across it, counted round from his left ear over the top. */
function lockAt({ locks, sway, parting }: SweptBack, turn: number, along: number): number {
  const fromTop = turn - 0.25;
  // Next to a parting hair leaves sideways before it turns back.
  const spread = parting ? Math.sign(fromTop) * parting * 0.75 * smoothstep(0, 0.5, along) * Math.exp(-Math.abs(fromTop) / parting) : 0;
  const uneven = 0.4 * Math.sin(turn * 6 * Math.PI + 1) + 0.24 * Math.sin(turn * 14 * Math.PI + 2) + 0.07 * Math.sin(turn * 34 * Math.PI);
  const drift = sway * noise3(Math.cos(turn * 2 * Math.PI) * 1.6, Math.sin(turn * 2 * Math.PI) * 1.6, along * 1.8) * smoothstep(0, 0.3, along) * smoothstep(1, 0.7, along);
  return (turn - spread) * locks + uneven + drift;
}

/** How much of the hair's height is left at the parting, which closes on his crown. */
function partingDip(turn: number, along: number, parting: number): number {
  const wide = parting * 0.13 * smoothstep(0.62, 0.3, along);
  if (wide <= 0) return 1;
  return lerp(0.4, 1, smoothstep(0, 1, Math.abs(turn - 0.25) / wide));
}

/** Directions from the middle of his skull, counted from the tie: `turn` is which way round, from 0 to 1, and `down` how far off, in radians. */
class Globe {
  private readonly pole: Vec3;
  private readonly side: Vec3;
  private readonly up: Vec3;

  constructor(private readonly middle: Vec3, tie: Vec3) {
    this.pole = normalize(add(tie, scale(middle, -1)));
    this.side = [1, 0, 0];
    this.up = normalize(add([0, 1, 0], scale(this.pole, -this.pole[1])));
  }

  place(turn: number, down: number, far: number): Vec3 {
    const round = turn * 2 * Math.PI;
    const outwards = add(scale(this.side, Math.cos(round) * Math.sin(down)), scale(this.up, Math.sin(round) * Math.sin(down)));
    return add(this.middle, scale(add(outwards, scale(this.pole, Math.cos(down))), far));
  }

  find(place: Vec3): { turn: number; down: number; far: number } {
    const from = add(place, scale(this.middle, -1));
    const far = Math.hypot(...from);
    const turn = Math.atan2(dot(from, this.up), dot(from, this.side)) / (2 * Math.PI);
    return { turn: (turn + 1) % 1, down: Math.acos(clamp(dot(from, this.pole) / far, -1, 1)), far };
  }
}

/** How far his skull is from its middle in every direction, without the ears. */
class Heights {
  private static readonly TURNS = 180;
  private static readonly DOWNS = 90;
  private static readonly EVENED = 14;
  private readonly far: Float32Array;

  constructor(globe: Globe, points: Float32Array) {
    const { TURNS, DOWNS } = Heights;
    let [sums, counts] = [new Float32Array(TURNS * DOWNS), new Float32Array(TURNS * DOWNS)];
    for (let i = 0; i < points.length / 3; i++) {
      if (Math.abs(points[i * 3]!) > 7.8 && points[i * 3 + 1]! < 3.6) continue;
      const { turn, down, far } = globe.find(placeIn(points, i));
      const cell = Math.min(DOWNS - 1, Math.floor((down / Math.PI) * DOWNS)) * TURNS + Math.floor(turn * TURNS) % TURNS;
      sums[cell]! += far;
      counts[cell]! += 1;
    }
    for (let round = 0; round < Heights.EVENED; round++) [sums, counts] = [evened(sums, TURNS), evened(counts, TURNS)];
    this.far = sums.map((sum, cell) => sum / counts[cell]!);
  }

  at(turn: number, down: number): number {
    const { TURNS, DOWNS } = Heights;
    const [x, y] = [turn * TURNS - 0.5, clamp((down / Math.PI) * DOWNS - 0.5, 0, DOWNS - 1.001)];
    const [left, above] = [Math.floor(x), Math.floor(y)];
    const cell = (dx: number, dy: number) => this.far[Math.min(above + dy, DOWNS - 1) * TURNS + ((left + dx + TURNS) % TURNS)]!;
    return lerp(lerp(cell(0, 0), cell(1, 0), x - left), lerp(cell(0, 1), cell(1, 1), x - left), y - above);
  }
}

/** Each cell of a map that goes round, mixed with those next to it. */
function evened(map: Float32Array, across: number): Float32Array<ArrayBuffer> {
  const down = map.length / across;
  return Float32Array.from(map, (here, cell) => {
    const [x, y] = [cell % across, Math.floor(cell / across)];
    const beside = map[y * across + ((x + 1) % across)]! + map[y * across + ((x + across - 1) % across)]!;
    return here * 0.4 + (beside + map[Math.max(0, y - 1) * across + x]! + map[Math.min(down - 1, y + 1) * across + x]!) * 0.15;
  });
}

const placeIn = (points: Float32Array, i: number): Vec3 => [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!];

const DIRECTIONS = 120;

/** How far from the tie his own hair goes in every direction before it stops, as one even line. */
function findHairline(globe: Globe, roots: Float32Array): (turn: number) => number {
  const downs = Array.from({ length: DIRECTIONS }, (): number[] => []);
  for (let i = 0; i < roots.length / 3; i++) {
    const { turn, down } = globe.find(placeIn(roots, i));
    downs[Math.floor(turn * DIRECTIONS) % DIRECTIONS]!.push(down);
  }
  let line = downs.map((along) => {
    along.sort((a, b) => a - b);
    // The last few hairs before a gap are strays.
    const run = along.slice(0, along.findIndex((down, i) => (along[i + 1] ?? Infinity) - down > GAP) + 1);
    return run[Math.floor(run.length * 0.97)]!;
  });
  for (let round = 0; round < 3; round++) line = line.map((here, i) => here * 0.5 + (line[(i + 1) % DIRECTIONS]! + line[(i + DIRECTIONS - 1) % DIRECTIONS]!) * 0.25);
  return (turn) => {
    const place = turn * DIRECTIONS - 0.5;
    const before = Math.floor(place);
    return lerp(line[(before + DIRECTIONS) % DIRECTIONS]!, line[(before + 1) % DIRECTIONS]!, place - before);
  };
}

/** A hairline that comes forward to certain places on both sides, and eases back to its own course from there. */
function drawnTo(globe: Globe, hairline: (turn: number) => number, reaches: SweptBack['reaches']): (turn: number) => number {
  const both = reaches.flatMap(({ at, within }) => [at, [-at[0], at[1], at[2]] as const].map((place) => ({ ...globe.find(place), within })));
  return (turn) => both.reduce((line, { turn: there, down, within }) => {
    const away = Math.abs(((turn - there + 1.5) % 1) - 0.5);
    return Math.max(line, lerp(line, down, smoothstep(within, 0, away)));
  }, hairline(turn));
}
