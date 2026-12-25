import { Vector3 } from 'three';
import { createRandom } from '../../geometry/noise';

/** Places along each side of the stretch of air that is worked out. It repeats beyond that. */
const SIDE = 32;
const PLACES = SIDE ** 3;

/** How air turns over itself once it is stirred: it goes round and round, and never comes together or moves apart. That is what draws smoke out into threads and folds it. */
export class Eddies {
  private readonly flow: Float32Array;

  constructor(seed: number) {
    this.flow = evened(turning([0, 1, 2].map((axis) => smoothed(scattered(seed + axis)))));
  }

  /** Adds `strength` metres a second of it to `velocity`, for the air at a place told in eddies: they are about three across. */
  stir(velocity: Vector3, x: number, y: number, z: number, strength: number): void {
    const { flow } = this;
    const [fx, fy, fz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [u, v, w] = [x - fx, y - fy, z - fz];
    for (let corner = 0; corner < 8; corner++) {
      const [i, j, k] = [corner & 1, (corner >> 1) & 1, corner >> 2];
      const share = strength * (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w);
      const at = placeOf(fx + i, fy + j, fz + k) * 3;
      velocity.x += flow[at]! * share;
      velocity.y += flow[at + 1]! * share;
      velocity.z += flow[at + 2]! * share;
    }
  }
}

const placeOf = (x: number, y: number, z: number): number => (x & (SIDE - 1)) + SIDE * ((y & (SIDE - 1)) + SIDE * (z & (SIDE - 1)));

/** Calls back with every place there is. */
function forEachPlace(visit: (x: number, y: number, z: number, place: number) => void): void {
  for (let z = 0; z < SIDE; z++) for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) visit(x, y, z, placeOf(x, y, z));
}

function scattered(seed: number): Float32Array {
  const random = createRandom(seed);
  return new Float32Array(PLACES).map(() => random() * 2 - 1);
}

function smoothed(field: Float32Array): Float32Array {
  let from = field;
  for (const [i, j, k] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const) {
    const to = new Float32Array(PLACES);
    forEachPlace((x, y, z, place) => (to[place] = from[place]! * 0.5 + 0.25 * (from[placeOf(x + i, y + j, z + k)]! + from[placeOf(x - i, y - j, z - k)]!)));
    from = to;
  }
  return from;
}

/** The curl of three fields. */
function turning([a, b, c]: readonly Float32Array[]): Float32Array {
  const flow = new Float32Array(PLACES * 3);
  const rise = (field: Float32Array, x: number, y: number, z: number, i: number, j: number, k: number) => field[placeOf(x + i, y + j, z + k)]! - field[placeOf(x - i, y - j, z - k)]!;
  forEachPlace((x, y, z, place) => {
    const [aroundX, aroundY, aroundZ] = [(f: Float32Array) => rise(f, x, y, z, 1, 0, 0), (f: Float32Array) => rise(f, x, y, z, 0, 1, 0), (f: Float32Array) => rise(f, x, y, z, 0, 0, 1)];
    flow.set([aroundY(c!) - aroundZ(b!), aroundZ(a!) - aroundX(c!), aroundX(b!) - aroundY(a!)], place * 3);
  });
  return flow;
}

/** Has the air go one metre a second in the middling place. */
function evened(flow: Float32Array): Float32Array {
  const usual = Math.sqrt(flow.reduce((sum, speed) => sum + speed * speed, 0) / PLACES);
  return flow.map((speed) => speed / usual);
}
