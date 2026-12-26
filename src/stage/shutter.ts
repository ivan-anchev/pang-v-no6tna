import type { Node, TextureNode } from 'three/webgpu';
import { Fn, If, Loop, deltaTime, dot, float, interleavedGradientNoise, ivec2, max, min, mix, rtt, screenCoordinate, smoothstep, textureSize, uv, vec2, vec4 } from 'three/tsl';
import { undeveloped } from './film';

/** How long the shutter is open in seconds, at most as a share of the time between two pictures, and how much less light it lets in at either end of that than in the middle: it opens and closes gently, so that what moves keeps its shape. */
const SHUTTER = { open: 1 / 200, most: 0.5, ends: 0.75 };
/** What moves less than this many pixels while it is open is as good as still, and nothing smears further than the second either way. */
const STILL = 0.6;
const FURTHEST = 14;
/** The picture is cut into tiles as wide as anything smears, and each knows the fastest thing in it. Every so many pixels of it are looked at. */
const TILE = { wide: 16, every: 2 };
/** While the shutter is open it is looked at in moments. How far something goes from one to the next at most, in pixels, and how many there are at least. */
const MOMENTS = { apart: 4 / 3, fewest: 5 };
/** How far round a pixel something nearer lends it its movement, in pixels. Loose hair is see-through, so how it moves is known only from the head next to it. */
const BESIDE = 3.5;
/** From how much further off, as a share of the distance, something counts as behind. */
const BEHIND = { from: 0.03, surely: 0.1 };

const EIGHT = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;

/**
 * Smears what moves while the shutter is open, fists and feet above all. For every moment of that, each pixel asks what was in front of it then.
 * Light itself is not what it adds up: as light, half of a tanned arm and half of the sky is violet, and the sky drowns dark hair that covers it for just as long. It adds up colours as they look.
 * `still` is what the lens lets in as `developedToGoBack` has it, and what comes out is light. `movement` says how far everything has gone since the picture before, and `awayAt` how far off things are at a spot of the picture.
 */
export function smear(still: TextureNode<'vec4'>, movement: TextureNode<'vec4'>, awayAt: (at: Node<'vec2'>) => Node<'float'>): Node<'vec4'> {
  const size = vec2(textureSize(movement, 0));
  // Slow pictures lie further apart, but none is exposed for longer.
  const open = min(float(SHUTTER.open).div(deltaTime.max(1e-3)), SHUTTER.most);
  /** How far whatever is there goes from the middle of that to the end, in pixels. */
  const pathAt = (at: Node<'vec2'>): Node<'vec2'> => movement.sample(at).xy.mul(vec2(0.5, -0.5)).mul(open).mul(size).mul(0.5);
  const fastest = fastestAround(pathAt, size);
  return Fn(() => {
    const colour = still.sample(uv()).toVar();
    // Which tile's answer it takes wavers a little, or the edges between them would show.
    const noise = interleavedGradientNoise(screenCoordinate.xy).toVar();
    const path = fastest.sample(uv().add(noise.sub(0.5).mul(TILE.wide / 2).div(size))).xy.toVar();
    const reach = path.length().toVar();
    If(reach.greaterThan(STILL), () => {
      const way = path.div(reach).toVar();
      const long = min(reach, FURTHEST).toVar();
      const moments = long.mul(2 / MOMENTS.apart).ceil().max(MOMENTS.fewest).toVar();
      const { own, away } = nearestBeside(pathAt, awayAt, size);
      const along = (each: Node<'vec2'>) => dot(each, way).abs();
      const itself = along(own).toVar();
      const total = vec4(0).toVar();
      const light = float(0).toVar();
      Loop(moments.toInt(), ({ i }: { i: Node<'int'> }) => {
        const apart = float(i).add(noise).div(moments).mul(2).sub(1).mul(long).toVar();
        const at = uv().add(way.mul(apart).div(size)).toVar();
        /** Whether something that goes that far gets from there to here. */
        const gets = (far: Node<'float'>) => smoothstep(-1, 1, far.sub(apart.abs()));
        const further = awayAt(at).sub(away).div(away).toVar();
        const isBehind = smoothstep(BEHIND.from, BEHIND.surely, further);
        const isInFront = smoothstep(BEHIND.from, BEHIND.surely, further.negate());
        // It passes in front of this pixel, or this one's own thing has gone on and leaves what is behind it to be seen.
        const passes = max(gets(along(pathAt(at))).mul(isBehind.oneMinus()), gets(itself).mul(isInFront.oneMinus()));
        const lets = apart.abs().div(long).mul(SHUTTER.ends).oneMinus().toVar();
        total.addAssign(mix(colour, still.sample(at), passes).mul(lets));
        light.addAssign(lets);
      });
      colour.assign(total.div(light));
    });
    return undeveloped(colour);
  })();
}

/** How whatever moves the furthest in each tile or next to it moves. */
function fastestAround(pathAt: (at: Node<'vec2'>) => Node<'vec2'>, size: Node<'vec2'>): TextureNode<'vec4'> {
  const further = (one: Node<'vec2'>, other: Node<'vec2'>) => dot(other, other).greaterThan(dot(one, one)).select(other, one);
  const inTile = rtt(Fn(() => {
    const corner = uv().mul(size).sub(TILE.wide / 2).toVar();
    const most = vec2(0).toVar();
    const looks = TILE.wide / TILE.every;
    Loop(looks * looks, ({ i }: { i: Node<'int'> }) => {
      const spot = vec2(float(i.mod(looks)), float(i.div(looks))).add(0.5).mul(TILE.every);
      most.assign(further(most, pathAt(corner.add(spot).div(size))));
    });
    return vec4(most, 0, 1);
  })(), null, null, { resolutionScale: 1 / TILE.wide });
  return rtt(Fn(() => {
    const tiles = vec2(textureSize(inTile, 0));
    const here = uv().mul(tiles).floor();
    const tile = (at: Node<'vec2'>): Node<'vec2'> => inTile.load(ivec2(at.clamp(vec2(0), tiles.sub(1)))).xy;
    const most = tile(here).toVar();
    for (const [x, y] of EIGHT) most.assign(further(most, tile(here.add(vec2(x, y)))));
    return vec4(most, 0, 1);
  })(), null, null, { resolutionScale: 1 / TILE.wide });
}

/** How the nearest thing at a pixel or right next to it moves, and how far off it is. */
function nearestBeside(pathAt: (at: Node<'vec2'>) => Node<'vec2'>, awayAt: (at: Node<'vec2'>) => Node<'float'>, size: Node<'vec2'>) {
  const away = awayAt(uv()).toVar();
  const where = uv().toVar();
  for (const [x, y] of EIGHT) {
    const at = uv().add(vec2(x, y).mul(BESIDE).div(size)).toVar();
    const there = awayAt(at).toVar();
    If(there.lessThan(away), () => {
      away.assign(there);
      where.assign(at);
    });
  }
  return { own: pathAt(where).toVar(), away };
}
