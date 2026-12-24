import { clamp } from '../../geometry/sdf';
import { collectEdges } from '../../geometry/topology';

/** A tapered capsule the cloth must stay outside of, with last step's ends so contacts can drag cloth along. */
export interface Collider {
  from: Float64Array;
  to: Float64Array;
  previousFrom: Float64Array;
  previousTo: Float64Array;
  fromRadius: number;
  toRadius: number;
  /** Which limb this is; cloth of another limb keeps extra clearance for that limb's own sleeve. */
  limb: number;
  /** Room taken by another garment worn underneath. */
  padding: number;
}

interface ClothSetup {
  positions: Float32Array;
  indices: Uint32Array;
  /** How much longer the fabric is cut than the shape it starts in, per edge. */
  slack: (a: number, b: number) => number;
  /** How strongly the fabric resists folding over a few centimetres, from 0 to 1, per pair of vertices. */
  firmness: (a: number, b: number) => number;
  /** 0 = free, 1 = sewn to the body, per vertex. */
  hold: Float32Array;
  limb: Uint8Array;
}

const TIME_STEP = 1 / 60;
/** Softer than real: a few hundred steps can't settle stiff fabric under its full weight. */
const GRAVITY = 3;
const ITERATIONS = 10;
const BEND_STIFFNESS = 0.22;
/** Firmness acts between vertices this many edges apart: the body of a thick knit, which makes few, broad folds. */
const BODY_REACH = 3;
const COMPRESSION_STIFFNESS = 0.85;
const VELOCITY_KEPT = 0.88;
const FRICTION = 0.55;
const CLEARANCE = 0.005;
const OTHER_LIMB_CLEARANCE = 0.014;
/** Further than cloth ever moves against the body in one step, clearances included, in metres. */
const STEP_REACH = 0.06;

/** A collider with the vertices worth testing against it during one step. */
interface Contact {
  collider: Collider;
  near: Uint32Array;
}

interface Links {
  a: Uint32Array;
  b: Uint32Array;
  rest: Float32Array;
}

/** Position-based cloth. It only has to look right once settled: it runs while loading, never per frame. */
export class ClothSim {
  readonly positions: Float32Array;
  private readonly previous: Float32Array;
  private readonly velocities: Float32Array;
  private readonly stretch: Links;
  private readonly bend: Links;
  private readonly body: Links;
  private readonly firmness: Float32Array;

  constructor(private readonly setup: ClothSetup) {
    this.positions = setup.positions.slice();
    this.previous = setup.positions.slice();
    this.velocities = new Float32Array(setup.positions.length);
    const edges = [...collectEdges(setup.indices).values()];
    this.stretch = createLinks(edges.map(({ a, b }) => [a, b]), setup);
    this.bend = createLinks(
      edges.flatMap(({ opposite: [c, d] }): [number, number][] => (c === undefined || d === undefined ? [] : [[c, d]])),
      setup,
    );
    const spans = acrossRings(edges, setup.positions.length / 3);
    this.body = createLinks(spans, setup);
    this.firmness = Float32Array.from(spans, ([a, b]) => setup.firmness(a, b));
  }

  /** Moves the cloth with the skinned shape it is worn on; `anchors` is where that shape is now. */
  carry(anchors: Float32Array, previousAnchors: Float32Array): void {
    for (let i = 0; i < this.positions.length; i++) this.positions[i]! += anchors[i]! - previousAnchors[i]!;
  }

  step(anchors: Float32Array, colliders: readonly Collider[]): void {
    const contacts = colliders.map((collider): Contact => ({ collider, near: this.nearTo(collider) }));
    this.predict();
    for (let i = 0; i < ITERATIONS; i++) {
      satisfy(this.positions, this.stretch, 1, COMPRESSION_STIFFNESS);
      satisfy(this.positions, this.bend, BEND_STIFFNESS, BEND_STIFFNESS);
      resistFolding(this.positions, this.body, this.firmness);
      this.holdSeams(anchors);
      if (i % 3 === 0) this.collide(contacts);
    }
    this.collide(contacts);
    this.updateVelocities();
  }

  private predict(): void {
    const { positions, previous, velocities } = this;
    previous.set(positions);
    for (let i = 0; i < positions.length; i++) positions[i]! += velocities[i]! * TIME_STEP;
    for (let i = 1; i < positions.length; i += 3) positions[i]! -= GRAVITY * TIME_STEP * TIME_STEP;
  }

  private holdSeams(anchors: Float32Array): void {
    const { positions, setup } = this;
    for (let v = 0; v < setup.hold.length; v++) {
      const hold = setup.hold[v]!;
      if (hold === 0) continue;
      for (let i = v * 3; i < v * 3 + 3; i++) positions[i]! += (anchors[i]! - positions[i]!) * hold;
    }
  }

  private collide(contacts: readonly Contact[]): void {
    for (const contact of contacts) this.pushOutOf(contact);
  }

  /** The vertices that could reach a collider within one step. */
  private nearTo({ from, to, fromRadius, toRadius, padding }: Collider): Uint32Array {
    const { positions } = this;
    const reach = Math.max(fromRadius, toRadius) + padding + STEP_REACH;
    const ax = from[0]!, ay = from[1]!, az = from[2]!;
    const dx = to[0]! - ax, dy = to[1]! - ay, dz = to[2]! - az;
    const lengthSquared = dx * dx + dy * dy + dz * dz;
    const near: number[] = [];
    for (let v = 0, i = 0; i < positions.length; v++, i += 3) {
      const px = positions[i]! - ax, py = positions[i + 1]! - ay, pz = positions[i + 2]! - az;
      const t = clamp((px * dx + py * dy + pz * dz) / lengthSquared, 0, 1);
      const nx = px - dx * t, ny = py - dy * t, nz = pz - dz * t;
      if (nx * nx + ny * ny + nz * nz < reach * reach) near.push(v);
    }
    return Uint32Array.from(near);
  }

