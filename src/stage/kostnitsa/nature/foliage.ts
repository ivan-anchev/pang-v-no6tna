import { BufferAttribute, BufferGeometry, Color, DoubleSide, Vector3, type DirectionalLight } from 'three';
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, float, lights, positionLocal, sin, time, vec3, vec4, vertexColor } from 'three/tsl';
import { createRandom, fbm3 } from '../../../geometry/noise';
import { describe } from '../../../substance';

/** Collects leaves, blossom and boughs into one mesh. Each leaf stands for a cluster, and is lit by the round shape of its tree. */
export class Foliage {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  /** How far each corner sways, in metres. */
  private readonly sways: number[] = [];
  private readonly random = createRandom(7);

  /** A round mass of leaves, `size` metres from its middle each way, in lobes. `leaves` of them, each about `leaf` metres long. */
  crown(middle: Vector3, size: Vector3, leaves: number, leaf: number, colours: Shades, lobes = 0.32): this {
    for (let i = 0; i < leaves; i++) {
      const way = this.anyWay();
      const bulge = 1 + lobes * fbm3(way.x * 2.4 + middle.x, way.y * 2.4, way.z * 2.4 + middle.z, 3) * 2;
      const inside = 0.8 + 0.24 * Math.sqrt(this.random());
      const at = way.clone().multiply(size).multiplyScalar(bulge * inside).add(middle);
      // Deeper in and lower down there is less light, which nothing else works out for them.
      const open = Math.max(0, (inside - 0.8) / 0.24) * 0.45 + 0.3 + 0.25 * (way.y * 0.5 + 0.5) + 0.35 * Math.max(-0.4, Math.min(0.6, (bulge - 1) * 2));
      this.leaf(at, way, leaf * (0.7 + this.random() * 0.6), colours, open);
    }
    return this;
  }

  /** A fir or a spruce from `foot` up: tiers of drooping boughs. */
  conifer(foot: Vector3, high: number, wide: number, leaves: number, leaf: number, colours: Shades): this {
    for (let i = 0; i < leaves; i++) {
      const up = 1 - Math.sqrt(this.random());
      const tier = (up * 9) % 1;
      const turn = this.random() * 2 * Math.PI;
      const reach = wide * (1 - up) * (1.08 - tier * 0.42) * (0.72 + 0.28 * this.random()) * (1 + 0.12 * Math.sin(turn * 5 + Math.floor(up * 9)));
      const way = new Vector3(Math.cos(turn), 0.42, Math.sin(turn)).normalize();
      const at = new Vector3(Math.cos(turn) * reach, high * (0.05 + up * 0.95), Math.sin(turn) * reach).add(foot);
      this.leaf(at, way, leaf * (0.7 + this.random() * 0.6) * (1 - up * 0.4), colours, 0.35 + (1 - tier) * 0.6);
    }
    return this;
  }

  /** A tuft of `blades` of grass, up to `high` metres. */
  tuft(foot: Vector3, blades: number, high: number, { dark, light }: Shades): this {
    for (let i = 0; i < blades; i++) {
      const at = foot.clone().add(new Vector3((this.random() - 0.5) * high * 1.6, 0, (this.random() - 0.5) * 0.015));
      const lean = this.anyWay().multiplyScalar(high * 0.4).setY(high * (0.45 + this.random() * 0.55));
      const half = new Vector3(0.005, 0, 0.002);
      const colour = new Color(dark).lerp(new Color(light), this.random());
      this.triangle([at.clone().sub(half), at.clone().add(half), at.clone().add(lean)], new Vector3(0, 0.8, 0.6), colour, 0.002);
    }
    return this;
  }

