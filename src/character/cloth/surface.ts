import type { ComputeNode, Node, StorageBufferNode } from 'three/webgpu';
import { Fn, If, Loop, cross, dot, float, instanceIndex, length, max, mix, normalize, select, uint, uniform, vec3, vec4 } from 'three/tsl';
import type { ClothMemory, Vectors, WholeFours, WholePairs } from './buffers';
import { OUT_FROM, type SurfaceLayout } from './layout';
import type { ClothMotion } from './motion';

/** The fine surface that is seen, worked out from the coarse cloth: smooth, shaded by its folds, with its edges turned in and everything sewn on. */
export class ClothSurface {
  /** Where each vertex is, and where it was in the last frame. */
  readonly at: Vectors;
  readonly before: Vectors;
  /** Which way each vertex faces, and how deep in a fold it lies, in metres. */
  readonly facing: Vectors;
  /** How far its small folds are smoothed away, and the passes that show it with them and without. */
  private readonly calmed = uniform(0);
  private readonly asItHangs: ComputeNode[];
  private readonly withoutRipples: ComputeNode[];

  constructor(cloth: ClothMotion, clothCount: number, private readonly layout: SurfaceLayout, memory: ClothMemory) {
    [this.at, this.before, this.facing] = [memory.vectors(layout.count), memory.vectors(layout.count), memory.vectors(layout.count)];
    const [soft, softer, softSurface] = [memory.vectors(clothCount), memory.vectors(clothCount), memory.vectors(layout.count)];
    const [spans, corners, off] = [memory.wholeFours(layout.spans), memory.wholePairs(layout.corners), memory.wholeFours(layout.off)];
    const blends = memory.pairs(layout.blends);
    const finish = [this.face(softSurface, spans, corners), this.standOff(off), this.faceSewnOn(off, spans, corners)];
    const shownFrom = (source: Vectors) => [
      soften(cloth, source, soft, clothCount), soften(cloth, soft, softer, clothCount), soften(cloth, softer, soft, clothCount),
      this.blend(source, soft, softSurface, spans, blends), ...finish,
    ];
    this.asItHangs = shownFrom(cloth.at);
    const [ironed, half] = [memory.vectors(clothCount), memory.vectors(clothCount)];
    const start = drawTogether(cloth, cloth.at, half, clothCount, this.calmed.mul(IRONED.in));
    const strokes = Array.from({ length: IRONED.strokes }, () => [
      drawTogether(cloth, half, ironed, clothCount, this.calmed.mul(IRONED.out)), drawTogether(cloth, ironed, half, clothCount, this.calmed.mul(IRONED.in)),
    ]);
    this.withoutRipples = [start, ...strokes.flat(), ...shownFrom(half)];
  }

  /** Run these in order once the cloth has moved. */
  get passes(): ComputeNode[] {
    return this.calmed.value > 0 ? this.withoutRipples : this.asItHangs;
  }

  /** Says how far to smooth its small folds away, from 0 to 1. */
  calm(share: number): void {
    this.calmed.value = share;
  }

  /** Blends the cloth into a finer mesh, and the same cloth without its folds into another. */
  private blend(cloth: Vectors, soft: Vectors, softSurface: Vectors, spans: WholeFours, terms: StorageBufferNode<'vec2'>): ComputeNode {
    return Fn(() => {
      const span = spans.element(instanceIndex);
      const [place, softPlace] = [vec3(0).toVar(), vec3(0).toVar()];
      Loop({ start: span.x, end: span.y, type: 'uint' }, ({ i }) => {
        const term = terms.element(i).toVar();
        const from = uint(term.x).toVar();
        place.addAssign(cloth.element(from).xyz.mul(term.y));
        softPlace.addAssign(soft.element(from).xyz.mul(term.y));
      });
      this.before.element(instanceIndex).assign(this.at.element(instanceIndex));
      this.at.element(instanceIndex).assign(vec4(place, 1));
      softSurface.element(instanceIndex).assign(vec4(softPlace, 1));
    })().compute(this.layout.count);
  }

