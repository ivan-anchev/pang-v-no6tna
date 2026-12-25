import { Vector3 } from 'three';
import { lerp, smoothstep } from '../../geometry/sdf';
import { collectEdges, type Edge } from '../../geometry/topology';
import type { Fabric } from './cloth-links';
import type { GarmentPattern } from './pattern';

const RELAX_PASSES = 40;

/** Evens out cloth where the simulation left it crushed or overstretched next to a fold, as it does round the armholes. Sewn edges stay put. */
export function relaxStrain(draped: Float32Array, fabric: Fabric, pattern: GarmentPattern): Float32Array {
  const edges = edgesOf(fabric).filter((edge) => !isOpen(edge));
  const strain = new Float32Array(draped.length / 3);
  for (const { a, b } of edges) {
    const strained = Math.abs(edgeLength(draped, a, b) / edgeLength(fabric.positions, a, b) - 1);
    for (const v of [a, b]) strain[v] = Math.max(strain[v]!, strained);
  }
  const share = freedom(fabric, pattern).map((free, v) => 0.7 * smoothstep(0.12, 0.45, strain[v]!) * free);
  return settleTowardsNeighbours(draped, edges, share, RELAX_PASSES);
}

const HEM_PASSES = 40;

/** Straightens the zigzag the simulation leaves along open edges, which would push the turned-in side of a hem out through the cloth. It draws them in a little, so that they close round him. */
export function evenHems(draped: Float32Array, fabric: Fabric, pattern: GarmentPattern): Float32Array {
  return settleTowardsNeighbours(draped, edgesOf(fabric).filter(isOpen), freedom(fabric, pattern).map((free) => 0.5 * free), HEM_PASSES);
}

/**
 * Takes out the crinkles the simulation leaves, and broader ones too the longer the cloth is `pressed`. Its open edges stay where
 * they are, and its threads only come to lie flatter: if they slid along the cloth, its seams would run in waves.
 */
export function pressFlat(draped: Float32Array, fabric: Fabric, pattern: Pick<GarmentPattern, 'hold' | 'pressed'>): Float32Array {
  const edges = edgesOf(fabric);
  const share = freedom(fabric, pattern).map((free) => 0.4 * free);
  for (const { a, b } of edges.filter(isOpen)) share[a] = share[b] = 0;
  return settleTowardsNeighbours(draped, edges, share, pattern.pressed, balancedPull(fabric));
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

/** How far each vertex may be moved after the simulation: 0 where the cloth is sewn in place, 1 where it hangs. */
function freedom({ positions }: Fabric, { hold }: Pick<GarmentPattern, 'hold'>): Float32Array {
  return Float32Array.from({ length: positions.length / 3 }, (_, v) => 1 - hold(positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!));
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

function edgeLength(positions: Float32Array, a: number, b: number): number {
  return Math.hypot(
    positions[a * 3]! - positions[b * 3]!,
    positions[a * 3 + 1]! - positions[b * 3 + 1]!,
    positions[a * 3 + 2]! - positions[b * 3 + 2]!,
  );
}
