import type { ComputeNode, Node } from 'three/webgpu';
import { Fn, Loop, cross, dot, float, length, max, min, mul, normalize, select, sqrt, vec2, vec3, vec4 } from 'three/tsl';
import type { Fours, Vectors, WholeFours, WholePairs } from './buffers';

/** Cloth takes this much squeezing before it creases, as a share of its length. */
const TAKES = 0.012;
/** Beyond this, creases only lie closer together. */
const MOST = 0.16;

/** The surface's vertices as `ClothSurface` has them. */
interface Surface {
  at: Vectors;
  /** Where each was on the flat garment, and how far out its thread runs for each metre of it. */
  flat: Fours;
  spans: WholeFours;
  corners: WholePairs;
}

/** So many of its vertices, and which one a pass is at. */
export interface Which {
  count: number;
  vertex: () => Node<'uint'>;
}

/**
 * Where the clothes are shorter than they were cut, they were pushed together, and the cloth that is too coarse to show it creases.
 * Writes how steep those creases are to `squeezed`, for cloth pushed together along each of four ways over its panel: round him,
 * down him, and along the two slants between those.
 */
export function findSqueeze({ at, flat, spans, corners }: Surface, squeezed: Vectors, { count, vertex }: Which): ComputeNode {
  return Fn(() => {
    const slot = vertex().toVar();
    const [here, cut, span] = [at.element(slot).xyz.toVar(), flat.element(slot).toVar(), spans.element(slot).toVar()];
    const thread = vec3(cut.w, sqrt(cut.w.mul(cut.w).oneMinus()).negate(), 0).toVar();
    // Squared lengths now of what was 1 round him and 1 down him, and what one has come to run along the other: x, z and y.
    const [stretch, area] = [vec3(0).toVar(), float(0).toVar()];
    Loop({ start: span.z, end: span.w, type: 'uint' }, ({ i }) => {
      const pair = corners.element(i).toVar();
      const cutTo = (corner: Node<'uint'>) => flat.element(corner).xyz.sub(cut.xyz).toVar();
      const hangsTo = (corner: Node<'uint'>) => at.element(corner).xyz.sub(here).toVar();
      const [was, now] = [[cutTo(pair.x), cutTo(pair.y)] as const, [hangsTo(pair.x), hangsTo(pair.y)] as const];
      const out = cross(was[0], was[1]).toVar();
      const twice = length(out).toVar();
      const round = normalize(cross(out, thread)).toVar();
      const down = cross(round, out.div(max(twice, 1e-12))).toVar();
      const onPanel = (side: Node<'vec3'>) => vec2(dot(side, round), dot(side, down)).toVar();
      const [p, q] = [onPanel(was[0]), onPanel(was[1])];
      const alongRound = now[0].mul(q.y).sub(now[1].mul(p.y)).toVar();
      const alongDown = now[1].mul(p.x).sub(now[0].mul(q.x)).toVar();
      const share = float(1).div(max(twice, 1e-9));
      stretch.addAssign(vec3(dot(alongRound, alongRound), dot(alongRound, alongDown), dot(alongDown, alongDown)).mul(share));
      area.addAssign(twice);
    });
    const { x: round, y: between, z: down } = stretch.div(max(area, 1e-9)).toVar();
    const uneven = vec2(round.sub(down).mul(0.5), between).toVar();
    const unevenness = max(length(uneven), 1e-6).toVar();
    const shortest = sqrt(max(round.add(down).mul(0.5).sub(unevenness), 0.01));
    // The slope of waves that take up so much length.
    const steep = sqrt(min(max(shortest.oneMinus().sub(TAKES), 0), MOST).mul(2)).mul(smooth(unevenness));
    const [across, slant] = [uneven.x.div(unevenness).negate(), uneven.y.div(unevenness).negate()];
    const ways = max(vec4(across, across.negate(), slant, slant.negate()), 0);
    squeezed.element(slot).assign(select(area.greaterThan(1e-8), mul(ways, steep), vec4(0)));
  })().compute(count);
}

/** Cloth shorter all round has no way to crease along. */
const smooth = (unevenness: Node<'float'>) => min(1, unevenness.mul(30));
