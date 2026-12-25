import type { Vec3 } from '../../geometry/sdf';

/** How many sides hair can be looked at from: one for each bit of a word. */
const SIDES = 32;
export const EVERY_SIDE = 2 ** SIDES - 1;

/** The middle of each side: a direction out of the head, in head space. */
const MIDDLES = spreadOut(SIDES);

/** The side of the hair that whoever is that way from it sees. */
export function sideTowards(way: Vec3): number {
  const nearness = MIDDLES.map((middle) => dot(middle, way));
  return nearness.indexOf(Math.max(...nearness));
}

/** Every side that somebody within `spread` radians of `way` may see, one bit each. */
export function sidesRound(way: Vec3, spread: number): number {
  const near = Math.cos(spread);
  return WAYS.reduce((bits, { towards, side }) => (dot(towards, way) >= near ? bits | (1 << side) : bits), 1 << sideTowards(way)) >>> 0;
}

/** Directions spread evenly all round, on a spiral from the top down. */
export function spreadOut(count: number): Vec3[] {
  const turn = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * i + 1) / count;
    const round = Math.sqrt(1 - y * y);
    return [Math.cos(turn * i) * round, y, Math.sin(turn * i) * round];
  });
}

/** Ways to look so close together that what lies between them makes no difference, with the side each one sees. */
const WAYS = spreadOut(4000).map((towards) => ({ towards, side: sideTowards(towards) }));

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
