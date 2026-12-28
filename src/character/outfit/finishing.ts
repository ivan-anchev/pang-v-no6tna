import { Vector3 } from 'three';
import { lerp, smoothstep, type Sdf } from '../../geometry/sdf';
import { collectEdges, type Edge } from '../../geometry/topology';
import type { Fabric } from './cloth-links';
import type { GarmentPattern } from './pattern';

/** Divided by the square of how far apart its vertices are, how many times an open edge is evened out: that smooths over the same length on any mesh. */
const EVENING = 0.0043;
/** How broad the doubled cloth of a hem is, in metres, and how often it is pressed. */
const HEM = { breadth: 0.03, presses: 10 };

/**
 * Straightens the zigzag the simulation leaves along open edges, which would push the turned-in side of a hem out through the
 * cloth. It draws them in a little, so that they close round him. A hem is doubled and sewn down, so it lies flat up to its seam.
 */
export function evenHems(draped: Float32Array, fabric: Fabric, pattern: Pick<GarmentPattern, 'hold' | 'mesh'>): Float32Array {
  const edges = edgesOf(fabric);
  const free = freedom(fabric, pattern);
  const evened = settleTowardsNeighbours(draped, edges.filter(isOpen), free.map((each) => 0.5 * each), Math.round(EVENING / pattern.mesh ** 2));
  const inHem = fromOpenEdges(fabric, edges).map((away) => (away === 0 ? 0 : 1 - smoothstep(0.5 * HEM.breadth, HEM.breadth, away)));
  return settleTowardsNeighbours(evened, edges, free.map((each, v) => 0.4 * each * inHem[v]!), HEM.presses, balancedPull(fabric));
}

/**
 * Takes out the crinkles the simulation leaves, and broader ones too the longer the cloth is `pressed`. Its open edges stay where
 * they are, and its threads only come to lie flatter: if they slid along the cloth, its seams would run in waves.
 */
export function pressFlat(draped: Float32Array, fabric: Fabric, pattern: Pick<GarmentPattern, 'hold' | 'pressed'>): Float32Array {
  const edges = edgesOf(fabric);
  const times = atEach(fabric, pattern.pressed);
  const most = times.reduce((most, each) => Math.max(most, each), 0);
  const share = freedom(fabric, pattern).map((free, v) => (most === 0 ? 0 : 0.4 * free * (times[v]! / most)));
  for (const { a, b } of edges.filter(isOpen)) share[a] = share[b] = 0;
  return settleTowardsNeighbours(draped, edges, share, most, balancedPull(fabric));
}

const LEAST_PULL = 0.02;

/** How hard the ends of an edge pull at each other so that, on the cloth as it was cut, what pulls at a vertex cancels out: its cotangent weight. */
function balancedPull({ positions }: Fabric): (edge: Edge) => number {
  const at = (v: number) => new Vector3().fromArray(positions, v * 3);
  const cotangent = (corner: number, a: number, b: number) => {
    const [toA, toB] = [at(a).sub(at(corner)), at(b).sub(at(corner))];
    return toA.dot(toB) / toA.cross(toB).length();
  };
  return ({ a, b, opposite }) => Math.max(LEAST_PULL, opposite.reduce((sum, corner) => sum + cotangent(corner, a, b), 0));
}

const edgesOf = ({ indices }: Fabric) => [...collectEdges(indices).values()];
const isOpen = ({ opposite }: Edge) => opposite.length === 1;

/** How far each vertex lies from the nearest open edge on the cloth as it was cut, in metres. */
function fromOpenEdges({ positions }: Fabric, edges: readonly Edge[]): Float32Array {
  const onEdge = [...new Set(edges.filter(isOpen).flatMap(({ a, b }) => [a, b]))];
  return Float32Array.from({ length: positions.length / 3 }, (_, v) => onEdge.reduce((nearest, e) => (
    Math.min(nearest, Math.hypot(positions[v * 3]! - positions[e * 3]!, positions[v * 3 + 1]! - positions[e * 3 + 1]!, positions[v * 3 + 2]! - positions[e * 3 + 2]!))
  ), Infinity));
}

/** How far each vertex may be moved after the simulation: 0 where the cloth is sewn in place, 1 where it hangs. */
function freedom(fabric: Fabric, { hold }: Pick<GarmentPattern, 'hold'>): Float32Array {
  return atEach(fabric, hold).map((held) => 1 - held);
}

/** What `of` says of where each vertex lay on the cloth as it was cut. */
function atEach({ positions }: Fabric, of: Sdf): Float32Array {
  return Float32Array.from({ length: positions.length / 3 }, (_, v) => of(positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!));
}

/** Moves every vertex its `share` of the way to the average of those it has an edge to, again and again. In that average each counts for as much as its edge pulls. */
function settleTowardsNeighbours(start: Float32Array, edges: readonly Edge[], share: Float32Array, passes: number, pull: (edge: Edge) => number = () => 1): Float32Array {
  const pulls = Float32Array.from(edges, pull);
  const total = new Float32Array(share.length);
  edges.forEach(({ a, b }, e) => {
    total[a]! += pulls[e]!;
    total[b]! += pulls[e]!;
  });
  let positions = start;
  for (let pass = 0; pass < passes; pass++) {
    const sum = new Float32Array(positions.length);
    edges.forEach(({ a, b }, e) => {
      for (let axis = 0; axis < 3; axis++) {
        sum[a * 3 + axis]! += positions[b * 3 + axis]! * pulls[e]!;
        sum[b * 3 + axis]! += positions[a * 3 + axis]! * pulls[e]!;
      }
    });
    positions = positions.map((value, i) => {
      const v = (i / 3) | 0;
      return total[v] === 0 ? value : lerp(value, sum[i]! / total[v]!, share[v]!);
    });
  }
  return positions;
}
