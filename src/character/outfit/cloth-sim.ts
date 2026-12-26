import { clamp, smoothstep } from '../../geometry/sdf';
import { vertexNormals } from '../../geometry/topology';
import type { PosedSkin } from './bare-skin';
import type { ClothLinks, Links } from './cloth-links';
import { keepOffFloor } from './contact';

/** A tapered capsule the cloth must stay outside of. */
export interface Collider {
  from: Float64Array;
  to: Float64Array;
  fromRadius: number;
  toRadius: number;
  /** Which limb each of its ends is on; cloth of any other keeps extra clearance for that limb's own sleeve. */
  limbs: readonly [number, number];
  /** Whether it keeps cloth of a limb out. */
  pushes: (limb: number) => boolean;
  /** Room taken by another garment worn underneath. */
  padding: number;
}

interface ClothSetup {
  /** Where each vertex starts. */
  positions: Float32Array;
  indices: Uint32Array;
  links: ClothLinks;
  /** 0 = free, 1 = sewn to the body, per vertex. */
  hold: Float32Array;
  limb: Uint8Array;
  /** How far cloth gets from where the body carries it, in metres. */
  strays: number;
}

/** How cloth lay and moved at a moment, to go on from later. */
export interface ClothState {
  positions: Float32Array;
  velocities: Float32Array;
  metInOrder: ReadonlyMap<number, boolean>;
}

const TIME_STEP = 1 / 60;
/**
 * Each step is cut into this many, and every link is satisfied once in each. Threads settle at their own length that way, and
 * the cloth hangs with its full weight. Over one long step the same work leaves it stretchy, and round like something blown up.
 */
const SUBSTEPS = 14;
const SUBSTEP = TIME_STEP / SUBSTEPS;
const GRAVITY = 9.81;
const BEND_STIFFNESS = 0.05;
const COMPRESSION_STIFFNESS = 0.9;
/** How much of its speed cloth keeps from one step to the next. */
const VELOCITY_KEPT = 0.9;
const VELOCITY_KEPT_PER_SUBSTEP = VELOCITY_KEPT ** (1 / SUBSTEPS);
/** The share of its way along his body that cloth pressed against it is held back, each substep. */
const FRICTION = 0.03;
const CLEARANCE = 0.005;
const OTHER_LIMB_CLEARANCE = 0.014;
/** Cloth worn on his trunk that comes this near the floor, in metres, is under him, and his weight keeps it from sliding: from none of it to all. */
const LAIN_ON = { from: 0.05, wholly: 0.02 };
/** How firmly, as `hold`. */
const WEIGHT = 0.5;
/** Further than cloth ever moves against the body in one step, clearances included, in metres. */
const STEP_REACH = 0.06;

/** Cloth further inside him than this, in metres, is on its way out on some other side of him, which his round shapes see to. */
const THROUGH_SKIN = 0.03;

/** A collider with the vertices worth testing against it during one step. */
interface Contact {
  collider: Collider;
  near: Uint32Array;
}

/** Cloth keeps this far from other cloth it isn't next to, in metres: over half way across a triangle, so that nothing slips through one. */
const CLOTH_THICKNESS = 0.0105;
/** Pairs are looked for this far apart once a step, and kept apart all through it. */
const PAIR_REACH = 0.022;
/** Two sides of a fold face each other where the cosine between them is less than this. */
const FACING = -0.2;
/** Which side is in front is only clear from vertices that meet about head on: from the cosine of how far off that they are. */
const HEAD_ON = 0.85;
/** Vertices further apart than this along two facing sides are past each other's triangles, in metres. */
const PAST = 0.012;
/** Cloth that was cut this close together is next to each other, and may lie as it likes, in metres. */
const NEXT_TO = 0.036;

/** Two vertices that have come close. Where they are on two sides that face each other, `across` points from the first side to the second, and has no length anywhere else. */
interface Meetings {
  pairs: Uint32Array;
  across: Float32Array;
}