  /** Averages the triangles round each vertex. How far it lies below the cloth without folds says how deep in one it is. */
  private face(softSurface: Vectors, spans: WholeFours, corners: WholePairs): ComputeNode {
    return Fn(() => {
      const place = this.at.element(instanceIndex).xyz.toVar();
      const normal = this.normalAt(place, spans.element(instanceIndex), corners);
      this.facing.element(instanceIndex).assign(vec4(normal, dot(softSurface.element(instanceIndex).xyz.sub(place), normal)));
    })().compute(this.layout.count);
  }

  private normalAt(place: Node<'vec3'>, span: Node<'uvec4'>, corners: WholePairs): Node<'vec3'> {
    const outwards = vec3(0).toVar();
    Loop({ start: span.z, end: span.w, type: 'uint' }, ({ i }) => {
      const pair = corners.element(i).toVar();
      outwards.addAssign(cross(this.at.element(pair.x).xyz.sub(place), this.at.element(pair.y).xyz.sub(place)));
    });
    return outwards.div(max(length(outwards), 1e-12)).toVar();
  }

  /** Moves whatever stands off the cloth, which the blend left lying on it, to in front of it or behind. */
  private standOff(off: WholeFours): ComputeNode {
    return Fn(() => {
      const { x: vertex, y: nearest, z: above, w: micrometres } = off.element(instanceIndex).toVar();
      const shared = this.facing.element(nearest).toVar();
      const onRim = above.lessThan(uint(this.layout.count));
      const outOfEdge = this.at.element(nearest).xyz.sub(this.at.element(select(onRim, above, nearest)).xyz);
      const out = float(micrometres).sub(OUT_FROM).mul(1e-6);
      this.at.element(vertex).assign(vec4(this.at.element(vertex).xyz.add(shared.xyz.mul(out)), 1));
      this.facing.element(vertex).assign(vec4(select(onRim, normalize(outOfEdge.add(vec3(0, -1e-7, 0))), shared.xyz.negate()), shared.w));
    })().compute(this.layout.off.length / 4);
  }

  /** What is sewn on has a shape of its own, so it is only known which way it faces once it stands off the cloth. */
  private faceSewnOn(off: WholeFours, spans: WholeFours, corners: WholePairs): ComputeNode {
    return Fn(() => {
      const vertex = off.element(instanceIndex).x;
      const span = spans.element(vertex).toVar();
      If(span.w.greaterThan(span.z), () => {
        const normal = this.normalAt(this.at.element(vertex).xyz.toVar(), span, corners);
        this.facing.element(vertex).assign(vec4(normal, this.facing.element(vertex).w));
      });
    })().compute(this.layout.off.length / 4);
  }
}

/** Smooths ripples away without shrinking the garment: every stroke draws each vertex in towards its neighbours, then a little further out again. */
const IRONED = { strokes: 9, in: 0.62, out: -0.64 };

/** Moves every vertex that share of the way to the middle of its neighbours. */
function drawTogether({ spans, links }: ClothMotion, source: Vectors, result: Vectors, count: number, share: Node<'float'>): ComputeNode {
  return Fn(() => {
    const span = spans.element(instanceIndex);
    const sum = vec3(0).toVar();
    Loop({ start: span.x, end: span.y, type: 'uint' }, ({ i }) => {
      sum.addAssign(source.element(uint(links.element(i).x)).xyz);
    });
    const here = source.element(instanceIndex).xyz;
    result.element(instanceIndex).assign(vec4(mix(here, sum.div(float(span.y.sub(span.x))), share), 1));
  })().compute(count);
}

/** Moves every vertex to the middle of those it shares a thread with. */
const soften = (cloth: ClothMotion, source: Vectors, result: Vectors, count: number): ComputeNode => drawTogether(cloth, source, result, count, float(1));
