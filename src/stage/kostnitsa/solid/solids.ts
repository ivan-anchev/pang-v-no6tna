import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';
import { createRandom } from '../../../geometry/noise';

/** What a solid is made of. */
export interface Paint {
  colour: number;
  /** How grainy it is, from 0 for plaster to 1 for granite. */
  grain?: number;
  roughness?: number;
  /** How far rain has blackened it, from 0 to 1, or how far it has at a height. */
  stain?: number | ((height: number) => number);
  /** How much one piece differs from the next in lightness, as a share. */
  varied?: number;
  /** How far its edges are worn round, in metres. */
  worn?: number;
}

/** From where to where something runs, in metres. */
export type Span = readonly [from: number, to: number];

type Point = [number, number, number];

/** An edge is worn anew every so far, in metres, and that share of it is chipped off, about so deep. */
const CHIP = { apart: 0.09, share: 0.07, deep: 0.045 };

/** Collects blocks, slabs and walls into one mesh, as that is much quicker to draw than each by itself. */
export class Solids {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly places: number[] = [];
  private readonly surfaces: number[] = [];
  private readonly indices: number[] = [];
  private readonly random = createRandom(1959);

  /** A block that fills these spans of `frame`. */
  box(frame: Matrix4, x: Span, y: Span, z: Span, paint: Paint): this {
    const [low, high] = [[x[0], y[0], z[0]], [x[1], y[1], z[1]]] as const;
    const tone = this.tone(paint);
    const offset = this.random() * 7;
    const worn = Math.min(paint.worn ?? 0, ...[0, 1, 2].map((axis) => (high[axis]! - low[axis]!) / 2.5));
    const first = this.positions.length / 3;
    /** A corner as the face across `axis` has it: that far in from the edges it shares with the others. */
    const cornerOf = (corner: number, axis: number) => [0, 1, 2].map((i) => {
      const isHigh = (corner >> i) & 1;
      const inset = i === axis ? 0 : worn;
      return isHigh ? high[i]! - inset : low[i]! + inset;
    }) as Point;
    const outOf = (corner: number, axis: number) => [0, 1, 2].map((i) => (i === axis ? ((corner >> i) & 1) * 2 - 1 : 0)) as Point;
    // Three vertices to a corner, one for each face that meets there.
    for (let corner = 0; corner < 8; corner++) for (let axis = 0; axis < 3; axis++) {
      const at = cornerOf(corner, axis);
      this.vertex(frame, at, outOf(corner, axis), [(axis === 0 ? at[2] : at[0]) + offset, (axis === 1 ? at[2] : at[1]) + offset], tone, paint);
    }
    const v = (corner: number, axis: number) => first + corner * 3 + axis;
    for (let axis = 0; axis < 3; axis++) {
      const [a, b] = [1 << ((axis + 1) % 3), 1 << ((axis + 2) % 3)];
      const top = 1 << axis;
      this.quad(v(top, axis), v(top | a, axis), v(top | a | b, axis), v(top | b, axis));
      this.quad(v(0, axis), v(b, axis), v(a | b, axis), v(a, axis));
      if (worn === 0) continue;
      // The edges that run along this axis, between the two other faces. Their grain runs along them, or it would be drawn out from one face's to the other's.
      const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
        const corner = i * a + j * b;
        const edge = this.positions.length / 3;
        for (const [end, side] of [[corner, p], [corner | top, p], [corner | top, q], [corner, q]] as const) {
          const at = cornerOf(end, side);
          this.vertex(frame, at, outOf(end, side), [at[axis]! + offset, offset + (side === p ? 0 : worn * Math.SQRT2)], tone, paint);
        }
        this.quad(edge, edge + 1, edge + 2, edge + 3);
      }
    }
    if (worn > 0) for (let corner = 0; corner < 8; corner++) this.triangle(v(corner, 0), v(corner, 1), v(corner, 2));
    return this;
  }

  /** A block whose upper edge in front has been worn unevenly, and chipped here and there. Its other edges are out of sight. */
  chipped(frame: Matrix4, x: Span, y: Span, z: Span, paint: Paint): this {
    const tone = this.tone(paint);
    const offset = this.random() * 7;
    const worn = paint.worn ?? 0;
    const pieces = Math.ceil((x[1] - x[0]) / CHIP.apart);
    const edge = Array.from({ length: pieces + 1 }, (_, i) => {
      const isEnd = i === 0 || i === pieces;
      const isChip = !isEnd && this.random() < CHIP.share;
      return { at: x[0] + ((x[1] - x[0]) * i) / pieces, in: isChip ? CHIP.deep * (0.6 + this.random() * 0.6) : worn * (isEnd ? 1.5 : 0.6 + this.random() * 0.6) };
    });
    /** A strip along the block between two lines, which each say how high and how far out they run where the edge is worn that far in. */
    const strip = (from: (worn: number) => readonly [number, number], to: (worn: number) => readonly [number, number], out: readonly [Point, Point]) => {
      const first = this.positions.length / 3;
      for (const each of edge) for (const [i, line] of [from, to].entries()) {
        const [up, forward] = line(each.in);
        this.vertex(frame, [each.at, up, forward], out[i]!, [each.at + offset, up - forward + offset], tone, paint);
      }
      for (let i = 0; i < pieces; i++) this.quad(first + i * 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2);
    };
    const [up, forward]: [Point, Point] = [[0, 1, 0], [0, 0, 1]];
    strip(() => [y[1], z[0]], (worn) => [y[1], z[1] - worn], [up, up]);
    strip((worn) => [y[1], z[1] - worn], (worn) => [y[1] - worn * 0.8, z[1]], [up, forward]);
    strip((worn) => [y[1] - worn * 0.8, z[1]], () => [y[0], z[1]], [forward, forward]);
    for (const [at, way] of [[x[0], -1], [x[1], 1]] as const) {
      const first = this.positions.length / 3;
      for (const [up, forward] of [[y[0], z[0]], [y[1], z[0]], [y[1] - CHIP.deep, z[1]], [y[0], z[1]]] as const) this.vertex(frame, [at, up, forward], [way, 0, 0], [forward + offset, up + offset], tone, paint);
      this.quad(first, first + 1, first + 2, first + 3);
    }
    return this;
  }

  /** A wheel or a post: `sides` flat faces round z, from `inner` metres from its middle to `outer`. */
  ring(frame: Matrix4, [cx, cy]: readonly [number, number], [inner, outer]: Span, z: Span, paint: Paint, sides = 40): this {
    const tone = this.tone(paint);
    const face = (radii: Span, depths: Span, out: (cos: number, sin: number) => [number, number, number]) => {
      const first = this.positions.length / 3;
      for (let i = 0; i <= sides; i++) {
        const [cos, sin] = [Math.cos((i / sides) * 2 * Math.PI), Math.sin((i / sides) * 2 * Math.PI)];
        for (const end of [0, 1] as const) this.vertex(frame, [cx + cos * radii[end], cy + sin * radii[end], depths[end]], out(cos, sin), [i * 0.1, radii[end]], tone, paint);
      }
      for (let i = 0; i < sides; i++) this.quad(first + i * 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2);
    };
    face([inner, outer], [z[1], z[1]], () => [0, 0, 1]);
    face([outer, outer], [z[1], z[0]], (cos, sin) => [cos, sin, 0]);
    if (inner > 0) face([inner, inner], [z[0], z[1]], (cos, sin) => [-cos, -sin, 0]);
    return this;
  }

  /** Any mesh of triangles, each vertex with a way out of its own. */
  mesh(frame: Matrix4, points: readonly Vector3[], outs: readonly Vector3[], triangles: readonly number[], paint: Paint): this {
    const tone = this.tone(paint);
    const first = this.positions.length / 3;
    points.forEach((at, i) => this.vertex(frame, [at.x, at.y, at.z], [outs[i]!.x, outs[i]!.y, outs[i]!.z], [at.x + at.z, at.y], tone, paint));
    for (let i = 0; i < triangles.length; i += 3) this.triangle(first + triangles[i]!, first + triangles[i + 1]!, first + triangles[i + 2]!);
    return this;
  }

  toGeometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    const attribute = (name: string, from: number[], size: number) => geometry.setAttribute(name, new BufferAttribute(new Float32Array(from), size));
    attribute('position', this.positions, 3);
    attribute('normal', this.normals, 3);
    attribute('color', this.colours, 3);
    attribute('uv', this.places, 2);
    attribute('aSurface', this.surfaces, 3);
    geometry.setIndex(new BufferAttribute(new Uint32Array(this.indices), 1));
    return geometry;
  }

  private tone({ colour, varied = 0 }: Paint): Color {
    return new Color(colour).multiplyScalar(1 + (this.random() * 2 - 1) * varied);
  }

  private vertex(frame: Matrix4, at: readonly [number, number, number], out: readonly [number, number, number], place: readonly [number, number], tone: Color, { grain = 0, roughness = 0.9, stain = 0 }: Paint): void {
    const there = new Vector3(...at).applyMatrix4(frame);
    const facing = new Vector3(...out).transformDirection(frame);
    this.positions.push(there.x, there.y, there.z);
    this.normals.push(facing.x, facing.y, facing.z);
    this.colours.push(tone.r, tone.g, tone.b);
    this.places.push(...place);
    this.surfaces.push(grain, roughness, typeof stain === 'number' ? stain : stain(at[1]));
  }

  private quad(a: number, b: number, c: number, d: number): void {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  /** Turned so that it is seen from the side its corners face. */
  private triangle(a: number, b: number, c: number): void {
    const at = (list: number[], v: number) => new Vector3(list[v * 3], list[v * 3 + 1], list[v * 3 + 2]);
    const way = at(this.positions, b).sub(at(this.positions, a)).cross(at(this.positions, c).sub(at(this.positions, a)));
    const out = at(this.normals, a).add(at(this.normals, b)).add(at(this.normals, c));
    if (way.dot(out) < 0) this.indices.push(a, c, b);
    else this.indices.push(a, b, c);
  }
}