/** Position-based cloth, for draping a garment over a pose. It only has to look right once settled: it runs while the parts are built, never per frame. */
export class ClothSim {
  readonly positions: Float32Array;
  private readonly previous: Float32Array;
  private readonly velocities: Float32Array;
  /** Which way round the vertices of each facing pair were when they met. Cloth that has slipped through itself is put back by it. */
  private metInOrder: ReadonlyMap<number, boolean> = new Map();

  constructor(private readonly setup: ClothSetup) {
    this.positions = setup.positions.slice();
    this.previous = setup.positions.slice();
    this.velocities = new Float32Array(setup.positions.length);
  }

  get state(): ClothState {
    return { positions: this.positions.slice(), velocities: this.velocities.slice(), metInOrder: this.metInOrder };
  }

  set state({ positions, velocities, metInOrder }: ClothState) {
    this.positions.set(positions);
    this.velocities.set(velocities);
    this.metInOrder = metInOrder;
  }

  /** Moves the cloth with the skinned shape it is worn on; `anchors` is where that shape is now. */
  carry(anchors: Float32Array, previousAnchors: Float32Array): void {
    for (let i = 0; i < this.positions.length; i++) this.positions[i]! += anchors[i]! - previousAnchors[i]!;
  }

  /** Goes on by one step, outside his body: `colliders`, and his `skin` where that is known better than they say. */
  step(anchors: Float32Array, colliders: readonly Collider[], skin?: PosedSkin): void {
    const { stretch, bend, body, firmness } = this.setup.links;
    const contacts = colliders.map((collider): Contact => ({ collider, near: this.nearTo(collider) }));
    const under = skin && this.skinUnder(skin);
    const meetings = this.meeting();
    const hold = this.heldNow(anchors);
    for (let i = 0; i < SUBSTEPS; i++) {
      this.predict();
      satisfy(this.positions, stretch, 1, COMPRESSION_STIFFNESS);
      satisfy(this.positions, bend, BEND_STIFFNESS, BEND_STIFFNESS);
      resistFolding(this.positions, body, firmness);
      keepApart(this.positions, meetings);
      this.holdTo(anchors, hold);
      this.keepOn(anchors);
      this.collide(contacts, anchors);
      if (skin && under) this.keepOffSkin(skin, under);
      this.updateVelocities();
    }
  }

  private predict(): void {
    const { positions, previous, velocities } = this;
    previous.set(positions);
    for (let i = 0; i < positions.length; i++) positions[i]! += velocities[i]! * SUBSTEP;
    for (let i = 1; i < positions.length; i += 3) positions[i]! -= GRAVITY * SUBSTEP * SUBSTEP;
  }

  /** How firmly each vertex is kept where it is worn: by its seams, and by him where he lies on it. */
  private heldNow(anchors: Float32Array): Float32Array {
    const { hold, limb } = this.setup;
    return hold.map((sewn, v) => (limb[v] === 0 ? Math.max(sewn, WEIGHT * smoothstep(LAIN_ON.from, LAIN_ON.wholly, anchors[v * 3 + 1]!)) : sewn));
  }

  private holdTo(anchors: Float32Array, hold: Float32Array): void {
    const { positions } = this;
    for (let v = 0; v < hold.length; v++) {
      if (hold[v] === 0) continue;
      for (let i = v * 3; i < v * 3 + 3; i++) positions[i]! += (anchors[i]! - positions[i]!) * hold[v]!;
    }
  }