  private pushOutOf({ collider: c, near }: Contact): void {
    const { positions, previous, setup } = this;
    const ax = c.from[0]!, ay = c.from[1]!, az = c.from[2]!;
    const dx = c.to[0]! - ax, dy = c.to[1]! - ay, dz = c.to[2]! - az;
    const lengthSquared = dx * dx + dy * dy + dz * dz;
    for (let n = 0; n < near.length; n++) {
      const v = near[n]!, i = v * 3;
      const px = positions[i]! - ax, py = positions[i + 1]! - ay, pz = positions[i + 2]! - az;
      const along = (px * dx + py * dy + pz * dz) / lengthSquared;
      const t = along < 0 ? 0 : along > 1 ? 1 : along;
      const nx = px - dx * t, ny = py - dy * t, nz = pz - dz * t;
      const clearance = setup.limb[v] === c.limb ? CLEARANCE : OTHER_LIMB_CLEARANCE;
      const radius = c.fromRadius + (c.toRadius - c.fromRadius) * t + clearance + c.padding;
      const distanceSquared = nx * nx + ny * ny + nz * nz;
      if (distanceSquared >= radius * radius || distanceSquared === 0) continue;
      const push = radius / Math.sqrt(distanceSquared) - 1;
      for (let axis = 0; axis < 3; axis++) {
        const fromMove = c.from[axis]! - c.previousFrom[axis]!;
        const surfaceMove = fromMove + (c.to[axis]! - c.previousTo[axis]! - fromMove) * t;
        const normal = axis === 0 ? nx : axis === 1 ? ny : nz;
        const pushed = positions[i + axis]! + normal * push;
        positions[i + axis] = pushed - (pushed - previous[i + axis]! - surfaceMove) * FRICTION * 0.2;
      }
    }
  }

  private updateVelocities(): void {
    const { positions, previous, velocities } = this;
    for (let i = 0; i < positions.length; i++)
      velocities[i] = ((positions[i]! - previous[i]!) / TIME_STEP) * VELOCITY_KEPT;
  }
}

/** Pairs every vertex with those `BODY_REACH` edges away from it, each pair once. */
function acrossRings(edges: readonly { a: number; b: number }[], count: number): [number, number][] {
  const neighbours = Array.from({ length: count }, (): number[] => []);
  for (const { a, b } of edges) {
    neighbours[a]!.push(b);
    neighbours[b]!.push(a);
  }
  return neighbours.flatMap((_, v) => {
    const seen = new Set([v]);
    let ring = [v];
    for (let step = 0; step < BODY_REACH; step++) {
      ring = [...new Set(ring.flatMap((at) => neighbours[at]!))].filter((at) => !seen.has(at));
      ring.forEach((at) => seen.add(at));
    }
    return ring.filter((far, i) => far > v && i % 3 === 0).map((far): [number, number] => [v, far]);
  });
}

function createLinks(pairs: [number, number][], { positions, slack }: ClothSetup): Links {
  const rest = pairs.map(([a, b]) => {
    const length = Math.hypot(
      positions[a * 3]! - positions[b * 3]!,
      positions[a * 3 + 1]! - positions[b * 3 + 1]!,
      positions[a * 3 + 2]! - positions[b * 3 + 2]!,
    );
    return length * slack(a, b);
  });
  return {
    a: Uint32Array.from(pairs, ([a]) => a),
    b: Uint32Array.from(pairs, ([, b]) => b),
    rest: Float32Array.from(rest),
  };
}

/** Pushes pairs that have come too close apart again, and leaves the others be. */
function resistFolding(positions: Float32Array, { a, b, rest }: Links, firmness: Float32Array): void {
  for (let i = 0; i < rest.length; i++) {
    const p = a[i]! * 3, q = b[i]! * 3;
    const dx = positions[q]! - positions[p]!;
    const dy = positions[q + 1]! - positions[p + 1]!;
    const dz = positions[q + 2]! - positions[p + 2]!;
    const squared = dx * dx + dy * dy + dz * dz;
    if (squared >= rest[i]! * rest[i]!) continue;
    const move = (1 - rest[i]! / (Math.sqrt(squared) || 1e-6)) * 0.5 * firmness[i]!;
    positions[p]! += dx * move;
    positions[p + 1]! += dy * move;
    positions[p + 2]! += dz * move;
    positions[q]! -= dx * move;
    positions[q + 1]! -= dy * move;
    positions[q + 2]! -= dz * move;
  }
}

function satisfy(positions: Float32Array, { a, b, rest }: Links, stretching: number, compressing: number): void {
  for (let i = 0; i < rest.length; i++) {
    const p = a[i]! * 3, q = b[i]! * 3;
    const dx = positions[q]! - positions[p]!;
    const dy = positions[q + 1]! - positions[p + 1]!;
    const dz = positions[q + 2]! - positions[p + 2]!;
    const length = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    const excess = length - rest[i]!;
    const move = (excess / length) * 0.5 * (excess > 0 ? stretching : compressing);
    positions[p]! += dx * move;
    positions[p + 1]! += dy * move;
    positions[p + 2]! += dz * move;
    positions[q]! -= dx * move;
    positions[q + 1]! -= dy * move;
    positions[q + 2]! -= dz * move;
  }
}