  /** The upright candles of a chestnut in blossom, all over a crown of that size, but none lower than `lowest`: -1 for its foot, 1 for its top. */
  candles(middle: Vector3, size: Vector3, many: number, high: number, colour: number, lowest: number, lobes = 0.32): this {
    const white = new Color(colour);
    for (let i = 0; i < many; i++) {
      const way = this.anyWay();
      if (way.y < lowest) continue;
      const bulge = 1 + lobes * fbm3(way.x * 2.4 + middle.x, way.y * 2.4, way.z * 2.4 + middle.z, 3) * 2;
      const at = way.clone().multiply(size).multiplyScalar(bulge * 1.03).add(middle);
      const tall = high * (0.75 + this.random() * 0.5);
      const half = tall * 0.2;
      const top = at.clone().add(new Vector3(0, tall, 0));
      const round = [0, 1, 2, 3].map((side) => at.clone().add(new Vector3(Math.cos((side * Math.PI) / 2) * half, 0, Math.sin((side * Math.PI) / 2) * half)));
      round.forEach((corner, side) => {
        const next = round[(side + 1) % 4]!;
        const out = corner.clone().add(next).multiplyScalar(0.5).sub(at).normalize().add(way).normalize();
        this.triangle([corner, top, next], out, white.clone().multiplyScalar(0.85 + this.random() * 0.2), 0.02);
      });
    }
    return this;
  }

  toGeometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    for (const [name, from, size] of [['position', this.positions, 3], ['normal', this.normals, 3], ['color', this.colours, 3], ['aSway', this.sways, 1]] as const)
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(from), size));
    return geometry;
  }

  /** Five points round a middle, folded a little, facing about `way`. */
  private leaf(at: Vector3, way: Vector3, long: number, { dark, light }: Shades, open: number): void {
    const facing = way.clone().add(this.anyWay().multiplyScalar(0.75)).normalize();
    const side = new Vector3(0, 1, 0).cross(facing).normalize();
    const up = facing.clone().cross(side);
    const turn = this.random() * 6.3;
    const colour = new Color(dark).lerp(new Color(light), Math.max(0, Math.min(1, open + (this.random() - 0.5) * 0.14)));
    const corner = (k: number) => {
      const angle = turn + (k / 5) * 2 * Math.PI;
      const far = long * 0.5 * (k % 2 === 0 ? 1.15 : 0.8);
      return at.clone().addScaledVector(side, Math.cos(angle) * far).addScaledVector(up, Math.sin(angle) * far).addScaledVector(facing, -0.14 * far);
    };
    const corners = [0, 1, 2, 3, 4].map(corner);
    const out = way.clone().multiplyScalar(3.5).add(facing).normalize();
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [0, 3, 4]] as const) this.triangle([corners[a]!, corners[b]!, corners[c]!], out, colour, 0.03 * long + 0.012);
  }

  private triangle(corners: readonly Vector3[], out: Vector3, colour: Color, sway: number): void {
    for (const { x, y, z } of corners) {
      this.positions.push(x, y, z);
      this.normals.push(out.x, out.y, out.z);
      this.colours.push(colour.r, colour.g, colour.b);
      this.sways.push(sway);
    }
  }

  private anyWay(): Vector3 {
    const y = this.random() * 2 - 1;
    const turn = this.random() * 2 * Math.PI;
    const flat = Math.sqrt(1 - y * y);
    return new Vector3(Math.cos(turn) * flat, y, Math.sin(turn) * flat);
  }
}

export interface Shades {
  dark: number;
  light: number;
}

/** Leaves that stir in a light wind. */
export function createLeaves(sun: DirectionalLight): MeshStandardNodeMaterial {
  const leaves = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.75, side: DoubleSide });
  const colour = vertexColor().rgb as Node<'vec3'>;
  const phase = positionLocal.x.mul(0.9).add(positionLocal.z.mul(0.7)).add(positionLocal.y.mul(1.3));
  const wind = sin(time.mul(1.7).add(phase)).add(sin(time.mul(2.9).add(phase.mul(2.3))).mul(0.5));
  Object.assign(leaves, {
    colorNode: vec4(colour, 1), lightsNode: lights([sun]),
    positionNode: positionLocal.add(vec3(1, 0.35, 0.6).mul(wind).mul(attribute<'float'>('aSway', 'float')).mul(float(1))),
  });
  return describe(leaves, { kind: 'scenery', colour });
}