  /** Threads don't stretch, so a shirt hitched up by a raised arm would go on over the shoulder. */
  private keepOn(anchors: Float32Array): void {
    const { positions, setup: { strays } } = this;
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = [positions[i]! - anchors[i]!, positions[i + 1]! - anchors[i + 1]!, positions[i + 2]! - anchors[i + 2]!];
      const strayed = Math.hypot(x, y, z);
      if (strayed <= strays) continue;
      positions[i] = anchors[i]! + (x * strays) / strayed;
      positions[i + 1] = anchors[i + 1]! + (y * strays) / strayed;
      positions[i + 2] = anchors[i + 2]! + (z * strays) / strayed;
    }
  }

  /** Pairs of vertices from different places on the garment that have come close to each other. */
  private meeting(): Meetings {
    const { positions, setup: { positions: cut } } = this;
    const cells = new Map<number, number[]>();
    const cell = (at: number) => Math.floor(at / PAIR_REACH) + 512;
    const key = (x: number, y: number, z: number) => (x * 1024 + y) * 1024 + z;
    const pairs: number[] = [];
    for (let v = 0, i = 0; i < positions.length; v++, i += 3) {
      const cx = cell(positions[i]!), cy = cell(positions[i + 1]!), cz = cell(positions[i + 2]!);
      for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++)
        for (const other of cells.get(key(x, y, z)) ?? [])
          if (distance(positions, v, other) < PAIR_REACH && distance(cut, v, other) > NEXT_TO) pairs.push(v, other);
      const own = key(cx, cy, cz);
      const here = cells.get(own);
      if (here) here.push(v);
      else cells.set(own, [v]);
    }
    return { pairs: Uint32Array.from(pairs), across: this.acrossFolds(pairs) };
  }

  private acrossFolds(pairs: readonly number[]): Float32Array {
    const { positions } = this;
    const normals = vertexNormals(positions, this.setup.indices);
    const across = new Float32Array((pairs.length / 2) * 3);
    const met = new Map<number, boolean>();
    for (let i = 0; i < pairs.length; i += 2) {
      const a = pairs[i]!, b = pairs[i + 1]!;
      if (dot(normals, a, normals, b) > FACING) continue;
      const between = [0, 1, 2].map((axis) => normals[a * 3 + axis]! - normals[b * 3 + axis]!);
      const length = Math.hypot(...between);
      const ahead = between.reduce((sum, value, axis) => sum + value * (positions[b * 3 + axis]! - positions[a * 3 + axis]!), 0) / length;
      const key = a * (positions.length / 3) + b;
      const known = this.metInOrder.get(key);
      if (known === undefined && Math.abs(ahead) < HEAD_ON * distance(positions, a, b)) continue;
      const inOrder = known ?? ahead > 0;
      met.set(key, inOrder);
      between.forEach((value, axis) => (across[(i / 2) * 3 + axis] = (value / length) * (inOrder ? 1 : -1)));
    }
    this.metInOrder = met;
    return across;
  }

  private collide(contacts: readonly Contact[], anchors: Float32Array): void {
    for (const contact of contacts) {
      this.keepOnItsSide(contact, anchors);
      this.pushOutOf(contact);
    }
    keepOffFloor(this.positions);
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

  /**
   * Brings cloth back that is on the far side of its own limb from where it is worn. Squeezed between his belly and a thigh
   * folded up against it, the front of his trousers would be pressed through the thigh and come out behind.
   */
  private keepOnItsSide({ collider: c, near }: Contact, anchors: Float32Array): void {
    const own = c.limbs[0];
    if (own === 0) return;
    const { positions, setup: { limb } } = this;
    const across = acrossFrom(c);
    for (const v of near) {
      if (limb[v] !== own) continue;
      const here = across(positions, v), worn = across(anchors, v);
      const along = here.x * worn.x + here.y * worn.y + here.z * worn.z;
      if (along >= 0) continue;
      // Only as far as the middle of the limb: from there it is pushed out the right way.
      const back = 1e-3 - along / worn.length;
      positions[v * 3]! += (worn.x / worn.length) * back;
      positions[v * 3 + 1]! += (worn.y / worn.length) * back;
      positions[v * 3 + 2]! += (worn.z / worn.length) * back;
    }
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
      const clearance = c.limbs.includes(setup.limb[v]!) ? CLEARANCE : OTHER_LIMB_CLEARANCE;
      const radius = c.fromRadius + (c.toRadius - c.fromRadius) * t + clearance + c.padding;
      const distanceSquared = nx * nx + ny * ny + nz * nz;
      if (distanceSquared >= radius * radius || distanceSquared === 0) continue;
      const push = radius / Math.sqrt(distanceSquared) - 1;
      for (let axis = 0; axis < 3; axis++) {
        const normal = axis === 0 ? nx : axis === 1 ? ny : nz;
        const pushed = positions[i + axis]! + normal * push;
        positions[i + axis] = pushed - (pushed - previous[i + axis]!) * FRICTION;
      }
    }
  }

  /** For each vertex, the nearest place on his skin, or -1. */
  private skinUnder({ nearest }: PosedSkin): Int32Array {
    const { positions } = this;
    return Int32Array.from({ length: positions.length / 3 }, (_, v) => nearest(positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!) ?? -1);
  }

  private keepOffSkin({ points, normals }: PosedSkin, under: Int32Array): void {
    const { positions, previous } = this;
    under.forEach((at, v) => {
      if (at < 0) return;
      let off = -CLEARANCE;
      for (let axis = 0; axis < 3; axis++) off += (positions[v * 3 + axis]! - points[at * 3 + axis]!) * normals[at * 3 + axis]!;
      if (off >= 0 || off < -THROUGH_SKIN) return;
      for (let i = v * 3, n = at * 3; i < v * 3 + 3; i++, n++) {
        const pushed = positions[i]! - normals[n]! * off;
        positions[i] = pushed - (pushed - previous[i]!) * FRICTION;
      }
    });
  }

  private updateVelocities(): void {
    const { positions, previous, velocities } = this;
    for (let i = 0; i < positions.length; i++)
      velocities[i] = ((positions[i]! - previous[i]!) / SUBSTEP) * VELOCITY_KEPT_PER_SUBSTEP;
  }
}

