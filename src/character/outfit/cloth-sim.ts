import { clamp } from '../../geometry/sdf';
import type { ClothLinks, Links } from './cloth-links';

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
  /** Whether it keeps cloth of a limb out. */
  pushes: (limb: number) => boolean;
  /** Room taken by another garment worn underneath. */
  padding: number;
}

interface ClothSetup {
  /** Where each vertex starts. */
  positions: Float32Array;
  links: ClothLinks;
  /** 0 = free, 1 = sewn to the body, per vertex. */
  hold: Float32Array;
  limb: Uint8Array;
}

const TIME_STEP = 1 / 60;
/** Softer than real: a few hundred steps can't settle stiff fabric under its full weight. */
const GRAVITY = 3;
const ITERATIONS = 10;
const BEND_STIFFNESS = 0.22;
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

/** Position-based cloth, for draping a garment over a pose. It only has to look right once settled: it runs while the parts are built, never per frame. */
export class ClothSim {
  readonly positions: Float32Array;
  private readonly previous: Float32Array;
  private readonly velocities: Float32Array;

  constructor(private readonly setup: ClothSetup) {
    this.positions = setup.positions.slice();
    this.previous = setup.positions.slice();
    this.velocities = new Float32Array(setup.positions.length);
  }

  /** Moves the cloth with the skinned shape it is worn on; `anchors` is where that shape is now. */
  carry(anchors: Float32Array, previousAnchors: Float32Array): void {
    for (let i = 0; i < this.positions.length; i++) this.positions[i]! += anchors[i]! - previousAnchors[i]!;
  }

  step(anchors: Float32Array, colliders: readonly Collider[]): void {
    const { stretch, bend, body, firmness } = this.setup.links;
    const contacts = colliders.map((collider): Contact => ({ collider, near: this.nearTo(collider) }));
    this.predict();
    for (let i = 0; i < ITERATIONS; i++) {
      satisfy(this.positions, stretch, 1, COMPRESSION_STIFFNESS);
      satisfy(this.positions, bend, BEND_STIFFNESS, BEND_STIFFNESS);
      resistFolding(this.positions, body, firmness);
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
  private nearTo({ from, to, fromRadius, toRadius, padding, pushes }: Collider): Uint32Array {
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
      if (nx * nx + ny * ny + nz * nz < reach * reach && pushes(this.setup.limb[v]!)) near.push(v);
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