/** Finds how far from the axis of a limb a vertex is, and which way. */
function acrossFrom({ from, to }: Collider) {
  const [ax, ay, az] = [from[0]!, from[1]!, from[2]!];
  const [dx, dy, dz] = [to[0]! - ax, to[1]! - ay, to[2]! - az];
  const lengthSquared = dx * dx + dy * dy + dz * dz;
  return (positions: Float32Array, v: number) => {
    const [px, py, pz] = [positions[v * 3]! - ax, positions[v * 3 + 1]! - ay, positions[v * 3 + 2]! - az];
    const t = clamp((px * dx + py * dy + pz * dz) / lengthSquared, 0, 1);
    const [x, y, z] = [px - dx * t, py - dy * t, pz - dz * t];
    return { x, y, z, length: Math.hypot(x, y, z) };
  };
}

function distance(positions: Float32Array, a: number, b: number): number {
  return Math.hypot(positions[a * 3]! - positions[b * 3]!, positions[a * 3 + 1]! - positions[b * 3 + 1]!, positions[a * 3 + 2]! - positions[b * 3 + 2]!);
}

function dot(p: Float32Array, a: number, q: Float32Array, b: number): number {
  return p[a * 3]! * q[b * 3]! + p[a * 3 + 1]! * q[b * 3 + 1]! + p[a * 3 + 2]! * q[b * 3 + 2]!;
}

function keepApart(positions: Float32Array, { pairs, across }: Meetings): void {
  for (let i = 0, d = 0; i < pairs.length; i += 2, d += 3) {
    const a = pairs[i]! * 3, b = pairs[i + 1]! * 3;
    const x = positions[b]! - positions[a]!, y = positions[b + 1]! - positions[a + 1]!, z = positions[b + 2]! - positions[a + 2]!;
    let [nx, ny, nz] = [across[d]!, across[d + 1]!, across[d + 2]!];
    let apart = Math.hypot(x, y, z) || 1e-6;
    if (nx === 0 && ny === 0 && nz === 0) [nx, ny, nz] = [x / apart, y / apart, z / apart];
    else {
      const along = x * nx + y * ny + z * nz;
      if (apart * apart - along * along > PAST * PAST) continue;
      apart = along;
    }
    if (apart >= CLOTH_THICKNESS) continue;
    const move = (CLOTH_THICKNESS - apart) / 2;
    positions[a]! -= nx * move;
    positions[a + 1]! -= ny * move;
    positions[a + 2]! -= nz * move;
    positions[b]! += nx * move;
    positions[b + 1]! += ny * move;
    positions[b + 2]! += nz * move;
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
